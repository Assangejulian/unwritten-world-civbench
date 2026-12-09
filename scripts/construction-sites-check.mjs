// Player command/serialization regressions; no browser, external service or real saves.
import test from 'node:test';
import assert from 'node:assert/strict';
import * as E from '../src/engine.mjs';
import {field} from './imperial-fixture.mjs';
import {neighbors} from '../src/world.mjs';
import {GameSimulation} from '../src/turns.mjs';
import {PRODUCTION} from '../src/rules.mjs';

function setup(){
  const f=field(),{g,p,q,home}=f;
  p.techs.push('astrology','mining','masonry','pottery','writing');
  const plots=neighbors(g.map,g.map.tiles[home.tile]);for(const t of plots)Object.assign(t,{terrain:'desert',hill:false,feature:null,resource:null,owner:p.id});
  const [first,second,empty,protectedPlot]=plots;first.resource='wheat';second.resource='stone';protectedPlot.resource='oil';
  E.refreshVisibility(g);return {...f,first,second,empty,protectedPlot,sim:new GameSimulation(g)};
}
const site=(g,view,id)=>E.snapshot(g,view).map.tiles[id].construction;
const opts=(g,p,c,item)=>E.productionOptions(g,p,c,{allSites:true}).filter(o=>o.item===item);
const action=(c,item,tile,extra)=>({type:'produce',city:c.id,item,...(tile!=null?{tile}:{}),...extra});
const restored=g=>E.restore(E.serialize(g));
const next=(g,c)=>{c.production.progress=c.production.cost;E.finishTurn(g,{actions:false});};

for(const item of ['holy','pyramids'])test(item+': only explicit, matching consent can start; stages persist, then yield to finished structure',()=>{
  const {g,p,q,home:c,first:t,empty,sim}=setup(),id=t.id;
  sim.command(p,action(c,'scout'));c.production.progress=9;
  assert.equal(opts(g,p,c,item).find(o=>o.tile===id)?.clearResource,'wheat');
  const before=c.production;for(const extra of [{},{clearResource:'stone'},{clearResource:true}])assert.throws(()=>sim.command(p,action(c,item,id,extra)),/确认选址/);
  assert.equal(c.production,before);assert.equal(t.resource,'wheat');assert.equal(site(g,p.id,id),undefined);assert.equal(c.partialProduction,undefined);
  const [gold,prod]=[p.gold,c.storedProduction];sim.command(p,action(c,item,id,{clearResource:'wheat'}));
  assert.equal(t.resource,null);assert.equal(p.gold,gold);assert.equal(c.production.progress,prod);
  assert.deepEqual(site(g,p.id,id),{item,kind:PRODUCTION[item].kind,stage:'started',city:c.id});
  assert.equal(site(g,q.id,id),undefined);assert.equal(site(g,-1,id).item,item);
  assert.equal(g.events.filter(e=>e.text.includes('移除了小麦')).length,1);
  assert.equal(E.snapshot(g,q.id).events.some(e=>e.text.includes('移除了小麦')),false);
  assert.equal(c.partialProduction['scout:'],9);
  c.production.progress=c.production.cost*.36;
  const loaded=restored(g),lp=loaded.players[p.id],lc=loaded.cities.find(v=>v.id===c.id);
  assert.equal(loaded.map.tiles[id].resource,null);assert.equal(site(loaded,lp.id,id).stage,'building');
  assert.equal(lc.production.progress,c.production.progress);
  E.applyAction(loaded,lp,action(lc,'scout'));assert.equal(site(loaded,lp.id,id),undefined);assert.equal(lc.production.progress,9);
  E.applyAction(loaded,lp,action(lc,item,id));assert.equal(lc.production.progress,c.production.progress);
  next(loaded,lc);assert.equal(loaded.map.tiles[id].district.item,item);assert.equal(site(loaded,lp.id,id),undefined);
  assert.equal(loaded.map.tiles[empty.id].district,null);
});
test('empty sites stay one-click; revealed strategic/luxury deposits blocked; unrevealed resources look empty and survive',()=>{
  const {g,p,home:c,empty:t,protectedPlot:u,second}=setup();second.resource='gold';
  const quote=opts(g,p,c,'holy');
  assert.equal(quote.find(o=>o.tile===t.id)?.clearResource,undefined);
  assert(quote.some(o=>o.tile===u.id&&!o.clearResource));assert.equal(E.snapshot(g,p.id).map.tiles[u.id].resource,null);
  assert(!quote.some(o=>o.tile===second.id));assert.throws(()=>E.applyAction(g,p,action(c,'holy',second.id,{clearResource:'gold'})),/无法生产/);
  E.applyAction(g,p,action(c,'holy',u.id));assert.equal(u.resource,'oil');p.techs.push('combustion');
  assert.equal(site(g,p.id,u.id).item,'holy');E.applyAction(g,p,action(c,'scout'));assert(!opts(g,p,c,'holy').some(o=>o.tile===u.id));
  E.applyAction(g,p,action(c,'holy',t.id));assert.equal(site(g,p.id,t.id).stage,'started');assert.equal(u.resource,'oil');
});
test('queued clearance is only a quote: dequeue is harmless; load then promotion clears exactly once',()=>{
  const {g,p,home:c,second:t}=setup();E.applyAction(g,p,action(c,'scout'));
  const queued=action(c,'pyramids',t.id,{queue:true,clearResource:'stone'});
  E.applyAction(g,p,queued);assert.equal(t.resource,'stone');assert.equal(site(g,p.id,t.id),undefined);
  E.applyAction(g,p,{type:'dequeue',city:c.id,index:0});assert.equal(t.resource,'stone');
  E.applyAction(g,p,queued);
  const l=restored(g),lc=l.cities.find(k=>k.id===c.id);assert.equal(lc.productionQueue.items[0].clearResource,'stone');next(l,lc);
  assert.equal(lc.production.item,'pyramids');assert.equal(l.map.tiles[t.id].resource,null);assert.equal(site(l,p.id,t.id).item,'pyramids');
  assert.equal(l.events.filter(e=>e.text.includes('移除了石材')).length,1);
});
test('changed target, lost tile, duplicate consent, old unconfirmed queue: no resource destruction and no invalid foundation',()=>{
 for(const change of ['replaced','gone','foreign','missing']){
  const {g,p,q,home:c,first:t}=setup();E.applyAction(g,p,action(c,'scout'));E.applyAction(g,p,action(c,'holy',t.id,{queue:true,clearResource:'wheat'}));
  if(change==='replaced')t.resource='stone';if(change==='gone')t.resource=null;if(change==='foreign')t.owner=q.id;
  if(change==='missing')delete c.productionQueue.items[0].clearResource;
  const expected=t.resource,l=change==='foreign'?g:restored(g),lc=l.cities.find(k=>k.id===c.id);next(l,lc);
  assert.notEqual(lc.production?.item,'holy',change);assert.equal(l.map.tiles[t.id].resource,expected);assert.equal(site(l,p.id,t.id),undefined);
 }
 const {g,p,home:c,first}=setup();E.applyAction(g,p,action(c,'holy',first.id,{clearResource:'wheat'}));
 assert.throws(()=>E.applyAction(g,p,action(c,'holy',first.id,{clearResource:'wheat'})),/不需要/);assert.equal(c.production.item,'holy');
 assert.throws(()=>E.applyAction(g,p,action(c,'scout',null,{clearResource:'wheat'})),/不需要/);assert.equal(c.production.item,'holy');
 g.winner={player:p.id,type:'science',turn:g.turn};assert.equal(site(g,p.id,first.id),undefined);
});
test('the external action catalogue and all quoted player commands preserve the required resource key',async()=>{
 const {cleanActions}=await import('../src/environment/projection.mjs'),{actionSpec}=await import('../src/environment/catalog.mjs');
 const {g,p,home:c}=setup();assert(actionSpec('produce').fields.includes('clearResource'));
 // Give every candidate the same known bonus, so both native shortlist and supplemental menu have a removable target.
 for(const t of neighbors(g.map,g.map.tiles[c.tile]))t.resource='stone';E.refreshVisibility(g);
 const offered=cleanActions(g,p).filter(a=>a.item==='holy'&&a.type==='produce');assert(offered.length>0);
 assert(offered.every(a=>a.clearResource==='stone'));const {preview,...cmd}=offered[0];
 E.applyAction(g,p,cmd);assert.equal(g.map.tiles[cmd.tile].resource,null);assert.equal(site(g,p.id,cmd.tile).item,'holy');
});
test('wrapped neighbour renders only once, is not visible in remembered/discovered fog, and never becomes an obstacle',()=>{
 const {g,p,q}=setup();g.map.wrapX=true;
 const homeTile=g.map.tiles[12*g.map.width],siteTile=g.map.tiles[12*g.map.width+g.map.width-1];
 const c=E.foundCity(g,p,E.addUnit(g,p.id,'settler',homeTile.id));
 Object.assign(siteTile,{terrain:'grass',owner:p.id,territoryCity:c.id,resource:'deer',cityId:null,feature:null,improvement:null});
 E.refreshVisibility(g);assert(opts(g,p,c,'holy').some(row=>row.tile===siteTile.id));
 E.applyAction(g,p,action(c,'holy',siteTile.id,{clearResource:'deer'}));
 assert.equal(E.snapshot(g,p.id).map.tiles.filter(t=>t.construction?.city===c.id).length,1);
 q.explored=[...new Set([...q.explored,siteTile.id])];q.knownTiles[siteTile.id]={...siteTile};q.visible=q.visible.filter(i=>i!==siteTile.id);
 assert.equal(site(g,q.id,siteTile.id),undefined);
 const u=E.addUnit(g,p.id,'warrior',homeTile.id);assert(E.reachable(g,p,u).some(row=>row.tile===siteTile.id));
 assert.equal(g.map.tiles[siteTile.id].district,null);
});

test('a quoted future queue slot cannot turn into immediate resource removal if the city became idle',()=>{
 const {g,p,home:c,first:t}=setup();assert.equal(c.production,null);
 assert.throws(()=>E.applyAction(g,p,action(c,'holy',t.id,{queue:true,clearResource:'wheat'})),/已空闲/);
 assert.equal(t.resource,'wheat');assert.equal(c.production,null);assert.equal(site(g,p.id,t.id),undefined);
 E.applyAction(g,p,action(c,'holy',t.id,{clearResource:'wheat'}));assert.equal(t.resource,null);
});
