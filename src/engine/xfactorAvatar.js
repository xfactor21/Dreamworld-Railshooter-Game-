// xFactor character — the hooded-kid GLB (xFactor_3D_Faces_7_oyc2.glb), rigged
// procedurally on the model's OWN pivot nodes.
//
// The model has no animation clips, skins or morph targets, so every motion
// below (walk, idle, lean, shoot reaction, seated fold) is driven from live
// game state. Hard rule learned from the XERO attempt: NO mesh is ever
// re-parented and no pivot is ever moved. The GLB hierarchy is used exactly
// as exported; animation is applied only as quaternion deltas composed onto
// each pivot's base orientation (the pivots carry real positions in their
// matrices — neck at y=0.67, hips at y=0.40 — so rotating them rotates the
// limb around its real joint).
import * as THREE from 'three';
import glbB64 from '../assets/xfactor.glb.b64?raw';

function b64ToArrayBuffer(b64) {
  if (typeof Buffer !== 'undefined') {
    const b = Buffer.from(b64, 'base64');
    return b.buffer.slice(b.byteOffset, b.byteOffset + b.byteLength);
  }
  const bin = atob(b64);
  const bytes = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
  return bytes.buffer;
}

/** Parse the embedded GLB. Returns the raw GLTFLoader result. */
export async function loadXFactorGltf() {
  const { GLTFLoader } = await import('three/addons/loaders/GLTFLoader.js');
  return new GLTFLoader().parseAsync(b64ToArrayBuffer(glbB64), '');
}

const _e = new THREE.Euler();
const _q = new THREE.Quaternion();
const _v = new THREE.Vector3();
const _clamp = (v, lo, hi) => Math.min(hi, Math.max(lo, v));
const _damp = (cur, target, rate, dt) => cur + (target - cur) * (1 - Math.exp(-rate * dt));

/**
 * Build a rigged xFactor avatar scaled to `height` (default 2.3 units) with
 * its feet on y=0, facing +Z. Returns { group, joints, update, dispose }.
 * `joints` exposes the meshes/pivots the game drives: face, maskFace, neck,
 * shoulderL/R, elbowL/R, hipL/R, kneeL/R, torso (also as body), armR, legL.
 */
export async function buildXFactorRig({ height = 2.3 } = {}) {
  const gltf = await loadXFactorGltf();
  const scene = gltf.scene;

  // Scale to the target height and drop the feet onto y=0. The wrapper
  // carries the scale; the scene itself is only shifted, never re-parented.
  const box = new THREE.Box3().setFromObject(scene);
  const size = box.getSize(new THREE.Vector3());
  const k = height / Math.max(size.y, 1e-6);
  const wrap = new THREE.Group();
  wrap.scale.setScalar(k);
  scene.position.y = -box.min.y;
  wrap.add(scene);
  const group = new THREE.Group();
  group.add(wrap);

  const find = (name) => group.getObjectByName(name);
  const PIVOTS = ['pivot_neck', 'pivot_shoulder_L', 'pivot_shoulder_R', 'pivot_elbow_L', 'pivot_elbow_R', 'pivot_hip_L', 'pivot_hip_R', 'pivot_knee_L', 'pivot_knee_R', 'pivot_torso'];
  const pivots = {};
  for (const name of PIVOTS) {
    const obj = find(name);
    if (obj) pivots[name] = { obj, base: obj.quaternion.clone() };
  }
  const face = find('face');
  const maskFace = find('mask_face');
  const faceGlowBase = face && face.material && typeof face.material.emissiveIntensity === 'number' ? face.material.emissiveIntensity : 1.6;

  // Compose a delta rotation (local axes) onto a pivot's base orientation.
  const applyPivot = (p, rx, ry, rz) => {
    if (!p) return;
    _e.set(rx, ry, rz);
    _q.setFromEuler(_e);
    p.obj.quaternion.copy(p.base).multiply(_q);
  };

  let phase = 0;
  let moveBlend = 0;
  let headYaw = 0;
  let headPitch = 0;
  let lean = 0;
  let seatedBlend = 0;
  // Shoot reaction is a state machine, not a wall-clock envelope: the caller
  // re-stamps lastShotAt on every frame while a shot is fresh, so the raise
  // attacks while a recent shot is signalled and decays after (~370 ms total).
  let shootRaise = 0;

  const rig = {
    group,
    gltf,
    disposed: false,
    joints: {
      face,
      maskFace,
      neck: pivots.pivot_neck ? pivots.pivot_neck.obj : null,
      head: find('head'),
      shoulderL: pivots.pivot_shoulder_L ? pivots.pivot_shoulder_L.obj : null,
      shoulderR: pivots.pivot_shoulder_R ? pivots.pivot_shoulder_R.obj : null,
      elbowL: pivots.pivot_elbow_L ? pivots.pivot_elbow_L.obj : null,
      elbowR: pivots.pivot_elbow_R ? pivots.pivot_elbow_R.obj : null,
      hipL: pivots.pivot_hip_L ? pivots.pivot_hip_L.obj : null,
      hipR: pivots.pivot_hip_R ? pivots.pivot_hip_R.obj : null,
      kneeL: pivots.pivot_knee_L ? pivots.pivot_knee_L.obj : null,
      kneeR: pivots.pivot_knee_R ? pivots.pivot_knee_R.obj : null,
      torso: pivots.pivot_torso ? pivots.pivot_torso.obj : null,
      body: pivots.pivot_torso ? pivots.pivot_torso.obj : null,
      armR: pivots.pivot_shoulder_R ? pivots.pivot_shoulder_R.obj : null,
      legL: pivots.pivot_hip_L ? pivots.pivot_hip_L.obj : null,
    },
    /**
     * Drive the rig from live game state.
     * state: { time (s), moving, speed (1 = walk), turnRate (rad/s, + = turning
     *   left), seated, lastShotAt (performance.now() ms of the last shot) }
     */
    update(dt = 0.016, state = {}) {
      if (rig.disposed) return;
      const t = typeof state.time === 'number' ? state.time : (rig._t = (rig._t || 0) + dt);
      const moving = !!state.moving;
      const speed = typeof state.speed === 'number' ? state.speed : (moving ? 1 : 0);
      const turnRate = typeof state.turnRate === 'number' ? state.turnRate : 0;
      const seated = !!state.seated;

      moveBlend = _damp(moveBlend, moving ? 1 : 0, 8, dt);
      seatedBlend = _damp(seatedBlend, seated ? 1 : 0, 5, dt);
      phase += dt * 11 * Math.max(0.25, speed) * moveBlend;

      const s = Math.sin(phase);
      const s2 = Math.sin(phase + Math.PI);
      const swing = 0.5 * moveBlend;

      // Shoot reaction: right arm raises + face glow pulses while a recent
      // shot is signalled (attack ~120 ms, decay ~250 ms).
      if (state.lastShotAt && performance.now() - state.lastShotAt < 350) {
        shootRaise = Math.min(1, shootRaise + dt / 0.12);
      } else {
        shootRaise = Math.max(0, shootRaise - dt / 0.25);
      }

      // Legs: forward swing is negative rotation.x (character faces +Z).
      // Seated folds the thighs forward ~1.25 rad with the shins dropped.
      applyPivot(pivots.pivot_hip_L, -swing * s - 1.25 * seatedBlend, 0, 0);
      applyPivot(pivots.pivot_hip_R, -swing * s2 - 1.25 * seatedBlend, 0, 0);
      applyPivot(pivots.pivot_knee_L, 0.6 * moveBlend * Math.max(0, s) + 1.05 * seatedBlend, 0, 0);
      applyPivot(pivots.pivot_knee_R, 0.6 * moveBlend * Math.max(0, s2) + 1.05 * seatedBlend, 0, 0);

      // Arms swing counter-phase to the same-side leg; right arm lifts on shoot.
      applyPivot(pivots.pivot_shoulder_L, 0.35 * moveBlend * s, 0, 0);
      applyPivot(pivots.pivot_shoulder_R, 0.35 * moveBlend * s2 - 1.1 * shootRaise, 0, 0);
      applyPivot(pivots.pivot_elbow_L, -0.3 * moveBlend, 0, 0);
      applyPivot(pivots.pivot_elbow_R, -0.3 * moveBlend - 0.35 * shootRaise, 0, 0);

      // Head: slow look-around while idle, forward while moving.
      const targetYaw = moving ? 0 : 0.45 * Math.sin(t * 0.45) + 0.2 * Math.sin(t * 0.83 + 1.3);
      const targetPitch = moving ? 0 : 0.08 * Math.sin(t * 0.6 + 0.5);
      headYaw = _damp(headYaw, targetYaw, 3, dt);
      headPitch = _damp(headPitch, targetPitch, 3, dt);
      applyPivot(pivots.pivot_neck, headPitch, headYaw, 0);

      // Torso: gentle breathing + lean into turns.
      lean = _damp(lean, -0.22 * _clamp(turnRate, -1.5, 1.5), 6, dt);
      applyPivot(pivots.pivot_torso, 0.02 * Math.sin(t * 1.5) + 0.06 * seatedBlend, 0, lean);

      // Walk bob on the outer group (never below the ground).
      group.position.y = moveBlend * Math.abs(Math.sin(phase)) * 0.06;

      // Face glow pulse on shoot.
      if (face && face.material && typeof face.material.emissiveIntensity === 'number') {
        face.material.emissiveIntensity = faceGlowBase * (1 + 1.2 * shootRaise);
      }
    },
    dispose() {
      rig.disposed = true;
      group.traverse((o) => {
        if (o.geometry) o.geometry.dispose();
        if (o.material) (Array.isArray(o.material) ? o.material : [o.material]).forEach((m) => { if (m.map) m.map.dispose(); m.dispose(); });
      });
    },
  };
  return rig;
}
