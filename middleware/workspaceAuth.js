const jwt = require("jsonwebtoken");

const WORKSPACE_JWT_SECRET =
  process.env.WORKSPACE_JWT_SECRET ||
  process.env.JWT_SECRET ||
  "dev-workspace-secret";

function requireWorkspace(req, res, next) {
  const headerToken = req.headers["x-workspace-token"];
  const cookieToken = req.cookies?.dz_workspace_token;
  const token = String(headerToken || cookieToken || "").trim();

  if (!token) {
    return res
      .status(401)
      .json({ error: "مطلوب فتح القسم بكلمة المرور أولاً" });
  }

  try {
    const decoded = jwt.verify(token, WORKSPACE_JWT_SECRET);
    if (!decoded?.workspaceId || !decoded?.slug) {
      return res.status(401).json({ error: "جلسة القسم غير صالحة" });
    }
    req.workspace = {
      id: decoded.workspaceId,
      slug: decoded.slug,
      name: decoded.name || decoded.slug,
    };
    return next();
  } catch {
    return res
      .status(401)
      .json({ error: "انتهت صلاحية جلسة القسم، أعد إدخال كلمة المرور" });
  }
}

module.exports = { requireWorkspace, WORKSPACE_JWT_SECRET };
