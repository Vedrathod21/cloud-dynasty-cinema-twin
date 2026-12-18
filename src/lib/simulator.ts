import { CinemaTwinAgent } from './agent.js';
import {
  computeContinuityRisk,
  estimateBudget,
  estimateSceneRuntime,
  estimateShotCompute,
  estimateShotDifficulty,
  estimateTimeline,
} from './compute.js';
import {
  type AgentReport,
  type Character,
  type CharacterDna,
  Complexity,
  createDefaultProject,
  Genre,
  type LocationProfile,
  newId,
  type ProductionProject,
  type Prop,
  roundPy,
  type Scene,
  type Shot,
  ShotType,
} from './models.js';
import { enrichShotPlanningAndSceneFlags } from './continuityEngine.js';

function parseGenre(value: string): Genre {
  const normalized = value.toLowerCase();
  const values = Object.values(Genre) as string[];
  return values.includes(normalized) ? (normalized as Genre) : Genre.SCI_FI;
}

function parseComplexity(value: string): Complexity {
  const normalized = value.toLowerCase();
  const values = Object.values(Complexity) as string[];
  return values.includes(normalized) ? (normalized as Complexity) : Complexity.MEDIUM;
}

function parseShotType(value: string): ShotType {
  const normalized = value.toLowerCase().replace(/ /g, '-').replace(/_/g, '-');
  const values = Object.values(ShotType) as string[];
  return values.includes(normalized) ? (normalized as ShotType) : ShotType.MEDIUM;
}

export class ProductionSimulator {
  project: ProductionProject | null = null;
  agentReport: AgentReport | null = null;

  createProject(options: {
    title: string;
    genre?: string;
    target_runtime_min?: number;
    style_notes?: string;
    resolution?: string;
    ai_model_tier?: string;
    num_scenes_target?: number;
  }): ProductionProject {
    this.project = createDefaultProject({
      title: options.title,
      genre: parseGenre(options.genre ?? 'sci-fi'),
      target_runtime_min: options.target_runtime_min ?? 12.0,
      style_notes: options.style_notes ?? '',
      resolution: options.resolution ?? '1080p',
      ai_model_tier: options.ai_model_tier ?? 'pro',
      num_scenes_target: options.num_scenes_target ?? 8,
    });
    return this.project;
  }

  addCharacter(name: string, description = '', dna?: CharacterDna): Character {
    if (!this.project) throw new Error('No project created');
    const c: Character = {
      id: newId('char_'),
      name,
      description,
      continuity_notes: [],
      appearance_consistency_score: 1.0,
      ...(dna ? { dna } : {}),
    };
    this.project.characters.push(c);
    return c;
  }

  addLocation(options: {
    name: string;
    description?: string;
    set_design?: string;
    weather_atmosphere?: string;
    default_time_of_day?: string;
    lighting_profile?: string;
    palette?: string;
    reference_urls?: string[];
    consistency_notes?: string[];
  }): LocationProfile {
    if (!this.project) throw new Error('No project created');
    const loc: LocationProfile = {
      id: newId('loc_'),
      name: options.name,
      description: options.description ?? '',
      set_design: options.set_design ?? '',
      weather_atmosphere: options.weather_atmosphere ?? '',
      default_time_of_day: options.default_time_of_day ?? 'day',
      lighting_profile: options.lighting_profile ?? '',
      palette: options.palette ?? '',
      reference_urls: options.reference_urls ?? [],
      consistency_notes: options.consistency_notes ?? [],
    };
    this.project.locations.push(loc);
    return loc;
  }

  addProp(name: string, description = '', critical = false): Prop {
    if (!this.project) throw new Error('No project created');
    const p: Prop = {
      id: newId('prop_'),
      name,
      description,
      critical,
    };
    this.project.props.push(p);
    return p;
  }

  addScene(options: {
    number: number;
    title: string;
    description: string;
    location: string;
    time_of_day?: string;
    complexity?: string;
  }): Scene {
    if (!this.project) throw new Error('No project created');
    const sc: Scene = {
      id: newId('sc_'),
      number: options.number,
      title: options.title,
      description: options.description,
      location: options.location,
      time_of_day: options.time_of_day ?? 'day',
      estimated_runtime_sec: 0.0,
      shots: [],
      characters: [],
      props: [],
      complexity: parseComplexity(options.complexity ?? 'medium'),
      continuity_notes: [],
      risk_flags: [],
    };
    this.project.scenes.push(sc);
    return sc;
  }

  addShot(
    scene: Scene,
    options: {
      shot_number: number;
      shot_type: string;
      description: string;
      duration_sec: number;
      complexity?: string;
      has_vfx?: boolean;
      has_dialogue?: boolean;
      has_action?: boolean;
      character_names?: string[];
      prop_names?: string[];
      location?: string;
      lighting_notes?: string;
    },
  ): Shot {
    if (!this.project) throw new Error('No project created');
    const charIds: string[] = [];
    if (options.character_names) {
      const nameMap = new Map(this.project.characters.map((c) => [c.name.toLowerCase(), c.id]));
      for (const n of options.character_names) {
        const cid = nameMap.get(n.toLowerCase());
        if (cid) {
          charIds.push(cid);
          if (!scene.characters.includes(cid)) {
            scene.characters.push(cid);
          }
        }
      }
    }

    const propIds: string[] = [];
    if (options.prop_names) {
      const propMap = new Map(this.project.props.map((p) => [p.name.toLowerCase(), p.id]));
      for (const n of options.prop_names) {
        const pid = propMap.get(n.toLowerCase());
        if (pid) {
          propIds.push(pid);
          if (!scene.props.includes(pid)) {
            scene.props.push(pid);
          }
        }
      }
    }

    const shot: Shot = {
      id: newId('sh_'),
      scene_id: scene.id,
      shot_number: options.shot_number,
      shot_type: parseShotType(options.shot_type),
      description: options.description,
      duration_sec: options.duration_sec,
      complexity: parseComplexity(options.complexity ?? 'medium'),
      has_vfx: options.has_vfx ?? false,
      has_dialogue: options.has_dialogue ?? false,
      has_action: options.has_action ?? false,
      characters: charIds,
      props: propIds,
      location: options.location || scene.location,
      lighting_notes: options.lighting_notes ?? '',
      camera_notes: '',
      difficulty_score: 0.0,
      estimated_gen_time_min: 0.0,
      estimated_gpu_hours: 0.0,
      continuity_risk: 0.0,
      notes: [],
      depends_on_shot_ids: [],
    };
    scene.shots.push(shot);
    return shot;
  }

  runSimulation(): ProductionProject {
    if (!this.project) throw new Error('No project created');
    const project = this.project;

    // Sync scene-level character & prop lists from shots so edits stay consistent
    for (const scene of project.scenes) {
      const charSet = new Set<string>();
      const propSet = new Set<string>();
      for (const shot of scene.shots) {
        for (const cid of shot.characters) charSet.add(cid);
        for (const pid of shot.props) propSet.add(pid);
      }
      scene.characters = Array.from(charSet);
      scene.props = Array.from(propSet);
    }

    // 1. Per-shot metrics
    let totalGpu = 0.0;
    const difficultyScores: number[] = [];
    const continuityRisks: number[] = [];

    for (const scene of project.scenes) {
      for (const shot of scene.shots) {
        shot.difficulty_score = estimateShotDifficulty(shot);
        const [genMin, gpuH] = estimateShotCompute(
          shot,
          project.resolution,
          project.ai_model_tier,
        );
        shot.estimated_gen_time_min = genMin;
        shot.estimated_gpu_hours = gpuH;
        shot.continuity_risk = computeContinuityRisk(shot, scene, project);
        totalGpu += gpuH;
        difficultyScores.push(shot.difficulty_score);
        continuityRisks.push(shot.continuity_risk);
      }
      scene.estimated_runtime_sec = estimateSceneRuntime(scene);
    }

    project.total_gpu_hours = roundPy(totalGpu, 3);
    project.overall_difficulty = roundPy(
      difficultyScores.length > 0
        ? difficultyScores.reduce((a, b) => a + b, 0) / difficultyScores.length
        : 0,
      1,
    );
    project.overall_continuity_risk = roundPy(
      continuityRisks.length > 0
        ? continuityRisks.reduce((a, b) => a + b, 0) / continuityRisks.length
        : 0,
      3,
    );

    // 1b. Shot planning metadata, camera recommendations, lip-sync, multi-pass & scene risk flags
    enrichShotPlanningAndSceneFlags(project);

    // 2. Timeline
    project.timeline = estimateTimeline(project);
    if (project.timeline.length > 0) {
      const last = project.timeline[project.timeline.length - 1];
      project.total_estimated_days = roundPy(last.start_day + last.duration_days, 1);
    } else {
      project.total_estimated_days = 14.0;
    }

    // 3. Budget
    project.budget_lines = estimateBudget(project);
    project.total_budget = roundPy(
      project.budget_lines.reduce((acc, b) => acc + b.total, 0),
      2,
    );

    // 4. Agent analysis
    const agent = new CinemaTwinAgent(project);
    this.agentReport = agent.runFullAnalysis();
    project.metadata.agent_risk_level = this.agentReport.overall_risk_level;
    project.metadata.agent_summary = this.agentReport.executive_summary;

    return project;
  }

  getAgent(): CinemaTwinAgent {
    if (!this.project) throw new Error('No project created');
    return new CinemaTwinAgent(this.project);
  }

  summaryTable(): Array<{ Metric: string; Value: string | number }> {
    if (!this.project) throw new Error('No project created');
    const p = this.project;
    return [
      { Metric: 'Title', Value: p.title },
      { Metric: 'Genre', Value: p.genre },
      { Metric: 'Target Runtime (min)', Value: p.target_runtime_min },
      { Metric: 'Resolution', Value: p.resolution },
      { Metric: 'AI Model Tier', Value: p.ai_model_tier },
      { Metric: 'Scenes', Value: p.scenes.length },
      { Metric: 'Total Shots', Value: p.scenes.reduce((a, s) => a + s.shots.length, 0) },
      { Metric: 'Total GPU Hours', Value: p.total_gpu_hours },
      { Metric: 'Total Budget (USD)', Value: p.total_budget },
      { Metric: 'Estimated Days', Value: p.total_estimated_days },
      { Metric: 'Avg Difficulty', Value: p.overall_difficulty },
      { Metric: 'Continuity Risk', Value: p.overall_continuity_risk },
      { Metric: 'Risk Level', Value: String(p.metadata.agent_risk_level ?? 'N/A') },
      { Metric: 'Brand', Value: p.brand },
    ];
  }
}
