import * as THREE from 'three';

export class InstancedParticleSystem {
  constructor(scene,maxCount=600){
    this.scene=scene; this.maxCount=maxCount; this.particles=[]; this.dummy=new THREE.Object3D(); this.colorDummy=new THREE.Color();
    this.mesh=new THREE.InstancedMesh(new THREE.OctahedronGeometry(0.32,0), new THREE.MeshBasicMaterial({color:0xffffff}), maxCount);
    this.mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    this.mesh.frustumCulled=false;
    scene.add(this.mesh);
    for(let i=0;i<maxCount;i++){
      this.particles.push({active:false,pos:new THREE.Vector3(),vel:new THREE.Vector3(),rot:new THREE.Vector3(),scale:1,ttl:0,maxTtl:1});
      this.dummy.scale.setScalar(0); this.dummy.updateMatrix(); this.mesh.setMatrixAt(i,this.dummy.matrix);
    }
  }
  emitBurst(origin,colorHex=0xff007f,count=18,speed=26){
    let n=0; this.colorDummy.setHex(colorHex);
    for(let i=0;i<this.maxCount&&n<count;i++){
      const p=this.particles[i]; if(p.active) continue;
      p.active=true; p.pos.copy(origin);
      p.vel.set((Math.random()-0.5)*speed,(Math.random()-0.3)*speed,(Math.random()-0.5)*speed);
      p.rot.set(Math.random()*6,Math.random()*6,Math.random()*6);
      p.scale=0.8+Math.random()*0.9; p.maxTtl=0.45+Math.random()*0.35; p.ttl=p.maxTtl;
      this.mesh.setColorAt(i,this.colorDummy); n++;
    }
    if(this.mesh.instanceColor) this.mesh.instanceColor.needsUpdate=true;
  }
  update(dt,gravity=-18,groundY=-14.6){
    let dirty=false;
    for(let i=0;i<this.maxCount;i++){
      const p=this.particles[i]; if(!p.active) continue;
      dirty=true; p.ttl-=dt;
      if(p.ttl<=0){ p.active=false; this.dummy.scale.setScalar(0); this.dummy.updateMatrix(); this.mesh.setMatrixAt(i,this.dummy.matrix); continue; }
      p.vel.y+=gravity*dt; p.pos.addScaledVector(p.vel,dt); p.rot.x+=8*dt; p.rot.y+=8*dt;
      if(p.pos.y<groundY){ p.pos.y=groundY; p.vel.y*=-0.45; p.vel.x*=0.8; p.vel.z*=0.8; }
      this.dummy.position.copy(p.pos); this.dummy.rotation.set(p.rot.x,p.rot.y,p.rot.z);
      this.dummy.scale.setScalar(p.scale*Math.max(0,p.ttl/p.maxTtl)); this.dummy.updateMatrix();
      this.mesh.setMatrixAt(i,this.dummy.matrix);
    }
    if(dirty) this.mesh.instanceMatrix.needsUpdate=true;
  }
  dispose(){ this.scene.remove(this.mesh); this.mesh.geometry.dispose(); this.mesh.material.dispose(); }
}
