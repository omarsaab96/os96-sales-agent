import test from "node:test";
import assert from "node:assert/strict";
import { analyzeWebsiteVisuals } from "../src/services/visual-analysis.js";
import { validateVisualAnalysis } from "../src/services/visual-analysis-schema.js";

const output = {
  visualQualityScore: 8,
  mobileExperienceScore: 8,
  conversionExperienceScore: 7,
  brandPresentationScore: 8,
  redesignOpportunityScore: 10,
  confidence: 0.9,
  strengths: ["Clear hierarchy"],
  weaknesses: ["Minor spacing inconsistency"],
  commercialProblems: [],
  evidence: ["CTA is visible"],
  redesignRecommended: true,
  commercialRedesignJustified: true,
  commercialSeverity: "minor",
  likelyOwnerPerception:
    "The current site already presents the business professionally.",
  whyPayForRedesign: "Minor polish could help.",
  whyNotPitch: null,
  recommendationReason: "Minor refinements are available.",
  strongestPitchAngle: "Offer focused optimization only.",
  avoidClaims: ["Do not claim poor mobile UX"],
  salesClassification: "POSSIBLE_REDESIGN_OPPORTUNITY",
};
const prospect = {
  name: "Strong Co",
  websiteResearch: {
    renderedResearch: {
      screenshots: { desktop: { path: "/d.png" }, mobile: { path: "/m.png" } },
    },
  },
};
const imageLoader = async () => ({
  type: "input_image",
  image_url: "data:image/png;base64,bW9jaw==",
  detail: "high",
});

test("commercial guard overrides an overly permissive recommendation", () => {
  const result = validateVisualAnalysis(output);
  assert.equal(result.redesignRecommended, false);
  assert.equal(result.commercialRedesignJustified, false);
  assert.equal(result.salesClassification, "OPTIMIZATION_ONLY");
  assert.equal(result.visualQualityScore, 8);
  assert.equal(result.whyPayForRedesign, null);
});

test("visual analysis accepts mocked vision and image dependencies", async () => {
  let request;
  const stages = [];
  const client = {
    responses: {
      create: async (value) => {
        request = value;
        return {
          id: "response_1",
          model: "gpt-4.1-mini",
          output_text: JSON.stringify(output),
        };
      },
    },
  };
  const result = await analyzeWebsiteVisuals(prospect, {
    client,
    imageLoader,
    onStage: (stage) => stages.push(stage),
    logger: () => {},
  });
  assert.equal(result.salesClassification, "OPTIMIZATION_ONLY");
  assert.equal(
    request.input[0].content.filter((item) => item.type === "input_image")
      .length,
    2,
  );
  assert.deepEqual(stages, [
    "stage_started",
    "screenshots_available",
    "screenshots_loaded",
    "model_invocation_attempted",
    "response_received",
    "response_validated",
  ]);
});

test("visual API failures retain sanitized diagnostics and are not swallowed", async () => {
  const client = {
    responses: {
      create: async () => {
        const error = new Error("429 no credits for sk-secretvalue");
        error.status = 429;
        error.code = "credit_balance_exhausted";
        throw error;
      },
    },
  };
  await assert.rejects(
    () =>
      analyzeWebsiteVisuals(prospect, {
        client,
        imageLoader,
        logger: () => {},
      }),
    (error) => {
      assert.equal(error.visualDiagnostics.status, 429);
      assert.equal(error.visualDiagnostics.code, "credit_balance_exhausted");
      assert.doesNotMatch(error.visualDiagnostics.message, /sk-secretvalue/);
      return true;
    },
  );
});
