// Build the projected sprite strips directly from the installed models and damage meshes.
import assert from 'node:assert/strict';
import {mkdir,writeFile} from 'node:fs/promises';
import path from 'node:path';
import {INVENTORY} from '../web/riverlands-catalog.js';
import runtime from './browser-runtime.cjs';

const root=path.resolve(import.meta.dirname,'..');
const output=path.resolve(root,process.env.HCX_CHECK_OUTPUT||'output/playwright/precincts');
const models=INVENTORY.filter(row=>row.group==='特色区域'||row.group==='城邦改良');
const art=path.resolve(root,'web/assets/precincts');
const write=process.argv.includes('--bake');
await mkdir(output,{recursive:true});
if(write)await mkdir(art,{recursive:true});
const browser=await runtime.load('playwright').chromium.launch({executablePath:runtime.chromiumExecutable(),
  args:['--use-angle=swiftshader','--enable-unsafe-swiftshader']});
try{
  const page=await browser.newPage(),errors=[];
  page.on('pageerror',error=>errors.push(error.message));
  page.on('console',event=>{if(event.type()==='error')errors.push(event.text().slice(0,260));});
  await page.route('**/*',route=>{
    const url=new URL(route.request().url());
    if(url.origin!=='http://atelier.test')return route.abort();
    if(url.pathname==='/')return route.fulfill({contentType:'text/html',body:'<!doctype html><body></body>'});
    const base=path.join(root,url.pathname.endsWith('.mjs')?'src':'web'),file=path.resolve(base,'.'+url.pathname);
    if(!file.startsWith(base+path.sep))return route.abort();
    return route.fulfill({path:file});
  });
  await page.goto('http://atelier.test/');
  const {strips,sheet,stages,details}=await page.evaluate(async rows=>{
    const T=await import('/vendor/three/three.module.js');
    const {loadRiverland}=await import('/riverlands.js');
    const {buildStage}=await import('/building-stages.js');
    const gpu=new T.WebGLRenderer({alpha:true,antialias:true,preserveDrawingBuffer:true});
    const cell=448;
    gpu.setSize(cell,cell);
    gpu.toneMapping=T.ACESFilmicToneMapping;
    gpu.localClippingEnabled=true;
    const sky={value:new T.Vector4()},clock={value:0},strips={},details=[];
    const scene=new T.Scene(),camera=new T.OrthographicCamera(-26,26,26,-26,.1,210);
    for(const [x,y,z,tint,intensity] of [[-37,51,26,0xffe6b6,3.1],[22,29,-37,0xffe6ae,2.3]]){
      const light=new T.DirectionalLight(tint,intensity);
      light.position.set(x,y,z);scene.add(light);
    }
    scene.add(new T.HemisphereLight(0xedf4ff,0x95816d,1.58));
    const canvas=(w,h)=>{
      const el=document.createElement('canvas');
      el.width=w;el.height=h;
      return el.getContext('2d');
    };
    const paper=canvas(4*342,3*302),stages=canvas(3*290,6*226);
    const bg=paper.createLinearGradient(0,0,0,paper.canvas.height);
    bg.addColorStop(0,'#20313b');bg.addColorStop(1,'#101b22');
    paper.fillStyle=bg;paper.fillRect(0,0,paper.canvas.width,paper.canvas.height);
    stages.fillStyle='#1c2a35';stages.fillRect(0,0,stages.canvas.width,stages.canvas.height);
    for(const [i,{key,name,group}] of rows.entries()){
      const mesh=await loadRiverland(key,clock,true,sky);
      const b=mesh.geometry.boundingBox,sz=b.getSize(new T.Vector3());
      if(sz.x>54||sz.z>54||b.max.y>36||b.min.y>1||!Number.isFinite(sz.length()))throw Error('Invalid bounds '+key);
      const h=.38*b.max.y,span=Math.max(sz.x,sz.z*.62+b.max.y*.81)*1.13;
      camera.position.set(0,h+60,80);camera.lookAt(0,h,0);
      camera.zoom=52/span;camera.updateProjectionMatrix();
      const strip=canvas(cell*3,cell);
      const labels=group==='特色区域'?['intact','damaged','ruin']:['intact'];
      for(const [n,stage] of labels.entries()){
        const source=n?buildStage(mesh,key,stage,sky):mesh;
        const model=n?new T.Mesh(source.geometry,source.material):mesh;
        model.material.clippingPlanes=[new T.Plane(new T.Vector3(0,1,0),1)];
        scene.add(model);gpu.render(scene,camera);scene.remove(model);
        strip.drawImage(gpu.domElement,cell*n,0);
        if(labels.length>1)stages.drawImage(gpu.domElement,290*n+20,226*i-15,250,250);
        if(n){model.geometry.dispose();model.material.dispose();}
      }
      if(labels.length>1)strips[key]=strip.canvas.toDataURL('image/webp',.95).split(',')[1];
      const x=i%4*342,y=Math.floor(i/4)*302;
      paper.drawImage(strip.canvas,0,0,cell,cell,x+23,y-16,296,296);
      paper.textAlign='center';paper.font='bold 20px Microsoft YaHei, sans-serif';
      paper.fillStyle='#f3d9a8';paper.fillText(name,x+171,y+280);
      details.push({key,triangles:mesh.geometry.index.count/3,span:sz.toArray()});
      mesh.geometry.dispose();mesh.material.map.dispose();mesh.material.dispose();
    }
    gpu.dispose();
    const png=ctx=>ctx.canvas.toDataURL('image/png').split(',')[1];
    return {strips,sheet:png(paper),stages:png(stages),details};
  },models);
  assert.deepEqual(errors,[]);
  assert.equal(details.length,12);
  assert.equal(Object.keys(strips).length,6);
  for(const [key,img] of Object.entries(strips))if(write)await writeFile(path.join(art,key+'.webp'),Buffer.from(img,'base64'));
  // The canvas map uses the same projected identifiers and a three-cell
  // strip. Verify the installed files, not just the generated data URLs.
  await page.evaluate(async()=>{
    const {DISTRICT_VARIANTS,CITY_MAX_HP}=await import('/rules.mjs');
    const {drawUniqueDistrictStructure,drawWorldWonder,uniqueDistrictKey}=await import('/unique-structures.js');
    const {structureShadowCasterKind}=await import('/structure-shadow.js');
    const canvas=document.createElement('canvas');canvas.width=canvas.height=288;
    const ctx=canvas.getContext('2d',{willReadFrequently:true}),city={hp:CITY_MAX_HP,buildings:[]};
    const r={zoom:4,index:new Map(),game:{cities:[]},citiesById:new Map([[1,city]]),screen:()=>({x:144,y:204})};
    for(const [variant,v] of Object.entries(DISTRICT_VARIANTS)){
      const tile={id:1,q:0,r:0,terrain:'grass',visible:true,district:{city:1,kind:'district',item:v.base,variant}};
      const key=uniqueDistrictKey(tile,city);
      if(!key)throw Error('Missing sprite '+variant);
      const frames=new Set();
      for(let i=0;i<3;i++){
        ctx.clearRect(0,0,288,288);
        tile.pillaged=i===2;city.hp=i===1?1:CITY_MAX_HP;
        let loaded=false;
        for(let n=0;n<100&&!loaded;n++){
          loaded=drawUniqueDistrictStructure(r,ctx,tile);
          if(!loaded)await new Promise(resolve=>setTimeout(resolve,25));
        }
        if(!loaded||!ctx.getImageData(0,0,288,288).data.some((a,i)=>i%4===3&&a>0))throw Error('Empty sprite '+variant);
        frames.add(canvas.toDataURL());
      }
      if(frames.size!==3)throw Error('Indistinct states '+variant);
      if(key===variant&&structureShadowCasterKind(tile)!==variant)throw Error('Missing projected shadow '+variant);
      if(uniqueDistrictKey({...tile,hidden:true},city)||structureShadowCasterKind({...tile,visible:false}))throw Error('Fog leak '+variant);
      if(!drawWorldWonder(r,ctx,{...tile,district:null,construction:{...tile.district,stage:'building'}}))throw Error('Missing construction '+variant);
    }
  });
  await writeFile(path.join(output,'precincts.png'),Buffer.from(sheet,'base64'));
  await writeFile(path.join(output,'damage.png'),Buffer.from(stages,'base64'));
  await writeFile(path.join(output,'models.json'),JSON.stringify(details,null,2)+'\n');
  console.log('PASS',details.length,'models and',Object.keys(strips).length,'projected strips');
}finally{await browser.close();}
