const RANK = { DO_NOT_PITCH: 0, OPTIMIZATION_ONLY: 1, POSSIBLE_OPPORTUNITY: 2, STRONG_OPPORTUNITY: 3 };

export function calibrationMetrics(evaluations) {
  const comparable = evaluations.filter((item) => item.humanVerdict !== "UNSURE" && item.osClassification in RANK);
  const exact = comparable.filter((item) => item.humanVerdict === item.osClassification).length;
  return {
    evaluatedProspects: evaluations.length,
    exactAgreementPercent: comparable.length ? Math.round((exact / comparable.length) * 100) : 0,
    falsePositiveCount: comparable.filter((item) => RANK[item.osClassification] > RANK[item.humanVerdict]).length,
    falseNegativeCount: comparable.filter((item) => RANK[item.osClassification] < RANK[item.humanVerdict]).length,
    tooAggressiveCount: evaluations.filter((item) => item.aiAssessment === "AI_TOO_AGGRESSIVE").length,
    tooConservativeCount: evaluations.filter((item) => item.aiAssessment === "AI_TOO_CONSERVATIVE").length,
  };
}
