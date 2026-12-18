"""Tests for ProductionSimulator and compute."""
import sys
from pathlib import Path
ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT))

import pytest
from src.simulator import ProductionSimulator
from src.models import Complexity, ShotType
from src.compute import estimate_shot_difficulty, estimate_shot_compute
from src.models import Shot


def test_create_and_simulate():
    sim = ProductionSimulator()
    p = sim.create_project("Unit Test Film", genre="drama", target_runtime_min=5.0, ai_model_tier="standard")
    assert p.title == "Unit Test Film"

    sim.add_character("Hero", "Main")
    sc = sim.add_scene(1, "Opening", "A quiet room", "Interior", "day", "low")
    sh = sim.add_shot(
        sc, 1, "medium", "Hero sits", 4.0, "low",
        character_names=["Hero"], has_dialogue=False
    )
    assert len(sc.shots) == 1
    assert sh.shot_type == ShotType.MEDIUM

    result = sim.run_simulation()
    assert result.total_gpu_hours > 0
    assert result.total_budget > 0
    assert result.total_estimated_days > 0
    assert result.overall_difficulty >= 0
    assert "agent_risk_level" in result.metadata
    assert sim.agent_report is not None
    assert "executive_summary" in sim.agent_report


def test_difficulty_scoring():
    sh = Shot(
        id="x", scene_id="s", shot_number=1,
        shot_type=ShotType.AERIAL, description="x",
        duration_sec=5, complexity=Complexity.EXTREME,
        has_vfx=True, has_action=True
    )
    score = estimate_shot_difficulty(sh)
    assert score > 70
    assert score <= 100


def test_compute_estimates():
    sh = Shot(
        id="x", scene_id="s", shot_number=1,
        shot_type=ShotType.WIDE, description="x",
        duration_sec=60, complexity=Complexity.MEDIUM
    )
    gen_min, gpu = estimate_shot_compute(sh, "1080p", "pro")
    assert gpu > 0
    assert gen_min > 0


def test_summary_table():
    sim = ProductionSimulator()
    sim.create_project("Sum Test")
    sc = sim.add_scene(1, "S", "d", "loc")
    sim.add_shot(sc, 1, "static", "desc", 2.0)
    sim.run_simulation()
    table = sim.summary_table()
    assert any(r["Metric"] == "Title" for r in table)
    assert any(r["Metric"] == "Total Budget (USD)" for r in table)


def test_agent_answer():
    sim = ProductionSimulator()
    sim.create_project("QA Test")
    sc = sim.add_scene(1, "S", "d", "loc")
    sim.add_shot(sc, 1, "medium", "d", 3.0)
    sim.run_simulation()
    agent = sim.get_agent()
    ans = agent.answer("What is the budget?")
    assert "budget" in ans.lower() or "$" in ans
