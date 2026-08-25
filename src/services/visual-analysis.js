import fs from "node:fs/promises";
import path from "node:path";
import OpenAI from "openai";
import { validateVisualAnalysis } from "./visual-analysis-schema.js";

const stringArray = { type: "array", maxItems: 10, items: { type: "string" } };
const schema = {
  type: "object",
  additionalProperties: false,
  required: [
    "visualQualityScore",
    "mobileExperienceScore",
    "conversionExperienceScore",
    "brandPresentationScore",
    "redesignOpportunityScore",
    "confidence",
    "strengths",
    "weaknesses",
    "commercialProblems",
    "evidence",
    "redesignRecommended",
    "recommendationReason",
    "strongestPitchAngle",
    "avoidClaims",
    "commercialRedesignJustified",
    "commercialSeverity",
    "likelyOwnerPerception",
    "whyPayForRedesign",
    "whyNotPitch",
    "salesClassification",
  ],
  properties: {
    visualQualityScore: { type: "number", minimum: 0, maximum: 10 },
    mobileExperienceScore: { type: "number", minimum: 0, maximum: 10 },
    conversionExperienceScore: { type: "number", minimum: 0, maximum: 10 },
    brandPresentationScore: { type: "number", minimum: 0, maximum: 10 },
    redesignOpportunityScore: { type: "number", minimum: 0, maximum: 40 },
    confidence: { type: "number", minimum: 0, maximum: 1 },
    strengths: stringArray,
    weaknesses: stringArray,
    commercialProblems: {
      type: "array",
      maxItems: 6,
      items: {
        type: "object",
        additionalProperties: false,
        required: ["problem", "evidence", "commercialImpact", "severity"],
        properties: {
          problem: { type: "string" },
          evidence: { type: "string" },
          commercialImpact: { type: "string" },
          severity: { type: "integer", minimum: 1, maximum: 10 },
        },
      },
    },
    evidence: { ...stringArray, maxItems: 15 },
    redesignRecommended: { type: "boolean" },
    recommendationReason: { type: "string" },
    strongestPitchAngle: { type: "string" },
    avoidClaims: stringArray,
    commercialRedesignJustified: { type: "boolean" },
    commercialSeverity: {
      type: "string",
      enum: ["none", "minor", "moderate", "major"],
    },
    likelyOwnerPerception: { type: "string" },
    whyPayForRedesign: { type: ["string", "null"] },
    whyNotPitch: { type: ["string", "null"] },
    salesClassification: {
      type: "string",
      enum: [
        "STRONG_REDESIGN_OPPORTUNITY",
        "POSSIBLE_REDESIGN_OPPORTUNITY",
        "OPTIMIZATION_ONLY",
        "DO_NOT_PITCH_WEBSITE",
      ],
    },
  },
};

const instructions = `Act as a senior web designer, UX consultant, conversion specialist, and skeptical digital sales qualifier. OS96 is not a generic website audit tool. Its decision is whether this prospect is strong enough to justify spending time cold-selling a USD 1,500–3,500 redesign.

Evaluate the screenshots honestly for visual design, modernity, brand credibility, hierarchy, typography/readability, spacing/layout, mobile experience, navigation, service/portfolio/product presentation, CTA prominence, conversion path, and professional impression. Do not lower honest quality scores to manufacture an opportunity.

Recommend redesign only with substantial evidence that the current site materially undersells the business, harms credibility, creates meaningful usability problems, or adds significant conversion friction. Small spacing or typography refinements, minor contrast issues, multiple CTAs, isolated overlap, and minor mobile improvements are optimization findings and must not justify redesign by themselves.

Explicitly answer: Would a reasonable owner of this website plausibly see enough value to pay USD 1,500–3,500 for a redesign after a cold approach? commercialRedesignJustified must represent that answer.

Guardrail: when visualQualityScore >= 7, mobileExperienceScore >= 7, brandPresentationScore >= 7, conversionExperienceScore >= 6, and there is no major usability or conversion failure, normally set commercialRedesignJustified=false, redesignRecommended=false, and classify OPTIMIZATION_ONLY or DO_NOT_PITCH_WEBSITE unless unusually strong contrary evidence is cited.

Severity meanings: none=no material weakness; minor=incremental optimization only; moderate=credible commercial weakness that might justify a redesign; major=clear material harm. STRONG_REDESIGN_OPPORTUNITY requires major evidence. POSSIBLE_REDESIGN_OPPORTUNITY requires at least moderate evidence and plausible owner value. Every commercial problem must cite visible or deterministic evidence. If not justified, whyPayForRedesign must be null and whyNotPitch must explain why. Return only schema-valid JSON.`;

export function sanitizeVisualError(error) {
  const message = String(
    error?.message || "Unknown visual analysis failure",
  ).replace(/sk-[a-zA-Z0-9_-]+/g, "[REDACTED]");
  return {
    name: error?.name || "Error",
    message,
    status: error?.status || null,
    code: error?.code || null,
    type: error?.type || null,
    param: error?.param || null,
  };
}
function defaultLog(stage, details = {}, level = "info") {
  const entry = {
    scope: "visual_analysis",
    stage,
    at: new Date().toISOString(),
    ...details,
  };
  (level === "error" ? console.error : console.info)(JSON.stringify(entry));
}
async function imageContent(relativePath) {
  const absolute = path.join(
    process.cwd(),
    "public",
    relativePath.replace(/^\//, ""),
  );
  const buffer = await fs.readFile(absolute);
  return {
    content: {
      type: "input_image",
      image_url: `data:image/png;base64,${buffer.toString("base64")}`,
      detail: "high",
    },
    bytes: buffer.length,
  };
}

export async function analyzeWebsiteVisuals(
  prospect,
  {
    client,
    model = process.env.OPENAI_VISION_MODEL ||
      process.env.OPENAI_MODEL ||
      "gpt-4.1-mini",
    imageLoader = imageContent,
    onStage,
    logger = defaultLog,
  } = {},
) {
  const emit = (stage, details = {}, level = "info") => {
    logger(stage, details, level);
    onStage?.(stage, details);
  };
  try {
    emit("stage_started", {
      prospectId: String(prospect._id || "unknown"),
      model,
      keyConfigured: Boolean(process.env.OPENAI_API_KEY || client),
    });
    const rendered = prospect.websiteResearch?.renderedResearch,
      desktop = rendered?.screenshots?.desktop?.path,
      mobile = rendered?.screenshots?.mobile?.path,
      missing = [
        !desktop && "desktop screenshot",
        !mobile && "mobile screenshot",
      ].filter(Boolean);
    if (missing.length)
      throw new Error(
        `Visual analysis required input missing: ${missing.join(", ")}`,
      );
    emit("screenshots_available", { desktopPath: desktop, mobilePath: mobile });
    if (!client && !process.env.OPENAI_API_KEY)
      throw new Error(
        "Visual analysis required input missing: OPENAI_API_KEY runtime environment variable",
      );
    client ||= new OpenAI({ apiKey: process.env.OPENAI_API_KEY });
    const loaded = await Promise.all([
        imageLoader(desktop),
        imageLoader(mobile),
      ]),
      images = loaded.map((item) => item.content || item);
    emit("screenshots_loaded", {
      desktopBytes: loaded[0].bytes || null,
      mobileBytes: loaded[1].bytes || null,
      transport: "base64_data_url",
    });
    const context = {
      offer: {
        service: "Custom website redesign and development",
        dealRangeUsd: [1500, 3500],
        salesMotion: "cold outreach",
      },
      business: {
        name: prospect.name,
        industry: prospect.industry,
        city: prospect.city,
        country: prospect.country,
        rating: prospect.googleRating,
        reviewCount: prospect.googleReviewCount,
      },
      deterministicEvidence: {
        title: prospect.websiteResearch.title,
        headings: prospect.websiteResearch.headings,
        primaryCta: prospect.websiteResearch.primaryCta,
        wordCount: prospect.websiteResearch.wordCount,
        browser: rendered,
      },
    };
    emit("model_invocation_attempted", { model, imageCount: images.length });
    const response = await client.responses.create({
      model,
      instructions,
      input: [
        {
          role: "user",
          content: [
            { type: "input_text", text: JSON.stringify(context) },
            ...images,
          ],
        },
      ],
      text: {
        format: {
          type: "json_schema",
          name: "visual_website_sales_qualification",
          strict: true,
          schema,
        },
      },
    });
    emit("response_received", {
      model: response.model || model,
      responseId: response.id || null,
      hasOutputText: Boolean(response.output_text),
    });
    if (!response.output_text)
      throw new Error(
        `OpenAI visual response contained no output_text${response.status ? ` (status: ${response.status})` : ""}`,
      );
    let parsed;
    try {
      parsed = JSON.parse(response.output_text);
    } catch {
      throw new Error("OpenAI visual response was not valid JSON");
    }
    const validated = validateVisualAnalysis(parsed);
    emit("response_validated", {
      redesignRecommended: validated.redesignRecommended,
      commercialRedesignJustified: validated.commercialRedesignJustified,
      commercialSeverity: validated.commercialSeverity,
      salesClassification: validated.salesClassification,
      redesignOpportunityScore: validated.redesignOpportunityScore,
      confidence: validated.confidence,
    });
    return validated;
  } catch (error) {
    const safe = sanitizeVisualError(error);
    emit("failure", safe, "error");
    error.visualDiagnostics = safe;
    throw error;
  }
}
