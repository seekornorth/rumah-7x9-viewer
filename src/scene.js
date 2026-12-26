import {unzlibSync} from 'fflate';
import {Vector3 as V} from 'three/src/math/Vector3.js';
import {Matrix4 as M} from 'three/src/math/Matrix4.js';
// Coords in metres. Presets use the original site axes, street on y=0.
const iso=(name,yaw,pitch,width,height,cut=false,z=1.78)=>({name,yaw,pitch,width,height,cut,center:[3.5,z,-4.5]});
const room=(name,x,y,z,X,Y,Z,fov=84)=>({name,eye:[x,z,-y],look:[X,Z,-Y],fov});
export const scenes=[
 iso('Ikhtisar',24,59,10.8,10.7,true,.52),iso('Depan',0,0,8.45,5.3),iso('Kanan',90,0,10.6,5.3),iso('Belakang',180,0,8.45,5.3),iso('Kiri',-90,0,10.6,5.3),
 iso('Atas',0,90,8.25,10.1),iso('Denah',0,90,8.25,10.1,true,.5),
 room('Teras',3.59,.36,1.56,5.05,2.18,1.23,90),room('Ruang tamu',4.36,5.26,1.45,5.26,2.69,1.20,86),
 room('Kamar 1',3.01,5.59,1.48,1.22,7.19,.94,90),room('Kamar 2',2.97,3.60,1.44,1.26,2.03,.98,90),
 room('Dapur',4.28,5.57,1.54,5.38,7.77,1.22,92),
 room('KM dalam',1.44,5.19,1.95,.805,4.34,.18,88),room('KM umum',2.96,5.18,1.94,2.29,4.32,.18,88),
 room('Area cuci',3.85,8.8,1.43,.65,8.5,.86,70),iso('Atap',139,32,12.6,10.95)];
export const titles=['','Tapak','Lantai','Dinding','Fasad','Jendela & tirai','Pintu','KM dalam','KM umum','Kamar 2','Kamar utama','Ruang tamu','Dapur','Teras','Area cuci','Plafon','Atap','Motor','Listrik'];
const rad=Math.PI/180;
export function preset(i){
 const s=scenes[i];
 if(s.eye){
  const d=new V(...s.look).sub(new V(...s.eye)).normalize();
  return {i,center:s.eye.slice(),yaw:Math.atan2(-d.x,-d.z),pitch:Math.asin(-d.y),zoom:1};
 }
 return {i,center:s.center.slice(),yaw:s.yaw*rad,pitch:s.pitch*rad,zoom:1};
}
export function matrix(cam,aspect){
 const s=scenes[cam.i],{center,yaw,pitch,zoom}=cam;
 const dir=new V(Math.sin(yaw)*Math.cos(pitch),Math.sin(pitch),Math.cos(yaw)*Math.cos(pitch));
 const right=new V(Math.cos(yaw),0,-Math.sin(yaw)),up=new V().crossVectors(dir,right);
 const origin=new V(...center); if(!s.eye)origin.addScaledVector(dir,22);
 const view=new M().makeBasis(right,up,dir).setPosition(origin).invert();
 const n=.018,hh=s.eye?Math.tan(s.fov*rad*.5)*n/Math.max(.80,Math.min(aspect,1.54))/zoom:Math.max(s.width/aspect,s.height)*.5/zoom;
 const ww=hh*aspect;
 const proj=s.eye?new M().makePerspective(-ww,ww,hh,-hh,n,48):new M().makeOrthographic(-ww,ww,hh,-hh,.01,54);
 return {m:proj.multiply(view).elements,up,right,span:s.eye?2.2/zoom:hh*2};
}
export function decode(bytes){
 const bin=unzlibSync(bytes), dv=new DataView(bin.buffer,bin.byteOffset,bin.byteLength);
 let k=4+dv.getUint32(0,true);
 const {groups,materials,V:vn,F:fn}=JSON.parse(new TextDecoder().decode(bin.subarray(4,k)));
 const xyz=new Float32Array(vn*3),curr=[0,0,0],ix=new Uint16Array(fn*3);
 for(let j=0;j<xyz.length;j++,k+=4)xyz[j]=(curr[j%3]+=dv.getInt32(k,true))/1e6;
 for(let j=0,l=0;j<ix.length;j++,k+=2)ix[j]=l=(l+dv.getUint16(k,true))&65535;
 const pal=Object.values(materials),names=Object.keys(materials);
 let fi=0,vi=0;
 const objects=groups.map(([group,label,nv,nf],j)=>{
  const o={id:j+1,g:parseInt(group),label:label.replace(/_/g,' '),start:fi,end:fi+nf,first:vi,nv};
  fi+=nf;vi+=nv;return o;
 });
 const colors=new Uint8Array(fn*9);
 for(let f=0;f<fn;f++){
  const a=ix[3*f]*3,b=ix[3*f+1]*3,c=ix[3*f+2]*3;
  const x=xyz[b]-xyz[a],y=xyz[b+1]-xyz[a+1],z=xyz[b+2]-xyz[a+2],X=xyz[c]-xyz[a],Y=xyz[c+1]-xyz[a+1],Z=xyz[c+2]-xyz[a+2];
  const nx=y*Z-z*Y,ny=z*X-x*Z,nz=x*Y-y*X,mag=Math.hypot(nx,ny,nz)||1;
  const u=bin[k+f],glass=names[u]==='Kaca';
  let lighting=.88+.17*(ny/mag)+.12*Math.max(0,(-nx*.59+ny*.37+nz*.72)/mag)+.055*Math.max(0,nx/mag);
  for(let r=0;r<3;r++){
   const e=f*3+r,ao=(bin[k+fn+(e>>1)]>>(e%2?0:4))&15;
   let factor=lighting*(.57+.43*ao/15);
   if(glass)factor=.91+.2*xyz[ix[e]*3+1]/2.4;
   for(let w=0;w<3;w++)colors[e*3+w]=Math.min(255,Math.round(pal[u][w]*factor));
  }
 }
 return {objects,xyz,ix,colors,fn};
}
// Only cut for a section view. The complete mesh stays available for every other view.
export function geometry(model,height=Infinity){
 const {objects,xyz,ix,colors,fn}=model;
 let data=new Float32Array(fn*3*7),k=0;
 const spans=[];
 function emit(v,id){
  if(k+7>data.length){let big=new Float32Array(data.length+100000);big.set(data);data=big}
  for(let i=0;i<6;i++)data[k++]=v[i];data[k++]=id;
 }
 const p=[[],[],[]];
 for(const o of objects){
  const start=k/7;
  for(let f=o.start;f<o.end;f++){
   let mask=0;
   for(let j=0;j<3;j++){
    let t=3*f+j,a=ix[t]*3;
    for(let d=0;d<3;d++){p[j][d]=xyz[a+d];p[j][d+3]=colors[t*3+d]/255}
    if(p[j][1]>height)mask|=1<<j;
   }
   if(mask===7)continue;
   if(!mask){for(const v of p)emit(v,o.id);continue}
   let q=[];
   for(let j=0;j<3;j++){
    const v=p[j],u=p[(j+1)%3];
    if(v[1]<=height)q.push(v);
    if((v[1]>height)!=(u[1]>height))q.push(v.map((x,i)=>x+(u[i]-x)*(height-v[1])/(u[1]-v[1])));
   }
   for(let j=2;j<q.length;j++){emit(q[0],o.id);emit(q[j-1],o.id);emit(q[j],o.id)}
  }
  if(o.g===3&&isFinite(height)){
   for(let a=o.first*3;a<(o.first+o.nv)*3;a+=24){
    if(xyz[a+1]>height||xyz[a+13]<=height)continue;
    for(const b of [0,3,6,0,6,9])emit([xyz[a+b],height,xyz[a+b+2],.115,.179,.21],o.id);
   }
  }
  spans.push({start,length:k/7-start,o});
 }
 return {data:data.subarray(0,k),spans};
}
export function webgl(gl){
 const p=gl.createProgram();
 function shader(type,src){
  const s=gl.createShader(type);gl.shaderSource(s,src);gl.compileShader(s);
  if(!gl.getShaderParameter(s,gl.COMPILE_STATUS))throw Error(gl.getShaderInfoLog(s));
  gl.attachShader(p,s);
 }
 shader(gl.VERTEX_SHADER,'attribute vec3 pos,col;attribute float id;uniform mat4 mat;uniform float sel,pick;varying vec3 c;void main(){gl_Position=mat*vec4(pos,1.);c=pick>.5?vec3(id/255.,0.,0.):mix(col,vec3(.0,.77,.73),abs(id-sel)<.5 ? .53 : 0.);}');
 shader(gl.FRAGMENT_SHADER,'precision mediump float;varying vec3 c;void main(){gl_FragColor=vec4(c,1.);}');
 gl.linkProgram(p);if(!gl.getProgramParameter(p,gl.LINK_STATUS))throw Error(gl.getProgramInfoLog(p));
 gl.useProgram(p);gl.enable(gl.DEPTH_TEST);gl.depthFunc(gl.LEQUAL);gl.disable(gl.DITHER);
 const uniform=n=>gl.getUniformLocation(p,n),m=uniform('mat'),pick=uniform('pick'),sel=uniform('sel');
 const buf=gl.createBuffer();gl.bindBuffer(gl.ARRAY_BUFFER,buf);
 for(const [s,n,off] of [['pos',3,0],['col',3,12],['id',1,24]]){
  const a=gl.getAttribLocation(p,s);gl.enableVertexAttribArray(a);gl.vertexAttribPointer(a,n,gl.FLOAT,false,28,off);
 }
 let bound;
 return (geo,mat,visible,id,point)=>{
  if(bound!==geo){gl.bufferData(gl.ARRAY_BUFFER,geo.data,gl.STATIC_DRAW);bound=geo}
  gl.viewport(0,0,gl.drawingBufferWidth,gl.drawingBufferHeight);
  gl.clear(gl.COLOR_BUFFER_BIT|gl.DEPTH_BUFFER_BIT);gl.uniformMatrix4fv(m,false,new Float32Array(mat));
  gl.uniform1f(pick,point?1:0);gl.uniform1f(sel,id||0);
  for(const {o,start,length} of geo.spans)if(length&&visible(o))gl.drawArrays(gl.TRIANGLES,start,length);
  if(point){const v=new Uint8Array(4);gl.readPixels(point[0],gl.drawingBufferHeight-1-point[1],1,1,gl.RGBA,gl.UNSIGNED_BYTE,v);return v[0]}
 };
}
// Depth-buffered fallback also used to generate the scene thumbnails offline.
export function raster(geo,m,visible,id,w,h){
 const rgba=new Uint8ClampedArray(w*h*4),ids=new Uint8Array(w*h),depth=new Float32Array(w*h).fill(2),v=geo.data;
 const P=[[],[],[]];
 function tri(a,b,c,tag){
  const A=a[0],B=a[1],dx=b[0]-A,dy=b[1]-B,ex=c[0]-A,ey=c[1]-B,det=dx*ey-dy*ex;
  if(Math.abs(det)<.00001)return;
  const left=Math.max(0,Math.floor(Math.min(A,b[0],c[0]))),right=Math.min(w,Math.ceil(Math.max(A,b[0],c[0]))),top=Math.max(0,Math.floor(Math.min(B,b[1],c[1]))),bottom=Math.min(h,Math.ceil(Math.max(B,b[1],c[1])));
  for(let y=top;y<bottom;y++)for(let x=left;x<right;x++){
   const u=((x+.5-A)*ey-(y+.5-B)*ex)/det,t=(dx*(y+.5-B)-dy*(x+.5-A))/det,s=1-u-t;
   if(s<-.00001||u<-.00001||t<-.00001)continue;
   let i=x+y*w,d=s*a[2]+u*b[2]+t*c[2];if(d>depth[i]||d< -1||d>1)continue;
   depth[i]=d;ids[i]=tag;
   for(let l=0;l<3;l++){let k=l+3,col=s*a[k]+u*b[k]+t*c[k];rgba[i*4+l]=tag===id?col*120+[0,104,99][l]:col*255}
   rgba[i*4+3]=255;
  }
 }
 function screen(p){p[0]=w*(.5+.5*p[0]/p[6]);p[1]=h*(.5-.5*p[1]/p[6]);p[2]/=p[6];return p}
 for(const {o,start,length} of geo.spans){
  if(!visible(o))continue;
  for(let i=start*7;i<(start+length)*7;i+=21){
   let behind=0;
   for(let j=0;j<3;j++){
    const k=i+j*7,x=v[k],y=v[k+1],z=v[k+2],r=P[j];
    for(let l=0;l<3;l++){r[l]=x*m[l]+y*m[4+l]+z*m[8+l]+m[12+l];r[l+3]=v[k+l+3]}
    r[6]=x*m[3]+y*m[7]+z*m[11]+m[15];if(r[6]<.018)behind++;
   }
   if(behind===3)continue;
   if(!behind)tri(screen(P[0]),screen(P[1]),screen(P[2]),o.id);
   else{
    const out=[];
    for(let j=0;j<3;j++){
     const u=P[j],b=P[(j+1)%3];if(u[6]>=.018)out.push(u);
     if((u[6]<.018)!=(b[6]<.018))out.push(u.map((x,l)=>x+(b[l]-x)*(.018-u[6])/(b[6]-u[6])));
    }
    out.forEach(screen);for(let l=2;l<out.length;l++)tri(out[0],out[l-1],out[l],o.id);
   }
  }
 }
 return {rgba,ids};
}
