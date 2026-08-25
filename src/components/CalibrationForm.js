"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";

export default function CalibrationForm({ prospectId, evaluation }) {
  const [message, setMessage] = useState("");
  const [busy, setBusy] = useState(false);
  const router = useRouter();
  async function submit(event) {
    event.preventDefault();
    setBusy(true);
    setMessage("");
    const body = Object.fromEntries(new FormData(event.currentTarget));
    const response = await fetch(`/api/prospects/${prospectId}/calibration`, {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(body),
    });
    const data = await response.json();
    setBusy(false);
    if (!response.ok) return setMessage(data.error || "Could not save evaluation");
    setMessage("Calibration evaluation saved.");
    router.refresh();
  }
  return (
    <form className="card stack" onSubmit={submit}>
      <h2>Human calibration</h2>
      <p className="muted">Record a verdict for analysis only. This does not change prompts or send outreach.</p>
      <label><span>Human verdict</span><select name="humanVerdict" defaultValue={evaluation?.humanVerdict || "UNSURE"}>{[
        ["STRONG_OPPORTUNITY", "Strong opportunity"], ["POSSIBLE_OPPORTUNITY", "Possible opportunity"],
        ["OPTIMIZATION_ONLY", "Optimization only"], ["DO_NOT_PITCH", "Do not pitch"], ["UNSURE", "Unsure"],
      ].map(([value, label]) => <option value={value} key={value}>{label}</option>)}</select></label>
      <label><span>AI assessment</span><select name="aiAssessment" defaultValue={evaluation?.aiAssessment || "AI_CORRECT"}>
        <option value="AI_CORRECT">AI was correct</option><option value="AI_TOO_AGGRESSIVE">AI was too aggressive</option><option value="AI_TOO_CONSERVATIVE">AI was too conservative</option>
      </select></label>
      <label><span>Notes (optional)</span><textarea name="notes" rows="4" maxLength="3000" defaultValue={evaluation?.notes || ""} /></label>
      {message && <div className="notice">{message}</div>}
      <button disabled={busy}>{busy ? "Saving…" : "Save evaluation"}</button>
    </form>
  );
}
