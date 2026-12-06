import * as THREE from 'three';

export class UniversalLocomotionController {
  constructor(camera,railCurve){
    this.camera=camera; this.railCurve=railCurve; this.mode='RAIL_SPLINE';
    this.position=new THREE.Vector3(0,2,0); this.velocity=new THREE.Vector3();
    this.smoothRate=14; this.maxRate=99; this.yaw=0; this.pitch=0; this.targetYaw=0; this.targetPitch=0; this.yawVel=0;
    this.nudgeYaw=0; this.nudgePitch=0; this.nudgeInput=0; // cinematic camera nudge (small manual look offset on top of the directed camera)
    this.pathProgress=0; this.baseRailSpeed=0.016; this.speedCur=1; this.moveSpeed=28; this.jumpImpulse=16; this.floorY=-12; this.isGrounded=true;
    // BUILD 0.05 — cart-customization tuning knobs (defaults = the plain
    // cart; the rail engine sets them from the equipped Nightmare Town
    // parts): rampRate = how fast speedCur chases its target (Exhaust Tips
    // +21%), bankRate/bankMax = how fast/hard the cart banks into turns
    // (Racing Tires x1.08, Chrome Rims x1.05).
    this.rampRate=3; this.bankRate=4; this.bankMax=0.35;
    this.moveInput={forward:0,strafe:0,ascend:0};
    this.railQuat=new THREE.Quaternion(); this.railInit=false; this.bank=0; this.tangent=new THREE.Vector3(0,0,-1); this.lastInput=0;
    this._m=new THREE.Matrix4(); this._up=new THREE.Vector3(0,1,0); this._zero=new THREE.Vector3();
  }
  // Drag look with speed gain: slow = precise, fast flick = big turn. Full 360 yaw (no limit).
  look(dx,dy){ const g=1+Math.min(1.5,Math.hypot(dx,dy)/20), K=0.0032*g; this.targetYaw+=dx*K; this.targetPitch+=dy*K; this.lastInput=performance.now(); }
  // Cinematic-mode camera nudge: a small manual look offset on top of the
  // directed camera. Clamped so it is only ever "a bit" — never full control.
  // Yaw ±0.35 rad (±20°), pitch ±0.22 rad (±13°). Drifts home when untouched.
  nudgeLook(dx,dy){ const K=0.0012; this.nudgeYaw=THREE.MathUtils.clamp(this.nudgeYaw+dx*K,-0.35,0.35); this.nudgePitch=THREE.MathUtils.clamp(this.nudgePitch+dy*K,-0.22,0.22); this.nudgeInput=performance.now(); }
  snap(dYaw){ this.targetYaw+=dYaw; this.lastInput=performance.now(); }
  setMode(m){
    this.nudgeYaw=0; this.nudgePitch=0;
    if(m!=='RAIL_SPLINE'){
      const e=new THREE.Euler().setFromQuaternion(this.camera.quaternion,'YXZ');
      this.yaw=this.targetYaw=e.y; this.pitch=this.targetPitch=e.x; this.position.copy(this.camera.position); this.velocity.set(0,0,0);
    } else { this.yaw=this.targetYaw=0; this.pitch=this.targetPitch=0; this.railInit=false; }
    this.mode=m;
  }
  jump(){
    if(this.mode==='FREE_ROAM_FPS'&&this.isGrounded){ this.velocity.y=this.jumpImpulse; this.isGrounded=false; }
    else if(this.mode==='SIX_DOF_FLIGHT') this.velocity.y+=12;
  }
  update(dt,recoil,speedMult=1.0){
    while(this.targetYaw>Math.PI){ this.targetYaw-=Math.PI*2; this.yaw-=Math.PI*2; }
    while(this.targetYaw<-Math.PI){ this.targetYaw+=Math.PI*2; this.yaw+=Math.PI*2; }
    this.targetPitch=Math.max(-1.25,Math.min(1.25,this.targetPitch));
    // Cinematic nudge drifts back to centre after ~2s without nudge input.
    if((this.nudgeYaw||this.nudgePitch)&&performance.now()-this.nudgeInput>2000){ const f=Math.min(1,1.5*dt); this.nudgeYaw-=this.nudgeYaw*f; this.nudgePitch-=this.nudgePitch*f; }
    const sm=1-Math.exp(-this.smoothRate*dt), cap=this.maxRate*dt, cl=THREE.MathUtils.clamp;
    let dy=this.targetYaw-this.yaw; dy=Math.atan2(Math.sin(dy),Math.cos(dy));   // always turn the short way
    this.yawVel=cl(dy*sm,-cap,cap); this.yaw+=this.yawVel; this.pitch+=cl((this.targetPitch-this.pitch)*sm,-cap,cap);
    if(this.mode==='RAIL_SPLINE'&&this.railCurve){
      const u=this.pathProgress%1, pt=this.railCurve.getPointAt(u), tan=this.railCurve.getTangentAt(u).normalize(), nt=this.railCurve.getTangentAt((u+0.012)%1).normalize();
      this.tangent.copy(tan);
      this.speedCur+=(speedMult-this.speedCur)*(1-Math.exp(-this.rampRate*dt)); // smooth speed changes (no jolts); rampRate 3 -> 3.63 with Exhaust Tips
      const slope=Math.max(0.45,1.0-tan.y*0.55);
      this.pathProgress+=this.baseRailSpeed*slope*this.speedCur*dt;
      // Stable frame: world-up lookAt (never flips upside down), eased, with banking into turns
      this._m.lookAt(this._zero,tan,this._up);
      const bq=new THREE.Quaternion().setFromRotationMatrix(this._m);
      if(!this.railInit){ this.railQuat.copy(bq); this.railInit=true; } else this.railQuat.slerp(bq,1-Math.exp(-9*dt));
      const cross=new THREE.Vector3().crossVectors(tan,nt), bankT=THREE.MathUtils.clamp(cross.y*9,-this.bankMax,this.bankMax);
      this.bank+=(bankT-this.bank)*(1-Math.exp(-this.bankRate*dt));
      this.position.copy(pt).add(new THREE.Vector3(0,1.8,0));
      this.camera.position.copy(this.position).add(recoil);
      const roll=new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0,0,1),this.bank);
      const look=new THREE.Quaternion().setFromEuler(new THREE.Euler(this.pitch+this.nudgePitch,this.yaw+this.nudgeYaw,0,'YXZ'));
      this.camera.quaternion.copy(this.railQuat).multiply(roll).multiply(look);
    } else if(this.mode==='FREE_ROAM_FPS'){
      const fwd=new THREE.Vector3(-Math.sin(this.yaw),0,-Math.cos(this.yaw)), right=new THREE.Vector3(Math.cos(this.yaw),0,-Math.sin(this.yaw));
      this.velocity.x=(fwd.x*this.moveInput.forward+right.x*this.moveInput.strafe)*this.moveSpeed;
      this.velocity.z=(fwd.z*this.moveInput.forward+right.z*this.moveInput.strafe)*this.moveSpeed;
      this.velocity.y-=32*dt; this.position.addScaledVector(this.velocity,dt);
      if(this.position.y<this.floorY+2.2){ this.position.y=this.floorY+2.2; this.velocity.y=0; this.isGrounded=true; }
      this.camera.position.copy(this.position).add(recoil);
      this.camera.quaternion.setFromEuler(new THREE.Euler(this.pitch,this.yaw,0,'YXZ'));
    } else if(this.mode==='SIX_DOF_FLIGHT'){
      const look=new THREE.Quaternion().setFromEuler(new THREE.Euler(this.pitch,this.yaw,THREE.MathUtils.clamp(-this.yawVel*8,-0.5,0.5),'YXZ'));
      const fwd=new THREE.Vector3(0,0,-1).applyQuaternion(look), right=new THREE.Vector3(1,0,0).applyQuaternion(look);
      const tv=new THREE.Vector3().addScaledVector(fwd,this.moveInput.forward*42).addScaledVector(right,this.moveInput.strafe*32);
      this.velocity.lerp(tv,6*dt); this.position.addScaledVector(this.velocity,dt);
      this.camera.position.copy(this.position).add(recoil); this.camera.quaternion.copy(look);
    }
  }
}
