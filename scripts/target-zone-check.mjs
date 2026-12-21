import assert from 'node:assert/strict';
import test from 'node:test';
import {field} from './imperial-fixture.mjs';
import * as E from '../src/engine.mjs';
import {cleanActions} from '../src/environment/projection.mjs';
import {GameSimulation} from '../src/turns.mjs';
import {RealtimeSimulation} from '../src/realtime.mjs';
import {fleetReach,fleetRange} from '../src/carrier-groups.mjs';
import {airDefenders} from '../src/air-warfare.mjs';
import {dist,inNuclearCore,carrierCapacity,veteranChoices} from '../src/rules.mjs';
import {arrowGeometry} from '../web/unit-orders.js';

function base(){
  const f=field(),{p,g,tile,home}=f;
  p.visible=g.map.tiles.map(t=>t.id);
  const start=tile(9,10);
  start.owner=p.id;
  start.district={item:'airport',city:home.id,kind:'district'};
  home.buildings.push('airport');home.districts.push({item:'airport',tile:start.id});
  return {...f,start};
}

test('Paper width follows the ground plane and the crest travels from tail to tip',()=>{
  const o={x:0,y:0},across=arrowGeometry(o,{x:200,y:0},{},.6),up=arrowGeometry(o,{x:0,y:-120},{},.6);
  const width=({point})=>{
    const a=point(.5,2,5),b=point(.5,2,-5);
    return Math.hypot(a.x-b.x,a.y-b.y);
  };
  assert(Math.abs(width(across)-width(up)*.6)<1e-8);
  for(const {point} of [across,up]){
    const lift=(t,w)=>point(t,2).y-point(t,w).y;
    assert(lift(.2,.2)>0&&lift(.8,.2)===0);
    assert(lift(.2,.8)===0&&lift(.8,.8)>0);
  }
});

test('Aircraft reach respects visible closed borders, fog, and base availability',()=>{
  const {g,p,q,start,tile}=base(),u=E.addUnit(g,p.id,'bomber',start.id);
  const cells=()=>E.airStrikeCells(g,p,u);
  assert(cells().includes(tile(17,10).id));
  assert(!cells().includes(tile(18,10).id));
  tile(11,10).owner=q.id;
  assert(!cells().includes(tile(15,10).id));
  p.visible=p.visible.filter(id=>id!==tile(11,10).id);
  assert(cells().includes(tile(15,10).id));
  start.pillaged=true;assert.deepEqual(cells(),[]);
  assert.equal(E.airStrikeCells(g,q,u),undefined);
});

test('Spec ops drop from home territory or airport onto visible vacant ground only',()=>{
  const {g,p,q,start,tile}=base(),u=E.addUnit(g,p.id,'specops',start.id);
  const can=(x,y=10)=>E.jumpTargets(g,p,u).some(v=>v.tile===tile(x,y).id);
  assert(can(21)&&!can(22));
  start.pillaged=true;assert(can(16)&&!can(17));
  start.owner=null;assert(!can(13));start.owner=p.id;
  tile(12,10).owner=q.id;assert(!can(13));tile(12,10).owner=null;
  tile(13,10).terrain='coast';assert(!can(13));tile(13,10).terrain='mountain';assert(!can(13));
  E.addUnit(g,p.id,'scout',tile(14,10).id);assert(!can(14));
  const dest=tile(16,10),orders=cleanActions(g,p);
  const order=orders.find(a=>a.type==='jump'&&a.unit===u.id&&a.tile===dest.id);
  assert(order);const {preview,...command}=order;
  const sim=new GameSimulation(g);
  try{
    const before=u.moves;
    p.visible=p.visible.filter(id=>id!==dest.id);
    assert.throws(()=>sim.command(p,command));assert.equal(u.tile,start.id);
    p.visible=[...p.visible,dest.id];sim.command(p,command);
    assert.equal(u.tile,dest.id);assert.equal(u.moves,before-2);
  }finally{sim.dispose();}
});

test('Projected nuclear preview preserves exact damage cells and friendly fire warnings',()=>{
  const {g,p,q,start,tile}=base();
  p.nuclearStockpile=1;p.relations[q.id].status=q.relations[p.id].status='war';
  const plane=E.addUnit(g,p.id,'bomber',start.id);
  const target=E.addUnit(g,q.id,'warrior',tile(16,10).id);
  E.addUnit(g,p.id,'archer',tile(14,10).id);
  E.refreshVisibility(g);
  const command=cleanActions(g,p).find(a=>a.type==='nuke'&&a.unit===plane.id&&a.tile===target.tile);
  const {footprint,launchRange,friendlyUnits}=command.preview;
  assert.equal(launchRange,8);assert.equal(friendlyUnits,1);
  assert.equal(footprint.length,19);assert(footprint.includes(tile(15,8).id));
  assert(!footprint.includes(tile(14,8).id));
  assert.deepEqual([...footprint].sort(),g.map.tiles.filter(t=>dist(t,tile(16,10),g.map)<=2).map(t=>t.id).sort());
  assert(!footprint.includes(tile(13,10).id));
  assert.equal(p.nuclearStockpile,1);
});

test('City silos clip the preview at map edges and wrap it across a world seam',()=>{
  const {g,p,q,home,tile}=base();
  p.nuclearStockpile=1;p.relations[q.id].status=q.relations[p.id].status='war';
  const silo=tile(4,3);silo.owner=p.id;silo.district={item:'missilesilo',city:home.id,kind:'district'};
  home.buildings.push('missilesilo');home.districts.push({item:'missilesilo',tile:silo.id});
  const target=E.addUnit(g,q.id,'warrior',tile(0,0).id);
  const preview=()=>cleanActions(g,p).find(a=>a.type==='nuke'&&a.city===home.id&&a.tile===target.tile)?.preview;
  assert.equal(preview().launchRange,24);
  assert.equal(preview().footprint.length,7);
  g.map.wrapX=true;
  const edge=preview().footprint;
  assert.equal(edge.length,12);
  assert(edge.includes(tile(31,0).id));assert(!edge.includes(tile(29,0).id));
  assert(inNuclearCore(g.map,tile(0,0),tile(31,1)));
  assert(!inNuclearCore(g.map,tile(0,0),tile(30,1)));
  silo.pillaged=true;assert.equal(preview(),undefined);
});

test('Real-time paradrop rechecks the destination and observes the movement cooldown',()=>{
  const {g,p,start,tile}=base();
  const u=E.addUnit(g,p.id,'specops',start.id),dest=tile(11,10);
  dest.owner=p.id;
  const sim=new RealtimeSimulation(g);
  try{
    E.refreshVisibility(g);
    const order={type:'jump',unit:u.id,tile:dest.id};
    assert(E.jumpTargets(g,p,u).some(t=>t.tile===dest.id));
    dest.terrain='mountain';assert.throws(()=>sim.start(p,order));
    dest.terrain='grass';assert(sim.start(p,order));
    assert.equal(u.tile,dest.id);assert(u.moveUntil>g.realtime.time);
    assert.deepEqual(E.jumpTargets(g,p,u),[]);
  }finally{sim.dispose();}
});

test('Embarked aircraft use the combined range of their carrier group',()=>{
  const {g,p,tile}=base();
  const ship=(type,x,y)=>{
    const t=tile(x,y);t.terrain='coast';
    return E.addUnit(g,p.id,type,t.id);
  };
  const carrier=ship('aircraftcarrier',11,12);
  ship('battleship',14,12);ship('destroyer',10,12);ship('submarine',12,12);
  const plane=E.addUnit(g,p.id,'fighter',carrier.tile);
  plane.carrierId=carrier.id;
  const extended=tile(21,12);
  assert(dist(tile(11,12),extended,g.map)>fleetRange(g,plane,p.id));
  const cells=new Set(E.airStrikeCells(g,p,plane));
  assert(cells.has(extended.id));
  for(const t of g.map.tiles)assert.equal(cells.has(t.id),fleetReach(g,plane,t,p.id),'tile '+t.id);
});

test('A city center and its airport have independent slots, even with a garrison',()=>{
  const {g,p,q,start,tile,home,other}=base();
  const plane=E.addUnit(g,p.id,'bomber',start.id);
  const guard=E.addUnit(g,p.id,'warrior',home.tile);
  const targets=()=>E.rebaseTargets(g,p,plane);
  const order=cleanActions(g,p).find(a=>a.type==='rebase'&&a.unit===plane.id&&a.tile===home.tile);
  assert(order);assert.equal(order.preview.slots,1);assert.equal(order.preview.capacity,1);
  assert.equal(order.preview.distance,dist(start,g.map.tiles[home.tile],g.map));
  assert(!targets().some(a=>a.tile===other.tile));
  const sim=new GameSimulation(g);
  try{
    const {preview,...cmd}=order;
    sim.command(p,cmd);
    assert.equal(plane.tile,home.tile);assert.equal(guard.tile,home.tile);
    assert(plane.acted&&plane.moves===0&&E.operationalAirBase(g,p,plane));
    const next=E.addUnit(g,p.id,'fighter',start.id);
    assert(!E.rebaseTargets(g,p,next).some(a=>a.tile===home.tile));
    assert.throws(()=>sim.command(p,{...cmd,unit:next.id}));
    const saved=E.restore(E.serialize(g));
    assert(E.operationalAirBase(saved,saved.players[p.id],saved.units.find(u=>u.id===plane.id)));
    guard.tile=tile(4,3).id;
    assert(E.deploymentFree(g,home.tile));
    assert(E.reachable(g,p,guard).some(m=>m.tile===home.tile));
    plane.acted=false;plane.moves=1;
    p.relations[q.id].status=q.relations[p.id].status='war';
    const enemy=E.addUnit(g,q.id,'warrior',tile(5,3).id);
    E.refreshVisibility(g);
    assert(E.attackTargets(g,p,plane).some(a=>a.targetUnit===enemy.id));
  }finally{sim.dispose();}
});

test('Air base previews count occupied and reserved deck slots and respect airspace',()=>{
  const {g,p,q,start,tile}=base();
  const plane=E.addUnit(g,p.id,'bomber',start.id);
  const sea=tile(14,10);sea.terrain='coast';
  const carrier=E.addUnit(g,p.id,'aircraftcarrier',sea.id);
  const slot=()=>cleanActions(g,p).find(a=>a.unit===plane.id&&a.type==='rebase'&&a.carrier===carrier.id)?.preview;
  assert.equal(slot().slots,2);
  const fighter=E.addUnit(g,p.id,'fighter',sea.id);fighter.carrierId=carrier.id;
  const info=slot();
  assert.deepEqual([info.slots,info.capacity,info.distance],[1,2,5]);
  tile(12,10).owner=q.id;assert.equal(slot(),undefined);
  tile(12,10).owner=null;carrier.activity={action:{type:'move'},to:tile(15,10).id};assert.equal(slot(),undefined);
  delete carrier.activity;
  const other=E.addUnit(g,p.id,'fighter',tile(10,10).id);
  other.activity={action:{type:'rebase',carrier:carrier.id},to:sea.id};
  assert.equal(slot(),undefined);
});

test('An inbound aircraft reserves the city air slot without blocking ground movement',()=>{
  const {g,p,q,home,start,tile}=base();
  const plane=E.addUnit(g,p.id,'fighter',start.id),guard=E.addUnit(g,p.id,'warrior',tile(4,3).id);
  const second=E.addUnit(g,p.id,'bomber',tile(8,9).id);
  const sim=new RealtimeSimulation(g);
  try{
    const order={type:'rebase',unit:plane.id,tile:home.tile};
    assert(sim.start(p,order));
    assert.throws(()=>sim.start(p,{...order,unit:second.id}));
    assert(E.reachable(g,p,guard).some(t=>t.tile===home.tile));
    sim.tick(6);
    assert.equal(plane.tile,home.tile);
    assert(!plane.activity);
    p.relations[q.id].status=q.relations[p.id].status='war';
    plane.airPatrolCity=home.id;E.refreshVisibility(g);
    assert(airDefenders(g,q.id,tile(3,3)).includes(plane));
    assert(airDefenders(g,q.id,tile(3,3),{visibleOnly:true}).every(u=>q.visible.includes(u.tile)));
  }finally{sim.dispose();}
});

test('Airports grow from four to six to eight slots, with separate city parking',()=>{
  const {g,p,home,start}=base();
  const visitor=E.addUnit(g,p.id,'fighter',home.tile);
  const target=()=>E.rebaseTargets(g,p,visitor).find(o=>o.tile===start.id);
  const build=item=>{
    assert(E.buildable(g,p,home,item));
    E.applyAction(g,p,{type:'produce',city:home.id,item});
    home.production.progress=E.orderCost(g,home);
    E.finishTurn(g,{actions:false});
    assert(home.buildings.includes(item));
  };
  assert(!E.buildable(g,p,home,'hangar'));
  p.techs.push('flight');
  for(const capacity of [4,6,8]){
    if(capacity===6){
      build('hangar');
      assert(!E.buildable(g,p,home,'terminal'));
    }
    if(capacity===8){
      p.techs.push('advflight');
      build('terminal');
    }
    assert.equal(target().capacity,capacity);
    while(target()){
      assert.equal(E.unitDeployment(g,p,home,'fighter').id,start.id);
      E.addUnit(g,p.id,'fighter',start.id);
    }
    assert.equal(g.units.filter(u=>u.tile===start.id).length,capacity);
    assert(!E.unitDeployment(g,p,home,'fighter'));
    assert.throws(()=>E.applyAction(g,p,{type:'rebase',unit:visitor.id,tile:start.id}));
  }
  const saved=E.restore(E.serialize(g));
  assert.equal(saved.units.filter(u=>u.tile===start.id).length,8);
});

test('Airport landing reservations share the available slots with production',()=>{
  const {g,p,tile,start,home}=base();
  for(let i=0;i<2;i++)E.addUnit(g,p.id,'fighter',start.id);
  const planes=[home.tile,tile(8,9).id,tile(7,9).id].map(id=>E.addUnit(g,p.id,'bomber',id));
  const sim=new RealtimeSimulation(g);
  try{
    const fly=u=>sim.start(p,{type:'rebase',unit:u.id,tile:start.id});
    const free=()=>E.rebaseTargets(g,p,planes[2]).find(o=>o.tile===start.id)?.slots;
    assert.equal(free(),2);
    assert(fly(planes[0]));assert.equal(free(),1);
    assert(fly(planes[1]));assert.equal(free(),undefined);
    assert(!E.unitDeployment(g,p,home,'fighter'));assert.throws(()=>fly(planes[2]));
    sim.tick(8);
    assert.equal(g.units.filter(u=>u.tile===start.id).length,4);
    planes[0].tile=home.tile;
    assert.equal(free(),1);
    start.pillaged=true;assert.equal(free(),undefined);
  }finally{sim.dispose();}
});

test('Carrier promotions add one real slot each, reserve the fifth landing and survive reload',()=>{
  const {g,p,tile,start}=base();
  const sea=tile(14,10);sea.terrain='coast';sea.owner=p.id;
  const ship=E.addUnit(g,p.id,'aircraftcarrier',sea.id);
  const traits=['flightDeck','hangarDeck','foldingWings'];
  const scout=E.addUnit(g,p.id,'fighter',start.id);
  const available=()=>E.rebaseTargets(g,p,scout).find(o=>o.carrier===ship.id);
  assert.equal(available().capacity,2);
  assert(!veteranChoices({...ship,type:'destroyer',level:3}).some(t=>traits.includes(t)));
  for(const [i,item] of traits.entries()){
    Object.assign(ship,{level:i+1,xp:25*(i+1),moves:4,acted:false});
    assert.equal(carrierCapacity(ship),2+i);
    assert.deepEqual(veteranChoices(ship).filter(t=>traits.includes(t)),[item]);
    if(i===0)assert.throws(()=>E.applyAction(g,p,{type:'trainVeteran',unit:ship.id,item:'foldingWings'}));
    E.applyAction(g,p,{type:'trainVeteran',unit:ship.id,item});
    assert.equal(available().capacity,3+i);
  }
  assert.equal(E.snapshot(g,p.id).units.find(u=>u.id===ship.id).airCapacity,5);
  for(let i=0;i<4;i++)E.addUnit(g,p.id,'fighter',sea.id).carrierId=ship.id;
  assert.equal(available().slots,1);
  const extra=E.addUnit(g,p.id,'bomber',start.id),sim=new RealtimeSimulation(g);
  try{
    const fly=u=>sim.start(p,{type:'rebase',unit:u.id,tile:sea.id,carrier:ship.id});
    assert(fly(extra));assert.equal(available(),undefined);assert.throws(()=>fly(scout));
    sim.tick(8);
    assert.equal(extra.carrierId,ship.id);
    const save=E.serialize(g),copy=E.restore(save);
    assert.equal(copy.units.filter(u=>u.carrierId===ship.id).length,5);
    const broken=JSON.parse(save);broken.units.find(u=>u.id===ship.id).veteranTraits.pop();
    assert.throws(()=>E.restore(JSON.stringify(broken)),/capacity/);
  }finally{sim.dispose();}
});
