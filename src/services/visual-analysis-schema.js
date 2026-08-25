import { z } from "zod";
const metric = z.number().min(0).max(10);
export const visualAnalysisSchema = z.object({
  visualQualityScore: metric, mobileExperienceScore: metric, conversionExperienceScore: metric, brandPresentationScore: metric,
  redesignOpportunityScore: z.number().min(0).max(40), confidence: z.number().min(0).max(1),
  strengths: z.array(z.string().min(1)).max(10), weaknesses: z.array(z.string().min(1)).max(10),
  commercialProblems: z.array(z.object({ problem:z.string().min(1), evidence:z.string().min(1), commercialImpact:z.string().min(1), severity:z.number().int().min(1).max(10) })).max(6),
  evidence: z.array(z.string().min(1)).max(15), redesignRecommended: z.boolean(), recommendationReason: z.string().min(1), strongestPitchAngle: z.string(), avoidClaims: z.array(z.string().min(1)).max(10),
}).superRefine((data, context) => { if (!data.redesignRecommended && data.redesignOpportunityScore > 15) context.addIssue({ code:"custom", path:["redesignOpportunityScore"], message:"A non-recommendation cannot have a high redesign opportunity score" }); if (!data.redesignRecommended && !data.recommendationReason.toLowerCase().startsWith("do not pitch website redesign")) context.addIssue({ code:"custom",path:["recommendationReason"],message:"A non-recommendation must explicitly say: Do not pitch website redesign." }); if (data.redesignRecommended && !data.commercialProblems.length) context.addIssue({ code:"custom", path:["commercialProblems"], message:"A redesign recommendation requires evidence-backed commercial problems" }); });
export function validateVisualAnalysis(value) { return visualAnalysisSchema.parse(value); }
