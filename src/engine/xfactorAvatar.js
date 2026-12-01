import * as THREE from 'three';
import xfactorB64 from '../assets/xfactor.glb.b64?raw';

/**
 * xFactor player character — the real model, rigged + animated procedurally.
 *
 * SOURCE MODEL: XERO_Better_Looking_3_vpzm.glb (Chris's "xFactor" model).
 * It is a STATIC, UNRIGGED glTF: 14 named meshes, no skins, no animation
 * clips. There is no skeleton to drive, so this module builds a hierarchical
 * procedural rig out of the named parts instead: pivot groups are computed
 * from each part's bounding box (neck, shoulders, hips, eye/mouth centers)
 * and the parts are re-parented under them, so walk/idle/turn/shoot poses
 * are real transforms of the real meshes — never a faked or substituted mesh.
 *
 * ASSET STORAGE: the repo's push route accepts UTF-8 files only, so the
 * binary .glb is stored as base64 text in src/assets/xfactor.glb.b64
 * (regenerate with: base64 -w 76 <model.glb> > src/assets/xfactor.glb.b64).
 * It is decoded at runtime and parsed with GLTFLoader.parse — the model
 * inside is the real file, not a placeholder. The vite single-file build
 * inlines the base64 string, so the shipped dist/index.html stays one
 * self-contained file for itch.io.
 *
 * MODEL FACTS (measured from the file, model space, faces +Z):
 *   height ~2.07 (feet y=-0.70 … ear tips y=1.37) — scaled to 2.3 in-game
 *   eyes/mouth at +Z; HoloCube floats in front of the chest
 *   BodyMat purple, EyeMat cyan emissive, MouthMat dark purple,
 *   CubeMat transparent cyan.
 */

const PART_NAMES = ['Body', 'Head', 'Ear_L', 'Ear_R', 'Eye_L', 'Eye_R', 'Mouth', 'Arm_L', 'Arm_R', 'Hand_L', 'Hand_R', 'Leg_L', 'Leg_R', 'HoloCube'];

export function decodeBase64ToArrayBuffer(b64) {
  const clean = String(b64 || '').replace(/\s+/g, '');
  const bin = atob(clean);
  const bytes = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
  return bytes.buffer;
}

let gltfPromise = null;
/** Parse the bundled GLB once (cached). Rejects if the asset is corrupt. */
export function loadXFactorGltf(b64 = xfactorB64) {
  if (!gltfPromise) {
    gltfPromise = (async () => {
      const { GLTFLoader } = await import('three/addons/loaders/GLTFLoader.js');
      const buf = decodeBase64ToArrayBuffer(b64);
      return await new GLTFLoader().parseAsync(buf, '');
    })().catch((e) => { gltfPromise = null; throw e; });
  }
  return gltfPromise;
}

/** Wrap a mesh in a pivot group at `point` (model space). The mesh keeps its world position. */
function pivotGroup(mesh, point) {
  const g = new THREE.Group();
  g.position.copy(point);
  mesh.position.sub(point);
  g.add(mesh);
  return g;
}

/** Wrap a mesh in a group at the center of its own bounding box (for scale-about-center, e.g. blinks). */
function centerGroup(mesh) {
  mesh.geometry.computeBoundingBox();
  const c = mesh.geometry.boundingBox.getCenter(new THREE.Vector3());
  const g = new THREE.Group();
  g.position.copy(c);
  mesh.position.sub(c);
  g.add(mesh);
  return g;
}

function boxOf(mesh) {
  mesh.geometry.computeBoundingBox();
  return mesh.geometry.boundingBox;
}

/**
 * Build one independent rig instance from the parsed GLB (deep-cloned
 * geometry/material, so scenes can dispose it safely). Returns
 * { group, update, dispose }. `height` is the in-game height in units.
 */
export async function buildXFactorRig({ height = 2.3 } = {}) {
  const gltf = await loadXFactorGltf();
  const clone = gltf.scene.clone(true);
  const byName = {};
  clone.traverse((o) => {
    if (!o.isMesh) return;
    o.geometry = o.geometry.clone();
    o.material = Array.isArray(o.material) ? o.material.map((m) => m.clone()) : o.material.clone();
    byName[o.name] = o;
  });
  const missing = PART_NAMES.filter((n) => !byName[n]);
  if (missing.length) throw new Error(`xFactor model is missing parts: ${missing.join(', ')}`);

  // Overall size (model space) — feet at min.y, ear tips at max.y.
  const all = new THREE.Box3();
  PART_NAMES.forEach((n) => all.expandByObject(byName[n]));
  const modelHeight = Math.max(all.max.y - all.min.y, 1e-6);
  const k = height / modelHeight;

  const headBox = boxOf(byName.Head), armLBox = boxOf(byName.Arm_L), armRBox = boxOf(byName.Arm_R);
  const legLBox = boxOf(byName.Leg_L), legRBox = boxOf(byName.Leg_R);
  const headC = headBox.getCenter(new THREE.Vector3());
  const neck = new THREE.Vector3(headC.x, headBox.min.y, headC.z);
  const armLC = armLBox.getCenter(new THREE.Vector3());
  const shoulderL = new THREE.Vector3(armLC.x, armLBox.max.y, armLC.z);
  const armRC = armRBox.getCenter(new THREE.Vector3());
  const shoulderR = new THREE.Vector3(armRC.x, armRBox.max.y, armRC.z);
  const legLC = legLBox.getCenter(new THREE.Vector3());
  const hipL = new THREE.Vector3(legLC.x, legLBox.max.y, legLC.z);
  const legRC = legRBox.getCenter(new THREE.Vector3());
  const hipR = new THREE.Vector3(legRC.x, legRBox.max.y, legRC.z);

  const root = new THREE.Group();
  root.name = 'XFactorRig';
  const inner = new THREE.Group();
  inner.scale.setScalar(k);
  inner.position.y = -all.min.y * k; // feet on the ground
  root.add(inner);

  const body = new THREE.Group(); // bob + lean live here; everything hangs off it
  inner.add(body);
  body.add(byName.Body, byName.HoloCube);

  const head = pivotGroup(byName.Head, neck);
  const eyeL = centerGroup(byName.Eye_L), eyeR = centerGroup(byName.Eye_R), mouth = centerGroup(byName.Mouth);
  const eyeLBase = eyeL.position.clone(), eyeRBase = eyeR.position.clone();
  head.add(eyeL, eyeR, mouth, byName.Ear_L, byName.Ear_R);
  // Ears/mouth were re-parented under head: shift them into head space.
  [byName.Ear_L, byName.Ear_R].forEach((m) => m.position.sub(neck));
  eyeL.position.copy(eyeLBase).sub(neck);
  eyeR.position.copy(eyeRBase).sub(neck);
  mouth.position.sub(neck);
  body.add(head);

  const armL = pivotGroup(byName.Arm_L, shoulderL);
  armL.add(byName.Hand_L); byName.Hand_L.position.sub(shoulderL);
  const armR = pivotGroup(byName.Arm_R, shoulderR);
  armR.add(byName.Hand_R); byName.Hand_R.position.sub(shoulderR);
  body.add(armL, armR);

  const legL = pivotGroup(byName.Leg_L, hipL);
  const legR = pivotGroup(byName.Leg_R, hipR);
  body.add(legL, legR);

  const cube = byName.HoloCube;
  const cubeBaseY = cube.position.y;

  // --- animation state (all targets eased, so nothing pops) ---
  const damp = THREE.MathUtils.damp, clamp = THREE.MathUtils.clamp;
  let phase = 0, nextBlink = 2.5, blinkUntil = 0;
  const cur = { legL: 0, legR: 0, armL: 0, armR: 0, bob: 0, lean: 0, bodyPitch: 0, headYaw: 0, headPitch: 0, eye: 1, mouth: 1 };

  /**
   * Drive the rig for one frame.
   * state: { dt, time, moving, speed 0..1, turnRate rad/s, lastShotAt ms epoch|null, seated }
   */
  function update(dt, state = {}) {
    const { time = 0, moving = false, speed = 0, turnRate = 0, lastShotAt = null, seated = false } = state;
    const s = clamp(speed, 0, 1);
    const shooting = lastShotAt != null && (performance.now() - lastShotAt) < 300;
    if (time > nextBlink) { blinkUntil = time + 0.12; nextBlink = time + 2.2 + Math.random() * 2.5; }
    const blinking = time < blinkUntil;

    let legSwing = 0, armSwing = 0, bobT = Math.sin(time * 1.6) * 0.012, leanT = 0, pitchT = 0;
    let headYawT = Math.sin(time * 0.45) * 0.3, headPitchT = Math.sin(time * 0.3) * 0.06;
    let armLT = 0.06, armRT = 0.06, legLT = 0, legRT = 0, mouthT = 1;
    if (seated) {
      legLT = -1.25; legRT = -1.25; armLT = -0.55; armRT = -0.55; pitchT = 0.1;
      headYawT = Math.sin(time * 0.4) * 0.2;
    } else if (moving) {
      phase += dt * (7 + 5 * s);
      legSwing = Math.sin(phase) * 0.5 * (0.4 + 0.6 * s);
      armSwing = Math.sin(phase) * 0.4 * (0.4 + 0.6 * s);
      legLT = legSwing; legRT = -legSwing; armLT = -armSwing; armRT = armSwing;
      bobT = Math.abs(Math.cos(phase)) * 0.06; pitchT = 0.05;
      headYawT = 0; headPitchT = 0;
    }
    if (shooting) { armRT = -1.25; mouthT = 1.7; pitchT -= 0.05; }
    leanT = clamp(-turnRate * 0.35, -0.22, 0.22);

    const L = 12; // easing rate
    cur.legL = damp(cur.legL, legLT, L, dt); cur.legR = damp(cur.legR, legRT, L, dt);
    cur.armL = damp(cur.armL, armLT, L, dt); cur.armR = damp(cur.armR, armRT, L, dt);
    cur.bob = damp(cur.bob, bobT, L, dt); cur.lean = damp(cur.lean, leanT, 8, dt);
    cur.bodyPitch = damp(cur.bodyPitch, pitchT, L, dt);
    cur.headYaw = damp(cur.headYaw, headYawT, 6, dt); cur.headPitch = damp(cur.headPitch, headPitchT, 6, dt);
    cur.eye = damp(cur.eye, blinking ? 0.08 : 1, 30, dt);
    cur.mouth = damp(cur.mouth, mouthT, 14, dt);

    legL.rotation.x = cur.legL; legR.rotation.x = cur.legR;
    armL.rotation.x = cur.armL; armR.rotation.x = cur.armR;
    body.position.y = cur.bob; body.rotation.z = cur.lean; body.rotation.x = cur.bodyPitch;
    head.rotation.y = cur.headYaw; head.rotation.x = cur.headPitch;
    eyeL.scale.y = cur.eye; eyeR.scale.y = cur.eye; mouth.scale.y = cur.mouth;

    cube.rotation.y += dt * 1.5;
    cube.rotation.x = Math.sin(time * 0.7) * 0.15;
    cube.position.y = cubeBaseY + Math.sin(time * 2.1) * 0.05;
  }

  function dispose() {
    root.traverse((o) => {
      if (o.geometry) o.geometry.dispose();
      if (o.material) (Array.isArray(o.material) ? o.material : [o.material]).forEach((m) => m.dispose());
    });
  }

  // Joints are exposed so game code (and tests) can read/drive poses directly.
  const joints = { head, armL, armR, legL, legR, eyeL, eyeR, mouth, cube, body };
  return { group: root, update, dispose, joints };
}
