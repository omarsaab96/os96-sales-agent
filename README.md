# OS96 Sales Agent

OS96 Sales Agent is a single-user internal sales intelligence tool. It discovers UAE businesses, inspects public website evidence, applies deterministic opportunity scoring, asks OpenAI for evidence-constrained commercial analysis, and prepares outreach drafts for human approval. It never sends messages automatically.

## Stack

- Next.js 16 App Router and React 19
- JavaScript, server components, REST route handlers, and clean CSS
- MongoDB with Mongoose
- Google Places Text Search for discovery
- OpenAI Responses API with structured JSON output
- Cheerio for deterministic public website inspection
- Playwright/Chromium for bounded desktop and mobile rendering
- Native Node test runner

The domain flow and safety boundaries are detailed in [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md). Implementation choices are recorded in [docs/DECISIONS.md](docs/DECISIONS.md).

## Requirements

- Node.js 20.9 or newer (Node 22 recommended)
- MongoDB 7+ locally or MongoDB Atlas
- Google Places API key for live discovery
- OpenAI API key for AI analysis (deterministic research/scoring works without it)

This repository includes a local Node development dependency because the original host environment used an older Node runtime. The npm scripts explicitly use it, so `npm run dev`, `npm test`, and other commands work consistently after installation.

## Setup

```bash
cp .env.example .env.local
npm install
npm run playwright:install
npm run seed
npm run dev
```

Open `http://localhost:3000`.

### Environment variables

```env
MONGODB_URI=mongodb://127.0.0.1:27017/os96-sales-agent
OPENAI_API_KEY=
GOOGLE_PLACES_API_KEY=
APP_URL=http://localhost:3000
OPENAI_MODEL=gpt-4.1-mini
OPENAI_VISION_MODEL=gpt-4.1-mini
```

Never commit `.env.local`. `APP_URL` is reserved for future callback/worker deployment configuration.

### MongoDB

For local MongoDB, create/use the `os96-sales-agent` database through the URI above. For Atlas, create a database user, allow the application IP, and paste its `mongodb+srv://...` connection string into `MONGODB_URI`. Collections and indexes are created by Mongoose.

### Google Places

In Google Cloud, enable Places API (New), create an API key, restrict it to that API and the deployment environment, then set `GOOGLE_PLACES_API_KEY`. Discovery uses `places:searchText`, requests only required fields, runs a finite city/industry query set, and stops at the campaign's daily limit. API usage may incur Google Cloud charges.

### OpenAI

Create a project API key and set `OPENAI_API_KEY`. The service uses the Responses API with a strict JSON schema. It receives collected evidence only and is told never to invent observations. Set `OPENAI_MODEL` to a structured-output-capable model available to your project. Automated tests mock/validate boundaries and make no paid calls.

Visual research records a structured stage trace in the prospect research and job debug metadata. A failed request is not treated as successful: the Jobs page and prospect Website Analysis section show the sanitized provider reason. HTTP 429 `credit_balance_exhausted` means the API project has no available credits; add billing credit in the OpenAI platform before retrying.

## Commands

```bash
npm run dev       # development server
npm run test      # business-logic tests
npm run lint      # ESLint
npm run build     # production build
npm run start     # production server after build
npm run seed      # idempotently seed the first campaign
npm run backfill:qualification # safely calculate new qualification fields for existing researched prospects
npm run playwright:install # install Chromium inside this repository
```

## First campaign workflow

1. Run `npm run seed`, then open **Campaigns**.
2. On **UAE Website Redesign**, select **Run discovery**. The daily target bounds API use.
3. Open **Prospects**, select a business, and choose **Research & score**. This captures bounded desktop/mobile screenshots and runs visual analysis when OpenAI is configured.
4. Review the screenshots, deterministic browser evidence, visual recommendation, and point reasons. Research failures remain visible and score only what is known.
5. Choose **Run AI analysis** to produce evidence-backed commercial interpretation.
6. Choose **Generate outreach**. If OpenAI is not configured, safe evidence-based templates are created; no message is sent.
7. Edit and approve a draft, then manually mark the prospect contacted.
8. Day 3, 7, and 14 suggestions appear under **Follow-ups**.

## Architecture notes

Route handlers are thin; business work lives in `src/services`. MongoDB jobs record discovery and research execution with attempts, timestamps, result/error, and retry. Discovery has a provider class so additional legitimate sources can be added. Contact enrichment likewise exposes a provider interface and currently supports website-extracted and manual contacts.

Deduplication checks campaign plus Google Place ID and normalized domain before insert, backed by sparse unique indexes. Website analysis uses public HTTP requests with timeouts, redirect tracking, response-size limits, and a small broken-link sample. Playwright adds deterministic rendered-page evidence but makes no aesthetic claim; a separate vision stage evaluates visual/UX quality from both screenshots and must explicitly recommend against a redesign when evidence is weak. Runtime screenshots live in `public/research-screenshots` and are replaced on re-analysis while activity history is retained.

## V1 safety boundaries

The application does not send email or DMs, scrape private/authenticated pages, fabricate decision makers or business issues, negotiate, or promise scope. Approval is a workflow state; outreach remains a stored draft for manual use.
