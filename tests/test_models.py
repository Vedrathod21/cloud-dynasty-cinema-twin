"""Tests for data models."""
import sys
from pathlib import Path
ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT))

from src.models import (
    ProductionProject, Scene, Shot, Character, Prop,
    Genre, ShotType, Complexity, new_id
)


def test_new_id():
    a = new_id("t_")
    b = new_id("t_")
    assert a != b
    assert a.startswith("t_")


def test_project_creation():
    p = ProductionProject(
        id="proj_1",
        title="Test Film",
        genre=Genre.SCI_FI,
        target_runtime_min=10.0,
    )
    assert p.title == "Test Film"
    assert p.genre == Genre.SCI_FI
    assert p.brand.startswith("Cloud Dynasty")
    d = p.to_dict()
    assert d["title"] == "Test Film"
    assert d["genre"] == "sci-fi"


def test_shot_to_dict():
    sh = Shot(
        id="sh1",
        scene_id="sc1",
        shot_number=1,
        shot_type=ShotType.CLOSE_UP,
        description="Test",
        duration_sec=3.0,
        complexity=Complexity.HIGH,
    )
    d = sh.to_dict()
    assert d["shot_type"] == "close-up"
    assert d["complexity"] == "high"
