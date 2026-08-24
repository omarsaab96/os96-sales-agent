import Job from "@/models/Job";
import { discoverCampaign } from "@/services/discovery";
import { researchAndScore, enrichWithAi } from "@/services/prospect-workflow";
const handlers = { discovery: (p) => discoverCampaign(p.campaignId), websiteResearch: (p) => researchAndScore(p.prospectId), scoring: (p) => researchAndScore(p.prospectId), aiResearch: (p) => enrichWithAi(p.prospectId) };
export async function runJob(jobId) { const job = await Job.findById(jobId); if (!job) throw new Error("Job not found"); const handler = handlers[job.type]; if (!handler) throw new Error(`No handler for ${job.type}`); job.status = "running"; job.attempts += 1; job.startedAt = new Date(); job.error = ""; await job.save(); try { job.result = await handler(job.payload); job.status = "completed"; job.completedAt = new Date(); } catch (error) { job.status = "failed"; job.error = error.message; job.completedAt = new Date(); } await job.save(); return job; }
