import * as THREE from 'three';

export class SpatialAudioEngine {
  constructor(){ this.ctx=null; this.masterGain=null; this.compressor=null; this.noiseBuffer=null; this.isMuted=false; this.volume=0.85; }
  init(){
    if(!this.ctx){
      const AC = window.AudioContext || window.webkitAudioContext;
      if(!AC) return;
      this.ctx = new AC();
      const t = this.ctx.currentTime;
      this.compressor = this.ctx.createDynamicsCompressor();
      this.compressor.threshold.setValueAtTime(-16,t); this.compressor.knee.setValueAtTime(20,t);
      this.compressor.ratio.setValueAtTime(10,t); this.compressor.attack.setValueAtTime(0.002,t); this.compressor.release.setValueAtTime(0.2,t);
      this.masterGain = this.ctx.createGain();
      this.masterGain.gain.setValueAtTime(this.volume,t);
      this.masterGain.connect(this.compressor); this.compressor.connect(this.ctx.destination);
      const sr = this.ctx.sampleRate;
      this.noiseBuffer = this.ctx.createBuffer(1,sr,sr);
      const d = this.noiseBuffer.getChannelData(0);
      for(let i=0;i<sr;i++) d[i]=Math.random()*2-1;
    }
    if(this.ctx && this.ctx.state==='suspended') this.ctx.resume();
  }
  updateListener(camera){
    if(!this.ctx || !this.ctx.listener) return;
    const pos=camera.position, fwd=new THREE.Vector3(0,0,-1).applyQuaternion(camera.quaternion), up=new THREE.Vector3(0,1,0).applyQuaternion(camera.quaternion);
    const l=this.ctx.listener;
    if(l.positionX){
      const n=this.ctx.currentTime;
      l.positionX.setValueAtTime(pos.x,n); l.positionY.setValueAtTime(pos.y,n); l.positionZ.setValueAtTime(pos.z,n);
      l.forwardX.setValueAtTime(fwd.x,n); l.forwardY.setValueAtTime(fwd.y,n); l.forwardZ.setValueAtTime(fwd.z,n);
      l.upX.setValueAtTime(up.x,n); l.upY.setValueAtTime(up.y,n); l.upZ.setValueAtTime(up.z,n);
    } else if(l.setPosition){ l.setPosition(pos.x,pos.y,pos.z); l.setOrientation(fwd.x,fwd.y,fwd.z,up.x,up.y,up.z); }
  }
  _createSpatialPanner(wp){
    if(!wp || !this.ctx) return this.masterGain;
    const p=this.ctx.createPanner(), t=this.ctx.currentTime;
    p.panningModel='HRTF'; p.distanceModel='inverse'; p.refDistance=4; p.maxDistance=120; p.rolloffFactor=1.2;
    if(p.positionX){ p.positionX.setValueAtTime(wp.x,t); p.positionY.setValueAtTime(wp.y,t); p.positionZ.setValueAtTime(wp.z,t); }
    else p.setPosition(wp.x,wp.y,wp.z);
    p.connect(this.masterGain);
    return p;
  }
  playLaser(tier=1, wp=null){
    if(this.isMuted||!this.ctx) return;
    const n=this.ctx.currentTime, out=this._createSpatialPanner(wp);
    const o=this.ctx.createOscillator(), f=this.ctx.createBiquadFilter(), g=this.ctx.createGain();
    o.type = tier>=3?'sawtooth':'triangle';
    o.frequency.setValueAtTime(820+tier*220,n); o.frequency.exponentialRampToValueAtTime(115,n+0.15);
    f.type='lowpass'; f.frequency.setValueAtTime(3600,n); f.frequency.exponentialRampToValueAtTime(350,n+0.15);
    g.gain.setValueAtTime(0.28,n); g.gain.exponentialRampToValueAtTime(0.001,n+0.15);
    o.connect(f); f.connect(g); g.connect(out); o.start(n); o.stop(n+0.15);
  }
  playSpatialExplosion(wp=null, k=1.0){
    if(this.isMuted||!this.ctx) return;
    const n=this.ctx.currentTime, out=this._createSpatialPanner(wp);
    const o=this.ctx.createOscillator(), g=this.ctx.createGain();
    o.type='sawtooth'; o.frequency.setValueAtTime(180*k,n); o.frequency.exponentialRampToValueAtTime(24,n+0.45);
    g.gain.setValueAtTime(0.45*k,n); g.gain.exponentialRampToValueAtTime(0.001,n+0.45);
    o.connect(g); g.connect(out); o.start(n); o.stop(n+0.45);
    if(this.noiseBuffer){
      const s=this.ctx.createBufferSource(); s.buffer=this.noiseBuffer;
      const f=this.ctx.createBiquadFilter(); f.type='bandpass'; f.frequency.setValueAtTime(850,n);
      const ng=this.ctx.createGain(); ng.gain.setValueAtTime(0.35*k,n); ng.gain.exponentialRampToValueAtTime(0.001,n+0.38);
      s.connect(f); f.connect(ng); ng.connect(out); s.start(n); s.stop(n+0.38);
    }
  }
  startAmbient(){ // low unsettling drone that slowly swells
    if(this.isMuted||!this.ctx||this.ambient) return; const n=this.ctx.currentTime;
    const g=this.ctx.createGain(); g.gain.setValueAtTime(0.0001,n); g.gain.exponentialRampToValueAtTime(0.06,n+4);
    const lfo=this.ctx.createOscillator(), lg=this.ctx.createGain(); lfo.frequency.value=0.13; lg.gain.value=0.025; lfo.connect(lg); lg.connect(g.gain);
    [47,50.2,71].forEach(f=>{ const o=this.ctx.createOscillator(); o.type='sine'; o.frequency.value=f; o.connect(g); o.start(); });
    g.connect(this.masterGain); lfo.start(); this.ambient=g;
  }
  playPickup(){
    if(this.isMuted||!this.ctx) return; const n=this.ctx.currentTime;
    [660,990].forEach((f,i)=>{ const o=this.ctx.createOscillator(), g=this.ctx.createGain(); o.type='triangle'; o.frequency.setValueAtTime(f,n+i*0.08); g.gain.setValueAtTime(0.0001,n+i*0.08); g.gain.exponentialRampToValueAtTime(0.25,n+i*0.08+0.02); g.gain.exponentialRampToValueAtTime(0.001,n+i*0.08+0.28); o.connect(g); g.connect(this.masterGain); o.start(n+i*0.08); o.stop(n+i*0.08+0.3); });
  }
  playChime(){
    if(this.isMuted||!this.ctx) return; const n=this.ctx.currentTime;
    [523,659,784,1046].forEach((f,i)=>{ const o=this.ctx.createOscillator(), g=this.ctx.createGain(); o.type='sine'; o.frequency.value=f; g.gain.setValueAtTime(0.0001,n+i*0.11); g.gain.exponentialRampToValueAtTime(0.22,n+i*0.11+0.03); g.gain.exponentialRampToValueAtTime(0.001,n+i*0.11+0.6); o.connect(g); g.connect(this.masterGain); o.start(n+i*0.11); o.stop(n+i*0.11+0.65); });
  }
  playPortalWarp(){
    if(this.isMuted||!this.ctx) return;
    const n=this.ctx.currentTime,o=this.ctx.createOscillator(),g=this.ctx.createGain();
    o.type='sawtooth';o.frequency.setValueAtTime(75,n);o.frequency.exponentialRampToValueAtTime(1100,n+0.85);
    g.gain.setValueAtTime(0.28,n);g.gain.exponentialRampToValueAtTime(0.001,n+0.85);
    o.connect(g);g.connect(this.masterGain);o.start(n);o.stop(n+0.85);
  }
  playEMPWave(){
    if(this.isMuted||!this.ctx) return;
    const n=this.ctx.currentTime, o=this.ctx.createOscillator(), g=this.ctx.createGain();
    o.type='sine'; o.frequency.setValueAtTime(1200,n); o.frequency.exponentialRampToValueAtTime(42,n+0.6);
    g.gain.setValueAtTime(0.4,n); g.gain.exponentialRampToValueAtTime(0.001,n+0.6);
    o.connect(g); g.connect(this.masterGain); o.start(n); o.stop(n+0.6);
  }
}
