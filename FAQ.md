# 🧑‍🔬 Frequently Asked Questions (FAQ) — Cloud Dynasty · Cinema Twin

---

## General Questions

### What is Cloud Dynasty · Cinema Twin?
**Cloud Dynasty · Cinema Twin** is a production digital twin and AI film simulator for generative cinema. It lets you model budget, GPU compute hours, calendar schedule, continuity risk, shot difficulty, storyboards, and production workflows *before* committing budget or running video generation jobs.

### Why was this project created?
Generative video tools make it possible to create shots, but there has been no dedicated production digital twin for *planning* an AI film shoot. Cinema Twin fills that gap with transparent, auditable simulation math, structured continuity tracking, and executive reporting in one workspace.

### Who can use this project?
- **AI filmmakers & creative directors** planning generative shorts, trailers, or series.
- **Producers & studio leads** estimating compute budgets, schedules, and readiness gates.
- **Developers & researchers** exploring deterministic simulators, multi-provider AI agent architectures, and full-stack TypeScript design.
- **Students & beginners** learning how AI film production planning and software architecture fit together.

---

## Installation Questions

### How do I install this project?
1. Clone the repository:
   ```bash
   git clone https://github.com/Vedrathod21/cloud-dynasty-cinema-twin.git
   cd cloud-dynasty-cinema-twin
   ```
2. Install dependencies:
   ```bash
   npm install
   ```
3. (Optional) Copy `.env.example` to `.env` if you want to connect live LLM or video providers.
4. Start the development server:
   ```bash
   npm run dev
   ```
5. Open `http://localhost:3000`.

### What are the requirements?
- **Node.js** `20+` (Node 22 recommended)
- **npm** (bundled with Node.js)
- A modern desktop or mobile web browser
- **Optional**: API keys for Gemini, OpenAI-compatible, Anthropic, or external video generation endpoints (not required for offline simulation, reporting, or exports)

---

## Technical Questions

### Which technologies are used?
- **Frontend**: React 19, TypeScript 5.8, Vite 7, Tailwind CSS v4
- **Backend**: Node.js, Express 5, `tsx`, Zod 4
- **Exports & Reports**: `exceljs` (6-sheet `.xlsx`), Markdown, JSON, Print CSS
- **AI SDK / Adapters**: `@google/genai`, OpenAI-compatible & Anthropic LLM adapters, pluggable video adapter interface
- **Testing**: Node built-in test runner (`node --test`) + `tsc --noEmit`

### Can I modify the source code?
Yes. The codebase is cleanly separated into modular TypeScript files (`src/components/*` for UI, `src/lib/*` for simulation/engines/reporting, `src/shared/schema.ts` for validation, and `server.ts` for Express routes). Always run `npm run lint`, `npm test`, and `npm run build` after making changes.

### Does it support APIs?
Yes. Cinema Twin exposes a full REST API via Express 5—including `/api/state`, `/api/simulate`, `/api/projects`, `/api/script/analyze`, `/api/twin/simulate`, `/api/video/jobs`, `/api/workflow/*`, `/api/agent/*`, `/api/dashboard`, `/api/reports`, `/api/export/excel`, and `/api/export/json`. External LLM and video provider integrations are safely isolated on the server side and read keys only from environment variables.

---

## Contribution Questions

### How can I contribute?
1. Fork the repository.
2. Create a new feature or fix branch.
3. Make clean, well-tested changes following existing conventions.
4. Run `npm run lint`, `npm test`, and `npm run build`.
5. Open a Pull Request describing what changed and why.

Full instructions are available in [`CONTRIBUTING.md`](./CONTRIBUTING.md).

### How can I report bugs?
Open a GitHub Issue using the structured bug report template at [`.github/ISSUE_TEMPLATE/bug_report.md`](./.github/ISSUE_TEMPLATE/bug_report.md) with clear reproduction steps, environment details, and screenshots or error logs.

---

## Support

If you need help, want to propose ideas, or would like to collaborate:

- Check the main documentation in [`README.md`](./README.md).
- Open an issue on [GitHub](https://github.com/Vedrathod21/cloud-dynasty-cinema-twin/issues).
- Connect with the creator via [`AUTHOR/ABOUT.md`](./AUTHOR/ABOUT.md).
