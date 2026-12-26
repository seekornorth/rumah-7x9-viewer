import fs from 'node:fs';
import {build} from 'esbuild';
import jpeg from 'jpeg-js';
import assert from 'node:assert/strict';
import {decode,geometry,matrix,preset,raster,scenes} from './src/scene.js';
const bytes=fs.readFileSync('src/mesh.bin'),model=decode(bytes),full=geometry(model),cut=geometry(model,1.21);
assert.deepEqual([model.objects.length,model.xyz.length/3,model.fn,full.data.length/21],[93,48234,81564,81564]);
assert(model.ix.every(n=>n<48234));
const thumbnails=scenes.map(({name,cut:section},i)=>{
 const geo=section?cut:full,width=150,height=90;
 const {rgba,ids}=raster(geo,matrix(preset(i),width/height).m,()=>true,0,width,height);
 const n=new Set(ids).size;
 assert(n>=2&&ids.some(Boolean),name);
 console.log(name,n,'IDs');
 for(let p=0;p<rgba.length;p+=4)if(!rgba[p+3])rgba.set([239,243,243,255],p);
 return jpeg.encode({width,height,data:rgba},83).data.toString('base64');
});
const js=(await build({entryPoints:['src/app.js'],minify:true,write:false,bundle:true,target:'es2020',legalComments:'none',define:{
 __MESH__:JSON.stringify(bytes.toString('base64')),__IMAGES__:JSON.stringify(thumbnails)}})).outputFiles[0].text;
const credits=['fflate','lucide','three'].map(n=>n+'\n'+fs.readFileSync('node_modules/'+n+'/LICENSE','utf8')).join('\n');
const html=fs.readFileSync('src/page.html','utf8').replace('/*JS*/',()=>js)+'\n<!--\n'+credits.replace(/--/g,'- -')+'\n-->';
fs.mkdirSync('dist',{recursive:true});
for(const name of ['index.html','dist/index.html'])fs.writeFileSync(name,html);
console.log(Buffer.byteLength(html),'bytes');
