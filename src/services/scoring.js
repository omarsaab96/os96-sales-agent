import { clamp } from "../lib/utils.js";

function add(bucket, condition, points, signal, evidence) {
  if (condition) bucket.push({ signal, points, evidence });
}
function total(reasons, max) { return clamp(reasons.reduce((sum, item) => sum + item.points, 0), 0, max); }
export function qualificationBand(score) {
  if (score >= 90) return "PRIORITY"; if (score >= 75) return "QUALIFIED";
  if (score >= 65) return "NEEDS REVIEW"; if (score >= 50) return "MAYBE"; return "LOW VALUE";
}
export function scoreProspect(prospect) {
  const businessQuality = [], websiteOpportunity = [], buyingSignals = [];
  const r = prospect.websiteResearch || {};
  add(businessQuality, prospect.googleRating >= 4.5, 8, "Strong rating", `${prospect.googleRating} stars`);
  add(businessQuality, prospect.googleReviewCount >= 100, 8, "Substantial reviews", `${prospect.googleReviewCount} reviews`);
  add(businessQuality, prospect.googleReviewCount >= 20 && prospect.googleReviewCount < 100, 4, "Established reviews", `${prospect.googleReviewCount} reviews`);
  add(businessQuality, Boolean(prospect.name && (prospect.phone || prospect.website)), 6, "Clear business presence", "Named business with a public contact path");
  add(businessQuality, ["interior design","construction","aesthetic / beauty","jewelry","hospitality","professional services","real estate"].includes((prospect.industry || "").toLowerCase()), 8, "Website-valued industry", prospect.industry);
  add(websiteOpportunity, !prospect.website, 32, "No website", "Discovery provider returned no website");
  add(websiteOpportunity, prospect.website && r.accessible === false, 26, "Website unavailable", r.error || `HTTP ${r.httpStatus || "failure"}`);
  add(websiteOpportunity, r.accessible && !r.hasViewport, 8, "Missing mobile viewport", "No viewport meta tag found");
  add(websiteOpportunity, r.accessible && (!r.title || !r.metaDescription), 6, "Weak metadata", `${r.title ? "Title present" : "Title missing"}; ${r.metaDescription ? "description present" : "description missing"}`);
  add(websiteOpportunity, r.accessible && !r.primaryCta, 8, "No clear CTA", "No likely action-oriented link or button found");
  add(websiteOpportunity, r.accessible && !r.hasContactPath, 7, "Poor contact path", "No form, phone, email, WhatsApp, or contact link found");
  add(websiteOpportunity, (r.brokenLinks?.length || 0) > 0, Math.min(6, (r.brokenLinks?.length || 0) * 2), "Broken links", `${r.brokenLinks?.length || 0} sampled link(s) failed`);
  add(websiteOpportunity, r.accessible && r.wordCount < 180, 5, "Minimal content", `${r.wordCount} visible words on home page`);
  add(buyingSignals, prospect.googleReviewCount >= 50, 8, "Customer demand", "Review volume indicates ongoing customer activity");
  add(buyingSignals, prospect.googleRating >= 4 && prospect.googleReviewCount >= 20, 6, "Positive reputation", "Strong public rating with meaningful review volume");
  add(buyingSignals, Boolean(prospect.phone && (prospect.email || r.emails?.length)), 5, "Reachable business", "Multiple verified public contact routes");
  add(buyingSignals, (r.socialLinks?.length || prospect.socialLinks?.length) > 0, 5, "Active digital footprint", "Public social profile linked from available data");
  add(buyingSignals, r.hasForm, 3, "Lead-oriented site", "Website contains a form");
  const scores = { businessQualityScore: total(businessQuality, 30), websiteOpportunityScore: total(websiteOpportunity, 40), buyingSignalScore: total(buyingSignals, 30) };
  scores.totalOpportunityScore = scores.businessQualityScore + scores.websiteOpportunityScore + scores.buyingSignalScore;
  return { ...scores, qualificationBand: qualificationBand(scores.totalOpportunityScore), scoreReasons: { businessQuality, websiteOpportunity, buyingSignals }, detectedIssues: websiteOpportunity.map((x) => x.signal), positiveSignals: [...businessQuality, ...buyingSignals].map((x) => x.signal) };
}
