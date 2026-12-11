import * as THREE from 'three';
import { TextureFactory } from './textures.js';
import { PBRGenerator } from './pbr.js';
import { SpatialAudioEngine } from './audio.js';
import { InstancedParticleSystem } from './particles.js';
import { PhysicsBody3D, PhysicsWorld3D } from './physics.js';
import { UniversalLocomotionController } from './locomotion.js';
import { GENERIC_ENEMIES } from './presets/generic.js';
import { CONTROL_SCHEMES, registerControlScheme } from './controls.js';
import { BEHAVIORS, registerBehavior } from './behaviors.js';
import { Narrator } from './narrator.js';
import { ABILITIES, registerAbility } from './abilities.js';
import { buildCartParts } from './cart.js';
import { railSpeedMult, railRampRate, railBank, railShieldCharges } from './cartCustom.js';
import { TRACKS, registerTrack } from './tracks.js';
import { SHOTS, PROJECTILES, registerShot, registerProjectile } from './shots.js';
import { PostFX } from './postfx.js';
import { applyDifficultyToConfig } from './difficulty.js';

// Enemy roles (ring color on each enemy tells you its role)
export const ARCH={
  // BUILD 0.12 — Chaos Coins (design §3.1): kills pay COINS, not score.
  // shooter 1, diver 1, sniper 2, tank 3 (x combo, capped at 4x), boss 20.
  // The HUD already labels this number CHAOS. There is no separate score.
  shooter:{shot:'single',hp:1,cd:5.5,dmg:8,col:0xff3366,coins:1,r:3.2,mass:2,drag:3},
  diver:{hp:0.5,cd:99,dmg:12,col:0xff8800,coins:1,r:2.6,mass:1,drag:1.6},
  sniper:{shot:'single',hp:1,cd:6.0,dmg:14,col:0xffee00,coins:2,r:3.2,mass:2,drag:3}, // BUILD 0.12 (playtest §1.3): cd 7.5 -> 6.0s
  tank:{shot:'spread3',hp:2.6,cd:6.5,dmg:8,col:0x33ff66,coins:3,r:4.4,mass:5,drag:4}
};
// Weapon tier per world: more barrels, damage, splash, piercing, homing
export const WEAPONS={
  1:{projectile:'star',shots:[0],dmg:1,speed:87,splash:0,pierce:0,homing:0,cd:0.16},
  2:{projectile:'bolt',shots:[-0.05,0.05],dmg:1,speed:99,splash:0,pierce:0,homing:0,cd:0.15},
  3:{projectile:'orb',shots:[-0.07,0,0.07],dmg:2,speed:111,splash:7,pierce:0,homing:0,cd:0.14},
  4:{projectile:'star',shots:[-0.08,0,0.08],dmg:2,speed:123,splash:8,pierce:2,homing:3.0,cd:0.11}
};

export const QUALITY={
  low:{pixelRatio:1,landmarks:25,decoys:12,particles:250},
  medium:{pixelRatio:1.5,landmarks:40,decoys:22,particles:450},
  high:{pixelRatio:2,landmarks:55,decoys:34,particles:700}
};
const TUNING={fogDensity:0.021,fogNear:15,fogFar:30,ambient:1.7,enemyCount:36,waveSize:4,hazardEvery:3,wakeLead:0.045,enemyFireScale:1,orbSpeedScale:1,engageRange:40};
const TRACK={kind:'spiral',radius:45,wobble:18,hills:11,height:8,freq:null,rise:90,turns:3.2};
/** Game rules: damage, scoring, combo, healing, finish line. Override per world with config.rules.
 * playerHealth is 100 and regen is a slow 0.5 HP/s trickle, so health climbs
 * back up over a ride instead of only dropping (the Self-Repair upgrade lifts
 * regen to 0.6). No regen means level 1 is unfinishable for most players. */
const RULES={playerHealth:100,damageScale:1,regen:0.5,comboMax:8,comboDecay:6,comboScoring:true,empOnKill:18,empRegen:5,orbShotCoins:0,finishAt:0.985,healOnKill:{tank:12},coins:{},scoring:null};
/** Boss arena rules. */
const BOSS={enabled:true,at:0.9,stallAt:0.87,stallSpeed:0.04,hpBase:22,hpPerDifficulty:6,shot:'boss'};
const AMBUSHES=[{a:0.22,b:0.30},{a:0.42,b:0.49},{a:0.64,b:0.70}];

/** Fill defaults + validate a world config. Safe to call yourself to inspect the final values. */
export function resolveConfig(c={}){
  const toHex=(v,d)=>typeof v==='number'?v:typeof v==='string'?new THREE.Color(v).getHex():d;
  const hex=n=>'#'+n.toString(16).padStart(6,'0');
  const difficulty=c.difficulty??c.id??1;
  const primaryColor=c.primaryColor!=null?c.primaryColor:toHex(c.primaryHex,0xff007f);
  const secondaryColor=c.secondaryColor!=null?c.secondaryColor:toHex(c.secondaryHex,0x00f3ff);
  const enemies=c.enemies||GENERIC_ENEMIES;
  if(!enemies.grunts||!enemies.grunts.length||!enemies.boss) throw new Error('Omni3D: config.enemies needs {grunts:[{name,kind,build}...], boss:{name,build}}');
  const archetypes={}; for(const k of new Set([...Object.keys(ARCH),...Object.keys(c.archetypes||{})])) archetypes[k]={...(ARCH[k]||ARCH.shooter),...((c.archetypes||{})[k]||{})};
  const cfg={...c,id:c.id??difficulty,difficulty,name:c.name||'Untitled World',bossName:c.bossName||enemies.boss.name,
    primaryColor,secondaryColor,primaryHex:c.primaryHex||hex(primaryColor),secondaryHex:c.secondaryHex||hex(secondaryColor),
    fogColor:c.fogColor??0x05010d,baseSpeed:c.baseSpeed??0.0065,enemies,archetypes,
    weapon:{...(WEAPONS[Math.min(4,Math.max(1,difficulty))]),...(c.weapon||{})},
    tuning:{...TUNING,...(QUALITY[c.quality]||QUALITY.high),...(c.tuning||{})},track:{...TRACK,...(c.track||{})},abilities:c.abilities||[],cartParts:c.cartParts||[],sandboxParts:c.sandboxParts||[],rules:{...RULES,...(c.rules||{}),healOnKill:{...RULES.healOnKill,...((c.rules||{}).healOnKill||{})},coins:{...RULES.coins,...((c.rules||{}).coins||{})}},bossRules:{...BOSS,...(c.bossRules||{})},ambushes:c.ambushes||AMBUSHES,unlock:c.unlock||[0,0.30,0.55,0.72],
    settings:c.settings||{invertX:true,invertY:true,sensitivity:1,assist:0.4,muted:false,controlMode:'cinematic',warnings:true}};
  // Difficulty mode (Easy / Medium / Hard — see difficulty.js): scales enemy
  // count / HP / damage / fire rate / orb speed / engage range and the damage
  // the player takes. Medium is the baseline (all multipliers 1.0).
  if(c.difficultyMode) applyDifficultyToConfig(cfg,c.difficultyMode);
  return cfg;
}

export class Omni3DEngine {
  constructor(container,config,callbacks={}){
    this.container=container; this.cfg=resolveConfig(config); this.cb=callbacks; this.listeners={}; this.speedScale=1; this.shieldUntil=0; this.boostUntil=0; this.abilityState={}; this.paused=false; this.timeScale=1; this.plugins=[];
    // Dev mode (testing only — see devmode.js): god / auto-play. Inert unless set.
    this.dev={god:false,autoPlay:false,noAttack:false,...(config.dev||{})}; this._devBossDps=0;
    this.audio=new SpatialAudioEngine(); this.clock=new THREE.Clock(); this.physics=new PhysicsWorld3D({gravity:-22,groundY:-15});
    this.recoilVel=new THREE.Vector3(); this.recoilPos=new THREE.Vector3();
    this.coins=0; this.combo=1; this.maxHealth=this.cfg.rules.playerHealth; this.health=this.maxHealth; this.empCharge=100; this.kills=0; this.shotsFired=0; this.shotsHit=0; this.fps=60;
    this.enemies=[]; this.hazards=[]; this.projectiles=[]; this.enemyOrbs=[]; this.shockwaves=[];
    // Boss outro + level intro cinematic state (see _updateCinematic).
    // outro: null until the boss dies; intro runs for the first ~3s of a level.
    this.outro=null; this.intro={t:0,active:true,dur:3}; this._thirdPerson=false;
    this.on('kill',k=>{ if(k&&k.boss) this._startBossOutro(); });
    this.on('dialogueEnd',d=>{ if(this.outro&&d&&d.id===this.outro.lineId) this._beginOutroFade(); });
    this._initScene(); this._buildWorld(); this._buildPlayerRig(); this._spawnAIGroup(); this._bindInputs(); this._startMainLoop();
    if(this.cfg.story) this.use(new Narrator(this.cfg.story));
  }
  setLocomotionMode(m){ if(this.locomotion){ this.locomotion.setMode(m); this._emitHud(); } }
  setMoveInput(f,s){ if(this.locomotion){ this.locomotion.moveInput.forward=f; this.locomotion.moveInput.strafe=s; } }
  jump(){ if(this.locomotion) this.locomotion.jump(); }

  _initScene(){
    this.audio.init(); this.audio.isMuted=!!(this.cfg.settings&&this.cfg.settings.muted); this.audio.startAmbient();
    this.scene=new THREE.Scene();
    this.scene.background=new THREE.Color(this.cfg.fogColor||0x05010d);
    // Darkness: only the ~15u bubble around the cart is clearly visible; the
    // world fades to near-black beyond it. Linear fog gives a clean cutoff
    // (FogExp2 can't — its falloff is too gentle to fully hide distant
    // enemies). The neon underglow lifts the fog partway while it is ON
    // (see _seeRange / _neonLevel); there is no lantern (scrapped Dec 6,
    // removed entirely in 0.12 — the neon IS the lantern).
    this.scene.fog=new THREE.Fog(this.cfg.fogColor,this.cfg.tuning.fogNear,this.cfg.tuning.fogFar);
    this.camera=new THREE.PerspectiveCamera(74,window.innerWidth/window.innerHeight,0.1,800);
    this.renderer=new THREE.WebGLRenderer({antialias:true,powerPreference:'high-performance'});
    this.renderer.setSize(window.innerWidth,window.innerHeight);
    this.currentPixelRatio=Math.min(window.devicePixelRatio,this.cfg.tuning.pixelRatio);
    this.renderer.setPixelRatio(this.currentPixelRatio);
    this.container.innerHTML=''; this.container.appendChild(this.renderer.domElement);
    this._onResize=()=>{ this.camera.aspect=window.innerWidth/window.innerHeight; this.camera.updateProjectionMatrix(); this.renderer.setSize(window.innerWidth,window.innerHeight); if(this.fx) this.fx.setSize(window.innerWidth,window.innerHeight); };
    window.addEventListener('resize',this._onResize);
    this.scene.add(new THREE.AmbientLight(0xffffff,this.cfg.tuning.ambient));
    this.playerLight=new THREE.PointLight(this.cfg.primaryColor,8.0,60,0); this.scene.add(this.playerLight);
    // One shadow-casting sun. The shadow frustum follows the camera (see tick) so a
    // 1024 map stays sharp over the ~80u around the player instead of the whole rail.
    const sun=new THREE.DirectionalLight(this.cfg.secondaryColor,4.5); sun.position.set(25,50,30);
    sun.shadow.mapSize.set(1024,1024); sun.shadow.camera.left=-40; sun.shadow.camera.right=40; sun.shadow.camera.top=40; sun.shadow.camera.bottom=-40; sun.shadow.camera.near=1; sun.shadow.camera.far=180; sun.shadow.bias=-0.002;
    this.scene.add(sun); this.scene.add(sun.target); this.sun=sun;
    this.fx=new PostFX(this.renderer,this.scene,this.camera,{shadowLight:sun,managePixelRatio:false});
    this.vfx=new InstancedParticleSystem(this.scene,this.cfg.tuning.particles);
  }
  _buildWorld(){
    const TR=this.cfg.track; let pts, closed=true;
    if(this.cfg.trackPoints){ pts=this.cfg.trackPoints.map(p=>p.clone?p.clone():new THREE.Vector3(p[0],p[1],p[2])); closed=this.cfg.trackClosed!==false; }
    else { const g=(TRACKS[TR.kind]||TRACKS.spiral)(TR,this.cfg); pts=g.points; closed=g.closed; }
    this.railCurve=new THREE.CatmullRomCurve3(pts,closed);
    const trackMat=PBRGenerator.createPBRGridMaterial({bg:'#05020a',primary:this.cfg.primaryHex,secondary:this.cfg.secondaryHex,repeatX:90,repeatY:2});
    this.scene.add(new THREE.Mesh(new THREE.TubeGeometry(this.railCurve,400,0.5,8,closed),trackMat));
    const floorMat=PBRGenerator.createPBRGridMaterial({bg:'#0a0616',primary:this.cfg.primaryHex,secondary:this.cfg.secondaryHex,repeatX:42,repeatY:42});
    const floor=new THREE.Mesh(new THREE.PlaneGeometry(550,550),floorMat);
    floor.rotation.x=-Math.PI/2; floor.position.y=-15; floor.receiveShadow=true; this.scene.add(floor);
    this._buildSky(); this._buildRailDust(); this._buildCodeRain();
    this._buildLandmarks();
  }

  _buildPlayerRig(){
    this.locomotion=new UniversalLocomotionController(this.camera,this.railCurve);
    // BUILD 0.05 — equipped Nightmare Town parts (cfg.sandboxParts, dev
    // key only): Turbo/Underglow/Spoiler raise the rail top speed, Exhaust
    // Tips quicken the speed ramp, Racing Tires/Chrome Rims sharpen the
    // banking into turns. No parts equipped = the plain cart (mult 1).
    // BUILD 0.12 — the catalog Neon Underglow (bought with Chaos Coins)
    // grants the same +8% as the sandbox part, but ONLY while it is
    // owned AND switched on (cfg.underglowOwned && cfg.underglowOn),
    // applied once (see railSpeedMult) so the two never stack.
    this.locomotion.baseRailSpeed=this.cfg.baseSpeed*railSpeedMult(this.cfg.sandboxParts,!!(this.cfg.underglowOwned&&this.cfg.underglowOn));
    this.locomotion.rampRate=railRampRate(this.cfg.sandboxParts);
    const bk=railBank(this.cfg.sandboxParts); this.locomotion.bankRate=bk.rate; this.locomotion.bankMax=bk.max;
    this.cockpit=new THREE.Group();
    // Side rails: pink neon only (was pink + cyan), dimmed so they don't read
    // as bright slabs at the frame edges.
    const m1=new THREE.MeshStandardMaterial({color:0x111111,emissive:0xff007f,emissiveIntensity:0.3});
    const m2=new THREE.MeshStandardMaterial({color:0x111111,emissive:0xff007f,emissiveIntensity:0.3});
    const lg=new THREE.Mesh(new THREE.BoxGeometry(0.24,0.24,0.92),m1); lg.position.set(-0.78,-0.45,-1.1);
    const rg=new THREE.Mesh(new THREE.BoxGeometry(0.24,0.24,0.92),m2); rg.position.set(0.78,-0.45,-1.1);
    // Cockpit glow ramp (level-start): every cockpit emissive material + the
    // hand studio lights register here with their full-strength base value;
    // _updateHands scales them 35% -> 100% over the first ~3s of the level.
    this._cockpitGlow=[{mat:m1,base:0.3},{mat:m2,base:0.3}];
    this._levelGlowT=0;
    this.cockpit.add(lg,rg); this.scene.add(this.cockpit); this._buildCart();
    this._buildCockpitFurniture(); this._buildThirdPersonRig();
  }
  // Third-person rig: the SAME cart Ego builds in the hub (buildCartParts with
  // baseCart:true + the current cartParts) with a small procedural chibi Ego
  // seated in it. Synchronous — no GLB load — so it can appear instantly at
  // the level intro and the boss outro. The rig is hidden in normal
  // first-person play and only shown while _updateCinematic drives the
  // chase camera. Front is -Z, matching the cart; the chibi faces -Z too.
  // The cart's wheels bottom out at local y≈-1.85, so the rig rides ~0.55u
  // above the locomotion point (rail tube top) — see _updateCinematic.
  _buildThirdPersonRig(){
    const rig=new THREE.Group();
    rig.add(buildCartParts(this.cfg.cartParts||[],this.cfg.primaryColor,this.cfg.secondaryColor,{baseCart:true,sandboxParts:this.cfg.sandboxParts||[],underglowOwned:!!this.cfg.underglowOwned,underglowOn:!!this.cfg.underglowOn}));
    rig.add(this._buildChibiEgo());
    const lamp=new THREE.PointLight(0xff007f,5,14,1); lamp.position.set(0,1,1); rig.add(lamp);
    rig.visible=false; this.scene.add(rig); this.tpRig=rig;
    this._collectCartGlow(); // rig is built after _buildCart, so re-collect
  }
  // Chibi Ego, same look as the Mirror Hub character (hub.js): big round
  // head, pink/black horizontally striped beanie, two glowing pink X eyes,
  // small dark body with pink-striped arms/legs and a pink X on the chest
  // (smaller one on the back). Built inline here — hub.js does not export
  // its character and explore.js's defaultAvatar is the old visor look.
  // Scaled ~0.62 to sit in the cart; arms angled forward as if holding on.
  _buildChibiEgo(){
    const g=new THREE.Group();
    const dark=new THREE.MeshStandardMaterial({color:0x1b1226,emissive:0x0d0618,emissiveIntensity:0.6,roughness:0.8,metalness:0.1});
    const pinkMat=new THREE.MeshStandardMaterial({color:0xff007f,emissive:0xff007f,emissiveIntensity:1.4,roughness:0.4});
    const blackMat=new THREE.MeshStandardMaterial({color:0x0a0a10,roughness:0.9,metalness:0.05});
    const pinkGlow=new THREE.MeshBasicMaterial({color:0xff007f});
    const makeX=(w,t)=>{ const x=new THREE.Group();
      const b1=new THREE.Mesh(new THREE.BoxGeometry(w,t,0.02),pinkGlow); b1.rotation.z=Math.PI/4;
      const b2=new THREE.Mesh(new THREE.BoxGeometry(w,t,0.02),pinkGlow); b2.rotation.z=-Math.PI/4;
      x.add(b1,b2); return x; };
    for(const sx of [-1,1]){
      const leg=new THREE.Mesh(new THREE.CapsuleGeometry(0.11,0.14,6,12),dark);
      leg.position.set(sx*0.14,0.22,0); g.add(leg);
      const stripe=new THREE.Mesh(new THREE.TorusGeometry(0.115,0.022,8,20),pinkMat);
      stripe.rotation.x=Math.PI/2; stripe.position.set(sx*0.14,0.24,0); g.add(stripe);
      const shoe=new THREE.Mesh(new THREE.SphereGeometry(0.12,14,10),dark);
      shoe.scale.set(1,0.6,1.35); shoe.position.set(sx*0.14,0.07,0.04); g.add(shoe);
    }
    const torso=new THREE.Mesh(new THREE.SphereGeometry(0.34,20,16),dark);
    torso.scale.set(1.05,0.88,0.85); torso.position.y=0.6; g.add(torso);
    const chestX=makeX(0.24,0.05); chestX.position.set(0,0.62,0.29); g.add(chestX);
    const backX=makeX(0.2,0.045); backX.position.set(0,0.62,-0.29); backX.rotation.y=Math.PI; g.add(backX);
    for(const sx of [-1,1]){
      const arm=new THREE.Group(); arm.position.set(sx*0.36,0.62,0); arm.rotation.z=sx*-0.18; arm.rotation.x=-0.8;
      const limb=new THREE.Mesh(new THREE.CapsuleGeometry(0.09,0.16,6,12),dark); arm.add(limb);
      const armStripe=new THREE.Mesh(new THREE.TorusGeometry(0.095,0.02,8,20),pinkMat);
      armStripe.rotation.x=Math.PI/2; armStripe.position.y=-0.02; arm.add(armStripe);
      g.add(arm);
    }
    const head=new THREE.Mesh(new THREE.SphereGeometry(0.42,24,18),dark);
    head.position.y=1.12; g.add(head);
    for(const [y,rTop,rBottom,mat] of [[1.18,0.4,0.425,pinkMat],[1.28,0.36,0.4,blackMat],[1.38,0.3,0.36,pinkMat],[1.47,0.235,0.3,blackMat]]){
      const band=new THREE.Mesh(new THREE.CylinderGeometry(rTop,rBottom,0.11,24),mat);
      band.position.y=y; g.add(band);
    }
    const brim=new THREE.Mesh(new THREE.TorusGeometry(0.43,0.035,10,24),pinkMat);
    brim.rotation.x=Math.PI/2; brim.position.y=1.14; g.add(brim);
    const cap=new THREE.Mesh(new THREE.SphereGeometry(0.235,20,12,0,Math.PI*2,0,Math.PI/2),pinkMat);
    cap.scale.y=0.55; cap.position.y=1.5; g.add(cap);
    for(const sx of [-1,1]){
      const eye=makeX(0.17,0.04);
      eye.position.set(sx*0.16,1.13,0.38); eye.rotation.y=sx*0.35; g.add(eye);
    }
    // Seated in the cart: feet on the plank bed (local y≈-0.88), toward the
    // rear of the bed, facing forward (-Z, so rotate π from the hub's +Z).
    g.scale.setScalar(0.62); g.position.set(0,-0.88,0.35); g.rotation.y=Math.PI;
    return g;
  }
  /** Boss outro: armed the moment the boss dies (kill event, boss:true).
   *  The cart keeps riding; at t=3s the engine emits 'bossOutro' (Narrator
   *  plays the w${n}-outro line); at t=4s the camera cuts to third-person;
   *  when the line ends (dialogueEnd) the screen fades to black over ~1s
   *  and _finish(true) runs the results screen. Safety: if the line never
   *  plays/ends, the fade starts at t=13s and the finish is forced at t=15s,
   *  so the post-boss dead stretch can never exceed ~15s — and normally ends
   *  in ~7s. The outro owns the finish: the normal finishAt check is
   *  guarded while it runs. */
  _startBossOutro(){
    if(this.outro||this.finished) return;
    this.outro={t:0,emitted:false,tp:false,phase:'ride',fade:0,lineId:`w${this.cfg.difficulty}-outro`};
  }
  _beginOutroFade(){
    if(!this.outro||this.outro.phase==='fade'||this.finished) return;
    this.outro.phase='fade'; this.outro.fade=0;
  }
  // Level intro + boss outro cinematic driver. Runs every tick after the
  // locomotion update; when third-person is active it places the rig on the
  // rail and overrides the camera with a chase cam (the locomotion already
  // advanced pathProgress, so the cart is genuinely moving underneath).
  // INTRO (first ~3s of the level): fade in from black (introFade HUD state,
  // App.jsx draws the overlay), chase cam dollies in from ~6.5u to ~4.5u
  // behind the cart, then snaps to first-person. The player cannot take
  // damage during the intro (see _playerHit).
  // OUTRO: first-person ride for 3s, narration at t=3s, third-person ~1s
  // (real time) into the narration, fade to black when the line ends,
  // then finish.
  _updateCinematic(dt){
    let tp=false;
    if(this.intro&&this.intro.active){
      this.intro.t+=dt;
      if(this.intro.t>=this.intro.dur){ this.intro.active=false; }
      else {
        tp=true;
        const k=this.intro.t/this.intro.dur; // 0 -> 1 over the dolly-in
        this._placeThirdPerson(6.5+(4.5-6.5)*k,2.4+(2.2-2.4)*k);
      }
    }
    if(this.outro&&!this.finished){
      const o=this.outro; o.t+=dt;
      if(o.t>=3&&!o.emitted){ o.emitted=true; o.lineStartReal=performance.now(); this._emit('bossOutro'); }
      // Third-person ~1s (REAL time) into the narration. The Narrator's line
      // runs on real-time setTimeout while o.t advances in game time, so on a
      // slow device the line can end before game-time t=4 and third-person
      // would never engage. Real time keeps the ~1s beat at any frame rate.
      if(o.emitted&&performance.now()-(o.lineStartReal||0)>=1000) o.tp=true;
      if(o.tp) tp=true;
      if(o.phase==='fade'){
        o.fade=Math.min(1,o.fade+dt/1.0);
        if(o.fade>=1){ this._finish(true); return; }
      } else if(o.t>=13) this._beginOutroFade();
      if(o.t>=15){ this._finish(true); return; }
      if(o.tp) this._placeThirdPerson(4.5,2.2);
    }
    this._thirdPerson=tp;
    if(this.tpRig) this.tpRig.visible=tp;
  }
  /** Put the rig on the rail at the locomotion position, facing down the
   *  track, and the camera `dist` behind it and `height` above it, looking
   *  at Ego. Bank roll is folded in so the cart leans into turns. */
  _placeThirdPerson(dist,height){
    const loc=this.locomotion, rig=this.tpRig; if(!rig) return;
    rig.position.copy(loc.position); rig.position.y+=0.55;
    const roll=new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0,0,1),loc.bank);
    rig.quaternion.copy(loc.railQuat).multiply(roll);
    const fwd=loc.tangent.clone().normalize();
    this.camera.position.copy(rig.position).addScaledVector(fwd,-dist).add(new THREE.Vector3(0,height,0));
    this._tpLook=this._tpLook||new THREE.Vector3();
    this._tpLook.copy(rig.position).add(new THREE.Vector3(0,0.45,0));
    this.camera.lookAt(this._tpLook);
  }
  // P7: permanent cart hood/front + procedural hands (cockpit furniture, not owned parts).
  // Hands live on layer 1 with their own small studio lights: the pink player
  // light at the camera (decay 0) + bloom used to wash the dark gloves into
  // white/pink blobs. Layer 1 keeps the flood off them, so the glove reads
  // dark with real form, and only the small pink accents glow.
  _buildCockpitFurniture(){
    // Glow rule: ONLY pink neon. NEON is the fixed xFactor pink (#ff007f) — not
    // the world's primary color, so the cart reads pink on every night (N2's
    // primary is cyan, N3's is orange, N4's is violet).
    const NEON=0xff007f;
    const pink=new THREE.MeshStandardMaterial({color:NEON,emissive:NEON,emissiveIntensity:1.2,metalness:0.5,roughness:0.3});
    // Dim glow variants for the hood: full-strength emissive at this range
    // blooms into a white wash that eats the rivets, lamps and panel edges.
    const pinkDim=new THREE.MeshStandardMaterial({color:NEON,emissive:NEON,emissiveIntensity:0.35,metalness:0.5,roughness:0.3});
    const pinkMid=new THREE.MeshStandardMaterial({color:NEON,emissive:NEON,emissiveIntensity:0.6,metalness:0.5,roughness:0.3});
    const steel=new THREE.MeshStandardMaterial({color:0x8a93a8,emissive:0x000000,emissiveIntensity:0,metalness:0.9,roughness:0.35});
    const rivetMat=new THREE.MeshStandardMaterial({color:0xc0c8d8,emissive:0x000000,emissiveIntensity:0,metalness:0.9,roughness:0.3});
    const darkPanel=new THREE.MeshBasicMaterial({color:0x12081c});
    const frameMat=new THREE.MeshBasicMaterial({color:0x2e1f3d});
    // Hood: the SAME cart Ego builds in the hub, seen from the driver's seat.
    // It evolves with this.cfg.cartParts (fixed per night): 0-1 parts it is the
    // crappy wooden-plank front; frame lays a clean deck + neon rails over it;
    // wheels add steel + pink neon hub rings; brake/engine/polish add
    // their own small touches. (The lantern used to hang here — removed
    // in 0.12; the neon IS the lantern.) Layout (panel,
    // rivets, pink X, twin headlamps, bumper, struts) is unchanged.
    // Pulled slightly back/down vs before so less of it sits in frame at level start.
    const parts=this.cfg.cartParts||[]; const has=(p)=>parts.includes(p);
    this._cockpitGlow.push({mat:pink,base:1.2},{mat:pinkDim,base:0.35},{mat:pinkMid,base:0.6});
    const hood=new THREE.Group(); hood.position.set(0,-0.64,-1.38); hood.rotation.x=-0.5;
    // Muted frame behind the panel so the cart front has a readable silhouette.
    const frame=new THREE.Mesh(new THREE.BoxGeometry(2.38,0.42,0.02),frameMat);
    frame.position.set(0,0,-0.015); hood.add(frame);
    const panel=new THREE.Mesh(new THREE.BoxGeometry(2.3,0.34,0.06),darkPanel);
    hood.add(panel);
    // Side wings: the cart front wraps around toward the rails.
    for(const s of [-1,1]){
      const wing=new THREE.Mesh(new THREE.BoxGeometry(0.34,0.30,0.06),new THREE.MeshBasicMaterial({color:0x1a0f24}));
      wing.position.set(s*1.28,0.01,-0.14); wing.rotation.y=s*-0.55; hood.add(wing);
      const edge=new THREE.Mesh(new THREE.BoxGeometry(0.03,0.30,0.02),pinkDim);
      edge.position.set(s*1.44,0.01,-0.28); edge.rotation.y=s*-0.55; hood.add(edge);
      // Strut from the panel end up to the glowing side rail.
      const strut=new THREE.Mesh(new THREE.BoxGeometry(0.05,0.34,0.05),steel);
      strut.position.set(s*1.12,0.22,-0.10); strut.rotation.z=s*-0.7; hood.add(strut);
    }
    const trim=new THREE.Mesh(new THREE.BoxGeometry(2.3,0.025,0.02),pinkDim);
    trim.position.set(0,0.17,0.04); hood.add(trim);
    // Rivets along the top edge of the panel.
    for(let i=0;i<7;i++){
      const r=new THREE.Mesh(new THREE.SphereGeometry(0.028,8,6),rivetMat);
      r.position.set(-0.96+i*0.32,0.115,0.04); hood.add(r);
    }
    // Pink neon X on the panel face, flanked by twin pink headlamps.
    const x1=new THREE.Mesh(new THREE.BoxGeometry(0.22,0.035,0.02),pinkMid);
    x1.position.set(0,-0.01,0.04); x1.rotation.z=0.785; hood.add(x1);
    const x2=new THREE.Mesh(new THREE.BoxGeometry(0.22,0.035,0.02),pinkMid);
    x2.position.set(0,-0.01,0.04); x2.rotation.z=-0.785; hood.add(x2);
    for(const s of [-1,1]){
      const bezel=new THREE.Mesh(new THREE.TorusGeometry(0.055,0.018,8,16),steel);
      bezel.position.set(s*0.82,-0.06,0.04); hood.add(bezel);
      const lamp=new THREE.Mesh(new THREE.SphereGeometry(0.04,10,8),pinkMid);
      lamp.position.set(s*0.82,-0.06,0.045); hood.add(lamp);
    }
    // Bumper bar along the bottom edge (no under-glow — pink neon only).
    const bumper=new THREE.Mesh(new THREE.BoxGeometry(2.0,0.045,0.05),steel);
    bumper.position.set(0,-0.185,0.03); hood.add(bumper);
    // ---- Per-part hood evolution (same cart as the hub, same part names). ----
    const woodMat=(c)=>new THREE.MeshStandardMaterial({color:c,roughness:0.95,metalness:0.05});
    if(!has('frame')){
      // Base cart (0-1 parts): crooked wooden planks nailed over the panel,
      // same tones/tilts as the hub base cart's plank bed.
      const plankTones=[0x4a2f1d,0x5a3a22,0x3d2718,0x54401f,0x452c1a];
      const plankTilt=[-0.02,0.03,-0.01,0.025,-0.02];
      for(let i=0;i<5;i++){
        const pl=new THREE.Mesh(new THREE.BoxGeometry(0.44,0.32,0.015),woodMat(plankTones[i]));
        pl.position.set(-0.88+i*0.44,0,0.035); pl.rotation.z=plankTilt[i]; hood.add(pl);
      }
    } else {
      // Frame: a clean steel deck plate over the rough planks + neon crossbars.
      const deck=new THREE.Mesh(new THREE.BoxGeometry(2.3,0.34,0.02),new THREE.MeshStandardMaterial({color:0x241a30,metalness:0.85,roughness:0.3}));
      deck.position.set(0,0,0.035); hood.add(deck);
      for(const y of [-0.14,0.14]){
        const bar=new THREE.Mesh(new THREE.BoxGeometry(2.3,0.02,0.02),pinkMid);
        bar.position.set(0,y,0.05); hood.add(bar);
      }
    }
    if(has('wheels')){
      // Wheels: steel + pink neon hub rings around the headlamps.
      for(const s of [-1,1]){
        const ring=new THREE.Mesh(new THREE.TorusGeometry(0.075,0.012,8,20),pinkMid);
        ring.position.set(s*0.82,-0.06,0.05); hood.add(ring);
        const hubCap=new THREE.Mesh(new THREE.CylinderGeometry(0.02,0.02,0.02,10),steel);
        hubCap.rotation.x=Math.PI/2; hubCap.position.set(s*0.82,-0.06,0.055); hood.add(hubCap);
      }
    }
    if(has('brake')){
      // Brake: a small lever on the right wing with a pink grip tip.
      const lever=new THREE.Mesh(new THREE.BoxGeometry(0.04,0.22,0.04),steel);
      lever.position.set(1.02,0.20,0.02); lever.rotation.z=-0.5; hood.add(lever);
      const grip=new THREE.Mesh(new THREE.SphereGeometry(0.035,8,6),pinkMid);
      grip.position.set(1.07,0.30,0.02); hood.add(grip);
    }
    if(has('engine')){
      // Engine: twin exhaust pipes with hot pink tips under the bumper.
      for(const x of [-0.5,0.5]){
        const pipe=new THREE.Mesh(new THREE.CylinderGeometry(0.035,0.035,0.12,8),steel);
        pipe.rotation.x=Math.PI/2; pipe.position.set(x,-0.26,0.03); hood.add(pipe);
        const tip=new THREE.Mesh(new THREE.CylinderGeometry(0.04,0.04,0.02,8),pinkMid);
        tip.rotation.x=Math.PI/2; tip.position.set(x,-0.26,0.09); hood.add(tip);
      }
    }
    if(parts.length>=5){
      // Polish tier: pink neon underglow strip under the bumper.
      const pinkGlow=new THREE.MeshStandardMaterial({color:NEON,emissive:NEON,emissiveIntensity:1.1,metalness:0.5,roughness:0.3});
      this._cockpitGlow.push({mat:pinkGlow,base:1.1});
      const glow=new THREE.Mesh(new THREE.BoxGeometry(1.9,0.02,0.02),pinkGlow);
      glow.position.set(0,-0.23,0.03); hood.add(glow);
    }
    this.cockpit.add(hood); this.hood=hood;
    // Hands: dark gloves with real fingers — two-segment curled fingers with
    // knuckles, a two-segment thumb, pink fingertip caps, a glowing cuff ring
    // with a small X, and a forearm sleeve so the hand reads as attached.
    // Raised clear of the dialogue banner (top edge NDC ~-0.47) and scaled to read as hands, not blobs.
    const glove=new THREE.MeshStandardMaterial({color:0x241028,emissive:0x000000,emissiveIntensity:0,roughness:0.55,metalness:0.25});
    const knuckleMat=new THREE.MeshStandardMaterial({color:0x45205a,emissive:0x000000,emissiveIntensity:0,roughness:0.5,metalness:0.3});
    const tipMat=new THREE.MeshStandardMaterial({color:NEON,emissive:NEON,emissiveIntensity:1.0,metalness:0.4,roughness:0.35});
    const mkHand=(side,cuffMat)=>{
      const g=new THREE.Group();
      // Forearm sleeve entering from the bottom corner.
      const sleeve=new THREE.Mesh(new THREE.CylinderGeometry(0.085,0.115,0.30,12),glove);
      sleeve.position.set(-side*0.03,-0.32,0.06); sleeve.rotation.x=0.35; sleeve.rotation.z=side*0.12; g.add(sleeve);
      const palm=new THREE.Mesh(new THREE.SphereGeometry(0.095,14,12),glove); palm.scale.set(1,1.3,0.6); g.add(palm);
      const heel=new THREE.Mesh(new THREE.SphereGeometry(0.07,12,10),glove); heel.scale.set(1,0.7,0.6); heel.position.set(0,-0.10,0.01); g.add(heel);
      // Fingers, inner (index) to outer (pinky): middle longest, pinky shortest.
      // Each finger: knuckle + proximal segment + curled distal segment + pink tip.
      const fingers=[{x:-0.055,len:1.00},{x:-0.019,len:1.12},{x:0.019,len:1.05},{x:0.056,len:0.82}];
      for(const f of fingers){
        const fx=f.x*side, fl=f.len;
        const k=new THREE.Mesh(new THREE.SphereGeometry(0.030,10,8),knuckleMat); k.position.set(fx,0.115,-0.01); g.add(k);
        const prox=new THREE.Mesh(new THREE.CapsuleGeometry(0.026,0.055*fl,4,8),glove);
        prox.position.set(fx,0.155*fl,-0.025); prox.rotation.x=-0.45; g.add(prox);
        const dist=new THREE.Mesh(new THREE.CapsuleGeometry(0.023,0.045*fl,4,8),glove);
        dist.position.set(fx,0.205*fl,-0.075); dist.rotation.x=-1.05; g.add(dist);
        const tip=new THREE.Mesh(new THREE.SphereGeometry(0.021,8,6),tipMat);
        tip.position.set(fx,0.225*fl,-0.115); g.add(tip);
      }
      // Thumb: two segments on the inner side, angled across the palm.
      const tk=new THREE.Mesh(new THREE.SphereGeometry(0.030,10,8),knuckleMat); tk.position.set(-side*0.095,0.01,0.03); g.add(tk);
      const th1=new THREE.Mesh(new THREE.CapsuleGeometry(0.027,0.05,4,8),glove);
      th1.position.set(-side*0.115,0.05,0.05); th1.rotation.z=side*0.9; th1.rotation.x=-0.35; g.add(th1);
      const th2=new THREE.Mesh(new THREE.CapsuleGeometry(0.024,0.04,4,8),glove);
      th2.position.set(-side*0.135,0.095,0.03); th2.rotation.z=side*1.25; th2.rotation.x=-0.7; g.add(th2);
      const thTip=new THREE.Mesh(new THREE.SphereGeometry(0.021,8,6),tipMat);
      thTip.position.set(-side*0.15,0.125,0.01); g.add(thTip);
      // Cuff: dark ring, glowing trim, small X on the outer face.
      const cuff=new THREE.Mesh(new THREE.CylinderGeometry(0.105,0.12,0.09,12),glove); cuff.position.set(0,-0.19,0); g.add(cuff);
      const cuffTrimMat=new THREE.MeshStandardMaterial({color:cuffMat.color,emissive:cuffMat.color,emissiveIntensity:0.7,metalness:0.5,roughness:0.3});
      const cuffTrim=new THREE.Mesh(new THREE.TorusGeometry(0.108,0.012,8,20),cuffTrimMat);
      cuffTrim.position.set(0,-0.145,0); cuffTrim.rotation.x=Math.PI/2; g.add(cuffTrim);
      const cx1=new THREE.Mesh(new THREE.BoxGeometry(0.05,0.012,0.01),tipMat);
      cx1.position.set(side*0.105,-0.19,0); cx1.rotation.z=0.785; cx1.rotation.y=side*Math.PI/2; g.add(cx1);
      const cx2=new THREE.Mesh(new THREE.BoxGeometry(0.05,0.012,0.01),tipMat);
      cx2.position.set(side*0.105,-0.19,0); cx2.rotation.z=-0.785; cx2.rotation.y=side*Math.PI/2; g.add(cx2);
      // Layer 1: only the hands' own studio lights touch these meshes.
      g.traverse((o)=>{ if(o.isMesh) o.layers.set(1); });
      return g;
    };
    this.handL=mkHand(-1,pink); this.handR=mkHand(1,pink);
    this.handL.scale.setScalar(0.66); this.handR.scale.setScalar(0.66);
    this.handL.position.set(-0.34,-0.30,-1.2); this.handL.rotation.set(0.15,0.3,0.1);
    this.handR.position.set(0.34,-0.30,-1.2); this.handR.rotation.set(0.15,-0.3,-0.1);
    this.handL.userData.rest={x:-0.34,y:-0.30,z:-1.2,rx:0.15};
    this.handR.userData.rest={x:0.34,y:-0.30,z:-1.2,rx:0.15};
    this.cockpit.add(this.handL,this.handR);
    this._cockpitGlow.push({mat:tipMat,base:1.0});
    // Steering wheel: wood rim + steel spokes/hub + a pink neon accent ring,
    // in the cart's style, centered low in front of the hood. Shown when the
    // cart has the `wheels` part (collected in the hub before every night's
    // rail, so it is there on Night 1). Without wheels there is no wheel and
    // the left hand keeps its old rest pose.
    const wheel=new THREE.Group(); wheel.position.set(0,-0.40,-1.12);
    const wheelRim=new THREE.Mesh(new THREE.TorusGeometry(0.22,0.026,10,28),woodMat(0x4a2f1d));
    wheel.add(wheelRim);
    const wheelNeon=new THREE.Mesh(new THREE.TorusGeometry(0.22,0.008,6,28),pinkMid);
    wheelNeon.position.z=0.028; wheel.add(wheelNeon);
    const wheelHub=new THREE.Mesh(new THREE.CylinderGeometry(0.05,0.05,0.05,12),steel);
    wheelHub.rotation.x=Math.PI/2; wheel.add(wheelHub);
    const wx1=new THREE.Mesh(new THREE.BoxGeometry(0.06,0.012,0.01),pinkMid);
    wx1.position.z=0.03; wx1.rotation.z=0.785; wheel.add(wx1);
    const wx2=new THREE.Mesh(new THREE.BoxGeometry(0.06,0.012,0.01),pinkMid);
    wx2.position.z=0.03; wx2.rotation.z=-0.785; wheel.add(wx2);
    for(const a of [Math.PI/2,Math.PI*7/6,Math.PI*11/6]){
      const spoke=new THREE.Mesh(new THREE.BoxGeometry(0.03,0.19,0.02),steel);
      spoke.position.set(Math.cos(a)*0.115,Math.sin(a)*0.115,0); spoke.rotation.z=a-Math.PI/2; wheel.add(spoke);
    }
    wheel.visible=has('wheels');
    this.cockpit.add(wheel); this.steeringWheel=wheel;
    if(has('wheels')){
      // Left hand grips the wheel rim at 9 o'clock: parented to the wheel so
      // it turns WITH the wheel. Fingers (+Y in hand space) point toward the
      // hub, curled around the rim.
      wheel.add(this.handL);
      this.handL.position.set(-0.20,0,0.05); this.handL.rotation.set(0.25,0,-1.35);
    }
    // Right hand is hidden at rest — it only appears for the throw dart.
    this.handR.visible=false;
    // Studio lights for the hands (layer 1 only): cool key from above-front
    // for form, faint pink rim from below to tie into the palette.
    this.camera.layers.enable(1);
    const key=new THREE.PointLight(0xdfe6ff,3.0,4,1); key.position.set(0,0.55,-0.5); key.layers.set(1); this.cockpit.add(key);
    const rim=new THREE.PointLight(0xff2e88,1.2,4,1); rim.position.set(0,-0.55,-0.9); rim.layers.set(1); this.cockpit.add(rim);
    this._cockpitKeyLight=key; this._cockpitRimLight=rim;
    // Hand weapon: the equipped X-shuriken, held in the right hand. It appears
    // when a shot is fired, rides the throw, and leaves (hides) at the release
    // — so the hand visibly throws the X. Built from the same projectile as
    // the equipped weapon, hand-sized, X facing the camera so it reads as held.
    const hw=(PROJECTILES[this.cfg.weapon.projectile||'star']||PROJECTILES.star)(this.cfg,this.cfg.difficulty);
    hw.scale.setScalar(0.32); hw.position.set(0,0.16,0.06); hw.rotation.x=Math.PI/2; hw.visible=false;
    hw.traverse((o)=>{ if(o.isMesh) o.layers.set(1); });
    this.handR.add(hw); this.handWeapon=hw;
    this._pendingShot=null; // {target, tier, W} — released at the throw peak
    this.throwT=0; this.THROW_DUR=0.16;
  }
  // Hands + steering + level-start glow ramp.
  // LEFT hand: grips the steering wheel (parented to it) and turns with the
  // track — the wheel rotates with locomotion.bank, which eases, so the turn
  // is slow. No throw sway on the left hand any more.
  // RIGHT hand: hidden at rest. On a throw it appears and darts straight
  // FORWARD (-Z, the throw direction) — no wind-back, no upward arc — a quick
  // ~0.16s punch and return, then hides again. The X leaves the hand at the
  // release (p=0.65). A new throw mid-dart restarts the dart cleanly (throwT
  // is reset by fireBallisticWeapon), so rapid tap-fire (weapon cooldown ~0.16s) works.
  // GLOW RAMP: cockpit neon emissive + hand studio lights ramp 35% -> 100%
  // over the first ~3s of the level so the opening is not washed out.
  _updateHands(dt){
    if(this.throwT>0) this.throwT=Math.max(0,this.throwT-dt);
    const p=this.throwT>0?1-this.throwT/this.THROW_DUR:0;
    // Steering: wheel (+ gripping left hand) turns with the track bank.
    if(this.steeringWheel) this.steeringWheel.rotation.z=-(this.locomotion?this.locomotion.bank:0)*2.2;
    // Right-hand forward dart.
    if(p<=0){
      this.handR.visible=false;
      if(this.handWeapon) this.handWeapon.visible=false;
    } else {
      this.handR.visible=true;
      if(this.handWeapon) this.handWeapon.visible=p<0.65;
      let fwd;
      if(p<0.65){ const t=p/0.65; fwd=0.38*(1-Math.cos(t*Math.PI))/2; } // punch out, straight forward
      else { const t=(p-0.65)/0.35; fwd=0.38*Math.cos(t*Math.PI/2); } // return
      const r=this.handR.userData.rest;
      this.handR.position.set(r.x,r.y,r.z-fwd);
      this.handR.rotation.x=r.rx;
      if(this._pendingShot&&p>=0.65) this._releaseShot(this._pendingShot);
    }
    // Level-start glow ramp (world/fog/lighting untouched).
    this._levelGlowT=Math.min(3,(this._levelGlowT||0)+dt);
    const gk=0.35+0.65*(this._levelGlowT/3);
    for(const e of this._cockpitGlow||[]) e.mat.emissiveIntensity=e.base*gk;
    if(this._cockpitKeyLight) this._cockpitKeyLight.intensity=3.0*gk;
    if(this._cockpitRimLight) this._cockpitRimLight.intensity=1.2*gk;
  }

  // Sky backdrop: a gradient sphere + stars so the rail is never a black void.
  // fog:false — the sky is the farthest thing there is; fogging it would void it again.
  _buildSky(){
    const skyTex=TextureFactory.createSky(this.cfg.primaryHex,this.cfg.secondaryHex,'#'+this.cfg.fogColor.toString(16).padStart(6,'0'));
    const sky=new THREE.Mesh(new THREE.SphereGeometry(380,32,20),new THREE.MeshBasicMaterial({map:skyTex,side:THREE.BackSide,fog:false,depthWrite:false}));
    sky.renderOrder=-10; this.scene.add(sky);
  }
  // Code rain: strings of code falling way off beyond the track, visible
  // through the fog — the Dreamworld's digital under-layer bleeding through
  // the dark. A canvas texture of glyph columns on a ring of tall, faint,
  // additive planes far outside the rail. fog:false so the darkness fog
  // can't swallow them; low opacity + additive blending keeps them a
  // backdrop, never a distraction. One shared canvas, one texture clone
  // per plane so each scrolls at its own speed. 12 planes, 12 draw calls.
  _buildCodeRain(){
    const c=document.createElement('canvas'); c.width=256; c.height=512;
    const x=c.getContext('2d');
    x.clearRect(0,0,256,512);
    const hex=(n)=>'#'+n.toString(16).padStart(6,'0');
    const cols=[hex(this.cfg.primaryColor),hex(this.cfg.secondaryColor)];
    const glyphs='01<>[]{}#=+*xX/\\';
    for(let col=0;col<16;col++){
      let y=Math.random()*512;
      const len=5+((Math.random()*12)|0);
      for(let i=0;i<len;i++){
        const ch=glyphs[(Math.random()*glyphs.length)|0], head=i===0;
        x.font=(head?'bold ':'')+'15px monospace'; x.textBaseline='top';
        x.fillStyle=head?'#ffffff':cols[(Math.random()*cols.length)|0];
        x.globalAlpha=head?0.9:0.28+Math.random()*0.3;
        x.fillText(ch,col*16+2,y);
        y+=16; if(y>512) break;
      }
    }
    x.globalAlpha=1;
    const base=new THREE.CanvasTexture(c);
    base.wrapS=base.wrapT=THREE.RepeatWrapping; base.repeat.set(2,2);
    this._codeRainBase=base;
    this.codeRain=[];
    for(let i=0;i<12;i++){
      const t=base.clone(); t.needsUpdate=true;
      const m=new THREE.MeshBasicMaterial({map:t,transparent:true,opacity:0.3,blending:THREE.AdditiveBlending,depthWrite:false,fog:false,side:THREE.DoubleSide});
      const plane=new THREE.Mesh(new THREE.PlaneGeometry(36+Math.random()*24,80+Math.random()*40),m);
      // Ring around the world centre, 115–170u out: well beyond the rail
      // (radius ~45–63) and the fog edge, facing the track.
      const a=(i/12)*Math.PI*2+Math.random()*0.4, r=115+Math.random()*55;
      plane.position.set(Math.cos(a)*r,-4+Math.random()*44,Math.sin(a)*r);
      plane.lookAt(0,plane.position.y,0);
      plane.renderOrder=-5;
      plane.userData.rainTex=t; plane.userData.rainSpeed=0.015+Math.random()*0.025;
      this.scene.add(plane); this.codeRain.push(plane);
    }
  }
  _buildRailDust(){
    const n=420, pos=new Float32Array(n*3);
    for(let i=0;i<n;i++){ const t=Math.random(), pt=this.railCurve.getPointAt(t); pos[i*3]=pt.x+(Math.random()-0.5)*70; pos[i*3+1]=pt.y+(Math.random()-0.5)*36; pos[i*3+2]=pt.z+(Math.random()-0.5)*70; }
    const g=new THREE.BufferGeometry(); g.setAttribute('position',new THREE.BufferAttribute(pos,3));
    this.railDust=new THREE.Points(g,new THREE.PointsMaterial({color:this.cfg.secondaryColor,size:0.35,transparent:true,opacity:0.5,blending:THREE.AdditiveBlending,depthWrite:false}));
    this.scene.add(this.railDust);
  }

  _buildLandmarks(){
    const style=this.cfg.landmarkStyle||['cards','towers','gears','shards'][(this.cfg.difficulty-1)%4], g=new THREE.Group(), c=this.cfg;
    if(style==='none') return; if(typeof c.landmarks==='function'){ c.landmarks(this); return; }
    // Two shapes per world now (was one ×55): the second shape breaks the repetition.
    const second={cards:'mushrooms',towers:'rings',gears:'clocks',shards:'obelisks'}[style]||'shards';
    const gt=(style==='cards'||style==='gears')?TextureFactory.createMarbleChecker('#07020e',c.primaryHex,c.secondaryHex):TextureFactory.createTechGrid('#02060d',c.primaryHex,c.secondaryHex);
    gt.repeat.set(2,2);
    const cards=[TextureFactory.createPlayingCard('#ff007f'),TextureFactory.createPlayingCard('#00f3ff')];
    const shadowed=(m)=>{ m.traverse((x)=>{ if(x.isMesh&&x.material&&!x.material.transparent) x.castShadow=true; }); return m; };
    // Boss arena anchor: no scenery may sit by the rail at the boss section
    // (the L2 boss used to pop up inside a building). Random landmarks are
    // re-rolled until they clear it.
    const bossAnchor=this._bossAnchorPoint();
    const clearOfBoss=(p)=>p.distanceTo(bossAnchor)>=34;
    for(let i=0;i<c.tuning.landmarks;i++){
      const base=this.railCurve.getPointAt(i/c.tuning.landmarks);
      let off=new THREE.Vector3((Math.random()-0.5)*60,(Math.random()-0.5)*16,(Math.random()-0.5)*60);
      if(off.length()<26) off.setLength(26+Math.random()*10); // keep scenery out of the play corridor
      for(let k=0;k<8&&!clearOfBoss(base.clone().add(off));k++){
        off=new THREE.Vector3((Math.random()-0.5)*60,(Math.random()-0.5)*16,(Math.random()-0.5)*60);
        if(off.length()<26) off.setLength(26+Math.random()*10);
      }
      const st=i%2===0?style:second; let m;
      if(st==='cards') m=new THREE.Mesh(new THREE.BoxGeometry(4.5,6.8,0.25),new THREE.MeshStandardMaterial({map:cards[i%2],roughness:0.25}));
      else if(st==='mushrooms'){ const mg=new THREE.Group(); mg.add(new THREE.Mesh(new THREE.CylinderGeometry(0.9,1.3,4.5,8),new THREE.MeshStandardMaterial({color:0xe8dcc8,roughness:0.7}))); const cap=new THREE.Mesh(new THREE.ConeGeometry(3.4,2.6,12),new THREE.MeshStandardMaterial({color:c.primaryColor,emissive:c.primaryColor,emissiveIntensity:0.5,roughness:0.5})); cap.position.y=3.4; mg.add(cap); m=mg; }
      else if(st==='towers') m=new THREE.Mesh(new THREE.BoxGeometry(4.5,28,4.5),new THREE.MeshStandardMaterial({map:gt,metalness:0.9,roughness:0.15}));
      else if(st==='rings') m=new THREE.Mesh(new THREE.TorusGeometry(3.4,0.35,10,24),new THREE.MeshStandardMaterial({color:c.secondaryColor,emissive:c.secondaryColor,emissiveIntensity:0.6,metalness:0.8,roughness:0.25}));
      else if(st==='gears') m=new THREE.Mesh(new THREE.TorusGeometry(3.2,0.5,10,20),new THREE.MeshStandardMaterial({color:0xffaa00,metalness:0.9,roughness:0.2}));
      else if(st==='clocks'){ const cg=new THREE.Group(); cg.add(new THREE.Mesh(new THREE.CylinderGeometry(2.6,2.6,0.4,24),new THREE.MeshStandardMaterial({color:0x2a1a05,metalness:0.9,roughness:0.3}))); const face=new THREE.Mesh(new THREE.CircleGeometry(2.3,24),new THREE.MeshStandardMaterial({color:0xfff2c9,emissive:0x8a6420,emissiveIntensity:0.4,roughness:0.4})); face.position.z=0.22; cg.add(face); const h1=new THREE.Mesh(new THREE.BoxGeometry(0.18,1.5,0.06),new THREE.MeshStandardMaterial({color:0xff0055,emissive:0xff0055,emissiveIntensity:0.8})); h1.position.set(0,0.6,0.26); const h2=new THREE.Mesh(new THREE.BoxGeometry(0.14,1.1,0.06),new THREE.MeshStandardMaterial({color:0xffaa00,emissive:0xffaa00,emissiveIntensity:0.8})); h2.position.set(0.5,0.2,0.26); h2.rotation.z=-1.1; cg.add(h1,h2); m=cg; }
      else if(st==='obelisks'){ const ob=new THREE.Group(); ob.add(new THREE.Mesh(new THREE.CylinderGeometry(0.8,1.6,9,4),new THREE.MeshStandardMaterial({color:0x12041f,roughness:0.85}))); const tip=new THREE.Mesh(new THREE.OctahedronGeometry(0.7),new THREE.MeshStandardMaterial({color:c.primaryColor,emissive:c.primaryColor,emissiveIntensity:1.0})); tip.position.y=5.2; ob.add(tip); m=ob; }
      else m=new THREE.Mesh(new THREE.OctahedronGeometry(4.5,0),new THREE.MeshStandardMaterial({color:0xb700ff,emissive:0x440088,wireframe:i%2===0}));
      m.position.copy(base).add(off); m.rotation.set(Math.random()*Math.PI,Math.random()*Math.PI,0); g.add(shadowed(m));
    }
    this.scene.add(g);
    // Neon Void shoot-through-buildings: 4 towers planted ON the rail so the
    // track runs straight through them (t 0.25 / 0.38 / 0.5 / 0.68). Each has
    // very noticeable pink cracks (a jagged starburst of glowing fissures on
    // both rail-entry faces plus a pink ring around the rail hole) and a
    // shootable pink crack core floating just outside the entry face.
    // NO explosion: each hit on the core worsens the cracks (stage 0 hairline
    // -> stage 1 spreading fissures -> stage 2 heavy damage) and the 3rd hit
    // finally bores a TUNNEL through the building along the rail. The tower
    // stays standing with the tunnel through it; the cart passes through.
    // Unbroken towers just let the cart clip through (no penalty).
    if(this.cfg.difficulty===2){
      this.crackTowers=[];
      const crackMat=new THREE.MeshBasicMaterial({ color: 0xff007f });
      const mkCrackLayer=(count,lenMin,lenMax,thick,ringR,ringT)=>{
        const f=new THREE.Group();
        for(let k=0;k<count;k++){
          const a=(k/count)*Math.PI*2+0.35, len=lenMin+((k*37)%10)/10*(lenMax-lenMin);
          const seg=new THREE.Mesh(new THREE.BoxGeometry(thick,len,0.1),crackMat);
          seg.position.set(Math.cos(a)*len*0.5,Math.sin(a)*len*0.5,0); seg.rotation.z=a+Math.PI/2; f.add(seg);
          const br=new THREE.Mesh(new THREE.BoxGeometry(thick*0.7,0.8,0.1),crackMat);
          br.position.set(Math.cos(a)*(len+0.3),Math.sin(a)*(len+0.3),0); br.rotation.z=a+Math.PI/2+0.7; f.add(br);
        }
        if(ringR>0) f.add(new THREE.Mesh(new THREE.TorusGeometry(ringR,ringT,10,28),crackMat));
        return f;
      };
      const mkCrackFace=(z)=>{
        const f=new THREE.Group();
        const l0=mkCrackLayer(8,1.0,2.0,0.18,1.0,0.14);  // stage 0: hairline starburst
        const l1=mkCrackLayer(6,1.4,2.2,0.28,1.35,0.2);  // stage 1: spreading fissures
        const l2=mkCrackLayer(5,1.8,2.4,0.42,1.7,0.26);  // stage 2: heavy damage
        l1.visible=false; l2.visible=false;
        f.add(l0,l1,l2); f.userData.layers=[l0,l1,l2]; f.position.z=z; return f;
      };
      // Pink rim that frames the tunnel mouth once it opens (one per face).
      const mkTunnelRim=(z)=>{
        const f=new THREE.Group();
        const h=new THREE.Mesh(new THREE.BoxGeometry(3.9,0.25,0.1),crackMat); h.position.y=2.6; f.add(h);
        const b=h.clone(); b.position.y=-2.6; f.add(b);
        const l=new THREE.Mesh(new THREE.BoxGeometry(0.25,5.4,0.1),crackMat); l.position.x=-1.85; f.add(l);
        const r=l.clone(); r.position.x=1.85; f.add(r);
        f.position.z=z; f.visible=false; return f;
      };
      for(let t of [0.25,0.38,0.5,0.68]){
        let pt=this.railCurve.getPointAt(t);
        if(!clearOfBoss(pt)){ t=Math.max(0.05,t-0.06); pt=this.railCurve.getPointAt(t); }
        const tan=this.railCurve.getTangentAt(t).normalize();
        const tg=new THREE.Group();
        const tower=new THREE.Mesh(new THREE.BoxGeometry(4.5,28,4.5),new THREE.MeshStandardMaterial({map:gt,metalness:0.9,roughness:0.15}));
        tower.castShadow=true; tg.add(tower);
        // Tunnel frame (hidden until the 3rd hit): four boxes forming a
        // rectangular tube along the rail, 3.5 wide x 5 tall at rail level.
        const tunnel=new THREE.Group();
        const wallMat=new THREE.MeshStandardMaterial({map:gt,metalness:0.9,roughness:0.15});
        const lw=new THREE.Mesh(new THREE.BoxGeometry(0.5,28,4.5),wallMat); lw.position.x=-2.0; tunnel.add(lw);
        const rw=lw.clone(); rw.position.x=2.0; tunnel.add(rw);
        const top=new THREE.Mesh(new THREE.BoxGeometry(3.5,11.5,4.5),wallMat); top.position.y=8.25; tunnel.add(top);
        const bot=top.clone(); bot.position.y=-8.25; tunnel.add(bot);
        tunnel.visible=false; tg.add(tunnel);
        const faceA=mkCrackFace(-2.32), faceB=mkCrackFace(2.32);
        const rimA=mkTunnelRim(-2.32), rimB=mkTunnelRim(2.32);
        tg.add(faceA,faceB,rimA,rimB);
        tg.userData={hits:0,solid:tower,tunnel,crackFaces:[faceA,faceB],rims:[rimA,rimB]};
        tg.position.copy(pt); tg.lookAt(pt.clone().add(tan));
        this.scene.add(tg); this.crackTowers.push(tg);
        // Shootable crack core: bright pink octahedron just outside the entry
        // face. Registered as a hazard so tap-fire and projectiles
        // all target it; hits worsen the cracks until the tunnel opens.
        const hz=new THREE.Mesh(new THREE.OctahedronGeometry(2.2,0),new THREE.MeshStandardMaterial({color:0xff007f,emissive:0xff007f,emissiveIntensity:1.2}));
        hz.position.copy(pt).addScaledVector(tan,-3.1); hz.userData={alive:true,radius:2.6,t,crackTower:tg}; hz.visible=false;
        this.scene.add(hz); this.hazards.push(hz);
      }
    }
  }
  /** A crack tower's core was hit: worsen the cracks one stage. The 3rd hit
   *  bores the tunnel through; the building stays standing. Returns true when
   *  the tunnel opened (the core is spent). */
  _damageCrackTower(hz){
    const tg=hz.userData.crackTower; if(!tg||!tg.parent) return false;
    const st=tg.userData; st.hits=(st.hits||0)+1;
    this.audio.playSpatialExplosion(hz.position,0.9);
    this.vfx.emitBurst(hz.position,0xff007f,18,24);
    if(st.hits<3){
      // Show the next crack layer on both faces: the damage visibly spreads.
      for(const f of st.crackFaces){ const L=f.userData.layers; if(L[st.hits]) L[st.hits].visible=true; }
      this._emitHud();
      return false;
    }
    this._openCrackTunnel(tg);
    return true;
  }
  /** The tunnel finally opens: swap the solid tower for the tunnel frame,
   *  hide the crack faces, light the pink rim around the tunnel mouth. */
  _openCrackTunnel(tg){
    const st=tg.userData; if(!st||st.tunneled) return; st.tunneled=true;
    st.solid.visible=false; st.tunnel.visible=true;
    for(const f of st.crackFaces) f.visible=false;
    for(const r of st.rims) r.visible=true;
    this.vfx.emitBurst(tg.position,this.cfg.primaryColor,40,34);
    this._spawnShockwave(tg.position,0xff007f,18);
    this.audio.playSpatialExplosion(tg.position,1.4);
    this.kills++; this.combo=Math.min(this.cfg.rules.comboMax,this.combo+1);
    this._emitHud();
  }
  // Dormant look-alikes: same silhouettes, dim and motionless, harmless. Only the live ones move and track you.
  _spawnDecoys(defs){
    this.decoys=[]; const up=new THREE.Vector3(0,1,0);
    for(let i=0;i<this.cfg.tuning.decoys;i++){
      const t=0.04+Math.random()*0.84, def=defs.grunts[Math.floor(Math.random()*defs.grunts.length)], m=def.build(this.cfg.primaryColor,this.cfg.secondaryColor);
      // BUILD 0.12 — decoys stay dim: dim emissive as before, and kill the
      // Phantom's glow light (decoys are set dressing, not targets).
      m.traverse(o=>{ if(o.isLight&&o.userData.phantomLight){ o.intensity=0; } else if(o.material&&o.material.emissiveIntensity!=null){ o.material.emissiveIntensity*=0.3; } });
      const pt=this.railCurve.getPointAt(t), tan=this.railCurve.getTangentAt(t).normalize(), right=new THREE.Vector3().crossVectors(tan,up).normalize();
      m.position.copy(pt).addScaledVector(right,(Math.random()<0.5?-1:1)*(7+Math.random()*14)).addScaledVector(tan,Math.random()*10).add(new THREE.Vector3(0,2+Math.random()*8,0));
      m.rotation.set(Math.random()*0.6,Math.random()*Math.PI*2,Math.random()*0.6); this.scene.add(m); this.decoys.push(m);
    }
  }
  /** Boss arena anchor: set BACK from the rail (16u lateral + 8u up) so the
   *  boss holds a real standoff and never crowds the cart. The boss orbits
   *  this point; the anchor is also the landmark keep-out centre. */
  _bossAnchorPoint(){
    const at=this.cfg.bossRules.at;
    const pt=this.railCurve.getPointAt(at);
    const tan=this.railCurve.getTangentAt(at).normalize();
    const right=new THREE.Vector3().crossVectors(tan,new THREE.Vector3(0,1,0)).normalize();
    return pt.clone().addScaledVector(right,16).add(new THREE.Vector3(0,8,0));
  }
  _createEnemy(def,isBoss){
    const id=this.cfg.difficulty, kind=isBoss?'boss':def.kind, A=isBoss?{hp:1,col:0xff0055,coins:20,r:6.4,mass:12,drag:3,dmg:8,cd:3.2,...(this.cfg.bossArchetype||{})}:this.cfg.archetypes[kind];
    const group=new THREE.Group(), model=def.build(this.cfg.primaryColor,this.cfg.secondaryColor);
    if(isBoss) model.scale.setScalar(1.3); else if(kind==='tank') model.scale.setScalar(1.25);
    const R=A.r;
    const ring=new THREE.Mesh(new THREE.TorusGeometry(R*0.78,isBoss?0.25:0.12,10,28),new THREE.MeshBasicMaterial({color:A.col}));
    const barY=R*0.8+1.0;
    const hpBg=new THREE.Mesh(new THREE.PlaneGeometry(R*0.95,0.3),new THREE.MeshBasicMaterial({color:0x160724,side:THREE.DoubleSide})); hpBg.position.y=barY;
    const hpFill=new THREE.Mesh(new THREE.PlaneGeometry(R*0.9,0.2),new THREE.MeshBasicMaterial({color:0x00f3ff,side:THREE.DoubleSide})); hpFill.position.set(0,barY,0.02);
    const hitbox=new THREE.Mesh(new THREE.SphereGeometry(R,10,10),new THREE.MeshBasicMaterial({visible:false}));
    group.add(model,ring,hpBg,hpFill,hitbox);
    const maxHp=isBoss?(this.cfg.bossRules.hpBase+id*this.cfg.bossRules.hpPerDifficulty):Math.max(1,Math.round((2+id)*A.hp));
    const body=this.physics.addBody(new PhysicsBody3D(group,{mass:A.mass,radius:R*0.85,useGravity:false,drag:A.drag,restitution:0.6,maxSpeed:isBoss?30:45}));
    group.userData={core:model,ring,hpBg,hpFill,body,isBoss,kind,name:def.name,face:!!def.face,health:maxHp,maxHealth:maxHp,alive:true,
      cooldown:(1.0+Math.random()*1.5)*this.cfg.tuning.enemyFireScale,orbitAngle:Math.random()*Math.PI*2,hitR:R,coins:A.coins,dmg:A.dmg,cd:A.cd,diving:false,shot:isBoss?this.cfg.bossRules.shot:(A.shot||'single')}; // BUILD 0.12 (playtest §1.3): initial cooldown (1.0+rand×1.5)×fireScale (was 2.5+rand×3.5) — first shot lands ~1–2.5s after wake
    return group;
  }
  /** Encounter plan: config.encounters = function(engine,cfg)->[{t,slot,side}], or an array [{at,count|units:[slot|name],spread,side}], or generated waves (tuning.enemyCount, config.unlock).
   * BUILD 0.12 — generated waves escalate in three phases, same format on
   * every world. Phase 1 = base grunt only. Phase 2 = second grunt joins at
   * higher quantity and slightly more power, with the occasional base mixed
   * in. Phase 3 = third grunt joins at even higher quantity and more power
   * again, with occasional base + second mixed in. The 4th grunt (tank or
   * variant) appears rarely in phase 3 after its unlock. Wave size grows per
   * phase (3 -> 4 -> 5) and cluster spacing tightens, so the level gets
   * denser and harder as you ride. Phase boundaries come from the world's
   * unlock thresholds: unlock[1] = phase 2 start, unlock[2] = phase 3 start,
   * unlock[3] = rare heavy start. `power` scales the enemy's HP and damage.
   * Slot rolls are deterministic (seeded by index) so the plan is stable
   * from run to run. Waves are one side at a time (alternating per wave,
   * staggered along the track) — never a left/right wall at the same
   * position (playtest §1.2, Dec 10). */
  _encounters(){
    const c=this.cfg, G=c.enemies.grunts, N=c.tuning.enemyCount, size=Math.max(1,c.tuning.waveSize), out=[];
    if(typeof c.encounters==='function') return c.encounters(this,c);
    if(Array.isArray(c.encounters)){
      c.encounters.forEach(en=>{ const units=en.units||Array.from({length:en.count||size},(_,k)=>k%G.length);
        units.forEach((u,k)=>out.push({t:en.at+(k-(units.length-1)/2)*(en.spread??0.006),slot:typeof u==='number'?u:Math.max(0,G.findIndex(g=>g.name===u)),side:en.side??(k%2?1:-1)})); });
      return out;
    }
    const u1=c.unlock[1]??0.30, u2=c.unlock[2]??0.55, u3=c.unlock[3]??0.72;
    const t0=0.06, t1=0.83, span=t1-t0, clusters=Math.max(6,Math.ceil(N/4));
    const phaseAt=(t)=> t<u1?1: t<u2?2:3;
    const roll=(n)=>{ const x=Math.sin(n*127.1+311.7)*43758.5453; return x-Math.floor(x); };
    let t=t0, i=0, wi=0;
    while(t<t1&&i<N){
      const ph=phaseAt(t), wsize=ph===1?3:ph===2?4:5, count=Math.min(wsize,N-i);
      // BUILD 0.12 (playtest §1.2): one side at a time — a wave is all on
      // ONE side (alternating per wave), staggered along the track, never
      // a left/right wall at the same track position. The player always
      // knows which way to look.
      const wside = wi % 2 === 0 ? -1 : 1;
      // Fixed composition per wave (positions vary by one wave roll): phase 1
      // all base; phase 2 = 3 second-type + 1 base; phase 3 = 3 third-type +
      // 1 second-type + 1 base. The new type is always the clear majority,
      // with the earlier types still mixed in occasionally.
      const wr=roll(i*7+ph*101);
      const cardSlot=ph===1?-1:Math.floor(wr*count);
      let cheshSlot=-1;
      if(ph===3){ cheshSlot=Math.floor(((wr*7)%1)*count); if(cheshSlot===cardSlot) cheshSlot=(cheshSlot+1)%count; }
      for(let w=0;w<count;w++){
        const tt=t+(w-(count-1)/2)*0.012, r=roll(i*7+w*13+ph*101);
        let slot;
        if(ph===1) slot=0;
        else if(ph===2) slot=(w===cardSlot)?0:1;
        else if(t>=u3&&r>=0.97&&G.length>3) slot=3; // rare variant, after unlock[3]
        else if(w===cardSlot) slot=0;
        else if(w===cheshSlot) slot=1;
        else slot=2;
        slot=Math.min(slot,G.length-1);
        out.push({t:tt,slot,side:wside,power:ph===1?1:ph===2?1.15:1.3});
      }
      i+=count; wi++;
      t+=span/clusters*(ph===1?1.15:ph===2?1:0.9);
    }
    return out;
  }
  _spawnAIGroup(){
    const defs=this.cfg.enemies, up=new THREE.Vector3(0,1,0), he=this.cfg.tuning.hazardEvery;
    this._encounters().forEach((E,i)=>{
      const en=this._createEnemy(defs.grunts[Math.min(defs.grunts.length-1,E.slot)],false), u=en.userData, t=Math.min(0.97,Math.max(0.02,E.t));
      const pt=this.railCurve.getPointAt(t), tan=this.railCurve.getTangentAt(t).normalize(), right=new THREE.Vector3().crossVectors(tan,up).normalize();
      // BUILD 0.12 — spawn distances FLUCTUATE: lateral 6–18u (was 8–13),
      // forward 5–22u (was 8–14), height 2–8u (was 3–7), so some enemies
      // appear near and some far instead of all at the same distance.
      en.position.copy(pt).addScaledVector(right,(E.side||1)*(6+Math.random()*12)).addScaledVector(tan,5+Math.random()*17).add(new THREE.Vector3(0,2+Math.random()*6,0));
      // BUILD 0.12 — wave power: later-phase enemies are slightly stronger.
      // BUILD 0.12 — wake lead jitters per enemy (0.6x–1.5x) so the distance
      // at which each enemy appears also fluctuates.
      const pw=E.power||1;
      if(pw!==1){ u.maxHealth=Math.max(1,Math.round(u.maxHealth*pw)); u.health=u.maxHealth; u.dmg=Math.round(u.dmg*pw*10)/10; u.cd=Math.round(u.cd/pw*100)/100; }
      u.wakeLead=this.cfg.tuning.wakeLead*(0.6+Math.random()*0.9);
      u.anchorPos=en.position.clone(); u.t=t; u.active=false; u.spawnAge=0; en.visible=false; this.physics.removeBody(u.body);
      this.scene.add(en); this.enemies.push(en);
      if(he>0&&i%he===he-1){
        const hz=new THREE.Mesh(new THREE.OctahedronGeometry(1.8,0),new THREE.MeshStandardMaterial({color:0xff0055,emissive:0xff0055,emissiveIntensity:0.9}));
        hz.position.copy(en.position).addScaledVector(right,(E.side||1)*3.6); hz.userData={alive:true,radius:2.6,t}; hz.visible=false;
        this.scene.add(hz); this.hazards.push(hz);
      }
    });
    this.boss=this._createEnemy(defs.boss,true); const bu=this.boss.userData;
    this.boss.position.copy(this._bossAnchorPoint());
    bu.anchorPos=this.boss.position.clone(); bu.t=this.cfg.bossRules.at; if(!this.cfg.bossRules.enabled) bu.alive=false; bu.active=false; bu.spawnAge=0; this.boss.visible=false; this.physics.removeBody(bu.body);
    this.scene.add(this.boss); this.enemies.push(this.boss);
    // Boss readability (audit D3): a light that rides between the camera and the boss
    // so the boss is never a dark silhouette. Placed per-tick on the camera side.
    this._bossLight=new THREE.PointLight(this.cfg.primaryColor,120,45,2); this._bossLight.visible=false; this.scene.add(this._bossLight);
    this._spawnDecoys(defs);
  }
  _bindInputs(){
    this.raycaster=new THREE.Raycaster(); this.isPointerDown=false; this.reticle={x:0,y:0}; this.locked=false; this.reticleInput=0; this.hitFocus=null; this.lastHit=null;
    this.downInfo={x:0,y:0,time:0}; this.lastInfo={x:0,y:0};
    const sens=()=>((this.cfg.settings&&this.cfg.settings.sensitivity)||1);
    const nudge=(dx,dy)=>{ const R=this.reticle,k=sens(); R.x=THREE.MathUtils.clamp(R.x+dx/(window.innerWidth*0.5)*k,-0.88,0.88); R.y=THREE.MathUtils.clamp(R.y-dy/(window.innerHeight*0.5)*k,-0.8,0.8); this.reticleInput=performance.now(); };
    this._nudge=nudge;
    this._onDown=(e)=>{
      if(e.target.closest&&e.target.closest('.hud-interactive')) return;
      this.audio.init(); this.locomotion.lastInput=performance.now();
      this.isPointerDown=true; this.downInfo={x:e.clientX,y:e.clientY,time:performance.now()}; this.lastInfo={x:e.clientX,y:e.clientY};
    };
    this._onMove=(e)=>{
      if(!this.isPointerDown) return;
      const dx=e.clientX-this.lastInfo.x, dy=e.clientY-this.lastInfo.y; this.lastInfo={x:e.clientX,y:e.clientY};
      { const sc=this._scheme(); if(sc.onDrag) sc.onDrag(this,dx,dy); }
    };
    this._onUp=(e)=>{
      if(!this.isPointerDown) return; this.isPointerDown=false;
      const dx=e.clientX-this.downInfo.x, dy=e.clientY-this.downInfo.y, dist=Math.hypot(dx,dy), dt=performance.now()-this.downInfo.time;
      if(this._scheme().swipeEMP&&dy<-90&&dt<280&&Math.abs(dx)<85){ this.triggerEMP(); return; }
      if(dist<18){                                         // tap = fire right there (BUILD 0.12: only at what you can see — the darkness see-range)
        this.raycaster.setFromCamera(new THREE.Vector2((e.clientX/window.innerWidth)*2-1,-(e.clientY/window.innerHeight)*2+1),this.camera);
        const targets=[...this.enemyOrbs,...this.hazards.filter(h=>h.userData.alive&&h.visible),...this.enemies.filter(en=>en.userData.alive&&en.userData.active)];
        const hits=this.raycaster.intersectObjects(targets,true);
        const see=this._seeRange();
        if(hits.length>0&&hits[0].point.distanceTo(this.camera.position)<=see) this.fireBallisticWeapon(hits[0].point);
        else { const p=new THREE.Vector3(); this.raycaster.ray.at(Math.min(55,see),p); this.fireBallisticWeapon(p); }
      }
    };
    window.addEventListener('pointerdown',this._onDown); window.addEventListener('pointermove',this._onMove); window.addEventListener('pointerup',this._onUp);
    // Desktop: arrows = steer reticle (cinematic) or look (manual), Space/Enter fire, E EMP, R turn around, P pause, WASD move (free modes)
    this._onKey=(e)=>{
      const s=sens(), L=this.locomotion, k=e.key.toLowerCase(), down=e.type==='keydown', R=this._scheme().reticle(this);
      if(k.startsWith('arrow')&&this._scheme().onKey&&this._scheme().onKey(this,k,down,e)){ e.preventDefault(); }
      else if((k===' '||k==='enter')&&down){ this.raycaster.setFromCamera(new THREE.Vector2(R.x,R.y),this.camera); const p=new THREE.Vector3(); this.raycaster.ray.at(Math.min(55,this._seeRange()),p); this.fireBallisticWeapon(p); e.preventDefault(); }
      else if(k==='e'&&down) this.triggerEMP(); else if(k==='r'&&down) this.turnAround();
      else if(['w','a','s','d'].includes(k)){ const m=L.moveInput; if(k==='w') m.forward=down?1:(m.forward>0?0:m.forward); if(k==='s') m.forward=down?-1:(m.forward<0?0:m.forward); if(k==='d') m.strafe=down?1:(m.strafe>0?0:m.strafe); if(k==='a') m.strafe=down?-1:(m.strafe<0?0:m.strafe); }
      else if(k==='p'&&down) (this.paused?this.resume():this.pause());
    };
    window.addEventListener('keydown',this._onKey); window.addEventListener('keyup',this._onKey);
  }
  fireBallisticWeapon(target){
    const tier=this.cfg.difficulty, W=this.cfg.weapon, now=performance.now();
    if(now-(this.lastShot||0)<W.cd*(this.overdrive?0.5:1)*1000) return; this.lastShot=now;
    this.audio.playLaser(tier); this.shotsFired+=W.shots.length; this._emit('fire',{tier}); this.recoilVel.z+=5.5;
    this.throwT=this.THROW_DUR; // right hand throws
    // The X appears in the right hand at the start of the throw; the projectile
    // itself leaves at the release (throw peak, ~0.10s later), so the hand
    // visibly throws it. Cooldown (0.16s) is longer than the release, so a
    // previous shot is always released before the next fire.
    if(this.handWeapon) this.handWeapon.visible=true;
    if(this._pendingShot) this._releaseShot(this._pendingShot); // safety: never lose a shot
    this._pendingShot={target:target.clone(),tier,W};
    this._emitHud();
  }
  /** Release a queued shot at the throw peak: the X leaves the hand. */
  _releaseShot(pending){
    this._pendingShot=null;
    if(this.handWeapon) this.handWeapon.visible=false;
    const spawn=new THREE.Vector3(); this.handR.getWorldPosition(spawn); // projectile leaves from the hand
    const base=pending.target.clone().sub(spawn).normalize(), up=this._camUp();
    // BUILD 0.12 — darkness: a shot dies just past its target so it cannot
    // hit something hiding beyond the see-range in the dark.
    const ttl=Math.min(1.4,(pending.target.distanceTo(spawn)+12)/pending.W.speed);
    for(const sp of pending.W.shots){
      const star=(PROJECTILES[pending.W.projectile||'star']||PROJECTILES.star)(this.cfg,pending.tier); star.position.copy(spawn);
      const dir=base.clone().applyAxisAngle(up,sp);
      star.userData={prevPos:star.position.clone(),vel:dir.multiplyScalar(pending.W.speed),gravityDrop:-2.5,ttl,damage:pending.W.dmg+(this.overdrive?1:0),splash:pending.W.splash,pierce:pending.W.pierce,homing:pending.W.homing,hitSet:new Set()};
      this.scene.add(star); this.projectiles.push(star);
    }
  }
  triggerEMP(){
    if(this.empCharge<100) return;
    this.empCharge=0; this._emit('emp'); this.audio.playEMPWave(); this.recoilVel.y+=4.5;
    this._spawnShockwave(this.camera.position,0x00f3ff,32);
    for(let i=this.enemyOrbs.length-1;i>=0;i--){ this.vfx.emitBurst(this.enemyOrbs[i].position,0x00f3ff,12,22); this.scene.remove(this.enemyOrbs[i]); this.enemyOrbs.splice(i,1); }
    this.enemies.forEach(en=>{
      if(en.userData.alive&&en.userData.active&&en.position.distanceTo(this.camera.position)<40){
        en.userData.body.applyImpulse(en.position.clone().sub(this.camera.position).normalize().multiplyScalar(28));
        this._damageEnemy(en,3);
      }
    });
    this._emitHud();
  }

  _damageEnemy(en,dmg){
    const u=en.userData; if(!u.alive) return; u.health-=dmg;
    const r=Math.max(0.01,u.health/u.maxHealth);
    u.hpFill.scale.x=r; u.hpFill.material.color.setHex(r>0.5?0x00f3ff:r>0.25?0xffaa00:0xff0055);
    if(u.isBoss&&!u.half&&u.health>0&&u.health<=u.maxHealth*0.5){ u.half=true; this._emit('bossPhase',{phase:2}); }
    if(u.health<=0) this._killEnemy(en,true);
    else { this.audio.playSpatialExplosion(en.position,0.45); en.scale.setScalar(1.18); setTimeout(()=>{ if(en) en.scale.setScalar(1.0); },80); }
  }
  _killEnemy(en,reward){
    const u=en.userData; if(!u.alive) return;
    u.alive=false; en.visible=false; this.physics.removeBody(u.body); this._emit('kill',{name:u.name,kind:u.kind,boss:u.isBoss,reward});
    this.audio.playSpatialExplosion(en.position,u.isBoss?1.5:1.0);
    this.vfx.emitBurst(en.position,this.cfg.primaryColor,u.isBoss?48:22,30);
    this._spawnShockwave(en.position,this.cfg.primaryColor,u.isBoss?22:9);
    if(!reward) return;
    this.kills++; this.combo=Math.min(this.cfg.rules.comboMax,this.combo+1); this.comboTimer=0;
    this.coins+=this._coinValue(u);
    this.empCharge=Math.min(100,this.empCharge+this.cfg.rules.empOnKill);
    const hk=this.cfg.rules.healOnKill[u.kind]; if(hk) this.health=Math.min(this.maxHealth,this.health+hk);
  }
  _splash(pos,r,dmg,except){
    this._spawnShockwave(pos,this.cfg.secondaryColor,r);
    this.enemies.forEach(e=>{ if(e!==except&&e.userData.alive&&e.userData.active&&e.position.distanceTo(pos)<r) this._damageEnemy(e,dmg); });
  }
  _playerHit(dmg,alertText,src){
    // Dev mode: god mode — invincible on the rail.
    if(this.dev&&this.dev.god) return;
    // Cinematic invulnerability: never die during the level intro or the
    // boss outro (the first enemies wake ~2.3s in, inside the intro window).
    if((this.intro&&this.intro.active)||this.outro) return;
    if(this.shieldUntil>performance.now()){
      // BUILD 0.05 — Shield Booster (cfg.sandboxParts): the shield holds
      // 2 charges instead of 1, so it absorbs two hits per activation
      // before going down. Charges are set when the ability starts
      // (abilities.js); a missing value means 1 (the plain shield).
      const charges=this.shieldCharges==null?1:this.shieldCharges;
      this.shieldCharges=charges-1; this._shieldFlareUntil=performance.now()+700; this._emit('shield',{}); this._emitHud(charges>1?`SHIELD ABSORBED (${charges-1} LEFT)`:'SHIELD ABSORBED',false);
      if(this.shieldCharges<=0) this.shieldUntil=0;
      return;
    }
    dmg*=this.cfg.rules.damageScale; this.health=Math.max(0,this.health-dmg); this.combo=1; this._emit('damage',{amount:dmg,health:this.health});
    if(src){ const now=performance.now()/1000; this.lastHit={pos:src.clone(),t:now}; this.hitFocus={pos:src.clone(),until:now+1.5}; } // camera swings to whatever hit you
    this.recoilVel.set((Math.random()-0.5)*16,(Math.random()-0.5)*16,6);
    this.audio.playSpatialExplosion(src||this.camera.position,0.9); this._emitHud(alertText,true);
  }
  _spawnShockwave(pos,color,maxScale=9){
    // Audit A10: kill shockwaves used to grow to 9 (22 on boss kill) and fill the screen.
    // Capped at 6 so the effect reads without obscuring the track and enemies.
    maxScale=Math.min(maxScale,6);
    const sw=new THREE.Mesh(new THREE.SphereGeometry(1,16,16),new THREE.MeshBasicMaterial({color,wireframe:true,transparent:true,opacity:0.85}));
    sw.position.copy(pos); sw.userData={scale:1,maxScale}; this.scene.add(sw); this.shockwaves.push(sw);
  }

  on(evt,fn){ (this.listeners[evt]||(this.listeners[evt]=[])).push(fn); return ()=>this.off(evt,fn); }
  off(evt,fn){ this.listeners[evt]=(this.listeners[evt]||[]).filter(f=>f!==fn); }
  _emit(evt,data){ (this.listeners[evt]||[]).forEach(f=>f(data,this)); }
  use(plugin){ // plugin: fn(engine) or {install(engine), update(dt,engine), dispose(engine)}
    if(typeof plugin==='function'){ plugin(this); return this; }
    this.plugins.push(plugin); if(plugin.install) plugin.install(this); return this;
  }
  pause(){ this.paused=true; this._emit('pause'); }
  resume(){ this.paused=false; this._emit('resume'); }
  setTimeScale(s){ this.timeScale=Math.max(0,s); }
  /** Change difficulty live (see difficulty.js). Fire rate, orb speed,
   * engage range and damage taken apply immediately; enemy health + count
   * apply to enemies spawned after the call (i.e. the next ride). */
  setDifficultyMode(mode){ applyDifficultyToConfig(this.cfg,mode); }
  /** Dev mode (testing only — see devmode.js). All inert unless dev is on. */
  setDevGod(on){ this.dev.god=!!on; }
  setDevNoAttack(on){ this.dev.noAttack=!!on; }
  setDevAutoPlay(on){
    this.dev.autoPlay=!!on;
    // Auto-play plays the level itself, so it implies god mode + the dev
    // auto-fire harness (BUILD 0.12: dev only — players never get auto-fire).
    if(on){ this.dev.god=true; }
  }
  /** Dev: kill the boss now. Goes through the normal kill path, so the boss
   * outro + results still run. Works even before the boss wakes. */
  devKillBoss(){ if(this.boss&&this.boss.userData.alive) this._damageEnemy(this.boss,1e9); }
  /** Dev: end the level now (win or lose) through the normal finish path. */
  devFinish(won){ if(!this.finished) this._finish(!!won); }
  devEnemyCount(){ return this.enemies.reduce((n,e)=>n+(e.userData.alive?1:0),0); }
  getState(){ const l=this.locomotion; return {coins:this.coins,combo:this.combo,health:this.health,maxHealth:this.maxHealth,empCharge:Math.floor(this.empCharge),kills:this.kills,shotsFired:this.shotsFired,shotsHit:this.shotsHit,progress:l?l.pathProgress:0,mode:l?l.mode:null,paused:this.paused}; }
  _finish(won){
    this.finished=true; const s={coins:this.coins,kills:this.kills,shotsFired:this.shotsFired,shotsHit:this.shotsHit};
    if(won){ if(this.cb.onLevelComplete) this.cb.onLevelComplete(s); this._emit('levelComplete',s); }
    else { if(this.cb.onGameOver) this.cb.onGameOver(s); this._emit('gameOver',s); }
  }
  /** Active control scheme (see controls.js). Free-roam / 6-DOF modes always use 'manual'. */
  _scheme(){ const s=this.cfg.settings, id=(s&&s.controlMode)||'cinematic'; if(this.locomotion.mode!=='RAIL_SPLINE') return CONTROL_SCHEMES.manual; return CONTROL_SCHEMES[id]||CONTROL_SCHEMES.cinematic; }
  _cine(){ return this._scheme().id==='cinematic'; }
  _reticleDrift(dt){ if(performance.now()-this.reticleInput>2500){ const f=Math.min(1,0.35*dt); this.reticle.x-=this.reticle.x*f; this.reticle.y-=this.reticle.y*f; } } // reticle drifts home when you let go
  /** Cutscene helper: ease the camera toward a target ('boss' | 'nearest' | Object3D | Vector3 | [x,y,z]) for a few seconds. */
  focus(target,seconds=3,{fast=false}={}){
    const obj=target==='boss'?this.boss:target==='nearest'?this.hintTarget:(target&&target.isObject3D)?target:null;
    const pos=obj?obj.position.clone():Array.isArray(target)?new THREE.Vector3(...target):(target&&target.isVector3)?target.clone():null; if(!pos) return;
    this.hitFocus={pos,obj,fast,until:performance.now()/1000+seconds};
  }
  shake(power=0.5){ this.recoilVel.set((Math.random()-0.5)*16*power,(Math.random()-0.5)*16*power,6*power); }
  _despawn(en){ const u=en.userData; u.alive=false; en.visible=false; this.physics.removeBody(u.body); this.vfx.emitBurst(en.position,this.cfg.primaryColor,8,12); }
  /** Direction of a world point relative to the current view: dyaw>0 = left, dpitch>0 = up. */
  _dirTo(pos){
    const cam=this.camera; this._invQ=this._invQ||new THREE.Quaternion();
    const l=pos.clone().sub(cam.position).applyQuaternion(this._invQ.copy(cam.quaternion).invert());
    const dyaw=Math.atan2(-l.x,-l.z), dpitch=Math.atan2(l.y,Math.hypot(l.x,l.z));
    const halfH=Math.atan(Math.tan(THREE.MathUtils.degToRad(cam.fov/2))*cam.aspect);
    return {dyaw,dpitch,on:l.z<0&&Math.abs(dyaw)<halfH*0.9&&Math.abs(dpitch)<0.6};
  }
  /** Cinematic camera: slowly frames the nearest threat (or looks down the rail); swings quickly to whatever just hit you. */
  _director(dt){
    const loc=this.locomotion, now=performance.now()/1000, cam=this.camera, hit=this.hitFocus&&now<this.hitFocus.until;
    const poi=hit?(this.hitFocus.obj?this.hitFocus.obj.position:this.hitFocus.pos):(this.hintTarget?this.hintTarget.position:null);
    const fast=hit&&this.hitFocus.fast!==false; loc.smoothRate=fast?6:2.6; loc.maxRate=fast?4:1.1;
    if(poi){
      this._invR=this._invR||new THREE.Quaternion();
      const l=poi.clone().sub(cam.position).applyQuaternion(this._invR.copy(loc.railQuat).invert());
      loc.targetYaw=Math.atan2(-l.x,-l.z)*0.5; loc.targetPitch=THREE.MathUtils.clamp(Math.atan2(l.y,Math.hypot(l.x,l.z))*0.5,-0.5,0.5); // frames it, but leaves it off-centre so YOU still aim
    } else { const t=this.clock.elapsedTime; loc.targetYaw=Math.sin(t*0.27)*0.14; loc.targetPitch=-0.04+Math.sin(t*0.21)*0.05; }
  }
  /** BUILD 0.12 — darkness: how far the player can see (and shoot). The fog
   * runs from fogNear (~15u, fully clear) out to fogFar (~30u, fully black),
   * so enemies emerge from the darkness at the fogFar edge. The neon IS the
   * lantern: each neon level pushes the visible range further — the
   * catalog underglow (owned AND switched on) = +15u; future catalog
   * neon levels add more via cfg.neonLevel. There is no lantern ability
   * (scrapped Dec 6, removed entirely in 0.12) — the neon IS the lantern. */
  _neonLevel(){ return ((this.cfg.underglowOwned&&this.cfg.underglowOn)?1:0)+(this.cfg.neonLevel||0); }
  _seeRange(){ return this.cfg.tuning.fogFar+this._neonLevel()*15; }
  /** Toggle the catalog Neon Underglow on/off mid-ride (the NEON chip in
   * the HUD). Recomputes the rail top speed and the glow visuals live;
   * the caller persists the toggle to the save. No-op if not owned. */
  setUnderglowOn(on){
    if(!this.cfg.underglowOwned) return false;
    on=!!on; if(!!this.cfg.underglowOn===on) return true;
    this.cfg.underglowOn=on;
    this.locomotion.baseRailSpeed=this.cfg.baseSpeed*railSpeedMult(this.cfg.sandboxParts,on);
    this._applyUnderglowVisuals(); this._emitHud(); return true;
  }
  /** Apply the current underglow on/off state to the glow disc + point
   * light on every cart instance (cockpit + third-person rig). */
  _applyUnderglowVisuals(){
    const on=!!(this.cfg.underglowOwned&&this.cfg.underglowOn), cg=this._cartGlow; if(!cg) return;
    for(const mt of (cg.underglowDisc||[])) mt.opacity=on?0.22:0.1;
    for(const gl of (cg.underglowLight||[])) gl.visible=on;
  }
  /** BUILD 0.12 — reticle lock indicator ONLY (no auto-fire). The reticle
   * shows a lock when it sits over a VISIBLE enemy (within the darkness
   * see-range), so the player knows a tap will land. Firing is manual. */
  _updateReticleLock(){
    const R=this._scheme().reticle(this), see=this._seeRange();
    const cam=this.camera, asp=cam.aspect; this._tmp=this._tmp||new THREE.Vector3(); let locked=false;
    const consider=(o)=>{ if(locked) return; if(o.position.distanceTo(cam.position)>see) return; const p=this._tmp.copy(o.position).project(cam); if(p.z>1) return; if(Math.hypot((p.x-R.x)*asp,p.y-R.y)<0.17) locked=true; };
    for(const e of this.enemies){ const u=e.userData; if(u.alive&&u.active){ consider(e); if(locked) break; } }
    if(!locked) for(const h of this.hazards){ if(h.userData.alive&&h.visible){ consider(h); if(locked) break; } }
    this.locked=locked;
  }
  /** BUILD 0.12 — DEV ONLY auto-fire (auto-play test harness). Players never
   * get automatic fire; this runs solely when dev autoPlay is on so the
   * level can complete itself in testing. Same targeting the old
   * auto-fire used, restricted to the darkness see-range. Auto-AIM is part
   * of the harness too: it steers the reticle onto the nearest visible
   * enemy first, otherwise the reticle (parked at centre) never sits on a
   * target and the harness never shoots. */
  _devAutoFire(){
    if(!(this.dev&&this.dev.autoPlay)) return;
    const cam=this.camera, asp=cam.aspect, see=this._seeRange();
    this._tmp=this._tmp||new THREE.Vector3();
    // DEV auto-aim: steer the reticle onto the nearest visible enemy.
    let aim=null, aimD=1e9;
    for(const e of this.enemies){ const u=e.userData; if(!(u.alive&&u.active)) continue; const d=e.position.distanceTo(cam.position); if(d>see||d>=aimD) continue; const p=this._tmp.copy(e.position).project(cam); if(p.z>1) continue; aim=e; aimD=d; }
    if(aim){ const p=this._tmp.copy(aim.position).project(cam); this.reticle={x:p.x,y:p.y}; this.reticleInput=performance.now(); }
    const R=this._scheme().reticle(this);
    let best=null,bs=1e9;
    const consider=(o,range,bias)=>{ if(o.position.distanceTo(cam.position)>Math.min(range,see)) return; const p=this._tmp.copy(o.position).project(cam); if(p.z>1) return; const d=Math.hypot((p.x-R.x)*asp,p.y-R.y); if(d<0.17&&d/bias<bs){ bs=d/bias; best=o; } };
    this.enemies.forEach(e=>{ const u=e.userData; if(u.alive&&u.active) consider(e,70,1); });
    this.hazards.forEach(h=>{ if(h.userData.alive&&h.visible) consider(h,40,0.9); });
    this.enemyOrbs.forEach(o=>consider(o,38,0.7));
    if(best&&performance.now()-this.lastShot>=Math.max(this.cfg.weapon.cd*1.8,0.26)*(this.overdrive?0.5:1)*1000) this.fireBallisticWeapon(best.position.clone());
  }
  /** Incoming shots / kamikazes heading for you, with their direction (HUD draws edge arrows for off-screen ones). */
  _threats(){
    const st=this.cfg.settings; if(st&&st.warnings===false) return []; const out=[], cam=this.camera;
    for(const o of this.enemyOrbs){ const to=cam.position.clone().sub(o.position), d=to.length(); if(d>34||o.userData.dir.dot(to.normalize())<0.6) continue; const r=this._dirTo(o.position); out.push({dyaw:r.dyaw,dpitch:r.dpitch,on:r.on,dist:Math.round(d)}); }
    for(const e of this.enemies){ const u=e.userData; if(!(u.alive&&u.active&&u.diving)) continue; const r=this._dirTo(e.position); out.push({dyaw:r.dyaw,dpitch:r.dpitch,on:r.on,dist:Math.round(e.position.distanceTo(cam.position))}); }
    return out.sort((a,b)=>a.dist-b.dist).slice(0,4);
  }
  _coinValue(u){ // Chaos Coins for a kill (design §3.1): shooter 1, diver 1,
    // sniper 2, tank 3, boss 20 — x combo, capped at 4x. Difficulty does
    // NOT scale coins (it scales enemy HP/damage instead). Override with
    // rules.scoring. Shooting an enemy orb pays 0 (orbShotCoins).
    const R=this.cfg.rules, base=R.coins[u.isBoss?'boss':u.kind]??u.coins??0; let v=base*(R.comboScoring===false?1:Math.min(this.combo,4));
    if(R.scoring){ const o=R.scoring({kind:u.kind,boss:u.isBoss,base,combo:this.combo,difficulty:this.cfg.difficulty,value:v},this); if(typeof o==='number') v=o; }
    return v;
  }
  _buildCart(){ const parts=this.cfg.cartParts; if(parts&&parts.length) this.cockpit.add(buildCartParts(parts,this.cfg.primaryColor,this.cfg.secondaryColor,{sandboxParts:this.cfg.sandboxParts||[],underglowOwned:!!this.cfg.underglowOwned,underglowOn:!!this.cfg.underglowOn})); this._collectCartGlow(); }
  /** Collect the cart's ability-glow materials (tagged in cart.js) from the
   * cockpit cart + the third-person rig, so ability state can brighten
   * them: brake-glow rings flare while braking, exhaust tips brighten in
   * overdrive / boost, shield rings flare when a hit is absorbed. Also
   * collects the boost flames + underglow disc/light (cart.js userData.fx)
   * so the boost and the underglow toggle can drive them live. */
  _collectCartGlow(){
    this._cartGlow={brake:[],overdrive:[],shieldRing:[],shieldX:[],flames:[],underglowDisc:[],underglowLight:[]};
    const seen=new Set();
    for(const root of [this.cockpit,this.tpRig]){
      if(!root) continue;
      root.traverse((o)=>{
        const fx=o.userData&&o.userData.fx;
        if(fx){ for(const f of (fx.flames||[])) if(!seen.has(f)){ seen.add(f); this._cartGlow.flames.push(f); }
          if(fx.underglowDisc&&!seen.has(fx.underglowDisc)){ seen.add(fx.underglowDisc); this._cartGlow.underglowDisc.push(fx.underglowDisc); }
          if(fx.underglowLight&&!seen.has(fx.underglowLight)){ seen.add(fx.underglowLight); this._cartGlow.underglowLight.push(fx.underglowLight); } }
        if(!o.material) return; const mats=Array.isArray(o.material)?o.material:[o.material];
        for(const mt of mats){ if(!mt||!mt.userData||seen.has(mt)) continue;
          if(mt.userData.brakeGlow) this._cartGlow.brake.push(mt);
          if(mt.userData.overdriveGlow) this._cartGlow.overdrive.push(mt);
          if(mt.userData.shieldRing){ this._cartGlow.shieldRing.push(mt); if(mt.userData.shieldRingBase===undefined) mt.userData.shieldRingBase=mt.opacity; }
          if(mt.userData.shieldX) this._cartGlow.shieldX.push(mt);
          if(mt.userData.brakeGlow||mt.userData.overdriveGlow||mt.userData.shieldRing||mt.userData.shieldX) seen.add(mt);
        } });
    }
    this._applyUnderglowVisuals();
  }
  _updateCartGlow(){
    const now=performance.now(), cg=this._cartGlow; if(!cg) return;
    const brakeSt=this.abilityState.brake, braking=!!(brakeSt&&brakeSt.until&&now<brakeSt.until);
    for(const mt of cg.brake) mt.emissiveIntensity=braking?2.2:0.8;
    // BUILD 0.12 — exhaust tips flare during OVERDRIVE and during the
    // BOOST (the boost is a sudden burst; the tips + flames sell it).
    const boosting=now<(this.boostUntil||0);
    for(const mt of cg.overdrive) mt.emissiveIntensity=(this.overdrive||boosting)?2.6:1.6;
    const flaring=now<(this._shieldFlareUntil||0);
    for(const mt of cg.shieldRing) mt.opacity=flaring?0.95:mt.userData.shieldRingBase;
    // BUILD 0.05 — with the Shield Booster the X idles brighter (2.4, as
    // built in cart.js), not at the plain shield's 1.8.
    const shieldXBase=(this.cfg.sandboxParts||[]).includes('shield')?2.4:1.8;
    for(const mt of cg.shieldX) mt.emissiveIntensity=flaring?3.2:shieldXBase;
    // BUILD 0.12 — boost flames: invisible at idle (scale 0.001), big and
    // flickering while the 4-second boost runs.
    const fs=boosting?(0.9+0.25*Math.sin(now*0.09)+0.15*Math.sin(now*0.031)):0.001;
    for(const f of (cg.flames||[])) f.scale.setScalar(fs);
  }
  /** Trigger an unlocked ability (see abilities.js). Returns false if locked or cooling down. */
  useAbility(id){
    const A=ABILITIES[id], now=performance.now(); if(!A||!this.cfg.abilities.includes(id)||this.finished) return false;
    const st=this.abilityState[id]||(this.abilityState[id]={readyAt:0,until:0}); if(now<st.readyAt) return false;
    const durMs=A.duration*1000;
    st.until=now+durMs; st.readyAt=now+A.cooldown*1000; if(A.start) A.start(this); this._emit('ability',{id}); this.audio.playChime(); return true;
  }
  _tickAbilities(){ const now=performance.now(); for(const id in this.abilityState){ const st=this.abilityState[id]; if(st.until&&now>=st.until){ st.until=0; const A=ABILITIES[id]; if(A&&A.end) A.end(this); } } }
  _abilityView(){ const now=performance.now(); return this.cfg.abilities.map(id=>{ const A=ABILITIES[id]; if(!A) return null; const st=this.abilityState[id]||{readyAt:0,until:0}; return {id,label:A.label,desc:A.desc,active:now<st.until,ready:now>=st.readyAt,pct:Math.max(0,Math.min(1,1-(st.readyAt-now)/(A.cooldown*1000)))}; }).filter(Boolean); }
  _camUp(){ return new THREE.Vector3(0,1,0).applyQuaternion(this.camera.quaternion); }
  _leadPoint(from,speed){ // predict where the player will be when a shot arrives
    const T=from.distanceTo(this.camera.position)/speed;
    return this.camera.position.clone().addScaledVector(this.playerVel,T*0.85);
  }
  turnAround(){ if(this.locomotion) this.locomotion.snap(Math.PI); }
  _spawnOrb(en,dir,c){
    this._orbGeo=this._orbGeo||new THREE.IcosahedronGeometry(1,1);
    const orb=new THREE.Mesh(this._orbGeo,new THREE.MeshBasicMaterial({color:c.col,transparent:true,opacity:1})); orb.scale.setScalar(c.size); orb.position.copy(en.position);
    orb.userData={dir:dir.clone(),speed:c.spd,dmg:c.dmg,origin:en.position.clone()}; this.scene.add(orb); this.enemyOrbs.push(orb);
  }
  _enemyFire(en){
    if(this.dev&&this.dev.noAttack) return;
    const u=en.userData, id=this.cfg.difficulty, T=this.cfg.tuning, A=this.cfg.archetypes[u.kind]||{};
    const spd=T.orbSpeedScale*(A.orbSpeed!=null?A.orbSpeed:u.isBoss?16+id*2:u.kind==='sniper'?28+id:u.kind==='tank'?12+id:13+id*1.5);
    const ctx={spd,col:u.isBoss?0xff0055:(A.col??0xff3366),dmg:u.dmg,size:A.orbSize??(u.kind==='sniper'?0.35:u.kind==='tank'?0.6:0.45),up:this._camUp()};
    ctx.base=this._leadPoint(en.position,spd).sub(en.position).normalize();
    (SHOTS[u.shot]||SHOTS.single)(this,en,u,ctx);
  }
  _targetHint(){
    const cam=this.camera, loc=this.locomotion; this._invQ=this._invQ||new THREE.Quaternion();
    let best=null,bs=1e9;
    for(const en of this.enemies){
      const u=en.userData; if(!u.alive||!u.active) continue;
      if(u.isBoss&&loc.pathProgress<this.cfg.bossRules.at-0.12) continue;
      const rel=en.position.clone().sub(cam.position), d=rel.length(); if(d>75) continue;
      let s=d; if(rel.dot(loc.tangent)<0) s*=2.5; if(en===this.hintTarget) s*=0.8;
      if(s<bs){ bs=s; best=en; }
    }
    this.hintTarget=best; if(!best){ this.hint=null; return; }
    const l=best.position.clone().sub(cam.position).applyQuaternion(this._invQ.copy(cam.quaternion).invert());
    const dyaw=Math.atan2(-l.x,-l.z), dpitch=Math.atan2(l.y,Math.hypot(l.x,l.z));
    const halfH=Math.atan(Math.tan(THREE.MathUtils.degToRad(cam.fov/2))*cam.aspect);
    this.hint={dyaw,dpitch,halfH,dist:Math.round(best.position.distanceTo(cam.position)),name:best.userData.name,
      on:l.z<0&&Math.abs(dyaw)<halfH*0.85&&Math.abs(dpitch)<0.55};
  }
  // Gentle auto-turn: after ~0.7s without input, ease the view until the target is near the center (not locked on).
  _assistLook(dt){
    const loc=this.locomotion, h=this.hint, st=this.cfg.settings, s=(st&&st.assist!=null)?st.assist:0.6;
    if(loc.mode!=='RAIL_SPLINE'||s<=0||this.isPointerDown||performance.now()-loc.lastInput<1400) return;
    const f=1-Math.exp(-2.4*s*dt);
    if(h&&h.dist<45){
      const cy=h.halfH*0.45, cp=0.3;
      loc.targetYaw+=Math.sign(h.dyaw)*Math.max(0,Math.abs(h.dyaw)-cy)*f;
      loc.targetPitch+=Math.sign(h.dpitch)*Math.max(0,Math.abs(h.dpitch)-cp)*f;
    } else if(performance.now()-loc.lastInput>1500){ loc.targetYaw-=loc.targetYaw*f*0.5; loc.targetPitch-=loc.targetPitch*f*0.5; }
  }
  _emitHud(alertText=null,damageFlash=false){
    const loc=this.locomotion, h=this.hint;
    const state=({
      coins:this.coins,combo:this.combo,health:this.health,maxHealth:this.maxHealth,empCharge:Math.floor(this.empCharge),kills:this.kills,
      shotsFired:this.shotsFired,shotsHit:this.shotsHit,fps:this.fps,mode:loc?loc.mode:'RAIL_SPLINE',
      progressPct:Math.min(100,Math.floor((loc?loc.pathProgress:0)*100)),combatAlert:alertText,damageFlash,
      enemiesAlive:this.devEnemyCount(),
      hint:h?{dyaw:h.dyaw,dpitch:h.dpitch,dist:h.dist,on:h.on,name:h.name}:null,
      hitDir:(this.lastHit&&performance.now()/1000-this.lastHit.t<1.4)?{...this._dirTo(this.lastHit.pos),age:performance.now()/1000-this.lastHit.t}:null,
      threats:this._threats(), reticle:this.reticle, abilities:this._abilityView(),
      neon:!!(this.cfg.underglowOwned&&this.cfg.underglowOn),
      bossState:loc&&loc.pathProgress>=this.cfg.bossRules.stallAt&&this.boss.userData.alive?{name:this.cfg.bossName,hp:Math.max(0,this.boss.userData.health),maxHp:this.boss.userData.maxHealth}:null,
      introFade:this.intro&&this.intro.active?Math.max(0,1-this.intro.t/1.5):0,
      outroFade:this.outro?this.outro.fade||0:0
    });
    if(this.cb.onStateUpdate) this.cb.onStateUpdate(state); this._emit('state',state);
  }
  _startMainLoop(){
    let hudClock=0, frames=0, fpsTimer=0;
    this.playerVel=new THREE.Vector3(); this._prevPos=new THREE.Vector3(); this._velInit=false; this.comboTimer=0; this.hint=null; this.lastShot=0;
    this.stallWindows=this.cfg.ambushes.map(w=>({a:w.a,b:w.b,timeout:w.timeout??14,speed:w.speed??0.06,cleared:false,t:0}));
    const tick=()=>{
      this.animId=requestAnimationFrame(tick);
      if(this.finished) return;
      if(this.paused){ this.clock.getDelta(); this.fx.render(true); return; }
      const dt=Math.min(this.clock.getDelta(),0.05)*this.timeScale;
      hudClock+=dt; fpsTimer+=dt; frames++;
      if(fpsTimer>=0.5){
        this.fps=Math.round(frames/fpsTimer);
        if(this.fps<42&&this.currentPixelRatio>1.0){ this.currentPixelRatio=Math.max(1.0,this.currentPixelRatio-0.25); this.renderer.setPixelRatio(this.currentPixelRatio); }
        frames=0; fpsTimer=0;
      }
      const spring=this.recoilPos.clone().multiplyScalar(-150);
      this.recoilVel.addScaledVector(spring,dt); this.recoilVel.multiplyScalar(Math.max(0,1-14*dt)); this.recoilPos.addScaledVector(this.recoilVel,dt);

      const loc=this.locomotion, pp=loc.pathProgress, cam=this.camera;
      // BUILD 0.12 — the cart only stalls for enemies the player can
      // actually see and shoot (within the darkness see-range). The old
      // fixed 34u engage range sat BEYOND the 30u fog edge, so the cart
      // could stall for enemies hiding in the dark that nobody could shoot.
      const nearby=this.enemies.filter(e=>e.userData.alive&&e.userData.active&&!e.userData.isBoss&&e.position.distanceTo(cam.position)<=this._seeRange());
      let speedMult=1.0, alertMsg=null;
      if(pp>=this.cfg.bossRules.stallAt&&this.boss.userData.alive){ speedMult=0; alertMsg=`BOSS ARENA: ${this.cfg.bossName}`; } // hard gate (Game Off S5): the cart stops dead at the stall until the boss dies — no more crawling to the finish with it alive
      else for(const w of this.stallWindows){
        if(w.cleared||pp<w.a||pp>w.b) continue;
        if(nearby.length>0&&w.t<w.timeout){ speedMult=w.speed; w.t+=dt; alertMsg='TRACK STALLED! CLEAR THE AMBUSH!'; }
        else if(nearby.length===0&&pp>w.a+0.01) w.cleared=true;
        if(w.t>=w.timeout) w.cleared=true;
        break;
      }
      // Dev auto-play: stalled at the boss arena — wear the boss down so the
      // level always completes on its own (8 damage per game-second).
      if(this.dev.autoPlay&&this.boss.userData.alive&&pp>=this.cfg.bossRules.stallAt){
        this._devBossDps=(this._devBossDps||0)+dt;
        if(this._devBossDps>=1){ this._devBossDps=0; this._damageEnemy(this.boss,8); }
      }

      this._targetHint();
      this._scheme().update(this,dt);
      this._updateReticleLock(); this._devAutoFire(); // BUILD 0.12: no player auto-fire — lock indicator only + dev auto-play harness
      speedMult*=(0.85+0.15*Math.sin(this.clock.elapsedTime*0.45))*this.speedScale; // slow creeping surge
      // BUILD 0.12 — Exhaust Boost: a sudden burst forward for 4 seconds
      // (Chris, Dec 7 — the design doc said 5s; the boost did nothing at
      // all before this because no ability ever set boostUntil). x1.8 on
      // the rail speed while it runs; the flames + tip glow sell it.
      if(performance.now()<(this.boostUntil||0)) speedMult*=1.8;
      loc.update(dt,this.recoilPos,speedMult);
      this._updateCinematic(dt); // intro / boss-outro chase cam (overrides the camera when active)
      if(this.finished) return; // outro fade can finish the level mid-tick
      if(this._velInit) this.playerVel.lerp(loc.position.clone().sub(this._prevPos).divideScalar(Math.max(dt,0.001)),0.2); this._prevPos.copy(loc.position); this._velInit=true;
      this.playerLight.position.copy(cam.position);
      // BUILD 0.12 — the cart's own light runs brighter while the Neon
      // Underglow is switched on (it IS the lantern; there is no lantern
      // ability anymore). Off: dim (8, 60u). On: brighter, further.
      const _ug=!!(this.cfg.underglowOwned&&this.cfg.underglowOn);
      this.playerLight.intensity=_ug?14:8;
      this.playerLight.distance=_ug?90:60;
      // Shadow frustum follows the camera so the 1024 map stays sharp nearby.
      this.sun.position.copy(cam.position).add(new THREE.Vector3(25,50,30)); this.sun.target.position.copy(cam.position); this.sun.target.updateMatrixWorld();
      if(this._bossLight){ const bu=this.boss.userData; if(bu.alive&&this.boss.visible){ this._bossLight.visible=true; this._bossLight.position.copy(this.boss.position).addScaledVector(cam.position.clone().sub(this.boss.position).normalize(),10); this._bossLight.position.y+=3; } else this._bossLight.visible=false; }
      if(this.railDust) this.railDust.rotation.y+=dt*0.005;
      if(this.codeRain) for(const p of this.codeRain) p.userData.rainTex.offset.y+=p.userData.rainSpeed*dt; // code falls
      this.audio.updateListener(cam);
      if(this.cb.onReticle){ const sc=this._scheme(), r=sc.reticle(this); this.cb.onReticle(r.x,r.y,this.locked,sc.id); }
      this._updateHands(dt); // P7: throw animation
      // Third-person (intro/outro): the cockpit stays hidden and the camera
      // is the chase cam; otherwise the cockpit rides on the camera.
      this.cockpit.visible=!this._thirdPerson;
      // BUILD 0.07 — pull the cockpit back + down so the steering wheel,
      // hands and hood take up less of the frame (Chris's marked-up HUD:
      // "less visuals of the cart and ego"). A uniform transform of the
      // cockpit group, so the hand-on-wheel alignment is untouched.
      if(!this._thirdPerson){ this.cockpit.position.copy(cam.position); this.cockpit.quaternion.copy(cam.quaternion); this.cockpit.translateZ(this.recoilPos.z-0.45); this.cockpit.translateY(-0.10); }
      this.empCharge=Math.min(100,this.empCharge+dt*this.cfg.rules.empRegen);
      const RL=this.cfg.rules; this.comboTimer+=dt; if(this.comboTimer>RL.comboDecay&&this.combo>1){ this.combo--; this.comboTimer=RL.comboDecay/2; }
      if(RL.regen>0) this.health=Math.min(this.maxHealth,this.health+RL.regen*dt);

      if(!this.outro&&loc.pathProgress>=this.cfg.rules.finishAt){ // outro owns the finish while it runs
        this._finish(true);
        return;
      }
      if(this.health<=0){
        this._finish(false);
        return;
      }

      this.hazards.forEach(h=>{ if(!h.visible&&h.userData.alive&&pp>=h.userData.t-this.cfg.tuning.wakeLead) h.visible=true; });
      this.enemies.forEach(en=>{
        const u=en.userData; if(!u.alive) return;
        if(!u.active){                                           // encounters wake up as you approach (BUILD 0.12: per-enemy wakeLead jitter)
          if(pp>=u.t-(u.wakeLead??this.cfg.tuning.wakeLead)){ u.active=true; en.visible=true; u.spawnAge=0; this.physics.addBody(u.body); this._emit('enemyWake',{name:u.name,kind:u.kind,boss:u.isBoss}); } else return;
        }
        u.spawnAge+=dt; if(u.spawnAge<1.2) en.scale.setScalar(Math.max(0.01,u.spawnAge/1.2));   // creep in
        if(this.cfg.tuning.despawnBehind!==false&&!u.isBoss&&en.position.clone().sub(cam.position).dot(loc.tangent)<-16){ this._despawn(en); return; } // slip away once passed: nothing shoots you from behind
        if(u.face) u.core.lookAt(cam.position); else u.core.rotation.y+=2.2*dt;
        u.ring.rotation.z-=3.5*dt; u.orbitAngle+=dt*1.6;
        u.hpBg.lookAt(cam.position); u.hpFill.lookAt(cam.position);
        const dist=en.position.distanceTo(cam.position);
        u.ring.visible=dist<26||u.diving;                       // role ring only revealed up close
        u.hpBg.visible=u.hpFill.visible=u.health<u.maxHealth;   // health bar only once wounded
        const bh=BEHAVIORS[u.isBoss?'boss':u.kind]||BEHAVIORS.shooter; if(bh.update(this,en,u,dt,dist)===true) return;
      });

      this.physics.step(dt);
      this._tickAbilities();
      this._updateCartGlow();
      this.plugins.forEach(p=>p.update&&p.update(dt,this));

      for(let i=this.projectiles.length-1;i>=0;i--){
        const p=this.projectiles[i], u=p.userData;
        if(u.homing>0){                                       // Tier 4: seeking shots
          let best=null,bd=75;
          for(const en of this.enemies){
            if(!en.userData.alive||!en.userData.active) continue;
            const d=en.position.distanceTo(p.position); if(d>=bd) continue;
            if(en.position.clone().sub(p.position).normalize().dot(u.vel.clone().normalize())>0.8){ best=en; bd=d; }
          }
          if(best){ const sp=u.vel.length(); u.vel.lerp(best.position.clone().sub(p.position).normalize().multiplyScalar(sp),Math.min(1,u.homing*dt)); u.vel.setLength(sp); }
        }
        u.prevPos.copy(p.position); u.vel.y+=u.gravityDrop*dt; p.position.addScaledVector(u.vel,dt); p.rotation.y+=26*dt; u.ttl-=dt;
        let hit=false;
        for(let k=this.enemyOrbs.length-1;k>=0;k--){
          if(PhysicsWorld3D.intersectSegmentSphere(u.prevPos,p.position,this.enemyOrbs[k].position,2.2)){
            hit=true; this.shotsHit++; // shooting an enemy orb pays 0 coins (design §3.1)
            this.audio.playSpatialExplosion(this.enemyOrbs[k].position,0.5); this.vfx.emitBurst(this.enemyOrbs[k].position,0x00f3ff,12,22);
            this.scene.remove(this.enemyOrbs[k]); this.enemyOrbs.splice(k,1); break;
          }
        }
        if(!hit) for(const hz of this.hazards){
          if(hz.userData.alive&&hz.visible&&PhysicsWorld3D.intersectSegmentSphere(u.prevPos,p.position,hz.position,2.7)){
            hit=true; this.shotsHit++;
            if(hz.userData.crackTower){
              // Crack tower: each hit worsens the cracks; the core stays
              // shootable until the 3rd hit bores the tunnel through.
              if(this._damageCrackTower(hz)){ hz.userData.alive=false; hz.visible=false; }
            } else {
              hz.userData.alive=false; hz.visible=false;
              this.audio.playSpatialExplosion(hz.position,1.4); this.vfx.emitBurst(hz.position,0xff0055,32,34); this._spawnShockwave(hz.position,0xff0055,17);
            }
            this.enemies.forEach(en=>{
              if(en.userData.alive&&en.userData.active&&en.position.distanceTo(hz.position)<17){
                en.userData.body.applyImpulse(en.position.clone().sub(hz.position).normalize().multiplyScalar(32)); this._damageEnemy(en,4);
              }
            });
            break;
          }
        }
        if(!hit) for(const en of this.enemies){
          const eu=en.userData; if(!eu.alive||!eu.active||u.hitSet.has(en)) continue;
          if(PhysicsWorld3D.intersectSegmentSphere(u.prevPos,p.position,en.position,eu.hitR)){
            u.hitSet.add(en); this.shotsHit++;
            eu.body.applyImpulse(u.vel.clone().normalize().multiplyScalar(10));
            this._damageEnemy(en,u.damage);
            if(u.splash>0) this._splash(en.position,u.splash,1,en);   // Tier 3+: splash
            if(u.pierce>0) u.pierce--; else hit=true;                 // Tier 4: pierce
            break;
          }
        }
        if(hit||u.ttl<=0){ this.scene.remove(p); this.projectiles.splice(i,1); }
      }

      for(let i=this.enemyOrbs.length-1;i>=0;i--){
        const orb=this.enemyOrbs[i];
        orb.position.addScaledVector(orb.userData.dir,orb.userData.speed*dt);
        const d=orb.position.distanceTo(cam.position);
        orb.material.opacity=Math.min(1,Math.max(0.12,(d-1.5)/7)); // fade out as it reaches the lens
        if(d<2.0){ this._playerHit(orb.userData.dmg||8,alertMsg,orb.userData.origin); this.scene.remove(orb); this.enemyOrbs.splice(i,1); continue; }
        if(d>95){ this.scene.remove(orb); this.enemyOrbs.splice(i,1); }
      }

      this.vfx.update(dt);
      this.decoys.forEach(d=>{ d.rotation.y+=0.12*dt; });
      for(let i=this.shockwaves.length-1;i>=0;i--){
        const sw=this.shockwaves[i];
        sw.userData.scale+=(sw.userData.maxScale-sw.userData.scale)*10*dt; sw.scale.setScalar(sw.userData.scale); sw.material.opacity-=3.0*dt;
        if(sw.material.opacity<=0.04){ this.scene.remove(sw); this.shockwaves.splice(i,1); }
      }
      if(hudClock>=0.08){ hudClock=0; this._emitHud(alertMsg,false); }
      this.fx.render();
    };
    tick();
  }
  dispose(){
    cancelAnimationFrame(this.animId);
    if(this._codeRainBase) this._codeRainBase.dispose();
    window.removeEventListener('resize',this._onResize);
    window.removeEventListener('pointerdown',this._onDown); window.removeEventListener('pointermove',this._onMove); window.removeEventListener('pointerup',this._onUp); window.removeEventListener('keydown',this._onKey); window.removeEventListener('keyup',this._onKey);
    this.plugins.forEach(p=>p.dispose&&p.dispose(this));
    if(this.vfx) this.vfx.dispose();
    this.scene.traverse(o=>{ if(o.geometry) o.geometry.dispose(); if(o.material) (Array.isArray(o.material)?o.material:[o.material]).forEach(m=>{ ['map','normalMap','bumpMap'].forEach(k=>m[k]&&m[k].dispose()); m.dispose(); }); });
    if(this.renderer){ this.renderer.dispose(); if(this.renderer.domElement.parentNode) this.renderer.domElement.parentNode.removeChild(this.renderer.domElement); }
    if(this.audio.ctx) this.audio.ctx.close().catch(()=>{});
  }
}

Omni3DEngine.registerControlScheme=registerControlScheme;
Omni3DEngine.registerBehavior=registerBehavior;

Omni3DEngine.registerTrack=registerTrack;
Omni3DEngine.registerShot=registerShot;
Omni3DEngine.registerProjectile=registerProjectile;
Omni3DEngine.registerAbility=registerAbility;
