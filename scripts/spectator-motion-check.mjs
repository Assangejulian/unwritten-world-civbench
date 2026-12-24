import assert from 'node:assert/strict';
import {createServer} from 'node:http';
import {readFile} from 'node:fs/promises';
import {extname,resolve,sep} from 'node:path';
import {addUnit,applyAction,reachable,serialize,snapshot} from '../src/engine.mjs';
import {dist} from '../src/rules.mjs';
import {GameSimulation} from '../src/turns.mjs';
import {StateTransport} from '../src/state-transport.mjs';
import {SpectatorMotion,SPECTATOR_MOTION_BUDGET,continuousPoints,pointAtStep,motionInViewport,movementRecord} from '../web/spectator-motion.js';
import {publicControllers} from '../src/environment/controllers.mjs';
import {challenges} from '../src/opponents.mjs';
import {field} from './imperial-fixture.mjs';
import browserRuntime from './browser-runtime.cjs';

const pass=(label,run)=>{run();console.log('PASS '+label);};
const width=28,height=18,at=(c,r)=>c+r*width,position=id=>({x:(id%width-Math.floor(Math.floor(id/width)/2)+Math.floor(id/width)/2)*61,y:Math.floor(id/width)*52.5});
const map={width,height,wrapX:false,tiles:Array.from({length:width*height},(_,id)=>({id,q:id%width-Math.floor(Math.floor(id/width)/2),r:Math.floor(id/width),visible:true}))};
const ctx=(opts={})=>{
  const getMap=opts.map??map,camera={...position(at(8,8)),width:980,height:720,zoom:1,period:getMap.wrapX?width*61:0,...opts.camera};
  return {point:position,period:camera.period,visible:points=>motionInViewport(points,camera),adjacent:(a,b)=>dist(a,b,getMap)===1,
    heading:()=>0,finish:()=>{},priority:()=>0,...opts};
};
const entity=(id,tile,owner=0)=>({id,tile,owner,type:'scout'});
const event=(id,u,path,linkedWith)=>({id,actor:u,kind:'move',from:path[0],path,linkedWith});
const state=(units,events,view=-1,m=map)=>({units,map:m,visuals:{view,events,sequence:events.at(-1)?.id??0,epoch:1}});
const byId=units=>new Map(units.map(u=>[u.id,u]));
const equal=(a,b,tol=1e-7)=>Math.abs(a.x-b.x)<tol&&Math.abs(a.y-b.y)<tol;
const segmentDistance=(p,a,b)=>{
  const dx=b.x-a.x,dy=b.y-a.y,t=Math.max(0,Math.min(1,((p.x-a.x)*dx+(p.y-a.y)*dy)/(dx*dx+dy*dy)));
  return Math.hypot(a.x+dx*t-p.x,a.y+dy*t-p.y);
};

pass('challenge portraits follow known native seats, including portrait zero',()=>{
  const players=challenges.map(({file},id)=>({id,driver:{file},met:[]}));
  players.push({id:8,driver:{file:'academy.cpp'}});
  assert.deepEqual(publicControllers({players},-1).map(c=>c.challenge?.portrait),[0,1,2,3,4,5,6,7,undefined]);
  players[4].driver=players[6].driver=players[7].driver={file:challenges[4].file};
  assert.deepEqual(publicControllers({players},-1).filter(c=>c.challenge?.portrait===4).map(c=>c.seat),[4,6,7]);
  players[1].controller={kind:'human'};
  players[2].controller={kind:'agent',displayName:'Observer'};
  players[0].met=[1,2,3];
  const projected=publicControllers({players},0);
  assert(!projected[1].challenge&&!projected[2].challenge);
  assert.equal(projected[3].challenge.author,challenges[3].author);
  assert.deepEqual(projected[4],{seat:4,known:false});
});

pass('slow playback respects the chosen rate and changing it preserves progress',()=>{
  const q=new SpectatorMotion(),a=at(7,8),b=at(8,8),u=entity(1,b),events=[event(1,u,[a,b])],options=ctx({rate:.25});
  q.sync(state([u],events),byId([entity(1,a)]),events,options);q.tick(0,options);
  for(let i=1;i<=60;i++)q.tick(i/60,options);
  assert(Math.abs(q.clock-.25)<1e-6);
  options.rate=.125;
  for(let i=61;i<=120;i++)q.tick(i/60,options);
  assert(Math.abs(q.clock-.375)<1e-6);
  assert.equal(q.size,1);
  options.rate=.05;
  for(let i=121;i<=180;i++)q.tick(i/60,options);
  assert(Math.abs(q.clock-.425)<1e-6);
  options.rate=1;
  for(let i=181;i<=240;i++)q.tick(i/60,options);
  assert.equal(q.size,0);
});

pass('recorded corner waypoints are followed; a 700 ms gap and explicit pause never advance a hidden frame',()=>{
  const q=new SpectatorMotion(),a=at(7,8),b=at(8,8),c=at(8,9),d=at(9,9),old=entity(1,a),next=entity(1,d),
    events=[event(1,entity(1,c),[a,b,c]),event(2,next,[c,d])],options=ctx();
  q.sync(state([next],events),byId([old]),events,options);
  assert.deepEqual(q.tracks.get(1).waiting[0].path,[a,b,c,d]);
  assert(equal(q.sample(1,position).position,position(a)));
  q.tick(0,options);
  const samples=[];
  for(let i=1;i<=22;i++){q.tick(i/60,options);samples.push(q.sample(1,position).position);}
  const p=samples.at(-1);
  q.tick(22/60+.7,options);assert(equal(q.sample(1,position).position,p));
  q.tick(22/60+.72,{...options,paused:true});assert(equal(q.sample(1,position).position,p));
  q.tick(22/60+.74,options);assert(equal(q.sample(1,position).position,p),'First frame after pause must not count any paused time');
  q.tick(22/60+.76,options);assert(!equal(q.sample(1,position).position,p));
  assert(samples.every(p=>[[a,b],[b,c],[c,d]].some(([a,b])=>segmentDistance(p,position(a),position(b))<1e-7)));
  assert.equal(next.tile,d,'Visual position must not write into the snapshot');
  for(let i=45;i<140;i++)q.tick(.4+i/60,options);
  assert.equal(q.size,0);
});

pass('edge-to-focus motion uses full poses; peripheral glides spend their short slot moving',()=>{
  function trace(legs,dt){
    const path=Array.from({length:legs+1},(_,i)=>at(5+i,8)),a=path[0],b=path.at(-1);
    const camera={...position(a),width:610,height:720,zoom:1};camera.x+=camera.width*.55;
    const options=ctx({camera,heading:()=>Math.PI,priority:(_id,p)=>Math.abs(p.x-camera.x)/(camera.width/2)});
    const q=new SpectatorMotion(),u=entity(1,b),e=event(1,u,path);
    q.sync(state([u],[e]),byId([entity(1,a)]),[e],options);q.tick(0,options);
    const {cheap,journey}=q.tracks.get(1).active;
    assert.deepEqual(journey.points,path.map(position));
    const steps=[];let x=position(a).x;
    for(let frame=1;frame<=60&&q.size;frame++){
      q.tick(frame*dt,options);
      const next=(q.sample(1,position)?.position??position(u.tile)).x;
      steps.push((next-x)/61);x=next;
    }
    assert.equal(q.size,0);assert.equal(x,position(b).x);assert(steps.every(v=>v>=0));
    return {cheap,slot:journey.duration,peak:Math.max(...steps),moving:steps.filter(v=>v>1e-4).length};
  }
  const crossing=trace(3,1/30),edge=trace(1,1/30);
  assert(!crossing.cheap&&crossing.peak<.25&&crossing.moving>=20);
  assert(edge.cheap&&edge.slot===.28&&edge.peak<.20&&edge.moving>=8);
  assert(trace(3,.05).peak<.35);assert(trace(1,.05).peak<.28);
  console.log(JSON.stringify({fixture:'edge-to-focus-30hz',crossing,edge}));
});

pass('a visible scout reaches its real destination under sustained 6 FPS, without capped frames storing debt',()=>{
  const q=new SpectatorMotion(),a=at(7,8),b=at(8,8),u=entity(1,b),e=event(1,u,[a,b]),options=ctx();
  q.sync(state([u],[e]),byId([entity(1,a)]),[e],options);
  const dx=position(b).x-position(a).x,positions=[];let frame=0,previous=0;
  for(;frame<=60&&q.size;frame++){
    q.tick(frame/6,options);
    assert(q.clock-previous<=.05000001,'Excess elapsed time must never be paid back');
    previous=q.clock;
    const pose=q.sample(1,position);
    positions.push(pose?.position??position(u.tile));
  }
  assert.equal(q.size,0);assert(frame/6<3.2);
  assert(positions.some(p=>p.x>position(a).x+dx*.2&&p.x<position(b).x-dx*.2));
  assert(positions.every((p,i)=>!i||p.x>=positions[i-1].x-1e-8));
  assert(equal(positions.at(-1),position(b)));
  console.log(JSON.stringify({fixture:'sustained-6fps',finishWallSeconds:(frame-1)/6,presentationClock:q.clock}));
});

pass('a single 700 ms stall stays still, repeated very long frames progress and frame-less pause carries no debt',()=>{
  const q=new SpectatorMotion(),a=at(7,8),b=at(8,8),u=entity(1,b),e=event(1,u,[a,b]),options=ctx();
  q.sync(state([u],[e]),byId([entity(1,a)]),[e],options);
  for(let i=0;i<=6;i++)q.tick(i/6,options);
  const p=q.sample(1,position).position,t=q.clock;
  q.tick(1.7,options);assert.equal(q.clock,t);assert(equal(q.sample(1,position).position,p));
  q.tick(1.7+1/6,options);assert(Math.abs(q.clock-t-.05)<1e-8);
  const resumePose=q.sample(1,position).position,pausedTime=q.clock;
  q.setPaused(true);q.setPaused(false);
  // Pause/unpause can happen between rendered frames, including sub-stall gaps.
  q.tick(2.07,options);assert.equal(q.clock,pausedTime);assert(equal(q.sample(1,position).position,resumePose));
  q.tick(2.72,options);assert.equal(q.clock,pausedTime);
  q.tick(3.37,options);assert(Math.abs(q.clock-pausedTime-.05)<1e-8);
  for(let i=1;i<=12&&q.size;i++)q.tick(3.37+.65*i,options);
  assert.equal(q.size,0,'Sustained crawl cannot become a permanent freeze');
});

pass('wrap uses the nearest physical copy and retires exactly at the canonical destination',()=>{
  const wrapped={...map,wrapX:true},from=at(width-1,8),to=at(0,8),q=new SpectatorMotion(),
    next=entity(3,to),e=event(8,next,[from,to]),options=ctx({map:wrapped,camera:{...position(from),width:420}});
  const points=continuousPoints(e.path,position,width*61);
  assert(Math.abs(points[0].x-points[1].x)<62);
  assert(equal(points.at(-1),position(to)));
  assert.equal(pointAtStep(points,.5).x,position(to).x-30.5);
  q.sync(state([next],[e],-1,wrapped),byId([entity(3,from)]),[e],options);
  assert.equal(q.size,1);q.tick(0,options);
  for(let i=1;i<25;i++)q.tick(i/60,options);
  const now=q.sample(3,position).position;assert(now.x>=points[0].x&&now.x<=points[1].x&&now.y===points[0].y);
});

pass('off-camera records stay in JSON; admission/exit/re-entry never start an automatic backlog',()=>{
  const q=new SpectatorMotion(),a=at(7,8),b=at(8,8),c=at(25,8),d=at(26,8),
    old=[entity(4,a),entity(5,c)],units=[entity(4,b),entity(5,d)],events=[event(10,units[0],[a,b]),event(11,units[1],[c,d])],
    g=state(units,events),local=ctx({camera:{...position(a),width:450}}),remote=ctx({camera:{...position(c),width:450}});
  q.sync(g,byId(old),events,local);assert.deepEqual([...q.ids()],[4]);q.tick(0,local);
  for(let i=1;i<=16;i++)q.tick(i/60,local);
  q.tick(17/60,remote);assert.equal(q.size,0);assert.equal(q.sample(5,position),null);
  q.sync(g,byId(units),[],remote);q.tick(18/60,local);
  assert.equal(q.size,0);assert.deepEqual(g.visuals.events.map(e=>e.path),[[a,b],[c,d]]);
});

pass('64 dense movements share the real pose budget; all complete and connected formation partners share timing',()=>{
  const q=new SpectatorMotion(),old=[],units=[],events=[];
  for(let i=0;i<64;i++){
    const a=at(5+i%8,4+Math.floor(i/8)),b=a+1;
    old.push(entity(i+1,a));units.push(entity(i+1,b));events.push(event(i+1,units.at(-1),[a,b],i===1?1:undefined));
  }
  let priorityCalls=0;
  const options=ctx({priority:id=>{priorityCalls++;return id<=2?-2:0;}});
  q.sync(state(units,events),byId(old),events,options);
  assert.equal(q.size,64);
  q.tick(0,options);const first=q.stats();
  assert(first.waiting>50&&first.full<=3&&first.cheap>0);
  assert.equal(q.tracks.get(1).active.journey.started,q.tracks.get(2).active.journey.started);
  assert.equal(q.tracks.get(1).active.journey.duration,q.tracks.get(2).active.journey.duration);
  let peak=0,usedCheap=false,i=0;
  for(;i<420&&q.size;i++){
    const before=priorityCalls;
    q.tick((i+1)/60,options);
    if(i===0)assert.equal(priorityCalls,before,'No reprioritization while the full pose budget is occupied');
    const s=q.stats();peak=Math.max(peak,s.weight);usedCheap||=s.cheap>0;
    assert(s.weight<=SPECTATOR_MOTION_BUDGET);
  }
  assert.equal(q.size,0);assert(peak>0&&usedCheap);assert(i<360);
  console.log(JSON.stringify({fixture:'dense-64',first,peak,virtualSeconds:i/60,priorityCalls}));
});

pass('same-sequence fog revocation purges an enemy track; unknown routes and enemy jump gaps do not interpolate',()=>{
  const q=new SpectatorMotion(),a=at(7,8),b=at(8,8),c=at(9,8),old=entity(3,a,1),u=entity(3,c,1),
    e=event(33,u,[a,b,c]),options=ctx();
  q.sync(state([u],[e],0),byId([old]),[e],options);q.tick(0,options);assert.equal(q.size,1);
  const masked={...map,tiles:map.tiles.slice()};masked.tiles[a]={...map.tiles[a],visible:false};
  const safe={...event(33,u,[b,c]),partial:true};
  q.sync(state([u],[safe],0,masked),byId([u]),[],ctx({map:masked}));assert.equal(q.size,0);
  q.sync(state([u],[],0),byId([old]),[],options);assert.equal(q.size,0);
  assert.equal(movementRecord({...e,path:[a,c],jump:true},{map,view:0,adjacent:options.adjacent}),null);
  assert(movementRecord({...e,path:[a,c],jump:true},{map,view:-1,adjacent:options.adjacent}));
  q.sync(state([u],[e],0),byId([old]),[e],options);assert.equal(q.size,1);
  assert(q.clear());assert.equal(q.size,0);
});

if(process.env.CIV_SPECTATOR_BROWSER==='1'){
  const {g,p,q,tile}=field();
  g.settings.playMode='turns';g.settings.nativeTurns=true;for(const actor of g.players)actor.manual=false;
  // One met and one unmet opponent exercise the portrait and phase filters.
  p.met=[q.id];g.players[2].met=[q.id];
  for(const actor of g.players)actor.driver={...actor.driver,file:challenges[4].file};
  const near=addUnit(g,p.id,'scout',tile(5,4).id),far=addUnit(g,q.id,'scout',tile(27,16).id);
  const nearStart=near.tile,farStart=far.tile;
  const simulation=new GameSimulation(g,{preserveTurnMode:true}),transport=new StateTransport();
  assert.equal(simulation.autonomousTurns,true);
  const root=resolve(import.meta.dirname,'..'),webRoot=resolve(root,'web'),srcRoot=resolve(root,'src'),
    types={'.js':'text/javascript','.mjs':'text/javascript','.html':'text/html','.css':'text/css','.png':'image/png','.webp':'image/webp','.svg':'image/svg+xml','.glb':'model/gltf-binary','.ogg':'audio/ogg','.mp3':'audio/mpeg'};
  let revision=1,mutations=0,heldVisibleSnapshot,lockSeat=false;
  const holdNextFullSnapshot=()=>new Promise((resolve,reject)=>{
    const timer=setTimeout(()=>reject(Error('Foreground full snapshot was not requested')),10000);
    timer.unref();heldVisibleSnapshot=release=>{clearTimeout(timer);resolve(release);};
  });
  const server=createServer(async(req,res)=>{
    try{
      const url=new URL(req.url,'http://127.0.0.1'),path=decodeURIComponent(url.pathname);
      const json=data=>{res.setHeader('Content-Type','application/json');res.end(JSON.stringify(data));};
      if(path==='/health'){json({app:'hex-civilizations',features:{}});return;}
      if(path==='/api/state'){
        const view=Number(url.searchParams.get('view')??-1),world='spectator-motion-test';
        const session={...simulation.state(view),revision,world,busy:false,controllers:publicControllers(g,view),rate:1};
        if(lockSeat)Object.assign(session,{role:'seat',seat:p.id});
        if(Number(url.searchParams.get('since'))===revision){json({unchanged:true,session});return;}
        const result={...transport.response(g.id,revision,view,Number(url.searchParams.get('since')),url.searchParams.get('game'),
          ()=>snapshot(g,view,{manualOptionsOnly:true,isolateWorld:true})),session};
        if(heldVisibleSnapshot&&view===-1&&!url.searchParams.has('since')){
          const hold=heldVisibleSnapshot;heldVisibleSnapshot=null;hold(()=>json(result));return;
        }
        json(result);return;
      }
      if(path.startsWith('/api/')){if(req.method==='POST'&&path!=='/api/pause')mutations++;json({drivers:[],files:[]});return;}
      const rel=path==='/'?'/index.html':path,home=extname(rel)==='.mjs'?srcRoot:webRoot,file=resolve(home,'.'+rel);
      if(!file.startsWith(home+sep)){res.writeHead(403);res.end();return;}
      res.setHeader('Content-Type',types[extname(file)]||'application/octet-stream');
      res.end(await readFile(file));
    }catch{res.writeHead(404);res.end();}
  });
  await new Promise(r=>server.listen(0,'127.0.0.1',r));
  let browser;
  try{
    browser=await browserRuntime.load('playwright').chromium.launch({headless:true,executablePath:browserRuntime.chromiumExecutable(),
      args:['--no-sandbox','--disable-dev-shm-usage','--use-angle=swiftshader','--enable-unsafe-swiftshader']});
    const page=await browser.newPage({viewport:{width:1100,height:720},reducedMotion:'no-preference'}),errors=[];
    page.on('pageerror',e=>errors.push(e.message));
    await page.goto('http://127.0.0.1:'+server.address().port,{waitUntil:'domcontentloaded'});
    await page.waitForFunction(()=>window.__appBooted&&window.__civ?.game?.visuals?.view===-1);
    await page.locator('#menu-continue').click();
    await page.waitForFunction(()=>window.__civ?.renderer?.gpu&&window.__civ.menuShown===false,{timeout:45000});
    const checkBadges=async count=>{
      const badges=page.locator('#b4-ribbon .bot-index');
      await badges.first().waitFor();
      assert.equal(await page.locator('#b4-ribbon .bot-face').count(),count);
      assert.deepEqual(await badges.allTextContents(),Array.from({length:count},(_,i)=>String(i+1)));
      for(const [i,title] of (await page.locator('#b4-ribbon [data-b4-leader]').evaluateAll(list=>list.map(el=>el.title))).entries())
        assert(title.includes(challenges[4].name+' '+(i+1)+'/'+count),title);
    };
    await checkBadges(3);
    await page.evaluate(({from})=>{
      const r=window.__civ.renderer;r.zoom=1.55;r.cam=r.position(r.game.map.tiles[from]);r.targetCam=null;r.reduced=false;r.dirty=true;
      // Control only the map cadence; the real menu and replay visibility still apply.
      const raf=window.requestAnimationFrame.bind(window);
      window.requestAnimationFrame=callback=>callback===r.tick?0:raf(callback);
      let t=r.time||1;window.__spectatorStep=(dt=.036)=>{t+=dt;r.time=t;r.render();};
      let hidden=false;Object.defineProperty(document,'hidden',{configurable:true,get:()=>hidden});
      window.__spectatorHidden=value=>{hidden=value;document.dispatchEvent(new Event('visibilitychange'));};
      window.__spectatorText=[];const text=r.ctx.fillText.bind(r.ctx);r.ctx.fillText=(label,...args)=>{if(String(label).startsWith('回放 '))window.__spectatorText.push(label);return text(label,...args);};
    },{from:nearStart});

    function move(owner,unit){
      unit.moves=7;unit.acted=false;const legal=reachable(g,owner,unit,true).find(r=>r.path.length===3);assert(legal);
      applyAction(g,owner,{type:'move',unit:unit.id,tile:legal.tile});return legal.path;
    }
    const nearPath=move(p,near),farPath=move(q,far),baseline=serialize(g);revision++;
    // A pre-move poll can already be in flight; refresh() coalesces with it.
    // Observe the announced revision, not a stale queue from the prior snapshot.
    const refreshMovement=async()=>{
      await page.evaluate(()=>window.__civ.refresh());
      await page.waitForFunction(rev=>window.__civ.session.revision===rev,revision);
    };
    await refreshMovement();
    const movement=await page.evaluate(({near,far,nStart,fEnd})=>{
      const r=window.__civ.renderer,unit=id=>r.unitsById.get(id),sample=id=>r.unitPose(unit(id)).position;
      const first=sample(near),expected=r.position(r.game.map.tiles[nStart]),queued=[...r.spectatorMotion.ids()],samples=[];
      for(let i=0;i<14;i++){window.__spectatorStep(1/6);samples.push(sample(near));}
      const beforeGap=sample(near);window.__spectatorStep(.7);const afterGap=sample(near);
      r.cam=r.position(r.game.map.tiles[fEnd]);r.targetCam=null;r.markCameraDirty();window.__spectatorStep();
      return {first,expected,queued,samples,beforeGap,afterGap,far:sample(far),farExpected:r.position(r.game.map.tiles[fEnd]),
        farAnimated:r.spectatorMotion.tracks.has(far),journal:r.game.visuals.events.filter(e=>e.kind==='move').map(e=>({id:e.id,unit:e.actor.id,path:e.path})),
        noReplay:!r.movementReplay,canvas:r.ctx.canvas.width};
    },{near:near.id,far:far.id,nStart:nearStart,fEnd:far.tile});
    assert(movement.canvas>0);assert.deepEqual(movement.queued,[near.id]);assert.deepEqual(movement.first,movement.expected);
    assert(new Set(movement.samples.map(p=>Math.round(p.x)+','+Math.round(p.y))).size>5);
    assert.deepEqual(movement.beforeGap,movement.afterGap);assert.deepEqual(movement.far,movement.farExpected);
    assert(movement.noReplay&&!movement.farAnimated);
    const replayRecord=movement.journal.find(e=>e.unit===far.id);
    assert.deepEqual(replayRecord.path,farPath);assert.deepEqual(movement.journal.find(e=>e.unit===near.id).path,nearPath);

    await page.locator('#movement-replay-toggle').click();
    await page.locator('#movement-replay-record').selectOption(String(replayRecord.id));
    await page.locator('#movement-replay-rate').selectOption('0.25');
    assert.equal(await page.locator('#speed').inputValue(),'1');
    assert.equal(await page.evaluate(()=>!!window.__civ.renderer.movementReplay),false);
    await page.locator('#movement-replay-next').click();
    const replay=await page.evaluate(({id,viewTile})=>{
      const r=window.__civ.renderer;r.cam=r.position(r.game.map.tiles[viewTile]);r.targetCam=null;r.markCameraDirty();window.__spectatorStep();
      return {capture:window.__spectatorText.at(-1),step:r.movementReplay.progress,path:r.movementReplay.path,
        live:r.unitPose(r.unitsById.get(id)).position,expected:r.position(r.game.map.tiles[r.unitsById.get(id).tile])};
    },{id:far.id,viewTile:farPath[1]});
    assert.equal(replay.capture,'回放 2/3');assert.equal(replay.step,1);assert.deepEqual(replay.path,farPath);assert.deepEqual(replay.live,replay.expected);
    await page.locator('#movement-replay-prev').click();assert.equal(await page.evaluate(()=>window.__civ.renderer.movementReplay.progress),0);
    await page.locator('#movement-replay-play').click();
    await page.waitForFunction(()=>window.__civ.renderer.movementReplay?.progress>.05&&window.__civ.renderer.movementReplay.progress<1.9);
    assert.equal(serialize(g),baseline);
    const replayProgress=()=>page.evaluate(()=>window.__civ.renderer.movementReplay?.progress);
    await page.locator('[data-b4-mainmenu]:visible').first().click();
    await page.locator('#b4-mainmenu-dlg [data-b4-menu=leave]').click();
    await page.waitForFunction(()=>window.__civ.menuShown);
    const enteredMenu=await replayProgress();await page.waitForTimeout(360);
    const behindMenu=await replayProgress();
    await page.locator('#menu-continue').click();
    await page.waitForFunction(()=>!window.__civ.menuShown);
    await page.waitForTimeout(220);const afterMenu=await replayProgress();
    console.log(JSON.stringify({fixture:'title-menu-replay',enteredMenu,behindMenu,afterMenu}));
    assert.equal(behindMenu,enteredMenu,'Title menu should pause explicit historical playback');
    assert.equal(afterMenu,enteredMenu,'Returning to the map must not auto-start historical playback');
    await page.locator('#movement-replay-play').click();
    await page.waitForFunction(progress=>window.__civ.renderer.movementReplay?.progress>progress+.02,afterMenu);
    await page.locator('#movement-replay-stop').click();

    const showNear=()=>page.evaluate(({id})=>{
      const r=window.__civ.renderer;r.cam=r.position(r.game.map.tiles[r.unitsById.get(id).tile]);r.targetCam=null;r.markCameraDirty();
    },{id:near.id});
    const stateOfNear=()=>page.evaluate(({id})=>{
      const r=window.__civ.renderer,u=r.unitsById.get(id);
      return {tracking:r.spectatorMotion.tracks.has(id),pose:r.unitPose(u).position,expected:r.position(r.game.map.tiles[u.tile])};
    },{id:near.id});
    await showNear();
    await page.evaluate(()=>window.__spectatorHidden(true));
    const inBackground=move(p,near);revision++;
    await page.evaluate(()=>window.__civ.refresh(true));
    const hiddenPoll=await stateOfNear();
    await showNear();
    const beforeForeground=move(p,near);revision++;
    await page.evaluate(()=>window.__spectatorHidden(false));
    await page.waitForFunction(rev=>window.__civ.session.revision===rev,revision);
    const onForeground=await stateOfNear();
    await showNear();
    const fresh=move(p,near);revision++;
    await refreshMovement();
    const liveAgain=await stateOfNear();
    const observed=await page.evaluate(paths=>paths.map(path=>window.__civ.game.visuals.events.some(e=>JSON.stringify(e.path)===JSON.stringify(path))),
      [inBackground,beforeForeground,fresh]);
    console.log(JSON.stringify({fixture:'background-rebase',hiddenPoll,onForeground,liveAgain,observed}));
    assert.equal(hiddenPoll.tracking,false,'A background snapshot must not queue live spectator movement');
    assert.equal(onForeground.tracking,false,'No automatic backlog on the first foreground snapshot');
    assert.deepEqual(onForeground.pose,onForeground.expected);
    assert.equal(liveAgain.tracking,true,'The next on-camera move still plays normally');
    assert.notDeepEqual(liveAgain.pose,liveAgain.expected);
    assert.deepEqual(observed,[true,true,true],'Dormant transitions do not erase the authorized movement journal');

    // A foreground request held across another hide/show may acknowledge the
    // old cursor, but it must not turn live playback back on for the new visit.
    const firstPending=holdNextFullSnapshot();
    await page.evaluate(()=>{window.__spectatorHidden(true);window.__spectatorHidden(false);});
    const releaseFirst=await firstPending;
    await page.evaluate(()=>window.__spectatorHidden(true));
    move(p,near);const afterTransitions=serialize(g);revision++;
    const secondPending=holdNextFullSnapshot();
    await page.evaluate(()=>window.__spectatorHidden(false));
    releaseFirst();
    const releaseSecond=await secondPending;
    assert.equal(await page.evaluate(()=>window.__civ.renderer.liveSpectatorSuspended),true);
    releaseSecond();
    await page.waitForFunction(rev=>window.__civ.session.revision===rev&&!window.__civ.renderer.liveSpectatorSuspended,revision);
    const afterSecond=await stateOfNear();
    assert.equal(afterSecond.tracking,false);assert.deepEqual(afterSecond.pose,afterSecond.expected);

    let previousTerrain;
    const watch=async(target)=>{
      const leader=page.locator('#b4-ribbon [data-watch][data-b4-leader="0"]');
      await leader.hover();
      await page.mouse.down();
      try{await page.waitForFunction(id=>window.__civ.game.visuals.view===id,target);}
      finally{await page.mouse.up();}
      await page.waitForFunction(id=>!!document.querySelector('#b4-ribbon .b4-pov')===(id>=0),target);
      assert.equal(await page.locator('#modal[open]').count(),0);
      assert.equal(await page.locator('#perspective').inputValue(),String(target));
      // Exercise the low-throughput path even on a fast test machine. Keep
      // the two samples within a single cache interval after switching POV.
      const cache=await page.evaluate(()=>{
        const r=window.__civ.renderer,pass=r.contactPass,clock=r.simulationClock;
        const slow=r.slowDisplay,initial=pass.groundReuses||0;
        r.slowDisplay=true;r.targetCam=null;r.simulationClock={...clock,presentationPaused:true};
        try{
          for(let i=0;i<6&&(pass.groundReuses||0)===initial;i++){
            r.panUntil=r.marksMovingUntil=0;r.unitFrame=true;window.__spectatorStep(i?.012:.55);
          }
          return {key:pass.groundColorKey,paints:pass.groundPaints,level:r.motionLevel,fx:r.mapFx.panScale,
            reduced:r.reduced,moving:r.movingCamera,drag:r.isDragging,shadows:r.gpu.shadowMap.needsUpdate,
            reused:(pass.groundReuses||0)>initial,
            restored:r.terrainGroup.children.every(m=>m.material!==pass.groundCopy)};
        }finally{r.slowDisplay=slow;r.simulationClock=clock;}
      });
      assert(cache.reused&&cache.restored,'Terrain cache must preserve the live scene '+JSON.stringify(cache));
      assert.notEqual(cache.key,previousTerrain,'A change of POV must discard the previous terrain');
      previousTerrain=cache.key;
    };
    await watch(0);
    assert(await page.locator('#b4-ribbon [aria-current=true]').isVisible());
    assert(await page.locator('#b4-ribbon .b4-pov').isVisible());
    assert(await page.evaluate(()=>window.__civ.game.map.tiles.some(tile=>tile.hidden)));
    assert.deepEqual(await page.locator('#b4-ribbon [data-watch]').evaluateAll(items=>items.map(el=>+el.dataset.b4Leader).sort()),[p.id,q.id]);
    assert.equal(await page.locator('#phase-players .phase-player').count(),2);
    await page.evaluate(()=>window.__hexUi.watchLeader(2));
    assert.equal(await page.evaluate(()=>window.__hexUiState.view),0,'Unmet leaders are unavailable');
    await watch(-1);
    assert.equal(await page.locator('#b4-ribbon .b4-pov').count(),0);
    assert.equal(await page.locator('#b4-ribbon [data-watch]').count(),g.players.filter(p=>p.alive).length);
    await page.locator('#perspective').selectOption('0',{force:true});
    await page.waitForFunction(()=>window.__civ.game.visuals.view===0);
    assert.equal(await page.evaluate(({id})=>{const r=window.__civ.renderer;return !r.movementReplay&&r.spectatorMotion.size===0&&!r.game.visuals.events.some(e=>e.actor.id===id);},{id:far.id}),true);
    await page.evaluate(()=>window.__civ.refresh(true));
    assert.equal(await page.evaluate(()=>window.__civ.renderer.spectatorMotion.size),0);
    assert.equal(serialize(g),afterTransitions);assert.equal(mutations,0);
    assert(await page.locator('#speed').isVisible());
    lockSeat=true;
    await page.evaluate(()=>window.__civ.refresh(true));
    // The ribbon paints on the frame after the verified snapshot arrives.
    await page.waitForFunction(()=>window.__civ.session.role==='seat'&&!document.querySelector('#b4-ribbon [data-watch]'));
    assert.equal(await page.locator('#b4-ribbon [data-b4-leader]').count(),2);
    await checkBadges(2);
    await page.evaluate(()=>window.__hexUi.watchLeader(0));
    assert.equal(await page.evaluate(()=>window.__hexUiState.view),0,'Seat lock blocks returning to full view');
    const arrivals=await page.evaluate(({id,path})=>{
      const r=window.__civ.renderer,base=r.game,unit=r.unitsById.get(id);
      const [a,b,c]=path;
      const pose=(tile,time,activity)=>{
        const u={...unit,tile,activity};
        r.setSimulationState({mode:'realtime',time,rate:.25,running:false,world:'arrival'});
        r.setState({...base,settings:{...base.settings,playMode:'realtime'},
          realtime:{...base.realtime,time},units:base.units.map(v=>v.id===id?u:v)});
        return {position:r.unitPose(u).position,queued:r.unitJourneys.has(id)};
      };
      const point=t=>r.position(base.map.tiles[t]);
      const leg=(type,from,to)=>({action:{type},from,to,started:1,ends:2});
      const start=pose(a,1,leg('move',a,b)),middle=pose(a,1.5,leg('move',a,b)),end=pose(b,2);
      const between=pose(c,3);
      pose(a,1,leg('rebase',a,b));
      const rebase=pose(b,2);
      pose(a,1,{...leg('move',a,b),path,index:1});
      const skipped=pose(c,3);
      return {start,middle,end,between,rebase,skipped,a:point(a),b:point(b)};
    },{id:near.id,path:nearPath});
    assert.deepEqual(arrivals.start.position,arrivals.a);
    assert(!equal(arrivals.middle.position,arrivals.a)&&!equal(arrivals.middle.position,arrivals.b));
    for(const result of [arrivals.end,arrivals.rebase]){
      assert.equal(result.queued,false);
      assert.deepEqual(result.position,arrivals.b);
    }
    assert(arrivals.between.queued&&arrivals.skipped.queued);
    assert(equal(arrivals.skipped.position,arrivals.b));
    assert.deepEqual(errors,[]);
    console.log('PASS realtime move and rebase finish once, missed steps still animate');
    console.log('PASS production app/actual software WebGL: moving sprite, delayed frame, off-camera re-entry, Canvas historical marker, slow/step controls, fog/POV and reconnect');
  }finally{
    await browser?.close();simulation.dispose();server.closeAllConnections();await new Promise(r=>server.close(r));
  }
}
