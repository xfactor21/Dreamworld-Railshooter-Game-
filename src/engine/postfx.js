import * as THREE from 'three';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { SMAAPass } from 'three/addons/postprocessing/SMAAPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';

/**
 * Shared post-processing + quality governor for the three renderers
 * (rail engine.js, quest hub explore.js, mirror hallway hub.js).
 *
 * Pipeline: RenderPass -> UnrealBloomPass (half-res internally) -> SMAAPass
 * -> OutputPass (applies ACES tone mapping + sRGB). ACES is set on the
 * renderer so the direct-render fallback path is graded identically.
 *
 * Quality governor (one-way latch per session, logged): if the frame-time
 * EMA stays slow, step down 2 -> 1 -> 0:
 *   2 = full (bloom + SMAA + shadows)
 *   1 = bloom off (SMAA + shadows stay)
 *   0 = composer bypassed, direct render, shadow light off
 * The rail owns its pixel-ratio governor already, so this helper only
 * touches pixel ratio when `managePixelRatio` is set (hub + hallway).
 */
export class PostFX {
  constructor(renderer, scene, camera, { shadowLight = null, managePixelRatio = false } = {}) {
    this.renderer = renderer; this.scene = scene; this.camera = camera;
    this.shadowLight = shadowLight; this.managePixelRatio = managePixelRatio;
    this.level = 2; this._ema = 16; this._slowFor = 0; this._last = 0; this._warmup = 30;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.12;
    renderer.shadowMap.enabled = true;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    if (shadowLight) shadowLight.castShadow = true;
    const size = renderer.getDrawingBufferSize(new THREE.Vector2());
    // Metals need something to reflect: a tiny procedural environment so brass/steel
    // read as metal instead of black (no env map + metalness 0.9 = black). Kept dim
    // (0.3) so it lifts metals without flattening the dark moody look.
    const pmrem = new THREE.PMREMGenerator(renderer);
    scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
    scene.environmentIntensity = 0.3;
    pmrem.dispose();

    this.composer = new EffectComposer(renderer);
    this.composer.addPass(new RenderPass(scene, camera));
    this.bloom = new UnrealBloomPass(new THREE.Vector2(size.x, size.y), 0.55, 0.5, 0.55);
    this.composer.addPass(this.bloom);
    this.smaa = new SMAAPass(size.x, size.y);
    this.composer.addPass(this.smaa);
    this.composer.addPass(new OutputPass());
  }
  setSize(w, h) { this.composer.setSize(w, h); }
  _stepDown() {
    this.level -= 1;
    if (this.level === 1) { this.bloom.enabled = false; }
    if (this.level === 0) {
      if (this.shadowLight) this.shadowLight.castShadow = false;
      if (this.managePixelRatio) { this.renderer.setPixelRatio(1); this.composer.setPixelRatio(1); }
    }
    // eslint-disable-next-line no-console
    console.info(`[PostFX] quality stepped down to level ${this.level}`);
  }
  render(paused = false) {
    const now = performance.now();
    if (!paused && this._last) {
      const dt = Math.min(now - this._last, 100);
      if (this._warmup > 0) this._warmup -= 1;
      else {
        this._ema += (dt - this._ema) * 0.05;
        if (this._ema > 26) { this._slowFor += dt; if (this._slowFor > 2000 && this.level > 0) { this._stepDown(); this._slowFor = 0; } }
        else this._slowFor = 0;
      }
    }
    this._last = now;
    if (this.level === 0) this.renderer.render(this.scene, this.camera);
    else this.composer.render();
  }
  dispose() { try { this.composer.dispose(); } catch (e) { /* already gone */ } }
}
