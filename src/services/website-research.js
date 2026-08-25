import * as cheerio from "cheerio";
import { renderWebsite } from "./website-renderer.js";

const CTA = /contact|book|quote|consult|enquire|inquire|get started|call|schedule|visit/i;
export async function researchWebsite(url, { fetchImpl = fetch, checkLinks = true, render = true, renderer = renderWebsite, storageKey, browserFactory } = {}) {
  const result = { requestedUrl: url, accessible: false, socialLinks: [], emails: [], phones: [], brokenLinks: [], technologyHints: [] };
  if (!/^https?:\/\//i.test(url || "")) url = `https://${url}`;
  try {
    const response = await fetchImpl(url, { redirect: "follow", signal: AbortSignal.timeout(12000), headers: { "User-Agent": "OS96SalesResearch/1.0 (+public website audit)" } });
    result.httpStatus = response.status; result.finalUrl = response.url || url; result.redirected = result.finalUrl !== url; result.https = result.finalUrl.startsWith("https://");
    if (!response.ok) { result.error = `HTTP ${response.status}`; return result; }
    const html = (await response.text()).slice(0, 2_000_000); const $ = cheerio.load(html); const bodyText = $("body").text().replace(/\s+/g, " ").trim();
    const links = $("a[href]").map((_, el) => $(el).attr("href")).get(); const buttons = $("a,button").map((_, el) => $(el).text().trim()).get().filter(Boolean);
    result.accessible = true; result.title = $("title").first().text().trim(); result.metaDescription = $('meta[name="description"]').attr("content") || "";
    result.hasViewport = Boolean($('meta[name="viewport"]').length); result.headings = $("h1,h2,h3").slice(0,20).map((_, el) => ({ level: el.tagName, text: $(el).text().trim() })).get();
    result.navigation = $("nav a").slice(0,20).map((_, el) => $(el).text().trim()).get().filter(Boolean); result.primaryCta = buttons.find((text) => CTA.test(text)) || "";
    result.hasForm = $("form").length > 0; result.whatsappLinks = links.filter((x) => /wa\.me|whatsapp/i.test(x)); result.socialLinks = links.filter((x) => /linkedin|instagram|facebook|x\.com|twitter|tiktok/i.test(x));
    result.emails = [...new Set([...links.filter((x) => x.startsWith("mailto:")).map((x) => x.slice(7).split("?")[0]), ...(bodyText.match(/[\w.+-]+@[\w.-]+\.[A-Za-z]{2,}/g) || [])])].slice(0,10);
    result.phones = [...new Set(links.filter((x) => x.startsWith("tel:")).map((x) => x.slice(4)))].slice(0,10); result.hasContactPath = result.hasForm || result.emails.length > 0 || result.phones.length > 0 || result.whatsappLinks.length > 0 || links.some((x) => /contact/i.test(x));
    const base = new URL(result.finalUrl); result.internalLinks = [...new Set(links.map((href) => { try { return new URL(href, base).href; } catch { return null; } }).filter((href) => href && new URL(href).hostname === base.hostname))].slice(0,100); result.wordCount = bodyText ? bodyText.split(/\s+/).length : 0;
    if (/wp-content|wp-json/i.test(html)) result.technologyHints.push("WordPress"); if (/shopify/i.test(html)) result.technologyHints.push("Shopify"); if (/wixstatic|wix\.com/i.test(html)) result.technologyHints.push("Wix");
    if (checkLinks) for (const link of result.internalLinks.slice(0,5)) { try { const check = await fetchImpl(link, { method: "HEAD", redirect: "follow", signal: AbortSignal.timeout(4000) }); if (check.status >= 400) result.brokenLinks.push({ url: link, status: check.status }); } catch { result.brokenLinks.push({ url: link, status: "unreachable" }); } }
    if (render) result.renderedResearch = await renderer(result.finalUrl, { storageKey, browserFactory });
    return result;
  } catch (error) { result.error = error.name === "TimeoutError" ? "Request timed out" : error.message; return result; }
}
