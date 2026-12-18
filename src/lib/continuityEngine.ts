import {
  Complexity,
  ShotType,
  type Character,
  type CharacterMatrixEntry,
  type ContinuityReport,
  type ContinuityWarning,
  type ProductionProject,
  type PropMatrixEntry,
  type Scene,
  type Shot,
} from '../shared/schema.js';
import { roundPy } from './models.js';

export function recommendCameraDefaults(shotType: ShotType): {
  angle: string;
  movement: string;
  lens: string;
} {
  switch (shotType) {
    case ShotType.WIDE:
      return { angle: 'Eye-level wide', movement: 'Slow push or locked', lens: '24mm anamorphic' };
    case ShotType.MEDIUM:
      return { angle: 'Eye-level', movement: 'Subtle dolly / static', lens: '50mm' };
    case ShotType.CLOSE_UP:
      return { angle: 'Eye-level tight', movement: 'Static / micro drift', lens: '85mm' };
    case ShotType.EXTREME_CLOSE_UP:
      return { angle: 'Macro insert', movement: 'Locked', lens: '100mm macro' };
    case ShotType.OVER_SHOULDER:
      return { angle: 'Shoulder height', movement: 'Static / subtle track', lens: '50mm' };
    case ShotType.POV:
      return { angle: 'Subjective', movement: 'Natural head drift', lens: '35mm' };
    case ShotType.AERIAL:
      return { angle: 'High overhead', movement: 'Sweeping glide', lens: '24mm' };
    case ShotType.TRACKING:
      return { angle: 'Low / eye-level', movement: 'Steadicam follow', lens: '35mm' };
    case ShotType.HANDHELD:
      return { angle: 'Dynamic off-axis', movement: 'Kinetic handheld', lens: '35mm' };
    case ShotType.CRANE:
      return { angle: 'High-to-low arc', movement: 'Vertical crane sweep', lens: '28mm' };
    case ShotType.DOLLY:
      return { angle: 'Eye-level', movement: 'Precision dolly rail', lens: '40mm' };
    case ShotType.STATIC:
    default:
      return { angle: 'Eye-level', movement: 'Locked tripod', lens: '50mm' };
  }
}

export function estimateLipSyncScore(shot: Shot): number {
  if (!shot.has_dialogue) return 0;
  let score = 35;
  if (shot.shot_type === ShotType.CLOSE_UP) score += 40;
  else if (shot.shot_type === ShotType.EXTREME_CLOSE_UP) score += 55;
  else if (shot.shot_type === ShotType.MEDIUM || shot.shot_type === ShotType.OVER_SHOULDER) {
    score += 20;
  }
  if (shot.duration_sec > 6) score += 10;
  if (shot.has_vfx) score += 10;
  return Math.min(100, score);
}

export function recommendMultiPassPlan(shot: Shot): string {
  if (shot.complexity === Complexity.EXTREME || (shot.has_vfx && shot.has_action)) {
    return '3-pass: blocking preview → hero gen → VFX/consistency upscale';
  }
  if (shot.complexity === Complexity.HIGH || shot.has_vfx || shot.has_dialogue) {
    return '2-pass: preview seed lock → final high-res pass';
  }
  return '1-pass: direct generation with style seed';
}

export function computeShotPriority(shot: Shot, scene: Scene): number {
  let score = shot.continuity_risk * 40 + shot.difficulty_score * 0.4;
  if (shot.has_dialogue) score += 8;
  if (scene.number <= 2) score += 10;
  return Math.min(100, roundPy(score, 1));
}

export function computeDnaCompleteness(ch: Character): number {
  const dna = ch.dna;
  if (!dna) return ch.description.trim() ? 10 : 0;
  const fields = [
    dna.wardrobe,
    dna.body_proportions,
    dna.hairstyle,
    dna.facial_features,
    dna.age_appearance,
    dna.voice_profile,
    dna.personality,
  ];
  const filled = fields.filter((v) => v && v.trim().length > 0).length;
  const refBonus = dna.reference_urls.length > 0 ? 1 : 0;
  return Math.round(((filled + refBonus) / (fields.length + 1)) * 100);
}

export function computeCharacterConfidence(ch: Character, completenessPct: number): number {
  const dna = ch.dna;
  const refs = dna?.reference_urls.length ?? 0;
  const reviewBonus =
    dna?.review_status === 'approved' ? 0.25 : dna?.review_status === 'needs_review' ? 0.05 : 0;
  // Measurable heuristic capped at 0.95 — never claims 100% perfect identity consistency
  const score = 0.25 + (completenessPct / 100) * 0.35 + Math.min(0.15, refs * 0.05) + reviewBonus;
  return roundPy(Math.min(0.95, Math.max(0.1, score)), 2);
}

export function enrichShotPlanningAndSceneFlags(project: ProductionProject): void {
  const locationMap = new Map(project.locations.map((l) => [l.name.trim().toLowerCase(), l]));
  const shotIds = new Set(project.scenes.flatMap((s) => s.shots.map((sh) => sh.id)));

  for (const scene of project.scenes) {
    const flags: string[] = [];
    const notes: string[] = [];

    const matchedLoc = locationMap.get(scene.location.trim().toLowerCase());
    if (matchedLoc) {
      if (
        matchedLoc.default_time_of_day &&
        matchedLoc.default_time_of_day.toLowerCase() !== scene.time_of_day.toLowerCase()
      ) {
        flags.push(
          `Time shift vs "${matchedLoc.name}" default (${matchedLoc.default_time_of_day} → ${scene.time_of_day})`,
        );
      }
      if (matchedLoc.lighting_profile) {
        notes.push(`Location lighting: ${matchedLoc.lighting_profile}`);
      }
    }

    for (const shot of scene.shots) {
      const defaults = recommendCameraDefaults(shot.shot_type);
      if (!shot.camera_angle) shot.camera_angle = defaults.angle;
      if (!shot.camera_movement) shot.camera_movement = defaults.movement;
      if (!shot.lens_mm) shot.lens_mm = defaults.lens;
      shot.lip_sync_score = estimateLipSyncScore(shot);
      shot.multi_pass_plan = recommendMultiPassPlan(shot);
      shot.priority_score = computeShotPriority(shot, scene);
      shot.depends_on_shot_ids = (shot.depends_on_shot_ids ?? []).filter(
        (depId) => depId !== shot.id && shotIds.has(depId),
      );

      if (shot.difficulty_score >= 75) {
        flags.push(`Extreme difficulty S${scene.number}/Sh${shot.shot_number}`);
      }
      if (shot.continuity_risk >= 0.45) {
        flags.push(`High continuity risk S${scene.number}/Sh${shot.shot_number}`);
      }
      if ((shot.lip_sync_score ?? 0) >= 75) {
        notes.push(`High lip-sync load S${scene.number}/Sh${shot.shot_number}`);
      }
    }

    scene.risk_flags = flags;
    scene.continuity_notes = notes;
  }
}

export function analyzeContinuity(project: ProductionProject): ContinuityReport {
  const warnings: ContinuityWarning[] = [];
  const locationMap = new Map(project.locations.map((l) => [l.name.trim().toLowerCase(), l]));
  const unlinkedLocations = new Set<string>();

  // Character DNA matrix
  const characterMatrix: CharacterMatrixEntry[] = project.characters.map((ch) => {
    const sceneNums = new Set<number>();
    let shotCount = 0;
    for (const sc of project.scenes) {
      for (const sh of sc.shots) {
        if (sh.characters.includes(ch.id)) {
          sceneNums.add(sc.number);
          shotCount += 1;
        }
      }
    }
    const completeness = computeDnaCompleteness(ch);
    const confidence = computeCharacterConfidence(ch, completeness);
    const status = ch.dna?.review_status ?? 'unreviewed';

    if (shotCount >= 2 && status !== 'approved') {
      warnings.push({
        severity: shotCount >= 4 ? 'warning' : 'info',
        category: 'character',
        message: `Character "${ch.name}" appears in ${shotCount} shots across ${sceneNums.size} scene(s) with DNA status "${status}" (est. confidence ${(confidence * 100).toFixed(0)}%).`,
      });
    }
    if (completeness < 40 && shotCount > 0) {
      warnings.push({
        severity: 'warning',
        category: 'character',
        message: `Character "${ch.name}" DNA is only ${completeness}% complete — add wardrobe, hairstyle, and facial references to reduce drift.`,
      });
    }

    return {
      id: ch.id,
      name: ch.name,
      dna_completeness: completeness,
      confidence_score: confidence,
      review_status: status,
      reference_count: ch.dna?.reference_urls.length ?? 0,
      scene_numbers: Array.from(sceneNums).sort((a, b) => a - b),
      shot_count: shotCount,
    };
  });

  // Prop tracking matrix
  const propMatrix: PropMatrixEntry[] = project.props.map((p) => {
    const sceneNums = new Set<number>();
    let shotCount = 0;
    for (const sc of project.scenes) {
      for (const sh of sc.shots) {
        if (sh.props.includes(p.id)) {
          sceneNums.add(sc.number);
          shotCount += 1;
        }
      }
    }
    if (p.critical && shotCount === 0) {
      warnings.push({
        severity: 'info',
        category: 'prop',
        message: `Critical prop "${p.name}" is defined in the bible but not linked to any shot yet.`,
      });
    }
    if (p.critical && sceneNums.size >= 2) {
      warnings.push({
        severity: 'warning',
        category: 'prop',
        message: `Critical prop "${p.name}" spans ${sceneNums.size} scenes (${Array.from(sceneNums)
          .sort((a, b) => a - b)
          .map((n) => `S${n}`)
          .join(', ')}) — lock prop reference frames before wave-1.`,
      });
    }

    return {
      id: p.id,
      name: p.name,
      critical: p.critical,
      scene_numbers: Array.from(sceneNums).sort((a, b) => a - b),
      shot_count: shotCount,
    };
  });

  // Location & environment consistency checks
  const prevTimeByLoc = new Map<string, { sceneNumber: number; tod: string }>();
  for (const sc of project.scenes) {
    const key = sc.location.trim().toLowerCase();
    if (!key) continue;
    const loc = locationMap.get(key);
    if (!loc) {
      unlinkedLocations.add(sc.location);
    } else if (
      loc.default_time_of_day &&
      loc.default_time_of_day.toLowerCase() !== sc.time_of_day.toLowerCase()
    ) {
      warnings.push({
        severity: 'warning',
        category: 'location',
        message: `Scene ${sc.number} ("${sc.title}") uses "${sc.time_of_day}" at "${loc.name}", differing from default "${loc.default_time_of_day}".`,
        sceneNumber: sc.number,
      });
    }

    const prev = prevTimeByLoc.get(key);
    if (prev && prev.tod !== sc.time_of_day.toLowerCase()) {
      warnings.push({
        severity: 'warning',
        category: 'location',
        message: `Lighting/time shift at "${sc.location}": Scene ${prev.sceneNumber} (${prev.tod}) → Scene ${sc.number} (${sc.time_of_day}).`,
        sceneNumber: sc.number,
      });
    }
    prevTimeByLoc.set(key, { sceneNumber: sc.number, tod: sc.time_of_day.toLowerCase() });
  }

  for (const sc of project.scenes) {
    for (const sh of sc.shots) {
      if ((sh.lip_sync_score ?? 0) >= 75) {
        warnings.push({
          severity: 'warning',
          category: 'shot',
          message: `High lip-sync complexity (${sh.lip_sync_score}/100) on S${sc.number}/Sh${sh.shot_number} (${sh.shot_type} dialogue).`,
          sceneNumber: sc.number,
          shotNumber: sh.shot_number,
        });
      }
      if (sh.difficulty_score >= 90) {
        warnings.push({
          severity: 'critical',
          category: 'shot',
          message: `Extreme difficulty (${sh.difficulty_score}/100) on S${sc.number}/Sh${sh.shot_number} — recommend ${sh.multi_pass_plan ?? 'multi-pass generation'}.`,
          sceneNumber: sc.number,
          shotNumber: sh.shot_number,
        });
      }
    }
  }

  return {
    character_matrix: characterMatrix,
    prop_matrix: propMatrix,
    warnings,
    unlinked_locations: Array.from(unlinkedLocations),
  };
}
