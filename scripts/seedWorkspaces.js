require("dotenv").config();
const mongoose = require("mongoose");
const bcrypt = require("bcryptjs");
const Workspace = require("../models/Workspace");

const MONGODB_URI = process.env.MONGODB_URI || process.env.MONGO_URI || "";

const SEED_WORKSPACES = [
  {
    slug: "admin",
    name: "الأدمن",
    password: process.env.WORKSPACE_ADMIN_PASSWORD || "Admin@1234",
  },
  {
    slug: "dekhela",
    name: "فرع الدخيلة",
    password: process.env.WORKSPACE_DEKHELA_PASSWORD || "Dekhela@1234",
  },
  {
    slug: "branch-2",
    name: "فرع آخر",
    password: process.env.WORKSPACE_BRANCH2_PASSWORD || "Branch2@1234",
  },
];

async function seedWorkspaces() {
  if (!MONGODB_URI) {
    throw new Error("Missing MONGODB_URI (or MONGO_URI) in environment.");
  }

  await mongoose.connect(MONGODB_URI);
  console.log("Connected to MongoDB");

  for (const item of SEED_WORKSPACES) {
    const slug = String(item.slug).trim().toLowerCase();
    const passwordHash = await bcrypt.hash(String(item.password), 12);

    const doc = await Workspace.findOneAndUpdate(
      { slug },
      {
        $set: {
          name: item.name,
          passwordHash,
          isActive: true,
        },
        $setOnInsert: { slug },
      },
      { upsert: true, new: true, runValidators: true }
    );

    console.log(`Seeded workspace: ${doc.slug} (${doc.name}) -> ${doc._id}`);
  }
}

seedWorkspaces()
  .then(async () => {
    await mongoose.disconnect();
    console.log("Workspace seeding completed.");
    process.exit(0);
  })
  .catch(async (err) => {
    console.error("Workspace seeding failed:", err);
    await mongoose.disconnect().catch(() => {});
    process.exit(1);
  });
