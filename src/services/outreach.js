import OpenAI from "openai";
const BANNED = /i hope this message finds you well/i;
export function fallbackOutreach(prospect) {
  const observation = prospect.personalizedObservation || prospect.aiAnalysis?.personalizedOpeningObservation || prospect.detectedIssues?.[0] || "I noticed the website could make the next step clearer";
  return [
    { channel: "email", subject: `An idea for ${prospect.name}'s website`, content: `Hi — I came across ${prospect.name} while looking at ${prospect.industry || "businesses"} in ${prospect.city || prospect.country}. ${observation}. I have a practical idea for improving that path — happy to send it over if useful.` },
    { channel: "linkedin", content: `Hey — came across ${prospect.name} in ${prospect.city || prospect.country}. ${observation}. I sketched an idea that may help; happy to share it.` },
    { channel: "whatsapp", content: `Hi — I found ${prospect.name} while researching local ${prospect.industry || "businesses"}. ${observation}. I had a quick website idea—would it be useful if I sent it over?` },
  ];
}
export async function generateOutreach(prospect, { client } = {}) {
  if (!process.env.OPENAI_API_KEY && !client) return fallbackOutreach(prospect);
  client ||= new OpenAI({ apiKey: process.env.OPENAI_API_KEY });
  const response = await client.responses.create({ model: process.env.OPENAI_MODEL || "gpt-4.1-mini", instructions: "Write brief, human outreach using exactly one supplied verified observation. Create email, LinkedIn/DM, and WhatsApp variants. Never invent. No exaggerated promise, generic AI language, or 'I hope this message finds you well'. Create curiosity, not a long pitch. Return JSON array with channel, subject (email only), content.", input: JSON.stringify({ name: prospect.name, city: prospect.city, industry: prospect.industry, observation: prospect.personalizedObservation, research: prospect.websiteResearch, problems: prospect.aiAnalysis?.commercialProblems }), text: { format: { type: "json_object" } } });
  const parsed = JSON.parse(response.output_text); const drafts = Array.isArray(parsed) ? parsed : parsed.drafts;
  if (!Array.isArray(drafts) || drafts.some((x) => !x.content || BANNED.test(x.content))) throw new Error("Invalid outreach response"); return drafts;
}
