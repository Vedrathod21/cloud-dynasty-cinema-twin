# 🚀 Cloud Dynasty · Cinema Twin

> **Beyond Boundaries. Beyond Time.**  
> **Built on Vision. United by Purpose. Defined by Infinity.**

![TypeScript](https://img.shields.io/badge/TypeScript-5.8-3178C6?style=flat-square&logo=typescript&logoColor=white)
![React](https://img.shields.io/badge/React-19-61DAFB?style=flat-square&logo=react&logoColor=030509)
![Express](https://img.shields.io/badge/Express-5-080F1D?style=flat-square&logo=express&logoColor=D9E0E8)
![Vite](https://img.shields.io/badge/Vite-7-6550A0?style=flat-square&logo=vite&logoColor=white)
![Tailwind CSS](https://img.shields.io/badge/Tailwind_CSS-v4-315D91?style=flat-square&logo=tailwindcss&logoColor=white)
![Tests](https://img.shields.io/badge/Tests-44_Passing-C8A96B?style=flat-square)

---

## 📌 What is this project?

**Cloud Dynasty · Cinema Twin** is a **Production Digital Twin and AI Film Simulator** for generative cinema. It helps filmmakers, producers, AI creatives, and developers simulate an entire AI film production *before* spending GPU hours and creative budget—forecasting budget, compute, schedule, continuity risk, shot difficulty, storyboard readiness, and executive reports inside a unified studio workspace.

---

## 🎯 Problem Statement

Many users and developers working with generative cinema face challenges such as:

- **Unpredictable compute & budget costs** — running video generations blindly leads to costly re-rolls and runaway GPU bills.
- **Continuity breakdowns across scenes** — characters, wardrobes, props, lighting, and locations drift without structured tracking.
- **No pre-production digital twin** — generative video models exist, but production-level planning simulators largely do not.
- **Fragmented workflows** — scripts, shot lists, storyboards, budgets, timelines, approvals, and reports live in disconnected tools.
- **Opaque risk assessment** — teams lack measurable readiness scores and explainable heuristics before committing to generation.

---

## ✨ Features

- **Executive Command Center (`Dashboard`)** — Portfolio overview, readiness gate ring score, scene compute & risk drill-down, budget mix, critical warnings, and recent activity feed.
- **Project Overview & Multi-Project Workspace** — Manage multiple film projects, duplicate/delete, import JSON, backup/restore entire workspaces, and adjust global simulation settings.
- **AI Script Studio (`Script Studio`)** — Analyze screenplays (INT./EXT. sluglines, cues, dialogue, action, props, continuity warnings), review and edit drafts, and commit as a new project or append scenes.
- **Scenes & Shots Planner (`Scenes & Shots`)** — Structured breakdown of scenes, shot types, durations, VFX/action/dialogue flags, and automatic per-shot difficulty and GPU estimation.
- **Cinematic Storyboard Engine (`Storyboard`)** — Shot-by-shot camera, lens, lighting, movement, and composition planning with custom reference metadata and approval tracking.
- **Character DNA & Continuity Engine (`Cast & Props` + `Locations`)** — Reusable character profiles, wardrobe, props, and location profiles with measurable continuity risk scoring and human review workflows.
- **Digital Twin 2.0 (`Digital Twin`)** — What-if scenario simulation, dependency wave scheduling, cycle detection, and sensitivity tuning before production.
- **Budget Intelligence (`Budget`)** — Configurable vendor rates, API usage assumptions, contingency percentages, category allocation, and actual vs. estimated cost tracking.
- **Timeline Synthesizer (`Timeline`)** — Calendar phase planning from pre-production through final delivery.
- **Video Generation Pipeline (`Video`)** — Adapter-ready job queue supporting honest dry-run simulation, versioned retries, and configurable external provider endpoints.
- **Production Workflow (`Workflow`)** — Task boards, milestones, comments, starter workflow seeding, and revision history.
- **Multi-Provider AI Production Agent (`Agent`)** — Deterministic offline reasoning plus optional Gemini, OpenAI-compatible, and Anthropic provider adapters with human-in-the-loop approval queues.
- **Executive Reporting Suite (`Reports`)** — 11 structured report types (including the full Production Bible), Markdown export, print-ready view, JSON export, and a styled 6-sheet Excel workbook (`exceljs`).
- **Cloud Dynasty Design System** — Celestial Sovereignty palette, Midnight Glass UI, custom animated emblem, Seven Pillars navigation, Light Realm contrast band, monumental footer, and full `prefers-reduced-motion` support.

---

## 🛠️ Tech Stack

| Layer | Technologies |
|-------|-------------|
| **Frontend** | React 19, TypeScript 5.8, Vite 7, Tailwind CSS v4 |
| **Backend** | Node.js, Express 5, `tsx`, Zod 4 |
| **Reporting & Export** | `exceljs` (6-sheet styled `.xlsx`), Markdown, JSON, Print CSS |
| **AI / Integrations** | `@google/genai` (Gemini API), OpenAI-compatible & Anthropic adapters, optional external video provider adapter |
| **Testing & Quality** | Node built-in test runner (`node --test` with `tsx`), TypeScript strict check (`tsc --noEmit`) |
| **Typography & Brand** | Cormorant Garamond, Instrument Serif, Manrope, Space Grotesk, IBM Plex Mono |

---

## 📥 Installation

### Prerequisites

- **Node.js** `20+` (Node 22 recommended)
- **npm** (included with Node.js)

### Setup

```bash
# 1. Clone the repository
git clone https://github.com/Vedrathod21/cloud-dynasty-cinema-twin.git
cd cloud-dynasty-cinema-twin

# 2. Install dependencies
npm install

# 3. Optional: copy environment variables for live LLM / video adapters
cp .env.example .env
# (Works completely offline without any API keys using deterministic simulation and offline reasoning.)

# 4. Start the development server
npm run dev
```

Open `http://localhost:3000` in your browser.

### Available Scripts

| Command | Description |
|---------|-------------|
| `npm run dev` | Starts the Express + Vite full-stack dev server on port `3000` |
| `npm run build` | Builds the Vite frontend and compiles the TypeScript server |
| `npm start` | Runs the compiled production server (`node dist-server/server.js`) |
| `npm run lint` | Runs TypeScript type-checking (`tsc --noEmit`) |
| `npm test` | Runs all 7 test suites (44 tests) |

---

## 🚀 How to Use

1. **Inspect the Demo Project** — Launch the app to explore *Echoes of the Void*, pre-loaded with baseline metrics (`$23,952.33` budget, `9.932` GPU-h, `23` days, `0.369` continuity risk, `55.6` difficulty).
2. **Create or Import a Project** — Use the top Project Bar to create a new project, duplicate an existing one, import a JSON project file, or restore a full workspace backup.
3. **Analyze a Screenplay** — Open **Script Studio**, paste or load screenplay text, review extracted scenes/characters/props/warnings, and commit them into the workspace.
4. **Plan Visuals & Continuity** — Refine scenes in **Scenes & Shots**, configure framing in **Storyboard**, and track identity consistency in **Cast & Props** and **Locations**.
5. **Simulate Before Generating** — Run what-if scenarios in **Digital Twin**, tune rates in **Budget**, and review schedules in **Timeline**.
6. **Collaborate with the Agent** — Use **Agent** to audit risk, ask production questions, and approve or reject proposed changes; track tasks in **Workflow** and dry-run shots in **Video**.
7. **Export Deliverables** — Open **Reports** for the Production Bible and Markdown/print views, or click **Export Excel** / **Export JSON** in the header at any time.

---

## 🏗️ Project Architecture

The project follows a modular architecture:

### Input Layer
- **Web UI (`src/components/*`)** — 14 interactive studio tabs, project creation/import bar, screenplay editor, storyboard editor, and approval controls.
- **HTTP API (`server.ts`)** — Express 5 routes validated with Zod 4 schemas (`src/shared/schema.ts`), plus optional `.env` provider credentials (`GEMINI_API_KEY`, `OPENAI_API_KEY`, `ANTHROPIC_API_KEY`, `VIDEO_PROVIDER_API_KEY`).
- **Import & Backup** — Single-project JSON import, legacy `v0.1.0` migration (`src/lib/migration.ts`), and full workspace backup restore.

### Processing Layer
- **Screenplay & Storyboard** — `src/lib/scriptParser.ts` and `src/lib/storyboardEngine.ts` parse scripts and build DNA/location-aware visual frames.
- **Persistence & Logging** — `src/lib/projectStore.ts` handles multi-project workspace persistence, `src/lib/rateLimit.ts` protects endpoints, and `src/lib/logger.ts` emits structured logs.
- **Adapters** — `src/lib/llmAgent.ts` and `src/lib/videoAdapters.ts` isolate external AI and video provider integrations safely on the server side.

### Logic Layer
- **Core Estimators** — `src/lib/models.ts`, `src/lib/compute.ts`, and `src/lib/simulator.ts` compute shot difficulty, GPU hours, continuity risk, budget roll-ups, and timeline phases.
- **Intelligence Engines** — `src/lib/continuityEngine.ts`, `src/lib/digitalTwin.ts` (what-if simulation & wave scheduling), `src/lib/workflowEngine.ts` (tasks, milestones, revisions), and `src/lib/agent.ts` / `src/lib/agentOrchestrator.ts` (deterministic reasoning & approval queues).

### Output Layer
- **Dashboard & Reports** — `src/lib/reportingEngine.ts` powers `/api/dashboard`, 11 structured report types, and Markdown output.
- **Spreadsheet & Data Exports** — `src/lib/spreadsheet.ts` generates a Cloud Dynasty–styled 6-sheet Excel workbook (`.xlsx`), alongside full JSON project/backup exports.
- **Brand Experience** — `src/components/CloudDynastyEmblem.tsx`, `src/components/DynastyBrandSections.tsx`, and `src/index.css` deliver the Celestial Sovereignty design system and print-ready styles.

---

## 💡 Why use this project?

- **Save GPU spend before generating** — test resolution, model tier, and shot complexity tradeoffs virtually first.
- **Transparent, auditable math** — no black-box estimates; every score, risk factor, and cost roll-up is deterministic and testable.
- **Works offline out of the box** — zero mandatory API keys or paid services required to run the full simulator, agent heuristics, and exports.
- **Backward-compatible & modular** — supports legacy `v0.1.0` project JSON imports and cleanly separates provider adapters from core business logic.
- **Production-grade verification** — backed by TypeScript strict checks and 44 automated tests covering core math, engines, and reporting.

---

## ❓ Frequently Asked Questions (FAQ)

### What is this project?
**Cloud Dynasty · Cinema Twin** is a production digital twin and AI film simulator that lets creators plan, simulate, audit, and export generative cinema projects—covering budget, compute, schedule, continuity risk, storyboards, and executive reports—before running expensive generations.

### Is this project free?
Yes. The simulator runs locally with Node.js and works completely offline without requiring paid API keys. Optional external LLM or video provider keys only incur costs with your chosen provider if you configure them.

### How can I install it?
Clone the repository, run `npm install`, optionally copy `.env.example` to `.env`, and run `npm run dev`. Visit `http://localhost:3000`.

### Can developers contribute?
Yes! Contributions are welcome via forks and Pull Requests. Please review [`CONTRIBUTING.md`](./CONTRIBUTING.md) for guidelines.

### Is it suitable for beginners?
Yes. You can explore the pre-loaded *Echoes of the Void* demo project immediately without configuring any API keys, databases, or complex tooling.

For more answers, see [`FAQ.md`](./FAQ.md).

---

## 🤝 Contributing

We welcome contributions from developers, AI researchers, filmmakers, and open-source enthusiasts!  
Please read [`CONTRIBUTING.md`](./CONTRIBUTING.md) before opening a Pull Request, and learn more about the creator in [`AUTHOR/ABOUT.md`](./AUTHOR/ABOUT.md).

---

## 🐛 Issues and Feedback

Found a bug or have a feature idea? Open an issue using the structured template at [`.github/ISSUE_TEMPLATE/bug_report.md`](./.github/ISSUE_TEMPLATE/bug_report.md).

---

## 📄 License

Cloud Dynasty · Cinema Twin  
© Cloud Dynasty. All rights reserved unless otherwise specified by a repository `LICENSE` file.

---

## ⭐ Support

If you find **Cloud Dynasty · Cinema Twin** useful:

- Star the repository on GitHub to show support.
- Share feedback or report bugs via GitHub Issues.
- Explore the creator's profile and links in [`AUTHOR/ABOUT.md`](./AUTHOR/ABOUT.md).

---

## 🏷️ Keywords & Topics

`ai-film-production` · `digital-twin` · `generative-cinema` · `production-simulator` · `ai-agents` · `screenplay-analysis` · `storyboard-engine` · `character-continuity` · `budget-estimation` · `gpu-compute-planning` · `typescript` · `react` · `express` · `vite` · `tailwindcss` · `cloud-dynasty` · `open-source` · `llm-tools` · `filmmaking-tools` · `excel-export`

**CLOUD DYNASTY — BEYOND BOUNDARIES. BEYOND TIME.**
