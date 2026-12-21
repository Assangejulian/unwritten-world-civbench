// Fixed-camera inspection, isolated browser session and a read-only map renderer.
import {spawn} from 'node:child_process';
import {once} from 'node:events';
import fs from 'node:fs/promises';
import path from 'node:path';
import runtime from '../../scripts/browser-runtime.cjs';
import {mountPilot} from '../../scripts/figure-pilot-check.mjs';
import {field} from '../../scripts/imperial-fixture.mjs';
import {addUnit,refreshVisibility,snapshot} from '../../src/engine.mjs';
const root=path.resolve(import.meta.dirname,'../..');
const folder=path.resolve(root,'output/figures-r5'), dir=folder+'/review';
const ids=['infantry','hatamoto_samurai','roman_legion'];
const quick=process.argv.includes('--studio');
await fs.mkdir(dir,{recursive:true});
const server=spawn(process.execPath,[path.join(root,'art-source/map-3d/preview.mjs'),'0'],{stdio:['ignore','pipe','inherit']});
const origin=String((await once(server.stdout,'data'))[0]).trim();
const browser=await runtime.load('playwright').chromium.launch({headless:true,executablePath:runtime.chromiumExecutable(),args:['--use-angle=d3d11','--enable-gpu','--ignore-gpu-blocklist']});
const save=async(name,encoded)=>fs.writeFile(dir+'/'+name+'.jpg',Buffer.from(encoded.split(',')[1],'base64'));
let errors=[],batches={};
try{
 for(const tier of ['r4','r50','r5']){
  const pilot=tier!=='r4';
  const page=await browser.newPage({viewport:{width:376,height:490},deviceScaleFactor:2,reducedMotion:'reduce'});
  const url=origin+(pilot?'?figures=r5-pilot':'');
  page.on('pageerror',e=>errors.push(e.message));
  page.on('console',m=>{if(m.type()==='error')errors.push(m.text().slice(0,150));});
  await page.route(url,route=>route.fulfill({contentType:'text/html',body:'<!doctype html><meta charset="utf-8"><style>body{margin:0;background:#202f2c}#map{width:100%;height:100%;position:absolute}#mini{display:none}</style><canvas id="map"></canvas><canvas id="mini"></canvas>'}));
  if(tier==='r5')await mountPilot(page,ids);
  if(tier==='r50'){
   for(const id of ids)for(const lod of ['gallery','field']){
    const file=path.join(root,'output/figures-r5-pilot',lod,id+'.glb');
    await page.route('**/__figures-r5/'+lod+'/'+id+'.glb',route=>route.fulfill({contentType:'model/gltf-binary',path:file}));
   }
  }
  await page.goto(url);
  await page.evaluate(async({pilot,quick,tier})=>{
   const T=await import('/vendor/three/three.module.js'),M=await import('/company-models.js');
   const gl=new T.WebGLRenderer({antialias:true,alpha:true,preserveDrawingBuffer:true});
   const scene=new T.Scene(),camera=new T.OrthographicCamera(-1,1,1,-1,.1,200);
   const key=new T.DirectionalLight(0xffebd4,2.41),rim=new T.DirectionalLight(0xc2dbff,2.21);
   key.position.set(-10,14,14);rim.position.set(8,10,-9);
   scene.add(new T.HemisphereLight(0xe7edf4,0xf4d4b5,1.65),key,rim);
   const flat=document.createElement('canvas'),c=flat.getContext('2d');
   window.studio=async(id,low=false)=>{
    const actor=M.castCompany(id,await M.loadCompany(id,low,{pilot}));
    if(pilot!==(actor.schemaVersion>=5))throw Error('Stage mismatch '+id);
    M.poseCompany(actor,'idle',0);scene.add(actor);scene.updateMatrixWorld(true);
    const views={};
    const outfit={front:0,side:Math.PI*.5,back:Math.PI,three:.65,face:.16,
      chest:.20,reverse:Math.PI-.34,grip:.53,legs:.32,heels:Math.PI-.22,ankle:Math.PI*.5};
    const reduced={field:.57,lowrear:Math.PI-.22};
    const turning=tier==='r5'?Object.fromEntries(Array.from({length:8},(_,i)=>['check'+i,i*Math.PI/4])):{};
    for(const [label,angle] of Object.entries(low?reduced:{...outfit,...turning})){
     const face=label==='face',banner=id==='hatamoto_samurai';
     const torso=label==='chest'||label==='reverse',hand=label==='grip';
     const legs=['legs','heels','ankle','lowrear'].includes(label)||label.startsWith('check');
     const detail=torso||hand||legs||face;
     const w=detail?658:752,h=detail?702:980;
     const height=face?2.62:torso?5.04:hand?5.65:legs?4.04:banner?13.36:11.85;
     const y=face?9.21:torso?7.04:hand?5.71:legs?1.86:banner?6.1:5.32;
     gl.setSize(w,h);flat.width=w;flat.height=h;
     const gradient=c.createRadialGradient(w*.47,h*.33,0,w*.5,h*.42,h*.73);
     gradient.addColorStop(0,'#63716b');gradient.addColorStop(1,'#273b3b');
     c.fillStyle=gradient;c.fillRect(0,0,w,h);
     c.save();c.translate(w/2,h*(.5+y/height));c.scale(1,.14);
     const ground=c.createRadialGradient(0,0,2,0,0,w*.38);
     ground.addColorStop(0,'rgba(10,16,15,.56)');ground.addColorStop(1,'rgba(10,16,15,0)');
     c.fillStyle=ground;c.fillRect(-w*.4,-w*.4,w*.8,w*.8);c.restore();
     camera.top=height/2;camera.bottom=-height/2;camera.right=height*w/h/2;camera.left=-camera.right;
     camera.position.set(Math.sin(angle)*65,y+(face?0:legs?3.35:2.75),Math.cos(angle)*65);
     camera.lookAt(0,y,0);camera.updateProjectionMatrix();
     gl.render(scene,camera);c.drawImage(gl.domElement,0,0);
     views[label]=flat.toDataURL('image/jpeg',.968);
    }
    scene.remove(actor);actor.releaseRig?.();return views;
   };
   if(quick)return;
   const {MapRenderer}=await import('/map3d.js');
   const r=window.r=new MapRenderer(document.querySelector('#map'),document.querySelector('#mini'),()=>{},()=>{});
   r.menuOpen=true;r.mapFx.weather=0;r.mapFx.daylight=0;
   window.draw=(detail)=>{
    r.setMapFx('detail',detail,false);r.zoom=5.2;r.time=.9;r.targetCam=null;
    r.menuOpen=false;r.dirty=true;r.unitFrame=true;
    try{r.render();}finally{r.menuOpen=true;}
   };
  },{pilot,quick,tier});

  batches[tier]={};
  for(const id of ids){
   for(const low of [false,true]){
    const images=await page.evaluate(async([id,low])=>studio(id,low),[id,low]);
    for(const [view,jpg] of Object.entries(images))await save([id,tier,view].join('-'),jpg);
   }
   if(quick)continue;
   const {g,p,tile}=field(),cell=tile(14,10).id;
   addUnit(g,p.id,id,cell);refreshVisibility(g);
   await page.evaluate(({world,cell})=>{
     r.clearMovementPresentation();r.setState(world);r.cam=r.position(world.map.tiles[cell]);r.cam.x+=17;r.cam.y+=21;
   },{world:snapshot(g,p.id),cell});
   for(const detail of [0,2]){
    await page.evaluate(d=>draw(d),detail);
    await page.waitForFunction(()=>!r.civilians.companies.pending.size&&r.textureReady&&r.biomeReady&&r.modelsReady);
    const proof=await page.evaluate(({detail,id,pilot})=>{
     draw(detail);
     const m=r.unitHits.find(h=>h.model?.name===id)?.model;
     if(!m||m.field!==(detail===0)||pilot!==(m.schemaVersion>=5))throw Error('Map asset mismatch '+id);
     return {role:m.name,field:m.field,schema:m.schemaVersion||4,view:r.camera.matrixWorld.toArray(),projection:r.camera.projectionMatrix.toArray(),zoom:r.zoom,time:r.time,weather:r.mapFx.weather,daylight:r.mapFx.daylight};
    },{detail,id,pilot});
    const name=detail===2?'map':'mapfield';
    batches[tier][id+'-'+name]=proof;
    await page.screenshot({type:'jpeg',quality:95,path:dir+'/'+id+'-'+tier+'-'+name+'.jpg'});
   }
  }
  await page.close();
 }
 if(!quick){
  for(const k of Object.keys(batches.r5))for(const key of ['zoom','view','projection','time','weather','daylight'])
   for(const other of ['r4','r50'])if(JSON.stringify(batches.r5[k][key])!==JSON.stringify(batches[other][k][key]))throw Error('View changed '+k+' '+key);
  await fs.writeFile(folder+'/camera.json',JSON.stringify(batches,null,2));
 }
 if(errors.length)throw Error(errors.join('\n'));
 console.log('PASS studio + '+(quick?'quick inspection':'MapRenderer camera lock')+' for '+ids.join(', '));
}finally{await browser.close();server.kill();}
