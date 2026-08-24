import mongoose from "mongoose";
const schema = new mongoose.Schema({ prospectId: { type: mongoose.Schema.Types.ObjectId, ref: "Prospect", required: true, index: true }, dueAt: { type: Date, required: true, index: true }, dayOffset: Number, status: { type: String, enum: ["PENDING", "COMPLETED", "SKIPPED"], default: "PENDING" }, message: String, completedAt: Date }, { timestamps: true });
schema.index({ prospectId: 1, dayOffset: 1 }, { unique: true });
export default mongoose.models.FollowUp || mongoose.model("FollowUp", schema);
