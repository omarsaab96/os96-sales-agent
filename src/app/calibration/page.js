import { withDb } from "@/lib/page-data";
import CalibrationEvaluation from "@/models/CalibrationEvaluation";
import "@/models/Prospect";
import { calibrationMetrics } from "@/services/calibration-metrics";

export const dynamic = "force-dynamic";

export default async function CalibrationPage() {
  const data = await withDb(async () => {
    const evaluations = await CalibrationEvaluation.find().populate("prospectId").sort({ updatedAt: -1 }).lean();
    const rows = evaluations.filter((item) => item.prospectId).map((item) => ({ ...item, osClassification: item.prospectId.finalClassification || item.scoringSnapshot?.finalClassification || "MANUAL_REVIEW" }));
    return { rows, metrics: calibrationMetrics(rows) };
  }, { rows: [], metrics: calibrationMetrics([]) });
  const metrics = [["Evaluated prospects", data.metrics.evaluatedProspects], ["Exact agreement", `${data.metrics.exactAgreementPercent}%`], ["False positives", data.metrics.falsePositiveCount], ["False negatives", data.metrics.falseNegativeCount], ["Too aggressive", data.metrics.tooAggressiveCount], ["Too conservative", data.metrics.tooConservativeCount]];
  return <>
    <div className="header"><div><h1>Calibration</h1><p className="muted">Compare OS96 decisions with human review. False positives deserve particular attention.</p></div></div>
    {data.dbError && <div className="notice">{data.dbError}</div>}
    <div className="grid">{metrics.map(([label, value]) => <div className="card metric" key={label}><span className="muted">{label}</span><strong>{value}</strong></div>)}</div>
    <div className="table-wrap" style={{ marginTop: 16 }}><table><thead><tr><th>Company</th><th>Business Fit</th><th>Problem Severity</th><th>Sales Feasibility</th><th>OS96 Classification</th><th>Human Verdict</th><th>Agreement</th><th>Notes</th></tr></thead><tbody>
      {data.rows.map((item) => { const prospect = item.prospectId; const exact = item.humanVerdict !== "UNSURE" && item.humanVerdict === item.osClassification; return <tr key={String(item._id)}><td><a href={`/prospects/${prospect._id}`}><strong>{prospect.name}</strong></a></td><td>{prospect.businessFitScore ?? item.scoringSnapshot?.businessFitScore ?? 0}/30</td><td>{prospect.problemSeverityScore ?? item.scoringSnapshot?.problemSeverityScore ?? 0}/40</td><td>{prospect.salesFeasibilityScore ?? item.scoringSnapshot?.salesFeasibilityScore ?? 0}/30</td><td><span className="badge">{item.osClassification}</span></td><td>{item.humanVerdict}</td><td>{item.humanVerdict === "UNSURE" ? "Not comparable" : exact ? "Exact" : item.aiAssessment.replaceAll("AI_", "").replaceAll("_", " ")}</td><td>{item.notes || "—"}</td></tr>; })}
      {!data.rows.length && <tr><td colSpan="8" className="muted">Evaluate a researched prospect to start the calibration dataset.</td></tr>}
    </tbody></table></div>
  </>;
}
