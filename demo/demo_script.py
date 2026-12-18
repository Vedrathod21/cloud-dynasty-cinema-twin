#!/usr/bin/env python3
"""
CLOUD DYNASTY · CINEMA TWIN
Demo: Production Digital Twin simulation for a short AI film.

Run from project root:
  python -m demo.demo_script
or:
  python demo/demo_script.py
"""

from __future__ import annotations
import json
import sys
from pathlib import Path

# Allow running from project root or demo/
ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT))

from src.simulator import ProductionSimulator
from src.spreadsheet import export_project_to_excel


def build_sample_project(sim: ProductionSimulator):
    """Construct a short sci-fi film project for demonstration."""
    sim.create_project(
        title="Echoes of the Void",
        genre="sci-fi",
        target_runtime_min=8.0,
        style_notes="Cinematic neo-noir, volumetric lighting, anamorphic lens, muted cyan-gold palette",
        resolution="1080p",
        ai_model_tier="pro",
        num_scenes_target=5,
    )

    # Characters
    sim.add_character("Kael", "Lone pilot, weathered, cybernetic left eye", critical=True)
    sim.add_character("Nyx", "AI entity manifested as holographic woman")
    sim.add_character("Commander Voss", "Antagonist, rigid military bearing")

    # Props
    sim.add_prop("Neural Interface Helmet", "Critical continuity item", critical=True)
    sim.add_prop("Cracked Data Crystal", "Plot device", critical=True)
    sim.add_prop("Plasma Pistol", "Weapon")

    # Scene 1 — Opening
    s1 = sim.add_scene(1, "Awakening in the Drift", "Kael wakes in a drifting freighter", "Freighter Bridge", "night", "medium")
    sim.add_shot(s1, 1, "wide", "Wide establishing of derelict freighter against nebula", 6.0, "medium", has_vfx=True, location="Space")
    sim.add_shot(s1, 2, "medium", "Kael sits up, helmet on console", 4.0, "medium", has_dialogue=False, character_names=["Kael"], prop_names=["Neural Interface Helmet"])
    sim.add_shot(s1, 3, "close-up", "Kael's cybernetic eye activates", 3.5, "high", has_vfx=True, character_names=["Kael"])
    sim.add_shot(s1, 4, "over-shoulder", "Kael looks at cracked data crystal", 5.0, "medium", character_names=["Kael"], prop_names=["Cracked Data Crystal"])

    # Scene 2 — Encounter
    s2 = sim.add_scene(2, "First Contact", "Nyx appears as hologram", "Freighter Bridge", "night", "high")
    sim.add_shot(s2, 1, "medium", "Holographic Nyx materializes", 5.0, "high", has_vfx=True, character_names=["Kael", "Nyx"])
    sim.add_shot(s2, 2, "close-up", "Nyx speaks — dialogue about the crystal", 8.0, "high", has_dialogue=True, has_vfx=True, character_names=["Nyx"])
    sim.add_shot(s2, 3, "over-shoulder", "Kael reacts, reaches for crystal", 4.0, "medium", character_names=["Kael", "Nyx"], prop_names=["Cracked Data Crystal"])
    sim.add_shot(s2, 4, "extreme-close-up", "Crystal pulses with light", 3.0, "high", has_vfx=True, prop_names=["Cracked Data Crystal"])

    # Scene 3 — Pursuit
    s3 = sim.add_scene(3, "Voss Intercept", "Military cruiser appears", "Space / Bridge", "night", "extreme")
    sim.add_shot(s3, 1, "aerial", "Cruiser emerges from warp", 5.0, "extreme", has_vfx=True, has_action=True)
    sim.add_shot(s3, 2, "tracking", "Kael runs through corridor to escape pod", 7.0, "high", has_action=True, character_names=["Kael"])
    sim.add_shot(s3, 3, "medium", "Commander Voss on bridge, issues order", 6.0, "medium", has_dialogue=True, character_names=["Commander Voss"])
    sim.add_shot(s3, 4, "handheld", "Escape pod jettisons — chaotic", 5.0, "extreme", has_vfx=True, has_action=True, character_names=["Kael"])

    # Scene 4 — Revelation
    s4 = sim.add_scene(4, "Memory Fragment", "Crystal triggers vision", "Escape Pod", "night", "high")
    sim.add_shot(s4, 1, "close-up", "Kael inserts crystal into helmet", 4.0, "high", has_vfx=True, character_names=["Kael"], prop_names=["Neural Interface Helmet", "Cracked Data Crystal"])
    sim.add_shot(s4, 2, "pov", "Vision sequence — flash of past war", 9.0, "extreme", has_vfx=True, has_action=True)
    sim.add_shot(s4, 3, "close-up", "Kael removes helmet, changed", 4.0, "medium", character_names=["Kael"], prop_names=["Neural Interface Helmet"])

    # Scene 5 — Closing
    s5 = sim.add_scene(5, "Into the Void", "Pod drifts toward unknown signal", "Space", "night", "medium")
    sim.add_shot(s5, 1, "wide", "Pod against vast nebula, signal beacon", 7.0, "medium", has_vfx=True)
    sim.add_shot(s5, 2, "medium", "Kael at controls, determined", 5.0, "low", character_names=["Kael"])
    sim.add_shot(s5, 3, "wide", "Final pull-back into infinite space", 6.0, "medium", has_vfx=True)

    return sim.project


def main():
    print("=" * 64)
    print("  CLOUD DYNASTY · CINEMA TWIN")
    print("  Production Digital Twin — AI Film Simulator")
    print("  Beyond Boundaries. Beyond Time.")
    print("=" * 64)

    sim = ProductionSimulator()
    project = build_sample_project(sim)

    print(f"\n[1] Project created: «{project.title}»")
    print(f"    Scenes: {len(project.scenes)} | Characters: {len(project.characters)}")

    print("\n[2] Running full digital twin simulation...")
    project = sim.run_simulation()

    print(f"\n[3] Simulation complete.")
    print(f"    Total GPU Hours : {project.total_gpu_hours:.2f}")
    print(f"    Total Budget    : ${project.total_budget:,.2f}")
    print(f"    Estimated Days  : {project.total_estimated_days:.1f}")
    print(f"    Avg Difficulty  : {project.overall_difficulty}")
    print(f"    Continuity Risk : {project.overall_continuity_risk}")
    print(f"    Risk Level      : {project.metadata.get('agent_risk_level')}")

    print("\n[4] Agent Executive Summary:")
    print("-" * 60)
    print(project.metadata.get("agent_summary", ""))
    print("-" * 60)

    agent = sim.get_agent()
    report = sim.agent_report
    print("\n[5] Key Recommendations:")
    for rec in report.get("recommendations", []):
        print(f"  • {rec}")

    print("\n[6] Priority Generation Order (top 5):")
    for p in report.get("priority_generation_order", [])[:5]:
        print(f"  → {p}")

    # Export
    out_dir = ROOT / "demo" / "output"
    out_dir.mkdir(parents=True, exist_ok=True)
    xlsx_path = out_dir / "Echoes_of_the_Void_CinemaTwin.xlsx"
    export_project_to_excel(project, report, xlsx_path)
    print(f"\n[7] Spreadsheet exported → {xlsx_path}")

    # JSON dump
    json_path = out_dir / "project_state.json"
    with open(json_path, "w", encoding="utf-8") as f:
        json.dump(project.to_dict(), f, indent=2)
    print(f"[8] Project JSON      → {json_path}")

    # Quick Q&A demo
    print("\n[9] Agent Q&A demo:")
    for q in ["What is the budget?", "What is the continuity risk?", "Show priority order"]:
        print(f"  Q: {q}")
        print(f"  A: {agent.answer(q)}")

    print("\n" + "=" * 64)
    print("  Simulation verified. Cloud Dynasty Cinema Twin ready.")
    print("=" * 64)
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
