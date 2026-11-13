import * as THREE from 'three';

export const VERSION: string;
export type EnemyKind = 'shooter' | 'diver' | 'sniper' | 'tank';
type Build = (primaryColor: number, secondaryColor: number) => THREE.Object3D;

/** One enemy design. `kind` sets behaviour; `build` returns your model (any Object3D, ~2-4 units across). */
export interface EnemyDef { name: string; kind: EnemyKind; face?: boolean; build: Build }
export interface BossDef { name: string; face?: boolean; build: Build }
export interface EnemyRoster { grunts: EnemyDef[]; boss: BossDef }

export interface WeaponDef { shots: number[]; dmg: number; speed: number; splash: number; pierce: number; homing: number; cd: number }
export interface Archetype { hp: number; cd: number; dmg: number; col: number; score: number; r: number; mass: number; drag: number }
export interface Tuning {
  fogDensity: number; ambient: number; enemyCount: number; enemyFireScale: number; orbSpeedScale: number; engageRange: number;
  pixelRatio: number; landmarks: number; decoys: number; particles: number;
}
export interface TrackOptions { radius: number; wobble: number; hills: number; height: number; freq: number | null }
export interface Settings { invertX: boolean; invertY: boolean; sensitivity: number; assist: number; muted?: boolean; controlMode?: string; autoFire?: boolean; warnings?: boolean }

export interface WorldConfig {
  rules?: Partial<{ playerHealth: number; damageScale: number; regen: number; comboMax: number; comboDecay: number; comboScoring: boolean; difficultyScoring: boolean; empOnKill: number; empRegen: number; orbShotScore: number; finishAt: number; healOnKill: Record<string, number>; score: Record<string, number>; scoring: (ev: any, e: Omni3DEngine) => number | void }>;
  bossRules?: Partial<{ enabled: boolean; at: number; stallAt: number; stallSpeed: number; hpBase: number; hpPerDifficulty: number; shot: string }>;
  ambushes?: { a: number; b: number; timeout?: number; speed?: number }[];
  unlock?: number[];
  encounters?: { at: number; count?: number; units?: (number | string)[]; spread?: number; side?: number }[] | ((e: Omni3DEngine, cfg: ResolvedConfig) => { t: number; slot: number; side?: number }[]);
  abilities?: string[]; cartParts?: string[];
  id?: number; difficulty?: number; name?: string; bossName?: string;
  primaryHex?: string; secondaryHex?: string; primaryColor?: number; secondaryColor?: number; fogColor?: number;
  /** Rail progress per second (0.0065 = about 2.5 min lap). Lower = slower crawl. */
  baseSpeed?: number;
  quality?: 'low' | 'medium' | 'high';
  enemies?: EnemyRoster;
  weapon?: Partial<WeaponDef>;
  archetypes?: Partial<Record<EnemyKind, Partial<Archetype>>>;
  tuning?: Partial<Tuning>;
  track?: Partial<TrackOptions>;
  /** Replace the procedural spiral with your own closed spline. */
  trackPoints?: (THREE.Vector3 | [number, number, number])[];
  landmarkStyle?: 'cards' | 'towers' | 'gears' | 'shards' | 'none';
  /** Fully custom scenery: add your own meshes to engine.scene. */
  landmarks?: (engine: Omni3DEngine) => void;
  /** Read live (by reference), so a settings screen can mutate it mid-run. */
  settings?: Settings;
  /** Story script, installed automatically as a Narrator. */
  story?: StoryScript;
  [extra: string]: any;
}
export interface ResolvedConfig extends Required<Pick<WorldConfig, 'id' | 'difficulty' | 'name' | 'bossName' | 'primaryColor' | 'secondaryColor' | 'primaryHex' | 'secondaryHex' | 'fogColor' | 'baseSpeed' | 'enemies' | 'settings'>> {
  weapon: WeaponDef; archetypes: Record<EnemyKind, Archetype>; tuning: Tuning; track: TrackOptions; [extra: string]: any;
}

export interface HudHint { dyaw: number; dpitch: number; dist: number; on: boolean; name: string }
export interface HudState {
  score: number; combo: number; health: number; empCharge: number; kills: number; shotsFired: number; shotsHit: number; fps: number;
  mode: 'RAIL_SPLINE' | 'FREE_ROAM_FPS' | 'SIX_DOF_FLIGHT'; progressPct: number; combatAlert: string | null; damageFlash: boolean;
  hint: HudHint | null; bossState: { name: string; hp: number; maxHp: number } | null;
}
export interface RunStats { score: number; kills: number; shotsFired: number; shotsHit: number }
export interface EngineEvents {
  enemyWake: { name: string; kind: string; boss: boolean }; bossPhase: { phase: number }; dialogue: DialogueLine; dialogueEnd: { id: string };
  state: HudState; kill: { name: string; kind: string; boss: boolean; reward: boolean }; damage: { amount: number; health: number };
  fire: { tier: number }; emp: undefined; levelComplete: RunStats; gameOver: RunStats; pause: undefined; resume: undefined;
}
export interface DialogueLine { id: string; speaker?: string; name: string; color?: string; text: string; hold?: number }
export interface Callbacks { onDialogue?(line: DialogueLine | null): void; onReticle?(x: number, y: number, locked: boolean, scheme: string): void; onStateUpdate?(s: HudState): void; onLevelComplete?(s: RunStats): void; onGameOver?(s: RunStats): void }
export interface Plugin { install?(e: Omni3DEngine): void; update?(dt: number, e: Omni3DEngine): void; dispose?(e: Omni3DEngine): void }

export class Omni3DEngine {
  constructor(container: HTMLElement, config?: WorldConfig, callbacks?: Callbacks);
  readonly cfg: ResolvedConfig;
  readonly scene: THREE.Scene; readonly camera: THREE.PerspectiveCamera; readonly renderer: THREE.WebGLRenderer;
  readonly locomotion: UniversalLocomotionController; readonly physics: PhysicsWorld3D; readonly audio: SpatialAudioEngine; readonly vfx: InstancedParticleSystem;
  readonly enemies: THREE.Group[]; readonly boss: THREE.Group; readonly railCurve: THREE.CatmullRomCurve3;
  on<K extends keyof EngineEvents>(evt: K, fn: (data: EngineEvents[K], engine: Omni3DEngine) => void): () => void;
  off<K extends keyof EngineEvents>(evt: K, fn: Function): void;
  use(plugin: Plugin | ((e: Omni3DEngine) => void)): this;
  pause(): void; resume(): void; setTimeScale(scale: number): void;
  getState(): { score: number; combo: number; health: number; empCharge: number; kills: number; shotsFired: number; shotsHit: number; progress: number; mode: string | null; paused: boolean };
  setLocomotionMode(mode: HudState['mode']): void; setMoveInput(forward: number, strafe: number): void; jump(): void;
  useAbility(id: string): boolean;
  focus(target: 'boss' | 'nearest' | THREE.Object3D | THREE.Vector3 | [number, number, number], seconds?: number, opts?: { fast?: boolean }): void; shake(power?: number): void;
  static registerControlScheme: typeof registerControlScheme; static registerBehavior: typeof registerBehavior;
  triggerEMP(): void; turnAround(): void; fireBallisticWeapon(target: THREE.Vector3): void;
  dispose(): void;
}
export function resolveConfig(c?: WorldConfig): ResolvedConfig;
export const ARCH: Record<EnemyKind, Archetype>;
export const WEAPONS: Record<1 | 2 | 3 | 4, WeaponDef>;
export const QUALITY: Record<'low' | 'medium' | 'high', { pixelRatio: number; landmarks: number; decoys: number; particles: number }>;
export const GENERIC_ENEMIES: EnemyRoster;

export class UniversalLocomotionController {
  constructor(camera: THREE.Camera, railCurve: THREE.Curve<THREE.Vector3>);
  mode: string; pathProgress: number; baseRailSpeed: number; tangent: THREE.Vector3; lastInput: number;
  look(dx: number, dy: number): void; snap(dYaw: number): void; setMode(m: string): void; jump(): void; update(dt: number, recoil: THREE.Vector3, speedMult?: number): void;
}
export class PhysicsBody3D { constructor(mesh: THREE.Object3D, o?: { mass?: number; radius?: number; useGravity?: boolean; restitution?: number; drag?: number; isStatic?: boolean; maxSpeed?: number }); velocity: THREE.Vector3; position: THREE.Vector3; applyForce(f: THREE.Vector3): void; applyImpulse(i: THREE.Vector3): void }
export class PhysicsWorld3D {
  constructor(o?: { gravity?: number; groundY?: number; cellSize?: number; fixedStep?: number });
  addBody(b: PhysicsBody3D): PhysicsBody3D; removeBody(b: PhysicsBody3D): void; step(dt: number): void;
  static intersectSegmentSphere(p0: THREE.Vector3, p1: THREE.Vector3, center: THREE.Vector3, radius: number): boolean;
}
export class SpatialAudioEngine { isMuted: boolean; ctx: AudioContext | null; init(): void; startAmbient(): void; playLaser(tier?: number, at?: THREE.Vector3 | null): void; playSpatialExplosion(at?: THREE.Vector3 | null, k?: number): void; playEMPWave(): void; playPortalWarp(): void }
export class InstancedParticleSystem { constructor(scene: THREE.Scene, max?: number); emitBurst(origin: THREE.Vector3, color?: number, count?: number, speed?: number): void; update(dt: number, gravity?: number, groundY?: number): void; dispose(): void }
export class PBRGenerator { static createPBRGridMaterial(o?: { bg?: string; primary?: string; secondary?: string; repeatX?: number; repeatY?: number }): THREE.MeshStandardMaterial }
export class TextureFactory { static createMarbleChecker(a?: string, b?: string, vein?: string): THREE.CanvasTexture; static createTechGrid(bg?: string, p?: string, s?: string): THREE.CanvasTexture; static createVortexPortal(p?: string, s?: string): THREE.CanvasTexture; static createPlayingCard(suit?: string): THREE.CanvasTexture }
export class MirrorHub {
  constructor(container: HTMLElement, levels: Record<string | number, { name: string; primaryColor: number; secondaryColor: number; primaryHex: string; secondaryHex: string }>, settings: Settings, cb?: { onPrompt?(text: string): void; onEnter?(id: number): void });
  setMoveInput(x: number, y: number): void; dispose(): void;
}

export interface AssetBase { id: string; name: string }
export interface ModelAsset extends AssetBase { kind?: string; face?: boolean; pack?: string; imported?: boolean; build: (primary: number, secondary: number) => THREE.Object3D }
export interface Selection { world?: string | null; story?: string | null; grunts?: string[]; boss?: string | null; weapon?: string | null; palette?: string | null; baseSpeed?: number | null; tuning?: Partial<Tuning>; landmarkStyle?: string; name?: string }
export class AssetLibrary {
  items: Record<'enemy' | 'boss' | 'world' | 'weapon' | 'palette', any[]>;
  add(type: 'enemy' | 'boss' | 'world' | 'weapon' | 'palette', asset: AssetBase & Record<string, any>): any;
  list(type: string): any[]; get(type: string, id: string): any | null;
  static withDefaults(): AssetLibrary;
  importModel(source: File | Blob | string, opts?: { name?: string; kind?: EnemyKind | 'boss'; scale?: number; face?: boolean; id?: string; as?: 'enemy' | 'boss' }): Promise<ModelAsset>;
  buildWorld(selection?: Selection): WorldConfig;
}
export class AssetPicker {
  constructor(container: HTMLElement, library: AssetLibrary, opts?: { onPlay?(config: WorldConfig, selection: Selection): void; onChange?(selection: Selection): void; maxGrunts?: number });
  config(): WorldConfig; exportBuild(): { v: number; name: string; selection: Selection }; importBuild(b: { name?: string; selection: Selection }): void; shareLink(): string; dispose(): void;
}

export interface ControlScheme { label?: string; description?: string; swipeEMP?: boolean; reticle(e: Omni3DEngine): { x: number; y: number }; onDrag?(e: Omni3DEngine, dx: number, dy: number): void; onKey?(e: Omni3DEngine, key: string, down: boolean, ev: KeyboardEvent): boolean; update?(e: Omni3DEngine, dt: number): void }
export const CONTROL_SCHEMES: Record<string, ControlScheme & { id: string }>;
export function registerControlScheme(id: string, scheme: ControlScheme): ControlScheme & { id: string };
export interface Behavior { update(e: Omni3DEngine, enemy: THREE.Group, data: any, dt: number, dist: number): boolean | void }
export const BEHAVIORS: Record<string, Behavior>;
export function registerBehavior(kind: string, behavior: Behavior): Behavior;
export interface StoryLine { id?: string; when: { type: string; [k: string]: any }; speaker?: string; text?: string | string[]; hold?: number; priority?: number; once?: boolean; repeat?: boolean; cooldown?: number; queue?: boolean; fx?: StoryFx[]; beats?: { speaker?: string; text: string | string[]; hold?: number; fx?: StoryFx[] }[] }
export type StoryFx = { focus?: 'boss' | 'nearest' | [number, number, number]; seconds?: number; timeScale?: number; shake?: number; flash?: boolean };
export interface StoryScript { speakers?: Record<string, { name: string; color?: string }>; minGap?: number; lines: StoryLine[] }
export class Narrator implements Plugin { constructor(script: StoryScript); install(e: Omni3DEngine): void; dispose(): void }

export interface Ability { id: string; label: string; desc?: string; cooldown: number; duration: number; start?(e: Omni3DEngine): void; end?(e: Omni3DEngine): void }
export const ABILITIES: Record<string, Ability>; export function registerAbility(id: string, def: Partial<Ability>): Ability;
export interface Upgrade { id: string; name: string; desc: string; kind: string; ability?: string; cart?: string[]; apply?(cfg: ResolvedConfig): void }
export const UPGRADES: Record<string, Upgrade>; export function registerUpgrade(id: string, def: Partial<Upgrade>): Upgrade;
export function applyUpgrades(cfg: ResolvedConfig, ids?: string[]): ResolvedConfig;
export function buildCartParts(parts?: string[], primary?: number, secondary?: number): THREE.Group;
export type ShotFn = (e: Omni3DEngine, enemy: THREE.Group, data: any, ctx: { base: THREE.Vector3; up: THREE.Vector3; spd: number; col: number; dmg: number; size: number }) => void;
export const SHOTS: Record<string, ShotFn>; export function registerShot(id: string, fn: ShotFn): ShotFn;
export const PROJECTILES: Record<string, (cfg: ResolvedConfig, tier: number) => THREE.Object3D>; export function registerProjectile(id: string, build: (cfg: ResolvedConfig, tier: number) => THREE.Object3D): void;
export const TRACKS: Record<string, (t: TrackOptions & { kind?: string; rise?: number; turns?: number }, cfg: ResolvedConfig) => { points: THREE.Vector3[]; closed: boolean }>; export function registerTrack(id: string, gen: any): void;
export interface Objective { id: string; type: 'collect' | 'talk' | 'activate' | 'reach'; label: string; count?: number; requires?: string[]; optional?: boolean; item?: { shape?: string; build?: (p: number, q: number) => THREE.Object3D }; npc?: { name?: string; build?: (p: number, q: number) => THREE.Object3D }; at?: [number, number][]; unlocks?: string }
export class QuestState { constructor(o: Objective[]); get(id: string): any; progress(id: string, n?: number): any; complete: boolean; remaining: number; view(): any[] }
export class QuestScene {
  constructor(container: HTMLElement, config: { name?: string; primaryHex?: string; secondaryHex?: string; fogColor?: number; area?: { radius?: number; style?: 'burrow' | 'clockwork' | 'void' | 'monolith' }; seed?: number; objectives: Objective[]; cartParts?: string[]; avatar?: { build: (p: number, q: number) => THREE.Object3D; clips?: THREE.AnimationClip[] }; story?: StoryScript; settings?: Partial<Settings> }, callbacks?: { onState?(s: any): void; onDialogue?(l: DialogueLine | null): void; onComplete?(r: any): void });
  on(evt: string, fn: Function): () => void; setMoveInput(x: number, y: number): void; setCartParts(p: string[]): void; skip(): void; dispose(): void;
}
export function defaultAvatar(primary: number, secondary: number): THREE.Group;
export const NIGHTS: any[]; export const PROLOGUE: any; export const ENDING: any; export const SPEAKERS: Record<string, { name: string; color: string }>;
