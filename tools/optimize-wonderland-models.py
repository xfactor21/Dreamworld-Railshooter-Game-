import json,struct,io,os,sys
from PIL import Image
src_root="/home/hatch/workspace/game-concept/dreamfall/assets/models"
out_root="/home/hatch/workspace/dreamworld-production/apps/dreamworld/public/models/wonderland"
jobs=[("enemies/card-knight-sentry.glb","card-knight-sentry.glb"),("operators/card-knight-spades.glb","card-knight-spades.glb"),("enemies/neon-royal-teapot.glb","neon-royal-teapot.glb"),("enemies/cheshire-hq.glb","cheshire-hq.glb"),("enemies/mad-hatter-brute.glb","mad-hatter-brute.glb"),("enemies/red-queen.glb","red-queen.glb"),("operators/alice-b.glb","alice-b.glb"),("operators/xfactor-stock.glb","xfactor.glb")]
os.makedirs(out_root,exist_ok=True)
def align(b): return b+b'\x00'*((-len(b))%4)
for rel,name in jobs:
 d=open(os.path.join(src_root,rel),'rb').read(); ln=struct.unpack('<I',d[12:16])[0]; j=json.loads(d[20:20+ln]); off=20+ln; bl=struct.unpack('<I',d[off:off+4])[0]; binb=bytearray(d[off+8:off+8+bl])
 # replace images >1024 or huge png: rebuild bufferViews for images only, append new data, old bytes remain (waste) -> instead rebuild whole bin mapping views
 views=[]
 for bv in j['bufferViews']:
  s=bv.get('byteOffset',0); views.append(bytes(binb[s:s+bv['byteLength']]))
 for im in j.get('images',[]):
  raw=views[im['bufferView']]
  try:
   img=Image.open(io.BytesIO(raw)); img.load()
  except: continue
  orig=img.size
  if max(img.size)>1024: img.thumbnail((1024,1024),Image.LANCZOS)
  has_alpha=img.mode in ('RGBA','LA') or (img.mode=='P' and 'transparency' in img.info)
  buf=io.BytesIO()
  if has_alpha:
   img.convert('RGBA').save(buf,format='PNG',optimize=True); mime='image/png'
  else:
   img.convert('RGB').save(buf,format='JPEG',quality=82,optimize=True); mime='image/jpeg'
  new=buf.getvalue()
  if len(new)<len(raw) or img.size!=orig:
   views[im['bufferView']]=new; im['mimeType']=mime
 # rebuild bin
 out=bytearray(); 
 for i,bv in enumerate(j['bufferViews']):
  while len(out)%4: out.append(0)
  bv['byteOffset']=len(out); bv['byteLength']=len(views[i]); out+=views[i]
 j['buffers'][0]['byteLength']=len(out)
 jb=align(json.dumps(j,separators=(',',':')).encode()); bb=align(bytes(out))
 total=12+8+len(jb)+8+len(bb)
 with open(os.path.join(out_root,name),'wb') as f:
  f.write(struct.pack('<III',0x46546C67,2,total)); f.write(struct.pack('<I4s',len(jb),b'JSON')); f.write(jb); f.write(struct.pack('<I4s',len(bb),b'BIN\x00')); f.write(bb)
 print(name,len(d),total)
