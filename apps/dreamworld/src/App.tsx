
import { useEffect, useRef, useState } from "react";
import * as THREE from "three";
import { GLTFLoader } from "three/examples/jsm/loaders/GLTFLoader.js";
import * as SkeletonUtils from "three/examples/jsm/utils/SkeletonUtils.js";
import { DREAMWORLD_PROJECT } from "@dreamworld/schema";
import { FixedLoop, PerfGovernor, QUALITY, detectQuality, detectRenderer, SaveStore } from "@dreamworld/engine-core";
import { CoinBank, HUD_HINT, NIGHTS, TAVERN_DOORS, UPGRADES, buyUpgrade, mapGamepad, padMenuStep, planWaves, seeRange, xWeaponForProgress } from "@dreamworld/game-logic";
import { MeshoptDecoder } from "three/examples/jsm/libs/meshopt_decoder.module.js";
import XFactorViewer from "./XFactorViewer";
import Peer, { type DataConnection } from "peerjs";

/** Dreamworld 0.14 — Phase 3-5 production shell.
 * Wonderland first level: ~4x track, GLB enemies standing/fighting on
 * floating "air-ground" platforms (land rules in the sky), Alice caged in
 * the background foreshadowing DREAMFALL, Red Queen boss stall at the end.
 * Perf: instancing, pooled projectiles/particles, proximity model streaming,
 * animation + visibility culling, dynamic pixel-ratio governor. */
type EncDef = { id:string; name:string; model:string; progress:number; lateral:number; altitude:number;
  height:number; hp:number; damage:number; coins:number; boss?:boolean; walk:string; attack:string; idle:string };
const KIND_MODEL: Record<string,{model:string;walk:string;attack:string;idle:string;damage:number;coins:number}> = {
  "card-knight-sentry":{model:"card-knight-sentry",walk:"Walk",attack:"Attack",idle:"Idle",damage:6,coins:3},
  "card-knight-spades":{model:"card-knight-spades",walk:"Walk",attack:"Attack",idle:"Idle",damage:7,coins:3},
  "card-knight-hearts":{model:"card-knight-hearts",walk:"Walk",attack:"Attack",idle:"Idle",damage:8,coins:4},
  "phantom-trickster":{model:"phantom-trickster",walk:"Walk",attack:"Attack_Scepter",idle:"Idle",damage:14,coins:12},
  "mad-teapot":{model:"neon-royal-teapot",walk:"Walk",attack:"Attack",idle:"Idle",damage:9,coins:5},
  "cheshire":{model:"cheshire-hq",walk:"Walk",attack:"Attack",idle:"Idle",damage:10,coins:5},
  "mad-hatter":{model:"mad-hatter-brute",walk:"skip_maniacal",attack:"hat_throw",idle:"dance",damage:11,coins:7},
  "red-queen":{model:"red-queen",walk:"Glide",attack:"HeartVolley",idle:"Idle",damage:16,coins:20},
};
/** Encounters come from the schema manifest — the same data Dream Engine edits. */
const ENCOUNTERS: EncDef[] = DREAMWORLD_PROJECT.levels[1]!.encounters
  .filter(e=>e.hostile)
  .map(e=>{const k=KIND_MODEL[e.kind]!;return {id:e.id,name:e.name,model:k.model,progress:e.at,
    lateral:e.position[0],altitude:Math.max(2,e.altitude),height:e.scale*4.0,hp:e.hp,
    damage:k.damage,coins:k.coins,boss:e.role==="boss",walk:k.walk,attack:k.attack,idle:k.idle};});
const DIALOGUE: [number,string][] = [[.02,"xFactor: You built this kart. I just ride it — hold on."],
  [.13,"xFactor: Card Knights. In the sky. Standing on nothing, fighting like it's solid ground."],
  [.27,"xFactor: That teapot is pouring something I do NOT want to taste."],
  [.38,"xFactor: That cage drifting out there… someone's in it. Not our road. Eyes forward."],
  [.58,"xFactor: Hatter's throwing more than hats now."],
  [.78,"xFactor: The cage again. Whatever she's keeping, it's for later. The Queen guards the way OUT."],
  [.9,"Red Queen: NO ONE LEAVES MY REALM! OFF WITH THEIR HEADS!"],[.97,"xFactor: We ride out of her court — together."]];
const MODEL_BASE = "/models/wonderland/";
type Screen = "hub"|"shop"|"guide"|"settings"|"nightmare"|"hall"|"game"|"pause"|"win"|"lose";

export default function App(){
  const mount=useRef<HTMLDivElement>(null);
  const [screen,setScreen]=useState<Screen>("hub");
  const [hud,setHud]=useState({fps:0,tier:detectQuality(),renderer:"…",coins:0,hp:100,boss:-1,draws:0,tris:0,progress:0,loaded:"0/11"});
  const [shots,setShots]=useState(0); const [line,setLine]=useState("");
  const [speed,setSpeed]=useState(1); const [coop,setCoop]=useState("");
  const [role,setRole]=useState<"solo"|"host"|"guest">("solo");
  const [coopStatus,setCoopStatus]=useState("Solo — or host/join online coop (two phones, same kart)");
  const [aimMode,setAimMode]=useState<"auto"|"manual">("manual");
  const [mortarCd,setMortarCd]=useState(0);
  const [padName,setPadName]=useState("");
  const [reticle,setReticle]=useState({x:.5,y:.45,on:false});
  const [aliceHelp,setAliceHelp]=useState(false);
  const screenRef=useRef(screen); screenRef.current=screen;
  const reticleRef=useRef(reticle); reticleRef.current=reticle;
  const connRef=useRef<DataConnection|null>(null); const peerRef=useRef<Peer|null>(null);
  const roleRef=useRef(role); roleRef.current=role;
  const aimRef=useRef(aimMode); aimRef.current=aimMode;
  const remoteRef=useRef<((m:any)=>void)|null>(null);
  const sendCoop=(m:any)=>{try{connRef.current?.send(m);}catch{}};
  const wireConn=(c:DataConnection,r:"host"|"guest")=>{connRef.current=c;
    c.on("open",()=>{setRole(r);setCoopStatus(r==="host"?"P2 joined! You ride the SAME kart — press BEGIN THE NIGHT":"Joined! You ride the SAME kart as P2 — Heartbreaker Mortar unlocked. Waiting for host to start…");
      c.send({t:"hello",role:r});});
    c.on("data",(m:any)=>{ if(m?.t==="start"&&r==="guest")setScreen("game"); remoteRef.current?.(m); });
    c.on("close",()=>setCoopStatus("Partner disconnected — solo continues, shared HP/coins kept"));
    c.on("error",()=>setCoopStatus("Coop connection error — check code / retry"));};
  const hostCoop=()=>{const code=Array.from({length:6},()=>"ABCDEFGHJKMNPQRSTUVWXYZ23456789"[Math.floor(Math.random()*31)]).join("");
    setCoop(code);setCoopStatus(`Hosting… share code ${code} — waiting for P2 (keep this screen open)`);
    const peer=new Peer(`dreamworld-${code.toLowerCase()}`);peerRef.current=peer;
    peer.on("connection",c=>wireConn(c,"host"));
    peer.on("error",e=>setCoopStatus(`Host error (${e.type}) — tap Host again for a new code`));};
  const joinCoop=()=>{const code=coop.trim().toUpperCase();if(code.length<4){setCoopStatus("Enter the host's 6-letter code first");return;}
    setCoopStatus(`Joining ${code}…`);const peer=new Peer();peerRef.current=peer;
    peer.on("open",()=>wireConn(peer.connect(`dreamworld-${code.toLowerCase()}`,{reliable:true}),"guest"));
    peer.on("error",e=>setCoopStatus(`Join failed (${e.type}) — wrong code or host not waiting`));};
  const saveRef=useRef(new SaveStore().load());
  const [coins,setCoins]=useState(saveRef.current.chaosCoins);
  const [owned,setOwned]=useState<string[]>([]);
  const fireRef=useRef<((x:number,y:number)=>void)|null>(null);
  const pauseRef=useRef(false);
  useEffect(()=>{detectRenderer().then(r=>setHud(h=>({...h,renderer:r})));
    if("serviceWorker" in navigator) navigator.serviceWorker.register("/sw.js").catch(()=>{});},[]);
  const buy=(id:string)=>{const r=buyUpgrade({coins,owned,underglowOn:false,night:1},id);
    if(r.ok){setCoins(r.state.coins);setOwned(r.state.owned);saveRef.current.chaosCoins=r.state.coins;new SaveStore().save(saveRef.current);}};
  // Controller everywhere: menus (dpad/stick + A/B), hub/town/hall orbit
  // (viewer reads stick), gameplay aim reticle + RT/A fire, Start pause.
  useEffect(()=>{
    let raf=0; const prev={fire:false,confirm:false,back:false,pause:false,step:0,switchWeapon:false,reload:false,melee:false,equipment:false,sprint:false};
    const onPad=(e:GamepadEvent)=>setPadName(e.gamepad.id.slice(0,42));
    addEventListener("gamepadconnected",onPad);
    const tick=()=>{raf=requestAnimationFrame(tick);
      const pad=[...navigator.getGamepads?.()??[]].find(Boolean); if(!pad)return;
      if(!padName)setPadName(pad.id.slice(0,42));
      const p=mapGamepad(pad.axes,pad.buttons); const scr=screenRef.current;
      if(scr==="game"){
        const r=reticleRef.current;
        const aimStep=p.zoom?.006:.016; // LT = Halo zoom: precision aim
        const nx=Math.min(.98,Math.max(.02,r.x+p.aimX*aimStep)), ny=Math.min(.95,Math.max(.05,r.y+p.aimY*aimStep));
        if(nx!==r.x||ny!==r.y||!r.on)setReticle({x:nx,y:ny,on:true});
        if(p.fire&&!prev.fire)fireRef.current?.(nx*innerWidth,ny*innerHeight);
        if(p.melee&&!prev.melee)fireRef.current?.(innerWidth/2,innerHeight/2); // RB melee star-burst at center
        if(p.switchWeapon&&!prev.switchWeapon){const m=aimRef.current==="auto"?"manual":"auto";setAimMode(m);sendCoop({t:"aim",mode:m});} // Y
        if(p.equipment&&!prev.equipment)setSpeed(v=>v>=4?1:v*2); // LB equipment: ride boost cycle
        if(p.sprint&&!prev.sprint)setSpeed(v=>v===1?2:1); // LS click sprint
        if(p.pause&&!prev.pause)setScreen("pause");
      }else if(scr==="pause"){
        if((p.pause&&!prev.pause)||(p.confirm&&!prev.confirm))setScreen("game");
        if(p.back&&!prev.back)setScreen("hub");
      }else{
        const step=padMenuStep(p);
        if(step&&step!==prev.step){
          const els=[...document.querySelectorAll<HTMLButtonElement>("button:not(:disabled)")];
          const i=els.indexOf(document.activeElement as HTMLButtonElement);
          els[(i+step+els.length)%els.length]?.focus();
        }
        prev.step=step;
        if(p.confirm&&!prev.confirm)(document.activeElement as HTMLButtonElement)?.click?.();
        if(p.back&&!prev.back&&scr!=="hub")setScreen("hub");
      }
      prev.fire=p.fire;prev.confirm=p.confirm;prev.back=p.back;prev.pause=p.pause;prev.switchWeapon=p.switchWeapon;prev.reload=p.reload;prev.melee=p.melee;prev.equipment=p.equipment;prev.sprint=p.sprint;
    };
    raf=requestAnimationFrame(tick);
    return()=>{cancelAnimationFrame(raf);removeEventListener("gamepadconnected",onPad);};
  // eslint-disable-next-line react-hooks/exhaustive-deps
  },[padName]);
  useEffect(()=>{
    if(screen!=="game"&&screen!=="pause")return; if(!mount.current)return;
    pauseRef.current=screen==="pause"; if(screen==="pause")return;
    const level=DREAMWORLD_PROJECT.levels[1]!;
    let pts=level.trackPoints.map(p=>new THREE.Vector3(p[0],p[1],p[2]));
    const rawLen=pts.reduce((s,p,i)=>i?s+p.distanceTo(pts[i-1]!):0,0);
    if(rawLen<700) pts=pts.map(p=>new THREE.Vector3(p.x*2.2,p.y*1.6,p.z*4.2)); // guarantee >=4x first level
    const curve=new THREE.CatmullRomCurve3(pts);
    const trackLen=curve.getLength();
    const renderer=new THREE.WebGLRenderer({antialias:true,powerPreference:"high-performance"});
    const governor=new PerfGovernor(detectQuality());
    renderer.setPixelRatio(Math.min(devicePixelRatio,QUALITY[governor.tier].pixelRatioCap));
    renderer.setSize(mount.current.clientWidth,mount.current.clientHeight);
    renderer.toneMapping=THREE.ACESFilmicToneMapping; renderer.toneMappingExposure=1.15;
    renderer.outputColorSpace=THREE.SRGBColorSpace;
    renderer.shadowMap.enabled=true;renderer.shadowMap.type=THREE.PCFSoftShadowMap;
    mount.current.appendChild(renderer.domElement);
    const scene=new THREE.Scene(); scene.background=new THREE.Color(0x12042b);
    scene.fog=new THREE.FogExp2(0x1b0638,0.0058);
    const camera=new THREE.PerspectiveCamera(68,mount.current.clientWidth/mount.current.clientHeight,.1,900);
    // --- Visual pass 1: sky dome shader, stars, moon ---
    const sky=new THREE.Mesh(new THREE.SphereGeometry(760,24,16),new THREE.ShaderMaterial({side:THREE.BackSide,depthWrite:false,
      vertexShader:"varying vec3 vP;void main(){vP=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}",
      fragmentShader:"varying vec3 vP;void main(){float h=normalize(vP).y*.5+.5;vec3 c=mix(vec3(.05,.01,.14),vec3(.45,.05,.55),pow(h,1.6));c=mix(c,vec3(0.,.75,.85),pow(max(h-.55,0.),2.)*1.4);gl_FragColor=vec4(c,1.);}"}));
    scene.add(sky);
    const starGeo=new THREE.BufferGeometry(); const sp=new Float32Array(900*3);
    for(let i=0;i<900;i++){const a=Math.random()*Math.PI*2,e=Math.random()*.9+.08,r=700;
      sp.set([Math.cos(a)*Math.cos(e)*r,Math.sin(e)*r,Math.sin(a)*Math.cos(e)*r-300],i*3);}
    starGeo.setAttribute("position",new THREE.BufferAttribute(sp,3));
    scene.add(new THREE.Points(starGeo,new THREE.PointsMaterial({color:0xcffafe,size:2.2,sizeAttenuation:false,transparent:true,opacity:.85})));
    const moon=new THREE.Mesh(new THREE.CircleGeometry(46,40),new THREE.MeshBasicMaterial({color:0xfef9c3,fog:false}));
    moon.position.set(-260,300,-640); scene.add(moon);
    const moonGlow=new THREE.Mesh(new THREE.CircleGeometry(78,40),new THREE.MeshBasicMaterial({color:0xf59e0b,transparent:true,opacity:.18,fog:false}));
    moonGlow.position.copy(moon.position).z-=2; scene.add(moonGlow);
    scene.add(new THREE.HemisphereLight(0xa78bfa,0x1e1b4b,1.25));
    const key=new THREE.DirectionalLight(0xffffff,2.4); key.position.set(30,60,20); key.castShadow=true;
    key.shadow.mapSize.set(1024,1024); key.shadow.camera.left=-45;key.shadow.camera.right=45;key.shadow.camera.top=45;key.shadow.camera.bottom=-45;key.shadow.camera.far=220; scene.add(key,key.target);
    const rim=new THREE.DirectionalLight(0xff007f,1.1); rim.position.set(-40,20,-60); scene.add(rim);
    // --- Visual pass 2: checker Wonderland floor far below + instanced islands/crystals/arches ---
    const cv=document.createElement("canvas"); cv.width=cv.height=128; const cx=cv.getContext("2d")!;
    cx.fillStyle="#1c0a3d";cx.fillRect(0,0,128,128);cx.fillStyle="#2a1259";cx.fillRect(0,0,64,64);cx.fillRect(64,64,64,64);
    const checker=new THREE.CanvasTexture(cv); checker.wrapS=checker.wrapT=THREE.RepeatWrapping; checker.repeat.set(90,90);
    checker.anisotropy=QUALITY[governor.tier].anisotropy;
    const floor=new THREE.Mesh(new THREE.PlaneGeometry(1600,1600),new THREE.MeshStandardMaterial({map:checker,roughness:.9}));
    floor.rotation.x=-Math.PI/2; floor.position.set(0,-26,-trackLen*.45); scene.add(floor);
    const m4=new THREE.Matrix4(),q=new THREE.Quaternion(),up=new THREE.Vector3(0,1,0),one=new THREE.Vector3(1,1,1);
    const islands=new THREE.InstancedMesh(new THREE.ConeGeometry(6,9,7),
      new THREE.MeshStandardMaterial({color:0x312e81,emissive:0x7c3aed,emissiveIntensity:.22,flatShading:true}),90);
    for(let i=0;i<90;i++){const p=curve.getPointAt(i/90);const side=i%2?1:-1;
      q.setFromEuler(new THREE.Euler(Math.PI,i*1.7,0));
      m4.compose(new THREE.Vector3(p.x+side*(24+(i*13)%46),p.y-8+(i%7)*2.4,p.z),q,new THREE.Vector3(1+(i%4)*.5,1+(i%3)*.6,1+(i%4)*.5));
      islands.setMatrixAt(i,m4);}
    scene.add(islands);
    const crystals=new THREE.InstancedMesh(new THREE.OctahedronGeometry(.4),
      new THREE.MeshStandardMaterial({color:0x0891b2,emissive:0x06b6d4,emissiveIntensity:.55,roughness:.15,metalness:.1}),180);
    for(let i=0;i<180;i++){const p=curve.getPointAt(i/180);
      q.setFromEuler(new THREE.Euler(i,i*2.3,0));
      m4.compose(new THREE.Vector3(p.x+Math.sin(i*7.3)*(10+(i%13)),p.y+2+(i%11),p.z),q,one);crystals.setMatrixAt(i,m4);}
    scene.add(crystals);
    const arches=new THREE.InstancedMesh(new THREE.TorusGeometry(7,.32,8,28,Math.PI),
      new THREE.MeshStandardMaterial({color:0xff007f,emissive:0xff007f,emissiveIntensity:1.1,metalness:.5,roughness:.3}),26);
    for(let i=0;i<26;i++){const t=i/25,p=curve.getPointAt(t),tan=curve.getTangentAt(t);
      q.setFromRotationMatrix(new THREE.Matrix4().lookAt(new THREE.Vector3(),tan,up));
      m4.compose(new THREE.Vector3(p.x,p.y+.4,p.z),q,one);arches.setMatrixAt(i,m4);}
    scene.add(arches);
    // --- Rail: instanced sleepers + twin neon tubes (3 draw calls) ---
    const railPts=curve.getSpacedPoints(720);
    const sleepers=new THREE.InstancedMesh(new THREE.BoxGeometry(3.6,.14,.55),
      new THREE.MeshStandardMaterial({color:0x1e1b4b,emissive:0x7c3aed,emissiveIntensity:.45}),railPts.length);
    railPts.forEach((p,i)=>{const t=curve.getTangentAt(i/(railPts.length-1));
      q.setFromRotationMatrix(new THREE.Matrix4().lookAt(new THREE.Vector3(),t,up));
      m4.compose(p,q,one);sleepers.setMatrixAt(i,m4);});
    scene.add(sleepers);
    for(const side of[-1.45,1.45]){
      const rp=railPts.filter((_,i)=>i%2===0).map((p,i,a)=>{const t=curve.getTangentAt(i/(a.length-1));
        const s=new THREE.Vector3().crossVectors(up,t).normalize().multiplyScalar(side);
        return p.clone().add(s).add(new THREE.Vector3(0,.28,0));});
      scene.add(new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(rp),360,.08,6),
        new THREE.MeshStandardMaterial({color:0x00f3ff,emissive:0x00f3ff,emissiveIntensity:2})));}
    // --- Kart (player-built) + xFactor GLB rider ---
    const kart=new THREE.Group();
    const body=new THREE.Mesh(new THREE.BoxGeometry(1.8,.45,2.7),
      new THREE.MeshStandardMaterial({color:0xff007f,metalness:.65,roughness:.25}));body.position.y=.55;kart.add(body);
    const nose=new THREE.Mesh(new THREE.ConeGeometry(.75,1.5,4),
      new THREE.MeshStandardMaterial({color:0x7c3aed,metalness:.6,roughness:.3,flatShading:true}));
    nose.rotation.set(Math.PI/2,Math.PI/4,0);nose.position.set(0,.55,1.9);kart.add(nose);
    const spoiler=new THREE.Mesh(new THREE.BoxGeometry(1.7,.1,.45),
      new THREE.MeshStandardMaterial({color:0x00f3ff,emissive:0x00f3ff,emissiveIntensity:.7,metalness:.5}));
    spoiler.position.set(0,1.25,-1.35);kart.add(spoiler);
    const underglowOn=owned.includes("neon-underglow");
    const glow=new THREE.PointLight(0xff007f,underglowOn?26:10,11);glow.position.y=.25;kart.add(glow);
    const head=new THREE.SpotLight(0xbff6ff,60,55,.5,.5);head.position.set(0,1,1.4);
    head.target.position.set(0,.5,24);kart.add(head,head.target);
    const wheels:THREE.Mesh[]=[];
    for(const[x,z]of[[-.9,.95],[.9,.95],[-.9,-.95],[.9,-.95]]as const){
      const w=new THREE.Mesh(new THREE.CylinderGeometry(.42,.42,.32,22),
        new THREE.MeshStandardMaterial({color:0x111827,roughness:.75,emissive:0xff007f,emissiveIntensity:.18}));
      w.rotation.z=Math.PI/2;w.position.set(x,.42,z);kart.add(w);wheels.push(w);}
    const riderFallback=new THREE.Mesh(new THREE.CapsuleGeometry(.34,.72,6,14),
      new THREE.MeshStandardMaterial({color:0x030712,emissive:0xff007f,emissiveIntensity:.3}));
    riderFallback.position.set(0,1.4,-.25);kart.add(riderFallback);
    scene.add(kart);
    // Coop: P2 rides the SAME kart — second seat + Heartbreaker Mortar mount
    const p2=new THREE.Group();p2.position.set(.62,.78,-.95);kart.add(p2);
    const p2body=new THREE.Mesh(new THREE.CapsuleGeometry(.3,.62,6,14),
      new THREE.MeshStandardMaterial({color:0x082f3a,emissive:0x00f3ff,emissiveIntensity:.45}));
    p2body.position.y=.62;p2.add(p2body);
    const mortarTube=new THREE.Mesh(new THREE.CylinderGeometry(.17,.22,1.15,14),
      new THREE.MeshStandardMaterial({color:0x1f2937,metalness:.8,roughness:.3,emissive:0xff77cc,emissiveIntensity:.35}));
    mortarTube.rotation.x=-.7;mortarTube.position.set(.35,.85,.35);p2.add(mortarTube);
    const mortarHeart=new THREE.Mesh(new THREE.OctahedronGeometry(.24),
      new THREE.MeshStandardMaterial({color:0xff0033,emissive:0xff0033,emissiveIntensity:1.6}));
    mortarHeart.position.set(.35,1.35,.72);p2.add(mortarHeart);
    p2.visible=roleRef.current!=="solo";
    // --- Model streaming cache (proximity load, clone skinned) ---
    const loader=new GLTFLoader(); loader.setMeshoptDecoder(MeshoptDecoder);
    const cache=new Map<string,Promise<{scene:THREE.Group;animations:THREE.AnimationClip[]}>>();
    const loadModel=(name:string)=>{let p=cache.get(name);
      if(!p){p=loader.loadAsync(`${MODEL_BASE}${name}.glb`).then(g=>({scene:g.scene,animations:g.animations}));
        cache.set(name,p);}return p;};
    const normalize=(obj:THREE.Object3D,targetH:number)=>{
      const box=new THREE.Box3().setFromObject(obj);const size=new THREE.Vector3();box.getSize(size);
      const s=targetH/Math.max(.001,size.y);obj.scale.setScalar(s);
      const box2=new THREE.Box3().setFromObject(obj);obj.position.y-=box2.min.y;return obj;};
    let riderMixer:THREE.AnimationMixer|null=null;let riderShoot:THREE.AnimationAction|null=null;
    loadModel("xfactor").then(async g=>{const r=normalize(SkeletonUtils.clone(g.scene)as THREE.Group,1.7);
      r.traverse(o=>{if(o instanceof THREE.Mesh)o.castShadow=true;});
      r.position.set(0,.78,-.35);r.rotation.y=0;kart.add(r);riderFallback.visible=false;
      riderMixer=new THREE.AnimationMixer(r);
      const idle=g.animations.find(a=>a.name==="Weapon_Idle")??g.animations.find(a=>a.name==="Idle")??g.animations[0];
      if(idle)riderMixer.clipAction(idle).play();
      const sh=g.animations.find(a=>a.name==="Weapon_Fire");if(sh){riderShoot=riderMixer.clipAction(sh);riderShoot.setLoop(THREE.LoopOnce,1);}
      try{const lg=await loadModel("x-shuriken-launcher");const socket=r.getObjectByName("WeaponSocket_R");
        if(socket){const l=SkeletonUtils.clone(lg.scene)as THREE.Group;
          l.scale.setScalar(xWeaponForProgress(saveRef.current.nightsCleared).launcherScale);socket.add(l);}}catch{}
    }).catch(()=>{});
    // --- Encounters on air-ground platforms ---
    type Enc={def:EncDef;group:THREE.Group;platform:THREE.Group;mixer:THREE.AnimationMixer|null;
      actions:Record<string,THREE.AnimationAction>;current:string;hp:number;alive:boolean;loading:boolean;loaded:boolean;
      base:THREE.Vector3;fireT:number;hitbox:THREE.Mesh;flash:number};
    const encs:Enc[]=[];
    const platGeo=new THREE.CylinderGeometry(4.6,3.2,.7,9);
    const ringGeo=new THREE.TorusGeometry(4.6,.14,8,36);
    for(const def of ENCOUNTERS){
      const base=curve.getPointAt(def.progress);const tan=curve.getTangentAt(def.progress);
      const side=new THREE.Vector3().crossVectors(up,tan).normalize();
      const pos=base.clone().add(side.multiplyScalar(def.lateral));pos.y=base.y+def.altitude;
      const group=new THREE.Group();group.position.copy(pos);scene.add(group);
      const platform=new THREE.Group();platform.position.y=-.35;group.add(platform);
      const disc=new THREE.Mesh(platGeo,new THREE.MeshStandardMaterial({color:def.boss?0x7f1d1d:0x312e81,
        emissive:def.boss?0xff0033:0x7c3aed,emissiveIntensity:.5,flatShading:true,roughness:.6}));
      disc.scale.setScalar(def.boss?3.4:1);disc.receiveShadow=true;platform.add(disc);
      const ring=new THREE.Mesh(ringGeo,new THREE.MeshStandardMaterial({color:0x00f3ff,emissive:0x00f3ff,emissiveIntensity:1.6}));
      ring.rotation.x=Math.PI/2;ring.scale.setScalar(def.boss?3.4:1);platform.add(ring);
      const blob=new THREE.Mesh(new THREE.CircleGeometry(def.boss?5:2.6,24),
        new THREE.MeshBasicMaterial({color:0x000000,transparent:true,opacity:.42,depthWrite:false}));
      blob.rotation.x=-Math.PI/2;blob.position.y=.06;platform.add(blob);
      const hitbox=new THREE.Mesh(new THREE.CylinderGeometry(def.height*.34,def.height*.34,def.height,8),
        new THREE.MeshBasicMaterial({visible:false}));
      hitbox.position.y=def.height/2;group.add(hitbox);
      const enc:Enc={def,group,platform,mixer:null,actions:{},current:"",hp:def.hp,alive:true,loading:false,loaded:false,
        base:pos.clone(),fireT:1+Math.random()*2,hitbox,flash:0};
      hitbox.userData.enc=enc;encs.push(enc);
    }
    const play=(e:Enc,name:string)=>{if(e.current===name||!e.actions[name])return;
      e.actions[e.current]?.fadeOut(.18);const a=e.actions[name]!;a.reset().fadeIn(.18).play();e.current=name;};
    const ensureLoaded=(e:Enc)=>{if(e.loading||e.loaded)return;e.loading=true;
      loadModel(e.def.model).then(g=>{const obj=normalize(SkeletonUtils.clone(g.scene)as THREE.Group,e.def.height);
        obj.traverse(o=>{if(o instanceof THREE.Mesh){o.frustumCulled=true;o.castShadow=true;
          const mt=o.material as THREE.MeshStandardMaterial;if(mt&&"emissiveIntensity"in mt)mt.emissiveIntensity=Math.max(mt.emissiveIntensity??0,.38);}});
        e.group.add(obj);e.mixer=new THREE.AnimationMixer(obj);
        for(const clip of g.animations)e.actions[clip.name]=e.mixer.clipAction(clip);
        e.loaded=true;play(e,e.def.idle);
      }).catch(()=>{e.loading=false;});};
    // --- Alice in her cage, drifting in the background (DREAMFALL foreshadow) ---
    const cage=new THREE.Group();scene.add(cage);
    const cageMat=new THREE.MeshStandardMaterial({color:0xf59e0b,metalness:.85,roughness:.3,emissive:0xf59e0b,emissiveIntensity:.25});
    for(let i=0;i<10;i++){const a=i/10*Math.PI*2;
      const bar=new THREE.Mesh(new THREE.CylinderGeometry(.07,.07,5.6,6),cageMat);
      bar.position.set(Math.cos(a)*2.1,2.8,Math.sin(a)*2.1);cage.add(bar);}
    for(const y of[.1,5.6]){const r=new THREE.Mesh(new THREE.TorusGeometry(2.1,.13,8,32),cageMat);
      r.rotation.x=Math.PI/2;r.position.y=y;cage.add(r);}
    const cageTop=new THREE.Mesh(new THREE.ConeGeometry(2.3,1.5,10),cageMat);cageTop.position.y=6.4;cage.add(cageTop);
    const cageLight=new THREE.PointLight(0xff77cc,20,26);cageLight.position.y=3;cage.add(cageLight);
    let aliceMixer:THREE.AnimationMixer|null=null;
    loadModel("alice-b").then(g=>{const a=normalize(SkeletonUtils.clone(g.scene)as THREE.Group,4.6);
      a.position.y=.15;cage.add(a);aliceMixer=new THREE.AnimationMixer(a);
      const clip=g.animations.find(x=>x.name==="Caged_Idle")??g.animations[0];
      if(clip)aliceMixer.clipAction(clip).play();}).catch(()=>{});
    // --- Filler wave shards (instanced, from 0.12 plan) ---
    const spawns=planWaves(NIGHTS[0]!);
    const shards=new THREE.InstancedMesh(new THREE.OctahedronGeometry(.6),
      new THREE.MeshStandardMaterial({color:0xff007f,emissive:0xff007f,emissiveIntensity:1.1}),spawns.length);
    spawns.forEach((sp,i)=>{const b=curve.getPointAt(Math.min(.98,sp.progress));
      m4.compose(new THREE.Vector3(b.x+sp.lateral*.7,b.y+sp.height,b.z),
        new THREE.Quaternion().setFromEuler(new THREE.Euler(i,i*2,0)),one);shards.setMatrixAt(i,m4);});
    scene.add(shards);
    // --- Pooled projectiles + hit particles ---
    type Proj={mesh:THREE.Mesh;vel:THREE.Vector3;life:number;hostile:boolean};
    const projs:Proj[]=[];
    for(let i=0;i<48;i++){const mesh=new THREE.Mesh(new THREE.OctahedronGeometry(.24),
      new THREE.MeshBasicMaterial({color:0x00f3ff}));mesh.visible=false;scene.add(mesh);
      projs.push({mesh,vel:new THREE.Vector3(),life:0,hostile:false});}
    const fireProj=(from:THREE.Vector3,to:THREE.Vector3,speedP:number,hostile:boolean,color:number)=>{
      const p=projs.find(x=>x.life<=0);if(!p)return;
      p.mesh.position.copy(from);p.vel.copy(to).sub(from).normalize().multiplyScalar(speedP);
      p.life=2.2;p.hostile=hostile;(p.mesh.material as THREE.MeshBasicMaterial).color.set(color);p.mesh.visible=true;};
    const pGeo=new THREE.BufferGeometry();const pPos=new Float32Array(600*3);const pVel=new Float32Array(600*3);const pLife=new Float32Array(600);
    pGeo.setAttribute("position",new THREE.BufferAttribute(pPos,3));
    const particles=new THREE.Points(pGeo,new THREE.PointsMaterial({color:0xffcc66,size:.32,transparent:true,opacity:.95}));
    particles.frustumCulled=false;scene.add(particles);let pCursor=0;
    const burst=(at:THREE.Vector3,n:number)=>{for(let k=0;k<n;k++){const i=pCursor;pCursor=(pCursor+1)%600;
      pPos.set([at.x,at.y,at.z],i*3);pVel.set([(Math.random()-.5)*9,Math.random()*7,(Math.random()-.5)*9],i*3);pLife[i]=.7;}};
    // --- Shooting: tap raycast, never autofire ---
    const bank=new CoinBank();let playerHp=100,progress=0,shake=0,finished=false;
    const weapon=xWeaponForProgress(saveRef.current.nightsCleared); let lastShotAt=-9;
    const sfx=(f:string,v=.5)=>{try{const a=new Audio(`/audio/${f}`);a.volume=v;a.play().catch(()=>{});}catch{}};
    const ray=new THREE.Raycaster();
    let mortarReadyAt=0;
    const damageEnc=(e:Enc,dmg:number,at:THREE.Vector3)=>{if(!e.alive)return;e.hp-=dmg;e.flash=1;burst(at,12);
      if(e.hp<=0){e.alive=false;burst(e.group.position.clone().add(new THREE.Vector3(0,e.def.height/2,0)),46);
        if(e.actions["Death"])play(e,"Death");bank.kill(e.def.coins);if(e.def.boss)bank.bossKill();
        setTimeout(()=>{e.group.visible=false;},1600);}
      else if(e.actions["Hit"]){play(e,"Hit");setTimeout(()=>{if(e.alive)play(e,e.def.attack);},450);}};
    const mortarBlast=(center:THREE.Vector3)=>{burst(center,60);shake=Math.max(shake,.5);
      for(const e of encs){if(!e.alive)continue;
        const d=e.group.position.clone().add(new THREE.Vector3(0,e.def.height/2,0)).distanceTo(center);
        if(d<9+e.def.height*.3)damageEnc(e,Math.max(25,120*(1-d/14)),center);}};
    remoteRef.current=(m:any)=>{
      if(m?.t==="shot"&&roleRef.current==="host"){const e=encs.find(x=>x.def.id===m.targetId);
        if(e)damageEnc(e,26,e.group.position.clone().add(new THREE.Vector3(0,e.def.height/2,0)));}
      if(m?.t==="mortar"&&roleRef.current==="host"){const c=new THREE.Vector3(m.x,m.y,m.z);
        fireProj(kart.position.clone().add(new THREE.Vector3(0,2,0)),c,30,false,0xff77cc);
        setTimeout(()=>mortarBlast(c),650);}
      if(m?.t==="state"&&roleRef.current==="guest"){progress=m.progress;playerHp=m.hp;
        for(const se of m.encs??[]){const e=encs.find(x=>x.def.id===se.id);if(e){e.hp=se.hp;
          if(!se.alive&&e.alive){e.alive=false;setTimeout(()=>{e.group.visible=false;},800);}}}}
      if(m?.t==="aim")setAimMode(m.mode);
    };
    fireRef.current=(clientX,clientY)=>{if(finished)return;
      const isGuest=roleRef.current==="guest";
      if(!isGuest&&elapsed-lastShotAt<weapon.cooldownSec)return; lastShotAt=elapsed; sfx(weapon.tier>=3?"launcher_fire_1.wav":"star_throw_1.wav",.45);
      if(isGuest&&elapsed<mortarReadyAt)return; // mortar still reloading
      setShots(n=>n+1);
      const rect=renderer.domElement.getBoundingClientRect();
      const ndc=new THREE.Vector2(((clientX-rect.left)/rect.width)*2-1,-((clientY-rect.top)/rect.height)*2+1);
      ray.setFromCamera(ndc,camera);
      let hits=ray.intersectObjects(encs.filter(e=>e.alive&&e.loaded).map(e=>e.hitbox),false);
      // P1 AUTO aim (coop selectable): tap anywhere, gun locks nearest living enemy ahead
      if(!isGuest&&aimRef.current==="auto"&&roleRef.current!=="solo"){
        const cand=encs.filter(e=>e.alive&&e.loaded&&Math.abs(e.def.progress-progress)<.09)
          .sort((a,b)=>a.group.position.distanceTo(kart.position)-b.group.position.distanceTo(kart.position))[0];
        if(cand)hits=[{object:cand.hitbox,point:cand.group.position.clone().add(new THREE.Vector3(0,cand.def.height/2,0))} as any];}
      const from=kart.position.clone().add(new THREE.Vector3(0,1.6,0));
      riderShoot?.reset().play();
      if(isGuest){ // P2 HEARTBREAKER MORTAR: slow, huge AoE, coop-only unlock
        mortarReadyAt=elapsed+2.4;setMortarCd(2.4);
        const at=hits[0]?.point??ray.ray.origin.clone().add(ray.ray.direction.clone().multiplyScalar(70));
        fireProj(from.clone().add(new THREE.Vector3(.6,.6,0)),at,30,false,0xff77cc);
        sendCoop({t:"mortar",x:at.x,y:at.y,z:at.z});return;}
      if(hits[0]){const e=hits[0].object.userData.enc as Enc;const at=hits[0].point;
        fireProj(from,at,weapon.projectileSpeed,false,0xff2d95);damageEnc(e,weapon.damage,at);sfx("projectile_impact_1.wav",.3);
      }else{const to=ray.ray.origin.clone().add(ray.ray.direction.clone().multiplyScalar(80));
        fireProj(from,to,weapon.projectileSpeed,false,0xff2d95);}
    };
    let frames=0,fpsT=performance.now(),last=performance.now(),hudT=0,lineIdx=-1,elapsed=0;
    const range=seeRange(underglowOn,underglowOn);
    const loop=new FixedLoop(60,dt=>{
      if(pauseRef.current||finished)return;elapsed+=dt;
      const queen=encs[encs.length-1]!;
      const stalled=progress>=.9&&queen.alive;
      if(!stalled&&roleRef.current!=="guest")progress+=dt*speed/240; // 4x track, ~4min ride at 1x
      if(progress>=.995){finished=true;const total=bank.bankInto(coins);setCoins(total);
        saveRef.current.chaosCoins=total;saveRef.current.nightsCleared=Math.max(saveRef.current.nightsCleared,1);
        new SaveStore().save(saveRef.current);setScreen("win");return;}
      // encounters: stream, cull, air-ground patrol (land rules), attack
      for(const e of encs){
        const dp=e.def.progress-progress;
        if(dp<.2&&dp>-.06)ensureLoaded(e);
        const near=Math.abs(dp)<.09;
        e.group.visible=near||(!!e.def.boss&&dp<.16&&dp>-.03);
        if(!e.group.visible||!e.alive)continue;
        const t=elapsed+e.def.progress*40;
        // patrol on its floating ground: lateral walk + platform bob, feet planted
        e.group.position.set(e.base.x+Math.sin(t*.55)*2.4,e.base.y+Math.sin(t*1.3)*.35,e.base.z+Math.cos(t*.4)*1.6);
        e.group.lookAt(kart.position.x,e.group.position.y,kart.position.z);
        e.platform.rotation.y=Math.sin(t*.3)*.2;
        const dist=e.group.position.distanceTo(kart.position);
        if(e.loaded&&e.mixer){e.mixer.update(dt*(dist>70?.5:1));
          if(e.current!=="Hit"&&e.current!=="Death")
            play(e,dist<range+26?e.def.attack:e.def.walk);}
        if(dist<range+30&&dist>4){e.fireT-=dt;
          if(e.fireT<=0){e.fireT=(e.def.boss?1.1:2.4)+Math.random()*1.4;
            const from=e.group.position.clone().add(new THREE.Vector3(0,e.def.height*.72,0));
            const to=kart.position.clone().add(new THREE.Vector3((Math.random()-.5)*3,1.1,(Math.random()-.5)*3));
            fireProj(from,to,e.def.boss?34:26,true,e.def.boss?0xff0033:0xffaa00);
            if(e.def.boss){fireProj(from,to.clone().add(new THREE.Vector3(2.5,1,0)),34,true,0xff5577);
              fireProj(from,to.clone().add(new THREE.Vector3(-2.5,1,0)),34,true,0xff5577);}}}
      }
      // Alice in her cage floats in the background the WHOLE level:
      // noticeable, non-interactable, pure DREAMFALL foreshadowing.
      // She is not an objective here — the Queen guards the track exit.
      cage.visible=true;
      {const cp=Math.min(.985,progress+.055);const b=curve.getPointAt(cp);
        const tan=curve.getTangentAt(cp);const side=new THREE.Vector3().crossVectors(up,tan).normalize();
        cage.position.copy(b).add(side.multiplyScalar(-26+Math.sin(elapsed*.18)*7));
        cage.position.y=b.y+11+Math.sin(elapsed*.7)*1.8;cage.rotation.y=Math.sin(elapsed*.3)*.6;
        aliceMixer?.update(dt);}
      // projectiles
      for(const p of projs){if(p.life<=0)continue;p.life-=dt;p.mesh.position.addScaledVector(p.vel,dt);
        if(p.life<=0)p.mesh.visible=false;
        if(p.hostile&&p.mesh.position.distanceTo(kart.position.clone().add(new THREE.Vector3(0,1,0)))<1.7){
          p.life=0;p.mesh.visible=false;playerHp-=7;shake=.55;burst(p.mesh.position,12);
          if(playerHp<=0&&!finished){finished=true;const total=bank.bankInto(coins);setCoins(total);
            saveRef.current.chaosCoins=total;new SaveStore().save(saveRef.current);setScreen("lose");}}}
      for(let i=0;i<600;i++){if(pLife[i]!>0){pLife[i]=pLife[i]!-dt;
        pPos[i*3]=pPos[i*3]!+pVel[i*3]!*dt;pPos[i*3+1]=pPos[i*3+1]!+pVel[i*3+1]!*dt;pPos[i*3+2]=pPos[i*3+2]!+pVel[i*3+2]!*dt;pVel[i*3+1]=pVel[i*3+1]!-9*dt;
        if(pLife[i]!<=0)pPos[i*3+1]=-999;}}
      pGeo.attributes.position!.needsUpdate=true;
      riderMixer?.update(dt);
      if(roleRef.current==="host"&&Math.floor(elapsed*10)!==Math.floor((elapsed-dt)*10))
        sendCoop({t:"state",progress,hp:playerHp,coins:bank.runCoins,
          encs:encs.map(e=>({id:e.def.id,hp:e.hp,alive:e.alive}))});
      if(mortarCd>0&&roleRef.current==="guest")setMortarCd(Math.max(0,mortarReadyAt-elapsed));
    },()=>{
      const now=performance.now();const tier=governor.push(now-last);last=now;
      renderer.setPixelRatio(Math.min(devicePixelRatio,QUALITY[tier].pixelRatioCap));
      const pos=curve.getPointAt(Math.min(1,progress)),ahead=curve.getPointAt(Math.min(1,progress+.012));
      kart.position.copy(pos);kart.lookAt(ahead.x,pos.y,ahead.z);
      wheels.forEach(w=>w.rotation.x+=.25*speed);
      glow.intensity=(underglowOn?26:10)+Math.sin(now*.006)*3;
      const camP=curve.getPointAt(Math.max(0,progress-.009));
      camera.position.set(camP.x,camP.y+3.4+Math.sin(now*.0016)*.14,camP.z);
      if(shake>0){camera.position.x+=(Math.random()-.5)*shake;camera.position.y+=(Math.random()-.5)*shake;shake*=.86;}
      camera.lookAt(ahead.x,ahead.y+1.6,ahead.z);
      camera.fov=68+(speed>1?7:0);camera.updateProjectionMatrix();
      sky.position.copy(camera.position);key.position.set(kart.position.x+30,kart.position.y+60,kart.position.z+20);key.target.position.copy(kart.position);
      renderer.render(scene,camera);
      frames++;
      if(now-hudT>250){hudT=now;const queen=encs[encs.length-1]!;
        const li=DIALOGUE.reduce((acc,[p],i)=>progress>=p?i:acc,-1);
        if(li!==lineIdx){lineIdx=li;setLine(li>=0?DIALOGUE[li]![1]:"");}
        setAliceHelp(false);
        setHud({fps:Math.round(frames*1000/Math.max(1,now-fpsT)),tier,renderer:hud.renderer,
          coins:coins+bank.runCoins,hp:Math.max(0,Math.round(playerHp)),
          boss:progress>.84&&queen.alive?Math.max(0,queen.hp/queen.def.hp):-1,
          draws:renderer.info.render.calls,tris:renderer.info.render.triangles,progress,
          loaded:`${encs.filter(e=>e.loaded).length}/${encs.length}`});
        frames=0;fpsT=now;}
    });
    loop.start();
    const onResize=()=>{if(!mount.current)return;
      camera.aspect=mount.current.clientWidth/mount.current.clientHeight;camera.updateProjectionMatrix();
      renderer.setSize(mount.current.clientWidth,mount.current.clientHeight);};
    addEventListener("resize",onResize);
    return()=>{loop.stop();removeEventListener("resize",onResize);remoteRef.current=null;
      scene.traverse(o=>{if(o instanceof THREE.Mesh){o.geometry.dispose();
        const mt=o.material as THREE.Material|THREE.Material[];
        (Array.isArray(mt)?mt:[mt]).forEach(x=>x.dispose());}});
      renderer.dispose();renderer.domElement.remove();};
  // eslint-disable-next-line react-hooks/exhaustive-deps
  },[screen]);
  const btn={padding:"12px 22px",borderRadius:14,border:"1px solid #7c3aed",background:"#1e1b4b",color:"#fff",fontWeight:700,cursor:"pointer"}as const;
  const primary={...btn,border:0,background:"linear-gradient(90deg,#ff007f,#7c3aed)"}as const;
  if(screen!=="game"&&screen!=="pause")return(
    <div style={{minHeight:"100dvh",display:"grid",placeItems:"center",padding:24,textAlign:"center",
      background:"radial-gradient(ellipse at 50% 20%,#3b0764,#0e041d 70%)"}}>
      <div style={{maxWidth:640}}>
        <p style={{letterSpacing:3,opacity:.7}}>DREAM CENTRAL TAVERN · BUILD {DREAMWORLD_PROJECT.build}</p>
        <h1 style={{fontSize:44,margin:"8px 0",background:"linear-gradient(90deg,#ff007f,#a78bfa,#00f3ff)",
          WebkitBackgroundClip:"text",color:"transparent"}}>Build the kart. xFactor rides it.</h1>
        <p style={{opacity:.85}}>{DREAMWORLD_PROJECT.canon.wakingWorldTie}</p>
        <XFactorViewer clip="Weapon_Idle" launcherScale={xWeaponForProgress(saveRef.current.nightsCleared).launcherScale}
          label={`xFactor B2 · weapon tier ${xWeaponForProgress(saveRef.current.nightsCleared).tier}: ${xWeaponForProgress(saveRef.current.nightsCleared).name} — upgrades each Night toward his DREAMFALL launcher`} />
        <p>🪙 {coins} Chaos Coins · <b>Night 1 — The Queen's Crooked Court</b>: Hearts &amp; Spades Knights, Teapot,
          Cheshire, Hatter, Phantom Trickster — and the extra-giant Red Queen. Alice's cage drifts in the background the whole ride — a foreshadow, not the objective. The Queen guards the way out.</p>
        <p style={{opacity:.8,fontSize:13}}>🎮 {padName?`Controller: ${padName} — Halo layout: RT fire · LT zoom · RB melee · LB boost · Y switch aim · X reload · RS aim · Start pause`:"Controller ready: connect a gamepad — menus, hub, Nightmare Town, Hall of Mirrors and gameplay all support it"}</p>
        {screen==="hub"&&<><div style={{display:"flex",gap:10,justifyContent:"center",flexWrap:"wrap",margin:"18px 0"}}>
          <button style={primary} onClick={()=>{sendCoop({t:"start"});setScreen("game");}}>BEGIN THE NIGHT{role!=="solo"?" (COOP)":""}</button>
          <button style={btn} onClick={()=>setScreen("shop")}>Shop</button>
          <button style={btn} onClick={()=>setScreen("guide")}>Kart Guide</button>
          <button style={btn} onClick={()=>setScreen("settings")}>Settings</button>
          <button style={btn} onClick={()=>setScreen("nightmare")}>🌙 Nightmare Town</button>
          <button style={btn} onClick={()=>setScreen("hall")}>🪞 Hall of Mirrors</button></div>
          <p style={{opacity:.75}}>{HUD_HINT} · doors: {TAVERN_DOORS.map(d=>d.sign).join(" / ")}</p>
          <div style={{border:"1px solid #7c3aed",borderRadius:14,padding:14,marginTop:14}}>
            <strong>👥 Online Coop — two phones, SAME kart</strong>
            <p style={{opacity:.85,fontSize:14}}>P1 drives/shoots (auto or manual aim). P2 rides the back seat with the
              <b> Heartbreaker Mortar</b> 💔 — slow reload, massive splash, unlocked only in coop. Shared HP + Chaos Coins.</p>
            <div style={{display:"flex",gap:8,justifyContent:"center",flexWrap:"wrap"}}>
              <button style={primary} onClick={hostCoop}>Host — get code</button>
              <input value={coop} onChange={e=>setCoop(e.target.value.toUpperCase())} placeholder="CODE"
                style={{padding:10,width:110,textAlign:"center",letterSpacing:3,borderRadius:8,border:"1px solid #7c3aed",background:"#150830",color:"#fff"}}/>
              <button style={btn} onClick={joinCoop}>Join as P2</button></div>
            <p style={{opacity:.9}}>{coopStatus}</p>
            {role==="host"&&<p>P1 aim: {(["auto","manual"]as const).map(m=>
              <button key={m} style={{...btn,margin:4,padding:"6px 14px",outline:aimMode===m?"2px solid #ff007f":"none"}}
                onClick={()=>{setAimMode(m);sendCoop({t:"aim",mode:m});}}>{m==="auto"?"🎯 Auto-aim":"👆 Manual aim"}</button>)}</p>}
          </div></>}
        {screen==="nightmare"&&<><h2>🌙 Nightmare Town</h2>
          <XFactorViewer clip="WallLean" launcherScale={xWeaponForProgress(saveRef.current.nightsCleared).launcherScale}
            label="xFactor waits by the cart-parts stalls — drag or use controller stick to look him over" />
          <p style={{opacity:.85}}>Kart Works parts hunt lives here. Doors: {TAVERN_DOORS.map(d=>d.sign).join(" / ")}.
            🎮 Controller: stick orbits xFactor, B returns to the Tavern.</p>
          <button style={btn} onClick={()=>setScreen("hub")}>Return to Tavern</button></>}
        {screen==="hall"&&<><h2>🪞 Hall of Mirrors</h2>
          <div style={{display:"grid",gridTemplateColumns:"1fr 1fr 1fr",gap:6}}>
            <div style={{transform:"scaleX(-1)",opacity:.55}}><XFactorViewer clip="Victory" height={170} launcherScale={xWeaponForProgress(saveRef.current.nightsCleared).launcherScale}/></div>
            <XFactorViewer clip="Victory" height={190} launcherScale={xWeaponForProgress(saveRef.current.nightsCleared).launcherScale}/>
            <div style={{transform:"scaleX(-1)",opacity:.55}}><XFactorViewer clip="Victory" height={170} launcherScale={xWeaponForProgress(saveRef.current.nightsCleared).launcherScale}/></div>
          </div>
          <p style={{opacity:.85}}>Replay beaten nights — every mirror shows the same xFactor B2, weapon tier {xWeaponForProgress(saveRef.current.nightsCleared).tier}.
            🎮 Controller: stick orbits, B returns.</p>
          <button style={btn} onClick={()=>setScreen("hub")}>Return to Tavern</button></>}
        {screen==="shop"&&<><h2>Shop</h2>{UPGRADES.filter(u=>u.kind==="buyable").map(u=>
          <p key={u.id}>{u.name} — {u.cost}c (Night {u.stage}+) · {u.desc}{" "}
            <button style={btn} disabled={owned.includes(u.id)||coins<u.cost} onClick={()=>buy(u.id)}>
              {owned.includes(u.id)?"Owned":"Buy"}</button></p>)}
          <button style={btn} onClick={()=>setScreen("hub")}>Return to Tavern</button></>}
        {screen==="guide"&&<><h2>Kart Guide</h2><p style={{textAlign:"left"}}>
          You build the kart, xFactor rides it. Tap enemies to shoot — no autofire, every shot is yours.
          Crooked Court enemies (Knights, Teapot, Cheshire, Hatter, Phantom Trickster) stand and fight on floating air-ground platforms.
          Alice floats in her cage in the background all level (non-interactable foreshadowing). The extra-giant Red Queen guards the track and opposes you leaving her realm — bring her down to ride out. Your star weapon upgrades each Night until it becomes his DREAMFALL X-Shuriken Launcher. 🎮 Halo layout: RT fire, LT zoom/precision aim, RB melee, LB boost, Y switch aim, X reload, A jump/confirm, B back, LS move/sprint, RS aim, Start pause.
          Chaos Coins bank win or lose.</p><button style={btn} onClick={()=>setScreen("hub")}>Return to Tavern</button></>}
        {screen==="settings"&&<><h2>Settings</h2>
          <p>Ride speed: {[1,2,4].map(s=><button key={s} style={{...btn,margin:4,outline:speed===s?"2px solid #ff007f":"none"}}
            onClick={()=>setSpeed(s)}>{s}×</button>)}</p>
          <p style={{opacity:.8}}>Quality auto-governs ({hud.tier} · {hud.renderer}); pixel ratio steps down before frame rate does.</p>
          <button style={btn} onClick={()=>setScreen("hub")}>Return to Tavern</button></>}
        {(screen==="win"||screen==="lose")&&<><h2>{screen==="win"?"👑 The Queen falls. You ride out.":"💥 The kart stalls in the dark…"}</h2>
          <p>Coins banked: {coins}</p><button style={primary} onClick={()=>setScreen("hub")}>RETURN TO TAVERN</button></>}
      </div></div>);
  return(
    <div style={{height:"100dvh",display:"flex",flexDirection:"column"}}>
      <header style={{padding:"8px 12px",display:"flex",justifyContent:"space-between",flexWrap:"wrap",gap:8,alignItems:"center"}}>
        <strong style={{background:"linear-gradient(90deg,#ff007f,#7c3aed,#00f3ff)",WebkitBackgroundClip:"text",color:"transparent"}}>
          xFactor in Dreamworld — BUILD {DREAMWORLD_PROJECT.build}</strong>
        <span style={{fontSize:13}}>{hud.renderer} · {hud.tier} · {hud.fps}fps · {hud.draws} draws · {(hud.tris/1000).toFixed(0)}k tris ·
          models {hud.loaded} · 🪙{hud.coins}{role!=="solo"?" shared":""} · ❤️{hud.hp}{role!=="solo"?" shared":""}{role==="guest"?` · 💔 Mortar ${mortarCd>0?mortarCd.toFixed(1)+"s":"READY — tap!"}`:""}{role==="host"?` · P1 ${aimMode} aim`:""} · {(hud.progress*100).toFixed(0)}% · shots {shots}</span>
        <button style={{...btn,padding:"6px 14px"}} onClick={()=>setScreen(screen==="pause"?"game":"pause")}>
          {screen==="pause"?"Resume":"Pause"}</button>
      </header>
      <div style={{height:6,background:"#1e1b4b"}}><div style={{height:"100%",width:`${hud.progress*100}%`,
        background:"linear-gradient(90deg,#ff007f,#00f3ff)"}}/></div>
      {hud.boss>=0&&<div style={{padding:"6px 12px"}}><div style={{fontSize:12,letterSpacing:2}}>👑 THE RED QUEEN</div>
        <div style={{height:12,background:"#450a0a",borderRadius:6}}><div style={{height:"100%",width:`${hud.boss*100}%`,
          background:"linear-gradient(90deg,#ff0033,#ff77cc)",borderRadius:6}}/></div></div>}
      <div ref={mount} style={{flex:1,minHeight:0,touchAction:"none",position:"relative"}}
        onPointerDown={e=>fireRef.current?.(e.clientX,e.clientY)}>
        {reticle.on&&<div aria-hidden style={{position:"absolute",left:`${reticle.x*100}%`,top:`${reticle.y*100}%`,
          transform:"translate(-50%,-50%)",fontSize:30,color:"#ff2d95",textShadow:"0 0 10px #ff2d95",pointerEvents:"none"}}>✕</div>}
        {aliceHelp&&<div style={{position:"absolute",left:12,top:12,background:"rgba(69,10,10,.85)",border:"1px solid #ff77cc",
          borderRadius:14,padding:"8px 12px",pointerEvents:"none",fontWeight:800}}>🆘 Alice: “HELP ME!”</div>}
        {line&&<div style={{position:"absolute",left:12,right:12,bottom:14,background:"rgba(10,2,30,.78)",
          border:"1px solid #7c3aed",borderRadius:14,padding:"10px 14px",pointerEvents:"none"}}>{line}</div>}
        {screen==="pause"&&<div style={{position:"absolute",inset:0,display:"grid",placeItems:"center",background:"rgba(5,0,20,.7)"}}>
          <div style={{textAlign:"center"}}><h2>Paused</h2>
            <button style={primary} onClick={()=>setScreen("game")}>Resume</button>{" "}
            <button style={btn} onClick={()=>setScreen("hub")}>Return to Tavern</button></div></div>}
      </div>
    </div>);
}
