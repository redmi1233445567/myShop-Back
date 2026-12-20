const express = require("express");
const router = express.Router();
const Product = require("../models/Product");
const Sale = require("../models/Sale");
const Purchase = require("../models/Purchase");

router.get("/stats", async (req, res) => {
  try {
    const [products, sales, purchases] = await Promise.all([
      Product.find(),
      Sale.find(),
      Purchase.find(),
    ]);

    const totalSales = sales.reduce((sum, s) => sum + s.totalAmount, 0);
    const totalProfit = sales.reduce((sum, s) => sum + s.profit, 0);
    const totalSupplierDebt = purchases.reduce(
      (sum, p) => sum + p.remainingAmount,
      0
    );
    const lowStockProducts = products.filter((p) => p.stock <= p.minStock);

    // أكثر المنتجات مبيعاً
    const salesByProduct = {};
    for (const s of sales) {
      if (!salesByProduct[s.productName]) {
        salesByProduct[s.productName] = {
          name: s.productName,
          qty: 0,
          revenue: 0,
        };
      }
      salesByProduct[s.productName].qty += s.quantity;
      salesByProduct[s.productName].revenue += s.totalAmount;
    }
    const topProducts = Object.values(salesByProduct)
      .sort((a, b) => b.qty - a.qty)
      .slice(0, 5);

    res.json({
      totalProducts: products.length,
      totalStockUnits: products.reduce((sum, p) => sum + p.stock, 0),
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
