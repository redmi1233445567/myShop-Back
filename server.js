require("dotenv").config();
const express = require("express");
const mongoose = require("mongoose");
const cors = require("cors");
const bcrypt = require("bcryptjs");
const Workspace = require("./models/Workspace");

const app = express();

const allowedOrigins = [
  "http://localhost:3000",
  "https://elmotaqen-shop-itnfwlv3v-ahmeds-projects-3400937e.vercel.app",
  "https://elmotaqen-shop-git-main-ahmeds-projects-3400937e.vercel.app",
];

const corsOptions = {
  origin(origin, callback) {
    const isAllowed =
      !origin ||
      allowedOrigins.includes(origin) ||
      /^https:\/\/elmotaqen-shop(-[a-z0-9-]+-ahmeds-projects-3400937e)?\.vercel\.app$/.test(
        origin
      );

    if (!isAllowed) console.warn("CORS blocked:", origin);
    callback(null, isAllowed);
  },
  credentials: true, // لازم لو الفرونت بيبعت cookies
  methods: ["GET", "POST", "PUT", "PATCH", "DELETE", "OPTIONS"],
  allowedHeaders: ["Content-Type", "Authorization", "x-workspace-token"],
};

app.use(cors(corsOptions));
app.options(/.*/, cors(corsOptions));
app.use(express.json());

const workspaceRoutes = require("./routes/workspaces");
app.use("/api/workspaces", workspaceRoutes);

const adminOverviewRoutes = require("./routes/adminOverview");
app.use("/api/admin", adminOverviewRoutes);

const backupRoutes = require("./routes/backup");
app.use("/api/backup", backupRoutes);

const assistantRouter = require("./routes/assistant");
app.use("/api/", assistantRouter);

// Routes
app.use("/api/categories", require("./routes/categories"));
app.use("/api/products", require("./routes/products"));
app.use("/api/suppliers", require("./routes/suppliers"));
app.use("/api/purchases", require("./routes/purchases"));
app.use("/api/sales", require("./routes/sales"));
app.use("/api/dashboard", require("./routes/dashboard"));

app.get("/", (req, res) => res.send("Dar Alzain API Running..."));

async function ensureDefaultWorkspaces() {
  const defaults = [
    {
      slug: "admin",
      name: "الأدمن",
      pass: process.env.WORKSPACE_ADMIN_PASSWORD || "Admin@1234",
    },
    {
      slug: "dekhela",
      name: "فرع الدخيلة",
      pass: process.env.WORKSPACE_DEKHELA_PASSWORD || "Dekhela@1234",
    },
    {
      slug: "branch-2",
      name: "فرع آخر",
      pass: process.env.WORKSPACE_BRANCH2_PASSWORD || "Branch2@1234",
    },
  ];

  for (const w of defaults) {
    const exists = await Workspace.exists({ slug: w.slug });
    if (!exists) {
      const passwordHash = await bcrypt.hash(w.pass, 12);
      await Workspace.create({
        slug: w.slug,
        name: w.name,
        passwordHash,
        isActive: true,
      });
    }
  }
}

const PORT = process.env.PORT || 5000;
const mongoUri = process.env.MONGO_URI || process.env.MONGODB_URI;

if (!mongoUri) {
  console.error("DB Error: Missing MONGO_URI or MONGODB_URI");
  process.exit(1);
}

mongoose
  .connect(mongoUri)
  .then(async () => {
    console.log("✅ MongoDB Connected");
    try {
      await ensureDefaultWorkspaces();
    } catch (err) {
      console.error("Workspace seed error:", err);
    }
    app.listen(PORT, () => console.log(`🚀 Server running on port ${PORT}`));
  })
  .catch((err) => {
    console.error("DB Error:", err);
    process.exit(1);
  });
