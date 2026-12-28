const express = require("express");
const bcrypt = require("bcryptjs");
const jwt = require("jsonwebtoken");
const Workspace = require("../models/Workspace");
const { WORKSPACE_JWT_SECRET } = require("../middleware/workspaceAuth");

const router = express.Router();

// إرجاع قائمة الأقسام الرئيسية فقط بدون أي بيانات أو باسوردات
router.get("/", async (_req, res) => {
  try {
    const workspaces = await Workspace.find({ isActive: true })
      .select("slug name -_id")
      .sort({ createdAt: 1 })
      .lean();
    res.json(workspaces);
  } catch (err) {
    console.error("GET /workspaces error:", err);
    res.status(500).json({ error: "تعذر تحميل الأقسام الرئيسية" });
  }
});

// التحقق من كلمة المرور وإصدار توكن الجلسة الخاص بالقسم
router.post("/unlock", async (req, res) => {
  try {
    const slug = String(req.body?.slug || "")
      .trim()
      .toLowerCase();
    const password = String(req.body?.password || "");

    if (!slug || !password) {
      return res.status(400).json({ error: "القسم وكلمة المرور مطلوبان" });
    }

    const workspace = await Workspace.findOne({ slug, isActive: true });
    if (!workspace) {
      return res.status(404).json({ error: "القسم غير موجود" });
    }

    const ok = await bcrypt.compare(password, workspace.passwordHash);
    if (!ok) {
      return res.status(401).json({ error: "كلمة المرور غير صحيحة" });
    }

    const workspaceToken = jwt.sign(
      {
        workspaceId: String(workspace._id),
        slug: workspace.slug,
        name: workspace.name,
      },
      WORKSPACE_JWT_SECRET,
      { expiresIn: "12h" }
    );

    res.json({
      workspaceToken,
      workspace: {
        slug: workspace.slug,
        name: workspace.name,
      },
    });
  } catch (err) {
    console.error("POST /workspaces/unlock error:", err);
    res.status(500).json({ error: "حدث خطأ أثناء التحقق" });
  }
});

module.exports = router;
