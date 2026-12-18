"""
Core Production Digital Twin Simulator
Cloud Dynasty · Cinema Twin
"""

from __future__ import annotations
from typing import List, Dict, Any, Optional
import copy

from .models import (
    ProductionProject, Scene, Shot, Character, Prop,
    Genre, ShotType, Complexity, new_id, BudgetLine, TimelinePhase
)
from .compute import (
    estimate_shot_difficulty, estimate_shot_compute,
    compute_continuity_risk, estimate_budget, estimate_timeline,
    estimate_scene_runtime, COMPLEXITY_MULT
)
from .agent import CinemaTwinAgent


class ProductionSimulator:
    """
    Spreadsheet-like + agent-driven production digital twin.
    Simulates budget, time, compute, continuity and shot difficulty
    before any generative cinema run.
    """

    def __init__(self):
        self.project: Optional[ProductionProject] = None
        self.agent_report: Optional[Dict[str, Any]] = None

    def create_project(
        self,
        title: str,
        genre: str = "sci-fi",
        target_runtime_min: float = 12.0,
        style_notes: str = "",
        resolution: str = "1080p",
        ai_model_tier: str = "pro",
        num_scenes_target: int = 8,
    ) -> ProductionProject:
        try:
            g = Genre(genre.lower())
        except ValueError:
            g = Genre.SCI_FI
        self.project = ProductionProject(
            id=new_id("proj_"),
            title=title,
            genre=g,
            target_runtime_min=target_runtime_min,
            style_notes=style_notes,
            resolution=resolution,
            ai_model_tier=ai_model_tier,
            num_scenes_target=num_scenes_target,
        )
        return self.project

    def add_character(self, name: str, description: str = "", critical: bool = False) -> Character:
        assert self.project is not None
        c = Character(id=new_id("char_"), name=name, description=description)
        self.project.characters.append(c)
        return c

    def add_prop(self, name: str, description: str = "", critical: bool = False) -> Prop:
        assert self.project is not None
        p = Prop(id=new_id("prop_"), name=name, description=description, critical=critical)
        self.project.props.append(p)
        return p

    def add_scene(
        self,
        number: int,
        title: str,
        description: str,
        location: str,
        time_of_day: str = "day",
        complexity: str = "medium",
    ) -> Scene:
        assert self.project is not None
        try:
            comp = Complexity(complexity.lower())
        except ValueError:
            comp = Complexity.MEDIUM
        sc = Scene(
            id=new_id("sc_"),
            number=number,
            title=title,
            description=description,
            location=location,
            time_of_day=time_of_day,
            complexity=comp,
        )
        self.project.scenes.append(sc)
        return sc

    def add_shot(
        self,
        scene: Scene,
        shot_number: int,
        shot_type: str,
        description: str,
        duration_sec: float,
        complexity: str = "medium",
        has_vfx: bool = False,
        has_dialogue: bool = False,
        has_action: bool = False,
        character_names: Optional[List[str]] = None,
        prop_names: Optional[List[str]] = None,
        location: str = "",
        lighting_notes: str = "",
    ) -> Shot:
        assert self.project is not None
        try:
            st = ShotType(shot_type.lower().replace(" ", "-").replace("_", "-"))
        except ValueError:
            st = ShotType.MEDIUM
        try:
            comp = Complexity(complexity.lower())
        except ValueError:
            comp = Complexity.MEDIUM

        char_ids = []
        if character_names:
            name_map = {c.name.lower(): c.id for c in self.project.characters}
            for n in character_names:
                cid = name_map.get(n.lower())
                if cid:
                    char_ids.append(cid)
                    if cid not in scene.characters:
                        scene.characters.append(cid)

        prop_ids = []
        if prop_names:
            pmap = {p.name.lower(): p.id for p in self.project.props}
            for n in prop_names:
                pid = pmap.get(n.lower())
                if pid:
                    prop_ids.append(pid)
                    if pid not in scene.props:
                        scene.props.append(pid)

        shot = Shot(
            id=new_id("sh_"),
            scene_id=scene.id,
            shot_number=shot_number,
            shot_type=st,
            description=description,
            duration_sec=duration_sec,
            complexity=comp,
            has_vfx=has_vfx,
            has_dialogue=has_dialogue,
            has_action=has_action,
            characters=char_ids,
            props=prop_ids,
            location=location or scene.location,
            lighting_notes=lighting_notes,
        )
        scene.shots.append(shot)
        return shot

    def run_simulation(self) -> ProductionProject:
        """
        Execute full digital twin simulation:
        difficulty, compute, continuity, budget, timeline, agent analysis.
        """
        assert self.project is not None
        project = self.project

        # 1. Per-shot metrics
        total_gpu = 0.0
        difficulty_scores = []
        continuity_risks = []

        for scene in project.scenes:
            for shot in scene.shots:
                shot.difficulty_score = estimate_shot_difficulty(shot)
                gen_min, gpu_h = estimate_shot_compute(
                    shot, project.resolution, project.ai_model_tier
                )
                shot.estimated_gen_time_min = gen_min
                shot.estimated_gpu_hours = gpu_h
                shot.continuity_risk = compute_continuity_risk(shot, scene, project)
                total_gpu += gpu_h
                difficulty_scores.append(shot.difficulty_score)
                continuity_risks.append(shot.continuity_risk)

            scene.estimated_runtime_sec = estimate_scene_runtime(scene)

        project.total_gpu_hours = round(total_gpu, 3)
        project.overall_difficulty = round(
            sum(difficulty_scores) / len(difficulty_scores) if difficulty_scores else 0, 1
        )
        project.overall_continuity_risk = round(
            sum(continuity_risks) / len(continuity_risks) if continuity_risks else 0, 3
        )

        # 2. Timeline
        project.timeline = estimate_timeline(project)
        if project.timeline:
            last = project.timeline[-1]
            project.total_estimated_days = round(last.start_day + last.duration_days, 1)
        else:
            project.total_estimated_days = 14.0

        # 3. Budget
        project.budget_lines = estimate_budget(project)
        project.total_budget = round(sum(b.total for b in project.budget_lines), 2)

        # 4. Agent analysis
        agent = CinemaTwinAgent(project)
        self.agent_report = agent.run_full_analysis()

        project.metadata["agent_risk_level"] = self.agent_report["overall_risk_level"]
        project.metadata["agent_summary"] = self.agent_report["executive_summary"]

        return project

    def get_agent(self) -> CinemaTwinAgent:
        assert self.project is not None
        return CinemaTwinAgent(self.project)

    def summary_table(self) -> List[Dict[str, Any]]:
        """Spreadsheet-like overview rows."""
        assert self.project is not None
        p = self.project
        return [
            {"Metric": "Title", "Value": p.title},
            {"Metric": "Genre", "Value": p.genre.value},
            {"Metric": "Target Runtime (min)", "Value": p.target_runtime_min},
            {"Metric": "Resolution", "Value": p.resolution},
            {"Metric": "AI Model Tier", "Value": p.ai_model_tier},
            {"Metric": "Scenes", "Value": len(p.scenes)},
            {"Metric": "Total Shots", "Value": sum(len(s.shots) for s in p.scenes)},
            {"Metric": "Total GPU Hours", "Value": p.total_gpu_hours},
            {"Metric": "Total Budget (USD)", "Value": p.total_budget},
            {"Metric": "Estimated Days", "Value": p.total_estimated_days},
            {"Metric": "Avg Difficulty", "Value": p.overall_difficulty},
            {"Metric": "Continuity Risk", "Value": p.overall_continuity_risk},
            {"Metric": "Risk Level", "Value": p.metadata.get("agent_risk_level", "N/A")},
            {"Metric": "Brand", "Value": p.brand},
        ]
