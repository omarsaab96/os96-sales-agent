import { z } from "zod";
import { connectDb } from "@/lib/db";
import { ok, fail } from "@/lib/http";
import Prospect from "@/models/Prospect";
import CalibrationEvaluation from "@/models/CalibrationEvaluation";

const inputSchema = z.object({
  humanVerdict: z.enum(["STRONG_OPPORTUNITY", "POSSIBLE_OPPORTUNITY", "OPTIMIZATION_ONLY", "DO_NOT_PITCH", "UNSURE"]),
  aiAssessment: z.enum(["AI_CORRECT", "AI_TOO_AGGRESSIVE", "AI_TOO_CONSERVATIVE"]),
  notes: z.string().max(3000).optional().default(""),
});

export async function PUT(request, { params }) {
  try {
    await connectDb();
    const { id } = await params;
    const input = inputSchema.parse(await request.json());
    const prospect = await Prospect.findById(id).lean();
    if (!prospect) return ok({ error: "Not found" }, { status: 404 });
    const evaluation = await CalibrationEvaluation.findOneAndUpdate(
      { prospectId: id },
      {
        ...input,
        prospectId: id,
        campaignId: prospect.campaignId,
        scoringSnapshot: {
          businessFitScore: prospect.businessFitScore,
          problemSeverityScore: prospect.problemSeverityScore,
          salesFeasibilityScore: prospect.salesFeasibilityScore,
          leadPriority: prospect.leadPriority,
          finalClassification: prospect.finalClassification,
        },
      },
      { upsert: true, new: true, runValidators: true },
    );
    return ok(evaluation);
  } catch (error) {
    return fail(error, 400);
  }
}
