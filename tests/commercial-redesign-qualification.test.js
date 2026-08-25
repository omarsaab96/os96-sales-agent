import test from "node:test";
import assert from "node:assert/strict";
import { qualifyCommercialRedesign } from "../src/services/commercial-redesign-qualification.js";

function assessment(overrides = {}) {
  return {
    visualQualityScore: 6,
    mobileExperienceScore: 6,
    conversionExperienceScore: 5,
    brandPresentationScore: 6,
    redesignOpportunityScore: 22,
    confidence: 0.9,
    strengths: [],
    weaknesses: ["The service hierarchy is difficult to scan"],
    commercialProblems: [
      {
        problem: "Unclear service hierarchy",
        evidence: "Service categories have equal emphasis",
        commercialImpact: "Visitors must work to identify the relevant service",
        severity: 6,
      },
    ],
    evidence: ["Service categories have equal emphasis"],
    redesignRecommended: true,
    commercialRedesignJustified: true,
    commercialSeverity: "moderate",
    likelyOwnerPerception:
      "The site works, but does not present services clearly.",
    whyPayForRedesign:
      "A clearer purchase path could improve qualified inquiries.",
    whyNotPitch: null,
    recommendationReason: "There is sustained conversion friction.",
    strongestPitchAngle: "Clarify the service selection and inquiry path.",
    avoidClaims: [],
    salesClassification: "POSSIBLE_REDESIGN_OPPORTUNITY",
    ...overrides,
  };
}

test("strong modern website with minor issues is optimization-only", () => {
  const result = qualifyCommercialRedesign(
    assessment({
      visualQualityScore: 8,
      mobileExperienceScore: 8,
      conversionExperienceScore: 7,
      brandPresentationScore: 8,
      redesignOpportunityScore: 10,
      commercialSeverity: "minor",
      commercialProblems: [],
    }),
  );
  assert.equal(result.salesClassification, "OPTIMIZATION_ONLY");
  assert.equal(result.commercialRedesignJustified, false);
  assert.equal(result.visualQualityScore, 8);
});

test("mediocre website can be a possible redesign opportunity", () => {
  const result = qualifyCommercialRedesign(assessment());
  assert.equal(result.salesClassification, "POSSIBLE_REDESIGN_OPPORTUNITY");
  assert.equal(result.commercialRedesignJustified, true);
});

test("severely outdated or broken website is a strong redesign opportunity", () => {
  const result = qualifyCommercialRedesign(
    assessment({
      visualQualityScore: 2,
      mobileExperienceScore: 2,
      conversionExperienceScore: 2,
      brandPresentationScore: 3,
      redesignOpportunityScore: 36,
      commercialSeverity: "major",
      commercialProblems: [
        {
          problem: "The mobile purchase path is unusable",
          evidence: "Navigation and inquiry controls are clipped off-screen",
          commercialImpact: "Mobile visitors cannot reliably inquire",
          severity: 10,
        },
      ],
    }),
  );
  assert.equal(result.salesClassification, "STRONG_REDESIGN_OPPORTUNITY");
  assert.equal(result.commercialRedesignJustified, true);
});

test("technically functional but visually poor website remains sellable", () => {
  const result = qualifyCommercialRedesign(
    assessment({
      visualQualityScore: 3,
      mobileExperienceScore: 7,
      conversionExperienceScore: 5,
      brandPresentationScore: 3,
      redesignOpportunityScore: 29,
      commercialSeverity: "major",
      commercialProblems: [
        {
          problem: "Presentation materially undersells premium work",
          evidence:
            "Project imagery is tiny and lacks hierarchy on both captures",
          commercialImpact:
            "Prospects cannot assess the quality supporting premium pricing",
          severity: 8,
        },
      ],
    }),
  );
  assert.equal(result.salesClassification, "STRONG_REDESIGN_OPPORTUNITY");
  assert.equal(result.commercialRedesignJustified, true);
});
