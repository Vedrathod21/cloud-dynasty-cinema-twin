"""
Compute, budget and difficulty estimators for Cinema Twin.
"""

from __future__ import annotations
from typing import Dict, Tuple
from .models import Shot, Scene, Complexity, ShotType, Genre, ProductionProject


# Base GPU hours per minute of generated footage by model tier & resolution
GPU_HOURS_PER_MIN = {
    ("standard", "720p"): 0.8,
    ("standard", "1080p"): 1.5,
    ("standard", "4k"): 4.0,
    ("pro", "720p"): 1.2,
    ("pro", "1080p"): 2.5,
    ("pro", "4k"): 7.0,
    ("ultra", "720p"): 2.0,
    ("ultra", "1080p"): 4.5,
    ("ultra", "4k"): 12.0,
}

# Complexity multipliers
COMPLEXITY_MULT = {
    Complexity.LOW: 0.7,
    Complexity.MEDIUM: 1.0,
    Complexity.HIGH: 1.6,
    Complexity.EXTREME: 2.5,
}

SHOT_TYPE_DIFFICULTY = {
    ShotType.STATIC: 10,
    ShotType.WIDE: 20,
    ShotType.MEDIUM: 25,
    ShotType.CLOSE_UP: 30,
    ShotType.EXTREME_CLOSE_UP: 40,
    ShotType.OVER_SHOULDER: 35,
    ShotType.POV: 45,
    ShotType.HANDHELD: 50,
    ShotType.TRACKING: 60,
    ShotType.DOLLY: 55,
    ShotType.CRANE: 65,
    ShotType.AERIAL: 70,
}

# Cost assumptions (USD) — illustrative for digital twin
COST = {
    "gpu_hour_standard": 1.2,
    "gpu_hour_pro": 2.5,
    "gpu_hour_ultra": 4.8,
    "human_producer_day": 800,
    "human_editor_day": 600,
    "human_vfx_artist_day": 750,
    "storage_tb_month": 25,
    "prompt_engineering_hour": 80,
    "continuity_supervisor_day": 450,
    "base_overhead": 1500,
}


def estimate_shot_difficulty(shot: Shot) -> float:
    """Return difficulty score 0-100."""
    base = SHOT_TYPE_DIFFICULTY.get(shot.shot_type, 30)
    mult = COMPLEXITY_MULT.get(shot.complexity, 1.0)
    score = base * mult
    if shot.has_vfx:
        score += 15
    if shot.has_action:
        score += 12
    if shot.has_dialogue and shot.shot_type in (ShotType.CLOSE_UP, ShotType.EXTREME_CLOSE_UP):
        score += 5  # lip-sync / micro-expression load
    if len(shot.characters) > 2:
        score += 8 * (len(shot.characters) - 2)
    return min(100.0, round(score, 1))


def estimate_shot_compute(shot: Shot, resolution: str, model_tier: str) -> Tuple[float, float]:
    """
    Returns (estimated_gen_time_min, gpu_hours)
    """
    key = (model_tier, resolution)
    base_gpu_per_min = GPU_HOURS_PER_MIN.get(key, 2.0)
    mult = COMPLEXITY_MULT.get(shot.complexity, 1.0)
    if shot.has_vfx:
        mult *= 1.4
    if shot.has_action:
        mult *= 1.25
    duration_min = max(0.1, shot.duration_sec / 60.0)
    gpu_hours = duration_min * base_gpu_per_min * mult
    # wall-clock generation time assumes parallelization factor ~0.4 of sequential
    gen_time_min = (gpu_hours / 0.4) * 60 / 8  # rough: 8 parallel workers assumption scaled
    gen_time_min = max(duration_min * 5, gen_time_min)  # minimum 5x realtime
    return round(gen_time_min, 2), round(gpu_hours, 3)


def estimate_scene_runtime(scene: Scene) -> float:
    if scene.shots:
        return sum(s.duration_sec for s in scene.shots)
    return scene.estimated_runtime_sec or 30.0


def compute_continuity_risk(shot: Shot, scene: Scene, project: ProductionProject) -> float:
    """Heuristic continuity risk 0-1."""
    risk = 0.1
    # multi-character
    if len(shot.characters) >= 3:
        risk += 0.15
    # critical props
    critical_props = {p.id for p in project.props if p.critical}
    if any(pid in critical_props for pid in shot.props):
        risk += 0.12
    # lighting change potential
    if "night" in scene.time_of_day.lower() or "golden" in scene.time_of_day.lower():
        risk += 0.08
    if shot.has_vfx:
        risk += 0.1
    if shot.complexity in (Complexity.HIGH, Complexity.EXTREME):
        risk += 0.12
    # cross-scene character reuse (simple)
    char_ids = set(shot.characters)
    for other in project.scenes:
        if other.id == scene.id:
            continue
        if char_ids.intersection(other.characters):
            risk += 0.05
            break
    return min(1.0, round(risk, 3))


def estimate_budget(project: ProductionProject) -> list:
    """Populate budget lines based on current project state."""
    lines = []
    gpu_cost_key = f"gpu_hour_{project.ai_model_tier}"
    gpu_unit = COST.get(gpu_cost_key, 2.0)

    total_gpu = project.total_gpu_hours
    lines.append(
        type("BudgetLine", (), {
            "category": "AI Compute",
            "item": f"GPU Hours ({project.ai_model_tier})",
            "quantity": total_gpu,
            "unit_cost": gpu_unit,
            "total": round(total_gpu * gpu_unit, 2),
            "notes": f"Resolution: {project.resolution}",
            "is_ai_compute": True,
        })()
    )

    # Human oversight (still needed in generative cinema)
    num_days = max(5, project.total_estimated_days)
    lines.append(
        type("BudgetLine", (), {
            "category": "Human Creative",
            "item": "Producer / Showrunner",
            "quantity": num_days * 0.4,
            "unit_cost": COST["human_producer_day"],
            "total": round(num_days * 0.4 * COST["human_producer_day"], 2),
            "notes": "Oversight & creative direction",
            "is_ai_compute": False,
        })()
    )
    lines.append(
        type("BudgetLine", (), {
            "category": "Human Creative",
            "item": "Editor / Continuity",
            "quantity": num_days * 0.6,
            "unit_cost": COST["human_editor_day"],
            "total": round(num_days * 0.6 * COST["human_editor_day"], 2),
            "notes": "Assembly + continuity supervision",
            "is_ai_compute": False,
        })()
    )
    if any(s.has_vfx for sc in project.scenes for s in sc.shots):
        lines.append(
            type("BudgetLine", (), {
                "category": "Human Creative",
                "item": "VFX / Look Supervisor",
                "quantity": num_days * 0.3,
                "unit_cost": COST["human_vfx_artist_day"],
                "total": round(num_days * 0.3 * COST["human_vfx_artist_day"], 2),
                "notes": "AI VFX quality control",
                "is_ai_compute": False,
            })()
        )

    # Prompt & iteration engineering
    lines.append(
        type("BudgetLine", (), {
            "category": "AI Operations",
            "item": "Prompt Engineering & Iteration",
            "quantity": max(20, len(project.scenes) * 4),
            "unit_cost": COST["prompt_engineering_hour"],
            "total": round(max(20, len(project.scenes) * 4) * COST["prompt_engineering_hour"], 2),
            "notes": "Shot-level prompting, seed control, consistency passes",
            "is_ai_compute": False,
        })()
    )

    # Storage & overhead
    storage_tb = max(0.5, project.target_runtime_min / 60 * 0.4)
    lines.append(
        type("BudgetLine", (), {
            "category": "Infrastructure",
            "item": "Storage & Media Management (1 month)",
            "quantity": storage_tb,
            "unit_cost": COST["storage_tb_month"],
            "total": round(storage_tb * COST["storage_tb_month"], 2),
            "notes": "",
            "is_ai_compute": False,
        })()
    )
    lines.append(
        type("BudgetLine", (), {
            "category": "Overhead",
            "item": "Project Setup & Licensing Buffer",
            "quantity": 1,
            "unit_cost": COST["base_overhead"],
            "total": COST["base_overhead"],
            "notes": "Software, model access, contingency",
            "is_ai_compute": False,
        })()
    )

    # Convert to proper BudgetLine objects
    from .models import BudgetLine
    return [
        BudgetLine(
            category=l.category,
            item=l.item,
            quantity=l.quantity,
            unit_cost=l.unit_cost,
            total=l.total,
            notes=l.notes,
            is_ai_compute=l.is_ai_compute,
        )
        for l in lines
    ]


def estimate_timeline(project: ProductionProject) -> list:
    from .models import TimelinePhase
    phases = []
    day = 0

    phases.append(TimelinePhase("Pre-Production & Script Lock", day, 3, notes="Breakdown, character bible, style frames"))
    day += 3
    phases.append(TimelinePhase("Character & Environment Lock", day, 4, dependencies=["Pre-Production & Script Lock"]))
    day += 4
    gen_days = max(5, project.total_gpu_hours / 24 * 1.2)  # rough calendar
    phases.append(TimelinePhase("Generative Production (AI)", day, round(gen_days, 1),
                                dependencies=["Character & Environment Lock"],
                                notes=f"~{project.total_gpu_hours:.1f} GPU-hours"))
    day += gen_days
    phases.append(TimelinePhase("Continuity & Consistency Passes", day, 4,
                                dependencies=["Generative Production (AI)"]))
    day += 4
    phases.append(TimelinePhase("Editorial & Sound", day, 5,
                                dependencies=["Continuity & Consistency Passes"]))
    day += 5
    phases.append(TimelinePhase("Final QC & Delivery", day, 2,
                                dependencies=["Editorial & Sound"]))
    return phases
