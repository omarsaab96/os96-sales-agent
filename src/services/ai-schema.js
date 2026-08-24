import { z } from "zod";

export const aiResearchSchema = z.object({
  worthContacting: z.boolean(),
  confidence: z.number().min(0).max(1),
  commercialProblems: z.array(z.object({ problem: z.string().min(1), whyItMatters: z.string().min(1), evidence: z.string().min(1) })).max(3),
  recommendedService: z.string().min(1),
  estimatedDealMin: z.number().nonnegative(),
  estimatedDealMax: z.number().nonnegative(),
  bestPitchAngle: z.string().min(1),
  personalizedOpeningObservation: z.string().min(1),
  whatNotToClaim: z.array(z.string()),
  recommendedDecisionMakerRole: z.string().min(1),
}).refine((data) => data.estimatedDealMax >= data.estimatedDealMin, { message: "Maximum deal must be at least minimum deal" });

export function validateAiResearch(value) { return aiResearchSchema.parse(value); }
