// Production commands and manual placement quotes. No server, user saves or AI drivers are needed.
import assert from 'node:assert/strict';
import {test} from 'node:test';
import * as E from '../src/engine.mjs';
import {neighbors} from '../src/world.mjs';
import {field} from './imperial-fixture.mjs';
import {GameSimulation} from '../src/turns.mjs';

const wonder='pyramids';
function world(){
  const f=field(),{g,p,q,home,other,tile}=f;
  const second=E.foundCity(g,p,E.addUnit(g,p.id,'settler',tile(11,6).id));
  for(const player of [p,q])player.techs.push('mining','masonry','pottery','writing');
  // Give all three cities equivalent legitimate flat desert sites; the rival is out of sight.
  for(const city of [home,second,other])for(const t of neighbors(g.map,g.map.tiles[city.tile])){
    t.terrain='desert';t.hill=false;t.feature=null;
  }
  E.refreshVisibility(g);
  return {...f,second};
}
const choices=(g,p,c,item,allSites=true)=>E.productionOptions(g,p,c,{allSites}).filter(row=>row.item===item);
function sites(g,p,c,item=wonder){const rows=choices(g,p,c,item);assert(rows.length>=2,'fixture needs two legal sites: '+item);return rows.map(row=>row.tile);}
const order=(g,p,c,item,tile,queue=false)=>E.applyAction(g,p,{type:'produce',city:c.id,item,...(tile!=null?{tile}:{}),...(queue?{queue:true}:{})});
const roundTrip=g=>E.restore(E.serialize(g));
const claim=(g,viewer,owner,item=wonder)=>E.snapshot(g,viewer).players[owner].wonderReservations?.[item];
const occupied=/\u5df2\u9884\u7559/;
const takenPlot=/\u5730\u5757.*\u5360\u7528/;

test('a running wonder locks only this empire: manual/native offers and duplicate commands agree',()=>{
  const {g,p,q,home,second,other}=world(),[a]=sites(g,p,home),[b]=sites(g,p,second),[x]=sites(g,q,other);
  const sim=new GameSimulation(g);assert(sim.turnBased);assert.equal(sim.activePlayer,p.id);
  sim.command(p,{type:'produce',city:home.id,item:wonder,tile:a});sim.command(p,{type:'produce',city:second.id,item:'scout'});
  assert.equal(E.buildable(g,p,second,wonder,b),false);
  for(const allSites of [true,false])assert.deepEqual(choices(g,p,second,wonder,allSites),[]);
  assert.throws(()=>sim.command(p,{type:'produce',city:second.id,item:wonder,tile:b}),occupied);
  assert.throws(()=>sim.command(p,{type:'produce',city:second.id,item:wonder,tile:b,queue:true}),err=>occupied.test(err.message)&&err.message.includes(home.name));
  assert.equal(second.production.item,'scout');assert.equal(second.productionQueue,undefined);
  assert.equal(claim(g,p.id,p.id),home.id);assert.equal(claim(g,-1,p.id),home.id);
  assert.equal(claim(g,q.id,p.id),undefined);
  order(g,q,other,wonder,x);assert.equal(other.production.item,wonder);
  assert.equal(claim(g,q.id,q.id),other.id);assert.equal(claim(g,p.id,q.id),undefined);
});

test('a valid explicit queue reserves the wonder; dequeue releases it; no investment is wasted',()=>{
  const {g,p,q,home,second,other}=world(),[a]=sites(g,p,home),[b]=sites(g,p,second);
  order(g,p,home,'scout');order(g,p,home,wonder,a,true);
  assert.equal(home.production.item,'scout');assert.equal(home.productionQueue.items[0].item,wonder);
  assert.equal(choices(g,p,second,wonder).length,0);assert(choices(g,q,other,wonder).length);
  assert.equal(claim(g,p.id,p.id),home.id);assert.equal(claim(g,q.id,p.id),undefined);
  const loaded=roundTrip(g);assert.equal(claim(loaded,p.id,p.id),home.id);
  assert.equal(JSON.parse(E.serialize(g)).players[p.id].wonderReservations,undefined,'claims are never persisted');
  E.applyAction(g,p,{type:'dequeue',city:home.id,index:0});assert.equal(claim(g,p.id,p.id),undefined);
  order(g,p,second,wonder,b);assert.equal(second.production.item,wonder);
});

test('a valid reserved queue promotes on actual settlement and survives a second readback',()=>{
  const {g,p,home,second}=world(),[a]=sites(g,p,home);
  order(g,p,home,'monument');order(g,p,home,wonder,a,true);
  const saved=roundTrip(g),city=saved.cities.find(c=>c.id===home.id);
  city.production.progress=city.production.cost+4;
  E.finishTurn(saved);
  assert.equal(city.production.item,wonder);assert.equal(city.production.tile,a);assert(city.production.progress>=4);
  assert.equal(city.productionQueue,undefined);
  assert.equal(choices(saved,saved.players[p.id],saved.cities.find(c=>c.id===second.id),wonder).length,0);
  assert.equal(roundTrip(saved).cities.find(c=>c.id===home.id).production.tile,a);
});

test('start now consumes the same queued wonder even at a new site; switching shelves rather than reserving',()=>{
  const {g,p,home,second}=world(),[a,a2]=sites(g,p,home),[b]=sites(g,p,second);
  order(g,p,home,'scout');home.production.progress=13;order(g,p,home,wonder,a,true);order(g,p,home,'slinger',null,true);
  order(g,p,home,wonder,a2);
  assert.equal(home.production.item,wonder);assert.equal(home.production.tile,a2);
  assert.equal(E.shelvedProgress(home,'scout'),13);
  assert.deepEqual(home.productionQueue.items.map(o=>o.item),['slinger']);
  home.production.progress=17;order(g,p,home,'scout');
  assert.equal(home.production.progress,13);assert.equal(E.shelvedProgress(home,wonder,a2),17);
  assert.equal(claim(g,p.id,p.id),undefined);
  order(g,p,second,wonder,b);assert.equal(E.shelvedProgress(home,wonder,a2),17);
  order(g,p,second,'scout');order(g,p,home,wonder,a2);
  assert.equal(home.production.progress,17);assert.equal(E.shelvedProgress(home,wonder,a2),0);
});

test('placing an ordinary district is per city; existing nation-only districts retain their separate limit',()=>{
  const {g,p,home,second}=world(),[a]=sites(g,p,home,'campus'),[b]=sites(g,p,second,'campus');
  order(g,p,home,'scout');order(g,p,home,'campus',a,true);order(g,p,home,'campus',a);
  assert.equal(home.productionQueue,undefined);order(g,p,second,'campus',b);
  assert.equal(home.production.item,'campus');assert.equal(second.production.item,'campus');
  for(const city of [home,second])city.production.progress=city.production.cost;
  E.finishTurn(g);assert(home.buildings.includes('campus'));assert(second.buildings.includes('campus'));
  assert.deepEqual(choices(g,p,home,'campus'),[]);
  const w=world(),[s]=sites(w.g,w.p,w.home,'govplaza');
  assert(choices(w.g,w.p,w.second,'govplaza').length);order(w.g,w.p,w.home,'govplaza',s);
  assert.deepEqual(choices(w.g,w.p,w.second,'govplaza'),[]);assert.equal(claim(w.g,w.p.id,w.p.id,'govplaza'),undefined);
});

test('same-city queued sites distinguish start now from explicit queue; stale plots and foreign queues do not claim',()=>{
  const {g,p,q,home,second}=world(),[a,b]=sites(g,p,home),[s]=sites(g,p,second);
  order(g,p,home,'scout');order(g,p,home,'campus',a,true);
  assert.match(choices(g,p,home,wonder).find(o=>o.tile===a).queueBlocked,takenPlot);
  assert.equal(choices(g,p,home,wonder).find(o=>o.tile===b).queueBlocked,undefined);
  assert(choices(g,p,home,wonder,false).every(o=>o.queueBlocked===undefined));
  assert.throws(()=>order(g,p,home,wonder,a,true),takenPlot);
  order(g,p,home,wonder,b,true);assert.equal(E.buildable(g,p,second,wonder,s),false);
  // The site was lost before its order came up. The other city can now reserve a viable site.
  g.map.tiles[b].owner=null;assert.equal(E.buildable(g,p,second,wonder,s),true);
  g.map.tiles[b].owner=p.id;home.productionQueue.owner=q.id;assert.equal(E.buildable(g,p,second,wonder,s),true);
  delete home.productionQueue;order(g,p,home,'campus',a);
  assert.throws(()=>order(g,p,home,wonder,a,true),takenPlot);
  order(g,p,home,wonder,a);assert.equal(home.production.tile,a);
});

test('placement ETA uses the selected plot: invested current and shelved progress never leaks to different sites',()=>{
  const {g,p,home}=world(),[a,b]=sites(g,p,home);
  order(g,p,home,wonder,a);const invested=home.production.cost-1;home.production.progress=invested;
  let rows=choices(g,p,home,wonder);assert.equal(rows.find(o=>o.tile===a).turns,1);assert(rows.find(o=>o.tile===b).turns>1);
  order(g,p,home,'scout');rows=choices(g,p,home,wonder);
  assert.equal(rows.find(o=>o.tile===a).shelved,invested);assert.equal(rows.find(o=>o.tile===a).turns,1);
  assert.equal(rows.find(o=>o.tile===b).shelved,undefined);assert(rows.find(o=>o.tile===b).turns>1);
});

test('ceding a city removes its previous owner\'s active/queued reservation without transferring private plans',()=>{
  const {g,p,q,home,second}=world(),[a]=sites(g,p,home),[b]=sites(g,p,second);
  order(g,p,second,'scout');order(g,p,second,wonder,b,true);assert.equal(claim(g,p.id,p.id),second.id);
  E.applyAction(g,p,{type:'tradeDeal',player:q.id,deal:{give:{cities:[second.id]}}});
  E.applyAction(g,q,{type:'acceptCourt',offer:g.court.offers.at(-1).id});
  assert.equal(second.owner,q.id);assert.equal(second.productionQueue,undefined);
  assert.equal(claim(g,p.id,p.id),undefined);assert.equal(claim(g,q.id,q.id),undefined);
  order(g,p,home,wonder,a);assert.equal(home.production.tile,a);
});

test('pre-change saves with two running wonders keep their progress and use normal global win/refund settlement',()=>{
  const {g,p,q,home,second,other}=world(),[a]=sites(g,p,home),[b]=sites(g,p,second),[x]=sites(g,q,other);
  order(g,p,home,wonder,a);order(g,q,other,wonder,x);
  // The released engine produced both own orders; load its representation verbatim.
  second.production={...home.production,tile:b,progress:33};
  const saved=roundTrip(g),a1=saved.cities.find(c=>c.id===home.id),a2=saved.cities.find(c=>c.id===second.id),r=saved.cities.find(c=>c.id===other.id);
  assert.equal(a2.production.progress,33);
  for(const [city,site] of [[a1,a],[a2,b],[r,x]]){assert.equal(city.production.tile,site);city.production.progress=city.production.cost+3;}
  E.finishTurn(saved);
  assert.equal(saved.wonders[wonder].city,a1.id);
  assert(a1.buildings.includes(wonder));assert(!a2.buildings.includes(wonder));assert(!r.buildings.includes(wonder));
  assert(a2.storedProduction>=home.production.cost);assert(r.storedProduction>=home.production.cost);
  assert.equal(a2.production,null);assert.equal(r.production,null);
  for(const city of [a1,a2,r])assert.equal(choices(saved,saved.players[city.owner],city,wonder).length,0);
  assert.equal(claim(saved,-1,p.id),undefined);assert.equal(roundTrip(saved).wonders[wonder].city,a1.id);
});

test('old simultaneous queues choose one deterministic claimant independent of city iteration order; no deadlock',()=>{
  const {g,p,home,second}=world(),[a]=sites(g,p,home),[b]=sites(g,p,second);
  order(g,p,home,'monument');order(g,p,second,'monument');
  for(const [city,site] of [[home,a],[second,b]])city.productionQueue={owner:p.id,items:[{item:wonder,tile:site}]};
  const s=roundTrip(g),first=s.cities.find(c=>c.id===home.id),later=s.cities.find(c=>c.id===second.id);
  s.cities.reverse();assert.equal(claim(s,p.id,p.id),first.id);
  assert(choices(s,s.players[p.id],first,wonder).length);assert.deepEqual(choices(s,s.players[p.id],later,wonder),[]);
  for(const city of [first,later])city.production.progress=city.production.cost;
  E.finishTurn(s);
  assert.equal(first.production.item,wonder);assert.equal(later.production,null);assert.equal(later.productionQueue,undefined);
});


test('a chop settles at the current quote and starts the reserved wonder in the same action',()=>{
  const {g,p,home,second}=world(),[a,f]=sites(g,p,home),[b]=sites(g,p,second);
  order(g,p,home,'monument');order(g,p,home,wonder,a,true);
  const chopped=g.map.tiles[f];chopped.feature='forest';
  const builder=E.addUnit(g,p.id,'builder',f),work=home.production,paid=work.cost;work.progress=paid-1;
  E.applyAction(g,p,{type:'chop',unit:builder.id});
  assert(home.buildings.includes('monument'));assert.equal(chopped.feature,null);assert.equal(home.production.item,wonder);
  assert.equal(home.production.tile,a);assert.equal(home.productionQueue,undefined);assert.equal(home.production.progress,work.progress-paid);
  assert.throws(()=>order(g,p,second,wonder,b),occupied);
});

test('back-to-back settler queues keep surplus from the paid order without freezing later quotes',()=>{
  const {g,p,home,second}=world();
  home.population=second.population=6;
  order(g,p,home,'settler');order(g,p,second,'settler');order(g,p,home,'settler',null,true);
  assert.deepEqual(home.productionQueue.items,[{item:'settler'}]);
  const work=home.production,paid=work.cost;work.progress=paid+11;
  E.finishTurn(g);
  assert.equal(p.unitsTrained.settler,1);assert.equal(work.cost,paid);
  assert.equal(home.production.item,'settler');assert(home.production.cost>paid);assert(second.production.cost>paid);
  assert.equal(home.production.progress,work.progress-paid);
});

test('an older idle queue becomes the current wonder instead of reserving forever',()=>{
  const {g,p,home,second}=world(),[a]=sites(g,p,home),[b]=sites(g,p,second);
  order(g,p,home,'monument');order(g,p,home,wonder,a,true);
  home.production=null;home.storedProduction=8;home.buildings.push('monument');
  const saved=roundTrip(g),c=saved.cities.find(o=>o.id===home.id);
  assert.equal(claim(saved,p.id,p.id),home.id);E.finishTurn(saved);
  assert.equal(c.production.item,wonder);assert.equal(c.production.tile,a);assert.equal(c.productionQueue,undefined);assert(c.production.progress>=8);
  assert.equal(E.buildable(saved,saved.players[p.id],saved.cities.find(o=>o.id===second.id),wonder,b),false);
});
