import test from "node:test";
import assert from "node:assert/strict";
import { calibrationMetrics } from "../src/services/calibration-metrics.js";

test("calibration metrics distinguish false positives and false negatives", () => {
  const metrics = calibrationMetrics([
    { osClassification: "STRONG_OPPORTUNITY", humanVerdict: "DO_NOT_PITCH", aiAssessment: "AI_TOO_AGGRESSIVE" },
    { osClassification: "DO_NOT_PITCH", humanVerdict: "POSSIBLE_OPPORTUNITY", aiAssessment: "AI_TOO_CONSERVATIVE" },
    { osClassification: "OPTIMIZATION_ONLY", humanVerdict: "OPTIMIZATION_ONLY", aiAssessment: "AI_CORRECT" },
    { osClassification: "MANUAL_REVIEW", humanVerdict: "UNSURE", aiAssessment: "AI_CORRECT" },
  ]);
  assert.equal(metrics.evaluatedProspects, 4);
  assert.equal(metrics.exactAgreementPercent, 33);
  assert.equal(metrics.falsePositiveCount, 1);
  assert.equal(metrics.falseNegativeCount, 1);
  assert.equal(metrics.tooAggressiveCount, 1);
  assert.equal(metrics.tooConservativeCount, 1);
});
