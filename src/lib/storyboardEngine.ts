import {
  ShotType,
  type Character,
  type LocationProfile,
  type ProductionProject,
  type Scene,
  type Shot,
  type StoryboardFrame,
  type StoryboardReport,
} from '../shared/schema.js';
import { recommendCameraDefaults } from './continuityEngine.js';

function recommendComposition(shotType: ShotType): string {
  switch (shotType) {
    case ShotType.WIDE:
    case ShotType.AERIAL:
      return 'Rule of thirds horizon, clear foreground/midground/background depth separation.';
    case ShotType.CLOSE_UP:
      return 'Eyes anchored on upper-third line, shallow depth of field isolating expression.';
    case ShotType.EXTREME_CLOSE_UP:
      return 'Macro centered subject with crisp rim highlight and uncluttered dark falloff.';
    case ShotType.OVER_SHOULDER:
      return 'Foreground shoulder soft-framed along edge, sharp focus on speaking subject.';
    case ShotType.TRACKING:
    case ShotType.DOLLY:
      return 'Strong leading lines guiding motion across frame with clean headroom.';
    case ShotType.HANDHELD:
      return 'Slightly off-axis kinetic framing reinforcing urgency without losing subject readability.';
    case ShotType.POV:
      return 'Subjective eye height with edge framing cues grounding viewer spatial awareness.';
    case ShotType.CRANE:
      return 'Vertical reveal transitioning from environmental scale to primary story anchor.';
    case ShotType.MEDIUM:
    case ShotType.STATIC:
    default:
      return 'Balanced waist-up composition with clear sightline and breathing room in direction of gaze.';
  }
}

function recommendLighting(scene: Scene, shot: Shot, loc?: LocationProfile): string {
  if (shot.lighting_notes?.trim()) return shot.lighting_notes.trim();
  if (loc?.lighting_profile?.trim()) return `${loc.lighting_profile} (${scene.time_of_day})`;
  const tod = scene.time_of_day.toLowerCase();
  if (tod.includes('night')) {
    return 'High-contrast low-key lighting, cool ambient fill with warm practical key accents.';
  }
  if (tod.includes('golden')) {
    return 'Warm low-angle directional backlight with soft negative fill and natural lens bloom.';
  }
  return 'Soft diffused natural daylight key with controlled contrast ratio and subtle rim separation.';
}

function buildVisualPrompt(
  project: ProductionProject,
  scene: Scene,
  shot: Shot,
  charMap: Map<string, Character>,
  propMap: Map<string, string>,
  loc: LocationProfile | undefined,
  angle: string,
  movement: string,
  lens: string,
  lighting: string,
): string {
  const parts: string[] = [];
  parts.push(`${shot.shot_type.replaceAll('-', ' ').toUpperCase()} shot (${angle}, ${lens}, ${movement}).`);
  parts.push(shot.description.trim());

  const chars = shot.characters
    .map((cid) => charMap.get(cid))
    .filter((c): c is Character => Boolean(c));
  if (chars.length > 0) {
    const charDetails = chars.map((c) => {
      const cues = [c.dna?.wardrobe, c.dna?.hairstyle, c.dna?.facial_features]
        .filter((x) => x && x.trim())
        .join(', ');
      return cues ? `${c.name} (${cues})` : c.name;
    });
    parts.push(`Subjects: ${charDetails.join('; ')}.`);
  }

  const props = shot.props.map((pid) => propMap.get(pid)).filter(Boolean);
  if (props.length > 0) {
    parts.push(`Key props: ${props.join(', ')}.`);
  }

  const settingParts = [shot.location || scene.location, scene.time_of_day];
  if (loc?.set_design) settingParts.push(loc.set_design);
  if (loc?.weather_atmosphere) settingParts.push(loc.weather_atmosphere);
  parts.push(`Setting: ${settingParts.join(' — ')}.`);

  parts.push(`Lighting: ${lighting}`);
  if (loc?.palette) parts.push(`Color palette: ${loc.palette}.`);
  if (project.style_notes?.trim()) {
    parts.push(`Visual language: ${project.style_notes.trim().slice(0, 180)}`);
  }

  return parts.join(' ');
}

export function buildStoryboardReport(project: ProductionProject): StoryboardReport {
  const charMap = new Map(project.characters.map((c) => [c.id, c]));
  const propMap = new Map(project.props.map((p) => [p.id, p.name]));
  const locMap = new Map(project.locations.map((l) => [l.name.trim().toLowerCase(), l]));

  const frames: StoryboardFrame[] = [];
  let approvedCount = 0;
  let refCount = 0;

  for (const scene of project.scenes) {
    const loc = locMap.get(scene.location.trim().toLowerCase());
    for (const shot of scene.shots) {
      const defaults = recommendCameraDefaults(shot.shot_type);
      const angle = shot.camera_angle || defaults.angle;
      const movement = shot.camera_movement || defaults.movement;
      const lens = shot.lens_mm || defaults.lens;
      const lighting = recommendLighting(scene, shot, loc);
      const composition =
        shot.storyboard?.composition_notes?.trim() || recommendComposition(shot.shot_type);
      const visualPrompt =
        shot.storyboard?.visual_prompt?.trim() ||
        buildVisualPrompt(project, scene, shot, charMap, propMap, loc, angle, movement, lens, lighting);
      const status = shot.storyboard?.frame_status ?? 'planned';
      const refUrl = shot.storyboard?.reference_url;

      if (status === 'approved') approvedCount += 1;
      if (refUrl) refCount += 1;

      frames.push({
        scene_id: scene.id,
        scene_number: scene.number,
        scene_title: scene.title,
        location: shot.location || scene.location,
        time_of_day: scene.time_of_day,
        shot_id: shot.id,
        shot_number: shot.shot_number,
        shot_ref: `S${String(scene.number).padStart(2, '0')}/Sh${String(shot.shot_number).padStart(2, '0')}`,
        shot_type: shot.shot_type,
        description: shot.description,
        duration_sec: shot.duration_sec,
        camera_angle: angle,
        camera_movement: movement,
        lens_mm: lens,
        lighting_recommendation: lighting,
        composition_notes: composition,
        visual_prompt: visualPrompt,
        reference_url: refUrl,
        character_names: shot.characters
          .map((cid) => charMap.get(cid)?.name)
          .filter((n): n is string => Boolean(n)),
        prop_names: shot.props
          .map((pid) => propMap.get(pid))
          .filter((n): n is string => Boolean(n)),
        difficulty_score: shot.difficulty_score,
        continuity_risk: shot.continuity_risk,
        frame_status: status,
        aspect_ratio: shot.storyboard?.aspect_ratio ?? '2.39:1',
        approved_by: shot.storyboard?.approved_by,
      });
    }
  }

  return {
    project_title: project.title,
    style_notes: project.style_notes,
    total_frames: frames.length,
    approved_frames: approvedCount,
    with_references: refCount,
    frames,
  };
}

export function formatStoryboardMarkdown(report: StoryboardReport): string {
  const lines: string[] = [];
  lines.push(`# Storyboard — ${report.project_title}`);
  if (report.style_notes) {
    lines.push('', `> Visual Language: ${report.style_notes}`);
  }
  lines.push(
    '',
    `Frames: ${report.total_frames} | Approved: ${report.approved_frames} | References Attached: ${report.with_references}`,
    '',
  );

  let currentScene = -1;
  for (const frame of report.frames) {
    if (frame.scene_number !== currentScene) {
      currentScene = frame.scene_number;
      lines.push(
        `---`,
        `## Scene ${String(frame.scene_number).padStart(2, '0')}: ${frame.scene_title} (${frame.location} · ${frame.time_of_day})`,
        '',
      );
    }
    lines.push(
      `### ${frame.shot_ref} — ${frame.shot_type} (${frame.duration_sec}s) [${frame.frame_status}]`,
      `- **Action:** ${frame.description}`,
      `- **Camera:** ${frame.camera_angle} · ${frame.camera_movement} · ${frame.lens_mm} (${frame.aspect_ratio})`,
      `- **Lighting:** ${frame.lighting_recommendation}`,
      `- **Composition:** ${frame.composition_notes}`,
    );
    if (frame.character_names.length > 0) {
      lines.push(`- **Cast:** ${frame.character_names.join(', ')}`);
    }
    if (frame.prop_names.length > 0) {
      lines.push(`- **Props:** ${frame.prop_names.join(', ')}`);
    }
    if (frame.reference_url) {
      lines.push(`- **Reference:** ${frame.reference_url}`);
    }
    lines.push(`- **Visual Prompt:** ${frame.visual_prompt}`, '');
  }

  return lines.join('\n');
}
