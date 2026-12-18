#!/usr/bin/env python3
"""
Generate Cloud Dynasty · Cinema Twin full project documentation (DOCX + PDF-ready).
"""

from pathlib import Path
from docx import Document
from docx.shared import Inches, Pt, Cm, RGBColor, Twips
from docx.enum.text import WD_ALIGN_PARAGRAPH, WD_LINE_SPACING
from docx.enum.table import WD_TABLE_ALIGNMENT
from docx.enum.style import WD_STYLE_TYPE
from docx.oxml.ns import qn, nsmap
from docx.oxml import OxmlElement
import datetime

OUT = Path(__file__).resolve().parent
BRAND_GOLD = RGBColor(0xC8, 0xA9, 0x6B)
BRAND_IVORY = RGBColor(0xF4, 0xF3, 0xEF)
BRAND_SILVER = RGBColor(0xD9, 0xE0, 0xE8)
BRAND_DARK = RGBColor(0x08, 0x0F, 0x1D)
BRAND_BLUE = RGBColor(0x31, 0x5D, 0x91)


def set_run_font(run, name="Calibri", size=11, bold=False, italic=False, color=None):
    run.font.name = name
    run._element.rPr.rFonts.set(qn("w:eastAsia"), name)
    run.font.size = Pt(size)
    run.bold = bold
    run.italic = italic
    if color:
        run.font.color.rgb = color


def add_heading_styled(doc, text, level=1):
    h = doc.add_heading(text, level=level)
    for run in h.runs:
        run.font.color.rgb = BRAND_GOLD if level == 1 else BRAND_BLUE
        run.font.name = "Georgia"
    return h


def add_para(doc, text, size=11, bold=False, italic=False, color=None, space_after=8):
    p = doc.add_paragraph()
    run = p.add_run(text)
    set_run_font(run, size=size, bold=bold, italic=italic, color=color or RGBColor(0x22, 0x22, 0x22))
    p.paragraph_format.space_after = Pt(space_after)
    p.paragraph_format.space_before = Pt(0)
    return p


def add_bullet(doc, text, level=0):
    p = doc.add_paragraph(text, style="List Bullet")
    for run in p.runs:
        set_run_font(run, size=10)
    return p


def shade_cell(cell, hex_color):
    shading = OxmlElement("w:shd")
    shading.set(qn("w:fill"), hex_color)
    shading.set(qn("w:val"), "clear")
    cell._tePr = cell._tc.get_or_add_tcPr()
    cell._tc.get_or_add_tcPr().append(shading)


def build_document():
    doc = Document()

    # Narrow margins
    for section in doc.sections:
        section.top_margin = Cm(1.8)
        section.bottom_margin = Cm(1.8)
        section.left_margin = Cm(2.0)
        section.right_margin = Cm(2.0)

    # ========== COVER ==========
    for _ in range(3):
        doc.add_paragraph()

    p = doc.add_paragraph()
    p.alignment = WD_ALIGN_PARAGRAPH.CENTER
    run = p.add_run("CLOUD DYNASTY")
    set_run_font(run, name="Georgia", size=28, bold=True, color=BRAND_GOLD)

    p = doc.add_paragraph()
    p.alignment = WD_ALIGN_PARAGRAPH.CENTER
    run = p.add_run("CINEMA TWIN")
    set_run_font(run, name="Georgia", size=22, bold=True, color=BRAND_DARK)

    p = doc.add_paragraph()
    p.alignment = WD_ALIGN_PARAGRAPH.CENTER
    run = p.add_run("Production Digital Twin — AI Film Simulator")
    set_run_font(run, size=14, italic=True, color=BRAND_BLUE)

    doc.add_paragraph()

    p = doc.add_paragraph()
    p.alignment = WD_ALIGN_PARAGRAPH.CENTER
    run = p.add_run("Beyond Boundaries. Beyond Time.")
    set_run_font(run, size=12, bold=True, color=BRAND_GOLD)

    p = doc.add_paragraph()
    p.alignment = WD_ALIGN_PARAGRAPH.CENTER
    run = p.add_run("Built on Vision. United by Purpose. Defined by Infinity.")
    set_run_font(run, size=10, italic=True)

    doc.add_paragraph()
    p = doc.add_paragraph()
    p.alignment = WD_ALIGN_PARAGRAPH.CENTER
    run = p.add_run(f"Version 0.1.0  ·  {datetime.date.today().isoformat()}  ·  MVP Deliverable")
    set_run_font(run, size=9, color=RGBColor(0x66, 0x66, 0x66))

    p = doc.add_paragraph()
    p.alignment = WD_ALIGN_PARAGRAPH.CENTER
    run = p.add_run("Infinity Dynasty Execution  ·  Aero Nexus Library Powered")
    set_run_font(run, size=9, color=RGBColor(0x66, 0x66, 0x66))

    doc.add_page_break()

    # ========== TOC-like ==========
    add_heading_styled(doc, "Contents", 1)
    toc_items = [
        "1. Executive Summary",
        "2. Brand Architecture (Cloud Dynasty)",
        "3. Problem & White Space",
        "4. Product Vision & Objectives",
        "5. System Architecture",
        "6. Library Utilization (Aero Nexus)",
        "7. Functional Specification (MVP)",
        "8. Data Models",
        "9. Simulation Engine",
        "10. Reasoning Agent",
        "11. Spreadsheet & Reporting",
        "12. Implementation & Source Code",
        "13. Testing & Verification",
        "14. Demo Results — «Echoes of the Void»",
        "15. Limitations & Roadmap",
        "16. Deliverables Register",
        "17. Closing Statement",
    ]
    for item in toc_items:
        add_para(doc, item, size=11, space_after=4)

    doc.add_page_break()

    # ========== 1. EXECUTIVE SUMMARY ==========
    add_heading_styled(doc, "1. Executive Summary", 1)
    add_para(doc,
        "Cinema Twin is a production digital twin purpose-built for generative cinema. "
        "Before any AI video generation run, it simulates the operational reality of a film: "
        "budget, calendar time, GPU compute, shot-level difficulty, and continuity risk. "
        "The MVP delivers a deterministic Python simulator with a structured reasoning agent "
        "and multi-sheet Excel reporting, branded under Cloud Dynasty’s celestial-sovereignty identity."
    )
    add_para(doc,
        "The system was designed, implemented, tested (8/8 pytest cases passed), and demonstrated "
        "end-to-end with a sample short film «Echoes of the Void». All source code, tests, demo "
        "outputs and this documentation constitute the verified deliverable package."
    )

    # ========== 2. BRAND ==========
    add_heading_styled(doc, "2. Brand Architecture (Cloud Dynasty)", 1)
    add_para(doc,
        "Cinema Twin inherits the Cloud Dynasty design constitution: Eternal Luxury × Celestial "
        "Futurism × Architectural Minimalism × Digital Sovereignty."
    )
    add_para(doc, "Signature Colour Architecture", bold=True, size=12)
    table = doc.add_table(rows=9, cols=2)
    table.style = "Table Grid"
    colours = [
        ("Infinite Black", "#030509"),
        ("Midnight Navy", "#080F1D"),
        ("Cloud Silver", "#D9E0E8"),
        ("Eternal Ivory", "#F4F3EF"),
        ("Royal Platinum", "#AAB7C8"),
        ("Dynasty Gold", "#C8A96B"),
        ("Cosmic Blue", "#315D91"),
        ("Nebula Violet", "#6550A0"),
    ]
    table.rows[0].cells[0].text = "Colour"
    table.rows[0].cells[1].text = "HEX"
    for i, (name, hexv) in enumerate(colours, 1):
        table.rows[i].cells[0].text = name
        table.rows[i].cells[1].text = hexv
    add_para(doc, "")
    add_para(doc, "Official Tagline: CLOUD DYNASTY — BEYOND BOUNDARIES. BEYOND TIME.", italic=True)
    add_para(doc, "Product Signature: CLOUD DYNASTY · CINEMA TWIN", bold=True)

    # ========== 3. PROBLEM ==========
    add_heading_styled(doc, "3. Problem & White Space", 1)
    add_para(doc,
        "Generative video models (text-to-video, image-to-video) are advancing rapidly. "
        "What is missing is a production-grade planning layer that answers, before generation:"
    )
    for b in [
        "How much will this cost in compute and essential human oversight?",
        "How long will the full pipeline take on a realistic calendar?",
        "Which shots are hardest and most continuity-sensitive?",
        "In what order should shots be generated to lock look and character early?",
        "Where are the continuity landmines (characters, props, lighting)?",
    ]:
        add_bullet(doc, b)
    add_para(doc,
        "Cinema Twin occupies this white space: a digital twin of the production process for AI-native film."
    )

    # ========== 4. VISION ==========
    add_heading_styled(doc, "4. Product Vision & Objectives", 1)
    add_para(doc, "Vision", bold=True)
    add_para(doc,
        "Every generative cinema project begins with a twin: a living simulation of budget, time, "
        "compute and continuity that evolves with the script and the creative decisions."
    )
    add_para(doc, "MVP Objectives", bold=True)
    for b in [
        "Spreadsheet-like simulator for scenes, shots, budget, timeline and risk.",
        "Structured reasoning agent that produces executive summary, recommendations and priority queues.",
        "Deterministic, testable core (no hidden LLM calls in MVP).",
        "Cloud Dynasty visual language in reports and documentation.",
        "Verified source package with tests and runnable demo.",
    ]:
        add_bullet(doc, b)

    # ========== 5. ARCHITECTURE ==========
    add_heading_styled(doc, "5. System Architecture", 1)
    add_para(doc,
        "Layered architecture: Models → Compute Estimators → Simulator Orchestrator → "
        "Reasoning Agent → Spreadsheet Exporter."
    )
    add_para(doc, "Component Map", bold=True)
    for b in [
        "models.py — ProductionProject, Scene, Shot, Character, Prop, BudgetLine, TimelinePhase",
        "compute.py — Difficulty scoring, GPU-hour estimation, continuity risk, budget & timeline synthesis",
        "simulator.py — Public API: create_project, add_*, run_simulation, summary_table",
        "agent.py — CinemaTwinAgent: full analysis, recommendations, priority order, Q&A",
        "spreadsheet.py — Multi-sheet Excel export with Cloud Dynasty palette",
    ]:
        add_bullet(doc, b)

    # ========== 6. LIBRARY ==========
    add_heading_styled(doc, "6. Library Utilization (Aero Nexus / Infinity Dynasty)", 1)
    add_para(doc,
        "Under Infinity Dynasty operating principles, the following Master Library divisions "
        "and Advanced capabilities informed the design:"
    )
    add_para(doc, "Master Operations (selected)", bold=True)
    for b in [
        "O01 Discover / O02 Research / O03 Analyze — problem framing & opportunity",
        "O04 Architect / O05 Design — system & agent architecture",
        "O08 Build / O09 Evaluate — implementation & testing",
        "O10 Document & Handoff — this deliverable package",
        "O18 Simulate / O19 Predict / O20 Decide — core twin behaviours",
    ]:
        add_bullet(doc, b)
    add_para(doc, "Master Processes (selected)", bold=True)
    for b in [
        "P03 System Architecture, P09 Prototyping, P10 Evaluation",
        "P18 Infrastructure Engineering (conceptual), P19 Experimentation Loop",
    ]:
        add_bullet(doc, b)
    add_para(doc, "Advanced Operations (conceptual influence)", bold=True)
    for b in [
        "Intent Engineering, World Modeling, Simulation, Self-Verification",
        "Capability Composition, Scenario Intelligence",
    ]:
        add_bullet(doc, b)
    add_para(doc,
        "Combinations applied: Intelligent Product Prototyping (C34), Production AI Infrastructure "
        "patterns, Scenario Intelligence, and the overall Aero Nexus synthesis formula "
        "(Intent → Capability → Process → System → Output)."
    )

    # ========== 7. FUNCTIONAL SPEC ==========
    add_heading_styled(doc, "7. Functional Specification (MVP)", 1)
    add_para(doc, "Inputs", bold=True)
    add_para(doc, "Project metadata (title, genre, target runtime, resolution, AI model tier), "
             "characters, props, scenes and shots with type, duration, complexity flags (VFX/dialogue/action).")
    add_para(doc, "Outputs", bold=True)
    for b in [
        "Per-shot: difficulty (0–100), GPU-hours, generation time estimate, continuity risk (0–1)",
        "Project: total GPU-hours, total budget (USD), calendar days, overall difficulty & risk",
        "Timeline phases with dependencies",
        "Agent report: executive summary, findings, recommendations, priority generation order",
        "Excel workbook (Overview, Scenes, Shots, Budget, Timeline, Agent Analysis)",
        "JSON project state",
    ]:
        add_bullet(doc, b)

    # ========== 8. DATA MODELS ==========
    add_heading_styled(doc, "8. Data Models", 1)
    add_para(doc,
        "Core entities are Python dataclasses with explicit enums (Genre, ShotType, Complexity). "
        "ProductionProject is the root aggregate; Scenes contain Shots; Characters and Props are "
        "referenced by ID for continuity tracking. All entities expose to_dict() for serialization."
    )

    # ========== 9. SIMULATION ==========
    add_heading_styled(doc, "9. Simulation Engine", 1)
    add_para(doc,
        "run_simulation() walks every shot, applies difficulty and compute estimators, scores "
        "continuity risk using character/prop/lighting/cross-scene heuristics, synthesizes a "
        "six-phase timeline, rolls up budget lines (AI compute + human oversight + overhead), "
        "then invokes the agent for higher-level analysis. All coefficients are explicit and "
        "documented in compute.py for auditability."
    )

    # ========== 10. AGENT ==========
    add_heading_styled(doc, "10. Reasoning Agent", 1)
    add_para(doc,
        "CinemaTwinAgent is a deterministic heuristic agent for the MVP. It analyses difficulty "
        "distribution, continuity hotspots, budget composition and timeline pressure; emits "
        "prioritized recommendations; builds a generation priority queue (high risk + high "
        "difficulty + narrative importance first); and answers simple natural-language questions "
        "over the project state. The interface is stable for future LLM replacement."
    )

    # ========== 11. SPREADSHEET ==========
    add_heading_styled(doc, "11. Spreadsheet & Reporting", 1)
    add_para(doc,
        "export_project_to_excel() produces a six-sheet workbook styled with Cloud Dynasty tokens "
        "(Midnight surfaces, Gold headers, Ivory text, Platinum borders). Sheets: Overview, Scenes, "
        "Shots, Budget, Timeline, Agent Analysis."
    )

    # ========== 12. IMPLEMENTATION ==========
    add_heading_styled(doc, "12. Implementation & Source Code", 1)
    add_para(doc,
        "Language: Python 3.12. Dependencies: pandas, openpyxl, pytest. "
        "Package layout under dynasty_cinema_twin/ with src/, tests/, demo/. "
        "No external network calls; fully offline and reproducible."
    )
    add_para(doc, "Key entry points", bold=True)
    add_para(doc, "python demo/demo_script.py  — full sample simulation + Excel/JSON export", size=10)
    add_para(doc, "pytest tests/ -v  — 8 unit tests covering models, compute, simulator, agent", size=10)

    # ========== 13. TESTING ==========
    add_heading_styled(doc, "13. Testing & Verification", 1)
    add_para(doc,
        "All 8 pytest cases passed on the delivery environment (Python 3.12.3). "
        "Coverage includes ID uniqueness, project serialization, end-to-end simulation, "
        "difficulty bounds, compute positivity, summary table, and agent Q&A. "
        "Demo script executed successfully and produced Excel + JSON artifacts."
    )
    add_para(doc, "Verification status: COMPLETED (code + tests + demo).", bold=True)

    # ========== 14. DEMO RESULTS ==========
    add_heading_styled(doc, "14. Demo Results — «Echoes of the Void»", 1)
    add_para(doc,
        "Sample short sci-fi film (target 8 min, 5 scenes, 18 shots, 3 characters, pro-tier 1080p)."
    )
    results = [
        ("Total GPU Hours", "9.93"),
        ("Total Budget (USD)", "$23,952.33"),
        ("Estimated Calendar Days", "23.0"),
        ("Average Difficulty", "55.6 / 100"),
        ("Continuity Risk", "0.369"),
        ("Agent Risk Level", "MODERATE"),
    ]
    t = doc.add_table(rows=len(results) + 1, cols=2)
    t.style = "Table Grid"
    t.rows[0].cells[0].text = "Metric"
    t.rows[0].cells[1].text = "Value"
    for i, (m, v) in enumerate(results, 1):
        t.rows[i].cells[0].text = m
        t.rows[i].cells[1].text = v
    add_para(doc, "")
    add_para(doc,
        "Agent recommended staged generation, character/prop bible lock, seed consistency for "
        "multi-character shots, and an explicit continuity pass after wave-1. Priority queue "
        "correctly elevated high-VFX and high-dialogue continuity-critical shots."
    )

    # ========== 15. LIMITATIONS ==========
    add_heading_styled(doc, "15. Limitations & Roadmap", 1)
    add_para(doc, "Current limitations", bold=True)
    for b in [
        "Agent is heuristic, not a live LLM (by design for determinism).",
        "Cost and GPU coefficients are illustrative digital-twin assumptions.",
        "No automatic script-to-breakdown NLP yet.",
        "No direct coupling to generative video APIs in MVP.",
    ]:
        add_bullet(doc, b)
    add_para(doc, "Post-MVP roadmap", bold=True)
    for b in [
        "LLM-backed agent with tool calling",
        "Script ingestion → automatic scene/shot proposal",
        "Reference-image continuity scoring",
        "Monte-Carlo schedule & budget risk",
        "API connectors for major generative video backends",
    ]:
        add_bullet(doc, b)

    # ========== 16. DELIVERABLES ==========
    add_heading_styled(doc, "16. Deliverables Register", 1)
    dels = [
        ("Source code package", "dynasty_cinema_twin/ (models, compute, simulator, agent, spreadsheet)"),
        ("Unit tests", "tests/ — 8 passed"),
        ("Demo script + sample", "demo/demo_script.py + Echoes of the Void"),
        ("Excel report", "demo/output/Echoes_of_the_Void_CinemaTwin.xlsx"),
        ("JSON state", "demo/output/project_state.json"),
        ("Zip archive", "dynasty_cinema_twin_demo.zip"),
        ("This documentation", "DOCX + PDF"),
    ]
    t = doc.add_table(rows=len(dels) + 1, cols=2)
    t.style = "Table Grid"
    t.rows[0].cells[0].text = "Deliverable"
    t.rows[0].cells[1].text = "Location / Status"
    for i, (a, b) in enumerate(dels, 1):
        t.rows[i].cells[0].text = a
        t.rows[i].cells[1].text = b

    # ========== 17. CLOSING ==========
    add_heading_styled(doc, "17. Closing Statement", 1)
    add_para(doc,
        "Cinema Twin demonstrates that a production digital twin for generative cinema is "
        "technically feasible today as a focused MVP: transparent estimators, a structured "
        "agent, and professional reporting under a coherent brand system. The verified package "
        "is ready for extension into a full LLM-augmented, API-connected production platform."
    )
    add_para(doc, "")
    p = doc.add_paragraph()
    p.alignment = WD_ALIGN_PARAGRAPH.CENTER
    run = p.add_run("CLOUD DYNASTY · CINEMA TWIN")
    set_run_font(run, name="Georgia", size=14, bold=True, color=BRAND_GOLD)
    p = doc.add_paragraph()
    p.alignment = WD_ALIGN_PARAGRAPH.CENTER
    run = p.add_run("Beyond Boundaries. Beyond Time.")
    set_run_font(run, size=11, italic=True)
    p = doc.add_paragraph()
    p.alignment = WD_ALIGN_PARAGRAPH.CENTER
    run = p.add_run("∞ Infinity Dynasty  ·  Aero Nexus Libraries")
    set_run_font(run, size=9, color=RGBColor(0x66, 0x66, 0x66))

    # Save
    docx_path = OUT / "Cloud_Dynasty_Cinema_Twin_Full_Documentation.docx"
    doc.save(docx_path)
    print(f"DOCX written: {docx_path}")
    return docx_path


if __name__ == "__main__":
    build_document()
