import test from "node:test";
import assert from "node:assert/strict";
import {
  scoreProspect,
  scoreWebsiteOpportunity,
  qualificationBand,
} from "../src/services/scoring.js";
test("scores verified signals within 30/40/30 caps", () => {
  const score = scoreProspect({
    name: "Studio",
    phone: "1",
    email: "a@b.com",
    industry: "interior design",
    googleRating: 4.8,
    googleReviewCount: 150,
    website: "https://x.test",
    websiteResearch: {
      accessible: true,
      hasViewport: false,
      title: "",
      metaDescription: "",
      primaryCta: "",
      hasContactPath: false,
      brokenLinks: [{}],
      wordCount: 50,
      socialLinks: ["instagram"],
    },
  });
  assert.ok(score.businessQualityScore <= 30);
  assert.ok(score.websiteOpportunityScore <= 40);
  assert.ok(score.buyingSignalScore <= 30);
  assert.equal(score.totalOpportunityScore, score.leadPriority);
  assert.notEqual(score.leadPriority, score.businessFitScore + score.problemSeverityScore + score.salesFeasibilityScore);
  assert.ok(score.websiteOpportunityScore > 20);
});
test("unknown signals do not receive points", () => {
  const score = scoreProspect({
    name: "Unknown",
    website: "https://x.test",
    websiteResearch: {},
  });
  assert.equal(score.buyingSignalScore, 0);
  assert.equal(score.websiteOpportunityScore, 0);
});
test("qualification bands match thresholds", () =>
  assert.deepEqual([49, 50, 65, 75, 90].map(qualificationBand), [
    "LOW VALUE",
    "MAYBE",
    "NEEDS REVIEW",
    "QUALIFIED",
    "PRIORITY",
  ]));
test("a technically and visually strong site receives no redesign opportunity points", () => {
  const reasons = scoreWebsiteOpportunity({
    website: "https://strong.test",
    websiteResearch: {
      accessible: true,
      hasViewport: true,
      title: "Strong",
      metaDescription: "Clear",
      primaryCta: "Book",
      hasContactPath: true,
      wordCount: 600,
      brokenLinks: [],
      renderedResearch: {
        rendered: true,
        mobile: {
          horizontalOverflow: false,
          clippedElements: [],
          overlappingElements: [],
          navigationVisible: true,
          primaryCtaVisible: true,
          competingCtaCount: 1,
          brokenImages: [],
          intrusiveOverlays: [],
        },
        desktop: { heroPresent: true, brokenImages: [] },
        largeAssets: [],
        pageErrors: [],
      },
    },
    visualAnalysis: {
      redesignRecommended: false,
      redesignOpportunityScore: 4,
      commercialProblems: [],
    },
  });
  assert.deepEqual(reasons, []);
});
test("visual commercial problems add traceable points only when commercially justified", () => {
  const base = {
    website: "https://site.test",
    websiteResearch: {
      accessible: true,
      hasViewport: true,
      title: "Site",
      metaDescription: "Description",
      primaryCta: "Contact",
      hasContactPath: true,
      wordCount: 400,
      brokenLinks: [],
      renderedResearch: {
        rendered: true,
        mobile: { navigationVisible: true, primaryCtaVisible: true },
        desktop: { heroPresent: true },
      },
    },
  };
  const visualAnalysis = {
    redesignRecommended: true,
    commercialRedesignJustified: true,
    salesClassification: "STRONG_REDESIGN_OPPORTUNITY",
    redesignOpportunityScore: 30,
    commercialProblems: [
      {
        problem: "Portfolio hierarchy undersells the work",
        evidence: "Projects appear as small undifferentiated thumbnails",
        commercialImpact: "High-value work is difficult to assess",
        severity: 8,
      },
    ],
  };
  const reasons = scoreWebsiteOpportunity({ ...base, visualAnalysis });
  assert.equal(reasons[0].points, 7);
  assert.equal(reasons[0].source, "visual_ai");
  assert.match(reasons[0].evidence, /Projects appear/);
  assert.deepEqual(
    scoreWebsiteOpportunity({
      ...base,
      visualAnalysis: {
        ...visualAnalysis,
        commercialRedesignJustified: false,
        salesClassification: "OPTIMIZATION_ONLY",
      },
    }),
    [],
  );
});

test("major unavailable-site points require a verified customer-facing failure", () => {
  const base = { website: "https://site.test", websiteResearch: { accessible: false } };
  const botBlocked = scoreWebsiteOpportunity({
    ...base,
    websiteResearch: { ...base.websiteResearch, availability: { classification: "BOT_BLOCKED", evidence: ["HTTP returned 403"] } },
  });
  const temporary = scoreWebsiteOpportunity({
    ...base,
    websiteResearch: { ...base.websiteResearch, availability: { classification: "TEMPORARY_FAILURE", evidence: ["One connection reset"] } },
  });
  const confirmed = scoreWebsiteOpportunity({
    ...base,
    websiteResearch: { ...base.websiteResearch, availability: { classification: "CONFIRMED_DOWN", evidence: ["Repeated HTTP 503 and browser failure"] } },
  });
  assert.equal(botBlocked.length, 0);
  assert.equal(temporary[0].points, 3);
  assert.equal(confirmed[0].points, 34);
});
