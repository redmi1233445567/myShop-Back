const express = require("express");
const router = express.Router();
const Category = require("../models/Category");
const { requireWorkspace } = require("../middleware/workspaceAuth");

router.use(requireWorkspace);

// جلب كل الأقسام الخاصة بالقسم الرئيسي الحالي
router.get("/", async (req, res) => {
  try {
    const categories = await Category.find({
      workspaceId: req.workspace.id,
    }).sort({ createdAt: 1 });
    res.json(categories);
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
});

// إضافة قسم رئيسي أو فرعي
router.post("/", async (req, res) => {
  try {
    const { name, parentId, description } = req.body;
    const trimmedName = String(name || "").trim();
    if (!trimmedName) {
      return res.status(400).json({ message: "اسم القسم مطلوب" });
    }

    if (parentId) {
      const parentExists = await Category.exists({
        _id: parentId,
        workspaceId: req.workspace.id,
      });
      if (!parentExists) {
        return res
          .status(400)
          .json({ message: "القسم الأب غير موجود في هذا الفرع" });
      }
    }

    const category = await Category.create({
      workspaceId: req.workspace.id,
      name: trimmedName,
      parentId: parentId || null,
      description: String(description || "").trim(),
    });
    res.status(201).json(category);
  } catch (err) {
    res.status(400).json({ message: err.message });
  }
});

// تعديل قسم رئيسي أو فرعي
async function updateCategory(req, res) {
  try {
    const { name, parentId, description } = req.body;
    const update = {};

    if (name !== undefined) {
      const trimmedName = String(name).trim();
      if (!trimmedName) {
        return res.status(400).json({ message: "اسم القسم مطلوب" });
      }
      update.name = trimmedName;
    }

    if (parentId !== undefined) {
      if (String(parentId) === String(req.params.id)) {
        return res
          .status(400)
          .json({ message: "لا يمكن جعل القسم تابعاً لنفسه" });
      }
      if (parentId) {
        const parentExists = await Category.exists({
          _id: parentId,
          workspaceId: req.workspace.id,
        });
        if (!parentExists) {
          return res
            .status(400)
            .json({ message: "القسم الأب غير موجود في هذا الفرع" });
        }
      }
      update.parentId = parentId || null;
    }

    if (description !== undefined) {
      update.description = String(description).trim();
    }

    const category = await Category.findOneAndUpdate(
      { _id: req.params.id, workspaceId: req.workspace.id },
      update,
      { new: true, runValidators: true }
    );

    if (!category) {
      return res.status(404).json({ message: "القسم غير موجود" });
    }

    res.json(category);
  } catch (err) {
    res.status(400).json({ message: err.message });
  }
}

router.put("/:id", updateCategory);
router.patch("/:id", updateCategory);

// حذف قسم (مع منع الحذف لو تحته أقسام فرعية)
router.delete("/:id", async (req, res) => {
  try {
    const hasChildren = await Category.exists({
      parentId: req.params.id,
      workspaceId: req.workspace.id,
    });
    if (hasChildren) {
      return res.status(400).json({
        message: "لا يمكن حذف قسم يحتوي على أقسام فرعية، احذف الفرعية أولاً",
      });
    }

    const deleted = await Category.findOneAndDelete({
      _id: req.params.id,
      workspaceId: req.workspace.id,
    });
    if (!deleted) {
      return res.status(404).json({ message: "القسم غير موجود" });
    }

    res.json({ message: "تم الحذف بنجاح" });
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
});

module.exports = router;
