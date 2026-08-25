import { clamp } from "../lib/utils.js";
import { classifyWebsiteSalesOpportunity } from "./commercial-redesign-qualification.js";
function add(
  bucket,
  condition,
  points,
  signal,
  evidence,
  source = "deterministic",
) {
  if (condition && points > 0 && evidence)
    bucket.push({ signal, points, evidence, source });
}
function total(reasons, max) {
  return clamp(
    reasons.reduce((sum, item) => sum + item.points, 0),
    0,
    max,
  );
}
export function qualificationBand(score) {
  if (score >= 90) return "PRIORITY";
  if (score >= 75) return "QUALIFIED";
  if (score >= 65) return "NEEDS REVIEW";
  if (score >= 50) return "MAYBE";
  return "LOW VALUE";
}
export function scoreWebsiteOpportunity(prospect) {
  const reasons = [],
    r = prospect.websiteResearch || {},
    browser = r.renderedResearch || {},
    visual = prospect.visualAnalysis;
  if (!prospect.website) {
    add(
      reasons,
      true,
      40,
      "No website",
      "Discovery provider returned no website",
    );
    return reasons;
  }
  const availability = r.availability?.classification;
  if (["CONFIRMED_DOWN", "DNS_FAILURE", "SSL_FAILURE"].includes(availability)) {
    add(
      reasons,
      true,
      34,
      availability === "SSL_FAILURE"
        ? "Website SSL failure"
        : availability === "DNS_FAILURE"
          ? "Website domain failure"
          : "Website confirmed unavailable",
      r.availability.evidence?.join(" ") || r.error,
    );
    return reasons;
  }
  add(
    reasons,
    availability === "TIMEOUT",
    6,
    "Website repeatedly timed out",
    r.availability?.evidence?.join(" "),
  );
  add(
    reasons,
    availability === "TEMPORARY_FAILURE",
    3,
    "Website availability needs review",
    r.availability?.evidence?.join(" "),
  );
  if (r.accessible === false) return reasons;
  add(
    reasons,
    r.accessible && !r.hasViewport,
    6,
    "Missing mobile viewport",
    "No viewport meta tag was found",
  );
  add(
    reasons,
    r.accessible && (!r.title || !r.metaDescription),
    3,
    "Weak search metadata",
    `${r.title ? "Title present" : "Title missing"}; ${r.metaDescription ? "description present" : "description missing"}`,
  );
  add(
    reasons,
    r.accessible && !r.primaryCta,
    5,
    "No clear primary action in page content",
    "No action-oriented link or button text was found",
  );
  add(
    reasons,
    r.accessible && !r.hasContactPath,
    5,
    "Poor contact path",
    "No form, phone, email, WhatsApp, or contact link was found",
  );
  add(
    reasons,
    (r.brokenLinks?.length || 0) > 0,
    Math.min(4, (r.brokenLinks?.length || 0) * 2),
    "Broken internal links",
    `${r.brokenLinks?.length || 0} sampled link(s) failed`,
  );
  add(
    reasons,
    r.accessible && r.wordCount < 180,
    3,
    "Minimal useful content",
    `${r.wordCount} visible words on the home page`,
  );
  add(
    reasons,
    browser.mobile?.horizontalOverflow,
    6,
    "Horizontal overflow on mobile",
    `Rendered width ${browser.mobile?.documentWidth}px exceeds ${browser.mobile?.clientWidth}px viewport`,
  );
  add(
    reasons,
    (browser.mobile?.clippedElements?.length || 0) > 0,
    Math.min(4, browser.mobile?.clippedElements?.length || 0),
    "Clipped mobile elements",
    `${browser.mobile?.clippedElements?.length || 0} visible element(s) extend outside the mobile viewport`,
  );
  add(
    reasons,
    (browser.mobile?.overlappingElements?.length || 0) > 0,
    Math.min(4, (browser.mobile?.overlappingElements?.length || 0) * 2),
    "Overlapping mobile elements",
    `${browser.mobile?.overlappingElements?.length || 0} obvious overlap(s) detected`,
  );
  add(
    reasons,
    browser.rendered && !browser.mobile?.navigationVisible,
    4,
    "Mobile navigation not visible",
    "No visible navigation landmark or header was detected in the mobile viewport",
  );
  add(
    reasons,
    browser.rendered && !browser.desktop?.heroPresent,
    3,
    "No clear homepage hero structure",
    "No above-the-fold section combining a heading with visual content was detected",
  );
  add(
    reasons,
    browser.rendered && !browser.mobile?.primaryCtaVisible,
    6,
    "Primary CTA lacks mobile visibility",
    "No action-oriented control was visible in the initial mobile viewport",
  );
  add(
    reasons,
    (browser.mobile?.competingCtaCount || 0) > 5,
    3,
    "Competing mobile actions",
    `${browser.mobile?.competingCtaCount} distinct action labels were visible`,
  );
  const brokenImages = Math.max(
    browser.mobile?.brokenImages?.length || 0,
    browser.desktop?.brokenImages?.length || 0,
  );
  add(
    reasons,
    brokenImages > 0,
    Math.min(4, brokenImages * 2),
    "Broken rendered images",
    `${brokenImages} broken image(s) detected`,
  );
  add(
    reasons,
    (browser.pageErrors?.length || 0) > 0,
    2,
    "Browser page errors",
    `${browser.pageErrors?.length} uncaught page error(s) captured`,
  );
  add(
    reasons,
    (browser.mobile?.intrusiveOverlays?.length || 0) > 0,
    4,
    "Intrusive mobile overlay",
    `${browser.mobile?.intrusiveOverlays?.length} fixed overlay(s) cover more than 30% of the viewport`,
  );
  add(
    reasons,
    (browser.largeAssets?.length || 0) > 0,
    2,
    "Heavy page assets",
    `${browser.largeAssets?.length} resource(s) transferred more than 1 MB`,
  );
  const hasVisual = visual?.redesignRecommended !== undefined,
    cap = hasVisual ? 20 : 32,
    kept = [];
  let used = 0;
  for (const reason of reasons) {
    const points = Math.min(reason.points, cap - used);
    if (points > 0) {
      kept.push({ ...reason, points });
      used += points;
    }
    if (used >= cap) break;
  }
  const commerciallyQualified =
    visual?.commercialRedesignJustified &&
    ["STRONG_REDESIGN_OPPORTUNITY", "POSSIBLE_REDESIGN_OPPORTUNITY"].includes(
      visual.salesClassification,
    );
  if (commerciallyQualified) {
    const visualBudget = Math.min(
      20,
      Math.round(visual.redesignOpportunityScore / 2),
    );
    let visualUsed = 0;
    for (const problem of visual.commercialProblems || []) {
      if (visualUsed >= visualBudget || total(kept, 40) >= 40) break;
      const requested =
          problem.severity >= 8 ? 7 : problem.severity >= 5 ? 5 : 3,
        points = Math.min(
          requested,
          visualBudget - visualUsed,
          40 - total(kept, 40),
        );
      add(
        kept,
        true,
        points,
        problem.problem,
        `${problem.evidence} Commercial impact: ${problem.commercialImpact}`,
        "visual_ai",
      );
      visualUsed += points;
    }
    const classificationFloor =
      visual.salesClassification === "STRONG_REDESIGN_OPPORTUNITY" ? 26 : 17;
    const evidenceBackedTarget = Math.min(
      40,
      Math.max(classificationFloor, Math.round(visual.redesignOpportunityScore)),
    );
    const missing = evidenceBackedTarget - total(kept, 40);
    add(
      kept,
      missing > 0,
      missing,
      "AI visual commercial assessment",
      `${visual.recommendationReason} Evidence: ${(visual.evidence || []).slice(0, 3).join("; ")}`,
      "visual_ai",
    );
  }
  const bandMaximum =
    visual?.salesClassification === "DO_NOT_PITCH_WEBSITE"
      ? 8
      : visual?.salesClassification === "OPTIMIZATION_ONLY"
        ? 16
        : 40;
  while (total(kept, 40) > bandMaximum) {
    const last = kept.at(-1);
    const excess = total(kept, 40) - bandMaximum;
    if (last.points <= excess) kept.pop();
    else last.points -= excess;
  }
  return kept;
}

export function classifyLead({ businessFitScore, problemSeverityScore, researchComplete = true }) {
  if (!researchComplete) return "MANUAL_REVIEW";
  if (problemSeverityScore <= 8) return "DO_NOT_PITCH";
  if (problemSeverityScore <= 16) return "OPTIMIZATION_ONLY";
  if (businessFitScore < 10) return "MANUAL_REVIEW";
  if (problemSeverityScore <= 25) return "POSSIBLE_OPPORTUNITY";
  return businessFitScore >= 16 ? "STRONG_OPPORTUNITY" : "POSSIBLE_OPPORTUNITY";
}

export function calculateLeadPriority({ businessFitScore, problemSeverityScore, salesFeasibilityScore, classification }) {
  const weighted = Math.round(
    businessFitScore * 0.8 + problemSeverityScore * 1.4 + salesFeasibilityScore * 0.65,
  );
  const caps = {
    DO_NOT_PITCH: 39,
    OPTIMIZATION_ONLY: 54,
    MANUAL_REVIEW: 64,
    POSSIBLE_OPPORTUNITY: 79,
    STRONG_OPPORTUNITY: 100,
  };
  return clamp(weighted, 0, caps[classification] ?? 64);
}

export function scoreProspect(prospect) {
  const businessFit = [],
    salesFeasibility = [],
    problemSeverity = scoreWebsiteOpportunity(prospect),
    r = prospect.websiteResearch || {};
  add(
    businessFit,
    prospect.googleRating >= 4.5,
    7,
    "Strong rating",
    `${prospect.googleRating} stars`,
  );
  add(
    businessFit,
    prospect.googleReviewCount >= 100,
    7,
    "Substantial reviews",
    `${prospect.googleReviewCount} reviews`,
  );
  add(
    businessFit,
    prospect.googleReviewCount >= 20 && prospect.googleReviewCount < 100,
    4,
    "Established reviews",
    `${prospect.googleReviewCount} reviews`,
  );
  add(
    businessFit,
    Boolean(prospect.name && (prospect.phone || prospect.website)),
    5,
    "Clear business presence",
    "Named business with a public contact path",
  );
  add(
    businessFit,
    [
      "interior design",
      "construction",
      "aesthetic / beauty",
      "jewelry",
      "hospitality",
      "professional services",
      "real estate",
    ].includes((prospect.industry || "").toLowerCase()),
    6,
    "Website-valued industry",
    prospect.industry,
  );
  add(
    businessFit,
    Boolean(prospect.website && (r.socialLinks?.length || prospect.socialLinks?.length)),
    3,
    "Established digital presence",
    "A public website and linked social presence were verified",
  );
  add(
    businessFit,
    prospect.googleRating >= 4 && prospect.googleReviewCount >= 20,
    2,
    "Evidence of active demand",
    `${prospect.googleReviewCount} public reviews with a ${prospect.googleRating} rating`,
  );
  add(
    salesFeasibility,
    Boolean(prospect.email || r.emails?.length),
    8,
    "Verified email route",
    prospect.email || r.emails?.[0],
  );
  add(
    salesFeasibility,
    Boolean(prospect.phone || r.phones?.length),
    6,
    "Verified phone route",
    prospect.phone || r.phones?.[0],
  );
  add(
    salesFeasibility,
    (r.whatsappLinks?.length || 0) > 0,
    5,
    "WhatsApp available",
    r.whatsappLinks?.[0],
  );
  add(
    salesFeasibility,
    (r.socialLinks?.length || prospect.socialLinks?.length) > 0,
    5,
    "Public social contact route",
    (r.socialLinks || prospect.socialLinks)?.[0],
  );
  add(
    salesFeasibility,
    (prospect.decisionMakers?.length || 0) > 0,
    4,
    "Decision maker identified",
    `${prospect.decisionMakers?.[0]?.name || "Contact"} · ${prospect.decisionMakers?.[0]?.role || "role unknown"}`,
  );
  add(
    salesFeasibility,
    Boolean(prospect.visualAnalysis?.strongestPitchAngle && prospect.visualAnalysis?.commercialRedesignJustified),
    2,
    "Evidence-backed pitch angle",
    prospect.visualAnalysis?.strongestPitchAngle,
  );
  const businessFitScore = total(businessFit, 30);
  const problemSeverityScore = total(problemSeverity, 40);
  const salesFeasibilityScore = total(salesFeasibility, 30);
  const ambiguousAvailability = ["BOT_BLOCKED", "TIMEOUT", "TEMPORARY_FAILURE", "UNKNOWN"].includes(r.availability?.classification);
  const finalClassification = classifyLead({
    businessFitScore,
    problemSeverityScore,
    researchComplete: Boolean(prospect.lastResearchedAt || r.accessible !== undefined) && !ambiguousAvailability,
  });
  const leadPriority = calculateLeadPriority({ businessFitScore, problemSeverityScore, salesFeasibilityScore, classification: finalClassification });
  const classificationReasons = [
    `Problem Severity ${problemSeverityScore}/40 maps to ${problemSeverityScore <= 8 ? "little reason to pitch" : problemSeverityScore <= 16 ? "optimization only" : problemSeverityScore <= 25 ? "meaningful weakness" : "strong or severe redesign need"}.`,
    `Business Fit is ${businessFitScore}/30 and Sales Feasibility is ${salesFeasibilityScore}/30.`,
    ambiguousAvailability ? `Availability is ${r.availability?.classification}; ambiguous access evidence requires manual review.` : `Qualification gate produced ${finalClassification}.`,
  ];
  return {
    businessFitScore,
    problemSeverityScore,
    salesFeasibilityScore,
    leadPriority,
    finalClassification,
    qualificationReasons: classificationReasons,
    qualificationScoreReasons: { businessFit, problemSeverity, salesFeasibility },
    businessQualityScore: businessFitScore,
    websiteOpportunityScore: problemSeverityScore,
    buyingSignalScore: salesFeasibilityScore,
    totalOpportunityScore: leadPriority,
    websiteSalesClassification: classifyWebsiteSalesOpportunity(prospect, problemSeverityScore),
    qualificationBand: finalClassification,
    scoreReasons: { businessQuality: businessFit, websiteOpportunity: problemSeverity, buyingSignals: salesFeasibility },
    detectedIssues: problemSeverity.map((item) => item.signal),
    positiveSignals: [...businessFit, ...salesFeasibility].map((item) => item.signal),
  };
}
