import mongoose from "mongoose";
import { DONATION_CATEGORIES } from "./Donation.js";

const requestSchema = new mongoose.Schema({
  receiver: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true },
  title: { type: String, required: true, trim: true, maxlength: 120 },
  description: { type: String, required: true, trim: true, maxlength: 2000 },
  category: { type: String, required: true, enum: DONATION_CATEGORIES },
  donationType: { type: String, required: true, enum: ["Goods", "Money", "Service"] },
  quantity: { type: Number, min: 1, validate: Number.isInteger },
  unit: { type: String, trim: true, maxlength: 40 },
  amount: { type: Number, min: 0.01, validate: Number.isFinite },
  serviceMode: { type: String, enum: ["Online", "In Person", "Hybrid"] },
  location: {
    city: { type: String, trim: true, maxlength: 100 },
    state: { type: String, trim: true, maxlength: 100 },
    pincode: { type: String, trim: true, match: /^[1-9][0-9]{5}$/ }
  },
  status: { type: String, enum: ["Pending", "Accepted", "Completed", "Cancelled"], default: "Pending" },
  acceptedBy: { type: mongoose.Schema.Types.ObjectId, ref: "User", default: null },
  acceptedAt: { type: Date, default: null },
  completedAt: { type: Date, default: null }
}, { timestamps: true });

requestSchema.pre("validate", function () {
  if (this.donationType === "Goods" && this.quantity == null) {
    this.invalidate("quantity", "Quantity is required for goods requests.");
  }
  if (this.donationType === "Money" && this.amount == null) {
    this.invalidate("amount", "Amount is required for money requests.");
  }
  if (this.donationType === "Service" && !this.serviceMode) {
    this.invalidate("serviceMode", "Select a service mode.");
  }
  if (this.donationType === "Goods" || (this.donationType === "Service" && this.serviceMode !== "Online")) {
    for (const field of ["city", "state", "pincode"]) {
      if (!this.location?.[field]) this.invalidate(`location.${field}`, `${field} is required for this request.`);
    }
  }
});

requestSchema.index({ receiver: 1, createdAt: -1 });
requestSchema.index({ status: 1, createdAt: -1 });
requestSchema.index({ acceptedBy: 1, createdAt: -1 });

export default mongoose.model("DonationRequest", requestSchema);
