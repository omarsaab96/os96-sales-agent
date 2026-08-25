import Image from "next/image";
import { notFound } from "next/navigation";
import { connectDb } from "@/lib/db";
import { formatMoney, serialize } from "@/lib/utils";
import Prospect from "@/models/Prospect";
import "@/models/Campaign";
import Event from "@/models/Event";
import OutreachDraft from "@/models/OutreachDraft";
import ActionButton from "@/components/ActionButton";
import ContactForm from "@/components/ContactForm";
import DraftEditor from "@/components/DraftEditor";
import CalibrationForm from "@/components/CalibrationForm";
import CalibrationEvaluation from "@/models/CalibrationEvaluation";
export const dynamic = "force-dynamic";
function Reasons({ title, score, max, reasons = [] }) {
  return (
    <div>
      <div className="header compact">
        <strong>{title}</strong>
        <span>
          {score}/{max}
        </span>
      </div>
      {reasons.map((reason, index) => (
        <div className="reason" key={`${reason.signal}-${index}`}>
          <span>
            {reason.signal}
            <small className="muted block">{reason.evidence}</small>
          </span>
          <strong>+{reason.points}</strong>
        </div>
      ))}
    </div>
  );
}
function Screenshot({ title, shot }) {
  return (
    <div className="screenshot">
      <strong>{title}</strong>
      {shot ? (
        <>
          <a href={shot.path} target="_blank" rel="noreferrer">
            <Image
              src={shot.path}
              width={shot.width}
              height={shot.height}
              unoptimized
              alt={`${title} website screenshot`}
            />
          </a>
          <small className="muted block">
            {shot.width}×{shot.height}px ·{" "}
            {shot.fullPage ? "full page" : "bounded capture"}
          </small>
        </>
      ) : (
        <div className="notice">Not captured</div>
      )}
    </div>
  );
}
function WebsiteAnalysis({ prospect }) {
  const research = prospect.websiteResearch || {},
    rendered = research.renderedResearch || {},
    visual = prospect.visualAnalysis;
  return (
    <section className="card stack website-analysis">
      <div className="header compact">
        <div>
          <h2>Website Analysis</h2>
          <p className="muted">
            Screenshots and evidence from the latest research run.
          </p>
        </div>
        {prospect.lastResearchedAt && (
          <small className="muted">
            {new Date(prospect.lastResearchedAt).toLocaleString()}
          </small>
        )}
      </div>
      {rendered.error && (
        <div className="notice error">Rendering failed: {rendered.error}</div>
      )}
      <div className="stack availability-evidence">
        <div className="header compact">
          <h3>Website availability</h3>
          <strong>{research.availability?.classification || "UNKNOWN"}</strong>
        </div>
        {research.availability?.evidence?.map((item, index) => (
          <small className="muted" key={`${item}-${index}`}>
            {item}
          </small>
        ))}
        {!research.availability?.evidence?.length && (
          <small className="muted">No multi-attempt availability evidence recorded.</small>
        )}
      </div>
      <div className="screenshot-grid">
        <Screenshot title="Desktop" shot={rendered.screenshots?.desktop} />
        <Screenshot title="Mobile" shot={rendered.screenshots?.mobile} />
      </div>
      <div className="sales-classification">
        <small>Website sales classification</small>
        <strong>
          {(prospect.websiteSalesClassification || "NOT_CLASSIFIED").replaceAll(
            "_",
            " ",
          )}
        </strong>
        {visual?.likelyOwnerPerception && (
          <span>{visual.likelyOwnerPerception}</span>
        )}
      </div>
      <div className="grid">
        <div className="stack">
          <h3>Deterministic UX evidence</h3>
          <div>
            Responsive behavior:{" "}
            {rendered.responsiveBehavior === undefined
              ? "Unknown"
              : rendered.responsiveBehavior
                ? "No obvious viewport failure"
                : "Problem detected"}
          </div>
          <div>
            Mobile overflow:{" "}
            {rendered.mobile?.horizontalOverflow ? "Detected" : "Not detected"}
          </div>
          <div>
            Mobile navigation:{" "}
            {rendered.mobile?.navigationVisible ? "Visible" : "Not detected"}
          </div>
          <div>
            Hero structure:{" "}
            {rendered.desktop?.heroPresent ? "Detected" : "Not detected"}
          </div>
          <div>
            Mobile CTA:{" "}
            {rendered.mobile?.primaryCtaVisible ? "Visible" : "Not detected"}
          </div>
          <div>
            Broken images:{" "}
            {Math.max(
              rendered.mobile?.brokenImages?.length || 0,
              rendered.desktop?.brokenImages?.length || 0,
            )}
          </div>
          <div>
            Page/console errors:{" "}
            {(rendered.pageErrors?.length || 0) +
              (rendered.consoleErrors?.length || 0)}
          </div>
        </div>
        <div className="stack">
          <h3>Visual assessment</h3>
          {visual?.redesignRecommended !== undefined ? (
            <>
              <div
                className={
                  visual.redesignRecommended ? "notice" : "notice good"
                }
              >
                <strong>
                  {visual.redesignRecommended
                    ? "Redesign recommended"
                    : "Do not pitch website redesign"}
                </strong>
                <br />
                {visual.recommendationReason}
              </div>
              <div className="analysis-metrics">
                <span>
                  Visual <strong>{visual.visualQualityScore}/10</strong>
                </span>
                <span>
                  Mobile <strong>{visual.mobileExperienceScore}/10</strong>
                </span>
                <span>
                  Conversion{" "}
                  <strong>{visual.conversionExperienceScore}/10</strong>
                </span>
                <span>
                  Brand <strong>{visual.brandPresentationScore}/10</strong>
                </span>
                <span>
                  Opportunity{" "}
                  <strong>{visual.redesignOpportunityScore}/40</strong>
                </span>
                <span>
                  Confidence{" "}
                  <strong>{Math.round(visual.confidence * 100)}%</strong>
                </span>
              </div>
              <div>
                <strong>Strongest pitch angle:</strong>{" "}
                {visual.strongestPitchAngle || "None recommended"}
              </div>
              <div>
                <strong>Commercial severity:</strong>{" "}
                {visual.commercialSeverity || "Unknown"}
              </div>
              <div>
                <strong>
                  {visual.commercialRedesignJustified
                    ? "Why an owner may pay:"
                    : "Why not pitch:"}
                </strong>{" "}
                {visual.commercialRedesignJustified
                  ? visual.whyPayForRedesign
                  : visual.whyNotPitch}
              </div>
            </>
          ) : (
            <div className="notice">
              {visual?.error
                ? `Visual analysis failed: ${visual.error}`
                : "Visual AI analysis was not run. Configure OpenAI and research again."}
            </div>
          )}
        </div>
      </div>
      {visual?.redesignRecommended !== undefined && (
        <div className="grid">
          <div>
            <h3>Strengths</h3>
            {visual.strengths?.map((item) => (
              <div className="positive" key={item}>
                {item}
              </div>
            ))}
          </div>
          <div>
            <h3>Weaknesses</h3>
            {visual.weaknesses?.map((item) => (
              <div className="issue" key={item}>
                {item}
              </div>
            ))}
          </div>
        </div>
      )}
      <div>
        <h3>
          Problem Severity reasons · {prospect.problemSeverityScore ?? prospect.websiteOpportunityScore}/40
        </h3>
        {prospect.scoreReasons?.websiteOpportunity?.map((reason, index) => (
          <div className="reason" key={`${reason.signal}-${index}`}>
            <span>
              <strong>{reason.signal}</strong>
              <small className="muted block">
                {reason.evidence} ·{" "}
                {reason.source === "visual_ai"
                  ? "visual AI"
                  : "deterministic evidence"}
              </small>
            </span>
            <strong>+{reason.points}</strong>
          </div>
        ))}
        {!prospect.scoreReasons?.websiteOpportunity?.length && (
          <p className="muted">
            No evidence-backed website opportunity points were awarded.
          </p>
        )}
      </div>
    </section>
  );
}
export default async function Detail({ params }) {
  await connectDb();
  const { id } = await params;
  const [prospect, events, drafts, evaluation] = await Promise.all([
    Prospect.findById(id).populate("campaignId").lean(),
    Event.find({ prospectId: id }).sort({ createdAt: -1 }).lean(),
    OutreachDraft.find({ prospectId: id }).sort({ createdAt: -1 }).lean(),
    CalibrationEvaluation.findOne({ prospectId: id }).lean(),
  ]);
  if (!prospect) notFound();
  const ai = prospect.aiAnalysis;
  return (
    <>
      <div className="header">
        <div>
          <h1>{prospect.name}</h1>
          <p className="muted">
            {prospect.industry} · {prospect.city}, {prospect.country}
          </p>
        </div>
        <div className="actions">
          <ActionButton url={`/api/prospects/${id}/research`}>
            {prospect.lastResearchedAt ? "Research again" : "Research & score"}
          </ActionButton>
          <ActionButton className="secondary" url={`/api/prospects/${id}/ai`}>
            Run AI analysis
          </ActionButton>
          <ActionButton
            className="secondary"
            url={`/api/prospects/${id}/outreach`}
          >
            Generate outreach
          </ActionButton>
        </div>
      </div>
      <div className="grid">
        <section className="card stack">
          <h2>Company</h2>
          <div>
            <strong>Website</strong>
            <br />
            {prospect.website ? (
              <a href={prospect.website} target="_blank" rel="noreferrer">
                {prospect.website}
              </a>
            ) : (
              "No website"
            )}
          </div>
          <div>
            <strong>Phone</strong>
            <br />
            {prospect.phone || "Unknown"}
          </div>
          <div>
            <strong>Email</strong>
            <br />
            {prospect.email || "Unknown"}
          </div>
          <div>
            <strong>Address</strong>
            <br />
            {prospect.address || "Unknown"}
          </div>
          <div>
            <strong>Google presence</strong>
            <br />
            {prospect.googleRating || "Unknown"} stars ·{" "}
            {prospect.googleReviewCount || 0} reviews
          </div>
          <span className="badge">{prospect.status}</span>
        </section>
        <section className="card stack">
          <div className="qualification-result">
            <small>Final classification</small>
            <strong>{prospect.finalClassification?.replaceAll("_", " ") || "NOT YET SCORED"}</strong>
          </div>
          <h2>Lead Priority <span className="score">{prospect.leadPriority ?? prospect.totalOpportunityScore}/100</span></h2>
          <Reasons
            title="Business Fit"
            score={prospect.businessFitScore ?? prospect.businessQualityScore}
            max={30}
            reasons={prospect.qualificationScoreReasons?.businessFit || prospect.scoreReasons?.businessQuality}
          />
          <Reasons
            title="Problem Severity"
            score={prospect.problemSeverityScore ?? prospect.websiteOpportunityScore}
            max={40}
            reasons={prospect.qualificationScoreReasons?.problemSeverity || prospect.scoreReasons?.websiteOpportunity}
          />
          <Reasons
            title="Sales Feasibility"
            score={prospect.salesFeasibilityScore ?? prospect.buyingSignalScore}
            max={30}
            reasons={prospect.qualificationScoreReasons?.salesFeasibility || prospect.scoreReasons?.buyingSignals}
          />
          {prospect.qualificationReasons?.map((reason) => <small className="muted" key={reason}>{reason}</small>)}
        </section>
      </div>
      <WebsiteAnalysis prospect={prospect} />
      <div className="grid">
        <section className="card stack">
          <h2>Research</h2>
          {prospect.detectedIssues?.map((x) => (
            <div className="issue" key={x}>
              {x}
            </div>
          ))}
          {prospect.websiteResearch ? (
            <>
              <div>
                HTTP: {prospect.websiteResearch.httpStatus || "Unavailable"} ·
                HTTPS: {prospect.websiteResearch.https ? "Yes" : "No/unknown"}
              </div>
              <div>Title: {prospect.websiteResearch.title || "Missing"}</div>
              <div>
                CTA: {prospect.websiteResearch.primaryCta || "Not found"}
              </div>
              <div>
                Words: {prospect.websiteResearch.wordCount ?? "Unknown"} ·
                Internal links:{" "}
                {prospect.websiteResearch.internalLinks?.length || 0}
              </div>
              <details>
                <summary>Raw evidence</summary>
                <pre>{JSON.stringify(prospect.websiteResearch, null, 2)}</pre>
              </details>
            </>
          ) : (
            <p className="muted">Not researched yet.</p>
          )}
        </section>
        <section className="card stack">
          <h2>AI Business Analysis</h2>
          {ai ? (
            <>
              <div>
                <strong>Worth contacting:</strong>{" "}
                {ai.worthContacting ? "Yes" : "No"} · confidence{" "}
                {Math.round(ai.confidence * 100)}%
              </div>
              {ai.commercialProblems?.map((x, index) => (
                <div className="issue" key={index}>
                  <strong>{x.problem}</strong>
                  <br />
                  {x.whyItMatters}
                  <small className="muted block">Evidence: {x.evidence}</small>
                </div>
              ))}
              <div>
                <strong>Recommended offer:</strong> {ai.recommendedService}
              </div>
              <div>
                <strong>Deal:</strong> {formatMoney(ai.estimatedDealMin)}–
                {formatMoney(ai.estimatedDealMax)}
              </div>
              <div>
                <strong>Pitch angle:</strong> {ai.bestPitchAngle}
              </div>
              <div>
                <strong>Observation:</strong>{" "}
                {ai.personalizedOpeningObservation}
              </div>
            </>
          ) : (
            <p className="muted">Business analysis has not run.</p>
          )}
        </section>
      </div>
      <section className="card stack">
        <div className="header compact">
          <h2>Contact & lifecycle</h2>
          <div className="actions">
            {prospect.status === "APPROVED" && (
              <ActionButton
                url={`/api/prospects/${id}`}
                method="PATCH"
                body={{ status: "CONTACTED" }}
              >
                Mark contacted
              </ActionButton>
            )}
            {prospect.status === "CONTACTED" && (
              <ActionButton
                url={`/api/prospects/${id}`}
                method="PATCH"
                body={{ status: "REPLIED" }}
              >
                Mark replied
              </ActionButton>
            )}
            {prospect.status === "REPLIED" && (
              <ActionButton
                url={`/api/prospects/${id}`}
                method="PATCH"
                body={{ status: "INTERESTED" }}
              >
                Mark interested
              </ActionButton>
            )}
          </div>
        </div>
        <div>
          {[prospect.email, prospect.phone, ...(prospect.socialLinks || [])]
            .filter(Boolean)
            .join(" · ") || "No verified contact channels found."}
        </div>
        {prospect.decisionMakers?.map((contact, index) => (
          <div className="reason" key={index}>
            <span>
              <strong>{contact.name || contact.role || "Contact"}</strong>
              <small className="muted block">
                {[
                  contact.role,
                  contact.email,
                  contact.phone,
                  contact.linkedinUrl,
                ]
                  .filter(Boolean)
                  .join(" · ")}
              </small>
            </span>
          </div>
        ))}
        <ContactForm prospectId={id} />
      </section>
      <CalibrationForm prospectId={id} evaluation={evaluation ? serialize(evaluation) : null} />
      <h2>Outreach drafts</h2>
      <div className="grid">
        {drafts.map((draft) => (
          <DraftEditor key={String(draft._id)} draft={serialize(draft)} />
        ))}
        {!drafts.length && (
          <div className="card muted">
            Generate drafts after research. Drafts are never sent automatically.
          </div>
        )}
      </div>
      <h2>Activity</h2>
      <div className="card timeline">
        {events.map((event) => (
          <div className="reason" key={String(event._id)}>
            <span>
              <strong>{event.title || event.type}</strong>
              <small className="muted block">
                {new Date(event.createdAt).toLocaleString()}
              </small>
            </span>
          </div>
        ))}
      </div>
    </>
  );
}
