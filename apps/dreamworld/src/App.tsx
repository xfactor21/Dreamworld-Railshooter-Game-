
import { useEffect, useRef, useState } from "react";
import * as THREE from "three";
import { DREAMWORLD_PROJECT } from "@dreamworld/schema";
import { FixedLoop, PerfGovernor, QUALITY, detectQuality, detectRenderer, SaveStore } from "@dreamworld/engine-core";
import { CoinBank, HUD_HINT, NIGHTS, TAVERN_DOORS, planWaves, seeRange } from "@dreamworld/game-logic";

/** Production scaffolding proof: spline rail, player-built kart, xFactor rider,
 *  fixed-step sim, perf-governed quality. Legacy Omni3D gameplay ports behind
 *  this shell level-by-level (docs/MIGRATION.md) — canon preserved. */
export default function App() {
  const mount = useRef<HTMLDivElement>(null);
  const [hud, setHud] = useState({ fps: 0, tier: detectQuality(), renderer: "…", coins: 0 });
  const [shots, setShots] = useState(0); const [runCoins, setRunCoins] = useState(0);
  const bankRef = useRef(new CoinBank()); const spawns = planWaves(NIGHTS[0]!);
  const range = seeRange(false, false); // underglow owned/on state lands with shop UI (Phase 3)
  const tapFire = () => { // 0.12: manual tap only, never autofire; hit = nearest spawn in see-range window
    setShots(n => n + 1);
    const hit = spawns[shots % spawns.length];
    if (hit && hit.forward <= range) { bankRef.current.kill(1); setRunCoins(bankRef.current.runCoins); }
  };
  const [started, setStarted] = useState(false);
  useEffect(() => { detectRenderer().then(r => setHud(h => ({ ...h, renderer: r }))); }, []);
  useEffect(() => {
    if (!started || !mount.current) return;
    const save = new SaveStore().load();
    const level = DREAMWORLD_PROJECT.levels[1]!;
    const curve = new THREE.CatmullRomCurve3(level.trackPoints.map(p => new THREE.Vector3(...p)));
    const renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: "high-performance" });
    const governor = new PerfGovernor(detectQuality());
    renderer.setPixelRatio(Math.min(devicePixelRatio, QUALITY[governor.tier].pixelRatioCap));
    renderer.setSize(mount.current.clientWidth, mount.current.clientHeight);
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    mount.current.appendChild(renderer.domElement);
    const scene = new THREE.Scene();
    scene.fog = new THREE.FogExp2(0x0e041d, DREAMWORLD_PROJECT.worlds[0]!.fogDensity);
    const camera = new THREE.PerspectiveCamera(68, mount.current.clientWidth / mount.current.clientHeight, 0.1, 400);
    // Instanced track sleepers + neon rails: 2 draw calls for the whole rail.
    const pts = curve.getSpacedPoints(240);
    const sleeper = new THREE.InstancedMesh(new THREE.BoxGeometry(3.4, 0.12, 0.5),
      new THREE.MeshStandardMaterial({ color: 0x1e1b4b, emissive: 0x7c3aed, emissiveIntensity: 0.35 }), pts.length);
    const m = new THREE.Matrix4(), q = new THREE.Quaternion(), up = new THREE.Vector3(0, 1, 0);
    pts.forEach((p, i) => { const t = curve.getTangentAt(i / (pts.length - 1));
      q.setFromRotationMatrix(new THREE.Matrix4().lookAt(new THREE.Vector3(), t, up));
      m.compose(p, q, new THREE.Vector3(1, 1, 1)); sleeper.setMatrixAt(i, m); });
    scene.add(sleeper);
    for (const side of [-1.4, 1.4]) {
      const railPts = pts.map((p, i) => { const t = curve.getTangentAt(i / (pts.length - 1));
        const s = new THREE.Vector3().crossVectors(up, t).normalize().multiplyScalar(side); return p.clone().add(s).add(new THREE.Vector3(0, 0.25, 0)); });
      const rail = new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(railPts), 240, 0.07, 6),
        new THREE.MeshStandardMaterial({ color: 0x00f3ff, emissive: 0x00f3ff, emissiveIntensity: 1.6 }));
      scene.add(rail);
    }
    // Player-built kart (parts from manifest/save) + xFactor rider.
    const kart = new THREE.Group();
    const body = new THREE.Mesh(new THREE.BoxGeometry(1.7, 0.45, 2.6),
      new THREE.MeshStandardMaterial({ color: 0xff007f, metalness: 0.6, roughness: 0.3 }));
    body.position.y = 0.55; kart.add(body);
    const glowPart = DREAMWORLD_PROJECT.kartParts.find(p => p.slot === "underglow");
    const glow = new THREE.PointLight(new THREE.Color(glowPart?.color ?? "#ff007f"), 14, 9);
    glow.position.y = 0.3; kart.add(glow);
    for (const [x, z] of [[-0.85, 0.9], [0.85, 0.9], [-0.85, -0.9], [0.85, -0.9]] as const) {
      const wheel = new THREE.Mesh(new THREE.CylinderGeometry(0.38, 0.38, 0.3, 20),
        new THREE.MeshStandardMaterial({ color: 0x111827, roughness: 0.8 }));
      wheel.rotation.z = Math.PI / 2; wheel.position.set(x, 0.38, z); kart.add(wheel);
    }
    const rider = new THREE.Mesh(new THREE.CapsuleGeometry(0.34, 0.7, 6, 14),
      new THREE.MeshStandardMaterial({ color: 0x030712, emissive: 0xff007f, emissiveIntensity: 0.25 }));
    rider.position.set(0, 1.35, -0.2); kart.add(rider); // placeholder until xFactor GLB lands in asset pipeline
    scene.add(kart);
    scene.add(new THREE.HemisphereLight(0x7c3aed, 0x0e041d, 1.1));
    const key = new THREE.DirectionalLight(0xffffff, 2.2); key.position.set(6, 12, 4); scene.add(key);
    // Dream shards: one InstancedMesh.
    const shards = new THREE.InstancedMesh(new THREE.OctahedronGeometry(0.35),
      new THREE.MeshStandardMaterial({ color: 0x00f3ff, emissive: 0x00f3ff, emissiveIntensity: 1.2 }), 120);
    for (let i = 0; i < 120; i++) { const p = curve.getPointAt(i / 120);
      m.compose(new THREE.Vector3(p.x + Math.sin(i * 7) * 5, p.y + 2 + (i % 5), p.z),
        new THREE.Quaternion().setFromEuler(new THREE.Euler(i, i * 2, 0)), new THREE.Vector3(1, 1, 1));
      shards.setMatrixAt(i, m); }
    scene.add(shards);
    const enemies = new THREE.InstancedMesh(new THREE.SphereGeometry(0.55, 14, 10),
      new THREE.MeshStandardMaterial({ color: 0xff007f, emissive: 0xff007f, emissiveIntensity: 0.9 }), spawns.length);
    spawns.forEach((sp, i) => { const base = curve.getPointAt(Math.min(0.98, sp.progress));
      m.compose(new THREE.Vector3(base.x + sp.lateral * 0.35, base.y + sp.height * 0.4, base.z),
        new THREE.Quaternion(), new THREE.Vector3(1, 1, 1)); enemies.setMatrixAt(i, m); });
    scene.add(enemies);
    let progress = 0, frames = 0, fpsT = performance.now(), last = performance.now();
    const loop = new FixedLoop(60,
      dt => { progress = (progress + dt / level.durationSec) % 1; },
      () => {
        const now = performance.now(); const tier = governor.push(now - last); last = now;
        renderer.setPixelRatio(Math.min(devicePixelRatio, QUALITY[tier].pixelRatioCap));
        const pos = curve.getPointAt(progress), ahead = curve.getPointAt(Math.min(1, progress + 0.02));
        kart.position.copy(pos); kart.lookAt(ahead.x, pos.y, ahead.z);
        const camPos = curve.getPointAt(Math.max(0, progress - 0.012));
        camera.position.set(camPos.x, camPos.y + 3.2, camPos.z); camera.lookAt(ahead.x, ahead.y + 1, ahead.z);
        shards.rotation.y += 0.002;
        renderer.render(scene, camera);
        if (++frames >= 30) { setHud(h => ({ ...h, fps: Math.round(frames * 1000 / (now - fpsT)), tier, coins: save.chaosCoins })); frames = 0; fpsT = now; }
      });
    loop.start();
    const onResize = () => { if (!mount.current) return;
      camera.aspect = mount.current.clientWidth / mount.current.clientHeight; camera.updateProjectionMatrix();
      renderer.setSize(mount.current.clientWidth, mount.current.clientHeight); };
    addEventListener("resize", onResize);
    return () => { loop.stop(); removeEventListener("resize", onResize);
      scene.traverse(o => { if (o instanceof THREE.Mesh) { o.geometry.dispose(); (o.material as THREE.Material).dispose(); } });
      renderer.dispose(); renderer.domElement.remove(); };
  }, [started]);
  return (
    <div style={{ height: "100dvh", display: "flex", flexDirection: "column" }}>
      <header style={{ padding: 12, display: "flex", justifyContent: "space-between", flexWrap: "wrap", gap: 8 }}>
        <strong style={{ background: "linear-gradient(90deg,#ff007f,#7c3aed,#00f3ff)", WebkitBackgroundClip: "text", color: "transparent" }}>
          xFactor in Dreamworld — BUILD {DREAMWORLD_PROJECT.build}</strong>
        <span>{hud.renderer} · {hud.tier} · {hud.fps} fps · {hud.coins + runCoins} Chaos Coins · shots {shots} · see {range}u</span>
      </header>
      {!started ? (
        <main style={{ flex: 1, display: "grid", placeItems: "center", padding: 24, textAlign: "center" }}>
          <div>
            <h1>Build the kart. xFactor rides it.</h1>
            <p style={{ opacity: 0.8, maxWidth: 520 }}>{DREAMWORLD_PROJECT.canon.wakingWorldTie}</p>
            <button onClick={() => setStarted(true)} style={{ padding: "14px 28px", borderRadius: 14, border: 0,
              background: "linear-gradient(90deg,#ff007f,#7c3aed)", color: "#fff", fontWeight: 800, cursor: "pointer" }}>
              BEGIN THE NIGHT</button>
            <p style={{ opacity: 0.75 }}>{HUD_HINT} · {spawns.length} enemies Night 1 · doors: {TAVERN_DOORS.map(d => d.sign).join(" / ")}</p>
            <p style={{ opacity: 0.6 }}>{DREAMWORLD_PROJECT.worlds.map(w => w.name).join(" · ")}</p>
          </div>
        </main>
      ) : <div ref={mount} onPointerDown={tapFire} style={{ flex: 1, minHeight: 0, touchAction: "none" }} />}
    </div>
  );
}
