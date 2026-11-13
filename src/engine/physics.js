import * as THREE from 'three';

export class PhysicsBody3D {
  constructor(mesh,{mass=1,radius=1.5,useGravity=false,restitution=0.5,drag=2.0,isStatic=false,maxSpeed=60}={}){
    this.mesh=mesh; this.position=mesh.position; this.velocity=new THREE.Vector3(); this.acceleration=new THREE.Vector3();
    this.mass=mass; this.invMass=isStatic||mass<=0?0:1/mass; this.radius=radius; this.useGravity=useGravity;
    this.restitution=restitution; this.drag=drag; this.isStatic=isStatic; this.isGrounded=false; this.maxSpeed=maxSpeed;
  }
  applyForce(f){ if(!this.isStatic) this.acceleration.addScaledVector(f,this.invMass); }
  applyImpulse(i){ if(!this.isStatic) this.velocity.addScaledVector(i,this.invMass); }
}

export class PhysicsWorld3D {
  // Fixed-timestep solver: 27-cell broadphase, mass-weighted separation, impulse bounce, speed caps.
  constructor({gravity=-24,groundY=-14,cellSize=18,fixedStep=1/60}={}){
    this.gravity=gravity; this.groundY=groundY; this.cellSize=cellSize; this.fixedStep=fixedStep; this.acc=0;
    this.bodies=[]; this.grid=new Map(); this._id=0; this._d=new THREE.Vector3(); this._v=new THREE.Vector3();
  }
  addBody(b){ b.id=this._id++; this.bodies.push(b); return b; }
  removeBody(b){ const i=this.bodies.indexOf(b); if(i!==-1) this.bodies.splice(i,1); }
  static intersectSegmentSphere(p0,p1,center,radius){
    const d=p1.clone().sub(p0), m=p0.clone().sub(center), b=m.dot(d), c=m.dot(m)-radius*radius;
    if(c>0&&b>0) return false;
    const lenSq=d.lengthSq(); if(lenSq<0.00001) return c<=0;
    const disc=b*b-lenSq*c; if(disc<0) return false;
    const t=(-b-Math.sqrt(disc))/lenSq; return t>=0&&t<=1;
  }
  step(dt){
    this.acc=Math.min(this.acc+dt,0.1);
    while(this.acc>=this.fixedStep){ this._sub(this.fixedStep); this.acc-=this.fixedStep; }
  }
  _sub(dt){
    this.grid.clear(); const cs=this.cellSize;
    for(const b of this.bodies){
      if(b.isStatic) continue;
      if(b.useGravity) b.acceleration.y+=this.gravity;
      b.velocity.addScaledVector(b.acceleration,dt);
      b.velocity.multiplyScalar(Math.max(0,1-b.drag*dt));
      const sp=b.velocity.length(); if(sp>b.maxSpeed) b.velocity.multiplyScalar(b.maxSpeed/sp);
      b.position.addScaledVector(b.velocity,dt); b.acceleration.set(0,0,0);
      if(b.position.y-b.radius<this.groundY){
        b.position.y=this.groundY+b.radius; if(b.velocity.y<0) b.velocity.y=-b.velocity.y*b.restitution;
        b.velocity.x*=0.98; b.velocity.z*=0.98; b.isGrounded=true;
      } else b.isGrounded=false;
    }
    for(const b of this.bodies){
      b.cx=Math.floor(b.position.x/cs); b.cy=Math.floor(b.position.y/cs); b.cz=Math.floor(b.position.z/cs);
      const k=b.cx+','+b.cy+','+b.cz; let c=this.grid.get(k); if(!c){ c=[]; this.grid.set(k,c); } c.push(b);
    }
    for(const A of this.bodies) for(let x=-1;x<=1;x++) for(let y=-1;y<=1;y++) for(let z=-1;z<=1;z++){
      const cell=this.grid.get((A.cx+x)+','+(A.cy+y)+','+(A.cz+z)); if(!cell) continue;
      for(const B of cell) if(B.id>A.id) this._resolve(A,B);
    }
  }
  _resolve(A,B){
    const d=this._d.copy(A.position).sub(B.position), dist=d.length(), min=A.radius+B.radius;
    if(dist>=min||dist===0) return;
    const inv=A.invMass+B.invMass; if(inv===0) return;
    d.divideScalar(dist); const over=min-dist;
    A.position.addScaledVector(d,over*A.invMass/inv); B.position.addScaledVector(d,-over*B.invMass/inv);
    const vn=this._v.copy(A.velocity).sub(B.velocity).dot(d);
    if(vn<0){ const e=Math.min(A.restitution,B.restitution), j=-(1+e)*vn/inv; A.velocity.addScaledVector(d,j*A.invMass); B.velocity.addScaledVector(d,-j*B.invMass); }
  }
}
