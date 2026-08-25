import mongoose from "mongoose";
const schema = new mongoose.Schema({ type: { type: String, enum: ["discovery", "websiteResearch", "scoring", "aiResearch", "outreachGeneration", "followupScheduling"], required: true }, status: { type: String, enum: ["pending", "running", "completed", "failed"], default: "pending", index: true }, payload: mongoose.Schema.Types.Mixed, result: mongoose.Schema.Types.Mixed, debug: mongoose.Schema.Types.Mixed, attempts: { type: Number, default: 0 }, error: String, startedAt: Date, completedAt: Date }, { timestamps: true });
if (mongoose.models.Job && !mongoose.models.Job.schema.path("debug")) mongoose.deleteModel("Job");
export default mongoose.models.Job || mongoose.model("Job", schema);
