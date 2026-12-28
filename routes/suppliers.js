const express = require("express");
const router = express.Router();
const Supplier = require("../models/Supplier");
const Purchase = require("../models/Purchase");
const { requireWorkspace } = require("../middleware/workspaceAuth");

router.use(requireWorkspace);

// GET /api/suppliers
router.get("/", async (req, res) => {
  try {
    const suppliers = await Supplier.find({
      workspaceId: req.workspace.id,
    }).sort({ createdAt: -1 });
    res.json(suppliers);
  } catch (err) {
    res.status(500).json({ message: err.message || "خطأ في جلب الموردين" });
  }
});

// POST /api/suppliers
router.post("/", async (req, res) => {
  try {
    const name = String(req.body.name || "").trim();
    const phone = String(req.body.phone || "").trim();
    const specialty = String(req.body.specialty || "").trim();
    const address = String(req.body.address || "").trim();

    if (!name) {
      return res.status(400).json({ message: "اسم المورد مطلوب" });
    }

    const supplier = await Supplier.create({
      workspaceId: req.workspace.id,
      name,
      phone,
      specialty,
      address,
      totalPurchased: 0,
      totalPaid: 0,
      totalRemaining: 0,
    });

    res.status(201).json(supplier);
  } catch (err) {
    res.status(400).json({ message: err.message || "خطأ في إضافة المورد" });
  }
});

// PUT /api/suppliers/:id
router.put("/:id", async (req, res) => {
  try {
    const update = {};
    if (req.body.name !== undefined) update.name = String(req.body.name).trim();
    if (req.body.phone !== undefined)
      update.phone = String(req.body.phone).trim();
    if (req.body.specialty !== undefined)
      update.specialty = String(req.body.specialty).trim();
    if (req.body.address !== undefined)
      update.address = String(req.body.address).trim();

    const supplier = await Supplier.findOneAndUpdate(
      { _id: req.params.id, workspaceId: req.workspace.id },
      update,
      { new: true, runValidators: true }
    );

    if (!supplier) {
      return res.status(404).json({ message: "المورد غير موجود" });
    }

    res.json(supplier);
  } catch (err) {
    res.status(400).json({ message: err.message || "خطأ في تعديل المورد" });
  }
});

// DELETE /api/suppliers/:id
router.delete("/:id", async (req, res) => {
  try {
    const workspaceId = req.workspace.id;
    const supplier = await Supplier.findOne({
      _id: req.params.id,
      workspaceId,
    });
    if (!supplier) {
      return res.status(404).json({ message: "المورد غير موجود" });
    }

    await Purchase.deleteMany({ supplierId: supplier._id, workspaceId });
    await supplier.deleteOne();

    res.json({ message: "تم حذف المورد وفواتيره" });
  } catch (err) {
    res.status(500).json({ message: err.message || "خطأ في حذف المورد" });
  }
});

module.exports = router;
