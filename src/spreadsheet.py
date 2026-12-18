"""
Excel / spreadsheet export for Cloud Dynasty Cinema Twin.
"""

from __future__ import annotations
from typing import Optional
from pathlib import Path
import openpyxl
from openpyxl.styles import Font, Fill, PatternFill, Alignment, Border, Side
from openpyxl.utils import get_column_letter

from .models import ProductionProject
from .agent import CinemaTwinAgent


# Cloud Dynasty palette
CD_BLACK = "030509"
CD_MIDNIGHT = "080F1D"
CD_IVORY = "F4F3EF"
CD_SILVER = "D9E0E8"
CD_GOLD = "C8A96B"
CD_BLUE = "315D91"
CD_PLATINUM = "AAB7C8"
CD_SURFACE = "101827"


def _header_fill():
    return PatternFill(start_color=CD_MIDNIGHT, end_color=CD_MIDNIGHT, fill_type="solid")


def _gold_fill():
    return PatternFill(start_color=CD_GOLD, end_color=CD_GOLD, fill_type="solid")


def _surface_fill():
    return PatternFill(start_color=CD_SURFACE, end_color=CD_SURFACE, fill_type="solid")


def _thin_border():
    side = Side(style="thin", color=CD_PLATINUM)
    return Border(left=side, right=side, top=side, bottom=side)


def _style_header_row(ws, row: int, cols: int):
    for col in range(1, cols + 1):
        cell = ws.cell(row=row, column=col)
        cell.font = Font(name="Calibri", bold=True, color=CD_IVORY, size=11)
        cell.fill = _header_fill()
        cell.alignment = Alignment(horizontal="center", vertical="center", wrap_text=True)
        cell.border = _thin_border()


def export_project_to_excel(
    project: ProductionProject,
    agent_report: Optional[dict],
    path: str | Path,
) -> Path:
    path = Path(path)
    wb = openpyxl.Workbook()

    # ----- Overview -----
    ws = wb.active
    ws.title = "Overview"
    ws["A1"] = "CLOUD DYNASTY · CINEMA TWIN"
    ws["A1"].font = Font(name="Calibri", bold=True, size=16, color=CD_GOLD)
    ws["A2"] = "Production Digital Twin — Simulation Report"
    ws["A2"].font = Font(name="Calibri", size=12, color=CD_SILVER)
    ws["A3"] = f"Beyond Boundaries. Beyond Time.  |  {project.created_at}"
    ws["A3"].font = Font(name="Calibri", size=9, color=CD_PLATINUM)

    headers = ["Metric", "Value"]
    for i, h in enumerate(headers, 1):
        ws.cell(row=5, column=i, value=h)
    _style_header_row(ws, 5, 2)

    rows = [
        ("Project Title", project.title),
        ("Genre", project.genre.value),
        ("Target Runtime (min)", project.target_runtime_min),
        ("Resolution", project.resolution),
        ("AI Model Tier", project.ai_model_tier),
        ("Style Notes", project.style_notes or "—"),
        ("Scenes", len(project.scenes)),
        ("Total Shots", sum(len(s.shots) for s in project.scenes)),
        ("Characters", len(project.characters)),
        ("Total GPU Hours", project.total_gpu_hours),
        ("Total Budget (USD)", f"${project.total_budget:,.2f}"),
        ("Estimated Calendar Days", project.total_estimated_days),
        ("Overall Difficulty (0-100)", project.overall_difficulty),
        ("Overall Continuity Risk (0-1)", project.overall_continuity_risk),
        ("Agent Risk Level", project.metadata.get("agent_risk_level", "N/A")),
        ("Brand", project.brand),
        ("Version", project.version),
    ]
    for i, (m, v) in enumerate(rows, 6):
        ws.cell(row=i, column=1, value=m).font = Font(bold=True, color=CD_SILVER)
        ws.cell(row=i, column=2, value=v)
        for col in range(1, 3):
            ws.cell(row=i, column=col).border = _thin_border()
            ws.cell(row=i, column=col).fill = _surface_fill()
            ws.cell(row=i, column=col).font = Font(color=CD_IVORY)

    if agent_report:
        ws.cell(row=24, column=1, value="Agent Executive Summary").font = Font(
            bold=True, size=12, color=CD_GOLD
        )
        ws.cell(row=25, column=1, value=agent_report.get("executive_summary", ""))
        ws.merge_cells("A25:F28")
        ws["A25"].alignment = Alignment(wrap_text=True, vertical="top")
        ws["A25"].font = Font(color=CD_IVORY, size=10)

    ws.column_dimensions["A"].width = 32
    ws.column_dimensions["B"].width = 55

    # ----- Scenes -----
    ws2 = wb.create_sheet("Scenes")
    sc_headers = ["#", "Title", "Location", "Time", "Complexity", "Shots", "Runtime (s)", "Risk Flags"]
    for i, h in enumerate(sc_headers, 1):
        ws2.cell(row=1, column=i, value=h)
    _style_header_row(ws2, 1, len(sc_headers))
    for r, sc in enumerate(project.scenes, 2):
        vals = [
            sc.number, sc.title, sc.location, sc.time_of_day,
            sc.complexity.value, len(sc.shots),
            round(sc.estimated_runtime_sec, 1),
            "; ".join(sc.risk_flags) if sc.risk_flags else "—"
        ]
        for c, v in enumerate(vals, 1):
            cell = ws2.cell(row=r, column=c, value=v)
            cell.border = _thin_border()
            cell.font = Font(color=CD_IVORY)
            cell.fill = _surface_fill()
    for i in range(1, 9):
        ws2.column_dimensions[get_column_letter(i)].width = 16
    ws2.column_dimensions["B"].width = 28
    ws2.column_dimensions["H"].width = 30

    # ----- Shots -----
    ws3 = wb.create_sheet("Shots")
    sh_headers = [
        "Scene", "Shot#", "Type", "Description", "Dur (s)", "Complexity",
        "VFX", "Dialogue", "Action", "Difficulty", "GPU-h", "Cont. Risk", "Gen Time (min)"
    ]
    for i, h in enumerate(sh_headers, 1):
        ws3.cell(row=1, column=i, value=h)
    _style_header_row(ws3, 1, len(sh_headers))
    r = 2
    for sc in project.scenes:
        for sh in sc.shots:
            vals = [
                sc.number, sh.shot_number, sh.shot_type.value, sh.description[:60],
                sh.duration_sec, sh.complexity.value,
                "Y" if sh.has_vfx else "N",
                "Y" if sh.has_dialogue else "N",
                "Y" if sh.has_action else "N",
                sh.difficulty_score, sh.estimated_gpu_hours,
                sh.continuity_risk, sh.estimated_gen_time_min
            ]
            for c, v in enumerate(vals, 1):
                cell = ws3.cell(row=r, column=c, value=v)
                cell.border = _thin_border()
                cell.font = Font(color=CD_IVORY, size=9)
                cell.fill = _surface_fill()
            r += 1
    for i in range(1, 14):
        ws3.column_dimensions[get_column_letter(i)].width = 12
    ws3.column_dimensions["D"].width = 40

    # ----- Budget -----
    ws4 = wb.create_sheet("Budget")
    b_headers = ["Category", "Item", "Qty", "Unit Cost", "Total (USD)", "Notes", "AI Compute?"]
    for i, h in enumerate(b_headers, 1):
        ws4.cell(row=1, column=i, value=h)
    _style_header_row(ws4, 1, len(b_headers))
    for r, b in enumerate(project.budget_lines, 2):
        vals = [b.category, b.item, b.quantity, b.unit_cost, b.total, b.notes, "Yes" if b.is_ai_compute else "No"]
        for c, v in enumerate(vals, 1):
            cell = ws4.cell(row=r, column=c, value=v)
            cell.border = _thin_border()
            cell.font = Font(color=CD_IVORY)
            cell.fill = _surface_fill()
    total_row = len(project.budget_lines) + 2
    ws4.cell(row=total_row, column=4, value="TOTAL").font = Font(bold=True, color=CD_GOLD)
    ws4.cell(row=total_row, column=5, value=project.total_budget).font = Font(bold=True, color=CD_GOLD)
    for i in range(1, 8):
        ws4.column_dimensions[get_column_letter(i)].width = 18
    ws4.column_dimensions["B"].width = 36
    ws4.column_dimensions["F"].width = 40

    # ----- Timeline -----
    ws5 = wb.create_sheet("Timeline")
    t_headers = ["Phase", "Start Day", "Duration (days)", "Dependencies", "Notes"]
    for i, h in enumerate(t_headers, 1):
        ws5.cell(row=1, column=i, value=h)
    _style_header_row(ws5, 1, len(t_headers))
    for r, t in enumerate(project.timeline, 2):
        vals = [t.name, t.start_day, t.duration_days, ", ".join(t.dependencies) or "—", t.notes]
        for c, v in enumerate(vals, 1):
            cell = ws5.cell(row=r, column=c, value=v)
            cell.border = _thin_border()
            cell.font = Font(color=CD_IVORY)
            cell.fill = _surface_fill()
    for i in range(1, 6):
        ws5.column_dimensions[get_column_letter(i)].width = 28

    # ----- Agent -----
    ws6 = wb.create_sheet("Agent Analysis")
    ws6["A1"] = "CINEMA TWIN AGENT REPORT"
    ws6["A1"].font = Font(bold=True, size=14, color=CD_GOLD)
    if agent_report:
        ws6["A3"] = "Executive Summary"
        ws6["A3"].font = Font(bold=True, color=CD_SILVER)
        ws6["A4"] = agent_report.get("executive_summary", "")
        ws6["A4"].alignment = Alignment(wrap_text=True)
        ws6.merge_cells("A4:E7")

        ws6["A9"] = "Overall Risk Level"
        ws6["B9"] = agent_report.get("overall_risk_level", "")
        ws6["B9"].font = Font(bold=True, color=CD_GOLD)

        ws6["A11"] = "Recommendations"
        ws6["A11"].font = Font(bold=True, color=CD_SILVER)
        for i, rec in enumerate(agent_report.get("recommendations", []), 12):
            ws6.cell(row=i, column=1, value=f"• {rec}")
            ws6.merge_cells(start_row=i, start_column=1, end_row=i, end_column=5)
            ws6.cell(row=i, column=1).alignment = Alignment(wrap_text=True)

        start = 12 + len(agent_report.get("recommendations", [])) + 2
        ws6.cell(row=start, column=1, value="Priority Generation Order (top)").font = Font(
            bold=True, color=CD_SILVER
        )
        for i, prio in enumerate(agent_report.get("priority_generation_order", [])[:10], start + 1):
            ws6.cell(row=i, column=1, value=prio)

    ws6.column_dimensions["A"].width = 100

    # Dark background for all sheets (approx)
    for sheet in wb.worksheets:
        sheet.sheet_view.showGridLines = False

    wb.save(path)
    return path
