import { connectDb } from "../src/lib/db.js";
import Prospect from "../src/models/Prospect.js";
import "../src/models/Campaign.js";
import { scoreProspect } from "../src/services/scoring.js";

await connectDb();
let updated = 0;
const cursor = Prospect.find({ websiteResearch: { $ne: null } }).populate("campaignId").cursor();
for await (const prospect of cursor) {
  const score = scoreProspect(prospect.toObject());
  Object.assign(prospect, score);
  if (["DISCOVERED", "FILTERING", "RESEARCHING", "SCORED", "QUALIFIED"].includes(prospect.status)) {
    const qualifies = ["STRONG_OPPORTUNITY", "POSSIBLE_OPPORTUNITY"].includes(score.finalClassification) && score.leadPriority >= (prospect.campaignId?.qualificationThreshold || 75);
    prospect.status = qualifies ? "QUALIFIED" : "SCORED";
  }
  await prospect.save();
  updated += 1;
}
console.info(`Backfilled qualification fields for ${updated} researched prospect(s).`);
process.exit(0);
