const express = require("express");
const router = express.Router();
const Sale = require("../models/Sale");
const Product = require("../models/Product");
const { requireWorkspace } = require("../middleware/workspaceAuth");

router.use(requireWorkspace);

const ALLOWED_METHODS = [
  "كاش",
  "تحويل بنكي",
  "فودافون كاش",
  "إنستا باي",
  "فيزا",
];

// GET /api/sales?period=all|day|month|year&value=YYYY-MM-DD
router.get("/", async (req, res) => {
  try {
    const period = String(req.query.period || "all");
    const value = String(req.query.value || "");
    const filter = { workspaceId: req.workspace.id };

    if (period === "day" && value) {
      const start = new Date(`${value}T00:00:00.000Z`);
      const end = new Date(`${value}T23:59:59.999Z`);
      if (!Number.isNaN(start.getTime())) {
        filter.saleDate = { $gte: start, $lte: end };
      }
    } else if (period === "month" && value) {
      const [y, m] = value.split("-").map(Number);
      if (y && m) {
        const start = new Date(Date.UTC(y, m - 1, 1, 0, 0, 0));
        const end = new Date(Date.UTC(y, m, 0, 23, 59, 59, 999));
        filter.saleDate = { $gte: start, $lte: end };
      }
    } else if (period === "year" && value) {
      const y = Number(value.slice(0, 4));
      if (y) {
        const start = new Date(Date.UTC(y, 0, 1, 0, 0, 0));
        const end = new Date(Date.UTC(y, 11, 31, 23, 59, 59, 999));
        filter.saleDate = { $gte: start, $lte: end };
      }
    }

    const sales = await Sale.find(filter).sort({ saleDate: -1, createdAt: -1 });

    const summary = sales.reduce(
      (acc, s) => {
        acc.totalSales += Number(s.totalAmount || 0);
        acc.totalProfit += Number(s.totalProfit ?? s.profit ?? 0);
        acc.totalDiscount += Number(s.discount || 0);
        acc.count += 1;
        return acc;
      },
      { totalSales: 0, totalProfit: 0, totalDiscount: 0, count: 0 }
    );

    res.json({ sales, summary });
  } catch (err) {
    res.status(500).json({ message: err.message || "خطأ في جلب المبيعات" });
  }
});

// POST /api/sales
router.post("/", async (req, res) => {
  try {
    const workspaceId = req.workspace.id;
    const rawItems = Array.isArray(req.body.items) ? req.body.items : [];
    if (rawItems.length === 0) {
      return res
        .status(400)
        .json({ message: "يجب إضافة منتج واحد على الأقل للفاتورة" });
    }

    const qtyByProduct = new Map();
    for (const raw of rawItems) {
      const pid = String(raw.productId || "");
      const qty = Math.max(1, Math.floor(Number(raw.quantity) || 1));
      if (!pid) continue;
      qtyByProduct.set(pid, (qtyByProduct.get(pid) || 0) + qty);
    }

    const productsMap = new Map();
    for (const [pid, neededQty] of qtyByProduct.entries()) {
      const product = await Product.findOne({ _id: pid, workspaceId });
      if (!product) {
        return res.status(404).json({ message: `المنتج غير موجود: ${pid}` });
      }
      if (Number(product.stock || 0) < neededQty) {
        return res.status(400).json({
          message: `الكمية المتاحة من "${product.name}" هي ${product.stock} فقط (المطلوب: ${neededQty})`,
        });
      }
      productsMap.set(pid, product);
    }

    const items = [];
    let subtotal = 0;
    let totalCost = 0;

    for (const raw of rawItems) {
      const pid = String(raw.productId || "");
      const product = productsMap.get(pid);
      if (!product) continue;

      const quantity = Math.max(1, Math.floor(Number(raw.quantity) || 1));
      const sellPrice = Math.max(
        0,
        Number(raw.sellPrice ?? product.sellPrice ?? 0) || 0
      );
      const costPrice = Math.max(0, Number(product.costPrice || 0));
      const lineTotal = Number((quantity * sellPrice).toFixed(2));
      const lineCost = Number((quantity * costPrice).toFixed(2));
      const lineProfit = Number((lineTotal - lineCost).toFixed(2));

      items.push({
        productId: product._id,
        productName: product.name,
        quantity,
        costPrice,
        sellPrice,
        total: lineTotal,
        profit: lineProfit,
      });

      subtotal += lineTotal;
      totalCost += lineCost;
    }

    const discount = Math.max(
      0,
      Math.min(subtotal, Number(req.body.discount || 0))
    );
    const totalAmount = Number((subtotal - discount).toFixed(2));
    const totalProfit = Number((totalAmount - totalCost).toFixed(2));
    const paymentMethod = ALLOWED_METHODS.includes(req.body.paymentMethod)
      ? req.body.paymentMethod
      : "كاش";

    const sale = await Sale.create({
      workspaceId,
      invoiceNumber:
        String(req.body.invoiceNumber || "").trim() ||
        `INV-${Date.now().toString().slice(-6)}`,
      customerName: String(req.body.customerName || "عميل نقدي").trim(),
      customerPhone: String(req.body.customerPhone || "").trim(),
      items,
      subtotal: Number(subtotal.toFixed(2)),
      discount: Number(discount.toFixed(2)),
      totalAmount,
      totalProfit,
      paymentMethod,
      notes: String(req.body.notes || "").trim(),
      saleDate: req.body.saleDate ? new Date(req.body.saleDate) : new Date(),
    });

    for (const [pid, qty] of qtyByProduct.entries()) {
      await Product.findOneAndUpdate(
        { _id: pid, workspaceId },
        { $inc: { stock: -qty } }
      );
    }

    res.status(201).json(sale);
  } catch (err) {
    res
      .status(400)
      .json({ message: err.message || "خطأ أثناء تسجيل عملية البيع" });
  }
});

// DELETE /api/sales/:id (إرجاع البضاعة للمخزن عند حذف الفاتورة)
router.delete("/:id", async (req, res) => {
  try {
    const workspaceId = req.workspace.id;
    const sale = await Sale.findOne({ _id: req.params.id, workspaceId });
    if (!sale) {
      return res.status(404).json({ message: "الفاتورة غير موجودة" });
    }

    for (const it of sale.items || []) {
      await Product.findOneAndUpdate(
        { _id: it.productId, workspaceId },
        { $inc: { stock: Math.abs(Number(it.quantity || 0)) } }
      );
    }

    await sale.deleteOne();
    res.json({ message: "تم حذف الفاتورة وإرجاع الكميات للمخزن" });
  } catch (err) {
    res.status(500).json({ message: err.message || "خطأ أثناء حذف الفاتورة" });
  }
});

module.exports = router;
