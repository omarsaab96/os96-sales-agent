import mongoose from "mongoose";

const schema = new mongoose.Schema({
  prospectId: { type: mongoose.Schema.Types.ObjectId, ref: "Prospect", required: true, unique: true, index: true },
  campaignId: { type: mongoose.Schema.Types.ObjectId, ref: "Campaign", required: true, index: true },
  humanVerdict: { type: String, required: true, enum: ["STRONG_OPPORTUNITY", "POSSIBLE_OPPORTUNITY", "OPTIMIZATION_ONLY", "DO_NOT_PITCH", "UNSURE"] },
  aiAssessment: { type: String, required: true, enum: ["AI_CORRECT", "AI_TOO_AGGRESSIVE", "AI_TOO_CONSERVATIVE"] },
  notes: { type: String, maxlength: 3000, default: "" },
  scoringSnapshot: mongoose.Schema.Types.Mixed,
}, { timestamps: true });

export default mongoose.models.CalibrationEvaluation || mongoose.model("CalibrationEvaluation", schema);
