import { useEffect, useRef } from "react";
import * as THREE from "three";
import { GLTFLoader } from "three/examples/jsm/loaders/GLTFLoader.js";
import { MeshoptDecoder } from "three/examples/jsm/libs/meshopt_decoder.module.js";
import * as SkeletonUtils from "three/examples/jsm/utils/SkeletonUtils.js";
import { mapGamepad } from "@dreamworld/game-logic";

/** xFactor B2 (.04) in hub / Nightmare Town / Hall of Mirrors — same model,
 *  launcher and clips as the rail ride. Drag or controller stick to orbit. */
export default function XFactorViewer({ clip = "Weapon_Idle", launcherScale = 0.55, height = 240, label }:
  { clip?: string; launcherScale?: number; height?: number; label?: string }) {
  const mount = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!mount.current) return;
    const el = mount.current;
    const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true });
    renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
    renderer.setSize(el.clientWidth, height);
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    el.appendChild(renderer.domElement);
    const scene = new THREE.Scene();
    const camera = new THREE.PerspectiveCamera(42, el.clientWidth / height, 0.1, 60);
    camera.position.set(0, 1.35, 4.4); camera.lookAt(0, 0.95, 0);
    scene.add(new THREE.HemisphereLight(0xa78bfa, 0x1e1b4b, 1.5));
    const key = new THREE.DirectionalLight(0xffffff, 2.6); key.position.set(3, 5, 4); scene.add(key);
    const rim = new THREE.DirectionalLight(0xff007f, 1.6); rim.position.set(-4, 2, -3); scene.add(rim);
    const disc = new THREE.Mesh(new THREE.CylinderGeometry(1.15, 1.35, 0.12, 36),
      new THREE.MeshStandardMaterial({ color: 0x1e1b4b, emissive: 0xff007f, emissiveIntensity: 0.35, metalness: 0.6, roughness: 0.35 }));
    disc.position.y = -0.06; scene.add(disc);
    const group = new THREE.Group(); scene.add(group);
    const loader = new GLTFLoader(); loader.setMeshoptDecoder(MeshoptDecoder);
    let mixer: THREE.AnimationMixer | null = null; let dead = false;
    loader.loadAsync("/models/wonderland/xfactor.glb").then(async g => {
      if (dead) return;
      const r = SkeletonUtils.clone(g.scene) as THREE.Group;
      const box = new THREE.Box3().setFromObject(r); const size = new THREE.Vector3(); box.getSize(size);
      r.scale.setScalar(1.85 / Math.max(0.001, size.y));
      const b2 = new THREE.Box3().setFromObject(r); r.position.y -= b2.min.y;
      group.add(r); mixer = new THREE.AnimationMixer(r);
      const c = g.animations.find(a => a.name === clip) ?? g.animations.find(a => a.name === "Idle") ?? g.animations[0];
      if (c) mixer.clipAction(c).play();
      try {
        const lg = await loader.loadAsync("/models/wonderland/x-shuriken-launcher.glb");
        const socket = r.getObjectByName("WeaponSocket_R");
        if (socket && !dead) { const l = lg.scene; l.scale.setScalar(launcherScale); socket.add(l); }
      } catch { /* launcher optional in viewer */ }
    }).catch(() => {});
    let yaw = 0.35, dragX: number | null = null;
    const down = (e: PointerEvent) => { dragX = e.clientX; };
    const move = (e: PointerEvent) => { if (dragX !== null) { yaw += (e.clientX - dragX) * 0.01; dragX = e.clientX; } };
    const up = () => { dragX = null; };
    el.addEventListener("pointerdown", down); addEventListener("pointermove", move); addEventListener("pointerup", up);
    let raf = 0, last = performance.now();
    const tick = (now: number) => {
      raf = requestAnimationFrame(tick);
      const dt = Math.min(0.05, (now - last) / 1000); last = now;
      const pad = [...navigator.getGamepads?.() ?? []].find(Boolean);
      if (pad) { const p = mapGamepad(pad.axes, pad.buttons); yaw += p.aimX * dt * 2.2; }
      else if (dragX === null) yaw += dt * 0.25;
      group.rotation.y = yaw; disc.rotation.y = -yaw * 0.4;
      mixer?.update(dt); renderer.render(scene, camera);
    };
    raf = requestAnimationFrame(tick);
    return () => { dead = true; cancelAnimationFrame(raf);
      el.removeEventListener("pointerdown", down); removeEventListener("pointermove", move); removeEventListener("pointerup", up);
      renderer.dispose(); renderer.domElement.remove(); };
  }, [clip, launcherScale, height]);
  return <div>
    <div ref={mount} style={{ height, touchAction: "pan-y", cursor: "grab" }} aria-label={label ?? "xFactor"} />
    {label && <p style={{ margin: 2, fontSize: 13, opacity: 0.85 }}>{label}</p>}
  </div>;
}
