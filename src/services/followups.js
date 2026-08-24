import FollowUp from "@/models/FollowUp";
import { recordEvent } from "@/services/events";
export async function scheduleFollowUps(prospect, from = new Date()) {
  const tasks = [];
  for (const dayOffset of [3,7,14]) { const dueAt = new Date(from); dueAt.setDate(dueAt.getDate() + dayOffset); tasks.push(await FollowUp.findOneAndUpdate({ prospectId: prospect._id, dayOffset }, { $setOnInsert: { dueAt, status: "PENDING" } }, { upsert: true, new: true })); }
  await recordEvent({ prospectId: prospect._id, campaignId: prospect.campaignId, type: "followup.created", metadata: { offsets: [3,7,14] } }); return tasks;
}
