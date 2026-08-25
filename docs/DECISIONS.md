# OS96 Sales Agent Decisions

## D001: JavaScript with JSDoc where useful

The specification prefers JavaScript. Runtime validators protect external boundaries, while focused JSDoc documents service contracts without adding a compile step.

## D002: MongoDB-backed explicit jobs

V1 uses a `Job` collection and an explicit runner rather than Redis. This keeps setup small, makes failures visible, and supports retry while preserving a future worker-process boundary.

## D003: Deterministic evidence precedes AI

Website facts and scores are computed without AI. OpenAI receives that evidence and may interpret it, but cannot add observations. Missing evidence remains unknown.

## D004: Bounded discovery

Searches are the finite product of configured cities and industries, stopped at the campaign daily target. Google Places pagination is deliberately bounded and paced.

## D005: Campaign-scoped deduplication

Prospects are unique within a campaign by Google Place ID when present and normalized domain when present. Service-level matching handles either key before upsert; sparse compound indexes enforce each available identifier.

## D006: Native Node test runner

The application uses `node --test` for business logic. This avoids a heavy testing framework and makes external provider mocks straightforward.

## D007: Manual outreach only

Draft approval changes workflow state but does not send anything. Marking a prospect contacted is a deliberate manual action and is the only trigger for suggested follow-up tasks.

## D008: Separate rendered evidence from visual judgment

Playwright records reproducible DOM/layout signals and bounded screenshots, but does not claim to judge aesthetics. A separate vision analysis uses both desktop and mobile evidence, returns a strict validated schema, and can explicitly reject website redesign as the wrong offer. Accessible-site deterministic points are capped so visual claims cannot be implied from technical completeness alone.

## D009: Visual analysis failures fail the research job

Deterministic research and scoring are persisted even when the visual provider fails, but the overall research job is marked failed. Sanitized stage diagnostics are stored on both the prospect and job, logged server-side, and displayed in the prospect UI. Missing credentials, screenshots, quota, invalid output, and schema failures must never appear as a successful or silently skipped analysis.

## D010: Website quality and redesign sellability are separate decisions

Visual quality scores describe the site honestly. A deterministic commercial gate separately decides whether the evidence is strong enough to justify cold-selling a USD 1,500–3,500 redesign. Strong sites with only minor issues are classified as optimization-only or do-not-pitch, and cannot automatically enter QUALIFIED even when non-website signals lift their total score above the campaign threshold.

## D011: Website unavailability requires corroboration

A single server-side fetch failure is not sales evidence. Research retries a finite set of protocol and hostname variants and uses browser navigation as an independent check. Only confirmed downtime, DNS failure, or SSL failure receives major opportunity points; bot blocks and ambiguous failures are retained for human review without being presented as customer-facing downtime.

## D012: Qualification is gated by problem severity

Business Fit, Problem Severity, and Sales Feasibility remain independently explainable. Lead Priority is weighted rather than summed, and its maximum is capped by the Problem Severity classification gate. Existing score fields remain populated as compatibility aliases during V1 migration. Human calibration evaluations are stored separately and never alter prompts or scoring automatically.

## Deferred

Authentication, multi-tenancy, billing, automated sending, authenticated scraping, headless visual audits, Redis queues, and third-party contact enrichment are outside V1.
