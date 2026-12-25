import assert from 'node:assert/strict';
import * as E from '../src/engine.mjs';
import {unitRoute} from '../src/player-planning.mjs';
import {GameSimulation} from '../src/turns.mjs';
import {assignController} from '../src/environment/controllers.mjs';
import {beginWar} from '../src/warfare.mjs';
import {field} from './imperial-fixture.mjs';
// Backend checks also run in a source-only port before the presentation is combined.
const frontend=process.argv.includes('--backend-only')?null:await import('../web/march-presentation.js');
const ownerReceipt=(before,after,owner,tile)=>(after.events||[]).find(e=>e.id>(before.events[0]?.id||0)&&e.player===owner&&e.tile===tile&&e.marchStopped);

function fixture(type='warrior',terrain={}){
 const f=field(),{g,p,q,z,tile}=f;assignController(p,'human');assignController(q,'inactive');assignController(z,'inactive');
 for(const t of g.map.tiles)Object.assign(t,terrain);
 const u=E.addUnit(g,p.id,type,tile(8,8).id);
 for(let x=8;x<=17;x++){u.tile=tile(x,8).id;E.refreshVisibility(g);}u.tile=tile(8,8).id;E.refreshVisibility(g);
 const sim=new GameSimulation(g);return {...f,u,sim,to:tile(15,8).id};
}
const pass=(s)=>console.log('PASS '+s);
for(const [type,stance] of [['scout','sleep'],['builder','sleep'],['scout','alert']]){
 const {g,p,u,sim,tile}=fixture(type);
 const issue=type=>sim.command(p,{type,unit:u.id});
 issue(stance);issue('wake');
 assert.equal(u.moves,0);assert(u.acted,'Same-turn wake cannot refund movement');
 await sim.endTurn(p.id);issue(stance);
 await sim.endTurn(p.id);await sim.endTurn(p.id);
 assert.equal(u.stance,stance);assert(u.acted);
 const copy=E.restore(E.serialize(g)),loaded=new GameSimulation(copy);
 const actor=copy.units.find(v=>v.id===u.id);
 loaded.command(copy.players[p.id],{type:'wake',unit:u.id});
 assert.equal(actor.moves,E.movementAllowance(copy,actor));assert(!actor.acted);
 loaded.dispose();
 issue('wake');const allowance=E.movementAllowance(g,u);
 assert.equal(u.moves,allowance);assert(!u.acted);
 sim.command(p,{type:'move',unit:u.id,tile:tile(9,8).id});
 issue('wake');assert.equal(u.moves,allowance-1);
 sim.dispose();pass(type+' '+stance+' preserves fresh movement after waiting and reloading');
}
for(const [terrain,steps,left] of [[{},3,0],[{feature:'forest'},1,1],[{hill:true},1,1],[{road:true},5,0]]){
 const {g,p,u,sim,tile}=fixture('scout',terrain);
 const end=tile(17,8).id,route=unitRoute(g,p,u,end);
 assert.equal(route.arrivals.filter(v=>v===1).length-1,steps);
 if(left){
  assert.deepEqual(route.budgetStop,{remaining:1,cost:2});
  if(frontend)assert.match(frontend.marchHint(route),/本回合余 1，下一格需 2 移动力/);
 }else assert.equal(route.budgetStop,undefined);
 sim.command(p,{type:'route',unit:u.id,tile:end});
 assert.equal(u.tile,tile(8+steps,8).id);assert.equal(u.moves,left);
 await sim.endTurn(p.id);
 assert.equal(u.tile,tile(Math.min(17,8+steps*2),8).id);
 assert(Math.abs(u.moves-(steps===5 ? 0.6 : left))<1e-9);
 if(left){
  const remaining=E.reachable(g,p,u);
  assert(!remaining.length);assert(!u.acted);
 }
 sim.dispose();pass('scout continuous march '+JSON.stringify(terrain)+' follows terrain costs and preview across turns');
}
{
 const {g,p,u,sim,tile}=fixture('scout',{road:true,railroad:true});
 const end=tile(17,8).id;
 sim.command(p,{type:'route',unit:u.id,tile:end});
 assert.equal(u.tile,end);assert.equal(u.moves,.75);assert.equal(u.moveOrder,undefined);
 sim.dispose();pass('railway march keeps fractional movement on arrival');
}
{
 const {g,p,u,sim,to}=fixture(),start=u.tile,initial=unitRoute(g,p,u,to),r=g.turn;assert(initial.turns>2);const initialCountdown=frontend?.marchStops(initial).at(-1)?.remaining;if(frontend)assert.equal(initialCountdown,initial.turns-1);
 sim.command(p,{type:'route',unit:u.id,tile:to});assert.notEqual(u.tile,start);assert.equal(u.tile,initial.path.filter((_,i)=>initial.arrivals[i]===1).at(-1));assert.equal(g.turn,r);
 let turns=1;while(u.moveOrder&&turns<=6){await sim.endTurn(p.id);turns++;const cells=initial.path.filter((_,i)=>initial.arrivals[i]===turns);if(cells.length)assert.equal(u.tile,cells.at(-1));if(frontend&&u.moveOrder){const live=unitRoute(g,p,u,to);assert.equal(frontend.marchStops(live).at(-1)?.remaining,initialCountdown-(g.turn-r),'recomputed labels count down with real End Turn');}}
 assert.equal(u.tile,to);assert.equal(g.turn,r+initial.turns-1);assert.equal(u.moveOrder,undefined);sim.dispose();pass('one order, real serial turns follow preview until arrival');
}
{
 const {g,p,u,sim}=fixture();
 const order={type:'recover',unit:u.id};
 assert.throws(()=>sim.command(p,order));
 u.hp=60;sim.command(p,order);
 assert.equal(u.stance,'recover');assert(u.fortified&&u.acted);
 const saved=E.restore(E.serialize(g));assert.equal(saved.units.find(v=>v.id===u.id).stance,'recover');
 await sim.endTurn(p.id);
 assert(u.hp>60&&u.hp<100&&u.acted&&!u.moves);
 // An isolated fortified unit can recover just one HP per turn under supply rules.
 const missing=100-u.hp;
 for(let i=0;i<missing&&u.stance;i++){
  const before=u.hp;await sim.endTurn(p.id);
  assert(u.hp>before,'fortified recovery must make progress even without supply');
  if(u.hp<100)assert(u.stance==='recover'&&u.acted&&!u.moves);
 }
 assert.equal(u.hp,100);assert.equal(u.stance,undefined);assert(!u.acted&&u.moves>0);
 u.hp=35;sim.command(p,order);sim.command(p,{type:'wake',unit:u.id});
 assert(!u.stance&&u.acted&&!u.moves);await sim.endTurn(p.id);assert(!u.acted);
 sim.dispose();pass('recover persists until full HP and supports manual wake without extra moves');
}
for(const stance of ['sleep','alert']){
 const {g,p,u,sim,to}=fixture(),spot=u.tile;sim.command(p,{type:stance,unit:u.id});assert.equal(u.moves,0);sim.command(p,{type:'route',unit:u.id,tile:to});assert.equal(u.stance,undefined);assert.equal(u.tile,spot);assert.equal(u.moves,0);assert.equal(u.acted,true);assert.equal(g.turn,1);
 await sim.endTurn(p.id);assert.notEqual(u.tile,spot);assert.equal(g.turn,2);const copy=E.restore(E.serialize(g)),v=copy.units.find(v=>v.id===u.id);assert.equal(v.tile,u.tile);assert.equal(v.moves,u.moves);assert.deepEqual(v.moveOrder,u.moveOrder);sim.dispose();pass(stance+' replaced without move refund; resumes next turn and survives save');
}
{
 const {g,p,u,sim,to,tile}=fixture();sim.command(p,{type:'route',unit:u.id,tile:to});const stopped=u.tile,remaining=u.moves;assert.equal(remaining,0);
 assert.throws(()=>sim.command(p,{type:'route',unit:u.id,tile:-7}));assert.equal(u.moveOrder.destination,to);
 sim.command(p,{type:'route',unit:u.id,tile:tile(8,8).id});assert.equal(u.tile,stopped);assert.equal(u.moves,remaining);assert.equal(g.turn,1);
 sim.command(p,{type:'cancelRoute',unit:u.id});await sim.endTurn(p.id);assert.equal(u.tile,stopped);assert.equal(u.moveOrder,undefined);sim.dispose();pass('valid replacement and cancel while spent, invalid replacement preserves old order');
}
{
 const {g,p,q,u,sim,to,tile}=fixture();const before=E.snapshot(g,p.id),start=u.tile;beginWar(g,p,q,E.event);
 const enemy=E.addUnit(g,q.id,'warrior',tile(8,9).id);E.refreshVisibility(g);assert(p.visible.includes(enemy.tile));const warning=unitRoute(g,p,u,to);assert.equal(warning.nearbyHostile,true);if(frontend){assert.match(frontend.marchHint(warning),/按当前敌情/);assert.deepEqual(frontend.marchStops(warning),[]);}sim.command(p,{type:'route',unit:u.id,tile:to});
 assert.equal(u.tile,start);assert.equal(u.moveOrder,undefined);const after=E.snapshot(g,p.id),halt=ownerReceipt(before,after,p.id,u.tile);assert.match(halt.text,/敌军/);if(frontend){assert.equal(frontend.markMarchStop(before,after,p.id,u.tile)?.id,halt.id);assert.equal(frontend.markMarchStop(before,after,q.id,u.tile),null);}sim.dispose();pass('visible hostile stops safely; receipt uses new owner event, not false success');
}
{
 const {g,p,q,u,sim,to,tile}=fixture();const unobserved=tile(29,16).id;assert(!p.explored.includes(unobserved));assert.equal(unitRoute(g,p,u,unobserved),null);
 const old=unitRoute(g,p,u,to);assert(!p.visible.includes(to));const enemy=E.addUnit(g,q.id,'warrior',to);g.map.tiles[to].terrain='mountain';
 assert.deepEqual(unitRoute(g,p,u,to),old);assert(!E.snapshot(g,p.id).units.some(v=>v.id===enemy.id));sim.dispose();pass('unexplored has no route; invisible changes or occupants do not alter remembered preview');
}
{
 const {g,p,u,sim,to,tile}=fixture();sim.command(p,{type:'route',unit:u.id,tile:to});const stop=u.tile;const blocked=tile(12,8).id;E.addUnit(g,p.id,'warrior',blocked);E.refreshVisibility(g);await sim.endTurn(p.id);assert.notEqual(u.tile,blocked);assert(u.moveOrder||u.tile===to||g.events.some(e=>e.marchStopped));assert(g.turn===2);sim.dispose();pass('changed known occupancy may re-plan but does not enter occupied tile or advance extra turns');
}
{
 const {g,p,u,sim,to}=fixture();sim.command(p,{type:'route',unit:u.id,tile:to});const before=E.snapshot(g,p.id),stop=u.tile;
 E.addUnit(g,p.id,'warrior',to);E.refreshVisibility(g);await sim.endTurn(p.id);assert.equal(u.moveOrder,undefined);assert.equal(u.tile,stop);const after=E.snapshot(g,p.id),halt=ownerReceipt(before,after,p.id,stop);assert.match(halt.text,/无通路/);if(frontend)assert.equal(frontend.markMarchStop(before,after,p.id,stop)?.id,halt.id);sim.dispose();pass('occupied destination stops and names the public known-route failure at next turn');
}
{
 const {g,p,u,sim}=fixture(),start=u.tile;
 sim.command(p,{type:'explore',unit:u.id});assert.equal(u.stance,'explore');
 const save=JSON.parse(E.serialize(g)),copy=save.units.find(v=>v.id===u.id);
 // Valid form generated before the earlier wake command stopped deleting just the stance.
 const possible=E.reachable(g,p,u).map(v=>v.tile).find(t=>t!==u.tile)??start;
 copy.moveOrder={destination:possible,issuedTurn:g.turn,explore:true};delete copy.stance;
 assert.equal(E.restore(JSON.stringify(save)).units.find(v=>v.id===u.id).moveOrder,undefined);
 u.moveOrder={...copy.moveOrder};sim.command(p,{type:'wake',unit:u.id});
 const at=u.tile;await sim.endTurn(p.id);assert.equal(u.tile,at);assert.equal(u.moveOrder,undefined);assert.equal(u.stance,undefined);
 sim.dispose();pass('waking and restoring cannot revive an abandoned auto-exploration route');
}
if(frontend){
 const {paintMoveCell,paintMarch,marchStops,drawMarchBadges,marchHint,marchArrivalText,remainingMarchTurns}=frontend,{PlayerPlanning}=await import('../web/player-planning.js');
 {
 let resolve;const req=new Promise(r=>resolve=r),renderer={dirty:false},s={game:{id:'a',turn:7,players:[{manual:true}],units:[{id:9,owner:0,tile:7,moves:0,moveOrder:{destination:11}}]},session:{world:1,mode:'turns',revision:1},selection:{type:'unit',id:9},view:0,renderer},hints=[];
 const pp=new PlayerPlanning({state:()=>s,api:()=>req,hint:t=>hints.push(t)});pp.syncMarch();s.view=-1;pp.syncMarch();resolve({world:1,revision:1,route:{destination:11,path:[7,11],arrivals:[2,2],turns:2}});await req;await Promise.resolve();assert(!renderer.marchOrder);
 s.view=0;pp.preview({id:21,hidden:true},{label:'move',actions:[]});assert.match(hints.at(-1),/未探索/);pp.preview({id:22},{label:'move',actions:[{type:'move',tile:22,hint:{}}]});assert.match(hints.at(-1),/不显示具体路线/);assert(!renderer.orderPreview);pass('POV or hidden path cannot paint a stale/private route');
}
{
 const stages=[],calls=[],ctx=new Proxy({lineWidth:0,measureText:()=>({width:12})},{get(o,k){if(k in o)return o[k];return (...a)=>calls.push([k,...a]);},set(o,k,v){o[k]=v;return true;}});
 paintMoveCell(ctx,{terrain:'coast',hidden:true},()=>stages.push('invisible'),1);assert.deepEqual(stages,[]);paintMoveCell(ctx,{terrain:'coast'},()=>stages.push('water'),1);assert.deepEqual(stages,['water']);
 const route={path:[0,1,2,3,4,5,6,7],arrivals:[1,1,1,2,2,3,3,4],turns:4};
 const point=i=>({x:i===0?95:i*10-5,y:5});
 const labels=()=>calls.filter(c=>c[0]==='fillText').map(c=>c[1]);
 paintMarch(ctx,route,point,10,100,true);const lines=calls.filter(c=>c[0]==='lineTo');assert(lines.some(c=>c[1]===105)&&lines.some(c=>c[1]===5));
 assert.deepEqual(labels(),['1','2','3']);assert(calls.some(c=>c[0]==='setLineDash'&&!c[1].length));assert(calls.some(c=>c[0]==='setLineDash'&&c[1].length));
 const stops=marchStops(route);assert.deepEqual(stops.map(({tile,remaining,end})=>[tile,remaining,end]),[[4,1,false],[6,2,false],[7,3,true]],'endpoint of each future segment, not a label on every step');
 calls.length=0;paintMarch(ctx,route,point,99,100,false,false,true);assert.deepEqual(labels(),[],'3D paints labels in a separate layer');drawMarchBadges(ctx,stops.map(a=>({...a,...point(a.tile)})),99,true);assert.deepEqual(labels(),['1','2','3'],'2D and 3D agree independently of the world round');
 calls.length=0;paintMarch(ctx,{path:[0,1,2],arrivals:[1,1,1],turns:1},point,10);assert.deepEqual(labels(),[]);
 calls.length=0;paintMarch(ctx,{path:[0,1,2],arrivals:[2,2,3],turns:3},point,10);assert.deepEqual(labels(),['1','2'],'a currently spent unit starts at 1, not 0');
 calls.length=0;paintMarch(ctx,{...route,nearbyHostile:true},point,10);assert.deepEqual(labels(),[]);
 calls.length=0;paintMarch(ctx,route,i=>i===3?null:point(i),10);assert.deepEqual(labels(),[],'a path with unknown geometry cannot paint numbers');
 assert.deepEqual(marchStops({path:[0,1],arrivals:[1]}),[],'missing ETA is not promised');
 assert.equal(remainingMarchTurns(4),3);assert.equal(remainingMarchTurns(0),null);assert.equal(marchArrivalText(1),'本回合可到达');
 assert.equal(marchArrivalText(4),'预计 3 回合后抵达');assert.match(marchHint(route),/^预计 3 回合后抵达$/);assert.doesNotMatch(marchHint(route),/预计第/);
 pass('same countdown in both renderers; current turn, fog or known hostiles never get misleading badges');
}
}
