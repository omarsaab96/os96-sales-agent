import * as cheerio from "cheerio";
import { renderWebsite } from "./website-renderer.js";
import { verifyWebsiteAvailability } from "./website-availability.js";

const CTA = /contact|book|quote|consult|enquire|inquire|get started|call|schedule|visit/i;

export async function researchWebsite(url, { fetchImpl = fetch, checkLinks = true, render = true, renderer = renderWebsite, storageKey, browserFactory, availabilityTimeoutMs = 8000 } = {}) {
  const result = { requestedUrl: url, accessible: false, socialLinks: [], emails: [], phones: [], brokenLinks: [], technologyHints: [] };
  const availability = await verifyWebsiteAvailability(url, { fetchImpl, renderer: render ? renderer : undefined, storageKey, browserFactory, timeoutMs: availabilityTimeoutMs });
  result.availability = { classification: availability.classification, checkedAt: availability.checkedAt, attempts: availability.attempts, evidence: availability.evidence };
  result.finalUrl = availability.finalUrl;
  result.renderedResearch = availability.renderedResearch;
  const response = availability.response;
  if (!response) {
    result.error = availability.evidence.at(-1) || "Website availability could not be verified";
    result.accessible = availability.classification === "AVAILABLE";
    return result;
  }

  result.httpStatus = response.status;
  result.finalUrl = response.url || result.finalUrl;
  result.redirected = result.finalUrl !== url;
  result.https = result.finalUrl.startsWith("https://");
  result.accessible = true;
  const html = (await response.text()).slice(0, 2_000_000);
  const $ = cheerio.load(html);
  const bodyText = $("body").text().replace(/\s+/g, " ").trim();
  const links = $("a[href]").map((_, element) => $(element).attr("href")).get();
  const buttons = $("a,button").map((_, element) => $(element).text().trim()).get().filter(Boolean);
  result.title = $("title").first().text().trim();
  result.metaDescription = $('meta[name="description"]').attr("content") || "";
  result.hasViewport = Boolean($('meta[name="viewport"]').length);
  result.headings = $("h1,h2,h3").slice(0, 20).map((_, element) => ({ level: element.tagName, text: $(element).text().trim() })).get();
  result.navigation = $("nav a").slice(0, 20).map((_, element) => $(element).text().trim()).get().filter(Boolean);
  result.primaryCta = buttons.find((text) => CTA.test(text)) || "";
  result.hasForm = $("form").length > 0;
  result.whatsappLinks = links.filter((item) => /wa\.me|whatsapp/i.test(item));
  result.socialLinks = links.filter((item) => /linkedin|instagram|facebook|x\.com|twitter|tiktok/i.test(item));
  result.emails = [...new Set([...links.filter((item) => item.startsWith("mailto:")).map((item) => item.slice(7).split("?")[0]), ...(bodyText.match(/[\w.+-]+@[\w.-]+\.[A-Za-z]{2,}/g) || [])])].slice(0, 10);
  result.phones = [...new Set(links.filter((item) => item.startsWith("tel:")).map((item) => item.slice(4)))].slice(0, 10);
  result.hasContactPath = result.hasForm || result.emails.length > 0 || result.phones.length > 0 || result.whatsappLinks.length > 0 || links.some((item) => /contact/i.test(item));
  const base = new URL(result.finalUrl);
  result.internalLinks = [...new Set(links.map((href) => { try { return new URL(href, base).href; } catch { return null; } }).filter((href) => href && new URL(href).hostname === base.hostname))].slice(0, 100);
  result.wordCount = bodyText ? bodyText.split(/\s+/).length : 0;
  if (/wp-content|wp-json/i.test(html)) result.technologyHints.push("WordPress");
  if (/shopify/i.test(html)) result.technologyHints.push("Shopify");
  if (/wixstatic|wix\.com/i.test(html)) result.technologyHints.push("Wix");
  if (checkLinks) {
    for (const link of result.internalLinks.slice(0, 5)) {
      try {
        const check = await fetchImpl(link, { method: "HEAD", redirect: "follow", signal: AbortSignal.timeout(4000) });
        if (check.status >= 400) result.brokenLinks.push({ url: link, status: check.status });
      } catch { result.brokenLinks.push({ url: link, status: "unreachable" }); }
    }
  }
  if (render && !result.renderedResearch) result.renderedResearch = await renderer(result.finalUrl, { storageKey, browserFactory });
  return result;
}
