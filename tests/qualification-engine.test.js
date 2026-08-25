import test from "node:test";
import assert from "node:assert/strict";
import { scoreProspect } from "../src/services/scoring.js";

const strongBusiness = { name: "Established Studio", industry: "interior design", googleRating: 4.8, googleReviewCount: 180, phone: "+971500000000", email: "hello@example.test", website: "https://example.test" };
const strongResearch = { accessible: true, availability: { classification: "AVAILABLE" }, hasViewport: true, title: "Studio", metaDescription: "Interior design studio", primaryCta: "Book consultation", hasContactPath: true, wordCount: 600, brokenLinks: [], socialLinks: ["https://instagram.com/example"], renderedResearch: { rendered: true, mobile: { horizontalOverflow: false, clippedElements: [], overlappingElements: [], navigationVisible: true, primaryCtaVisible: true, competingCtaCount: 1, brokenImages: [], intrusiveOverlays: [] }, desktop: { heroPresent: true, brokenImages: [] }, pageErrors: [], largeAssets: [] } };
const strongVisual = { redesignRecommended: false, commercialRedesignJustified: false, salesClassification: "DO_NOT_PITCH_WEBSITE", redesignOpportunityScore: 4, commercialProblems: [], recommendationReason: "The site is strong.", evidence: ["Clear presentation"] };
const poorVisual = { redesignRecommended: true, commercialRedesignJustified: true, salesClassification: "STRONG_REDESIGN_OPPORTUNITY", redesignOpportunityScore: 32, commercialProblems: [{ problem: "Presentation materially undersells the business", evidence: "Services and project proof have no usable visual hierarchy", commercialImpact: "Prospects cannot assess quality or reach an inquiry decision", severity: 9 }], recommendationReason: "Major presentation and conversion weakness.", evidence: ["Poor hierarchy", "Weak inquiry path"], strongestPitchAngle: "Rebuild the service-to-inquiry path" };

test("excellent business plus excellent website is do-not-pitch despite easy contact", () => {
  const score = scoreProspect({ ...strongBusiness, websiteResearch: strongResearch, visualAnalysis: strongVisual });
  assert.equal(score.finalClassification, "DO_NOT_PITCH");
  assert.ok(score.businessFitScore >= 24);
  assert.ok(score.leadPriority <= 39);
});

test("excellent business plus terrible website is a strong opportunity", () => {
  const score = scoreProspect({ ...strongBusiness, websiteResearch: strongResearch, visualAnalysis: poorVisual });
  assert.equal(score.finalClassification, "STRONG_OPPORTUNITY");
  assert.ok(score.problemSeverityScore >= 26);
});

test("poor business plus terrible website requires manual review", () => {
  const score = scoreProspect({ name: "Unverified", website: "https://example.test", websiteResearch: strongResearch, visualAnalysis: poorVisual });
  assert.equal(score.finalClassification, "MANUAL_REVIEW");
  assert.ok(score.businessFitScore < 10);
});

test("good business plus mediocre website is a possible opportunity", () => {
  const visualAnalysis = { ...poorVisual, salesClassification: "POSSIBLE_REDESIGN_OPPORTUNITY", redesignOpportunityScore: 21, commercialProblems: [{ ...poorVisual.commercialProblems[0], severity: 6 }] };
  const score = scoreProspect({ ...strongBusiness, googleRating: 4.3, googleReviewCount: 50, websiteResearch: strongResearch, visualAnalysis });
  assert.equal(score.finalClassification, "POSSIBLE_OPPORTUNITY");
  assert.ok(score.problemSeverityScore >= 17 && score.problemSeverityScore <= 25);
});

test("confirmed-down website is a strong opportunity for a strong business", () => {
  const score = scoreProspect({ ...strongBusiness, websiteResearch: { accessible: false, availability: { classification: "CONFIRMED_DOWN", evidence: ["Repeated HTTP 503 plus browser failure"] } } });
  assert.equal(score.problemSeverityScore, 34);
  assert.equal(score.finalClassification, "STRONG_OPPORTUNITY");
});

test("crawler blocked website is manual review rather than downtime", () => {
  const score = scoreProspect({ ...strongBusiness, websiteResearch: { accessible: false, availability: { classification: "BOT_BLOCKED", evidence: ["HTTP 403 bot challenge"] } } });
  assert.equal(score.problemSeverityScore, 0);
  assert.equal(score.finalClassification, "MANUAL_REVIEW");
});

test("beautiful desktop plus broken mobile produces meaningful problem severity", () => {
  const websiteResearch = { ...strongResearch, renderedResearch: { ...strongResearch.renderedResearch, mobile: { horizontalOverflow: true, clippedElements: [{ tag: "H1" }], overlappingElements: [{ first: "A", second: "BUTTON" }], navigationVisible: false, primaryCtaVisible: false, competingCtaCount: 1, brokenImages: [], intrusiveOverlays: [] } } };
  const score = scoreProspect({ ...strongBusiness, websiteResearch });
  assert.ok(score.problemSeverityScore >= 17);
  assert.equal(score.finalClassification, "POSSIBLE_OPPORTUNITY");
});

test("weak website without a reachable contact has low sales feasibility", () => {
  const unreachable = scoreProspect({ ...strongBusiness, phone: undefined, email: undefined, socialLinks: [], websiteResearch: { ...strongResearch, socialLinks: [], emails: [], phones: [], whatsappLinks: [] }, visualAnalysis: poorVisual });
  const reachable = scoreProspect({ ...strongBusiness, websiteResearch: strongResearch, visualAnalysis: poorVisual });
  assert.equal(unreachable.salesFeasibilityScore, 2);
  assert.ok(unreachable.leadPriority < reachable.leadPriority);
});
