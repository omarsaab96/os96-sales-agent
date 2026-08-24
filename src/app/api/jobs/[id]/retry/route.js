import { connectDb } from "@/lib/db"; import Job from "@/models/Job"; import { runJob } from "@/services/jobs"; import { ok, fail } from "@/lib/http";
export async function POST(_request, { params }) { try { await connectDb(); const { id } = await params; await Job.findByIdAndUpdate(id, { status: "pending", error: "" }); return ok(await runJob(id)); } catch (e) { return fail(e, 400); } }
