const express = require("express");
const router = express.Router();

const Category = require("../models/Category");
const Product = require("../models/Product");
const Supplier = require("../models/Supplier");
const Purchase = require("../models/Purchase");
const Sale = require("../models/Sale");

// GET /api/backup/export
router.get("/export", async (req, res) => {
  try {
    const [categories, products, suppliers, purchases, sales] =
      await Promise.all([
        Category.find().lean(),
        Product.find().lean(),
        Supplier.find().lean(),
        Purchase.find().lean(),
        Sale.find().lean(),
      ]);

    res.json({
      exportedAt: new Date().toISOString(),
      categories,
      products,
      suppliers,
      purchases,
      sales,
    });
  } catch (err) {
    res.status(500).json({ message: err.message || "خطأ في تصدير البيانات" });
  }
});

// POST /api/backup/import
router.post("/import", async (req, res) => {
  try {
    const {
      categories = [],
      products = [],
      suppliers = [],
      purchases = [],
      sales = [],
    } = req.body || {};

    await Promise.all([
      Category.deleteMany({}),
      Product.deleteMany({}),
      Supplier.deleteMany({}),
      Purchase.deleteMany({}),
      Sale.deleteMany({}),
    ]);

    if (categories.length) await Category.insertMany(categories, { ordered: false });
    if (products.length) await Product.insertMany(products, { ordered: false });
    if (suppliers.length) await Supplier.insertMany(suppliers, { ordered: false });
    if (purchases.length) await Purchase.insertMany(purchases, { ordered: false });
    if (sales.length) await Sale.insertMany(sales, { ordered: false });

    res.json({ message: "تم استعادة النسخة الاحتياطية بنجاح" });
  } catch (err) {
    res.status(400).json({ message: err.message || "خطأ في استعادة البيانات" });
  }
});

// POST /api/backup/reset
router.post("/reset", async (req, res) => {
  try {
    await Promise.all([
      Sale.deleteMany({}),
      Purchase.deleteMany({}),
      Supplier.deleteMany({}),
      Product.deleteMany({}),
      Category.deleteMany({}),
    ]);

    res.json({ message: "تمت إعادة ضبط جميع البيانات بنجاح" });
  } catch (err) {
    res.status(500).json({ message: err.message || "خطأ أثناء إعادة الضبط" });
  }
});

module.exports = router;