"""
Data models for Cloud Dynasty Cinema Twin — Production Digital Twin.
"""

from __future__ import annotations
from dataclasses import dataclass, field, asdict
from typing import List, Dict, Optional, Any
from enum import Enum
import uuid
from datetime import datetime, timezone


class Genre(str, Enum):
    ACTION = "action"
    DRAMA = "drama"
    SCI_FI = "sci-fi"
    FANTASY = "fantasy"
    HORROR = "horror"
    COMEDY = "comedy"
    THRILLER = "thriller"
    DOCUMENTARY = "documentary"
    ANIMATION = "animation"
    EXPERIMENTAL = "experimental"


class ShotType(str, Enum):
    WIDE = "wide"
    MEDIUM = "medium"
    CLOSE_UP = "close-up"
    EXTREME_CLOSE_UP = "extreme-close-up"
    OVER_SHOULDER = "over-shoulder"
    POV = "pov"
    AERIAL = "aerial"
    TRACKING = "tracking"
    HANDHELD = "handheld"
    STATIC = "static"
    CRANE = "crane"
    DOLLY = "dolly"


class Complexity(str, Enum):
    LOW = "low"
    MEDIUM = "medium"
    HIGH = "high"
    EXTREME = "extreme"


@dataclass
class Character:
    id: str
    name: str
    description: str = ""
    continuity_notes: List[str] = field(default_factory=list)
    appearance_consistency_score: float = 1.0  # 0-1


@dataclass
class Prop:
    id: str
    name: str
    description: str = ""
    critical: bool = False


@dataclass
class Shot:
    id: str
    scene_id: str
    shot_number: int
    shot_type: ShotType
    description: str
    duration_sec: float
    complexity: Complexity
    has_vfx: bool = False
    has_dialogue: bool = False
    has_action: bool = False
    characters: List[str] = field(default_factory=list)  # character ids
    props: List[str] = field(default_factory=list)
    location: str = ""
    lighting_notes: str = ""
    camera_notes: str = ""
    difficulty_score: float = 0.0  # computed 0-100
    estimated_gen_time_min: float = 0.0
    estimated_gpu_hours: float = 0.0
    continuity_risk: float = 0.0  # 0-1
    notes: List[str] = field(default_factory=list)

    def to_dict(self) -> Dict[str, Any]:
        d = asdict(self)
        d["shot_type"] = self.shot_type.value
        d["complexity"] = self.complexity.value
        return d


@dataclass
class Scene:
    id: str
    number: int
    title: str
    description: str
    location: str
    time_of_day: str = "day"
    estimated_runtime_sec: float = 0.0
    shots: List[Shot] = field(default_factory=list)
    characters: List[str] = field(default_factory=list)
    props: List[str] = field(default_factory=list)
    complexity: Complexity = Complexity.MEDIUM
    continuity_notes: List[str] = field(default_factory=list)
    risk_flags: List[str] = field(default_factory=list)

    def to_dict(self) -> Dict[str, Any]:
        d = asdict(self)
        d["complexity"] = self.complexity.value
        d["shots"] = [s.to_dict() for s in self.shots]
        return d


@dataclass
class BudgetLine:
    category: str
    item: str
    quantity: float
    unit_cost: float
    total: float
    notes: str = ""
    is_ai_compute: bool = False


@dataclass
class TimelinePhase:
    name: str
    start_day: int
    duration_days: float
    dependencies: List[str] = field(default_factory=list)
    status: str = "planned"
    notes: str = ""


@dataclass
class ProductionProject:
    id: str
    title: str
    genre: Genre
    target_runtime_min: float
    style_notes: str = ""
    resolution: str = "1080p"
    ai_model_tier: str = "standard"  # standard | pro | ultra
    num_scenes_target: int = 12
    scenes: List[Scene] = field(default_factory=list)
    characters: List[Character] = field(default_factory=list)
    props: List[Prop] = field(default_factory=list)
    budget_lines: List[BudgetLine] = field(default_factory=list)
    timeline: List[TimelinePhase] = field(default_factory=list)
    total_budget: float = 0.0
    total_gpu_hours: float = 0.0
    total_estimated_days: float = 0.0
    overall_continuity_risk: float = 0.0
    overall_difficulty: float = 0.0
    created_at: str = field(default_factory=lambda: datetime.now(timezone.utc).isoformat())
    brand: str = "Cloud Dynasty · Cinema Twin"
    version: str = "0.1.0"
    metadata: Dict[str, Any] = field(default_factory=dict)

    def to_dict(self) -> Dict[str, Any]:
        return {
            "id": self.id,
            "title": self.title,
            "genre": self.genre.value,
            "target_runtime_min": self.target_runtime_min,
            "style_notes": self.style_notes,
            "resolution": self.resolution,
            "ai_model_tier": self.ai_model_tier,
            "num_scenes_target": self.num_scenes_target,
            "scenes": [s.to_dict() for s in self.scenes],
            "characters": [asdict(c) for c in self.characters],
            "props": [asdict(p) for p in self.props],
            "budget_lines": [asdict(b) for b in self.budget_lines],
            "timeline": [asdict(t) for t in self.timeline],
            "total_budget": self.total_budget,
            "total_gpu_hours": self.total_gpu_hours,
            "total_estimated_days": self.total_estimated_days,
            "overall_continuity_risk": self.overall_continuity_risk,
            "overall_difficulty": self.overall_difficulty,
            "created_at": self.created_at,
            "brand": self.brand,
            "version": self.version,
            "metadata": self.metadata,
        }


def new_id(prefix: str = "") -> str:
    return f"{prefix}{uuid.uuid4().hex[:8]}"
