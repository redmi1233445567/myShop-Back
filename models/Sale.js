const mongoose = require("mongoose");

const saleItemSchema = new mongoose.Schema({
  productId: {
    type: mongoose.Schema.Types.ObjectId,
    ref: "Product",
    required: true,
  },
  productName: { type: String, required: true },
  quantity: { type: Number, required: true, min: 1 },
  costPrice: { type: Number, required: true, min: 0 },
  sellPrice: { type: Number, required: true, min: 0 },
  total: { type: Number, required: true, min: 0 },
  profit: { type: Number, default: 0 },
});

const saleSchema = new mongoose.Schema(
  {
    invoiceNumber: { type: String, required: true },
    customerName: { type: String, default: "عميل نقدي", trim: true },
    customerPhone: { type: String, default: "", trim: true },
    items: [saleItemSchema],
    subtotal: { type: Number, required: true, min: 0 },
    discount: { type: Number, default: 0, min: 0 },
    totalAmount: { type: Number, required: true, min: 0 },
    totalProfit: { type: Number, default: 0 },
    paymentMethod: {
      type: String,
      enum: ["كاش", "تحويل بنكي", "فودافون كاش", "إنستا باي", "فيزا"],
      default: "كاش",
    },
    notes: { type: String, default: "", trim: true },
    saleDate: { type: Date, default: Date.now },
  },
  { timestamps: true }
);

module.exports = mongoose.model("Sale", saleSchema);