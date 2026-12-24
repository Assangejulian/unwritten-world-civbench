import assert from 'node:assert/strict';
import test from 'node:test';
import * as E from '../src/engine.mjs';
import {GameSimulation} from '../src/turns.mjs';
import {initializeCityStates} from '../src/city-states.mjs';
import {indexMap,neighbors,tilesInRange} from '../src/world.mjs';
import {climateProtection,initializeClimate,startDisaster} from '../src/climate.mjs';
import {damSite} from '../src/waterworks.mjs';
import {clearTerrainSight} from '../src/tactical-sight.mjs';
import {field} from './imperial-fixture.mjs';

function scenario(){
  const f=field();
  f.g.settings.playMode='turns';
  f.p.relations[f.q.id].status=f.q.relations[f.p.id].status='war';
  f.p.techs=['archery'];
  return f;
}
test('seat fog preserves each sight radius, including obstructed and elevated knights',()=>{
  for(const [type,hill,screen,radius] of [
    ['knight',false,{},2],['knight',false,{feature:'forest'},1],
    ['knight',true,{feature:'forest'},2],['knight',true,{hill:true,feature:'forest'},1],
    ['scout',false,{},3],['ranger',false,{},4],['balloon',false,{terrain:'mountain'},3],
  ]){
    const {g,p,tile}=scenario(),center=tile(15,10);
    center.hill=hill;
    for(const t of neighbors(g.map,center))Object.assign(t,screen);
    E.addUnit(g,p.id,type,center.id);
    E.refreshVisibility(g);
    const seat=E.snapshot(g,p.id,{manualOptionsOnly:true,isolateWorld:true}),all=E.snapshot(g,-1);
    const expected=new Set(tilesInRange(g.map,center,radius).map(t=>t.id));
    const area=tilesInRange(g.map,center,4);
    assert.equal(expected.size,1+3*radius*(radius+1));
    for(const {id} of area){
      const label=type+' on '+(hill?'hill':'flat')+' at tile '+id;
      assert.equal(p.visible.includes(id),expected.has(id),label);
      assert.equal(!!seat.map.tiles[id].visible,expected.has(id),label);
      assert(!all.map.tiles[id].hidden,label);
    }
  }
});

test('owners and legal attack previews agree: ordinary ranged units cannot shoot through mountains',t=>{
  const {g,p,q,tile}=scenario();
  const mountains=tile(9,11),targetTile=tile(10,11);
  mountains.terrain='mountain';
  const archer=E.addUnit(g,p.id,'archer',tile(8,11).id),enemy=E.addUnit(g,q.id,'warrior',targetTile.id);
  E.refreshVisibility(g);
  assert(p.visible.includes(mountains.id));
  assert(!p.visible.includes(enemy.tile));
  const command={type:'attack',unit:archer.id,targetUnit:enemy.id};
  assert.equal(E.attackOrderFailure(g,p,archer,command)?.code,'attack.hidden');
  E.addUnit(g,p.id,'scout',tile(10,12).id);
  E.refreshVisibility(g);
  assert(p.visible.includes(enemy.tile));
  assert.equal(E.attackOrderFailure(g,p,archer,command)?.code,'attack.obstructed');
  assert(!E.observation(g,p).legalActions.some(a=>a.type==='attack'&&a.targetUnit===enemy.id&&a.unit===archer.id));
  const match=new GameSimulation(g);
  t.after(()=>match.dispose());
  assert.throws(()=>match.command(p,command),/直射路线/);
  assert.equal(enemy.hp,100);
  mountains.terrain='grass'; // controlled comparison, not a live edit mechanic
  assert.equal(E.attackOrderFailure(g,p,archer,command),null);
  match.command(p,command);
  assert(enemy.hp<100);
});
function stateScenario(hp=200){
  const f=scenario(),{g,p,tile}=f;
  const s={id:1,name:'日内瓦',tile:tile(12,10).id,type:'science',hp,envoys:{},met:[p.id],wars:[p.id],capturedBy:null,levyUntil:0};
  g.cityStates.states.push(s);g.map.tiles[s.tile].cityState=s.id;initializeCityStates(g);
  const order=u=>({type:'attackCityState',state:s.id,unit:u.id});
  const offered=u=>E.observation(g,p).legalActions.some(a=>a.type==='attackCityState'&&a.state===s.id&&a.unit===u.id);
  return {...f,s,order,offered};
}
test('a scout does not override a city-state firing obstruction; fog and legacy sight stay intact',t=>{
  const {g,p,s,tile,order,offered}=stateScenario();
  const a=E.addUnit(g,p.id,'archer',tile(10,10).id),ridge=tile(11,10);
  ridge.terrain='mountain';E.refreshVisibility(g);
  const sim=new GameSimulation(g);t.after(()=>sim.dispose());
  assert(!p.visible.includes(s.tile));assert(!offered(a));
  assert.throws(()=>sim.command(p,order(a)),/不能攻击此城邦/);
  E.addUnit(g,p.id,'scout',tile(12,9).id);E.refreshVisibility(g);
  assert(p.visible.includes(s.tile));assert(!offered(a));
  assert.throws(()=>sim.command(p,order(a)),/不能攻击此城邦/);
  assert.equal(s.hp,200);assert(!a.acted);
  const current=g.settings.tacticalSightRules;delete g.settings.tacticalSightRules;
  assert(offered(a),'legacy worlds retain their original sight rule');
  g.settings.tacticalSightRules=current;ridge.terrain='grass';E.refreshVisibility(g);
  assert(offered(a));sim.command(p,order(a));assert(s.hp<200);
});
test('two originally legal city-state orders: capture leaves the other actor available to replan',t=>{
  const {g,p,s,tile,order,offered}=stateScenario(1);
  const first=E.addUnit(g,p.id,'tank',tile(11,10).id),second=E.addUnit(g,p.id,'tank',tile(12,9).id);
  E.refreshVisibility(g);
  const log=[],sim=new GameSimulation(g,{onRejected:e=>log.push(e)}),retry=new Set();t.after(()=>sim.dispose());
  assert(offered(first)&&offered(second));
  sim.applyNativeBatch(p,[order(first),order(second)],retry);
  assert.equal(s.capturedBy,p.id);assert.equal(sim.stats.stale,1);assert.equal(sim.stats.rejected,0);
  assert.deepEqual(log.map(e=>[e.stage,e.unit,e.state]),[['stale',second.id,s.id]]);
  assert.deepEqual([...retry],['u'+second.id]);assert(!second.acted);
  sim.applyNativeBatch(p,[{type:'sleep',unit:second.id}],retry);
  assert.equal(sim.stats.reselected,1);assert(!retry.size);
  // It was already occupied at the start of this new batch: this one is invalid, not stale.
  sim.applyNativeBatch(p,[order(second)],retry);
  assert.equal(sim.stats.rejected,1);assert(!retry.size);
});
test('a breached city-state cannot absorb redundant ranged actions but can still be occupied',t=>{
  const {g,p,s,tile,order,offered}=stateScenario(1);
  const a=E.addUnit(g,p.id,'archer',tile(10,10).id),b=E.addUnit(g,p.id,'archer',tile(12,8).id),m=E.addUnit(g,p.id,'warrior',tile(11,10).id);
  E.refreshVisibility(g);
  const sim=new GameSimulation(g),retry=new Set();t.after(()=>sim.dispose());
  const moves=b.moves;assert(offered(a)&&offered(b)&&offered(m));
  sim.applyNativeBatch(p,[order(a),order(b)],retry);
  assert.equal(s.hp,0);assert.equal(s.capturedBy,null);assert.equal(sim.stats.stale,1);assert.equal(sim.stats.rejected,0);
  assert(!offered(b));assert(offered(m));assert(retry.has('u'+b.id));
  assert.throws(()=>sim.command(p,order(b)),/不能攻击此城邦/);
  assert.equal(b.moves,moves);assert(!b.acted);
  sim.command(p,order(m));assert.equal(s.capturedBy,p.id);
});
test('continued legal city-state attacks do not mask an initially invalid order',t=>{
  const {g,p,s,tile,order,offered}=stateScenario();
  const a=E.addUnit(g,p.id,'archer',tile(10,10).id),b=E.addUnit(g,p.id,'archer',tile(12,8).id),far=E.addUnit(g,p.id,'archer',tile(4,6).id);
  E.refreshVisibility(g);
  const sim=new GameSimulation(g),retry=new Set();t.after(()=>sim.dispose());
  assert(offered(a)&&offered(b)&&!offered(far));
  sim.applyNativeBatch(p,[order(a),order(b),order(far)],retry);
  assert(a.acted&&b.acted&&!far.acted&&s.hp>0);
  assert.equal(sim.stats.stale,0);assert.equal(sim.stats.rejected,1);assert(!retry.size);
});
test('hills overlook ordinary wooded ground, not wooded hills; wrapping follows short line',()=>{
  const {g,tile}=field();
  const [origin,cover,behind]=[tile(8,11),tile(9,11),tile(10,11)];
  cover.feature='forest';
  assert(!clearTerrainSight(g.map,origin,behind));
  origin.hill=true;
  assert(clearTerrainSight(g.map,origin,behind));
  cover.hill=true;
  assert(!clearTerrainSight(g.map,origin,behind));
  g.map.wrapX=true;
  indexMap(g.map);
  assert(clearTerrainSight(g.map,tile(31,11),tile(1,11)));
  tile(0,11).terrain='mountain';
  assert(!clearTerrainSight(g.map,tile(31,11),tile(1,11)));
  assert(!clearTerrainSight(g.map,tile(1,11),tile(31,11)));
});
test('chopping terrain updates cached fog immediately, without losing exploration',()=>{
  const {g,p,home,tile}=scenario(),src=tile(8,11),cover=tile(9,11),behind=tile(10,11);
  Object.assign(g.map.tiles[home.tile],{owner:null,cityId:null});
  home.tile=tile(6,11).id;
  Object.assign(g.map.tiles[home.tile],{owner:p.id,cityId:home.id});
  cover.feature='forest';cover.owner=p.id;
  p.techs.push('mining');p.explored=[behind.id];
  E.addUnit(g,p.id,'archer',src.id);
  E.refreshVisibility(g);
  assert(cover.feature);
  assert(!p.visible.includes(behind.id));
  const builder=E.addUnit(g,p.id,'builder',cover.id);builder.charges=1;
  E.applyAction(g,p,{type:'chop',unit:builder.id});
  assert(!g.units.some(u=>u.id===builder.id));
  assert.equal(cover.feature,null);
  assert(p.visible.includes(behind.id));
  assert(p.explored.includes(behind.id));
});
test('an inland city with its own unpillaged coast harbor buys and launches at the harbor',t=>{
  const {g,p,home,tile}=scenario();
  p.techs=['sailing','astrology','celestial'];
  const far=tile(5,3),waterSide=tile(6,3);
  for(const water of [far,waterSide])Object.assign(water,{terrain:'coast',owner:p.id,territoryCity:home.id});
  for(const adjacent of neighbors(g.map,g.map.tiles[home.tile]))assert.notEqual(adjacent.terrain,'coast');
  assert(!E.buildable(g,p,home,'galley'));
  far.terrain='ocean';
  assert(!E.buildable(g,p,home,'harbor',far.id));
  far.terrain='coast';
  const match=new GameSimulation(g);
  t.after(()=>match.dispose());
  match.command(p,{type:'produce',item:'harbor',city:home.id,tile:far.id});
  home.production.progress=home.production.cost;
  E.finishTurn(g);
  assert(far.district?.item==='harbor');
  far.pillaged=true;
  assert(!E.buildable(g,p,home,'galley'));
  far.pillaged=false;
  assert(E.buildable(g,p,home,'galley'));
  assert(E.cityPurchases(g,p,home).some(o=>o.item==='galley'&&o.available));
  match.command(p,{type:'purchase',item:'galley',city:home.id});
  assert.equal(g.units.find(x=>x.type==='galley'&&x.owner===p.id)?.tile,far.id);
});
test('aqueduct needs city adjacency and an intake on a different edge',t=>{
  const {g,p,home,tile}=scenario();
  p.techs.push('engineering');
  const nearby=tile(4,3),remote=tile(6,3),water=tile(5,3);
  const center=g.map.tiles[home.tile];
  for(const plot of [nearby,remote,water])Object.assign(plot,{owner:p.id,territoryCity:home.id});
  assert(!E.buildable(g,p,home,'aqueduct',remote.id));
  nearby.riverEdges=[3];nearby.river=true; // only the city-facing edge
  assert(!E.buildable(g,p,home,'aqueduct',nearby.id));
  water.terrain='mountain';
  E.refreshVisibility(g);
  assert(E.productionOptions(g,p,home,{allSites:true}).some(op=>op.item==='aqueduct'&&op.tile===nearby.id));
  const dry=E.housing(g,home),match=new GameSimulation(g);
  t.after(()=>match.dispose());
  match.command(p,{type:'produce',item:'aqueduct',city:home.id,tile:nearby.id});
  home.production.progress=home.production.cost;
  E.finishTurn(g);
  assert.equal(nearby.district?.item,'aqueduct');
  assert.equal(E.housing(g,home)-dry,3);
  nearby.pillaged=true;assert.equal(E.housing(g,home),dry);
});

test('canal has two real mouths, preserves them on reload, and blocks entering across a bank',t=>{
  const {g,p,home,tile}=scenario();
  p.techs.push('steam','sailing','shipbuilding');
  const canal=tile(6,3),start=tile(5,3),end=tile(7,3),adjacent=tile(6,4);
  for(const plot of [canal,start,end,adjacent,...neighbors(g.map,canal)])Object.assign(plot,{owner:p.id,territoryCity:home.id});
  start.terrain='coast';
  assert(!E.buildable(g,p,home,'canal',canal.id));
  end.terrain='coast';
  assert(E.buildable(g,p,home,'canal',canal.id));
  adjacent.terrain='coast';
  assert(!E.buildable(g,p,home,'canal',canal.id));
  adjacent.terrain='grass';
  const match=new GameSimulation(g);
  t.after(()=>match.dispose());
  match.command(p,{type:'produce',city:home.id,item:'canal',tile:canal.id});
  home.production.progress=home.production.cost;
  E.finishTurn(g);
  assert.deepEqual(canal.district?.canalPorts,[0,3]);
  assert.deepEqual(E.restore(E.serialize(g)).map.tiles[canal.id].district.canalPorts,[0,3]);
  adjacent.terrain='coast'; // only control: simulated wet bank not part of the engineered channel
  const ship=E.addUnit(g,p.id,'galley',start.id);
  E.refreshVisibility(g);
  assert(Number.isFinite(E.movementCost(g,p,ship,start,canal)));
  assert(Number.isFinite(E.movementCost(g,p,ship,canal,end)));
  assert.equal(E.movementCost(g,p,ship,adjacent,canal),Infinity);
  assert.equal(E.movementCost(g,p,ship,canal,adjacent),Infinity);
  assert(E.reachable(g,p,ship,true).some(op=>op.tile===end.id&&op.path.includes(canal.id)));
  match.command(p,{type:'move',unit:ship.id,tile:end.id});
  assert.equal(ship.tile,end.id);
});

function damBoard(){
  const f=scenario(),{g,p,home,tile}=f;
  p.techs.push('buttress','electricity');
  const other=E.foundCity(g,p,E.addUnit(g,p.id,'settler',tile(12,3).id));
  const a=tile(5,3),b=tile(9,3),adjacent=tile(6,3),otherRiver=tile(4,6),bad=tile(4,3);
  for(let col=4;col<=10;col++){
    const plot=tile(col,3);
    plot.river=true;
    plot.riverEdges=plot===bad?[0]:[0,1,2,3];
    plot.owner=p.id;
    plot.territoryCity=col<=6?home.id:other.id;
  }
  Object.assign(otherRiver,{owner:p.id,territoryCity:home.id,river:true,riverEdges:[3,4]});
  g.settings.climateEnabled=true;
  initializeClimate(g);
  E.refreshVisibility(g);
  return {...f,other,a,b,bad,adjacent,otherRiver};
}
test('a sited dam protects one hydraulic reach, rejects a duplicate, and can support hydro directly',t=>{
  const {g,p,home,other,a,b,adjacent,otherRiver}=damBoard();
  assert.equal(damSite(g.map,a).system,damSite(g.map,b).system);
  assert.notEqual(damSite(g.map,a).system,damSite(g.map,otherRiver).system);
  assert(!E.buildable(g,p,home,'dam'));
  assert(E.buildable(g,p,home,'dam',a.id));
  a.hill=true;
  assert(!E.buildable(g,p,home,'dam',a.id));
  a.hill=false;
  assert(E.buildable(g,p,other,'dam',b.id));
  const sim=new GameSimulation(g);
  t.after(()=>sim.dispose());
  const initial=E.housing(g,home);
  sim.command(p,{type:'produce',city:home.id,item:'dam',tile:a.id});
  assert(!E.buildable(g,p,other,'dam',b.id));
  home.production.progress=home.production.cost;E.finishTurn(g);
  assert.equal(a.district?.item,'dam');
  assert(a.district.damEdges.length>=2);
  assert.equal(E.housing(g,home),initial+3);
  assert(!E.buildable(g,p,other,'dam',b.id));
  assert(climateProtection(g,adjacent,'flood'));
  assert(climateProtection(g,b,'flood'));
  assert(!climateProtection(g,otherRiver,'flood'));
  const f=startDisaster(g,'flood',a.id);
  assert(f.tiles.includes(adjacent.id));
  assert(!f.tiles.includes(otherRiver.id));
  assert(!home.buildings.includes('factory'));
  assert(E.buildable(g,p,home,'hydroplant'));
  a.pillaged=true;
  assert(!E.buildable(g,p,home,'hydroplant'));
  assert(!climateProtection(g,adjacent,'flood'));
  assert.equal(E.housing(g,home),initial);
  assert.deepEqual(E.restore(E.serialize(g)).map.tiles[a.id].district.damEdges,a.district.damEdges);
});
test('existing city-only dam and grandfathered in-progress work survive a reload',()=>{
  const {g,p,home,other,a,b}=damBoard();
  delete g.settings.waterworksRules;
  home.buildings.push('dam');
  other.production={item:'dam',tile:null,progress:1,cost:1};
  const restored=E.restore(E.serialize(g)),seat=restored.players[p.id];
  const old=restored.cities.find(c=>c.id===home.id),queued=restored.cities.find(c=>c.id===other.id);
  assert(climateProtection(restored,restored.map.tiles[a.id],'flood'));
  assert(E.buildable(restored,seat,queued,'dam'));
  E.finishTurn(restored);
  assert(queued.buildings.includes('dam'));
  assert(!queued.districts.some(d=>d.item==='dam'));
  assert(climateProtection(restored,restored.map.tiles[b.id],'flood'));
});
test('founding a city grants unobstructed 3-ring vision while direct firing lines stay terrain-blocked',()=>{
  const {g,p,q,home,tile}=scenario();
  const center=tile(12,12);
  Object.assign(g.map.tiles[home.tile],{owner:null,cityId:null});
  home.tile=center.id;
  Object.assign(center,{terrain:'grass',hill:false,feature:null,owner:p.id,cityId:home.id});
  const ring1=neighbors(g.map,center);
  const obstacles=[
    {terrain:'grass',hill:false,feature:'forest'},
    {terrain:'grass',hill:false,feature:'jungle'},
    {terrain:'grass',hill:true,feature:'forest'},
    {terrain:'mountain',hill:false,feature:null},
    {terrain:'plains',hill:true,feature:'jungle'},
    {terrain:'mountain',hill:false,feature:null}
  ];
  ring1.forEach((n,i)=>Object.assign(n,obstacles[i%obstacles.length]));
  E.refreshVisibility(g);
  const full=tilesInRange(g.map,center,3);
  assert(full.every(t=>p.visible.includes(t.id)&&p.explored.includes(t.id)));
  const behindMountain=ring1.find(n=>n.terrain==='mountain'),outer=neighbors(g.map,behindMountain).find(t=>tilesInRange(g.map,center,3).some(x=>x.id===t.id)&&t.id!==center.id&&!ring1.includes(t));
  const archer=E.addUnit(g,p.id,'archer',center.id),enemy=E.addUnit(g,q.id,'warrior',outer.id);
  home.walls=200;
  E.refreshVisibility(g);
  assert(p.visible.includes(outer.id));
  assert.equal(E.attackOrderFailure(g,p,archer,{type:'attack',unit:archer.id,targetUnit:enemy.id})?.code,'attack.obstructed');
  assert.equal(E.canCityAttackUnit(g,p,home,enemy),false);
});
