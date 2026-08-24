import mongoose from "mongoose";
const schema = new mongoose.Schema({ prospectId: { type: mongoose.Schema.Types.ObjectId, ref: "Prospect", required: true, index: true }, channel: { type: String, enum: ["email", "linkedin", "whatsapp"], required: true }, subject: String, content: { type: String, required: true }, status: { type: String, enum: ["DRAFT", "APPROVED", "REJECTED"], default: "DRAFT" }, aiGenerated: { type: Boolean, default: false }, version: { type: Number, default: 1 } }, { timestamps: true });
export default mongoose.models.OutreachDraft || mongoose.model("OutreachDraft", schema);
