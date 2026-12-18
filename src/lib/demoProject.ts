import { ProductionSimulator } from './simulator.js';

export function buildSampleProject(sim: ProductionSimulator) {
  sim.createProject({
    title: 'Echoes of the Void',
    genre: 'sci-fi',
    target_runtime_min: 8.0,
    style_notes: 'Cinematic neo-noir, volumetric lighting, anamorphic lens, muted cyan-gold palette',
    resolution: '1080p',
    ai_model_tier: 'pro',
    num_scenes_target: 5,
  });

  // Characters with starter DNA profiles
  sim.addCharacter('Kael', 'Lone pilot, weathered, cybernetic left eye', {
    wardrobe: 'Distressed charcoal flight suit, matte shoulder harness, frayed collar',
    body_proportions: 'Athletic build, ~1.82m',
    hairstyle: 'Short tousled dark hair, light stubble',
    facial_features: 'Weathered jawline, subtle scar over brow, glowing cyan cybernetic left eye',
    age_appearance: 'Late 30s',
    voice_profile: 'Low, raspy, measured cadence',
    personality: 'Stoic, resourceful, haunted by past conflict',
    relationships: [],
    reference_urls: [],
    review_status: 'needs_review',
    deviation_notes: 'Verify cybernetic eye remains on LEFT side across mirror/OTS shots.',
  });
  sim.addCharacter('Nyx', 'AI entity manifested as holographic woman', {
    wardrobe: 'Translucent geometric light cloak with subtle scanline shimmer',
    body_proportions: 'Slender silhouette, ~1.72m projection scale',
    hairstyle: 'Sleek shoulder-length light-refracting bob',
    facial_features: 'Symmetrical, faint cyan-gold luminescence along cheekbones',
    age_appearance: 'Ageless (early 30s impression)',
    voice_profile: 'Calm, crystalline, light harmonic undertone',
    personality: 'Analytical, protective, enigmatic',
    relationships: [],
    reference_urls: [],
    review_status: 'unreviewed',
    deviation_notes: 'Lock hologram opacity & edge chromatic aberration consistently.',
  });
  sim.addCharacter('Commander Voss', 'Antagonist, rigid military bearing', {
    wardrobe: 'Pressed midnight-navy officer trench, brass rank insignia',
    body_proportions: 'Tall, upright military posture, ~1.88m',
    hairstyle: 'Severe silver-streaked slicked back',
    facial_features: 'Angular cheeks, cold composed stare',
    age_appearance: 'Early 50s',
    voice_profile: 'Commanding baritone, clipped diction',
    personality: 'Calculating, uncompromising, duty-bound',
    relationships: [],
    reference_urls: [],
    review_status: 'approved',
    deviation_notes: '',
  });

  // Locations
  sim.addLocation({
    name: 'Freighter Bridge',
    description: 'Drifting industrial cargo deck with dimmed consoles and viewport to nebula',
    set_design: 'Brushed gunmetal bulkheads, overhead cable conduits, central helm console',
    weather_atmosphere: 'Low-gravity dust motes, faint emergency haze',
    default_time_of_day: 'night',
    lighting_profile: 'Volumetric cyan console bounce with warm gold rim from nebula viewport',
    palette: 'Midnight navy, muted cyan, dynasty gold accents',
    reference_urls: [],
    consistency_notes: ['Keep viewport nebula on screen-left in establishing shots.'],
  });
  sim.addLocation({
    name: 'Space',
    description: 'Deep orbital void with luminous nebula backdrop',
    set_design: 'Hard-surface ship hulls, drifting debris, distant beacon',
    weather_atmosphere: 'Vacuum clarity with volumetric nebula dust layers',
    default_time_of_day: 'night',
    lighting_profile: 'High-contrast single directional star key light',
    palette: 'Infinite black, deep cosmic blue, warm gold haze',
    reference_urls: [],
    consistency_notes: ['Consistent key-light angle across warp intercept & closing shots.'],
  });
  sim.addLocation({
    name: 'Escape Pod',
    description: 'Cramped single-seat survival capsule',
    set_design: 'Curved titanium ribs, narrow canopy glass, analog latch handles',
    weather_atmosphere: 'Claustrophobic condensation, pulsing amber cockpit reflections',
    default_time_of_day: 'night',
    lighting_profile: 'Tight practical dashboard glow, rim reflection from crystal',
    palette: 'Dark slate, amber-gold highlights, subtle cyan spill',
    reference_urls: [],
    consistency_notes: [],
  });

  // Props
  sim.addProp('Neural Interface Helmet', 'Critical continuity item', true);
  sim.addProp('Cracked Data Crystal', 'Plot device', true);
  sim.addProp('Plasma Pistol', 'Weapon', false);

  // Scene 1 — Opening
  const s1 = sim.addScene({
    number: 1,
    title: 'Awakening in the Drift',
    description: 'Kael wakes in a drifting freighter',
    location: 'Freighter Bridge',
    time_of_day: 'night',
    complexity: 'medium',
  });
  sim.addShot(s1, {
    shot_number: 1,
    shot_type: 'wide',
    description: 'Wide establishing of derelict freighter against nebula',
    duration_sec: 6.0,
    complexity: 'medium',
    has_vfx: true,
    location: 'Space',
  });
  sim.addShot(s1, {
    shot_number: 2,
    shot_type: 'medium',
    description: 'Kael sits up, helmet on console',
    duration_sec: 4.0,
    complexity: 'medium',
    has_dialogue: false,
    character_names: ['Kael'],
    prop_names: ['Neural Interface Helmet'],
  });
  sim.addShot(s1, {
    shot_number: 3,
    shot_type: 'close-up',
    description: "Kael's cybernetic eye activates",
    duration_sec: 3.5,
    complexity: 'high',
    has_vfx: true,
    character_names: ['Kael'],
  });
  sim.addShot(s1, {
    shot_number: 4,
    shot_type: 'over-shoulder',
    description: 'Kael looks at cracked data crystal',
    duration_sec: 5.0,
    complexity: 'medium',
    character_names: ['Kael'],
    prop_names: ['Cracked Data Crystal'],
  });

  // Scene 2 — Encounter
  const s2 = sim.addScene({
    number: 2,
    title: 'First Contact',
    description: 'Nyx appears as hologram',
    location: 'Freighter Bridge',
    time_of_day: 'night',
    complexity: 'high',
  });
  sim.addShot(s2, {
    shot_number: 1,
    shot_type: 'medium',
    description: 'Holographic Nyx materializes',
    duration_sec: 5.0,
    complexity: 'high',
    has_vfx: true,
    character_names: ['Kael', 'Nyx'],
  });
  sim.addShot(s2, {
    shot_number: 2,
    shot_type: 'close-up',
    description: 'Nyx speaks — dialogue about the crystal',
    duration_sec: 8.0,
    complexity: 'high',
    has_dialogue: true,
    has_vfx: true,
    character_names: ['Nyx'],
  });
  sim.addShot(s2, {
    shot_number: 3,
    shot_type: 'over-shoulder',
    description: 'Kael reacts, reaches for crystal',
    duration_sec: 4.0,
    complexity: 'medium',
    character_names: ['Kael', 'Nyx'],
    prop_names: ['Cracked Data Crystal'],
  });
  sim.addShot(s2, {
    shot_number: 4,
    shot_type: 'extreme-close-up',
    description: 'Crystal pulses with light',
    duration_sec: 3.0,
    complexity: 'high',
    has_vfx: true,
    prop_names: ['Cracked Data Crystal'],
  });

  // Scene 3 — Pursuit
  const s3 = sim.addScene({
    number: 3,
    title: 'Voss Intercept',
    description: 'Military cruiser appears',
    location: 'Space / Bridge',
    time_of_day: 'night',
    complexity: 'extreme',
  });
  sim.addShot(s3, {
    shot_number: 1,
    shot_type: 'aerial',
    description: 'Cruiser emerges from warp',
    duration_sec: 5.0,
    complexity: 'extreme',
    has_vfx: true,
    has_action: true,
  });
  sim.addShot(s3, {
    shot_number: 2,
    shot_type: 'tracking',
    description: 'Kael runs through corridor to escape pod',
    duration_sec: 7.0,
    complexity: 'high',
    has_action: true,
    character_names: ['Kael'],
  });
  sim.addShot(s3, {
    shot_number: 3,
    shot_type: 'medium',
    description: 'Commander Voss on bridge, issues order',
    duration_sec: 6.0,
    complexity: 'medium',
    has_dialogue: true,
    character_names: ['Commander Voss'],
  });
  sim.addShot(s3, {
    shot_number: 4,
    shot_type: 'handheld',
    description: 'Escape pod jettisons — chaotic',
    duration_sec: 5.0,
    complexity: 'extreme',
    has_vfx: true,
    has_action: true,
    character_names: ['Kael'],
  });

  // Scene 4 — Revelation
  const s4 = sim.addScene({
    number: 4,
    title: 'Memory Fragment',
    description: 'Crystal triggers vision',
    location: 'Escape Pod',
    time_of_day: 'night',
    complexity: 'high',
  });
  sim.addShot(s4, {
    shot_number: 1,
    shot_type: 'close-up',
    description: 'Kael inserts crystal into helmet',
    duration_sec: 4.0,
    complexity: 'high',
    has_vfx: true,
    character_names: ['Kael'],
    prop_names: ['Neural Interface Helmet', 'Cracked Data Crystal'],
  });
  sim.addShot(s4, {
    shot_number: 2,
    shot_type: 'pov',
    description: 'Vision sequence — flash of past war',
    duration_sec: 9.0,
    complexity: 'extreme',
    has_vfx: true,
    has_action: true,
  });
  sim.addShot(s4, {
    shot_number: 3,
    shot_type: 'close-up',
    description: 'Kael removes helmet, changed',
    duration_sec: 4.0,
    complexity: 'medium',
    character_names: ['Kael'],
    prop_names: ['Neural Interface Helmet'],
  });

  // Scene 5 — Closing
  const s5 = sim.addScene({
    number: 5,
    title: 'Into the Void',
    description: 'Pod drifts toward unknown signal',
    location: 'Space',
    time_of_day: 'night',
    complexity: 'medium',
  });
  sim.addShot(s5, {
    shot_number: 1,
    shot_type: 'wide',
    description: 'Pod against vast nebula, signal beacon',
    duration_sec: 7.0,
    complexity: 'medium',
    has_vfx: true,
  });
  sim.addShot(s5, {
    shot_number: 2,
    shot_type: 'medium',
    description: 'Kael at controls, determined',
    duration_sec: 5.0,
    complexity: 'low',
    character_names: ['Kael'],
  });
  sim.addShot(s5, {
    shot_number: 3,
    shot_type: 'wide',
    description: 'Final pull-back into infinite space',
    duration_sec: 6.0,
    complexity: 'medium',
    has_vfx: true,
  });

  return sim.project!;
}
