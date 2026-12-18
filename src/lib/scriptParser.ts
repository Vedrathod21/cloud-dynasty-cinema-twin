import {
  Complexity,
  Genre,
  ShotType,
  type ProductionProject,
  type ScriptAnalysisResult,
  type ScriptDraft,
  type ScriptDraftScene,
  type ScriptDraftShot,
  type ScriptIssue,
} from '../shared/schema.js';
import { roundPy } from './models.js';
import type { ProductionSimulator } from './simulator.js';

const SLUGLINE_RE = /^(INT\.?\/EXT\.?|EXT\.?\/INT\.?|I\/E\.?|INT\.?|EXT\.?)\s+(.+)$/i;
const TRANSITION_RE = /^(FADE IN:?|FADE OUT\.?|CUT TO:?|SMASH CUT:?|DISSOLVE TO:?|MATCH CUT:?|BACK TO:?|THE END\.?|CONTINUED:?|\(MORE\))$/i;
const ACT_RE = /^(ACT\s+[IVX0-9]+|SEQUENCE\s+[0-9]+|#+ )/i;
const VFX_KEYWORDS = /\b(hologram|portal|laser|plasma|explosion|warp|spaceship|nebula|zero-g|glitch|beam|energy|vfx|alien|monster|magic|storm|shatter|orbital|asteroid|hyperdrive)\b/i;
const ACTION_KEYWORDS = /\b(run|sprint|chase|fight|slam|crash|jump|fall|dodge|shoot|fire|explode|grab|rush|dive|punch|kick|strike|escape|collapse)\b/i;
const PROP_KEYWORDS = [
  'key',
  'amulet',
  'drive',
  'beacon',
  'device',
  'console',
  'holoprojector',
  'blade',
  'pistol',
  'badge',
  'letter',
  'map',
  'ring',
  'helmet',
  'tablet',
  'briefcase',
  'serum',
  'compass',
  'chronometer',
  'crystal',
];

function normalizeTimeOfDay(raw: string): 'day' | 'night' | 'golden hour' {
  const lower = raw.toLowerCase();
  if (lower.includes('night') || lower.includes('midnight') || lower.includes('evening')) {
    return 'night';
  }
  if (
    lower.includes('golden') ||
    lower.includes('sunset') ||
    lower.includes('sunrise') ||
    lower.includes('dusk') ||
    lower.includes('dawn')
  ) {
    return 'golden hour';
  }
  return 'day';
}

function cleanCharacterCue(line: string): string | null {
  const trimmed = line.trim();
  if (!trimmed || trimmed.length > 36 || trimmed.length < 2) return null;
  if (TRANSITION_RE.test(trimmed) || SLUGLINE_RE.test(trimmed) || ACT_RE.test(trimmed)) {
    return null;
  }
  const stripped = trimmed.replace(/\s*\((?:V\.O\.|O\.S\.|CONT'D|CONTD|OFF|PRE-LAP|FILTERED)\)\s*/gi, '').trim();
  if (!stripped || stripped.length < 2) return null;
  if (/[.!?:]$/.test(stripped)) return null;
  // Must be uppercase letters/digits/spaces/hyphens/apostrophes
  if (!/^[A-Z][A-Z0-9 .'\-]*$/.test(stripped)) return null;
  if (stripped.split(/\s+/).length > 4) return null;
  return stripped
    .split(/\s+/)
    .map((w) => w.charAt(0) + w.slice(1).toLowerCase())
    .join(' ');
}

function detectGenre(text: string): Genre {
  const lower = text.toLowerCase();
  if (/\b(space|starship|orbital|alien|laser|android|cyborg|galaxy|cryo)\b/.test(lower)) {
    return Genre.SCI_FI;
  }
  if (/\b(dragon|wizard|spell|kingdom|amulet|sorcerer|elf)\b/.test(lower)) {
    return Genre.FANTASY;
  }
  if (/\b(blood|scream|ghost|haunted|demon|corpse|shadow|monster)\b/.test(lower)) {
    return Genre.HORROR;
  }
  if (/\b(chase|bomb|gunfire|explosion|car crash|assault|helicopter)\b/.test(lower)) {
    return Genre.ACTION;
  }
  if (/\b(detective|suspect|conspiracy|interrogation|surveillance|alibi)\b/.test(lower)) {
    return Genre.THRILLER;
  }
  if (/\b(joke|laugh|awkward|wedding|sitcom|hilarious)\b/.test(lower)) {
    return Genre.COMEDY;
  }
  return Genre.DRAMA;
}

function inferTitle(lines: string[], filename?: string): string {
  for (const line of lines.slice(0, 8)) {
    const trimmed = line.trim();
    const titleMatch = trimmed.match(/^title\s*:\s*(.+)$/i);
    if (titleMatch?.[1]?.trim()) return titleMatch[1].trim().slice(0, 120);
  }
  if (filename) {
    const base = filename.replace(/\.[^.]+$/, '').replace(/[_-]+/g, ' ').trim();
    if (base.length >= 2) return base.slice(0, 120);
  }
  const firstNonEmpty = lines.find((l) => l.trim().length > 2 && !SLUGLINE_RE.test(l.trim()));
  if (firstNonEmpty && firstNonEmpty.trim().length <= 60) {
    return firstNonEmpty.trim().replace(/^#+\s*/, '');
  }
  return 'Imported Screenplay';
}

function generateShotsForScene(
  sceneLoc: string,
  actionSummary: string,
  dialogueChars: string[],
  propsFound: string[],
  hasVfx: boolean,
  hasAction: boolean,
  hasDialogue: boolean,
): ScriptDraftShot[] {
  const shots: ScriptDraftShot[] = [];
  let num = 1;

  // 1. Establishing shot
  shots.push({
    shot_number: num++,
    shot_type: hasAction ? ShotType.TRACKING : ShotType.WIDE,
    description: `Establishing view of ${sceneLoc}. ${actionSummary.slice(0, 120)}`.trim(),
    duration_sec: 5,
    complexity: hasVfx ? Complexity.HIGH : Complexity.MEDIUM,
    has_vfx: hasVfx,
    has_dialogue: false,
    has_action: hasAction,
    character_names: dialogueChars.slice(0, 2),
    prop_names: propsFound.slice(0, 1),
  });

  // 2. Dialogue / performance coverage
  if (hasDialogue && dialogueChars.length > 0) {
    shots.push({
      shot_number: num++,
      shot_type: dialogueChars.length >= 2 ? ShotType.OVER_SHOULDER : ShotType.CLOSE_UP,
      description: `${dialogueChars[0]} delivers key dialogue in ${sceneLoc}.`,
      duration_sec: 6,
      complexity: Complexity.MEDIUM,
      has_vfx: false,
      has_dialogue: true,
      has_action: false,
      character_names: dialogueChars.slice(0, 2),
      prop_names: [],
    });
    if (dialogueChars.length >= 2) {
      shots.push({
        shot_number: num++,
        shot_type: ShotType.CLOSE_UP,
        description: `Reverse close-up reaction on ${dialogueChars[1]}.`,
        duration_sec: 4,
        complexity: Complexity.MEDIUM,
        has_vfx: false,
        has_dialogue: true,
        has_action: false,
        character_names: [dialogueChars[1]],
        prop_names: [],
      });
    }
  }

  // 3. Action / VFX payoff shot
  if (hasAction || hasVfx) {
    shots.push({
      shot_number: num++,
      shot_type: hasAction ? ShotType.HANDHELD : ShotType.CRANE,
      description: hasVfx
        ? `Hero VFX beat in ${sceneLoc}: ${actionSummary.slice(0, 110)}`
        : `Dynamic action beat in ${sceneLoc}: ${actionSummary.slice(0, 110)}`,
      duration_sec: hasVfx ? 5.5 : 4.5,
      complexity: hasVfx && hasAction ? Complexity.EXTREME : Complexity.HIGH,
      has_vfx: hasVfx,
      has_dialogue: false,
      has_action: hasAction,
      character_names: dialogueChars.slice(0, 2),
      prop_names: propsFound.slice(0, 2),
    });
  }

  // 4. Critical prop insert
  if (propsFound.length > 0) {
    shots.push({
      shot_number: num++,
      shot_type: ShotType.EXTREME_CLOSE_UP,
      description: `Detail insert highlighting ${propsFound[0]}.`,
      duration_sec: 2.5,
      complexity: Complexity.LOW,
      has_vfx: false,
      has_dialogue: false,
      has_action: false,
      character_names: [],
      prop_names: [propsFound[0]],
    });
  }

  return shots;
}

export function analyzeScreenplayLocal(
  text: string,
  options?: {
    filename?: string;
    target_runtime_min?: number;
    resolution?: '720p' | '1080p' | '4k';
    ai_model_tier?: 'standard' | 'pro' | 'ultra';
  },
): ScriptAnalysisResult {
  const normalized = text.replace(/\r\n/g, '\n').replace(/\r/g, '\n');
  const lines = normalized.split('\n');
  const words = normalized.trim().split(/\s+/).filter(Boolean).length;
  const estimatedPages = roundPy(Math.max(0.2, lines.filter((l) => l.trim()).length / 50), 1);

  const issues: ScriptIssue[] = [];
  const suggestions: string[] = [];
  const charAppearances = new Map<string, { lines: number; scenes: Set<number> }>();
  const propCounts = new Map<string, number>();

  interface RawScene {
    number: number;
    heading: string;
    location: string;
    time_of_day: 'day' | 'night' | 'golden hour';
    actionLines: string[];
    dialogueLines: string[];
    chars: Set<string>;
    props: Set<string>;
  }

  const rawScenes: RawScene[] = [];
  let current: RawScene | null = null;
  let lastSpeaker: string | null = null;
  let totalDialogueBlocks = 0;
  let totalActionBlocks = 0;
  let sluglineCount = 0;

  const ensureScene = (fallbackTitle: string): RawScene => {
    if (!current) {
      current = {
        number: rawScenes.length + 1,
        heading: fallbackTitle,
        location: 'Unspecified Location',
        time_of_day: 'day',
        actionLines: [],
        dialogueLines: [],
        chars: new Set(),
        props: new Set(),
      };
      rawScenes.push(current);
    }
    return current;
  };

  for (const rawLine of lines) {
    const trimmed = rawLine.trim();
    if (!trimmed) {
      lastSpeaker = null;
      continue;
    }
    if (TRANSITION_RE.test(trimmed) || ACT_RE.test(trimmed) || /^title\s*:/i.test(trimmed)) {
      lastSpeaker = null;
      continue;
    }

    const slugMatch = trimmed.match(SLUGLINE_RE);
    if (slugMatch) {
      sluglineCount += 1;
      const body = slugMatch[2].trim();
      const dashParts = body.split(/\s*-\s*/);
      const location = (dashParts[0] || body).trim().slice(0, 120);
      const todRaw = dashParts.slice(1).join(' ');
      const tod = normalizeTimeOfDay(todRaw);
      current = {
        number: rawScenes.length + 1,
        heading: trimmed,
        location: location
          .toLowerCase()
          .replace(/\b\w/g, (ch) => ch.toUpperCase()),
        time_of_day: tod,
        actionLines: [],
        dialogueLines: [],
        chars: new Set(),
        props: new Set(),
      };
      rawScenes.push(current);
      lastSpeaker = null;
      continue;
    }

    const cue = cleanCharacterCue(trimmed);
    if (cue) {
      const sc = ensureScene('Opening Sequence');
      lastSpeaker = cue;
      sc.chars.add(cue);
      const entry = charAppearances.get(cue) ?? { lines: 0, scenes: new Set<number>() };
      entry.scenes.add(sc.number);
      charAppearances.set(cue, entry);
      totalDialogueBlocks += 1;
      continue;
    }

    // Parenthetical line (e.g., "(whispering)")
    if (trimmed.startsWith('(') && trimmed.endsWith(')')) {
      continue;
    }

    const sc = ensureScene('Opening Sequence');
    if (lastSpeaker) {
      sc.dialogueLines.push(`${lastSpeaker}: ${trimmed}`);
      const entry = charAppearances.get(lastSpeaker);
      if (entry) entry.lines += 1;
    } else {
      sc.actionLines.push(trimmed);
      totalActionBlocks += 1;
    }

    // Track recurring props
    const lowerLine = trimmed.toLowerCase();
    for (const kw of PROP_KEYWORDS) {
      const re = new RegExp(`\\b${kw}s?\\b`, 'i');
      if (re.test(lowerLine)) {
        const label = kw.charAt(0).toUpperCase() + kw.slice(1);
        sc.props.add(label);
        propCounts.set(label, (propCounts.get(label) ?? 0) + 1);
      }
    }
  }

  if (sluglineCount === 0) {
    issues.push({
      severity: 'warning',
      category: 'structure',
      message: 'No standard screenplay sluglines (INT./EXT.) detected — grouped content into a single scene.',
    });
    suggestions.push('Add INT./EXT. LOCATION - DAY/NIGHT headings for accurate scene splitting and lighting continuity.');
  }

  const prevTodByLoc = new Map<string, { sceneNumber: number; tod: string }>();
  const draftScenes: ScriptDraftScene[] = rawScenes.map((rs) => {
    const combinedText = [...rs.actionLines, ...rs.dialogueLines].join(' ');
    const hasVfx = VFX_KEYWORDS.test(combinedText);
    const hasAction = ACTION_KEYWORDS.test(combinedText);
    const hasDialogue = rs.dialogueLines.length > 0;
    const dialogueWords = rs.dialogueLines.join(' ').split(/\s+/).filter(Boolean).length;
    const estSec = roundPy(Math.max(12, rs.actionLines.length * 4 + dialogueWords / 2.6), 1);

    const complexity =
      hasVfx && hasAction
        ? Complexity.EXTREME
        : hasVfx || hasAction
          ? Complexity.HIGH
          : hasDialogue
            ? Complexity.MEDIUM
            : Complexity.LOW;

    const sceneChars = Array.from(rs.chars);
    const sceneProps = Array.from(rs.props);
    const actionSummary = rs.actionLines[0] || rs.heading;

    const shots = generateShotsForScene(
      rs.location,
      actionSummary,
      sceneChars,
      sceneProps,
      hasVfx,
      hasAction,
      hasDialogue,
    );

    const locKey = rs.location.toLowerCase();
    const prev = prevTodByLoc.get(locKey);
    if (prev && prev.tod !== rs.time_of_day) {
      issues.push({
        severity: 'warning',
        category: 'continuity',
        message: `Time-of-day shift at "${rs.location}" between Scene ${prev.sceneNumber} (${prev.tod}) and Scene ${rs.number} (${rs.time_of_day}).`,
        sceneNumber: rs.number,
      });
    }
    prevTodByLoc.set(locKey, { sceneNumber: rs.number, tod: rs.time_of_day });

    if (rs.actionLines.length === 0 && rs.dialogueLines.length === 0) {
      issues.push({
        severity: 'warning',
        category: 'structure',
        message: `Scene ${rs.number} ("${rs.location}") has no action or dialogue content.`,
        sceneNumber: rs.number,
      });
    }
    if (estSec > 120) {
      issues.push({
        severity: 'info',
        category: 'pacing',
        message: `Scene ${rs.number} ("${rs.location}") is long (~${estSec}s) — consider splitting into sub-scenes for easier AI generation.`,
        sceneNumber: rs.number,
      });
    }

    return {
      number: rs.number,
      title: rs.location,
      description: rs.actionLines.join(' ').slice(0, 500) || rs.heading,
      location: rs.location,
      time_of_day: rs.time_of_day,
      complexity,
      estimated_duration_sec: estSec,
      dialogue_lines: rs.dialogueLines.length,
      action_lines: rs.actionLines.length,
      shots,
    };
  });

  const characters = Array.from(charAppearances.entries()).map(([name, meta]) => {
    if (meta.scenes.size === 1 && meta.lines <= 1) {
      issues.push({
        severity: 'info',
        category: 'character',
        message: `Character "${name}" has only ${meta.lines} dialogue line in 1 scene — verify if a full Character DNA profile is needed.`,
      });
    }
    return {
      name,
      description: `Appears in ${meta.scenes.size} scene(s), ${meta.lines} dialogue line(s).`,
    };
  });

  const props = Array.from(propCounts.entries()).map(([name, count]) => ({
    name,
    description: `Referenced ${count} time(s) in script.`,
    critical: count >= 2,
  }));

  if (characters.length === 0) {
    issues.push({
      severity: 'info',
      category: 'character',
      message: 'No uppercase character cues detected — assign characters manually in review before importing.',
    });
  }
  if (draftScenes.some((s) => s.shots.some((sh) => sh.has_vfx))) {
    suggestions.push('VFX-heavy scenes were detected — lock environment reference frames before wave-1 generation.');
  }
  if (props.some((p) => p.critical)) {
    suggestions.push('Critical recurring props were flagged — verify their visual descriptions in the Props Bible after import.');
  }
  if (suggestions.length === 0) {
    suggestions.push('Review the extracted scenes and shot durations below, adjust complexity flags, then approve to import.');
  }

  const totalEstSec = draftScenes.reduce((acc, s) => acc + s.estimated_duration_sec, 0);
  const targetRuntime = options?.target_runtime_min ?? roundPy(Math.max(1, totalEstSec / 60), 1);

  const draft: ScriptDraft = {
    title: inferTitle(lines, options?.filename),
    genre: detectGenre(normalized),
    style_notes: 'Imported from screenplay breakdown. Lock Character DNA and location lighting profiles before wave-1.',
    resolution: options?.resolution ?? '1080p',
    ai_model_tier: options?.ai_model_tier ?? 'pro',
    target_runtime_min: targetRuntime,
    characters,
    props,
    scenes: draftScenes,
  };

  return {
    source: 'local',
    filename: options?.filename,
    stats: {
      lines: lines.length,
      words,
      estimated_pages: estimatedPages,
      scenes_detected: draftScenes.length,
      characters_detected: characters.length,
      dialogue_blocks: totalDialogueBlocks,
      action_blocks: totalActionBlocks,
      estimated_runtime_min: roundPy(totalEstSec / 60, 2),
    },
    draft,
    issues,
    suggestions,
  };
}

export function commitScriptDraft(
  sim: ProductionSimulator,
  draft: ScriptDraft,
  mode: 'new_project' | 'append_scenes',
): ProductionProject {
  if (mode === 'new_project' || !sim.project) {
    sim.createProject({
      title: draft.title,
      genre: draft.genre,
      target_runtime_min: draft.target_runtime_min,
      style_notes: draft.style_notes,
      resolution: draft.resolution,
      ai_model_tier: draft.ai_model_tier,
      num_scenes_target: draft.scenes.length,
    });
  }

  const project = sim.project!;
  const existingCharNames = new Set(project.characters.map((c) => c.name.toLowerCase()));
  for (const ch of draft.characters) {
    if (!existingCharNames.has(ch.name.toLowerCase())) {
      sim.addCharacter(ch.name, ch.description);
      existingCharNames.add(ch.name.toLowerCase());
    }
  }

  const existingPropNames = new Set(project.props.map((p) => p.name.toLowerCase()));
  for (const p of draft.props) {
    if (!existingPropNames.has(p.name.toLowerCase())) {
      sim.addProp(p.name, p.description, p.critical);
      existingPropNames.add(p.name.toLowerCase());
    }
  }

  let nextSceneNum = project.scenes.reduce((max, s) => Math.max(max, s.number), 0) + 1;
  for (const scDraft of draft.scenes) {
    const sc = sim.addScene({
      number: mode === 'new_project' ? scDraft.number : nextSceneNum++,
      title: scDraft.title,
      description: scDraft.description,
      location: scDraft.location,
      time_of_day: scDraft.time_of_day,
      complexity: scDraft.complexity,
    });
    for (const shDraft of scDraft.shots) {
      sim.addShot(sc, {
        shot_number: shDraft.shot_number,
        shot_type: shDraft.shot_type,
        description: shDraft.description,
        duration_sec: shDraft.duration_sec,
        complexity: shDraft.complexity,
        has_vfx: shDraft.has_vfx,
        has_dialogue: shDraft.has_dialogue,
        has_action: shDraft.has_action,
        character_names: shDraft.character_names,
        prop_names: shDraft.prop_names,
        location: scDraft.location,
      });
    }
  }

  return sim.runSimulation();
}
