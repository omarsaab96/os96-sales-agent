import { z } from "zod";
import {
  qualifyCommercialRedesign,
  WEBSITE_SALES_CLASSIFICATIONS,
} from "./commercial-redesign-qualification.js";
const metric = z.number().min(0).max(10),
  severity = z.enum(["none", "minor", "moderate", "major"]),
  classification = z.enum(WEBSITE_SALES_CLASSIFICATIONS);
const baseVisualAnalysisSchema = z.object({
  visualQualityScore: metric,
  mobileExperienceScore: metric,
  conversionExperienceScore: metric,
  brandPresentationScore: metric,
  redesignOpportunityScore: z.number().min(0).max(40),
  confidence: z.number().min(0).max(1),
  strengths: z.array(z.string().min(1)).max(10),
  weaknesses: z.array(z.string().min(1)).max(10),
  commercialProblems: z
    .array(
      z.object({
        problem: z.string().min(1),
        evidence: z.string().min(1),
        commercialImpact: z.string().min(1),
        severity: z.number().int().min(1).max(10),
      }),
    )
    .max(6),
  evidence: z.array(z.string().min(1)).max(15),
  redesignRecommended: z.boolean(),
  recommendationReason: z.string().min(1),
  strongestPitchAngle: z.string(),
  avoidClaims: z.array(z.string().min(1)).max(10),
  commercialRedesignJustified: z.boolean(),
  commercialSeverity: severity,
  likelyOwnerPerception: z.string().min(1),
  whyPayForRedesign: z.string().min(1).nullable(),
  whyNotPitch: z.string().min(1).nullable(),
  salesClassification: classification,
});
export const visualAnalysisSchema = baseVisualAnalysisSchema.superRefine(
  (data, context) => {
    if (data.commercialRedesignJustified !== data.redesignRecommended)
      context.addIssue({
        code: "custom",
        path: ["commercialRedesignJustified"],
        message:
          "Commercial justification and redesign recommendation must agree",
      });
    if (
      data.redesignRecommended &&
      (!data.whyPayForRedesign || data.whyNotPitch)
    )
      context.addIssue({
        code: "custom",
        path: ["whyPayForRedesign"],
        message:
          "A redesign recommendation requires whyPayForRedesign and no whyNotPitch",
      });
    if (
      !data.redesignRecommended &&
      (data.whyPayForRedesign || !data.whyNotPitch)
    )
      context.addIssue({
        code: "custom",
        path: ["whyNotPitch"],
        message:
          "A rejected redesign requires whyNotPitch and no whyPayForRedesign",
      });
    if (data.redesignRecommended && !data.commercialProblems.length)
      context.addIssue({
        code: "custom",
        path: ["commercialProblems"],
        message:
          "A redesign recommendation requires evidence-backed commercial problems",
      });
  },
);
export function validateVisualAnalysis(value) {
  const parsed = baseVisualAnalysisSchema.parse(value);
  return visualAnalysisSchema.parse(qualifyCommercialRedesign(parsed));
}
