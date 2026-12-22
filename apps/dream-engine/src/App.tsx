import { useMemo, useRef, useState } from "react";
import { DREAMWORLD_PROJECT, createTemplateProject, validateProject, migrateProject,
  trackLength, assetsForLevel, streamedBytes, initialAssetBytes,
  type GameProject, type EncounterDef, type Locomotion } from "@dreamworld/schema";
import { CUSTOM_PARTS, NIGHTS, TAVERN_DOORS, UPGRADES, nextLevelName, planWaves, validateTrack,
  planEncounters, encounterPlanSummary, DIALOGUE_TIMELINE, dialogueAt, validateDialogueTimeline,
  BroadcastChannelCoopTransport, createCoopMessage, coopChannelName } from "@dreamworld/game-logic";

/** Dream Engine — Rail Shooter Studio.
 *  Phase 3-5: top-down SVG track viewport with draggable control points,
 *  encounter manager (scale/altitude/hp/patrol sliders), ride timeline with
 *  dialogue cues, streamed-asset readout, local coop (BroadcastChannel) test.
 *  Edits the same GameProject manifest the game consumes. No AI features, ever. */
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
  const testCoop = () => {
    try {
      const t = new BroadcastChannelCoopTransport("night-1");
      const senderId = `builder-${Math.floor(Math.random() * 1e6)}`;
      t.post(createCoopMessage("hello", "night-1", senderId, 0, { name: "Dream Engine builder" }));
      t.post(createCoopMessage("ping", "night-1", senderId, 1, { nonce: String(Date.now()) }));
      t.close();
      setCoopMsg(`Sent hello+ping on ${coopChannelName("night-1")} — open the builder/game in another tab on this device to receive. Local only, not online multiplayer.`);
    } catch (err) { setCoopMsg(`Coop test failed: ${err instanceof Error ? err.message : String(err)}`); }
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
        <button style={btn} onClick={() => { persist([structuredClone(DREAMWORLD_PROJECT)]); setSel(0); setLevelId("night-1"); setMsg("Reset to shipped 0.14.0 Wonderland data"); }}>Reset to 0.14.0 data</button>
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
        <div style={{ display: "flex", gap: 8, flexWrap: "wrap", alignItems: "center" }}>
          <button style={btn} onClick={testCoop}>Test local coop ping (BroadcastChannel)</button>
          <span style={{ opacity: 0.8 }}>{coopMsg || `Channel ${coopChannelName("night-1")} — same-device tabs only.`}</span>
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
