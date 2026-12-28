const mongoose = require("mongoose");

const paymentSchema = new mongoose.Schema({
  amount: { type: Number, required: true, min: 0 },
  method: {
    type: String,
    enum: ["كاش", "تحويل بنكي", "فودافون كاش", "شيك"],
    default: "كاش",
  },
  date: { type: Date, default: Date.now },
  note: { type: String, default: "" },
});

const purchaseItemSchema = new mongoose.Schema({
  productId: {
    type: mongoose.Schema.Types.ObjectId,
    ref: "Product",
    required: true,
  },
  productName: { type: String, required: true },
  quantity: { type: Number, required: true, min: 1 },
  costPrice: { type: Number, required: true, min: 0 },
});

const purchaseSchema = new mongoose.Schema(
  {
    workspaceId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Workspace",
      required: true,
      index: true,
    },
    supplierId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Supplier",
      required: true,
    },
    invoiceNumber: { type: String, required: true },
    items: [purchaseItemSchema],
    totalAmount: { type: Number, required: true },
    paidAmount: { type: Number, default: 0 },
    remainingAmount: { type: Number, required: true },
    status: { type: String, enum: ["خالص", "دفع جزئي", "آجل"], default: "آجل" },
    payments: [paymentSchema],
    purchaseDate: { type: Date, default: Date.now },
  },
  { timestamps: true }
);

purchaseSchema.index({ workspaceId: 1, purchaseDate: -1 });
purchaseSchema.index({ workspaceId: 1, invoiceNumber: 1 }, { unique: true });

module.exports = mongoose.model("Purchase", purchaseSchema);
