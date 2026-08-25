import Prospect from "@/models/Prospect";
import "@/models/Campaign";
import { researchWebsite } from "@/services/website-research";
import { scoreProspect } from "@/services/scoring";
import { runAiResearch } from "@/services/ai-research";
import {
  analyzeWebsiteVisuals,
  sanitizeVisualError,
} from "@/services/visual-analysis";
import { recordEvent } from "@/services/events";

const ACTIVE_LIFECYCLE = [
  "READY_FOR_OUTREACH",
  "APPROVED",
  "CONTACTED",
  "FOLLOW_UP",
  "REPLIED",
  "INTERESTED",
  "MEETING",
  "PROPOSAL",
  "WON",
  "REJECTED",
  "LOST",
  "ARCHIVED",
];
function stageEntry(stage, details = {}) {
  return { stage, at: new Date().toISOString(), ...details };
}
function visualFailure(message, details = {}) {
  const error = new Error(message);
  error.name = "VisualAnalysisError";
  error.visualDiagnostics = { ...details, message };
  return error;
}

export async function researchAndScore(prospectId, options = {}) {
  const prospect = await Prospect.findById(prospectId).populate("campaignId");
  if (!prospect) throw new Error("Prospect not found");
  const isReanalysis = Boolean(prospect.lastResearchedAt),
    originalStatus = prospect.status;
  prospect.status = "RESEARCHING";
  await prospect.save();
  prospect.websiteResearch = prospect.website
    ? await researchWebsite(prospect.website, {
        ...options,
        storageKey: String(prospect._id),
      })
    : { accessible: false, error: "No website supplied" };
  prospect.visualAnalysis = null;
  const rendered = prospect.websiteResearch.renderedResearch,
    diagnostic = {
      status: "pending",
      model:
        process.env.OPENAI_VISION_MODEL ||
        process.env.OPENAI_MODEL ||
        "gpt-4.1-mini",
      keyConfigured: Boolean(
        process.env.OPENAI_API_KEY || options.visualClient,
      ),
      startedAt: new Date().toISOString(),
      stages: [],
    };
  let pendingFailure = null;
  const recordStage = (stage, details = {}) =>
    diagnostic.stages.push(stageEntry(stage, details));
  recordStage("stage_started", {
    screenshotsAvailable: Boolean(
      rendered?.screenshots?.desktop?.path &&
        rendered?.screenshots?.mobile?.path,
    ),
  });
  if (!prospect.websiteResearch.accessible) {
    diagnostic.status = "not_applicable";
    diagnostic.reason =
      "Website was not accessible; visual analysis requires a rendered page.";
    recordStage("not_applicable", { reason: diagnostic.reason });
  } else if (!rendered?.rendered) {
    diagnostic.status = "failed";
    diagnostic.error = sanitizeVisualError(
      visualFailure(
        `Visual analysis required input missing: successful browser render${rendered?.error ? ` (${rendered.error})` : ""}`,
      ),
    );
    recordStage("failure", diagnostic.error);
    pendingFailure = visualFailure(diagnostic.error.message, diagnostic);
  } else if (
    !rendered.screenshots?.desktop?.path ||
    !rendered.screenshots?.mobile?.path
  ) {
    const missing = [
      !rendered.screenshots?.desktop?.path && "desktop screenshot",
      !rendered.screenshots?.mobile?.path && "mobile screenshot",
    ].filter(Boolean);
    diagnostic.status = "failed";
    diagnostic.error = sanitizeVisualError(
      visualFailure(
        `Visual analysis required input missing: ${missing.join(", ")}`,
      ),
    );
    recordStage("failure", diagnostic.error);
    pendingFailure = visualFailure(diagnostic.error.message, diagnostic);
  } else if (
    !process.env.OPENAI_API_KEY &&
    !options.visualClient &&
    !options.visualAnalyzer
  ) {
    diagnostic.status = "failed";
    diagnostic.error = sanitizeVisualError(
      visualFailure(
        "Visual analysis required input missing: OPENAI_API_KEY runtime environment variable",
      ),
    );
    recordStage("failure", diagnostic.error);
    pendingFailure = visualFailure(diagnostic.error.message, diagnostic);
  } else {
    try {
      const analyzer = options.visualAnalyzer || analyzeWebsiteVisuals;
      prospect.visualAnalysis = {
        ...(await analyzer(prospect.toObject(), {
          client: options.visualClient,
          onStage: recordStage,
        })),
        analyzedAt: new Date().toISOString(),
      };
      diagnostic.status = "completed";
      diagnostic.completedAt = new Date().toISOString();
    } catch (error) {
      diagnostic.status = "failed";
      diagnostic.error = sanitizeVisualError(error);
      diagnostic.completedAt = new Date().toISOString();
      prospect.visualAnalysis = {
        error: diagnostic.error.message,
        diagnostics: diagnostic.error,
        analyzedAt: diagnostic.completedAt,
      };
      pendingFailure = visualFailure(
        `Visual AI analysis failed: ${diagnostic.error.message}`,
        diagnostic,
      );
    }
  }
  if (
    diagnostic.status === "failed" &&
    !diagnostic.stages.some((item) => item.stage === "failure")
  )
    recordStage(
      "failure",
      diagnostic.error || { message: "Unknown visual analysis failure" },
    );
  if (pendingFailure)
    console.error(
      JSON.stringify({
        scope: "visual_analysis",
        stage: "failure_persisting",
        at: new Date().toISOString(),
        prospectId: String(prospect._id),
        error: diagnostic.error || pendingFailure.visualDiagnostics,
      }),
    );
  prospect.websiteResearch = {
    ...prospect.websiteResearch,
    visualAnalysisStage: diagnostic,
  };
  const score = scoreProspect(prospect.toObject());
  Object.assign(prospect, score);
  prospect.lastResearchedAt = new Date();
  const redesignSalesOpportunity = ["STRONG_OPPORTUNITY", "POSSIBLE_OPPORTUNITY"].includes(score.finalClassification);
  prospect.status = ACTIVE_LIFECYCLE.includes(originalStatus)
    ? originalStatus
    : score.leadPriority >=
          prospect.campaignId.qualificationThreshold && redesignSalesOpportunity
      ? "QUALIFIED"
      : "SCORED";
  if (prospect.websiteResearch.emails?.[0] && !prospect.email)
    prospect.email = prospect.websiteResearch.emails[0];
  prospect.socialLinks = [
    ...new Set([
      ...(prospect.socialLinks || []),
      ...(prospect.websiteResearch.socialLinks || []),
    ]),
  ];
  recordStage("result_persisted", {
    prospectId: String(prospect._id),
    websiteOpportunityScore: prospect.websiteOpportunityScore,
    finalClassification: prospect.finalClassification,
    leadPriority: prospect.leadPriority,
  });
  prospect.markModified("websiteResearch");
  prospect.markModified("visualAnalysis");
  await prospect.save();
  console.info(
    JSON.stringify({
      scope: "visual_analysis",
      stage: "result_persisted",
      at: new Date().toISOString(),
      prospectId: String(prospect._id),
      status: diagnostic.status,
      websiteOpportunityScore: prospect.websiteOpportunityScore,
    }),
  );
  await recordEvent({
    prospectId,
    campaignId: prospect.campaignId._id,
    type: "prospect.researched",
    metadata: {
      reanalysis: isReanalysis,
      rendered: Boolean(rendered?.rendered),
      visualAnalysis: diagnostic.status,
    },
  });
  await recordEvent({
    prospectId,
    campaignId: prospect.campaignId._id,
    type: "prospect.scored",
    metadata: { leadPriority: score.leadPriority, classification: score.finalClassification },
  });
  if (prospect.status === "QUALIFIED")
    await recordEvent({
      prospectId,
      campaignId: prospect.campaignId._id,
      type: "prospect.qualified",
    });
  if (pendingFailure) throw pendingFailure;
  return prospect;
}
export async function enrichWithAi(prospectId, options = {}) {
  const prospect = await Prospect.findById(prospectId);
  if (!prospect) throw new Error("Prospect not found");
  const analysis = await runAiResearch(prospect.toObject(), options);
  prospect.aiAnalysis = analysis;
  prospect.recommendedOffer = analysis.recommendedService;
  prospect.estimatedDealMin = analysis.estimatedDealMin;
  prospect.estimatedDealMax = analysis.estimatedDealMax;
  prospect.salesAngle = analysis.bestPitchAngle;
  prospect.personalizedObservation = analysis.personalizedOpeningObservation;
  prospect.researchSummary = analysis.commercialProblems
    .map((x) => x.problem)
    .join("; ");
  await prospect.save();
  return prospect;
}
