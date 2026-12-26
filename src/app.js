import {decode,geometry,matrix,preset,webgl,raster,scenes,titles} from './scene.js';
import {Layers,CircleHelp,Maximize,House,Layers2,Scissors,Undo2,Plus,Minus,Hand,Scan,EyeOff,Focus,X,ChevronRight,ChevronLeft,ChevronDown,Eye,Minimize,MinusCircle} from 'lucide';
const icons={Layers,CircleHelp,Maximize,House,Layers2,Scissors,Undo2,Plus,Minus,Hand,Scan,EyeOff,Focus,X,ChevronRight,ChevronLeft,ChevronDown,Eye,Minimize,MinusCircle};
function svg(name){
 return '<svg viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="1.85" stroke-linecap="round" stroke-linejoin="round">'+icons[name].map(([type,attrs])=>'<'+type+' '+Object.entries(attrs).map(([k,v])=>k+'="'+v+'"').join(' ')+'/>').join('')+'</svg>';
}
const $=s=>document.querySelector(s),el=id=>$('#'+id),click=(id,fn)=>el(id).onclick=fn,press=(b,v)=>b.setAttribute('aria-pressed',!!v);
for(const b of document.querySelectorAll('[data-icon]')){
 b.insertAdjacentHTML('afterbegin',svg(b.dataset.icon));if(!b.textContent.trim())b.setAttribute('aria-label',b.title);
}
let canvas=$('canvas');
const panel=$('aside'),list=el('list'),search=$('input'),nav=$('nav'),help=$('dialog');
const model=decode(Uint8Array.from(atob(__MESH__),c=>c.charCodeAt(0))),objs=model.objects,full=geometry(model),slice=geometry(model,1.21);
const images=__IMAGES__,group=n=>objs.filter(o=>o.g===n),openGroups=new Set(),historyStack=[];
let isolated=null,cam=preset(0),section=true,hidden=new Set(),selected=0,pan=false,animation,frameId=0,draw,ctx,ids;
const fingers=new Map(),visible=o=>!hidden.has(o.id),clamp=(x,a,b)=>Math.max(a,Math.min(b,x));
const reduced=matchMedia('(prefers-reduced-motion: reduce)').matches;
function engine(){
 try{
  const gl=canvas.getContext('webgl',{alpha:true,antialias:true,powerPreference:'low-power'});
  if(gl)draw=webgl(gl);
 }catch(e){console.warn(e)}
 if(!draw){
  const replacement=canvas.cloneNode();canvas.replaceWith(replacement);canvas=replacement;
  ctx=canvas.getContext('2d');
 }
 el('engine').textContent=(draw?'Mode WebGL':'Mode CPU')+' · 93 objek · 81.564 segitiga';
}
engine();
function paint(point){
 const w=canvas.clientWidth,h=canvas.clientHeight;
 if(!w||!h)return 0;
 const limit=draw?2900000:(fingers.size||animation?152000:610000);
 const ratio=Math.min(devicePixelRatio||1,Math.sqrt(limit/(w*h)),4096/w,4096/h);
 const W=Math.max(1,Math.round(w*ratio)),H=Math.max(1,Math.round(h*ratio));
 if(canvas.width!==W||canvas.height!==H){canvas.width=W;canvas.height=H}
 const g=section?slice:full,{m}=matrix(cam,w/h);
 if(point)point=[clamp(Math.floor(point[0]*W/w),0,W-1),clamp(Math.floor(point[1]*H/h),0,H-1)];
 if(draw){
  const hit=point&&draw(g,m,visible,0,point);
  draw(g,m,visible,selected);
  return hit||0;
 }
 const r=raster(g,m,visible,selected,W,H);ids=r.ids;
 ctx.putImageData(new ImageData(r.rgba,W,H),0,0);
 return point?ids[point[1]*W+point[0]]:0;
}
function request(){
 if(frameId)return;
 frameId=requestAnimationFrame(t=>{
  frameId=0;
  if(animation){
   let {start,a,b}=animation;
   let u=clamp((t-start)/340,0,1);u=u*u*(3-2*u);
   for(let k of ['yaw','pitch','zoom'])cam[k]=a[k]+(b[k]-a[k])*u;
   cam.center=a.center.map((n,i)=>n+(b.center[i]-n)*u);
   if(u>=1)animation=null;else request();
  }
  paint();
 });
}
canvas.addEventListener('webglcontextlost',e=>e.preventDefault());
canvas.addEventListener('webglcontextrestored',()=>{draw=webgl(canvas.getContext('webgl'));request()});
window.addEventListener('resize',request);
if(window.ResizeObserver)new ResizeObserver(request).observe(canvas);
function exitIsolation(){
 if(!isolated)return;
 ({cam,section,hidden,pan}=isolated);isolated=null;
 [...nav.children].forEach((b,i)=>press(b,i===cam.i));
 selected=0;animation=null;
}
function activate(i,smooth=true){
 exitIsolation();
 const a=cam,b=preset(i);
 animation=null;
 if(smooth&&!reduced&&draw&&!scenes[a.i].eye&&!scenes[i].eye){
  let delta=b.yaw-a.yaw;
  b.yaw=a.yaw+Math.atan2(Math.sin(delta),Math.cos(delta));
  animation={start:performance.now(),a,b};
 }
 cam={...b};section=!!scenes[i].cut;selected=0;pan=false;panel.hidden=true;
 [...nav.children].forEach((button,j)=>press(button,i===j));
 const t=nav.children[i];
 nav.scrollTo({left:t.offsetLeft-nav.offsetLeft-(nav.clientWidth-t.offsetWidth)/2,behavior:reduced?'auto':'smooth'});
 refresh();
}
scenes.forEach(({name},i)=>{
 let b=document.createElement('button');b.innerHTML='<img alt="" draggable="false" src="data:image/jpeg;base64,'+images[i]+'">'+name;
 b.onclick=()=>activate(i);nav.append(b);
});
const step=delta=>activate((cam.i+delta+scenes.length)%scenes.length);
click('next',()=>step(1));click('prev',()=>step(-1));
function reset(){exitIsolation();animation=null;cam=preset(cam.i);selected=0;pan=false;refresh()}
function refresh(){
 const current=objs[selected-1];
 press(el('pan'),pan);canvas.classList.toggle('pan',pan);
 press(el('objects'),!panel.hidden);press(el('cut'),section);
 for(const [id,g] of [['roof',16],['ceiling',15]])press(el(id),!section&&group(g).some(visible));
 el('count').textContent=objs.length-hidden.size;
 el('selection').hidden=!current||!panel.hidden;
 if(current)el('selected').innerHTML='<small>'+titles[current.g]+'</small><b>'+current.label+'</b>';
 el('hint').hidden=!!current||!!scenes[cam.i].eye;
 el('restore').hidden=!hidden.size&&!historyStack.length&&!isolated;
 el('unhide').textContent=isolated?'Keluar isolasi':hidden.size?'Pulihkan ('+hidden.size+')':'';
 el('undo').hidden=!!isolated;
 el('solo').hidden=!!isolated;

 el('unhide').hidden=!hidden.size;
 el('back').disabled=el('undo').disabled=!historyStack.length;
 if(!panel.hidden)renderList();
 request();
}
function change(fn){
 exitIsolation();
 historyStack.push({hidden:new Set(hidden),section,i:cam.i});
 if(historyStack.length>32)historyStack.shift();
 fn();selected=0;refresh();
}
function undo(){
 if(isolated){exitIsolation();refresh();return}
 const state=historyStack.pop();if(!state)return;
 hidden=state.hidden;if(state.i===cam.i)section=state.section;
 selected=0;refresh();
}
function all(){change(()=>{hidden.clear();section=false})}
function toggle(items){
 change(()=>{
  const enable=!items.some(visible)||(section&&items[0].g>=15&&items[0].g<=16);
  if(enable&&[15,16].includes(items[0].g))section=false;
  for(const o of items)if(enable)hidden.delete(o.id);else hidden.add(o.id);
 });
}
click('cut',()=>change(()=>{section=!section}));
click('roof',()=>toggle(group(16)));click('ceiling',()=>toggle(group(15)));
click('undo',undo);click('back',undo);click('all',all);click('unhide',()=>{if(isolated){exitIsolation();refresh()}else all()});
click('clear',()=>{selected=0;refresh()});click('hide',()=>{if(selected){let id=selected;change(()=>hidden.add(id))}});
click('solo',()=>{
 if(!selected||isolated)return;
 const o=objs[selected-1];isolated={cam,section,hidden,pan};pan=false;
 animation=null;cam=preset(0);cam.yaw=.48;cam.pitch=.54;
 const bbox=[[Infinity,Infinity,Infinity],[-Infinity,-Infinity,-Infinity]];
 for(let j=o.first;j<o.first+o.nv;j++)for(let d=0;d<3;d++){
  const n=model.xyz[j*3+d];bbox[0][d]=Math.min(bbox[0][d],n);bbox[1][d]=Math.max(bbox[1][d],n);
 }
 cam.center=bbox[0].map((n,i)=>(n+bbox[1][i])/2);
 const diameter=Math.hypot(...bbox[0].map((n,i)=>n-bbox[1][i]));
 cam.zoom=clamp(8.2/diameter,.5,32);
 [...nav.children].forEach(b=>press(b,false));
 hidden=new Set(objs.filter(k=>k!==o).map(k=>k.id));section=false;selected=0;refresh();
});
function showPanel(open){if(open)exitIsolation();panel.hidden=!open;refresh()}
click('objects',()=>showPanel(panel.hidden));click('close',()=>showPanel(false));
function renderList(){
 let q=search.value.trim().toLowerCase(),scroll=list.scrollTop;
 list.innerHTML='';
 function row(label,items,sub,open,action){
  const n=items.filter(visible).length;
  const a=document.createElement('div');a.className='row '+(sub?'sub':'group');
  const b=document.createElement('button'),v=document.createElement('button');
  if(!n)b.className='muted';
  b.innerHTML=(sub?'':svg(open?'ChevronDown':'ChevronRight'))+label+(sub?'':' <small>'+items.length+'</small>');
  b.onclick=action;
  v.innerHTML=svg(!n?'EyeOff':n===items.length?'Eye':'MinusCircle');
  v.title=(n?'Sembunyikan ':'Tampilkan ')+label;v.setAttribute('aria-label',v.title);
  v.onclick=()=>toggle(items);
  a.append(b,v);list.append(a);
 }
 for(const g of [16,15,3,4,5,6,10,9,11,12,7,8,13,14,17,18,2,1]){
  const arr=group(g),matches=arr.filter(o=>(titles[g]+' '+o.label).toLowerCase().includes(q));
  if(!matches.length)continue;
  let expanded=openGroups.has(g)||!!q;
  row(titles[g],arr,false,expanded,()=>{if(q){search.value='';openGroups.add(g)}else if(expanded)openGroups.delete(g);else openGroups.add(g);renderList()});
  if(expanded)for(const o of matches)row(o.label,[o],true,false,()=>{
   if(!visible(o))toggle([o]);
   if(!slice.spans[o.id-1].length)section=false;
   selected=o.id;showPanel(false);
  });
 }
 if(!list.children.length)list.textContent='Objek tidak ditemukan.';
 list.scrollTop=scroll;
}
search.oninput=renderList;
function zoom(factor){animation=null;cam.zoom=clamp(cam.zoom*factor,scenes[cam.i].eye ? .62 : .3,scenes[cam.i].eye?5:45);request()}
function shift(dx,dy){
 const {right,up,span}=matrix(cam,canvas.clientWidth/canvas.clientHeight);
 const delta=right.multiplyScalar(-dx).add(up.multiplyScalar(dy)).multiplyScalar(span/canvas.clientHeight).toArray();
 cam.center=cam.center.map((c,i)=>c+delta[i]);
}
click('plus',()=>zoom(1.25));click('minus',()=>zoom(.8));click('reset',reset);
click('pan',()=>{pan=!pan;refresh()});
let origin,moved,moveMode;
canvas.oncontextmenu=e=>e.preventDefault();
canvas.onwheel=e=>{e.preventDefault();zoom(Math.exp(-clamp(e.deltaY*(e.deltaMode?16:1),-170,170)*.0019))};
canvas.onpointerdown=e=>{
 if(!panel.hidden){showPanel(false);return}
 canvas.setPointerCapture(e.pointerId);animation=null;canvas.classList.add('drag');
 fingers.set(e.pointerId,[e.clientX,e.clientY]);moved=fingers.size>1;origin=[e.clientX,e.clientY];moveMode=pan||e.button!==0||e.shiftKey;
};
canvas.onpointermove=e=>{
 const prev=fingers.get(e.pointerId);if(!prev)return;
 const x=e.clientX,y=e.clientY;
 if(!moved&&Math.hypot(x-origin[0],y-origin[1])<4)return;
 moved=true;
 const dx=x-prev[0],dy=y-prev[1];
 fingers.set(e.pointerId,[x,y]);
 if(fingers.size>1){
  const [ax,ay]=[...fingers.entries()].find(([id])=>id!==e.pointerId)[1];
  const d=Math.hypot(prev[0]-ax,prev[1]-ay);
  if(d>6)zoom(Math.hypot(x-ax,y-ay)/d);shift(dx/2,dy/2);
 }else if(moveMode)shift(dx,dy);
 else{
  const eye=scenes[cam.i].eye,f=(eye?1:-1)*3.1/Math.max(320,Math.min(canvas.clientWidth,canvas.clientHeight))/(eye?cam.zoom:1);
  cam.yaw+=dx*f;cam.pitch=clamp(cam.pitch-dy*f,eye?-1.53:-.87,eye?1.53:Math.PI/2);
 }
 request();
};
canvas.onpointerup=canvas.onpointercancel=canvas.onlostpointercapture=e=>{
 if(!fingers.delete(e.pointerId))return;
 if(!fingers.size){
  canvas.classList.remove('drag');
  if(!moved&&e.type==='pointerup'&&e.button===0){
   const rect=canvas.getBoundingClientRect(),id=paint([e.clientX-rect.left,e.clientY-rect.top]);
   selected=id!==selected&&objs[id-1]&&visible(objs[id-1])?id:0;
  }
  refresh();
 }
};
click('help',()=>{if(help.showModal)help.showModal();else help.open=true});click('dismiss',()=>{if(help.close)help.close();else help.open=false});
if(!document.fullscreenEnabled)el('fs').hidden=true;
click('fs',async()=>{try{if(document.fullscreenElement)await document.exitFullscreen();else await document.documentElement.requestFullscreen()}catch{el('fs').hidden=true}});
document.onfullscreenchange=()=>{el('fs').innerHTML=svg(document.fullscreenElement?'Minimize':'Maximize');request()};
document.addEventListener('keydown',e=>{
 if(help.open||e.ctrlKey||e.metaKey||e.altKey)return;
 if(e.key==='Escape'){exitIsolation();selected=0;showPanel(false);return}
 if(e.target===search)return;
 const fn={ArrowLeft:()=>step(-1),ArrowRight:()=>step(1),r:reset,'+':()=>zoom(1.25),'-':()=>zoom(.8),h:()=>el('hide').click()}[e.key];
 if(typeof fn==='function'){e.preventDefault();fn()}
});
activate(0,false);
