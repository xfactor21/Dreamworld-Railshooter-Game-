import * as THREE from 'three';
// Minimal built-in enemy set so the engine runs with zero art. Replace with your own {grunts, boss}.
const mat=(c,g=0.6)=>new THREE.MeshStandardMaterial({color:c,emissive:c,emissiveIntensity:g,roughness:0.4,metalness:0.5});
const mesh=(geo,m,p=[0,0,0])=>{const x=new THREE.Mesh(geo,m);x.position.set(...p);return x;};
const grp=(...k)=>{const g=new THREE.Group();if(k.length)g.add(...k);return g;};
export const GENERIC_ENEMIES={
  grunts:[
    {name:'DRONE',kind:'shooter',build:(P,Q)=>grp(mesh(new THREE.OctahedronGeometry(1.5),mat(P)),mesh(new THREE.TorusGeometry(1.9,0.1,8,24),mat(Q)))},
    {name:'RAMMER',kind:'diver',face:true,build:(P,Q)=>{const c=mesh(new THREE.ConeGeometry(0.9,3,8),mat(P));c.rotation.x=Math.PI/2;return grp(c);}},
    {name:'LANCER',kind:'sniper',face:true,build:(P,Q)=>grp(mesh(new THREE.BoxGeometry(0.7,0.7,4),mat(Q)),mesh(new THREE.SphereGeometry(0.6),mat(P),[0,0,2.2]))},
    {name:'BULWARK',kind:'tank',build:(P,Q)=>grp(mesh(new THREE.BoxGeometry(2.6,2.6,2.6),mat(P,0.3)),mesh(new THREE.BoxGeometry(1,1,2.8),mat(Q)))}
  ],
  boss:{name:'WARDEN',build:(P,Q)=>grp(mesh(new THREE.IcosahedronGeometry(3,1),mat(P,0.4)),mesh(new THREE.TorusGeometry(4.2,0.25,8,36),mat(Q)))}
};
