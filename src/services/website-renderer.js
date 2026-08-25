import fs from "node:fs/promises";
import path from "node:path";

const VIEWPORTS = {
  desktop: { width: 1440, height: 1000 },
  mobile: { width: 390, height: 844, isMobile: true },
};
const CTA_PATTERN = "contact|book|quote|consult|enquire|inquire|get started|call|schedule|visit|shop|buy";

function safeKey(value) { return String(value || "prospect").replace(/[^a-zA-Z0-9_-]/g, "").slice(0, 80) || "prospect"; }

async function inspectPage(page, viewport) {
  return page.evaluate(({ viewport, ctaPattern }) => {
    const visible = (element) => { const style = getComputedStyle(element), rect = element.getBoundingClientRect(); return style.display !== "none" && style.visibility !== "hidden" && Number(style.opacity) > 0 && rect.width > 2 && rect.height > 2 && rect.bottom > 0 && rect.top < viewport.height; };
    const rectData = (element) => { const r = element.getBoundingClientRect(); return { left: Math.round(r.left), top: Math.round(r.top), right: Math.round(r.right), bottom: Math.round(r.bottom), width: Math.round(r.width), height: Math.round(r.height) }; };
    const ctaRegex = new RegExp(ctaPattern, "i");
    const ctas = [...document.querySelectorAll("a,button,input[type=submit]")].filter((el) => ctaRegex.test((el.innerText || el.value || el.getAttribute("aria-label") || "").trim())).map((el) => ({ text: (el.innerText || el.value || el.getAttribute("aria-label") || "").trim().slice(0, 100), visible: visible(el), rect: rectData(el) }));
    const navs = [...document.querySelectorAll("nav,[role=navigation],header")].filter(visible);
    const heroCandidates = [...document.querySelectorAll("main section,main>div,header+section,.hero,[class*=hero]")].filter((el) => { const rect = el.getBoundingClientRect(); return visible(el) && rect.top < viewport.height * .8 && rect.height >= 180 && Boolean(el.querySelector("h1,h2,img,video")); });
    const brokenImages = [...document.images].filter((img) => img.complete && img.naturalWidth === 0).map((img) => img.currentSrc || img.src).filter(Boolean).slice(0, 20);
    const clippedElements = [...document.querySelectorAll("h1,h2,h3,p,a,button,img,input")].filter(visible).filter((el) => { const r = el.getBoundingClientRect(); return r.left < -8 || r.right > document.documentElement.clientWidth + 8; }).slice(0, 20).map((el) => ({ tag: el.tagName, text: (el.innerText || el.alt || "").trim().slice(0, 80), rect: rectData(el) }));
    const keyElements = [...document.querySelectorAll("h1,h2,a,button,input,img")].filter(visible).slice(0, 80); const overlaps = [];
    for (let i=0;i<keyElements.length && overlaps.length<10;i++) for (let j=i+1;j<keyElements.length && overlaps.length<10;j++) { const a=keyElements[i].getBoundingClientRect(), b=keyElements[j].getBoundingClientRect(); const area=Math.max(0,Math.min(a.right,b.right)-Math.max(a.left,b.left))*Math.max(0,Math.min(a.bottom,b.bottom)-Math.max(a.top,b.top)); const smaller=Math.min(a.width*a.height,b.width*b.height); if(smaller>100 && area/smaller>.45 && !keyElements[i].contains(keyElements[j]) && !keyElements[j].contains(keyElements[i])) overlaps.push({ first:keyElements[i].tagName,second:keyElements[j].tagName }); }
    const overlays = [...document.querySelectorAll("body *")].filter((el) => { const s=getComputedStyle(el),r=el.getBoundingClientRect(); return visible(el) && ["fixed","sticky"].includes(s.position) && r.width*r.height > viewport.width*viewport.height*.3 && Number(s.zIndex||0)>0; }).slice(0,10).map((el)=>({tag:el.tagName,text:(el.innerText||"").trim().slice(0,100),coverage:Math.round((el.getBoundingClientRect().width*el.getBoundingClientRect().height)/(viewport.width*viewport.height)*100)}));
    return { documentWidth: document.documentElement.scrollWidth, documentHeight: document.documentElement.scrollHeight, clientWidth: document.documentElement.clientWidth, horizontalOverflow: document.documentElement.scrollWidth > document.documentElement.clientWidth + 4, clippedElements, overlappingElements: overlaps, navigationVisible: navs.length > 0, heroPresent: heroCandidates.length > 0, primaryCtaVisible: ctas.some((cta) => cta.visible && cta.rect.top < viewport.height), visibleCtas: ctas.filter((cta) => cta.visible).slice(0, 30), competingCtaCount: new Set(ctas.filter((cta)=>cta.visible).map((cta)=>cta.text.toLowerCase())).size, contactOrWhatsAppVisible: ctas.some((cta)=>cta.visible && /contact|call|whatsapp|enquire|inquire/i.test(cta.text)), brokenImages, intrusiveOverlays: overlays };
  }, { viewport, ctaPattern: CTA_PATTERN });
}

export async function renderWebsite(url, { storageKey, browserFactory, publicBase = "/research-screenshots", timeoutMs = 15000 } = {}) {
  const result = { rendered: false, screenshots: {}, desktop: null, mobile: null, consoleErrors: [], pageErrors: [], largeAssets: [], navigationAttempts: [] };
  let browser;
  try {
    if (!browserFactory) { process.env.PLAYWRIGHT_BROWSERS_PATH ||= path.join(process.cwd(), ".playwright-browsers"); const { chromium } = await import("playwright"); browserFactory = () => chromium.launch({ headless: true }); }
    browser = await browserFactory(); const directory = path.join(process.cwd(), "public", "research-screenshots", safeKey(storageKey)); await fs.mkdir(directory, { recursive: true });
    for (const [name, viewport] of Object.entries(VIEWPORTS)) {
      const context = await browser.newContext({ viewport: { width: viewport.width, height: viewport.height }, isMobile: viewport.isMobile || false, deviceScaleFactor: 1 }); const page = await context.newPage();
      page.on("console", (message) => { if (message.type() === "error" && result.consoleErrors.length < 20) result.consoleErrors.push(message.text().slice(0,500)); }); page.on("pageerror", (error) => { if (result.pageErrors.length < 20) result.pageErrors.push(error.message.slice(0,500)); });
      const navigationResponse = await page.goto(url, { waitUntil: "domcontentloaded", timeout: timeoutMs });
      result.navigationAttempts.push({ viewport: name, requestedUrl: url, finalUrl: page.url(), status: navigationResponse?.status() || null });
      await page.waitForTimeout(800);
      const evidence = await inspectPage(page, viewport); const assets = await page.evaluate(() => performance.getEntriesByType("resource").filter((x) => x.transferSize > 1_000_000).map((x) => ({ url:x.name,bytes:x.transferSize,type:x.initiatorType })).slice(0,20)); result.largeAssets.push(...assets);
      const fullPage = evidence.documentHeight <= (name === "desktop" ? 3000 : 2400); const filename = `${name}.png`, filePath = path.join(directory, filename); await page.screenshot({ path: filePath, fullPage, ...(fullPage ? {} : { clip: { x:0,y:0,width:viewport.width,height:Math.min(evidence.documentHeight,name === "desktop" ? 2200 : 1800) } }) });
      result[name] = evidence; result.screenshots[name] = { path: `${publicBase}/${safeKey(storageKey)}/${filename}`, width: viewport.width, height: fullPage ? evidence.documentHeight : Math.min(evidence.documentHeight, name === "desktop" ? 2200 : 1800), fullPage, capturedAt: new Date().toISOString() }; await context.close();
    }
    result.largeAssets = [...new Map(result.largeAssets.map((x)=>[x.url,x])).values()]; result.rendered = true; result.responsiveBehavior = !result.mobile.horizontalOverflow && result.mobile.clientWidth <= VIEWPORTS.mobile.width; return result;
  } catch (error) { result.error = error.message; return result; } finally { await browser?.close().catch(()=>{}); }
}
