export const WEBSITE_SALES_CLASSIFICATIONS = [
  "STRONG_REDESIGN_OPPORTUNITY",
  "POSSIBLE_REDESIGN_OPPORTUNITY",
  "OPTIMIZATION_ONLY",
  "DO_NOT_PITCH_WEBSITE",
];
const STRONG_METRICS = {
  visualQualityScore: 7,
  mobileExperienceScore: 7,
  brandPresentationScore: 7,
  conversionExperienceScore: 6,
};
export function hasMajorCommercialFailure(analysis) {
  return (
    analysis.commercialSeverity === "major" ||
    (analysis.commercialProblems || []).some((problem) => problem.severity >= 8)
  );
}
export function hasStrongWebsiteMetrics(analysis) {
  return Object.entries(STRONG_METRICS).every(
    ([field, minimum]) => analysis[field] >= minimum,
  );
}
export function qualifyCommercialRedesign(input) {
  const analysis = { ...input },
    majorFailure = hasMajorCommercialFailure(analysis),
    strongMetrics = hasStrongWebsiteMetrics(analysis);
  let justified = Boolean(
    analysis.commercialRedesignJustified && analysis.redesignRecommended,
  );
  if (
    analysis.commercialSeverity === "none" ||
    analysis.commercialSeverity === "minor"
  )
    justified = false;
  if (strongMetrics && !majorFailure) justified = false;
  analysis.commercialRedesignJustified = justified;
  analysis.redesignRecommended = justified;
  if (justified) {
    analysis.whyPayForRedesign =
      analysis.whyPayForRedesign || analysis.recommendationReason;
    analysis.whyNotPitch = null;
    analysis.salesClassification =
      analysis.commercialSeverity === "major" &&
      analysis.redesignOpportunityScore >= 24
        ? "STRONG_REDESIGN_OPPORTUNITY"
        : "POSSIBLE_REDESIGN_OPPORTUNITY";
  } else {
    analysis.whyPayForRedesign = null;
    analysis.whyNotPitch =
      analysis.whyNotPitch ||
      `The identified ${analysis.commercialSeverity || "minor"} issues do not create enough commercial value for a $1,500–$3,500 cold-pitched redesign.`;
    analysis.recommendationReason = `Do not pitch website redesign. ${analysis.whyNotPitch}`;
    analysis.salesClassification =
      analysis.commercialSeverity === "minor" ||
      analysis.commercialSeverity === "moderate" ||
      (analysis.weaknesses || []).length > 0
        ? "OPTIMIZATION_ONLY"
        : "DO_NOT_PITCH_WEBSITE";
    analysis.redesignOpportunityScore = Math.min(
      15,
      analysis.redesignOpportunityScore,
    );
  }
  return analysis;
}
export function classifyWebsiteSalesOpportunity(prospect, websiteScore) {
  if (!prospect.website)
    return "STRONG_REDESIGN_OPPORTUNITY";
  if (
    ["CONFIRMED_DOWN", "DNS_FAILURE", "SSL_FAILURE"].includes(
      prospect.websiteResearch?.availability?.classification,
    )
  )
    return "STRONG_REDESIGN_OPPORTUNITY";
  if (prospect.websiteResearch?.accessible === false)
    return websiteScore > 0 ? "OPTIMIZATION_ONLY" : "DO_NOT_PITCH_WEBSITE";
  if (prospect.visualAnalysis?.salesClassification)
    return prospect.visualAnalysis.salesClassification;
  if (websiteScore >= 28) return "STRONG_REDESIGN_OPPORTUNITY";
  if (websiteScore >= 16) return "POSSIBLE_REDESIGN_OPPORTUNITY";
  if (websiteScore > 0) return "OPTIMIZATION_ONLY";
  return "DO_NOT_PITCH_WEBSITE";
}
