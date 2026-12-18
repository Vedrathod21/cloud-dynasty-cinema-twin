# CLOUD DYNASTY · CINEMA TWIN

**Production Digital Twin — AI Film Simulator**

> Beyond Boundaries. Beyond Time.  
> Built on Vision. United by Purpose. Defined by Infinity.

---

## What It Is

**Cinema Twin** is a production digital twin for generative cinema.  
Before you spend GPU hours and creative budget generating a film, you simulate:

- **Budget** (AI compute + essential human oversight)
- **Time** (calendar phases from pre-prod to delivery)
- **Compute** (GPU-hours by model tier & resolution)
- **Continuity risk** (characters, props, lighting, cross-scene)
- **Shot difficulty** (type, complexity, VFX, action, dialogue)

MVP form: **spreadsheet-like simulator + structured reasoning agent**.

White space addressed: generative video tools exist; production-level digital twins for *planning* AI film shoots largely do not.

---

## Brand

| Token | Value |
|-------|-------|
| Brand | Cloud Dynasty |
| Product | Cinema Twin |
| Palette | Infinite Black · Midnight Navy · Dynasty Gold · Cloud Silver · Cosmic Blue |
| Philosophy | Eternal Luxury × Celestial Futurism × Architectural Minimalism × Digital Sovereignty |

---

## Quick Start

```bash
# From project root
pip install -r requirements.txt

# Run demo (builds sample project, simulates, exports Excel + JSON)
python demo/demo_script.py

# Run tests
pytest tests/ -v
```

Demo output appears in `demo/output/`:

- `Echoes_of_the_Void_CinemaTwin.xlsx` — multi-sheet production report
- `project_state.json` — full structured state

---

## Architecture (MVP)

```
src/
  models.py       Data models (Project, Scene, Shot, Budget, Timeline…)
  compute.py      Difficulty, GPU, continuity, budget & timeline estimators
  simulator.py    Orchestrator — create → populate → run_simulation()
  agent.py        Reasoning agent (heuristics + structured analysis)
  spreadsheet.py  Cloud Dynasty–styled Excel export
demo/
  demo_script.py  End-to-end sample: “Echoes of the Void”
tests/
  …               pytest coverage of models, compute, simulator, agent
```

### Simulation Pipeline

1. Create project (title, genre, runtime, resolution, model tier)
2. Add characters, props, scenes, shots
3. `run_simulation()`:
   - Per-shot difficulty & GPU estimate
   - Continuity risk scoring
   - Timeline synthesis
   - Budget roll-up
   - Agent analysis → executive summary, recommendations, priority generation order
4. Export spreadsheet / query agent

### Agent Interface

```python
agent = sim.get_agent()
report = agent.run_full_analysis()
print(agent.answer("What is the continuity risk?"))
```

The agent is intentionally rule/heuristic-based for a deterministic, testable MVP.  
The same interface is designed for later replacement by a true LLM (prompt + tool calling) without changing callers.

---

## Design Notes

- Costs and GPU coefficients are **illustrative** (digital twin assumptions, not vendor quotes).
- Continuity and difficulty scores are transparent heuristics — auditable and extensible.
- Excel styling follows Cloud Dynasty tokens (Midnight surfaces, Gold accents, Ivory text).

---

## Roadmap (Post-MVP)

- Real LLM agent backend (OpenAI / Anthropic / local)
- Script → automatic scene/shot breakdown
- Reference-image continuity scoring
- Monte-Carlo budget & schedule risk
- Integration with actual generative video APIs for post-sim generation

---

## License & Attribution

Cloud Dynasty · Cinema Twin  
© Cloud Dynasty. Built for Infinity Dynasty execution context.

**CLOUD DYNASTY — BEYOND BOUNDARIES. BEYOND TIME.**
