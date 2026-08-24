import mongoose from "mongoose";
const schema = new mongoose.Schema({ prospectId: { type: mongoose.Schema.Types.ObjectId, ref: "Prospect", index: true }, campaignId: { type: mongoose.Schema.Types.ObjectId, ref: "Campaign" }, type: { type: String, required: true }, title: String, metadata: mongoose.Schema.Types.Mixed }, { timestamps: true });
export default mongoose.models.Event || mongoose.model("Event", schema);
