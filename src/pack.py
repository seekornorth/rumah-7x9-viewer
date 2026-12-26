# Python 3.11+, numpy, embreex. Run: python src/pack.py file.dae
import sys, numpy as np, xml.etree.ElementTree as ET, json,zlib,struct
from embreex import rtcore_scene as rs,mesh_construction as mc
root=ET.parse(sys.argv[1]).getroot()
for e in root.iter():e.tag=e.tag.split("}")[-1]
materials={e.get('id')[2:]:[round(float(x)*255) for x in e.find('.//diffuse/color').text.split()[:3]] for e in root.findall('library_effects/effect')}
geo={g.get('id'):g.find('mesh') for g in root.findall('library_geometries/geometry')}
info=[]; vs=[]; fs=[]; ids=[]; nv=0
def node(nd,group):
 global nv
 for sub in nd.findall('node'):node(sub,group)
 g=nd.find('instance_geometry')
 if g is None:return
 d=geo[g.get('url')[1:]]
 v=np.fromstring(d.find('source/float_array').text,sep=' ').reshape(-1,3)
 # rotate Z-up to Y-up
 v=v[:,[0,2,1]];v[:,2]*=-1
 f=[];mi=[]
 for poly in d.findall('polylist'):
  p=list(map(int,poly.find('p').text.split()));k=0
  for n in map(int,poly.find('vcount').text.split()):
   for j in range(1,n-1):f.append([p[k],p[k+j],p[k+j+1]]);mi.append(list(materials).index(poly.get('material')))
   k+=n
  assert k==len(p)
 info.append([group,nd.get('name'),len(v),len(f)])
 vs.append(v);fs.append(np.array(f)+nv);ids.extend(mi);nv+=len(v)
for g in root.findall('library_visual_scenes/visual_scene/node'):node(g,g.get('name'))
v=np.concatenate(vs);f=np.concatenate(fs);mi=np.array(ids,dtype='u1')
assert (len(info),len(v),len(f))==(93,48234,81564)
scene=rs.EmbreeScene()
tri=mc.TriangleMesh(scene,v.astype('f'),f[~np.isin(mi,[list(materials).index(x) for x in ('Kaca','KacaBuram')])].astype('i'))
p=v[f];n=np.cross(p[:,1]-p[:,0],p[:,2]-p[:,0]);n/=np.maximum(1e-12,np.linalg.norm(n,axis=1))[:,None]
# Precompute local soft occlusion once; no run-time shadow maps.
rng=np.random.default_rng(7);vals=[]
for i in range(0,len(f),4096):
 q=p[i:i+4096];orig=(q*.914+q.mean(axis=1,keepdims=True)*.086).reshape(-1,3)
 N=n[i:i+len(q)].repeat(3,axis=0).astype('f');orig=np.ascontiguousarray(orig+.003*N,'f')
 acc=0
 for j in range(32):
  u=rng.normal(size=orig.shape).astype('f');u/=np.linalg.norm(u,axis=1)[:,None];d=u+N;d/=np.maximum(np.linalg.norm(d,axis=1)[:,None],1e-8)
  dist=scene.run(orig,d,output=1)['tfar'];acc+=np.exp(-dist/.224)
 vals.extend(np.clip(15-np.rint(acc*15/32),0,15).astype('u1'))
ao=np.array(vals,np.uint8);ao=(ao[::2]<<4)|ao[1::2]
h=json.dumps(dict(groups=info,materials=materials,V=len(v),F=len(f)),separators=(',',':')).encode()
vv=np.rint(v*1e6).astype('<i4')
assert np.max(abs(vv/1e6-v))<1e-9
b=struct.pack('<I',len(h))+h+np.diff(vv,axis=0,prepend=np.zeros((1,3),'<i4')).astype('<i4').tobytes()+np.diff(f.ravel(),prepend=[0]).astype('<u2').tobytes()+mi.tobytes()+ao.tobytes()
open('src/mesh.bin','wb').write(zlib.compress(b,9));print(len(b),len(zlib.compress(b,9)))
print(info)
