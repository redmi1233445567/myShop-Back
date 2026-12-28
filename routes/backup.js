const express = require("express");
const router = express.Router();
const { requireWorkspace } = require("../middleware/workspaceAuth");

const Category = require("../models/Category");
const Product = require("../models/Product");
const Supplier = require("../models/Supplier");
const Purchase = require("../models/Purchase");
const Sale = require("../models/Sale");

router.use(requireWorkspace);

function stripAndScope(items, workspaceId) {
  if (!Array.isArray(items)) return [];
  return items.map((doc) => {
    const { _id, __v, ...rest } = doc || {};
    return { ...rest, workspaceId };
  });
}

// GET /api/backup/export
router.get("/export", async (req, res) => {
  try {
    const workspaceId = req.workspace.id;
    const [categories, products, suppliers, purchases, sales] =
      await Promise.all([
        Category.find({ workspaceId }).lean(),
        Product.find({ workspaceId }).lean(),
        Supplier.find({ workspaceId }).lean(),
        Purchase.find({ workspaceId }).lean(),
        Sale.find({ workspaceId }).lean(),
      ]);

    res.json({
      exportedAt: new Date().toISOString(),
      workspace: req.workspace.slug,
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
    const workspaceId = req.workspace.id;
    const {
      categories = [],
      products = [],
      suppliers = [],
      purchases = [],
      sales = [],
    } = req.body || {};

    await Promise.all([
      Category.deleteMany({ workspaceId }),
      Product.deleteMany({ workspaceId }),
      Supplier.deleteMany({ workspaceId }),
      Purchase.deleteMany({ workspaceId }),
      Sale.deleteMany({ workspaceId }),
    ]);

    const scopedCategories = stripAndScope(categories, workspaceId);
    const scopedProducts = stripAndScope(products, workspaceId);
    const scopedSuppliers = stripAndScope(suppliers, workspaceId);
    const scopedPurchases = stripAndScope(purchases, workspaceId);
    const scopedSales = stripAndScope(sales, workspaceId);

    if (scopedCategories.length)
      await Category.insertMany(scopedCategories, { ordered: false });
    if (scopedProducts.length)
      await Product.insertMany(scopedProducts, { ordered: false });
    if (scopedSuppliers.length)
      await Supplier.insertMany(scopedSuppliers, { ordered: false });
    if (scopedPurchases.length)
      await Purchase.insertMany(scopedPurchases, { ordered: false });
    if (scopedSales.length)
      await Sale.insertMany(scopedSales, { ordered: false });

    res.json({ message: "تم استعادة النسخة الاحتياطية للقسم بنجاح" });
  } catch (err) {
    res.status(400).json({ message: err.message || "خطأ في استعادة البيانات" });
  }
});

// POST /api/backup/reset
router.post("/reset", async (req, res) => {
  try {
    const workspaceId = req.workspace.id;
    await Promise.all([
      Sale.deleteMany({ workspaceId }),
      Purchase.deleteMany({ workspaceId }),
      Supplier.deleteMany({ workspaceId }),
      Product.deleteMany({ workspaceId }),
      Category.deleteMany({ workspaceId }),
    ]);

    res.json({ message: "تمت إعادة ضبط بيانات القسم بنجاح" });
  } catch (err) {
    res.status(500).json({ message: err.message || "خطأ أثناء إعادة الضبط" });
  }
});

module.exports = router;
