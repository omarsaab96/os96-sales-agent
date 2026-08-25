# OS96 Sales Agent Architecture

## Purpose

OS96 Sales Agent is a single-user internal application that discovers UAE businesses, researches their public websites, scores genuine commercial opportunity, and prepares human-approved outreach.

## Runtime shape

The V1 is one Next.js App Router application backed by MongoDB. UI pages and REST route handlers share domain services. Worker services consume MongoDB-backed jobs in-process when explicitly triggered through the UI or API; the worker boundary is kept separate so it can later move to a dedicated process.

```text
Browser -> Next.js pages -> REST route handlers -> domain services -> Mongoose -> MongoDB
                                              |-> Google Places API
                                              |-> public company websites
                                              |-> OpenAI API
```

No outbound message is sent. All generated copy remains a draft until a human approves it and manually records contact.

## Modules

- `src/app`: App Router pages, layouts, and REST endpoints.
- `src/components`: reusable server and client UI components.
- `src/models`: Mongoose models for campaigns, prospects, jobs, outreach drafts, follow-ups, and events.
- `src/lib`: database connection, validation, HTTP helpers, constants, and utilities.
- `src/services`: discovery, deterministic website research, scoring, AI research, outreach generation, follow-up scheduling, lifecycle transitions, events, and job execution.
- `tests`: Node test runner unit tests with external services mocked.

## Core data flow

1. A campaign produces bounded provider queries by industry and city.
2. Google Places results are normalized and upserted by campaign plus provider ID/domain.
3. Website research fetches only public pages with strict timeouts, then Playwright captures bounded desktop/mobile screenshots and rendered DOM evidence.
4. A dedicated vision-capable OpenAI stage evaluates visual, mobile, brand, and conversion quality from screenshots plus deterministic evidence. Its strict schema permits an explicit do-not-pitch conclusion.
5. Deterministic scoring combines verified technical/UX issues and evidence-cited visual commercial problems; every awarded point retains its reason and source.
6. OpenAI business research receives only structured collected evidence and returns schema-validated JSON.
6. Prospects at the campaign threshold move to `QUALIFIED`; others remain `SCORED` for review.
7. Outreach variants are generated from verified observations and stored as drafts.
8. Human approval and manual `CONTACTED` transition schedule day 3, 7, and 14 follow-ups.

## Reliability and safety

- Discovery has a campaign daily cap, finite query set, request pacing, and provider error capture.
- Website fetches and browser navigation use timeouts, bounded screenshots, safe protocols, and graceful failures.
- Browser/vision failures are stored as evidence and cannot block scoring from the evidence that remains available.
- Re-analysis replaces current research, screenshots, and scores without deleting activity history or regressing an active sales lifecycle.
- Unverified scoring signals remain unknown and receive no invented points.
- AI output is JSON-schema constrained and validated again locally.
- Jobs have explicit state, attempts, timestamps, errors, and retry support.
- Lifecycle changes are validated and written to the activity timeline.
- V1 never sends email or messages, accesses authenticated pages, or fabricates contacts.

## Deployment assumptions

V1 can run locally or as a standard Node-hosted Next.js application with a reachable MongoDB instance. Long-lived/high-volume worker infrastructure is deliberately deferred; individual and bounded batch jobs are suitable for validating the first campaign.
