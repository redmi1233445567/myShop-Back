const express = require("express");
const router = express.Router();
const Purchase = require("../models/Purchase");
const Product = require("../models/Product");
const Supplier = require("../models/Supplier");
const { requireWorkspace } = require("../middleware/workspaceAuth");

router.use(requireWorkspace);

const ALLOWED_METHODS = ["كاش", "تحويل بنكي", "فودافون كاش", "شيك"];

function calcStatus(remainingAmount, paidAmount) {
  if (remainingAmount <= 0) return "خالص";
  if (paidAmount > 0) return "دفع جزئي";
  return "آجل";
}

async function recalculateSupplierTotals(supplierId, workspaceId) {
  const supplierPurchases = await Purchase.find({ supplierId, workspaceId });
  const totalPurchased = supplierPurchases.reduce(
    (sum, p) => sum + Number(p.totalAmount || 0),
    0
  );
  const totalPaid = supplierPurchases.reduce(
    (sum, p) => sum + Number(p.paidAmount || 0),
    0
  );
  const totalRemaining = supplierPurchases.reduce(
    (sum, p) => sum + Number(p.remainingAmount || 0),
    0
  );

  await Supplier.findOneAndUpdate(
    { _id: supplierId, workspaceId },
    { totalPurchased, totalPaid, totalRemaining }
  );
}

// GET /api/purchases
router.get("/", async (req, res) => {
  try {
    const filter = { workspaceId: req.workspace.id };
    if (req.query.supplierId) filter.supplierId = req.query.supplierId;
    if (req.query.status) filter.status = req.query.status;

    const purchases = await Purchase.find(filter)
      .populate("supplierId", "name phone address specialty")
      .sort({ purchaseDate: -1, createdAt: -1 });

    res.json(purchases);
  } catch (err) {
    res.status(500).json({ message: err.message || "خطأ في جلب الفواتير" });
  }
});

// POST /api/purchases
router.post("/", async (req, res) => {
  try {
    const workspaceId = req.workspace.id;
    const { supplierId, invoiceNumber, purchaseDate, payments } = req.body;

    if (!supplierId) {
      return res.status(400).json({ message: "المورد مطلوب" });
    }

    const supplier = await Supplier.findOne({ _id: supplierId, workspaceId });
    if (!supplier) {
      return res.status(404).json({ message: "المورد غير موجود" });
    }

    const rawItems = Array.isArray(req.body.items) ? req.body.items : [];
    if (rawItems.length === 0) {
      return res.status(400).json({ message: "يجب إضافة صنف واحد على الأقل" });
    }

    const items = [];
    for (const raw of rawItems) {
      const product = await Product.findOne({
        _id: raw.productId,
        workspaceId,
      });
      if (!product) {
        return res
          .status(404)
          .json({ message: `المنتج غير موجود: ${raw.productId}` });
      }
      const quantity = Math.max(1, Math.floor(Number(raw.quantity) || 1));
      const costPrice = Math.max(
        0,
        Number(raw.costPrice ?? product.costPrice ?? 0) || 0
      );

      items.push({
        productId: product._id,
        productName: raw.productName || product.name,
        quantity,
        costPrice,
      });
    }

    const totalAmount = Number(
      items.reduce((sum, it) => sum + it.quantity * it.costPrice, 0).toFixed(2)
    );

    const normalizedPayments = Array.isArray(payments)
      ? payments
          .map((pay) => ({
            amount: Math.max(0, Number(pay.amount) || 0),
            method: ALLOWED_METHODS.includes(pay.method) ? pay.method : "كاش",
            date: pay.date ? new Date(pay.date) : new Date(),
            note: String(pay.note || ""),
          }))
          .filter((pay) => pay.amount > 0)
      : [];

    const paymentsSum = normalizedPayments.reduce(
      (sum, pay) => sum + pay.amount,
      0
    );
    const rawPaid =
      paymentsSum > 0
        ? paymentsSum
        : Math.max(0, Number(req.body.paidAmount) || 0);
    const paidAmount = Number(Math.min(totalAmount, rawPaid).toFixed(2));
    const remainingAmount = Number(
      Math.max(0, totalAmount - paidAmount).toFixed(2)
    );
    const status = calcStatus(remainingAmount, paidAmount);

    const purchase = await Purchase.create({
      workspaceId,
      supplierId: supplier._id,
      invoiceNumber:
        String(invoiceNumber || "").trim() ||
        `SUP-${Date.now().toString().slice(-6)}`,
      items,
      totalAmount,
      paidAmount,
      remainingAmount,
      status,
      payments: normalizedPayments,
      purchaseDate: purchaseDate ? new Date(purchaseDate) : new Date(),
    });

    for (const it of items) {
      await Product.findOneAndUpdate(
        { _id: it.productId, workspaceId },
        {
          $inc: { stock: it.quantity },
          $set: { costPrice: it.costPrice },
        }
      );
    }

    await recalculateSupplierTotals(supplier._id, workspaceId);

    const populated = await Purchase.findById(purchase._id).populate(
      "supplierId",
      "name phone address specialty"
    );

    res.status(201).json(populated);
  } catch (err) {
    res
      .status(400)
      .json({ message: err.message || "خطأ أثناء حفظ فاتورة التوريد" });
  }
});

// POST /api/purchases/:id/payments (تسجيل دفعة جزئية)
router.post("/:id/payments", async (req, res) => {
  try {
    const workspaceId = req.workspace.id;
    const purchase = await Purchase.findOne({
      _id: req.params.id,
      workspaceId,
    });
    if (!purchase) {
      return res.status(404).json({ message: "الفاتورة غير موجودة" });
    }

    const amount = Math.max(0, Number(req.body.amount) || 0);
    if (amount <= 0) {
      return res.status(400).json({ message: "يرجى إدخال مبلغ صحيح" });
    }

    const safeAmount = Math.min(Number(purchase.remainingAmount || 0), amount);
    const method = ALLOWED_METHODS.includes(req.body.method)
      ? req.body.method
      : "كاش";

    purchase.payments.push({
      amount: safeAmount,
      method,
      date: req.body.date ? new Date(req.body.date) : new Date(),
      note: String(req.body.note || ""),
    });

    purchase.paidAmount = Number(
      (Number(purchase.paidAmount || 0) + safeAmount).toFixed(2)
    );
    purchase.remainingAmount = Number(
      Math.max(
        0,
        Number(purchase.totalAmount || 0) - purchase.paidAmount
      ).toFixed(2)
    );
    purchase.status = calcStatus(purchase.remainingAmount, purchase.paidAmount);

    await purchase.save();
    await recalculateSupplierTotals(purchase.supplierId, workspaceId);

    const populated = await Purchase.findById(purchase._id).populate(
      "supplierId",
      "name phone address specialty"
    );

    res.json(populated);
  } catch (err) {
    res.status(400).json({ message: err.message || "خطأ في تسجيل الدفعة" });
  }
});

// DELETE /api/purchases/:id
router.delete("/:id", async (req, res) => {
  try {
    const workspaceId = req.workspace.id;
    const purchase = await Purchase.findOne({
      _id: req.params.id,
      workspaceId,
    });
    if (!purchase) {
      return res.status(404).json({ message: "الفاتورة غير موجودة" });
    }

    const supplierId = purchase.supplierId;

    for (const it of purchase.items || []) {
      await Product.findOneAndUpdate(
        { _id: it.productId, workspaceId },
        { $inc: { stock: -Math.abs(Number(it.quantity || 0)) } }
      );
    }

    await purchase.deleteOne();
    await recalculateSupplierTotals(supplierId, workspaceId);

    res.json({ message: "تم حذف الفاتورة وتحديث المخزن وحساب المورد" });
  } catch (err) {
    res.status(500).json({ message: err.message || "خطأ أثناء حذف الفاتورة" });
  }
});

module.exports = router;
