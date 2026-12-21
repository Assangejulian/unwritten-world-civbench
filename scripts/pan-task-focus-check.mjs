import auditBrowserRuntime from './browser-runtime.cjs';
// Pan reuse of the parchment fog sheet, and no automatic camera jump between unit tasks.
import assert from 'node:assert/strict';
import {createServer} from 'node:http';
import {createRequire} from 'node:module';
import {mkdir,readFile,writeFile} from 'node:fs/promises';
import {extname,join} from 'node:path';
import {fileURLToPath} from 'node:url';
import {PlayerTaskDock,shouldMoveCameraToTask} from '../web/player-tasks.js';

const root=fileURLToPath(new URL('..',import.meta.url));
const out=join(root,'output','pan-task-focus-20261022');
await mkdir(out,{recursive:true});
const checks=[];
const pass=name=>{checks.push(name);console.log('PASS '+name);};

const unitA={id:'unit:1',kind:'unit'},unitB={id:'unit:2',kind:'unit'},capture={id:'capture:9',kind:'capture'},production={id:'production:3',kind:'production'};
assert.equal(shouldMoveCameraToTask(null,unitA,false),true);
assert.equal(shouldMoveCameraToTask(unitA,unitB,false),false);
assert.equal(shouldMoveCameraToTask(unitA,unitA,false),false);
assert.equal(shouldMoveCameraToTask(unitA,unitB,true),true);
assert.equal(shouldMoveCameraToTask(unitA,capture,false),true);
assert.equal(shouldMoveCameraToTask(unitA,production,false),true);
assert.equal(shouldMoveCameraToTask(capture,unitB,false),false);
pass('Automatic unit tasks stay put after the first one; manual cycles and city tasks still focus');

function element(){return {hidden:false,className:'',id:'',innerHTML:'',classList:{toggle(){}},querySelector(){return null;},querySelectorAll(){return [];}};}
globalThis.document={getElementById:()=>element(),querySelector:()=>null,createElement:()=>element()};
const focused=[];
const state={game:{id:'g1',turn:4,units:[],players:[{manual:true}]},session:{role:'player',world:'w',revision:1,mode:'turns',busy:false,canEndTurn:true},view:0,selection:null,menuShown:false};
const dock=new PlayerTaskDock(element(),{state:()=>state,focusTask:task=>focused.push(task.id)});
const show=tasks=>{dock.data={active:true,tasks};dock.index=0;dock.focusCurrent();};
show([{id:'unit:1',kind:'unit',tile:1,title:'Scout'}]);
assert.deepEqual(focused,['unit:1']);
show([{id:'unit:2',kind:'unit',tile:2,title:'Warrior'}]);
assert.deepEqual(focused,['unit:1']);
state.game={...state.game,turn:5};
dock.focusCurrent();
assert.deepEqual(focused,['unit:1']);
dock.focusCurrent(true);
assert.deepEqual(focused,['unit:1','unit:2']);
show([{id:'capture:9',kind:'capture',tile:4,title:'Keep'}]);
assert.deepEqual(focused,['unit:1','unit:2','capture:9']);
show([{id:'unit:3',kind:'unit',tile:5,title:'Archer'}]);
assert.deepEqual(focused,['unit:1','unit:2','capture:9']);
dock.focusStamp='stale';dock.focusTask={id:'unit:9',kind:'unit'};dock.identity='other';
state.session={...state.session,role:'observer'};
dock.sync();
assert.equal(dock.focusTask,null);
assert.equal(dock.focusStamp,'');
pass('The task dock records the next unit without selecting it, and a view change arms the first focus again');

const requests=[];
state.session={...state.session,role:'player',busy:true};
const pending=new PlayerTaskDock(element(),{state:()=>state,api:async()=>{
 requests.push(state.session.revision);
 if(requests.length===1)throw Error('Temporary failure');
 return {game:'g1',world:'w',player:0,tasks:[]};
}});
pending.render=()=>{};
pending.sync();
state.menuShown=true;state.session.busy=false;state.session.revision++;
pending.sync();
assert.deepEqual(requests,[]);
state.menuShown=false;
pending.sync();await pending.loading;
assert.deepEqual(requests,[2],'A failed request must not immediately trigger a retry loop');
pending.sync();await pending.loading;pending.sync();
assert.deepEqual(requests,[2,2]);
assert.equal(pending.root.hidden,false);
pass('Task requests wait for a visible human turn and retry only on a later sync');

const types={'.js':'text/javascript','.mjs':'text/javascript','.html':'text/html'};
const server=createServer(async (req,res)=>{
 const url=new URL(req.url,'http://localhost');
 if(url.pathname==='/'){res.writeHead(200,{'content-type':'text/html'});res.end('<!doctype html><title>fog</title>');return;}
 const file=join(root,'web',decodeURIComponent(url.pathname));
 try{const body=await readFile(file);res.writeHead(200,{'content-type':types[extname(file)]||'application/octet-stream'});res.end(body);}
 catch{res.writeHead(404);res.end('missing');}
});
await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve));
const port=server.address().port;
const require=createRequire(import.meta.url);
const {chromium}=auditBrowserRuntime.load('playwright');
const browser=await chromium.launch({headless:true,executablePath:auditBrowserRuntime.chromiumExecutable(),args:['--use-angle=swiftshader']});
try{
 const page=await browser.newPage({viewport:{width:900,height:700}});
 const errors=[];page.on('pageerror',error=>errors.push(error.message));
 await page.goto('http://127.0.0.1:'+port+'/');
 const fog=await page.evaluate(async()=>{
  const {drawChartFog}=await import('/chart-fog.js');
  const R=35,SQ=Math.sqrt(3),SY=.6,tiles=[];
  for(let r=0;r<26;r++)for(let q=0;q<32;q++){const id=tiles.length,dist=Math.hypot(q-16,r-13);tiles.push({id,q,r,hidden:dist>=5,visible:dist<3});}
  const pos=t=>({x:R*SQ*(t.q+t.r/2)+75,y:R*1.5*t.r+90});
  const seen=[];
  const renderer={game:{id:'fog-game',map:{tiles}},width:800,height:500,zoom:1,cam:pos(tiles.find(t=>t.q===16&&t.r===13)),terrainRevision:1,renderOffset:12,visibleCopies:[0,1],cameraBounds:{period:100}};
  renderer.screen=function(t){const w=pos(t);return {x:(w.x-this.cam.x)*this.zoom+this.width/2,y:(w.y-this.cam.y)*this.zoom*SY+this.height/2};};
  renderer.viewportTiles=function(){seen.push({width:this.width,height:this.height,offset:this.renderOffset});return this.game.map.tiles;};
  renderer.fillTile=function(c,id){const t=this.game.map.tiles[id],p=this.screen(t);c.save();c.translate(p.x,p.y);c.scale(this.zoom,this.zoom*SY);c.beginPath();for(let i=0;i<6;i++){const a=(i*60-30)*Math.PI/180;(i?c.lineTo:c.moveTo).call(c,Math.cos(a)*R,Math.sin(a)*R);}c.closePath();c.fillStyle='#fff';c.fill();c.restore();};
  const canvas=document.createElement('canvas');canvas.width=renderer.width;canvas.height=renderer.height;const ctx=canvas.getContext('2d');
  const draw=()=>drawChartFog(renderer,ctx);
  const alphaAt=(x,y)=>{const d=renderer.chartFog.frame.getContext('2d').getImageData(x,y,1,1).data;return d[3];};
  draw();
  const first={builds:renderer.chartFog.builds,edge:renderer.chartFog.edgePixels,width:renderer.width,height:renderer.height,offset:renderer.renderOffset,seen:seen.slice(),center:alphaAt(200,125),corner:alphaAt(4,4)};
  const seenCount=seen.length;
  const reuseStart=performance.now();for(let i=0;i<8;i++){renderer.cam.x+=12;renderer.cam.y+=8;draw();}const reuseMs=performance.now()-reuseStart;
  const afterPan={builds:renderer.chartFog.builds,seen:seen.length,width:renderer.width,offset:renderer.renderOffset};
  renderer.zoom=1.05;draw();const mildZoom=renderer.chartFog.builds;
  renderer.zoom=1.2;draw();const hardZoom=renderer.chartFog.builds;
  renderer.cam.x+=4000;draw();const farPan=renderer.chartFog.builds;
  const rebuilt=renderer.game.map.tiles.map(t=>({...t}));rebuilt.find(t=>t.q===16&&t.r===13).hidden=true;renderer.game.map.tiles=rebuilt;draw();const revealed=renderer.chartFog.builds;
  const rebuildStart=performance.now();for(let i=0;i<4;i++){renderer.terrainRevision++;draw();}const rebuildMs=performance.now()-rebuildStart;
  renderer.cornerRevision=renderer.terrainRevision;
  const before=renderer.chartFog.builds;
  renderer.terrainRevision++;draw();
  const local=renderer.chartFog.builds-before;
  renderer.cornerRevision++;draw();
  const relief=renderer.chartFog.builds-before;
  return {first,afterPan,mildZoom,hardZoom,farPan,revealed,seenCount,reuseMs,rebuildMs,local,relief};
 });
 assert.equal(fog.first.builds,1);
 assert.ok(fog.first.edge>100, 'edge '+fog.first.edge);
 assert.equal(fog.first.width,800);
 assert.equal(fog.first.height,500);
 assert.equal(fog.first.offset,12);
 assert.ok(fog.first.seen.every(row=>row.width>800&&row.height>500));
 assert.deepEqual(fog.first.seen.map(row=>row.offset),[0,100]);
 assert.ok(fog.first.center<40, 'center alpha '+fog.first.center);
 assert.ok(fog.first.corner>200, 'corner alpha '+fog.first.corner);
 assert.equal(fog.afterPan.builds,1);
 assert.equal(fog.afterPan.seen,fog.seenCount);
 assert.equal(fog.afterPan.width,800);
 assert.equal(fog.afterPan.offset,12);
 assert.equal(fog.mildZoom,1);
 // While the camera moves a larger zoom step stretches the cached sheet (one rebuild follows at rest); a pan that
 // leaves the sheet rebuilds at once instead of painting parchment over known land (2026-12-09).
 assert.equal(fog.hardZoom,1);
 assert.equal(fog.farPan,2);
 assert.equal(fog.revealed,3);
 assert.equal(fog.local,0);
 assert.equal(fog.relief,1);
 assert.ok(fog.reuseMs*2<fog.rebuildMs, 'reuse '+fog.reuseMs+' rebuild '+fog.rebuildMs);
 assert.deepEqual(errors,[]);
 await writeFile(join(out,'fog-metrics.json'),JSON.stringify(fog,null,2));
 pass('A padded fog sheet is reused for small pans and mild zoom, then rebuilt for a large move, a zoom step, or a new visibility array');
 const chart=await page.evaluate(async()=>{
  const {drawChartFog}=await import('/chart-fog.js');
  const tiles=Array.from({length:20*20},(_,id)=>{
   const col=id%20,row=Math.floor(id/20),hidden=Math.hypot(col-10,row-10)>2.5;
   const cell={id,col,row,q:col-Math.floor(row/2),r:row,visible:!hidden,hidden};
   if(hidden)Object.defineProperty(cell,'terrain',{get(){throw Error('Hidden terrain was read by the illustration pass');}});
   else cell.terrain='coast';
   return cell;
  });
  const r={game:{id:'margin',visuals:{view:0},map:{tiles,width:20,height:20}},width:840,height:560,zoom:1,cam:{x:600,y:315},
   viewportTiles:()=>tiles,position:t=>({x:t.col*60,y:t.row*31.5}),
   fillTile(c,id){const p=this.position(tiles[id]);c.fillStyle='#fff';c.fillRect(p.x-this.cam.x+this.width/2-30,p.y-this.cam.y+this.height/2-16,60,32);}};
  const ctx=document.createElement('canvas').getContext('2d');
  drawChartFog(r,ctx);
  const before=r.chartFog.builds,ink=r.chartFog.illustrations;
  const marks=r.chartFog.legends;
  if(!marks.every(m=>m.motif<3))throw Error('A sea-only frontier received a land vignette');
  for(const a of marks)for(const b of marks){
   if(a===b)continue;
   if(Math.hypot((a.x-b.x)/510,(a.y-b.y)/368)<1)throw Error('Crowded chart');
   if(a.motif===b.motif&&Math.abs(a.x-b.x)<980&&Math.abs(a.y-b.y)<700)throw Error('Repeated local motif');
  }
  tiles[210].visible=false;
  drawChartFog(r,ctx);
  const patched=r.chartFog.builds;
  r.game.visuals.view=1;drawChartFog(r,ctx);
  return {before,patched,ink,seat:r.chartFog.builds};
 });
 assert(chart.ink>0);assert.equal(chart.patched,chart.before+1);assert.equal(chart.seat,chart.patched+1);
 pass('Chart illustrations use discovered terrain only and track in-place sight changes and player switches');
 const water=await page.evaluate(async()=>{
  const {drawChartFog}=await import('/chart-fog.js');
  const tiles=[
   {id:0,terrain:'coast',visible:true,x:-256,y:-140},
   {id:1,terrain:'coast',visible:false,x:-168,y:-140},
   {id:2,terrain:'grass',visible:true,x:-256,y:12},
   {id:3,terrain:'grass',visible:false,x:-168,y:12},
   {id:4,hidden:true,x:-68,y:-140,get terrain(){throw new Error('hidden terrain was inspected');}},
  ];
  const r={game:{id:'water-fog',map:{tiles}},width:600,height:400,zoom:1,cam:{x:0,y:0},visibleCopies:[0,1],cameraBounds:{period:280}};
  r.viewportTiles=()=>tiles;
  r.fillTile=function(ctx,id){
   const {x,y}=tiles[id];
   ctx.fillStyle='#fff';ctx.fillRect(this.width/2+x+this.renderOffset,this.height/2+y,88,135);
  };
  const sheet=document.createElement('canvas');sheet.width=r.width;sheet.height=r.height;
  drawChartFog(r,sheet.getContext('2d'));
  const ctx=r.chartFog.frame.getContext('2d',{willReadFrequently:true}),alpha=(x,y)=>ctx.getImageData(x,y,1,1).data[3];
  // Sample the same visible/remembered boundary in both cylindrical copies.
  function edge(y,copy=0){return Array.from({length:21},(_,i)=>alpha(56+i+copy*140,y));}
  return {water:edge(64),wrapped:edge(64,1),land:edge(140),unknown:alpha(138,64),landInterior:alpha(80,140)};
 });
 for(const edge of [water.water,water.land]){
  assert(edge.filter(a=>a>0&&a<138).length>=8,'memory softly grades across the sight boundary');
  assert(edge[0]<8&&edge.at(-1)>130);
  assert(edge.every((v,i)=>!i||v>=edge[i-1]),'no bright halo at the transition');
 }
 assert.deepEqual(water.water,water.wrapped,'map copies have identical transition');
 assert.equal(water.landInterior,138);
 assert.equal(water.unknown,255,'undiscovered area remains opaque');
 pass('Land and water share denser, feathered memory, including across world seams');
}finally{await browser.close();server.closeAllConnections();await new Promise(resolve=>server.close(resolve));}
await writeFile(join(out,'checks.json'),JSON.stringify({passed:true,checks,at:new Date().toISOString()},null,2));
console.log('ALL PASS');
