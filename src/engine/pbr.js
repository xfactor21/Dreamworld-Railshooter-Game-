import * as THREE from 'three';

export class PBRGenerator {
  static heightCanvasToNormalMap(hc, strength=2.5){
    const w=hc.width, h=hc.height, src=hc.getContext('2d').getImageData(0,0,w,h).data;
    const nc=document.createElement('canvas'); nc.width=w; nc.height=h;
    const dc=nc.getContext('2d'), img=dc.createImageData(w,h), d=img.data;
    const H=(x,y)=>src[(((y+h)%h)*w+((x+w)%w))*4]/255;
    for(let y=0;y<h;y++) for(let x=0;x<w;x++){
      const dX=(H(x+1,y)-H(x-1,y))*strength, dY=(H(x,y+1)-H(x,y-1))*strength, dz=1/Math.sqrt(dX*dX+dY*dY+1), i=(y*w+x)*4;
      d[i]=(-dX*dz*0.5+0.5)*255; d[i+1]=(-dY*dz*0.5+0.5)*255; d[i+2]=dz*255; d[i+3]=255;
    }
    dc.putImageData(img,0,0);
    const t=new THREE.CanvasTexture(nc); t.wrapS=t.wrapT=THREE.RepeatWrapping; return t;
  }
  static createPBRGridMaterial({bg='#05020c',primary='#ff007f',secondary='#00f3ff',repeatX=32,repeatY=32}={}){
    const c=document.createElement('canvas'); c.width=c.height=256;
    const x=c.getContext('2d'); x.fillStyle=bg; x.fillRect(0,0,256,256);
    x.strokeStyle=primary; x.lineWidth=4; x.strokeRect(4,4,248,248);
    x.strokeStyle=secondary; x.lineWidth=2; x.beginPath(); x.moveTo(128,0); x.lineTo(128,256); x.moveTo(0,128); x.lineTo(256,128); x.stroke();
    const hc=document.createElement('canvas'); hc.width=hc.height=256;
    const hx=hc.getContext('2d'); hx.fillStyle='#d0d0d0'; hx.fillRect(0,0,256,256); hx.strokeStyle='#202020'; hx.lineWidth=8; hx.strokeRect(4,4,248,248);
    const dt=new THREE.CanvasTexture(c); dt.colorSpace=THREE.SRGBColorSpace; dt.wrapS=dt.wrapT=THREE.RepeatWrapping; dt.repeat.set(repeatX,repeatY);
    const nt=this.heightCanvasToNormalMap(hc,3.0); nt.repeat.set(repeatX,repeatY);
    return new THREE.MeshStandardMaterial({map:dt,normalMap:nt,normalScale:new THREE.Vector2(1.2,1.2),roughness:0.25,metalness:0.75});
  }
}
