// Reproducible local WebGL benchmark. No live server, writes to saves or bot calls.
import fs from 'node:fs';
import path from 'node:path';
import {createServer} from 'node:http';
import {restore,snapshot} from '../src/engine.mjs';
import runtime from './browser-runtime.cjs';
const root=path.resolve(import.meta.dirname,'..');
const [save,label='trial',device='default']=process.argv.slice(2);
if(!save||!/^[a-z0-9_-]+$/i.test(label)||!['default','high'].includes(device))throw Error('Usage: node scripts/late-map-benchmark.mjs SAVE [label] [default|high]');
const directory=path.join(root,'output/playwright/late-map');
fs.mkdirSync(directory,{recursive:true});
const game=snapshot(restore(fs.readFileSync(save,'utf8')),-1,{manualOptionsOnly:true});
// Suppress the endgame dialog on the in-memory fixture only.
game.winner=null;
const session={mode:'realtime',rate:1,running:false,revision:1,time:game.realtime?.time||0,players:[],busy:false,world:1};
const payload=JSON.stringify({game,session});
const types={'.js':'text/javascript','.mjs':'text/javascript','.html':'text/html','.json':'application/json','.css':'text/css','.webp':'image/webp','.png':'image/png','.svg':'image/svg+xml','.glb':'model/gltf-binary','.woff2':'font/woff2'};
const server=createServer((req,res)=>{
  const url=new URL(req.url,'http://localhost'),name=url.pathname;
  if(name.startsWith('/api/')){
    res.setHeader('Content-Type','application/json');
    if(name==='/api/state')return res.end(url.searchParams.get('since')==='1'?JSON.stringify({session,unchanged:true}):payload);
    return res.end('{"ok":true,"drivers":[],"files":[],"entries":[]}');
  }
  if(name==='/health')return res.end('{"app":"hex-civilizations","features":{}}');
  const rel=decodeURIComponent(name==='/'?'/index.html':name);
  const dir=path.join(root,path.extname(rel)==='.mjs'?'src':'web'),file=path.resolve(dir,'.'+rel);
  if(!file.startsWith(dir+path.sep)||!fs.statSync(file,{throwIfNoEntry:false})?.isFile()){res.writeHead(404);res.end();return;}
  res.setHeader('Content-Type',types[path.extname(file)]||'application/octet-stream');
  const original=process.env.CIV_BASE_JS&&path.basename(file)===rel.slice(1)&&file.endsWith('.js')?path.join(path.resolve(process.env.CIV_BASE_JS),path.basename(file)):null;
  fs.createReadStream(original&&fs.existsSync(original)?original:file).on('error',()=>res.destroy()).pipe(res);
});
await new Promise(r=>server.listen(0,'127.0.0.1',r));
let browser;
try{
  const flags=['--mute-audio','--disable-background-networking','--enable-gpu'];
  if(device==='high')flags.push('--use-angle=d3d11','--force-high-performance-gpu');
  browser=await runtime.load('playwright').chromium.launch({headless:true,executablePath:runtime.chromiumExecutable(),args:flags});
  const page=await browser.newPage({viewport:{width:1600,height:900},reducedMotion:'no-preference'});
  const errors=[];
  page.on('console',m=>{if(m.type()==='error'&&/WebGL|shader/i.test(m.text()))errors.push(m.text().slice(0,400));});
  page.on('pageerror',e=>{errors.push(e.message);console.log(e.message.slice(0,180));});
  await page.addInitScript(()=>{localStorage.setItem('hex.uiStyle','B');localStorage.setItem('hex-civilizations-renderer','3d');localStorage.setItem('hex.audio.music','0');});
  await page.goto('http://127.0.0.1:'+server.address().port,{waitUntil:'domcontentloaded'});
  await page.locator('#menu-continue').click({timeout:45000});
  await page.waitForFunction(()=>window.__civ?.renderer?.gpu&&!__civ.menuShown&&__civ.renderer.renderedFrames>1,null,{timeout:65000});
  const meta=await page.evaluate(()=>{
    const r=__civ.renderer,g=r.game,gl=r.gpu.getContext();
    const debug=gl.getExtension('WEBGL_debug_renderer_info');
    const ps=g.units.map(u=>r.position(g.map.tiles[u.tile]));
    const score=p=>ps.filter(q=>Math.abs(p.x-q.x)<440&&Math.abs(p.y-q.y)<300).length;
    const center=ps.map(p=>({...p,count:score(p)})).sort((a,b)=>b.count-a.count)[0];
    window.base={x:center.x,y:center.y};
    r.targetCam=null;r.cam={...base};r.zoom=r.targetZoom=1.6;r.markCameraDirty();
    return {gpu:gl.getParameter(debug?.UNMASKED_RENDERER_WEBGL??gl.RENDERER),turn:g.turn,units:g.units.length,cities:g.cities.length,center,fx:r.mapFx};
  });
  console.log(meta.gpu,meta.turn,meta.units,meta.cities,meta.center);
  await page.waitForTimeout(4500);
  await page.evaluate(()=>{
    const r=__civ.renderer;
    window.probe={};
    const wrap=(obj,key,label=key)=>{
      const orig=obj?.[key];if(typeof orig!=='function')return;
      obj[key]=function(...args){
        if(!probe.record)return orig.apply(this,args);
        const t=performance.now();try{return orig.apply(this,args);}finally{
          const ms=performance.now()-t;probe.total[label]=(probe.total[label]||0)+ms;
          if(key==='render'&&obj===r){probe.times.push(ms);probe.stamps.push(t);}
        }
      };
    };
    for(const key of ['render','cullScenery','updateLightingBake','updateCamera','syncWorldCopies','viewportTiles','drawStaticOverlay','drawLensOverlay','drawUnitBadges','drawUnitLabels','drawMinimap','drawUnits','drawTraders','drawRouteDots','setState','buildStructures','refreshBorders'])wrap(r,key);
    for(const [obj,key,n] of [[r.contactPass,'captureGround','depth'],[r.contactPass,'render','world'],[r.civilians,'place','place'],[r.civilians.companies,'place','company'],[r.riverlands,'finish','lots'],[r.streetClearance,'end','trees']])wrap(obj,key,n);
  });
  const cdp=process.env.CIV_PROFILE?await page.context().newCDPSession(page):null;
  if(cdp){await cdp.send('Profiler.enable');await cdp.send('Profiler.start');}
  if(process.env.CIV_PROFILE)await page.evaluate(()=>window.breakdown=true);
  const results=[];
  // CIV_WHEEL=1 replays a fixed gesture over the busiest part of the map.
  // Include the release interval: deferring a long frame is not a speedup.
  if(process.env.CIV_WHEEL){
    const passes=[['out',1.6,.22,25],['in',.22,4.6,48],['near',4.6,.64,44],
      ['fine',.64,1.93,56],['far',1.93,.22,30],['back',.22,3.1,33]];
    for(const pass of passes){
      const result=await page.evaluate(async([name,from,to,n])=>{
        const r=__civ.renderer,frames=[],idle=[];
        const next=()=>new Promise(resolve=>requestAnimationFrame(()=>resolve(performance.now())));
        for(let i=0;i<2;i++){r.markCameraDirty();await next();}
        const start=r.zoom,draws=r.staticFrames,deltaY=-Math.log(to/from)/.0012/n;
        let last=performance.now();
        for(let i=0;i<n;i++){
          r.canvas.dispatchEvent(new WheelEvent('wheel',{cancelable:true,bubbles:true,clientX:850,clientY:420,deltaY}));
          const now=await next();frames.push(now-last);last=now;
        }
        const end=last;
        while(last-end<940||r.zoomLightingPending||r.wheelZooming){
          const now=await next();idle.push(now-last);last=now;
          if(last-end>15000)throw Error('Zoom failed to settle: '+name);
        }
        if(r.groundMarksOrigin.zoom!==r.zoom||r.terrainScale!==1||r.zoom===start)
          throw Error('Wheel gesture failed to update or restore full quality: '+name);
        const sorted=frames.slice().sort((a,b)=>a-b);
        const pct=p=>+sorted[Math.ceil(p*n)-1].toFixed(1);
        return {name,n,start,zoom:r.zoom,median:pct(.5),p95:pct(.95),max:pct(1),
          releaseMax:+Math.max(...idle).toFixed(1),paints:r.staticFrames-draws,frames};
      },pass);
      results.push(result);
      console.log(JSON.stringify({...result,frames:undefined}));
    }
  }
  const scenarios=process.env.CIV_WHEEL?[]:process.env.CIV_DRAG?
    [['pan',1.18,true],['sweep',1.18,true],['reverse',.82,true],['release',1.18,true]]:
    [['wide',.72,false],['pan',1.18,true],['close',2.15,false],['crowd',1.18,false],['march',1.18,false]];
  for(const [name,zoom,pan] of scenarios){
    await page.evaluate(({zoom,pan,name})=>{
      const r=__civ.renderer;r.targetCam=null;r.cam={...base};r.zoom=r.targetZoom=zoom;r.markCameraDirty();Object.defineProperty(r,'isDragging',{configurable:true,value:pan});
      if(name==='march'){
        // A deterministic one-tile march by 24 of the nearest land units.
        let moving=0;
        const units=r.game.units.map(u=>{
          const t=r.game.map.tiles[u.tile],pos=r.position(t);
          if(moving>=24||Math.abs(pos.x-base.x)>480||Math.abs(pos.y-base.y)>300||u.carrierId!=null)return u;
          const next=r.index.get((t.q+1)+','+t.r);
          if(!next||next.hidden||next.terrain!==t.terrain)return u;
          moving++;
          return {...u,activity:{action:{type:'move'},from:t.id,to:next.id,started:10,ends:12}};
        });
        r.setState({...r.game,settings:{...r.game.settings,playMode:'realtime'},units,realtime:{...r.game.realtime,time:10}});
        window.marching=moving;
      }
    },{zoom,pan,name});
    await page.waitForTimeout(1650);
    const result=await page.evaluate(async({name,pan})=>{
      const r=__civ.renderer;
      const frame=()=>new Promise(resolve=>requestAnimationFrame(resolve));
      for(let i=0;i<14;i++){r.unitFrame=true;await frame();}
      Object.assign(probe,{record:true,times:[],stamps:[],total:{}});
      const groups={},original=r.gpu.renderBufferDirect;
      const stalls=[];
      if(pan&&!window.breakdown)r.gpu.renderBufferDirect=function(camera,scene,geometry,material,obj,group){
        const t=performance.now();
        const result=original.apply(this,arguments),cost=performance.now()-t;
        if(cost>24)stalls.push([Math.round(cost),obj?.name,obj?.parent?.name,material.type,material===r.groundMaterial?'terrain':material.name,material.customProgramCacheKey().slice(0,50),obj?.isSkinnedMesh]);
        return result;
      };
      if(window.breakdown)r.gpu.renderBufferDirect=function(camera,scene,geometry,material,obj,group){
        if(scene===r.scene&&!scene.overrideMaterial){
          let parent=obj;
          while(parent.parent&&parent.parent!==scene)parent=parent.parent;
          const type=obj.isSkinnedMesh?'rig':parent===r.terrainGroup?'terrain':parent===r.structureGroup?'building':parent===r.resourceGroup?'resource':parent===r.worldSprites.group?'paint':parent.name;
          const key=type+':'+(obj.name||obj.parent?.name||material.name||material.type).split(/[:0-9]/)[0].slice(0,32);
          groups[key]=(groups[key]||0)+Math.round((obj.isInstancedMesh?obj.count:1)*Math.min(geometry.drawRange.count,geometry.index?.count||geometry.attributes.position?.count||0)/3);
        }
        return original.apply(this,arguments);
      };
      const staticStart=r.staticFrames,steps=[];
      const start=r.renderedFrames,t0=performance.now(),sum={calls:0,triangles:0,count:0,candidates:0};
      // Force redraws with the same view path, independently of idle pacing.
      for(let i=0;i<100;i++){
        if(pan){
          const offset=name==='pan'?i*2.5:name==='sweep'?i*13:
            name==='reverse'?Math.min(i%50,50-i%50)*19:Math.min(i,55)*10;
          if(name==='release'&&i===55)delete r.isDragging;
          r.cam.x=base.x+offset;r.cam.y=base.y+offset*.28;r.markCameraDirty();
        }
        if(name==='march'){
          r.setSimulationState({mode:'realtime',time:10+i/50,running:false,rate:1,world:1});
          if(i%10===0)r.setState({...r.game,units:r.game.units.map(u=>({...u}))});
        }
        r.markCameraDirty();await frame();
        if(pan)steps.push([+(performance.now()-t0).toFixed(2),r.staticFrames-staticStart,r.terrainScale,probe.times.at(-1)]);
        sum.calls+=r.worldRenderStats?.calls||0;sum.triangles+=r.worldRenderStats?.triangles||0;
        sum.candidates+=r.unitCullingStats?.candidates||0;sum.count++;
        if(performance.now()-t0>8500&&i>=28)break;
      }
      probe.record=false;
      const dt=performance.now()-t0,n=r.renderedFrames-start;
      r.gpu.renderBufferDirect=original;
      for(const k in groups)groups[k]=Math.round(groups[k]/n);
      const pct=(v,p)=>+v.sort((a,b)=>a-b)[Math.min(v.length-1,Math.floor(v.length*p))]?.toFixed(2);
      const intervals=probe.stamps.slice(1).map((v,i)=>v-probe.stamps[i]);
      const methods=Object.fromEntries(Object.entries(probe.total).map(([k,v])=>[k,+(v/n).toFixed(2)]));
      return {name,steps,stalls,zoom:r.zoom,reused:r.contactPass.groundReuses,paints:r.contactPass.groundPaints,terrainScale:r.terrainScale,scenePixels:r.contactPass.target.width,marching:window.marching,n,hz:+(1000*n/dt).toFixed(1),median:pct(intervals,.5),p95:pct(intervals,.95),max:pct(intervals,1),cpu95:pct(probe.times,.95),calls:Math.round(sum.calls/sum.count),tris:Math.round(sum.triangles/sum.count),units:Math.round(sum.candidates/sum.count),groups,methods};
    },{name,pan});
    if(!result.n)throw Error('No map frames rendered: '+await page.locator('dialog[open]').count()+' dialogs');
    console.log(JSON.stringify({...result,steps:undefined}));results.push(result);
    await page.evaluate(()=>{delete __civ.renderer.isDragging;__civ.renderer.markCameraDirty();});
    await page.waitForTimeout(240);
    await page.screenshot({path:path.join(directory,label+'-'+name+'.png')});
  }
  if(cdp){const {profile}=await cdp.send('Profiler.stop');fs.writeFileSync(path.join(directory,label+'.cpuprofile'),JSON.stringify(profile));}
  fs.writeFileSync(path.join(directory,label+'.json'),JSON.stringify({meta,results,errors},null,2));
  if(errors.length)throw Error('Page errors: '+errors.length);
}finally{await browser?.close();server.close();server.closeAllConnections();}
