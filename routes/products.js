const express = require("express");
const router = express.Router();
const Product = require("../models/Product");
const { requireWorkspace } = require("../middleware/workspaceAuth");

router.use(requireWorkspace);

router.get("/", async (req, res) => {
  try {
    const { categoryId, search } = req.query;
    const filter = { workspaceId: req.workspace.id };
    if (categoryId) filter.categoryId = categoryId;
    if (search) filter.name = { $regex: search, $options: "i" };

    const products = await Product.find(filter)
      .populate("categoryId", "name parentId")
      .sort({ createdAt: -1 });
    res.json(products);
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
});

router.post("/", async (req, res) => {
  try {
    const { workspaceId, _id, ...body } = req.body || {};
    const product = await Product.create({
      ...body,
      workspaceId: req.workspace.id,
    });
    res.status(201).json(product);
  } catch (err) {
    res.status(400).json({ message: err.message });
  }
});

router.put("/:id", async (req, res) => {
  try {
    const { workspaceId, _id, ...update } = req.body || {};
    const updated = await Product.findOneAndUpdate(
      { _id: req.params.id, workspaceId: req.workspace.id },
      update,
      { new: true, runValidators: true }
    );
    if (!updated) {
      return res.status(404).json({ message: "المنتج غير موجود" });
    }
    res.json(updated);
  } catch (err) {
    res.status(400).json({ message: err.message });
  }
});

router.delete("/:id", async (req, res) => {
  try {
    const deleted = await Product.findOneAndDelete({
      _id: req.params.id,
      workspaceId: req.workspace.id,
    });
    if (!deleted) {
      return res.status(404).json({ message: "المنتج غير موجود" });
    }
    res.json({ message: "تم حذف المنتج" });
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
});

module.exports = router;
