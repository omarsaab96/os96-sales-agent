import Event from "@/models/Event";
export function recordEvent({ prospectId, campaignId, type, title, metadata }) { return Event.create({ prospectId, campaignId, type, title: title || type, metadata }); }
