const express = require("express");
const router = express.Router();
const Product = require("../models/Product");
const Sale = require("../models/Sale");
const Purchase = require("../models/Purchase");
const { requireWorkspace } = require("../middleware/workspaceAuth");

router.use(requireWorkspace);

router.get("/stats", async (req, res) => {
  try {
    const workspaceId = req.workspace.id;
    const [products, sales, purchases] = await Promise.all([
      Product.find({ workspaceId }),
      Sale.find({ workspaceId }),
      Purchase.find({ workspaceId }),
    ]);

    const totalSales = sales.reduce(
      (sum, s) => sum + Number(s.totalAmount || 0),
      0
    );
    const totalProfit = sales.reduce(
      (sum, s) => sum + Number(s.totalProfit ?? s.profit ?? 0),
      0
    );
    const totalSupplierDebt = purchases.reduce(
      (sum, p) => sum + Number(p.remainingAmount || 0),
      0
    );
    const lowStockProducts = products.filter(
      (p) => Number(p.stock || 0) <= Number(p.minStock ?? 0)
    );

    // أكثر المنتجات مبيعاً
    const salesByProduct = {};
    for (const s of sales) {
      if (Array.isArray(s.items) && s.items.length > 0) {
        for (const it of s.items) {
          const name = it.productName || "صنف";
          if (!salesByProduct[name]) {
            salesByProduct[name] = { name, qty: 0, revenue: 0 };
          }
          salesByProduct[name].qty += Number(it.quantity || 0);
          salesByProduct[name].revenue += Number(it.total || 0);
        }
      } else if (s.productName) {
        if (!salesByProduct[s.productName]) {
          salesByProduct[s.productName] = {
            name: s.productName,
            qty: 0,
            revenue: 0,
          };
        }
        salesByProduct[s.productName].qty += Number(s.quantity || 0);
        salesByProduct[s.productName].revenue += Number(s.totalAmount || 0);
      }
    }

    const topProducts = Object.values(salesByProduct)
      .sort((a, b) => b.qty - a.qty)
      .slice(0, 5);

    res.json({
      totalProducts: products.length,
      totalStockUnits: products.reduce(
        (sum, p) => sum + Number(p.stock || 0),
        0
      ),
      totalSales,
      totalProfit,
      totalSupplierDebt,
      lowStockCount: lowStockProducts.length,
      lowStockProducts,
      topProducts,
    });
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
});

module.exports = router;
