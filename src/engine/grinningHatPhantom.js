// Grinning Hat Phantom — Chris's Cheshire Cat + Mad Hatter enemy (Dec 6, 2026).
// BUILD 0.07: replaces the procedural CHESHIRE CAT floating face on level 1
// (Burrow Floor). The GLB is embedded as base64 (grinning-hat-phantom.glb.b64)
// so it ships inside the single-file build, like the xFactor avatar GLB.
// The model is skinned (JOINTS_0/WEIGHTS_0), so clones MUST go through
// SkeletonUtils.clone — a plain .clone() would break the skinning.
// The GLB has Idle / Walk / Attack / Hit / Death clips; the engine does not
// drive enemy animations (procedural enemies are static too), so no mixer is
// created here — the clips are available for a future animation pass.
// The model faces +Z (projectile_origin sits at +Z); the engine's face:true
// lookAt keeps it turned toward the player.
import * as THREE from 'three';
import glbB64 from '../assets/grinning-hat-phantom.glb.b64?raw';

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

// Target height in world units. The procedural Cheshire spans ~6.8u tall;
// the GLB is ~1.6u tall, so this scales it to a comparable presence while
// staying inside the sniper hitbox (r 3.2).
const TARGET_HEIGHT = 5.5;

let _promise = null;
let _scene = null;
let _size = null;
let _center = null;
let _clone = null;

/** Parse the embedded GLB once and cache the scene + bounding box. Safe to call at app launch; resolves to the scene or null on failure. */
export function preloadGrinningHatPhantom() {
  if (!_promise) {
    _promise = (async () => {
      const [{ GLTFLoader }, skel] = await Promise.all([
        import('three/addons/loaders/GLTFLoader.js'),
        import('three/addons/utils/SkeletonUtils.js'),
      ]);
      _clone = skel.clone;
      const gltf = await new GLTFLoader().parseAsync(b64ToArrayBuffer(glbB64), '');
      _scene = gltf.scene;
      const box = new THREE.Box3().setFromObject(_scene);
      _size = box.getSize(new THREE.Vector3());
      _center = box.getCenter(new THREE.Vector3());
      return _scene;
    })().catch((e) => {
      console.warn('Grinning Hat Phantom GLB failed to load', e);
      _promise = null;
      return null;
    });
  }
  return _promise;
}

/** True once the GLB has parsed and a build can be served. */
export function isGrinningHatPhantomReady() {
  return !!_scene;
}

/**
 * Clone the phantom, scaled to TARGET_HEIGHT and centered on its bounding-box
 * center (so it floats the way the procedural face did). Returns null if the
 * GLB has not loaded yet — callers fall back to the procedural build.
 */
export function buildGrinningHatPhantom() {
  if (!_scene || !_clone || !_size || !_center) return null;
  const c = _clone(_scene);
  c.position.sub(_center);
  const inner = new THREE.Group();
  inner.add(c);
  inner.scale.setScalar(TARGET_HEIGHT / Math.max(_size.y, 1e-6));
  const wrap = new THREE.Group();
  wrap.add(inner);
  return wrap;
}
