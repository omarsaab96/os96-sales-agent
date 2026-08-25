import Prospect from "@/models/Prospect";
import { researchWebsite } from "@/services/website-research";
import { scoreProspect } from "@/services/scoring";
import { runAiResearch } from "@/services/ai-research";
import { analyzeWebsiteVisuals } from "@/services/visual-analysis";
import { recordEvent } from "@/services/events";
export async function researchAndScore(prospectId, options = {}) {
  const prospect = await Prospect.findById(prospectId).populate("campaignId"); if (!prospect) throw new Error("Prospect not found");
  const isReanalysis = Boolean(prospect.lastResearchedAt);
  const originalStatus = prospect.status;
  prospect.status = "RESEARCHING"; await prospect.save();
  prospect.websiteResearch = prospect.website ? await researchWebsite(prospect.website, { ...options, storageKey: String(prospect._id) }) : { accessible: false, error: "No website supplied" };
  prospect.visualAnalysis = null;
  if (prospect.websiteResearch.renderedResearch?.rendered && (process.env.OPENAI_API_KEY || options.visualClient || options.visualAnalyzer)) {
    try { const analyzer=options.visualAnalyzer||analyzeWebsiteVisuals; prospect.visualAnalysis = { ...(await analyzer(prospect.toObject(), { client: options.visualClient })), analyzedAt:new Date().toISOString() }; }
    catch(error) { prospect.visualAnalysis = { error:error.message, analyzedAt:new Date().toISOString() }; }
  }
  const score = scoreProspect(prospect.toObject()); Object.assign(prospect, score); prospect.lastResearchedAt = new Date(); const lifecycleStarted=["READY_FOR_OUTREACH","APPROVED","CONTACTED","FOLLOW_UP","REPLIED","INTERESTED","MEETING","PROPOSAL","WON","REJECTED","LOST","ARCHIVED"].includes(originalStatus); prospect.status = lifecycleStarted ? originalStatus : score.totalOpportunityScore >= prospect.campaignId.qualificationThreshold ? "QUALIFIED" : "SCORED";
  if (prospect.websiteResearch.emails?.[0] && !prospect.email) prospect.email = prospect.websiteResearch.emails[0];
  prospect.socialLinks = [...new Set([...(prospect.socialLinks || []), ...(prospect.websiteResearch.socialLinks || [])])]; await prospect.save();
  await recordEvent({ prospectId, campaignId: prospect.campaignId._id, type: "prospect.researched", metadata:{ reanalysis:isReanalysis, rendered:prospect.websiteResearch.renderedResearch?.rendered||false, visualAnalysis:Boolean(prospect.visualAnalysis?.redesignRecommended!==undefined) } }); await recordEvent({ prospectId, campaignId: prospect.campaignId._id, type: "prospect.scored", metadata: { total: score.totalOpportunityScore } });
  if (prospect.status === "QUALIFIED") await recordEvent({ prospectId, campaignId: prospect.campaignId._id, type: "prospect.qualified" }); return prospect;
}
export async function enrichWithAi(prospectId, options = {}) {
  const prospect = await Prospect.findById(prospectId); if (!prospect) throw new Error("Prospect not found"); const analysis = await runAiResearch(prospect.toObject(), options);
  prospect.aiAnalysis = analysis; prospect.recommendedOffer = analysis.recommendedService; prospect.estimatedDealMin = analysis.estimatedDealMin; prospect.estimatedDealMax = analysis.estimatedDealMax; prospect.salesAngle = analysis.bestPitchAngle; prospect.personalizedObservation = analysis.personalizedOpeningObservation; prospect.researchSummary = analysis.commercialProblems.map((x) => x.problem).join("; "); await prospect.save(); return prospect;
}
