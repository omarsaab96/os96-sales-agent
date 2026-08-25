import Job from "@/models/Job";
import { discoverCampaign } from "@/services/discovery";
import { researchAndScore, enrichWithAi } from "@/services/prospect-workflow";
const handlers = {
  discovery: (p) => discoverCampaign(p.campaignId),
  websiteResearch: (p) => researchAndScore(p.prospectId),
  scoring: (p) => researchAndScore(p.prospectId),
  aiResearch: (p) => enrichWithAi(p.prospectId),
};
function safeError(error) {
  return String(error?.message || "Unknown job failure").replace(
    /sk-[a-zA-Z0-9_-]+/g,
    "[REDACTED]",
  );
}
export async function runJob(jobId) {
  const job = await Job.findById(jobId);
  if (!job) throw new Error("Job not found");
  const handler = handlers[job.type];
  if (!handler) throw new Error(`No handler for ${job.type}`);
  job.status = "running";
  job.attempts += 1;
  job.startedAt = new Date();
  job.error = "";
  job.debug = { stage: "handler_started", at: new Date().toISOString() };
  await job.save();
  try {
    job.result = await handler(job.payload);
    job.status = "completed";
    job.completedAt = new Date();
    job.debug = { stage: "handler_completed", at: new Date().toISOString() };
  } catch (error) {
    job.status = "failed";
    job.error = safeError(error);
    job.debug = {
      stage: "handler_failed",
      at: new Date().toISOString(),
      failure: error.visualDiagnostics || {
        name: error.name || "Error",
        message: job.error,
      },
    };
    job.completedAt = new Date();
    console.error(
      JSON.stringify({
        scope: "job",
        stage: "handler_failed",
        jobId: String(job._id),
        jobType: job.type,
        error: job.error,
        debug: job.debug.failure,
      }),
    );
  }
  await job.save();
  return job;
}
