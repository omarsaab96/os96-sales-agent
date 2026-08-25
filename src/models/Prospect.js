import mongoose from "mongoose";
import { STATUSES } from "../lib/constants.js";
const contact = new mongoose.Schema({ name: String, role: String, email: String, phone: String, linkedinUrl: String, source: String, confidence: Number }, { _id: true });
const reason = new mongoose.Schema({ signal: String, points: Number, evidence: String, source: String }, { _id: false });
const schema = new mongoose.Schema({
  name: { type: String, required: true }, website: String, domain: String, phone: String, email: String,
  address: String, city: String, country: String, latitude: Number, longitude: Number, industry: String,
  googlePlaceId: String, googleRating: Number, googleReviewCount: Number, socialLinks: [String], source: String,
  campaignId: { type: mongoose.Schema.Types.ObjectId, ref: "Campaign", required: true, index: true },
  status: { type: String, enum: STATUSES, default: "DISCOVERED", index: true },
  businessQualityScore: { type: Number, default: 0 }, websiteOpportunityScore: { type: Number, default: 0 },
  buyingSignalScore: { type: Number, default: 0 }, totalOpportunityScore: { type: Number, default: 0, index: true },
  businessFitScore: { type: Number, default: 0 }, problemSeverityScore: { type: Number, default: 0 },
  salesFeasibilityScore: { type: Number, default: 0 }, leadPriority: { type: Number, default: 0, index: true },
  finalClassification: { type: String, enum: ["DO_NOT_PITCH", "OPTIMIZATION_ONLY", "POSSIBLE_OPPORTUNITY", "STRONG_OPPORTUNITY", "MANUAL_REVIEW"], index: true },
  qualificationReasons: [String],
  qualificationScoreReasons: { businessFit: [reason], problemSeverity: [reason], salesFeasibility: [reason] },
  scoreReasons: { businessQuality: [reason], websiteOpportunity: [reason], buyingSignals: [reason] },
  qualificationBand: String, websiteSalesClassification: String, recommendedOffer: String, estimatedDealMin: Number, estimatedDealMax: Number,
  researchSummary: String, salesAngle: String, personalizedObservation: String,
  detectedIssues: [String], positiveSignals: [String], negativeSignals: [String],
  decisionMakers: [contact], contactChannels: [contact],
  websiteResearch: mongoose.Schema.Types.Mixed, visualAnalysis: mongoose.Schema.Types.Mixed, aiAnalysis: mongoose.Schema.Types.Mixed,
  rawDiscoveryData: mongoose.Schema.Types.Mixed, lastResearchedAt: Date,
}, { timestamps: true });
schema.index({ campaignId: 1, googlePlaceId: 1 }, { unique: true, sparse: true });
schema.index({ campaignId: 1, domain: 1 }, { unique: true, sparse: true });
if (mongoose.models.Prospect && !mongoose.models.Prospect.schema.path("businessFitScore")) mongoose.deleteModel("Prospect");
export default mongoose.models.Prospect || mongoose.model("Prospect", schema);
