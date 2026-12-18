"""
Cloud Dynasty Cinema Twin — Reasoning Agent (MVP)

Rule + heuristic based "LLM agent" that produces structured analysis,
recommendations and continuity intelligence. Designed to be replaced
or augmented by a real LLM later via the same interface.
"""

from __future__ import annotations
from typing import Dict, List, Any, Optional
from .models import ProductionProject, Scene, Shot, Complexity, Genre
from .compute import estimate_shot_difficulty, compute_continuity_risk


class CinemaTwinAgent:
    """
    Production intelligence agent.
    Responsibilities:
    - Analyze overall project risk
    - Recommend shot order / generation priority
    - Flag continuity hazards
    - Suggest budget/time optimizations
    - Produce executive summary in Cloud Dynasty voice
    """

    def __init__(self, project: ProductionProject):
        self.project = project
        self.findings: List[Dict[str, Any]] = []
        self.recommendations: List[str] = []
        self.priority_shots: List[str] = []

    def run_full_analysis(self) -> Dict[str, Any]:
        self._analyze_difficulty()
        self._analyze_continuity()
        self._analyze_budget_efficiency()
        self._analyze_timeline_risk()
        self._generate_priority_queue()
        summary = self._executive_summary()
        return {
            "brand": "Cloud Dynasty · Cinema Twin",
            "project_title": self.project.title,
            "executive_summary": summary,
            "findings": self.findings,
            "recommendations": self.recommendations,
            "priority_generation_order": self.priority_shots,
            "overall_risk_level": self._risk_level(),
            "confidence": 0.78,  # heuristic confidence for MVP
        }

    def _analyze_difficulty(self) -> None:
        scores = []
        extreme = []
        for sc in self.project.scenes:
            for sh in sc.shots:
                scores.append(sh.difficulty_score)
                if sh.difficulty_score >= 75:
                    extreme.append(f"Scene {sc.number} / Shot {sh.shot_number}: {sh.description[:60]}")
        if scores:
            avg = sum(scores) / len(scores)
            self.findings.append({
                "area": "Shot Difficulty",
                "metric": "average_difficulty",
                "value": round(avg, 1),
                "detail": f"{len(extreme)} extreme-difficulty shots detected."
            })
            if avg > 55:
                self.recommendations.append(
                    "Average shot difficulty is elevated. Consider reducing VFX density "
                    "or splitting extreme shots into multi-pass generations."
                )
            if extreme:
                self.recommendations.append(
                    "Prioritize character & lighting lock for extreme shots before full generation."
                )

    def _analyze_continuity(self) -> None:
        high_risk = []
        for sc in self.project.scenes:
            for sh in sc.shots:
                if sh.continuity_risk >= 0.45:
                    high_risk.append({
                        "scene": sc.number,
                        "shot": sh.shot_number,
                        "risk": sh.continuity_risk,
                        "desc": sh.description[:50]
                    })
        self.findings.append({
            "area": "Continuity",
            "metric": "high_risk_shots",
            "value": len(high_risk),
            "detail": high_risk[:5]
        })
        if high_risk:
            self.recommendations.append(
                f"{len(high_risk)} shots carry elevated continuity risk. "
                "Establish a locked character bible and prop bible before generation."
            )
            self.recommendations.append(
                "Use seed consistency + reference image anchoring for multi-character shots."
            )
        if self.project.overall_continuity_risk > 0.35:
            self.recommendations.append(
                "Overall continuity risk is material. Schedule an explicit continuity pass "
                "after first generation wave."
            )

    def _analyze_budget_efficiency(self) -> None:
        compute_lines = [b for b in self.project.budget_lines if b.is_ai_compute]
        total_compute = sum(b.total for b in compute_lines)
        total = self.project.total_budget or 1
        pct = (total_compute / total) * 100
        self.findings.append({
            "area": "Budget",
            "metric": "ai_compute_pct",
            "value": round(pct, 1),
            "detail": f"AI compute share of total budget: {pct:.1f}%"
        })
        if pct > 55:
            self.recommendations.append(
                "AI compute dominates the budget. Consider lower resolution previews "
                "for first pass, then selective 4K upscale only on hero shots."
            )
        if self.project.ai_model_tier == "ultra" and self.project.overall_difficulty < 50:
            self.recommendations.append(
                "Project difficulty does not justify 'ultra' tier for all shots. "
                "Route low-complexity shots to 'standard' or 'pro' to reduce cost."
            )

    def _analyze_timeline_risk(self) -> None:
        gen_phase = next((t for t in self.project.timeline if "Generative" in t.name), None)
        if gen_phase and gen_phase.duration_days > 14:
            self.recommendations.append(
                "Generative production window exceeds 14 calendar days. "
                "Increase parallel GPU capacity or reduce shot count / complexity."
            )
        self.findings.append({
            "area": "Timeline",
            "metric": "total_estimated_days",
            "value": self.project.total_estimated_days,
            "detail": f"End-to-end calendar estimate: {self.project.total_estimated_days:.1f} days"
        })

    def _generate_priority_queue(self) -> None:
        """
        Priority: high continuity risk + high difficulty first (lock look),
        then hero narrative shots, then filler.
        """
        candidates = []
        for sc in self.project.scenes:
            for sh in sc.shots:
                priority = (sh.continuity_risk * 40) + (sh.difficulty_score * 0.4)
                if sh.has_dialogue:
                    priority += 8
                if sc.number <= 2:  # opening scenes
                    priority += 10
                candidates.append((priority, sc.number, sh.shot_number, sh.id, sh.description[:40]))
        candidates.sort(key=lambda x: -x[0])
        self.priority_shots = [
            f"S{sc:02d}/Sh{sh:02d} [{sid}] {desc}" for _, sc, sh, sid, desc in candidates[:12]
        ]

    def _risk_level(self) -> str:
        r = self.project.overall_continuity_risk
        d = self.project.overall_difficulty
        if r > 0.45 or d > 70:
            return "HIGH"
        if r > 0.28 or d > 50:
            return "MODERATE"
        return "LOW"

    def _executive_summary(self) -> str:
        risk = self._risk_level()
        title = self.project.title
        genre = self.project.genre.value
        runtime = self.project.target_runtime_min
        budget = self.project.total_budget
        gpu = self.project.total_gpu_hours
        days = self.project.total_estimated_days

        voice = (
            f"Cloud Dynasty Cinema Twin has simulated production of «{title}» "
            f"({genre}, ~{runtime:.0f} min). "
            f"Estimated total budget: ${budget:,.0f} USD · "
            f"Compute load: {gpu:.1f} GPU-hours · "
            f"Calendar: {days:.1f} days. "
            f"Overall production risk: {risk}. "
        )
        if risk == "HIGH":
            voice += (
                "Significant continuity and complexity pressure detected. "
                "Lock character and lighting references before committing full generation budget."
            )
        elif risk == "MODERATE":
            voice += (
                "Moderate risk profile. Proceed with staged generation and "
                "mandatory continuity checkpoints after wave-1."
            )
        else:
            voice += (
                "Favorable risk profile. Standard generation pipeline with light continuity oversight is sufficient."
            )
        return voice

    def answer(self, question: str) -> str:
        """Simple question answering over the project state (MVP heuristic)."""
        q = question.lower()
        if "budget" in q:
            return f"Total estimated budget is ${self.project.total_budget:,.2f}. AI compute share is detailed in the budget sheet."
        if "risk" in q or "continuity" in q:
            return f"Overall continuity risk score is {self.project.overall_continuity_risk:.2f}. Risk level: {self._risk_level()}."
        if "time" in q or "schedule" in q or "day" in q:
            return f"End-to-end estimated duration is {self.project.total_estimated_days:.1f} days."
        if "gpu" in q or "compute" in q:
            return f"Total GPU-hours estimated: {self.project.total_gpu_hours:.2f}."
        if "priority" in q or "order" in q:
            return "Priority generation order (top 5):\n" + "\n".join(self.priority_shots[:5])
        return (
            "I am the Cinema Twin agent. Ask about budget, risk, continuity, "
            "timeline, GPU hours or generation priority."
        )
