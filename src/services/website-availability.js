const BOT_STATUSES = new Set([401, 403, 429]);

function cleanError(error) {
  return String(error?.message || error || "Unknown failure").slice(0, 300);
}

export function classifyRequestError(error) {
  const message = `${error?.name || ""} ${error?.code || ""} ${error?.cause?.code || ""} ${cleanError(error)}`.toLowerCase();
  if (/timeout|timed out|aborterror/.test(message)) return "TIMEOUT";
  if (/enotfound|eai_again|dns|getaddrinfo|name_not_resolved/.test(message)) return "DNS_FAILURE";
  if (/certificate|ssl|tls|cert_|self signed|unable_to_verify/.test(message)) return "SSL_FAILURE";
  if (/403|429|access denied|captcha|bot|forbidden/.test(message)) return "BOT_BLOCKED";
  if (/econnrefused|econnreset|socket|network|fetch failed/.test(message)) return "TEMPORARY_FAILURE";
  return "UNKNOWN";
}

export function websiteVariants(rawUrl) {
  const input = /^https?:\/\//i.test(rawUrl || "") ? rawUrl : `https://${rawUrl}`;
  const parsed = new URL(input);
  const bareHost = parsed.hostname.replace(/^www\./i, "");
  const hosts = parsed.hostname.startsWith("www.") ? [parsed.hostname, bareHost] : [parsed.hostname, `www.${bareHost}`];
  const protocols = [parsed.protocol, parsed.protocol === "https:" ? "http:" : "https:"];
  return [...new Set(protocols.flatMap((protocol) => hosts.map((host) => {
    const candidate = new URL(parsed.href);
    candidate.protocol = protocol;
    candidate.hostname = host;
    return candidate.href;
  })))].slice(0, 4);
}

function evidenceFor(attempt) {
  if (attempt.status) return `${attempt.method} ${attempt.url} returned HTTP ${attempt.status}${attempt.outcome === "BOT_BLOCKED" ? " (possible crawler restriction)" : ""}.`;
  return `${attempt.method} ${attempt.url} failed: ${attempt.errorClass} (${attempt.error}).`;
}

function finalClassification(attempts) {
  const failures = attempts.map((attempt) => attempt.outcome);
  if (failures.includes("BOT_BLOCKED")) return "BOT_BLOCKED";
  if (failures.length && failures.every((value) => value === "DNS_FAILURE")) return "DNS_FAILURE";
  if (failures.length && failures.every((value) => value === "SSL_FAILURE")) return "SSL_FAILURE";
  if (failures.length && failures.every((value) => value === "TIMEOUT")) return "TIMEOUT";
  const customerFailures = attempts.filter((attempt) => ["DNS_FAILURE", "SSL_FAILURE"].includes(attempt.outcome) || (attempt.status && attempt.status >= 500));
  const browserFailed = attempts.some((attempt) => attempt.method === "browser" && attempt.outcome !== "AVAILABLE");
  if (customerFailures.length >= 2 && browserFailed) return "CONFIRMED_DOWN";
  if (failures.some((value) => ["TIMEOUT", "TEMPORARY_FAILURE"].includes(value))) return "TEMPORARY_FAILURE";
  return "UNKNOWN";
}

export async function verifyWebsiteAvailability(rawUrl, { fetchImpl = fetch, renderer, storageKey, browserFactory, timeoutMs = 8000 } = {}) {
  let variants;
  try {
    variants = websiteVariants(rawUrl);
  } catch (error) {
    const attempt = { method: "validation", url: String(rawUrl || ""), outcome: "UNKNOWN", errorClass: "UNKNOWN", error: cleanError(error) };
    return { classification: "UNKNOWN", checkedAt: new Date().toISOString(), attempts: [attempt], evidence: [evidenceFor(attempt)] };
  }
  const attempts = [];
  let response;
  let availableUrl;
  for (const url of [variants[0], variants[0], ...variants.slice(1)]) {
    try {
      const current = await fetchImpl(url, { redirect: "follow", signal: AbortSignal.timeout(timeoutMs), headers: { "User-Agent": "OS96SalesResearch/1.0 (+public website audit)" } });
      const outcome = BOT_STATUSES.has(current.status) ? "BOT_BLOCKED" : current.status < 500 ? "AVAILABLE" : "TEMPORARY_FAILURE";
      attempts.push({ method: "http", url, status: current.status, outcome });
      if (outcome === "AVAILABLE") { response = current; availableUrl = current.url || url; break; }
    } catch (error) {
      const errorClass = classifyRequestError(error);
      attempts.push({ method: "http", url, outcome: errorClass, errorClass, error: cleanError(error) });
    }
  }
  let renderedResearch;
  if (!response && renderer) {
    for (const url of variants.slice(0, 2)) {
      renderedResearch = await renderer(url, { storageKey, browserFactory, timeoutMs });
      const outcome = renderedResearch?.rendered ? "AVAILABLE" : classifyRequestError(renderedResearch?.error);
      attempts.push({ method: "browser", url, status: renderedResearch?.navigationAttempts?.[0]?.status || undefined, outcome, errorClass: outcome === "AVAILABLE" ? undefined : outcome, error: renderedResearch?.error ? cleanError(renderedResearch.error) : undefined });
      if (outcome === "AVAILABLE") { availableUrl = url; break; }
    }
  }
  const classification = response || renderedResearch?.rendered ? "AVAILABLE" : finalClassification(attempts);
  return { classification, checkedAt: new Date().toISOString(), attempts, evidence: attempts.map(evidenceFor), response, finalUrl: availableUrl, renderedResearch: renderedResearch?.rendered ? renderedResearch : undefined };
}
