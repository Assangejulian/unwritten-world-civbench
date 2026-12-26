// Real game boot and controls, then isolated projected-event checks in Chromium.
import assert from 'node:assert/strict';
import {readFile,writeFile,mkdir} from 'node:fs/promises';
import {fileURLToPath} from 'node:url';
import {createHash} from 'node:crypto';
import * as E from '../src/engine.mjs';
import {UNIT_SOUNDS,IMPROVEMENT_SOUNDS,WORK_SOUNDS,impactCue} from '../web/unit-sounds.js';
import {UNITS,IMPROVEMENTS} from '../src/rules.mjs';
import {MatchRuntime} from '../src/environment/match.mjs';
import {listen} from '../src/environment/http.mjs';
import {assignController} from '../src/environment/controllers.mjs';
import {field} from './imperial-fixture.mjs';
import runtime from './browser-runtime.cjs';
import {CUES,selectionCue,soundForEvent,sceneCues} from '../web/soundscape.js';
import {SOUND_SETS} from '../web/audio-catalogue.js';

import {battlefield,see} from './air-warfare-check.mjs';
import {carrierField} from './carrier-check.mjs';
import {RealtimeSimulation} from '../src/realtime.mjs';
import {initializeCityStates} from '../src/city-states.mjs';

const out=new URL('../output/playwright/arsenal/',import.meta.url);
await mkdir(out,{recursive:true});
const assets=new URL('../web/assets/audio/',import.meta.url);
const manifest=JSON.parse(await readFile(new URL('manifest.json',assets),'utf8'));
for(const [name,spec] of Object.entries(CUES)){
  const file='sfx/'+spec.files[0],bytes=await readFile(new URL(file,assets));
  const record=manifest.records.find(r=>r.file===file);
  assert.equal(record?.category,name);
  assert.equal(record?.sha256,createHash('sha256').update(bytes).digest('hex'));
  assert.equal(bytes.length,record.bytes);
}
assert.deepEqual(Object.keys(UNIT_SOUNDS).sort(),Object.keys(UNITS).sort());
assert.deepEqual(Object.keys(IMPROVEMENT_SOUNDS).sort(),Object.keys(IMPROVEMENTS).sort());
for(const id of [...Object.values(IMPROVEMENT_SOUNDS),...Object.values(WORK_SOUNDS)])assert(CUES[id]||SOUND_SETS[id]||id==='menu-slr',id);
for(const type of Object.keys(UNITS)){
  const weapon=soundForEvent({kind:'attack',actor:{type}});
  if(UNITS[type].strength||UNITS[type].ranged)assert(weapon,type);
  if(weapon)assert(CUES[weapon]||SOUND_SETS[weapon],weapon);
  for(const target of [...Object.keys(UNITS),'city'])assert(CUES[impactCue({type},{type:target})],type+' vs '+target);
  for(const id of [selectionCue({type}),...['move','hurt','death'].map(kind=>soundForEvent({kind,actor:{type}}))])
    assert(CUES[id]||SOUND_SETS[id],type+' '+id);
}
{
  const tiles=[{terrain:'grass'},{terrain:'grass',road:true},{terrain:'snow'}];
  const world={map:{tiles},visuals:{view:0}};
  const renderer={width:600,height:400,screen:()=>({x:320,y:200})};
  const moves=tiles.map((_,tile)=>({id:1+tile,kind:'move',actor:{id:3+tile,tile,type:'horseman'}}));
  assert.deepEqual(sceneCues(world,{},renderer,moves,[]).map(c=>c.variant),[0,1,2]);
  const attack={id:11,kind:'attack',actor:{id:4,type:'swordsman',tile:0},target:{id:5,tile:1}};
  const hurt={id:12,kind:'hurt',actor:{id:5,type:'warrior',tile:1}};
  const now=performance.now()/1000;
  renderer.effects=[{...attack,started:now},{...hurt,started:now+.62}];
  const [swing,hit]=sceneCues(world,{},renderer,[hurt,...moves,attack],[]);
  assert.equal(swing.id,'arms-blade');assert.equal(hit.id,'hit-shield');
  assert(Math.abs(hit.delay-swing.delay-.146)<.001);
  const arrow={...attack,actor:{...attack.actor,type:'archer'}};
  renderer.effects=[{...arrow,started:now,releaseAt:now+.32,contactAt:now+.57},{...hurt,started:now+.57}];
  const [shot,contact]=sceneCues(world,{},renderer,[arrow,hurt],[]);
  assert.equal(shot.id,'arms-bow');assert.equal(contact.id,'hit-embed');
  assert(Math.abs(contact.delay-shot.delay-.31)<.001);
  assert.equal(impactCue(arrow.actor,{type:'knight'}),'hit-deflect');
  assert.equal(impactCue(arrow.actor,{type:'infantry'}),'hit-pierce');
  assert.equal(impactCue({type:'destroyer'},{type:'battleship'}),'hit-sea');
  assert.equal(impactCue({type:'submarine'},{type:'destroyer'}),'fleet-depth');
  const siege={...attack,actor:{...attack.actor,type:'artillery'},target:{tile:1,population:8}};
  assert.deepEqual(sceneCues(world,{},renderer,[siege],[]).map(c=>c.id),['arms-howitzer','hit-breach']);
  const launch={...attack,kind:'nuke'};
  renderer.effects=[];
  const nuke=(g,e)=>sceneCues(g,{},renderer,[e],[]).map(c=>c.id);
  assert.deepEqual(nuke(world,launch),['alert-launch','alert-atomic']);
  const warning=sceneCues(world,{},renderer,[launch],[])[0];
  assert(warning.gain>=.92&&Number.isFinite(warning.endPan));
  assert(Number.isFinite(warning.launchAt));
  const realtime={...world,realtime:{time:3}};
  assert.deepEqual(nuke(realtime,{...launch,kind:'work',action:'nuke'}),['alert-launch']);
  assert.deepEqual(nuke(realtime,launch),['alert-atomic']);
  tiles[0].hidden=true;assert.deepEqual(nuke(world,launch),['alert-atomic']);
  tiles[0].hidden=false;tiles[1].hidden=true;assert.deepEqual(nuke(world,launch),['alert-launch']);
  console.log('PASS roster, materials, release frames, city strikes, realtime and turn nuclear sequence, fog');
}
// Replay only the projected visual journal and movement records. No live
// server, autosave or full-map payload is needed for these real orders.
function capture(g){
  const projected=E.snapshot(g,0);
  return {time:g.realtime.time,visuals:projected.visuals,units:structuredClone(projected.units),
    tiles:projected.map.tiles.map(t=>({id:t.id,visible:t.visible,hidden:t.hidden}))};
}
function realOrders(){
  const {g,p,home,tile,enemy}=battlefield();
  const silo=tile(11,15);
  silo.owner=p.id;silo.district={item:'missilesilo',city:home.id};
  home.buildings.push('missilesilo');home.districts.push({item:'missilesilo',tile:silo.id});
  p.nuclearStockpile=1;see(g);
  const sim=new RealtimeSimulation(g),launch=[capture(g)];
  assert(sim.start(p,{type:'nuke',city:home.id,tile:enemy.tile}));
  launch.push(capture(g));sim.advance(5.8);see(g);launch.push(capture(g));sim.dispose();
  const b=carrierField(),transfer=[capture(b.g)],flight=new RealtimeSimulation(b.g);
  const base=E.rebaseTargets(b.g,b.p,b.plane).find(t=>t.carrier===b.carrier.id);
  assert(flight.start(b.p,{type:'rebase',unit:b.plane.id,tile:base.tile,carrier:b.carrier.id}));
  transfer.push(capture(b.g));flight.advance(base.seconds+.1);transfer.push(capture(b.g));flight.dispose();
  assert.equal(b.plane.carrierId,b.carrier.id);
  return {launch,transfer};
}
{
  const {g,p,q,tile}=field(),t=tile(12,10);
  const st={id:1,name:'Test',tile:t.id,type:'science',hp:200,envoys:{},met:[p.id,q.id],wars:[p.id],capturedBy:null,levyUntil:0};
  g.cityStates.states.push(st);t.cityState=st.id;initializeCityStates(g);
  const archer=E.addUnit(g,p.id,'archer',tile(11,10).id);
  E.refreshVisibility(g);
  const cursor=E.snapshot(g,p.id).visuals.sequence;
  E.applyAction(g,p,{type:'attackCityState',state:st.id,unit:archer.id});
  const w=E.snapshot(g,p.id),r={width:800,height:600,screen:()=>({x:400,y:350})};
  assert(st.hp<200);
  assert.deepEqual(sceneCues(w,{},r,w.visuals.events.filter(e=>e.id>cursor),[]).map(c=>c.id),['arms-bow','hit-stone']);
  const water=tile(10,10);water.terrain='coast';
  E.visual(g,'death',{...archer,tile:water.id});
  assert.equal(soundForEvent(E.snapshot(g,p.id).visuals.events.at(-1)),'hit-splash');
}
const orders=realOrders();
const {g,p,q,tile}=field();
const horse=E.addUnit(g,p.id,'horseman',tile(14,12).id);
const enemy=E.addUnit(g,q.id,'warrior',tile(15,12).id);
p.relations[q.id].status=q.relations[p.id].status='war';
g.settings.playMode='turns';g.settings.autosaveEnabled=false;
for(const player of g.players)assignController(player,player===p?'human':'native');
E.refreshVisibility(g);p.visible=p.explored=g.map.tiles.map(t=>t.id);
const match=await MatchRuntime.create({players:3,size:'small',seats:[{seat:0,kind:'human'},{seat:1,kind:'native'},{seat:2,kind:'native'}]});
await match.hostLoad(match.hostToken,E.serialize(g),{record:false});
const {token}=await match.reassign(match.hostToken,0,{kind:'human'},{record:false});
const host=await listen(match,{port:0});
const browser=await runtime.load('playwright').chromium.launch({headless:true,executablePath:runtime.chromiumExecutable(),
  args:process.env.HCX_CHECK_GPU?['--use-angle=d3d11','--ignore-gpu-blocklist','--enable-gpu','--force_high_performance_gpu']:['--use-angle=swiftshader']});
const page=await browser.newPage({viewport:{width:1440,height:900}}),errors=[];
page.on('pageerror',e=>errors.push(e.message));
page.on('response',r=>{if(r.url().includes('/audio/sfx/')&&!r.ok())errors.push(r.status()+' '+r.url());});
await page.addInitScript(()=>localStorage.setItem('hex-civilizations-audio',JSON.stringify({music:0,effects:.6,muted:false})));
try{
  await page.goto(host.url+'/?access='+token);
  await page.waitForFunction(()=>window.__civ?.renderer?.modelsReady&&!window.__civ.renderer.targetCam&&!window.__civ.menuShown,null,{timeout:90000});
  await page.waitForTimeout(600);
  const badge=await page.evaluate(id=>{
    const {renderer:r,audio:a,game}=window.__civ,u=game.units.find(t=>t.id===id);
    window.played=[];window.audioAttempts=[];
    const play=a.play.bind(a);
    a.play=async(...args)=>{const at=performance.now(),ok=await play(...args);audioAttempts.push([args[0],Math.round(performance.now()-at),ok]);if(ok)played.push(args[0]);return ok;};
    r.targetCam=null;r.cam=r.position(game.map.tiles[u.tile]);r.zoom=1.8;r.markCameraDirty();r.render();
    const h=r.unitHits.find(h=>h.kind==='badge'&&h.unit.id===id);
    return {x:h.x+h.width/2,y:h.y+h.height/2};
  },horse.id);
  const heard=async name=>page.waitForFunction(name=>window.played.includes(name),name,{timeout:4500});
  await page.mouse.click(badge.x,badge.y);
  await heard('company-tack');
  await page.evaluate(({unit,targetUnit})=>window.__hexUi.act({type:'attack',unit,targetUnit},0),
    {unit:horse.id,targetUnit:enemy.id});
  assert(match.game.units.find(u=>u.id===enemy.id)?.hp<100||!match.game.units.some(u=>u.id===enemy.id));
  console.log('Attack timing',await page.evaluate(()=>window.__civ.renderer.effects.map(({id,kind,started,duration})=>({id,kind,started,duration}))));
  await heard('company-charge');
  await page.waitForFunction(()=>played.includes('hit-lance')||played.includes('company-fall'),null,{timeout:5000});
  await page.evaluate(()=>window.__civ.openModal('worldsystems'));
  await heard('desk-hall');
  const cyber=page.locator('[data-world-tab="cyber"]');
  await cyber.hover();await page.mouse.down();
  assert(await cyber.evaluate(b=>b.getAnimations().some(a=>a.effect.getKeyframes().some(f=>f.filter?.includes('brightness')))));
  await page.mouse.up();await heard('desk-boot');
  await page.locator('[data-world-tab="states"]').click();await heard('desk-off');
  await page.evaluate(()=>window.__hexUi.closeModal());
  await page.evaluate(()=>window.__civ.openModal('tech'));
  await heard('desk-scroll');
  const controls=await page.evaluate(()=>window.played);
  const attempts=await page.evaluate(()=>window.audioAttempts);
  assert.equal(controls.filter(s=>s==='desk-boot').length,1);
  assert(controls.indexOf('company-charge')<controls.findIndex(x=>x==='hit-lance'||x==='company-fall'));
  console.log('PASS actual unit badge, combat and impact, press light, archive, terminal on/off, codex',controls);
  const result=await page.evaluate(async orders=>{
    const {GameAudio,AUDIO_LIMITS}=await import('/audio.js');
    const {CUES}=await import('/soundscape.js');
    const {blastDuration}=await import('/nuke-fx.js');
    const blasts={'alert-atomic':blastDuration('atomicbomb'),'alert-fusion':blastDuration('hydrogenbomb')};
    const a=new GameAudio();a.preferences.music=0;
    await a.unlock();
    const wait=t=>new Promise(done=>setTimeout(done,t));
    const check=(value,msg)=>{if(!value)throw Error(msg);};
    let peak=0,decoded=0;
    for(const id of Object.keys(CUES)){
      const b=await a.buffer(CUES[id].files[0]);
      const channels=id.startsWith('era-')?2:1;
      const max=id.startsWith('weather-')?14:id.startsWith('archive-')||id==='alert-launch'||id==='era-stars'?6:4;
      check(b&&b.duration>.08&&b.numberOfChannels===channels,'decode '+id);
      if(blasts[id]){
        check(Math.abs(b.duration-blasts[id])<.01,'plume sync '+id);
        const data=b.getChannelData(0),peak=(start,end)=>data.subarray(Math.floor(start*data.length),Math.floor(end*data.length)).reduce((v,x)=>Math.max(v,Math.abs(x)),0);
        check(peak(0,.01)>.25&&peak(.78,.88)>.04&&peak(.99,1)<.015,'impact and decay '+id);
      }else check(b.duration<max,'duration '+id);
      for(let i=0;i<channels;i++){
        const top=b.getChannelData(i).reduce((v,x)=>Math.max(v,Math.abs(x)),0);
        check(top>.2&&top<1,'invalid samples '+id);peak=Math.max(peak,top);
      }
      decoded++;
      check(a.bufferBytes<=AUDIO_LIMITS.pcmBytes&&a.buffers.size<=AUDIO_LIMITS.buffers,'cache');
    }
    for(const id of ['era-stars','era-gears','era-deal']){
      const dialog=new AbortController(),options={ui:true,signal:dialog.signal};
      check(await a.play(id,options)&&a.uiVoices.size===1,'chronicle playback '+id);
      dialog.abort();
      for(let i=0;i<50&&a.uiVoices.size;i++)await wait(20);
      check(!a.uiVoices.size&&!await a.play(id,options),'closed chronicle '+id);
    }
    const g={id:'sound-check',turn:2,players:[{id:0,met:[],relations:{}}],cities:[],events:[],
      visuals:{view:0,epoch:1,sequence:0,events:[]},map:{tiles:[{id:0,visible:true},{id:1,hidden:true},{id:2,visible:true}]},
      climate:{turn:2,enabled:true,disasters:[],recent:[]}};
    const session={mode:'turns',world:2,running:false};
    let camera=0;
    const r={width:600,height:400,screen:t=>({x:(t.id===2?720:170)-camera,y:200}),effects:[]};
    const sync=()=>a.sync(g,session,0,false,r,0);
    const emit=(type,kind,tile=0,extra={})=>{
      g.visuals.events.push({id:++g.visuals.sequence,kind,actor:{type,id:7,tile},...extra});sync();
    };
    const cues=[],original=a.play.bind(a);
    a.play=async(...args)=>{const ok=await original(...args);if(ok)cues.push(args[0]);return ok;};
    const expect=async id=>{
      for(let i=0;i<(id==='alert-atomic'?335:90)&&!cues.includes(id);i++)await wait(20);
      check(cues.includes(id),id+' not heard, got '+cues.join(','));
      a.stopVoices();
    };
    const weather=(id,type,tile)=>({id,type,tiles:[tile],center:tile,severity:2});
    g.climate.disasters=[weather(1,'eruption',0)];
    sync();sync();emit('archer','attack',1);emit('spearman','attack',2);
    await wait(120);check(!cues.length,'load or hidden audio leak');
    const monitor=a.context.createAnalyser();
    monitor.fftSize=2048;a.output().connect(monitor);
    emit('horseman','move');
    let signal=0;
    for(let i=0;i<45;i++){
      const data=new Float32Array(monitor.fftSize);monitor.getFloatTimeDomainData(data);
      signal=Math.max(signal,data.reduce((v,x)=>Math.max(v,Math.abs(x)),0));if(signal>.001)break;
      await wait(20);
    }
    check(signal>.001,'silent bus');await expect('horse');
    emit('han_cavalry','move',0,{path:[0,1,0]});await expect('company-charge');
    emit('qin_crossbow','attack');await expect('arms-volley');
    emit('swordsman','attack');await expect('arms-blade');
    // Force the impact sample to finish decoding first. Playback must still
    // honor the attack when both visual events have arrived in the same poll.
    const decode=a.buffer.bind(a);
    a.buffer=async file=>{if(file.startsWith('arms-burst'))await wait(140);return decode(file);};
    g.visuals.events.push(
      {id:++g.visuals.sequence,kind:'attack',actor:{type:'infantry',id:5,tile:0},target:{id:7,tile:0}},
      {id:++g.visuals.sequence,kind:'hurt',actor:{type:'warrior',id:7,tile:0}});
    sync();await expect('hit-rounds');
    check(cues.indexOf('arms-burst')>=0&&cues.indexOf('arms-burst')<cues.indexOf('hit-rounds'),'reversed impact');
    a.buffer=decode;
    emit('archer','attack');await expect('arms-bow');
    emit('destroyer','attack');await expect('fleet-destroyer');
    emit('aircraftcarrier','attack');await expect('fleet-carrier');
    emit('submarine','attack');await expect('fleet-torpedo');
    emit('builder','work',0,{action:'improve',item:'fishery'});await expect('gear-net');
    emit('militaryengineer','work',0,{action:'buildDepot'});await expect('gear-crate');
    emit('nuclearsubmarine','nuke',0,{target:{tile:0}});await expect('alert-atomic');
    check(cues.indexOf('alert-launch')>=0&&cues.indexOf('alert-launch')<cues.indexOf('alert-atomic'),'nuclear timing');
    r.turnPresentation=true;r.simulationClock={autonomous:true,rate:.5};
    let time=performance.now()/1000,base=20;
    Object.defineProperty(r,'actionTime',{configurable:true,get:()=>base+(performance.now()/1000-time)*r.simulationClock.rate});
    r.effects=[{kind:'nuke',id:g.visuals.sequence+1,started:base+.8}];
    emit('city','nuke',0,{target:{tile:0},item:'hydrogenbomb'});
    await wait(95);check(!a.blasts.size,'premature second strike');
    base=r.actionTime;time=performance.now()/1000;r.simulationClock.rate=2;sync();
    for(let i=0;i<55&&!a.blasts.size;i++)await wait(20);
    const [blast]=a.blasts;
    check(blast&&blast.playbackRate.value===2&&Math.abs(r.actionTime-20.8)<.38,'spectator impact clock');
    for(const rate of [.25,1,2]){
      r.simulationClock.rate=rate;sync();
      check(blast.playbackRate.value===rate,'plume rate '+rate);
    }
    a.stopVoices();check(!a.blasts.size&&!a.cueTimers.size,'stale explosion');
    r.effects=[];delete r.actionTime;delete r.turnPresentation;delete r.simulationClock;
    emit('city','site',0,{action:'settled'});await expect('city-found');
    emit('city','site',0,{action:'razed'});await expect('city-collapse');
    emit('frigate','move');await expect('city-sail');
    emit('infantry','death');await expect('company-fall');
    for(const [action,name] of Object.entries({activateGreatPerson:'inspire',heal:'heal',concert:'concert',spread:'hymn'})){
      emit('great_person','work',0,{action});await expect('company-'+name);
    }
    g.events=[{id:1,player:0,type:'leader'}];sync();await expect('company-edict');
    let index=1;
    for(const type of ['eruption','blizzard','drought','hurricane','duststorm','flood']){
      const d=weather(++index,type,type==='drought'?2:0);
      if(type==='flood')g.climate.recent=[{...d,turn:2}];else g.climate.disasters.push(d);
      if(type==='drought'){
        sync();await wait(120);check(!cues.includes('field-drought'),'offscreen storm');
        camera=300;
      }
      sync();sync();await expect('field-'+type);camera=0;
    }
    const count=cues.length;
    const delayed=id=>r.effects=[{id,kind:'hurt',actor:{id:7},started:performance.now()/1000+.2}];
    delayed(g.visuals.sequence+1);emit('infantry','hurt');check(a.cueTimers.size===1,'schedule');
    a.setPreferences({muted:true});emit('warrior','move');a.setPreferences({muted:false});await a.unlock();sync();
    await wait(270);check(cues.length===count&&!a.cueTimers.size,'mute or backlog');
    delayed(g.visuals.sequence+1);emit('infantry','hurt');g.map.tiles[0].visible=false;
    await wait(300);check(cues.length===count,'delayed fog leak');
    g.map.tiles[0].visible=true;
    delayed(g.visuals.sequence+1);emit('infantry','hurt');
    await wait(310);check(cues.length===count+1&&cues.at(-1)==='hit-cloth','missing delayed contact');
    check(cues.filter(c=>c.startsWith('field-')).length===6,'repeated weather');
    const broadcast=(id,worldFirsts)=>a.sync({...g,id,events:[],climate:null,worldFirsts},session,0,false,r,0);
    const firsts=['atomicbomb','satellite','moon'],before=cues.length;
    broadcast('loaded',firsts);broadcast('loaded',firsts);
    broadcast('muted',[]);a.setPreferences({muted:true});broadcast('muted',firsts);
    a.setPreferences({muted:false});await a.unlock();broadcast('muted',firsts);
    await wait(560);
    check(!a.announcer&&cues.length===before,'archive replay on loading or unmuting');
    const captions=[],caption=a.caption.bind(a);
    a.caption=(key,source)=>{
      caption(key,source);
      captions.push([key,source.playbackRate.value,document.querySelectorAll('.archive-quote').length,a.announcer.panel.textContent]);
    };
    broadcast('firsts',[]);broadcast('firsts',firsts.slice(0,2));
    broadcast('firsts',firsts);broadcast('firsts',firsts);
    await a.archiveQueue;
    check(cues.slice(before).join()===firsts.map(k=>'archive-'+k).join(),'world premieres out of order');
    check(captions.length===3&&captions.every(([k,rate,n])=>rate===1&&n===1)&&captions[1][3].includes('1961')&&!captions[1][3].includes('AI'),'archive captions');
    check(!document.querySelector('.archive-quote')&&!a.announcer,'stale caption');
    broadcast('interrupted',[]);broadcast('interrupted',firsts);
    await wait(650);
    check(a.announcer,'no voice for cancellation test');
    broadcast('next-world',firsts);
    check(!a.announcer&&!document.querySelector('.archive-quote'),'voice survived world change');
    console.log('World premiere queue passed',captions);
    const real=[];
    for(const [name,frames] of Object.entries(orders)){
      const from=cues.length;
      for(const frame of frames){
        const game={...g,id:name,units:frame.units,visuals:frame.visuals,realtime:{time:frame.time},
          settings:{playMode:'realtime'},map:{tiles:frame.tiles},events:[],climate:null};
        const renderer={...r,actionTime:frame.time,effects:[],screen:()=>({x:300,y:200})};
        a.sync(game,{mode:'realtime',running:true,world:name,time:frame.time},0,false,renderer,0);
        await wait(170);
      }
      const heard=cues.slice(from),wanted=name==='launch'?['alert-launch','alert-atomic']:['fleet-carrier'];
      check(heard.join()===wanted.join(),name+' projected orders '+heard.join());
      real.push(...heard);a.stopVoices();
    }
    const district=(visible,pillaged,buildings)=>({...g,id:'district-test',events:[],climate:null,
      cities:[{id:23,tile:0,owner:0,buildings,districts:[{tile:1}]}],
      map:{tiles:[{id:0,visible:true},{id:1,visible,pillaged,district:{item:'campus'}}]}});
    const site=(visible,pillaged,buildings)=>a.sync(district(visible,pillaged,buildings),session,0,false,r,0);
    const structures=cues.length;
    site(true,false,['campus','library']);site(false,true,['campus','library']);await wait(120);
    check(cues.length===structures,'unseen damage');
    site(true,false,['campus','library']);site(true,true,['campus']);await wait(260);
    check(cues.slice(structures).includes('city-rubble')&&cues.slice(structures).includes('city-districtfall'),'structure damage');
    const {UNIT_SOUNDS}=await import('/unit-sounds.js');
    let selections=0;
    for(const [type,profile] of Object.entries(UNIT_SOUNDS)){
      a.stopVoices();
      if(a.cooling(profile.select))await wait(100);
      check(await a.selectUnit({id:++selections,type},()=>true),type+' selection');
      await Promise.all(a.pending.values());
    }
    a.stopVoices();
    await Promise.all(Object.keys(CUES).map(k=>a.play(k)));
    check(a.voices.size<=AUDIO_LIMITS.voices&&a.pending.size<=AUDIO_LIMITS.pending,'voice budget');
    a.setPreferences({effects:0});check(!a.voices.size&&!a.uiVoices.size,'mute');
    return {real,cues,peak,selections,decoded,signal,diagnostics:a.diagnostics};
  },orders);
  assert.deepEqual(errors,[]);
  await writeFile(new URL('check.json',out),JSON.stringify({controls,attempts,...result},null,2));
  console.log('PASS cue routing, real PCM, scene timing, cache and mute',result.decoded,result.cues);
} catch(e){
  await page.screenshot({path:fileURLToPath(new URL('field-failure.jpg',out))});
  console.error(errors,await page.evaluate(()=>({selection:window.__civ?.selection,audio:window.__civ?.audio.diagnostics,
    played:window.played,attempts:window.audioAttempts,toast:document.querySelector('#toast')?.textContent})));
  throw e;
}finally{await browser.close();host.server.closeAllConnections();await new Promise(resolve=>host.server.close(resolve));}
