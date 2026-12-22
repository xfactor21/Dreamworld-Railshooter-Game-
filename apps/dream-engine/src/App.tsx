
import { useMemo, useState } from "react";
import { DREAMWORLD_PROJECT, createTemplateProject, validateProject, type GameProject } from "@dreamworld/schema";
import { CUSTOM_PARTS, NIGHTS, TAVERN_DOORS, UPGRADES, nextLevelName, planWaves, validateTrack } from "@dreamworld/game-logic";

/** Dream Engine — Rail Shooter Studio (production shell).
 *  Manages the same GameProject manifest the game consumes: edit worlds,
 *  levels, kart parts and budgets; validate against AAA gates; import/export;
 *  create new rail shooters from template. Legacy Omni3D picker/viewport
 *  ports into this shell (docs/MIGRATION.md). No AI features, ever. */
const KEY = "dream-engine.projects";
function load(): GameProject[] {
  try { const raw = JSON.parse(localStorage.getItem(KEY) ?? "null"); if (Array.isArray(raw) && raw.length) return raw; } catch { /* fresh */ }
  return [structuredClone(DREAMWORLD_PROJECT)];
}
export default function App() {
  const [projects, setProjects] = useState<GameProject[]>(load);
  const [sel, setSel] = useState(0);
  const [msg, setMsg] = useState("");
  const project = projects[sel] ?? projects[0]!;
  const errors = useMemo(() => validateProject(project), [project]);
  const persist = (next: GameProject[]) => { setProjects(next); try { localStorage.setItem(KEY, JSON.stringify(next)); } catch { /* quota */ } };
  const patch = (fn: (p: GameProject) => void) => { const next = structuredClone(projects); fn(next[sel]!); persist(next); };
  const exportJson = () => {
    const blob = new Blob([JSON.stringify(project, null, 2)], { type: "application/json" });
    const a = document.createElement("a"); a.href = URL.createObjectURL(blob);
    a.download = `${project.id}.dreamproject.json`; a.click(); URL.revokeObjectURL(a.href);
  };
  const importJson = async (f: File) => {
    try { const p = JSON.parse(await f.text()) as GameProject; const errs = validateProject(p);
      if (errs.length) { setMsg("Import rejected: " + errs.join("; ")); return; }
      persist([...projects, p]); setSel(projects.length); setMsg(`Imported ${p.title}`); }
    catch { setMsg("Import failed: not valid project JSON"); }
  };
  const btn = { padding: "8px 14px", borderRadius: 10, border: "1px solid #7c3aed", background: "#1e1b4b", color: "#fff", cursor: "pointer" } as const;
  const card = { background: "#150830", border: "1px solid #3b0764", borderRadius: 16, padding: 16 } as const;
  return (
    <div style={{ minHeight: "100dvh", padding: 20, maxWidth: 1100, margin: "0 auto" }}>
      <h1 style={{ background: "linear-gradient(90deg,#ff007f,#7c3aed,#00f3ff)", WebkitBackgroundClip: "text", color: "transparent" }}>
        Dream Engine — Rail Shooter Studio</h1>
      <div style={{ display: "flex", gap: 8, flexWrap: "wrap", marginBottom: 16 }}>
        {projects.map((p, i) => <button key={p.id + i} style={{ ...btn, outline: i === sel ? "2px solid #ff007f" : "none" }} onClick={() => setSel(i)}>{p.title}</button>)}
        <button style={btn} onClick={() => { const t = prompt("New rail shooter title?"); if (t) { persist([...projects, createTemplateProject(t)]); setSel(projects.length); } }}>+ New game from template</button>
        <button style={btn} onClick={exportJson}>Export project JSON</button>
        <label style={btn}>Import<input type="file" accept=".json" hidden onChange={e => e.target.files?.[0] && importJson(e.target.files[0])} /></label>
      </div>
      {msg && <p role="status">{msg}</p>}
      <p style={{ color: errors.length ? "#f87171" : "#34d399" }}>
        {errors.length ? "Validation: " + errors.join("; ") : "✓ Project valid — passes AAA budget gates"}</p>
      <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit,minmax(300px,1fr))", gap: 16 }}>
        <section style={card}><h2>Worlds</h2>
          {project.worlds.map(w => <div key={w.id} style={{ display: "flex", justifyContent: "space-between" }}>
            <span>{w.name}</span><span>{w.palette.map(c => <span key={c} style={{ display: "inline-block", width: 14, height: 14, borderRadius: 4, background: c, marginLeft: 4 }} />)}</span></div>)}
        </section>
        <section style={card}><h2>Levels (enemy budget)</h2>
          {project.levels.map(l => <label key={l.id} style={{ display: "flex", justifyContent: "space-between", gap: 8, marginBottom: 6 }}>
            <span>{l.name}</span>
            <input type="number" min={0} max={64} value={l.enemyBudget} style={{ width: 64 }}
              onChange={e => patch(p => { p.levels.find(x => x.id === l.id)!.enemyBudget = Number(e.target.value); })} /></label>)}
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
      <section style={{ ...card, marginTop: 16 }}><h2>Phase 2 logic — waves, upgrades, doors (shared with game)</h2>
        {NIGHTS.map(n => { const w = planWaves(n); return <div key={n.night} style={{ display: "flex", justifyContent: "space-between" }}>
          <span>Night {n.night} {n.worldName}: {n.roster.map(r => r.name).join(" → ")}</span>
          <span>{w.length} enemies · {new Set(w.map(x => x.wave)).size} waves · fire ×{n.enemyFireScale}</span></div>; })}
        <p>Upgrades: {UPGRADES.filter(u => u.kind === "buyable").map(u => `${u.name} ${u.cost}c (Night ${u.stage}+)`).join(" · ")} — no lantern (removed 0.12)</p>
        <p>Doors: {TAVERN_DOORS.map(d => `${d.sign} → ${d.dest}`).join(" · ")} · Kart parts: {CUSTOM_PARTS.length}</p>
        <p>Track check (Night 1): {validateTrack(project.levels[1]?.trackPoints ?? []).ok ? "valid" : validateTrack(project.levels[1]?.trackPoints ?? []).reason}</p>
        <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
          <button style={btn} onClick={() => patch(p => { const name = nextLevelName(p.levels.map(l => l.name));
            p.levels.push({ id: name.toLowerCase().replace(/\s+/g, "-") + "-" + p.levels.length, name, worldId: p.worlds[0]!.id, mode: "rail", enemyBudget: 36, durationSec: 180, trackPoints: [[0,0,0],[0,0,-120]] }); })}>+ Add level</button>
          <button style={btn} onClick={() => patch(p => { const src = p.levels[p.levels.length - 1]!; const name = nextLevelName(p.levels.map(l => l.name));
            p.levels.push({ ...structuredClone(src), id: src.id + "-copy-" + p.levels.length, name }); })}>Duplicate last level</button>
          <button style={btn} onClick={() => patch(p => { if (p.levels.length > 1) p.levels.pop(); })}>Remove last level</button>
        </div></section>
      <p style={{ opacity: 0.6 }}>Canon: {project.canon.wakingWorldTie}</p>
    </div>
  );
}
