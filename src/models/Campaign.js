import mongoose from "mongoose";
const schema = new mongoose.Schema({
  name: { type: String, required: true, trim: true }, active: { type: Boolean, default: true },
  offerName: { type: String, required: true }, offerDescription: String,
  minimumDealValue: { type: Number, default: 0 }, maximumDealValue: { type: Number, default: 0 },
  targetCountries: [String], targetCities: [String], targetIndustries: [String],
  idealCustomerDescription: String, qualificationThreshold: { type: Number, default: 75, min: 0, max: 100 },
  dailyDiscoveryTarget: { type: Number, default: 25, min: 1, max: 500 }, lastDiscoveryAt: Date,
}, { timestamps: true });
export default mongoose.models.Campaign || mongoose.model("Campaign", schema);
