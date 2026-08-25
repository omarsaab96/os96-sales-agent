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
  }
  return kept;
}
export function scoreProspect(prospect) {
  const businessQuality = [],
    buyingSignals = [],
    websiteOpportunity = scoreWebsiteOpportunity(prospect),
    r = prospect.websiteResearch || {};
  add(
    businessQuality,
    prospect.googleRating >= 4.5,
    8,
    "Strong rating",
    `${prospect.googleRating} stars`,
  );
  add(
    businessQuality,
    prospect.googleReviewCount >= 100,
    8,
    "Substantial reviews",
    `${prospect.googleReviewCount} reviews`,
  );
  add(
    businessQuality,
    prospect.googleReviewCount >= 20 && prospect.googleReviewCount < 100,
    4,
    "Established reviews",
    `${prospect.googleReviewCount} reviews`,
  );
  add(
    businessQuality,
    Boolean(prospect.name && (prospect.phone || prospect.website)),
    6,
    "Clear business presence",
    "Named business with a public contact path",
  );
  add(
    businessQuality,
    [
      "interior design",
      "construction",
      "aesthetic / beauty",
      "jewelry",
      "hospitality",
      "professional services",
      "real estate",
    ].includes((prospect.industry || "").toLowerCase()),
    8,
    "Website-valued industry",
    prospect.industry,
  );
  add(
    buyingSignals,
    prospect.googleReviewCount >= 50,
    8,
    "Customer demand",
    "Review volume indicates ongoing customer activity",
  );
  add(
    buyingSignals,
    prospect.googleRating >= 4 && prospect.googleReviewCount >= 20,
    6,
    "Positive reputation",
    "Strong public rating with meaningful review volume",
  );
  add(
    buyingSignals,
    Boolean(prospect.phone && (prospect.email || r.emails?.length)),
    5,
    "Reachable business",
    "Multiple verified public contact routes",
  );
  add(
    buyingSignals,
    (r.socialLinks?.length || prospect.socialLinks?.length) > 0,
    5,
    "Active digital footprint",
    "Public social profile linked from available data",
  );
  add(
    buyingSignals,
    r.hasForm,
    3,
    "Lead-oriented site",
    "Website contains a form",
  );
  const scores = {
    businessQualityScore: total(businessQuality, 30),
    websiteOpportunityScore: total(websiteOpportunity, 40),
    buyingSignalScore: total(buyingSignals, 30),
  };
  scores.totalOpportunityScore =
    scores.businessQualityScore +
    scores.websiteOpportunityScore +
    scores.buyingSignalScore;
  return {
    ...scores,
    websiteSalesClassification: classifyWebsiteSalesOpportunity(
      prospect,
      scores.websiteOpportunityScore,
    ),
    qualificationBand: qualificationBand(scores.totalOpportunityScore),
    scoreReasons: { businessQuality, websiteOpportunity, buyingSignals },
    detectedIssues: websiteOpportunity.map((x) => x.signal),
    positiveSignals: [...businessQuality, ...buyingSignals].map(
      (x) => x.signal,
    ),
  };
}
