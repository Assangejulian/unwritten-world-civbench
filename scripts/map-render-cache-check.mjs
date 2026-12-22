// Run in either tree: RENDER_ROOT=/path/to/baseline node scripts/map-render-cache-check.mjs --baseline
import assert from 'node:assert/strict';
import {registerHooks} from 'node:module';
import {join,resolve} from 'node:path';
import {pathToFileURL} from 'node:url';
const root=process.env.RENDER_ROOT||resolve(import.meta.dirname,'..');
const file=f=>pathToFileURL(join(root,f)).href;
registerHooks({resolve(spec,context,next){return next(/^\/[a-z-]+\.mjs$/.test(spec)?file('src'+spec):spec,context);}});
const ctx=new Proxy({}, {get:(_,key)=>key==="createLinearGradient"||key==="createRadialGradient"?()=>({addColorStop(){}}):key==="createImageData"?(w,h)=>({data:new Uint8ClampedArray(w*h*4)}):key==="getImageData"?(_x,_y,w,h)=>({data:new Uint8ClampedArray(w*h*4)}):key==='then'?undefined:()=>{}});
const canvas=()=>({width:300,height:150,getContext:()=>ctx});
globalThis.Path2D=class {};
globalThis.document={hidden:false,documentElement:{classList:{contains:()=>false}},createElement:canvas,getElementById:()=>null,querySelector:()=>null};
const {createGame,addUnit,foundCity,refreshVisibility,snapshot}=await import(file('src/engine.mjs'));
const {MapRenderer}=await import(file('web/map3d.js'));
const {SpectatorMotion}=await import(file("web/spectator-motion.js"));
const base=process.argv.includes('--baseline');
if(!base){
  const {strikeArc}=await import(file('web/strike-lens.js'));
  for(const [source,target,period,x] of [[480,30,0,480],[30,480,0,30],[990,80,1000,-10],[80,990,1000,1080]]){
    const arc=strikeArc({x:source,y:200},{x:target,y:220},period);
    const start=arc.point(0),end=arc.point(1);
    assert.deepEqual([start.x,start.y,end.x,end.y],[x,200,target,220]);
    assert(arc.point(.5).y<200);
    assert.equal(start.angle,-Math.PI/2);
    for(const f of [.01,.25,.5,.75,1])assert(Math.cos(arc.point(f).angle)*(target-x)>0);
  }
  console.log('PASS strike heading and shortest path across both map seams');

  // Exercise the renderer with public foreign route snapshots and an own route.
  const tile={id:0,terrain:'coast',visible:true},ships=[];
  const map={tiles:[tile]},players=[{era:3},{era:4},{techs:['steam']},{}];
  const merchants={time:0,reduced:true,zoom:1,width:100,height:100,visibleCopies:[0],
    game:{players,map,routes:[{id:1,owner:0,path:[0,0]}],
      tradeRoutes:[1,2,3].map(owner=>({id:owner+1,owner,currentTile:0,foreign:true}))},
    tileAtWorld:()=>tile,position:()=>({x:0,y:0}),project:()=>({x:0,y:0}),
    projectGround:()=>({}),surfaceHeight:()=>0,
    civilians:{place(...args){ships.push(args.at(-1).transport);return true;}}};
  MapRenderer.prototype.drawTraders.call(merchants,ctx);
  assert.deepEqual(ships,['wood','cargo','cargo','wood']);
  tile.visible=false;ships.length=0;
  MapRenderer.prototype.drawTraders.call(merchants,ctx);
  assert.deepEqual(ships,[]);
  console.log('PASS merchant ships follow the route owner and respect fog of war');
}
const g=createGame({seed:'MAP-RENDER-CACHE-CHECK',playMode:'turns',size:'small',players:2,barbarians:false,climateEnabled:false,naturalWondersEnabled:false,wrapX:true});
g.cities=[];g.units=[];g.cityStates={version:1,states:[],seeded:true};
for(const t of g.map.tiles)Object.assign(t,{terrain:'grass',feature:null,hill:false,cityId:null,district:null,construction:null,owner:null,resource:null,improvement:null,river:false,riverEdges:[],fort:null,cityState:null,cityStateTerritory:null,railroad:false,tunnel:false,road:false});
const id=(x,y)=>y*g.map.width+x;
const town=(i,x,y)=>foundCity(g,g.players[i],addUnit(g,i,'settler',id(x,y)));
const home=town(0,15,15),remote=town(1,54,33);refreshVisibility(g);
if(!base){
  const {stageStrike,dustOnset}=await import(file('web/nuke-fx.js'));
  const {NUCLEAR_FLIGHT_SECONDS}=await import(file('src/rules.mjs'));
  const tile=remote.tile,target={tile},before={map:g.map,cities:[{...remote,population:14,hp:200}],units:[{id:51,tile}]};
  const after={map:g.map,cities:[{...remote,population:7,hp:50}],units:[]};
  for(const item of ['atomicbomb','hydrogenbomb']){
    const r={},events=[{id:89,kind:'nuke',item,target}],impact=NUCLEAR_FLIGHT_SECONDS;
    const tick=(t,pending=[])=>stageStrike(r,after,before,pending,new Map(),t,impact,false);
    const launch=tick(0,events);
    assert.equal(launch.units[0]?.strikeEcho,true);
    assert.equal(launch.cities[0].population,14);
    assert.equal(tick(impact).units.length,0);
    const end=impact+dustOnset(item);
    assert.equal(tick(end-.01).cities[0].hp,200);
    assert.equal(tick(end),after);
    assert.equal(r.strikeState,null);
    assert.equal(after.cities[0].hp,50);
  }
  console.log('PASS city damage at the first dust front for both devices');
}
const rail=id(19,16),railNeighbor=id(20,16),tunnel=id(21,16),wet=id(20,17);
g.map.tiles[rail].road=true;Object.assign(g.map.tiles[railNeighbor],{road:true,railroad:true});g.map.tiles[tunnel].terrain='mountain';
const initial=snapshot(g,-1,{manualOptionsOnly:true});
if(!base){
  const {tileInStaticCache,cityStructurePopulation}=await import(file('web/map-render-cache.js'));
  const cached={position:t=>({x:t.x,y:0}),heightAt:()=>0,width:1280,height:720,zoom:2,
    cameraBounds:{period:1000},staticLayers:new Map([[1,{ready:true,pad:128,cam:{x:1000,y:0}}]])};
  assert(tileInStaticCache(cached,{x:400},.6,.8),'camera padding must still invalidate wrapped cached banners');
  assert(!tileInStaticCache(cached,{x:520},.6,.8),'banner too far outside every cache');
  assert(!tileInStaticCache(cached,{x:100,hidden:true},.6,.8),'no unseen city labels');
  assert.notEqual(cityStructurePopulation({population:1},false),cityStructurePopulation({population:2},false));
  assert.equal(cityStructurePopulation({population:12},false),cityStructurePopulation({population:13},false));
}
const counts={marks:0,structures:0,static:0,world:0,depth:0};
const r=Object.create(MapRenderer.prototype);
Object.assign(r,{gpu:{shadowMap:{}},ctx,width:1280,height:720,dpr:1,time:10,reduced:true,cam:{x:0,y:0},zoom:1.98,keys:new Set(),pointers:new Map(),orders:[],visibleCopies:[0],
  hovered:null,selected:null,showBorders:true,showResources:true,terrainTexture:{version:1},biomeTexture:{version:1},waterTexture:{version:1},waterReady:true,
  mapFx:{water:2,contact:2,panScale:1,lighting:1},structureGroup:{children:[]},borderGroup:{},resourceGroup:{children:[]},terrainGroup:{children:[]},worldCopies:new Map(),modernizationReady:true,
  cornerVertices:new Map(),fogRanges:new Map(),spectatorMotion:new SpectatorMotion(),unitJourneys:new Map(),unitTurns:new Map(),unitFacings:new Map(),animations:new Map(),groundMarksCanvas:canvas(),effects:[],unitSprites:{painted:{ensure(){}}},
  contactPass:{captureGround(){counts.depth++;},render(){counts.world++;},setGroundMarks(){counts.marks++;},setGroundMarksTransform(){},setMoving(){}},
  worldSprites:{begin(){},end(){},clear(){}},unitShadows:{begin(){},end(){}},civilians:{begin(){},end(){}},
  updateTerrain(){},buildStructures(){counts.structures++;},buildResources(){},buildBorders(){},
  buildMinimap(){},updateCamera(){},updateLightingBake(){},syncWorldCopies(){},cullScenery(){},drawStaticOverlay(){counts.static++;},drawLensOverlay(){},drawPlanning(){},
  drawUnits(){},drawActionEffects(){},drawOrderPreview(){},drawRouteOverlay(){},drawRouteDots(){},drawTraders(){},drawUnitBadges(){},drawUnitLabels(){},drawMinimap(){},
  syncPanResolution(){},flushVisibleTerrain(){},
});
Object.defineProperty(r,'chartInsets',{value:{top:0,bottom:0}});
r.setSimulationState({mode:'turns',autonomous:true,running:false,presentationPaused:true,time:0});
const tick=(d=.1)=>{r.time+=d;r.render();};
const withTile=(id,p)=>{const tiles=r.game.map.tiles.slice();tiles[id]={...tiles[id],...p};return {...r.game,map:{...r.game.map,tiles}};};
const withCity=(id,p)=>({...r.game,cities:r.game.cities.map(c=>c.id===id?{...c,...p}:c)});
const capture=fn=>{const prev={...counts};fn();return Object.fromEntries(Object.keys(prev).map(k=>[k,counts[k]-prev[k]]));};
r.setState(initial);r.targetCam=null;r.zoom=1.98;tick();
const report={};
report.treasury=capture(()=>{for(let i=0;i<8;i++){
 const s=r.game;r.setState({...s,players:s.players.map((p,i)=>i?p:{...p,gold:p.gold+1})});tick();
}});
assert.equal(report.treasury.marks,base?8:0);
assert.equal(report.treasury.static,0);
assert(!r.inView(r.game.map.tiles[remote.tile],400));
report.offscreenGrowth=capture(()=>{r.setState(withCity(remote.id,{population:3}));tick();});
assert.equal(report.offscreenGrowth.structures,base?1:0);
assert.equal(report.offscreenGrowth.static,base?1:0);
report.visibleGrowth=capture(()=>{r.setState(withCity(home.id,{population:3}));tick();});
assert.equal(report.visibleGrowth.structures,base?1:0);
assert.equal(report.visibleGrowth.static,1);
if(!base){
  // Only a new painted condition should rebuild all the static structure meshes.
  const hp=n=>capture(()=>{r.setState(withCity(home.id,{hp:n}));tick();}).structures;
  assert.deepEqual([hp(190),hp(160),hp(159),hp(128),hp(80),hp(79),hp(50),hp(160)],[0,0,1,0,0,1,0,1]);
}
report.railroad=capture(()=>{r.setState(withTile(rail,{railroad:true}));tick();});
assert.equal(report.railroad.structures,base?0:1);
report.tunnel=capture(()=>{r.setState(withTile(tunnel,{tunnel:true}));tick();});
assert.equal(report.tunnel.structures,base?0:1);
report.tunnelPillaged=capture(()=>{r.setState(withTile(tunnel,{tunnel:false}));tick();});
assert.equal(report.tunnelPillaged.structures,base?0:1);

r.setMapLens('opinion');tick();
report.opinionLens=capture(()=>{r.setState({...r.game,opinion:[{city:home.id,own:1,foreign:3,net:-2}]});tick();});
assert.equal(report.opinionLens.marks,1);
r.setMapLens('none');tick();
const fog=r.fogRevision||0;
report.fog=capture(()=>{r.setState(withTile(rail,{visible:false}));tick();});
assert.equal(r.game.map.tiles[rail].visible,false);assert.equal(r.fogRevision,fog+1);assert.equal(report.fog.marks,1);
const frameSecond=()=>{r.lastRiverFrame=r.time;const t=r.time;return capture(()=>{for(let i=1;i<=60;i++){r.time=t+i/60;r.render();}});};
r.reduced=false;
report.inlandIdle=frameSecond();
assert.equal(report.inlandIdle.world,base?20:0,JSON.stringify(report));
if(!base){
  // Meadow animation must never invalidate the HUD or wake a paused match.
  Object.assign(r.mapFx,{blend:2,detail:1});
  assert.equal(frameSecond().world,0);
  r.setSimulationState({mode:'turns',autonomous:true,running:true,presentationPaused:false,time:0});
  tick();
  report.meadowIdle=frameSecond();
  assert.equal(report.meadowIdle.world,20);
  assert.equal(report.meadowIdle.static,0);
  assert.equal(report.meadowIdle.marks,0);
  assert.equal(r.waterNearCamera(),false,'a meadow is still dry land');
  r.reduced=true;
  assert.equal(frameSecond().world,0);
  r.reduced=false;
  r.mapFx.detail=0;
  assert.equal(frameSecond().world,0);
  r.mapFx.detail=1;
  r.setSimulationState({mode:'turns',autonomous:true,running:false,presentationPaused:true,time:0});
  tick();
}
r.setState(withTile(wet,{terrain:'coast'}));tick();
report.coastalIdle=frameSecond();
assert.equal(report.coastalIdle.world,20);
r.setState(withTile(wet,{terrain:'grass',river:true,riverEdges:[2]}));tick();
report.riverIdle=frameSecond();
assert.equal(report.riverIdle.world,20);
console.log(JSON.stringify({base,report},null,2));
