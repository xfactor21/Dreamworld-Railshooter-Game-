import { useMemo, useRef, useState } from "react";
import { DREAMWORLD_PROJECT, createTemplateProject, validateProject, migrateProject,
  trackLength, assetsForLevel, streamedBytes, initialAssetBytes,
  type GameProject, type EncounterDef, type Locomotion } from "@dreamworld/schema";
import { CUSTOM_PARTS, NIGHTS, TAVERN_DOORS, UPGRADES, nextLevelName, planWaves, validateTrack,
  planEncounters, encounterPlanSummary, DIALOGUE_TIMELINE, dialogueAt, validateDialogueTimeline } from "@dreamworld/game-logic";

/** Dream Engine — Rail Shooter Studio.
 *  Phase 3-5: top-down SVG track viewport with draggable control points,
 *  encounter manager (scale/altitude/hp/patrol sliders), ride timeline with
 *  dialogue cues, streamed-asset readout, online coop design (same kart,
 *  join code, P1 aim / P2 Heartbreaker Mortar, shared HP + coins).
 *  Edits the same GameProject manifest the game consumes. No AI features, ever. */

/** Online coop design constants. game-logic does not export these yet, so they
 *  live here matching the game design; swap for the shared exports when they land. */
const HEARTBREAKER_MORTAR = { damage: 120, cooldownSec: 2.4, radius: 9 } as const;
const COOP_SHARED_HP = 100; // one kart, one HP pool (matches the game's playerHp)
const JOIN_CODE_LENGTH = 6;
const JOIN_CODE_ALPHABET = "ABCDEFGHJKMNPQRSTUVWXYZ23456789"; // no I/L/O/0/1 lookalikes
const COOP_KEY = "dream-engine.coop-design";
type AimMode = "auto" | "manual";
interface CoopDesign { aimMode: AimMode; mortar: { damage: number; cooldownSec: number; radius: number }; sharedHp: number }
const clamp = (v: unknown, min: number, max: number, fallback: number) =>
  typeof v === "number" && Number.isFinite(v) ? Math.min(max, Math.max(min, v)) : fallback;
function loadCoopDesign(): CoopDesign {
  const fallback: CoopDesign = { aimMode: "auto", mortar: { ...HEARTBREAKER_MORTAR }, sharedHp: COOP_SHARED_HP };
  try {
    const raw = JSON.parse(localStorage.getItem(COOP_KEY) ?? "null") as Partial<CoopDesign> | null;
    if (!raw) return fallback;
    return {
      aimMode: raw.aimMode === "manual" ? "manual" : "auto",
      mortar: {
        damage: clamp(raw.mortar?.damage, 20, 300, HEARTBREAKER_MORTAR.damage),
        cooldownSec: clamp(raw.mortar?.cooldownSec, 0.8, 6, HEARTBREAKER_MORTAR.cooldownSec),
        radius: clamp(raw.mortar?.radius, 3, 18, HEARTBREAKER_MORTAR.radius),
      },
      sharedHp: clamp(raw.sharedHp, 50, 200, COOP_SHARED_HP),
    };
  } catch { return fallback; }
}
const makeJoinCode = () => Array.from({ length: JOIN_CODE_LENGTH },
  () => JOIN_CODE_ALPHABET[Math.floor(Math.random() * JOIN_CODE_ALPHABET.length)]).join("");
const normalizeJoinCode = (raw: string) =>
  raw.toUpperCase().replace(/[^A-Z0-9]/g, "").slice(0, JOIN_CODE_LENGTH);
const isValidJoinCode = (code: string) =>
  code.length === JOIN_CODE_LENGTH && [...code].every(c => JOIN_CODE_ALPHABET.includes(c));
const KEY = "dream-engine.projects";
function load(): GameProject[] {
  try {
    const raw = JSON.parse(localStorage.getItem(KEY) ?? "null");
    if (Array.isArray(raw) && raw.length)
      return raw.map(p => migrateProject(p)).filter(p => Array.isArray(p.levels) && Array.isArray(p.worlds));
  } catch { /* fresh */ }
  return [structuredClone(DREAMWORLD_PROJECT)];
}
const mb = (bytes: number) => `${(bytes / 1_000_000).toFixed(2)} MB`;
function Slider(props: { label: string; min: number; max: number; step: number; value: number;
  disabled?: boolean; format?: (v: number) => string; onChange: (v: number) => void }) {
  return <label style={{ display: "grid", gridTemplateColumns: "110px 1fr 64px", gap: 8, alignItems: "center", marginBottom: 6 }}>
    <span>{props.label}</span>
    <input type="range" min={props.min} max={props.max} step={props.step} value={props.value}
      disabled={props.disabled} onChange={e => props.onChange(Number(e.target.value))} />
    <span style={{ textAlign: "right" }}>{props.format ? props.format(props.value) : props.value}</span>
  </label>;
}

export default function App() {
  const [projects, setProjects] = useState<GameProject[]>(load);
  const [sel, setSel] = useState(0);
  const [msg, setMsg] = useState("");
  const [levelId, setLevelId] = useState("night-1");
  const [encounterId, setEncounterId] = useState("red-queen");
  const [playhead, setPlayhead] = useState(0.12);
  const [coop, setCoop] = useState<CoopDesign>(loadCoopDesign);
  const [hostCode, setHostCode] = useState("");
  const [joinInput, setJoinInput] = useState("");
  const [joinedCode, setJoinedCode] = useState("");
  const [ready, setReady] = useState({ p1: false, p2: false });
  const [coopMsg, setCoopMsg] = useState("");
  const dragPoint = useRef<number | null>(null);
  const svgRef = useRef<SVGSVGElement | null>(null);
  const project = projects[sel] ?? projects[0]!;
  const level = project.levels.find(l => l.id === levelId) ?? project.levels[1] ?? project.levels[0]!;
  const encounter = level.encounters.find(x => x.id === encounterId) ?? level.encounters[0];
  const errors = useMemo(() => validateProject(project), [project]);
  const plan = useMemo(() => planEncounters(level.encounters,
    { durationSec: level.durationSec || 1, trackLengthU: trackLength(level.trackPoints) }), [level]);
  const summary = encounterPlanSummary(plan);
  const dialogueErrors = validateDialogueTimeline();
  const currentLine = dialogueAt(playhead);
  const nextEncounter = plan.find(p => p.encounter.at > playhead);
  const levelAssets = assetsForLevel(project, level.id);

  const persist = (next: GameProject[]) => { setProjects(next); try { localStorage.setItem(KEY, JSON.stringify(next)); } catch { /* quota */ } };
  const patch = (fn: (p: GameProject) => void) => { const next = structuredClone(projects); fn(next[sel]!); persist(next); };
  const patchLevel = (fn: (l: GameProject["levels"][number]) => void) =>
    patch(p => { const l = p.levels.find(x => x.id === level.id); if (l) fn(l); });
  const patchEncounter = (fn: (x: EncounterDef) => void, resort = false) => patchLevel(l => {
    const x = l.encounters.find(y => y.id === encounter?.id); if (!x) return; fn(x);
    if (resort) l.encounters.sort((a, b) => a.at - b.at);
  });
  const exportJson = () => {
    const blob = new Blob([JSON.stringify(project, null, 2)], { type: "application/json" });
    const a = document.createElement("a"); a.href = URL.createObjectURL(blob);
    a.download = `${project.id}.dreamproject.json`; a.click(); URL.revokeObjectURL(a.href);
  };
  const importJson = async (f: File) => {
    try { const p = migrateProject(JSON.parse(await f.text())); const errs = validateProject(p);
      if (errs.length) { setMsg("Import rejected: " + errs.join("; ")); return; }
      persist([...projects, p]); setSel(projects.length); setMsg(`Imported ${p.title} (build ${p.build})`); }
    catch { setMsg("Import failed: not valid project JSON"); }
  };
  const patchCoop = (next: CoopDesign) => {
    setCoop(next);
    try { localStorage.setItem(COOP_KEY, JSON.stringify(next)); } catch { /* quota */ }
  };
  const patchMortar = (fn: (m: CoopDesign["mortar"]) => void) => {
    const next = structuredClone(coop); fn(next.mortar); patchCoop(next);
  };
  const mortarModified = coop.mortar.damage !== HEARTBREAKER_MORTAR.damage
    || coop.mortar.cooldownSec !== HEARTBREAKER_MORTAR.cooldownSec
    || coop.mortar.radius !== HEARTBREAKER_MORTAR.radius;
  const sessionCode = hostCode || joinedCode;
  const canStartCoop = Boolean(sessionCode) && ready.p1 && ready.p2;
  const hostSession = () => {
    const code = makeJoinCode();
    setHostCode(code); setJoinedCode(""); setReady({ p1: false, p2: false });
    setCoopMsg(`Hosting ${level.name} — share code ${code} with Player 2. They enter it in the game to join your kart.`);
  };
  const joinSession = () => {
    const code = normalizeJoinCode(joinInput);
    if (!isValidJoinCode(code)) {
      setJoinedCode("");
      setCoopMsg(`That code won't work — join codes are ${JOIN_CODE_LENGTH} characters (letters/digits, no I, L, O, 0 or 1). Check it and try again.`);
      return;
    }
    setJoinedCode(code); setHostCode(""); setReady({ p1: false, p2: false });
    setCoopMsg(`Code ${code} accepted — you'd join the host's kart as Player 2 (Heartbreaker Mortar). Both riders ready up, then the host starts.`);
  };
  const copyHostCode = async () => {
    try { await navigator.clipboard.writeText(hostCode); setCoopMsg(`Copied join code ${hostCode} — send it to Player 2.`); }
    catch { setCoopMsg(`Copy failed — read the code out instead: ${hostCode}`); }
  };

  // Top-down viewport geometry: plot x horizontally, -z vertically (ride goes down-screen).
  const xs = [...level.trackPoints.map(p => p[0]), ...level.encounters.map(x => x.position[0])];
  const zs = [...level.trackPoints.map(p => p[2]), ...level.encounters.map(x => x.position[2])];
  const pad = 34;
  const minX = Math.min(...xs) - pad, maxX = Math.max(...xs) + pad;
  const minY = -Math.max(...zs) - pad, maxY = -Math.min(...zs) + pad;
  const viewW = Math.max(80, maxX - minX), viewH = Math.max(80, maxY - minY);
  const pointerToTrack = (e: React.PointerEvent): [number, number] | null => {
    const svg = svgRef.current; if (!svg) return null;
    const r = svg.getBoundingClientRect();
    const scale = Math.min(r.width / viewW, r.height / viewH); // preserveAspectRatio="xMidYMid meet"
    const ox = (r.width - viewW * scale) / 2, oy = (r.height - viewH * scale) / 2;
    const x = minX + (e.clientX - r.left - ox) / scale;
    const plotY = minY + (e.clientY - r.top - oy) / scale;
    return [Math.round(x * 10) / 10, Math.round(-plotY * 10) / 10];
  };
  const trackCheck = validateTrack(level.trackPoints, level.id === "night-1" ? { strict: true } : {});

  const btn = { padding: "8px 14px", borderRadius: 10, border: "1px solid #7c3aed", background: "#1e1b4b", color: "#fff", cursor: "pointer" } as const;
  const card = { background: "#150830", border: "1px solid #3b0764", borderRadius: 16, padding: 16 } as const;
  const encColor = (x: EncounterDef) => x.role === "boss" ? "#ff007f" : x.role === "cameo" ? "#fbbf24" : x.role === "mini-boss" ? "#a78bfa" : "#00f3ff";
  return (
    <div style={{ minHeight: "100dvh", padding: 20, maxWidth: 1100, margin: "0 auto" }}>
      <h1 style={{ background: "linear-gradient(90deg,#ff007f,#7c3aed,#00f3ff)", WebkitBackgroundClip: "text", color: "transparent" }}>
        Dream Engine — Rail Shooter Studio</h1>
      <div style={{ display: "flex", gap: 8, flexWrap: "wrap", marginBottom: 16 }}>
        {projects.map((p, i) => <button key={p.id + i} style={{ ...btn, outline: i === sel ? "2px solid #ff007f" : "none" }} onClick={() => setSel(i)}>{p.title} · {p.build}</button>)}
        <button style={btn} onClick={() => { const t = prompt("New rail shooter title?"); if (t) { persist([...projects, createTemplateProject(t)]); setSel(projects.length); } }}>+ New game from template</button>
        <button style={btn} onClick={exportJson}>Export project JSON</button>
        <label style={btn}>Import<input type="file" accept=".json" hidden onChange={e => e.target.files?.[0] && importJson(e.target.files[0])} /></label>
        <button style={btn} onClick={() => { persist([structuredClone(DREAMWORLD_PROJECT)]); setSel(0); setLevelId("night-1"); setMsg("Reset to shipped 0.16.0 Crooked Court data"); }}>Reset to 0.16.0 data</button>
      </div>
      {msg && <p role="status">{msg}</p>}
      <p style={{ color: errors.length ? "#f87171" : "#34d399" }}>
        {errors.length ? "Validation: " + errors.join("; ") : "✓ Project valid — passes AAA budget + encounter gates"}</p>

      <section style={{ ...card, marginBottom: 16 }}>
        <h2>Level editor — {level.name}</h2>
        <div style={{ display: "flex", gap: 8, flexWrap: "wrap", marginBottom: 10 }}>
          {project.levels.map(l => <button key={l.id} style={{ ...btn, outline: l.id === level.id ? "2px solid #00f3ff" : "none" }}
            onClick={() => { setLevelId(l.id); setEncounterId(l.encounters[l.encounters.length - 1]?.id ?? ""); }}>{l.name}</button>)}
        </div>
        <p style={{ opacity: 0.85 }}>Track {trackLength(level.trackPoints).toFixed(0)}u · {level.trackPoints.length} points ·
          duration {level.durationSec}s · enemy budget {level.enemyBudget} ·
          track check {trackCheck.ok ? "valid" : trackCheck.reason} (max turn {trackCheck.maxTurnDeg.toFixed(1)}°) ·
          encounters {summary.total} ({summary.hostile} hostile, {summary.cameos} cameo, {summary.totalHp} HP)</p>
        <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit,minmax(320px,1fr))", gap: 16 }}>
          <div>
            <svg ref={svgRef} viewBox={`${minX} ${minY} ${viewW} ${viewH}`} preserveAspectRatio="xMidYMid meet"
              role="img" aria-label={`Top-down track viewport for ${level.name}. Drag points to edit the rail.`}
              style={{ width: "100%", height: 520, background: "#0b0620", borderRadius: 12, touchAction: "none" }}
              onPointerMove={e => { if (dragPoint.current === null) return; const pos = pointerToTrack(e); if (!pos) return;
                const i = dragPoint.current; patchLevel(l => { const p = l.trackPoints[i]; if (p) { p[0] = pos[0]; p[2] = pos[1]; } }); }}
              onPointerUp={() => { dragPoint.current = null; }} onPointerLeave={() => { dragPoint.current = null; }}>
              <polyline fill="none" stroke="#7c3aed" strokeWidth={viewW / 90} strokeLinejoin="round"
                points={level.trackPoints.map(p => `${p[0]},${-p[2]}`).join(" ")} />
              {level.encounters.map(x => <g key={x.id} onClick={() => setEncounterId(x.id)} style={{ cursor: "pointer" }}>
                <circle cx={x.position[0]} cy={-x.position[2]} r={viewW / 55 * Math.max(0.7, x.scale / 2)}
                  fill={encColor(x)} opacity={x.id === encounter?.id ? 1 : 0.65}
                  stroke={x.id === encounter?.id ? "#fff" : "none"} strokeWidth={viewW / 160} />
                <title>{x.name} — at {(x.at * 100).toFixed(0)}%, scale {x.scale}, hp {x.hp}</title></g>)}
              {level.trackPoints.map((p, i) => <circle key={i} cx={p[0]} cy={-p[2]} r={viewW / 70}
                fill="#00f3ff" stroke="#0b0620" strokeWidth={viewW / 200} style={{ cursor: "grab" }}
                onPointerDown={e => { dragPoint.current = i; (e.target as Element).setPointerCapture(e.pointerId); }}>
                <title>Track point {i + 1}: [{p.join(", ")}] — drag to move</title></circle>)}
            </svg>
            <p style={{ opacity: 0.7 }}>Top-down viewport (x →, ride ↓): drag cyan points to reshape the rail; tap a coloured marker to select its encounter. Pink = boss, amber = Alice cameo.</p>
            <Slider label="Duration (s)" min={30} max={900} step={10} value={level.durationSec}
              onChange={v => patchLevel(l => { l.durationSec = v; })} />
            <Slider label="Enemy budget" min={0} max={64} step={1} value={level.enemyBudget}
              onChange={v => patchLevel(l => { l.enemyBudget = v; })} />
          </div>
          <div>
            <h3>Encounters</h3>
            <div style={{ display: "flex", gap: 6, flexWrap: "wrap", marginBottom: 10 }}>
              {level.encounters.map(x => <button key={x.id} style={{ ...btn, padding: "6px 10px", outline: x.id === encounter?.id ? `2px solid ${encColor(x)}` : "none" }}
                onClick={() => setEncounterId(x.id)}>{x.name}</button>)}
              {level.encounters.length === 0 && <span style={{ opacity: 0.7 }}>No featured encounters on this level yet.</span>}
            </div>
            {encounter && <>
              <p style={{ opacity: 0.85 }}>{encounter.kind} · {encounter.role} · {encounter.hostile ? "hostile" : "non-hostile cameo"} ·
                position [{encounter.position.join(", ")}] · asset {encounter.assetId}</p>
              <Slider label="Scale" min={0.5} max={6} step={0.1} value={encounter.scale} format={v => `${v.toFixed(1)}×`}
                onChange={v => patchEncounter(x => { x.scale = v; })} />
              <Slider label="Altitude" min={0} max={20} step={0.5} value={encounter.altitude} format={v => `${v.toFixed(1)}u`}
                disabled={encounter.locomotion === "ground"}
                onChange={v => patchEncounter(x => { x.altitude = v; })} />
              <Slider label="HP" min={0} max={1500} step={10} value={encounter.hp} disabled={!encounter.hostile}
                onChange={v => patchEncounter(x => { x.hp = v; })} />
              <Slider label="Trigger (at)" min={0} max={1} step={0.01} value={encounter.at} format={v => `${(v * 100).toFixed(0)}%`}
                onChange={v => patchEncounter(x => { x.at = v; }, true)} />
              <Slider label="Patrol radius" min={0} max={20} step={0.5} value={encounter.patrolRadius} format={v => `${v.toFixed(1)}u`}
                onChange={v => patchEncounter(x => { x.patrolRadius = v; })} />
              <label style={{ display: "flex", gap: 8, alignItems: "center", marginBottom: 10 }}>Locomotion
                <select value={encounter.locomotion} onChange={e => patchEncounter(x => {
                  x.locomotion = e.target.value as Locomotion;
                  if (x.locomotion === "ground") x.altitude = 0; else if (x.altitude <= 0) x.altitude = 3;
                })}>
                  <option value="ground">ground</option><option value="air">air</option><option value="air-ground">air-ground</option>
                </select>
                <span style={{ opacity: 0.7 }}>air / air-ground require altitude &gt; 0; hostile scale ≥ 1.6</span></label>
              <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
                <button style={btn} onClick={() => patchLevel(l => {
                  const src = l.encounters.find(x => x.id === encounter.id)!;
                  const copy = structuredClone(src);
                  copy.id = `${src.id}-copy-${l.encounters.length}`; copy.name = `${src.name} copy`;
                  if (copy.kind === "red-queen") { copy.kind = "card-knight-spades"; copy.role = "enemy"; copy.at = 0.9; }
                  l.encounters.push(copy); l.encounters.sort((a, b) => a.at - b.at); setEncounterId(copy.id);
                })}>Duplicate encounter</button>
                <button style={btn} onClick={() => patchLevel(l => {
                  l.encounters = l.encounters.filter(x => x.id !== encounter.id);
                  setEncounterId(l.encounters[l.encounters.length - 1]?.id ?? "");
                })}>Remove encounter</button>
              </div>
            </>}
          </div>
        </div>
        <h3>Ride timeline ({level.durationSec}s)</h3>
        <div style={{ position: "relative", height: 56, background: "#0b0620", borderRadius: 10, marginBottom: 6 }}>
          <div style={{ position: "absolute", left: 0, right: 0, top: 27, height: 2, background: "#3b0764" }} />
          {DIALOGUE_TIMELINE.map(l => <span key={l.line} title={`Line ${l.line} ${l.speaker}: ${l.text}`}
            style={{ position: "absolute", left: `${l.at * 100}%`, top: 22, width: 2, height: 12, background: "#7c3aed" }} />)}
          {plan.map(p => <button key={p.encounter.id} title={`${p.encounter.name} @ ${p.triggerSec.toFixed(0)}s`}
            onClick={() => { setEncounterId(p.encounter.id); setPlayhead(p.encounter.at); }}
            style={{ position: "absolute", left: `calc(${p.encounter.at * 100}% - 9px)`, top: 18, width: 18, height: 18,
              borderRadius: "50%", border: "2px solid #0b0620", background: encColor(p.encounter), cursor: "pointer" }} />)}
          <div style={{ position: "absolute", left: `${playhead * 100}%`, top: 4, bottom: 4, width: 2, background: "#fff" }} />
        </div>
        <Slider label="Playhead" min={0} max={1} step={0.001} value={playhead}
          format={v => `${(v * level.durationSec).toFixed(0)}s`} onChange={setPlayhead} />
        <p style={{ opacity: 0.85 }}>
          {currentLine ? <>Line {currentLine.line}/37 · {currentLine.speaker}: “{currentLine.text}”{currentLine.rewordOwed ? " (reword owed)" : ""}</> : "Before line 1."}
          {nextEncounter ? <> · Next: {nextEncounter.encounter.name} at {nextEncounter.triggerSec.toFixed(0)}s</> : " · No encounters ahead."}
          {dialogueErrors.length ? ` · Dialogue errors: ${dialogueErrors.join("; ")}` : " · Dialogue 37 lines, hint-only ✓"}</p>
      </section>

      <section style={{ ...card, marginBottom: 16 }}><h2>Streamed assets — {level.name}</h2>
        {levelAssets.length === 0 ? <p style={{ opacity: 0.7 }}>No manifest assets for this level.</p> :
          <div style={{ overflowX: "auto" }}><table style={{ width: "100%", borderCollapse: "collapse" }}>
            <thead><tr>{["Asset", "Path", "Size", "Delivery"].map(h => <th key={h} style={{ textAlign: "left", padding: 6 }}>{h}</th>)}</tr></thead>
            <tbody>{levelAssets.map(a => <tr key={a.id}>
              <td style={{ padding: 6 }}>{a.id}</td><td style={{ padding: 6 }}>{a.path}</td>
              <td style={{ padding: 6 }}>{mb(a.bytes)}</td>
              <td style={{ padding: 6 }}>{a.streamed ? "streamed" : "initial"}{a.placeholder ? " · placeholder (GLB not shipped yet)" : ""}</td>
            </tr>)}</tbody></table></div>}
        <p style={{ opacity: 0.85 }}>Level streamed total {mb(streamedBytes(project, level.id))} ·
          project streamed {mb(streamedBytes(project))} · initial-load assets {mb(initialAssetBytes(project))} of {project.budgets.initialLoadMB} MB budget</p>
      </section>

      <section style={{ ...card, marginBottom: 16 }}>
        <h2>Online coop — one kart, two riders</h2>
        <p style={{ opacity: 0.85 }}>Both players ride the <strong>same kart</strong> on the same rail — no second vehicle.
          Player 1 runs the primary weapon, Player 2 operates the Heartbreaker Mortar.
          One shared HP pool and one shared Chaos Coin bank for the whole run.</p>
        <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit,minmax(290px,1fr))", gap: 16 }}>
          <div>
            <h3>Player 1 — primary weapon aim</h3>
            <div style={{ display: "flex", gap: 8, marginBottom: 8 }} role="group" aria-label="Player 1 aim mode">
              {(["auto", "manual"] as const).map(mode =>
                <button key={mode} style={{ ...btn, outline: coop.aimMode === mode ? "2px solid #00f3ff" : "none" }}
                  aria-pressed={coop.aimMode === mode}
                  onClick={() => patchCoop({ ...coop, aimMode: mode })}>
                  {mode === "auto" ? "Auto-aim" : "Manual aim"}</button>)}
            </div>
            <p style={{ opacity: 0.85 }}>{coop.aimMode === "auto"
              ? "Auto-aim: P1's reticle snaps to the nearest hostile target — steer the shots, the kart handles the fine aim."
              : "Manual aim: P1 aims the reticle freely with no snap — full control, full responsibility."}</p>
            <h3>Shared kart</h3>
            <Slider label="Shared HP" min={50} max={200} step={10} value={coop.sharedHp}
              onChange={v => patchCoop({ ...coop, sharedHp: v })} />
            <p style={{ opacity: 0.85 }}>❤ {coop.sharedHp} HP shared — every hit on the kart drains the one pool;
              at 0 the run ends for both riders. 🪙 Chaos Coins are shared too: kills by either player
              pay into the same bank, banked once when the ride finishes — never split, never duplicated.</p>
          </div>
          <div>
            <h3>Player 2 — Heartbreaker Mortar 💔</h3>
            <Slider label="Damage" min={20} max={300} step={5} value={coop.mortar.damage}
              onChange={v => patchMortar(m => { m.damage = v; })} />
            <Slider label="Cooldown" min={0.8} max={6} step={0.1} value={coop.mortar.cooldownSec}
              format={v => `${v.toFixed(1)}s`} onChange={v => patchMortar(m => { m.cooldownSec = v; })} />
            <Slider label="Blast radius" min={3} max={18} step={0.5} value={coop.mortar.radius}
              format={v => `${v.toFixed(1)}u`} onChange={v => patchMortar(m => { m.radius = v; })} />
            <p style={{ opacity: 0.85 }}>
              Readout: <strong>{coop.mortar.damage} dmg</strong> every <strong>{coop.mortar.cooldownSec.toFixed(1)}s</strong>,
              blast radius <strong>{coop.mortar.radius.toFixed(1)}u</strong> ·
              {(coop.mortar.damage / coop.mortar.cooldownSec).toFixed(0)} DPS ·
              {(60 / coop.mortar.cooldownSec).toFixed(1)} shots/min ·
              blast area {(Math.PI * coop.mortar.radius ** 2).toFixed(0)}u²
              {mortarModified
                ? <> · <span style={{ color: "#fbbf24" }}>modified from shipped {HEARTBREAKER_MORTAR.damage} dmg / {HEARTBREAKER_MORTAR.cooldownSec.toFixed(1)}s / radius {HEARTBREAKER_MORTAR.radius}u</span></>
                : " · shipped defaults"}</p>
            {mortarModified &&
              <button style={btn} onClick={() => patchCoop({ ...coop, mortar: { ...HEARTBREAKER_MORTAR } })}>
                Reset Mortar to {HEARTBREAKER_MORTAR.damage} / {HEARTBREAKER_MORTAR.cooldownSec.toFixed(1)}s / r{HEARTBREAKER_MORTAR.radius}</button>}
            <p style={{ opacity: 0.7 }}>Slow, heavy area shots that complement P1's primary fire — P2 lobs, P1 picks off what's left.</p>
          </div>
          <div>
            <h3>Join-code flow</h3>
            <ol style={{ opacity: 0.85, paddingLeft: 20, marginTop: 0 }}>
              <li>Host picks a level ({level.name} selected) and creates a session — gets a {JOIN_CODE_LENGTH}-character code.</li>
              <li>Host shares the code; Player 2 enters it in the game and joins the host's kart.</li>
              <li>Both riders ready up; the host starts the ride.</li>
            </ol>
            <div style={{ display: "flex", gap: 8, flexWrap: "wrap", alignItems: "center", marginBottom: 8 }}>
              <button style={btn} onClick={hostSession}>Host — create join code</button>
              {hostCode && <>
                <strong style={{ fontSize: 22, letterSpacing: 3 }} aria-label={`Join code ${hostCode}`}>{hostCode}</strong>
                <button style={btn} onClick={copyHostCode}>Copy code</button></>}
            </div>
            <div style={{ display: "flex", gap: 8, flexWrap: "wrap", alignItems: "center", marginBottom: 8 }}>
              <label>Join as P2{" "}
                <input value={joinInput} placeholder="e.g. K7QX2M" autoCapitalize="characters" autoCorrect="off"
                  style={{ width: 110, textTransform: "uppercase", letterSpacing: 2 }}
                  onChange={e => setJoinInput(normalizeJoinCode(e.target.value))} /></label>
              <button style={btn} onClick={joinSession}>Join with code</button>
            </div>
            <div style={{ display: "flex", gap: 8, flexWrap: "wrap", marginBottom: 8 }}>
              <button style={{ ...btn, outline: ready.p1 ? "2px solid #34d399" : "none" }} aria-pressed={ready.p1}
                onClick={() => setReady(r => ({ ...r, p1: !r.p1 }))}>P1 {ready.p1 ? "ready ✓" : "ready up"}</button>
              <button style={{ ...btn, outline: ready.p2 ? "2px solid #34d399" : "none" }} aria-pressed={ready.p2}
                onClick={() => setReady(r => ({ ...r, p2: !r.p2 }))}>P2 {ready.p2 ? "ready ✓" : "ready up"}</button>
              <button style={{ ...btn, opacity: canStartCoop ? 1 : 0.45 }} disabled={!canStartCoop}
                onClick={() => setCoopMsg(`Launch config locked: ${level.name} · code ${sessionCode} · P1 ${coop.aimMode}-aim · ` +
                  `P2 Heartbreaker Mortar ${coop.mortar.damage} dmg / ${coop.mortar.cooldownSec.toFixed(1)}s / r${coop.mortar.radius.toFixed(1)}u · ` +
                  `${coop.sharedHp} shared HP · shared Chaos Coins. Host starts the ride in the game.`)}>
                Start ride (host)</button>
            </div>
            <p role="status" style={{ opacity: 0.85 }}>{coopMsg ||
              "Builder preview of the flow — codes are generated and checked here locally; the live online session is hosted from the game."}</p>
          </div>
        </div>
      </section>

      <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit,minmax(300px,1fr))", gap: 16 }}>
        <section style={card}><h2>Worlds</h2>
          {project.worlds.map(w => <div key={w.id} style={{ display: "flex", justifyContent: "space-between" }}>
            <span>{w.name}</span><span>{w.palette.map(c => <span key={c} style={{ display: "inline-block", width: 14, height: 14, borderRadius: 4, background: c, marginLeft: 4 }} />)}</span></div>)}
        </section>
        <section style={card}><h2>Kart Works (player builds, xFactor rides)</h2>
          {project.kartParts.map(part => <div key={part.id} style={{ display: "flex", justifyContent: "space-between" }}>
            <span>{part.name}</span><span style={{ opacity: 0.7 }}>{part.slot} · stage {part.stage}</span></div>)}
        </section>
        <section style={card}><h2>Performance budgets</h2>
          {(Object.keys(project.budgets) as (keyof GameProject["budgets"])[]).map(k =>
            <label key={k} style={{ display: "flex", justifyContent: "space-between", marginBottom: 6 }}><span>{k}</span>
              <input type="number" value={project.budgets[k]} style={{ width: 90 }}
                onChange={e => patch(p => { p.budgets[k] = Number(e.target.value); })} /></label>)}
          <p style={{ opacity: 0.7 }}>Gates: ≤250 draw calls, ≤25MB initial load — enforced by validation + CI audit.</p>
        </section>
      </div>
      <section style={{ ...card, marginTop: 16 }}><h2>Waves, upgrades, doors (shared with game)</h2>
        {NIGHTS.map(n => { const w = planWaves(n); return <div key={n.night} style={{ display: "flex", justifyContent: "space-between" }}>
          <span>Night {n.night} {n.worldName}: {n.roster.map(r => r.name).join(" → ")}</span>
          <span>{w.length} enemies · {new Set(w.map(x => x.wave)).size} waves · fire ×{n.enemyFireScale}</span></div>; })}
        <p>Upgrades: {UPGRADES.filter(u => u.kind === "buyable").map(u => `${u.name} ${u.cost}c (Night ${u.stage}+)`).join(" · ")} — no lantern (removed 0.12)</p>
        <p>Doors: {TAVERN_DOORS.map(d => `${d.sign} → ${d.dest}`).join(" · ")} · Kart parts: {CUSTOM_PARTS.length}</p>
        <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
          <button style={btn} onClick={() => patch(p => { const name = nextLevelName(p.levels.map(l => l.name));
            p.levels.push({ id: name.toLowerCase().replace(/\s+/g, "-") + "-" + p.levels.length, name, worldId: p.worlds[0]!.id, mode: "rail", enemyBudget: 36, durationSec: 180, trackPoints: [[0,0,0],[0,0,-120]], encounters: [] }); })}>+ Add level</button>
          <button style={btn} onClick={() => patch(p => { const src = p.levels[p.levels.length - 1]!; const name = nextLevelName(p.levels.map(l => l.name));
            p.levels.push({ ...structuredClone(src), id: src.id + "-copy-" + p.levels.length, name }); })}>Duplicate last level</button>
          <button style={btn} onClick={() => patch(p => { if (p.levels.length > 1) p.levels.pop(); })}>Remove last level</button>
        </div></section>
      <p style={{ opacity: 0.6 }}>Canon: {project.canon.wakingWorldTie}</p>
    </div>
  );
}
