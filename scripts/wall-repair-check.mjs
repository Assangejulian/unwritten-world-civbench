// In-memory cities only. Pass --driver=... for a separately compiled SDK player.
import assert from 'node:assert/strict';
import {spawnSync} from 'node:child_process';
import {test} from 'node:test';
import * as E from '../src/engine.mjs';
import {WALL_REPAIR as repair,WALL_TIERS,cityWallCapacity,productionQueueConflict} from '../src/rules.mjs';
import {cityUnderSiege} from '../src/movement-rules.mjs';
import {neighbors} from '../src/world.mjs';
import {beginWar} from '../src/warfare.mjs';
import {GameSimulation} from '../src/turns.mjs';
import {RealtimeSimulation} from '../src/realtime.mjs';
import {cleanActions} from '../src/environment/projection.mjs';
import {field} from './imperial-fixture.mjs';

function front(level=1,hp=40){
  const {g,p,q,other:c}=field();
  c.buildings=WALL_TIERS.slice(1,level+1).map(row=>row.building);
  c.walls=hp;c.hp=100;
  const ring=neighbors(g.map,g.map.tiles[c.tile]);
  const add=(type,i)=>E.addUnit(g,p.id,type,ring[i].id);
  const produce=(item=repair,extra={})=>E.applyAction(g,q,{type:'produce',city:c.id,item,...extra});
  const view=(owner=q,memo)=>E.snapshot(g,owner.id,{memo}).cities.find(v=>v.id===c.id);
  const option=()=>E.productionOptions(g,q,c).find(o=>o.item===repair);
  const status=()=>E.wallRepairStatus(g,c);
  const hit=u=>{E.refreshVisibility(g);E.applyAction(g,p,{type:'attack',unit:u.id,targetCity:c.id});};
  return {g,p,q,c,add,produce,view,option,status,hit};
}

test('Only damaged defenses offer one location-free project, priced by missing HP and speed',()=>{
  const {g,q,c,option,produce,status}=front(0,0);
  assert.equal(g.settings.wallRepair,1);assert(!option());assert.throws(()=>produce());
  c.buildings.push('walls');c.walls=100;assert(!status());assert(!option());
  c.walls=99;assert.equal(option().cost,1);
  c.walls=39;assert.equal(option().cost,31);g.settings.gameSpeed='online';assert.equal(option().cost,16);
  c.buildings=WALL_TIERS.slice(1).map(t=>t.building);c.walls=0;g.settings.gameSpeed='standard';
  assert.equal(option().cost,225);assert.equal(status().damage,450);
  assert.throws(()=>produce(repair,{repeat:true}));assert.throws(()=>produce(repair,{tile:c.tile}));
  assert.throws(()=>produce(repair,{type:'purchase'}));assert(!c.production);
  produce();assert.equal(c.production.cost,225);assert(productionQueueConflict(c,repair));
  assert.throws(()=>produce(repair,{queue:true}));assert.equal(E.orderCost(g,c),225);
  assert.equal(E.observation(g,q).cities.find(v=>v.id===c.id).wallRepair.capacity,450);
});

test('A real hit blocks three complete rounds, with matching seat, workshop and action previews',()=>{
  const {g,p,q,c,add,hit,view,option,status,produce}=front();
  beginWar(g,p,q,E.event);hit(add('archer',0));assert.equal(c.walls,39);
  const memo=new Map();
  for(const wait of [3,2,1]){
    assert.equal(status().turns,wait);assert(!option());assert.throws(()=>produce());
    assert(!cleanActions(g,q).some(a=>a.item===repair));
    assert.equal(view(q,memo).wallRepair.turns,wait);
    E.finishTurn(g);assert.equal(c.walls,39);
  }
  assert(status().ready);assert.equal(c.hp,130);
  const row=option(),a=cleanActions(g,q).find(a=>a.item===repair);
  assert.equal(a.preview.cost,row.cost);assert.deepEqual(a.preview.wallRepair,status());
  assert.deepEqual(view(q,memo).wallRepair,status());assert.deepEqual(view().options.find(o=>o.item===repair).wallRepair,status());
  assert(!('wallRepair' in view(p)));assert(!('productionStatus' in view(p)));
  produce();assert(!('wallRepair' in view(p)));assert.equal(view(p).production,null);
});

test('Reattack freezes invested production, reprices, saves, resumes and restores only the wall pool',()=>{
  const {g,p,q,c,add,hit,produce,view}=front();
  beginWar(g,p,q,E.event);produce();c.production.progress=30;
  hit(add('archer',0));assert.equal(c.production.cost,31);
  const paused=view().productionStatus;
  assert.equal(paused.rate,0);assert.equal(paused.turns,null);assert(paused.paused);
  const loaded=E.restore(E.serialize(g)),copy=loaded.cities.find(v=>v.id===c.id);
  for(const game of [g,loaded]){
    const city=game.cities.find(v=>v.id===c.id);
    for(let n=0;n<3;n++){E.finishTurn(game);assert.equal(city.production.progress,30);assert.equal(city.walls,39);}
    E.finishTurn(game);assert.equal(city.walls,100);assert.equal(city.hp,140);assert.equal(city.production,null);
    assert.deepEqual(city.buildings,['walls']);assert(!E.wallRepairStatus(game,city));
  }
  assert.equal(c.storedProduction,copy.storedProduction);
});

test('Full encirclement blocks repair and city healing until relief, even with enough progress',()=>{
  const {g,p,c,q,add,produce,status,view,option}=front(2,0);beginWar(g,p,q,E.event);
  produce();c.production.progress=100;add('warrior',0);const blocker=add('warrior',3);
  E.refreshVisibility(g);assert(cityUnderSiege(g,c));assert(status().underSiege);
  assert(view().productionStatus.paused);assert(!option());assert.throws(()=>produce());
  E.finishTurn(g);assert.equal(c.walls,0);assert.equal(c.hp,100);assert.equal(c.production.progress,100);
  blocker.type='archer';assert(!cityUnderSiege(g,c));E.finishTurn(g);
  assert.equal(c.hp,110);assert.equal(c.walls,200);assert.equal(c.production,null);
  assert(E.canCityAttackUnit(g,q,c,blocker));
});

test('A second attack restarts the lockout and chopping during the pause cannot force completion',()=>{
  const {g,p,q,c,add,produce,hit,status}=front();
  beginWar(g,p,q,E.event);produce();c.production.progress=29;
  hit(add('archer',0));E.finishTurn(g);E.finishTurn(g);assert.equal(status().turns,1);
  hit(add('archer',1));assert.equal(status().turns,3);
  const timber=neighbors(g.map,g.map.tiles[c.tile])[4];timber.feature='forest';timber.owner=q.id;
  q.techs.push('mining');const unit=E.addUnit(g,q.id,'builder',timber.id);
  E.applyAction(g,q,{type:'chop',unit:unit.id});
  assert.equal(c.production.progress,29);assert(c.storedProduction>0);assert.equal(c.walls,38);
  E.finishTurn(g);assert.equal(c.production.progress,29);assert.equal(status().turns,2);
});

test('An assault discards the defeated owner’s order, shelf and queue and starts the new owner’s wait',()=>{
  const {g,p,q,c,add,produce,hit,status}=front();
  beginWar(g,p,q,E.event);produce('monument');c.production.progress=8;produce();produce('scout',{queue:true});
  c.hp=1;const soldier=add('swordsman',0);add('siegetower',3);hit(soldier);
  assert.equal(c.owner,p.id);assert.equal(c.walls,0);assert.equal(c.production,null);
  assert(!c.productionQueue&&!c.partialProduction);assert.equal(status().turns,3);
  assert(!E.buildable(g,p,c,repair));for(let n=0;n<3;n++)E.finishTurn(g);
  assert.equal(c.walls,0);assert(E.buildable(g,p,c,repair));
});

test('Queue rechecks the current quote, skips stale entries and avoids duplicates after switching',()=>{
  const {g,c,produce}=front();
  produce('monument');produce(repair,{queue:true});assert.throws(()=>produce(repair,{queue:true}));
  c.walls=20;c.production.progress=c.production.cost;
  E.finishTurn(g);assert.equal(c.production.item,repair);assert.equal(c.production.cost,40);
  const paid=c.production.progress;assert(paid>0);
  produce('warrior');assert.equal(E.shelvedProgress(c,repair),paid);produce(repair,{queue:true});
  produce();assert.equal(c.production.progress,paid);assert(!c.productionQueue);
  produce('warrior');produce(repair,{queue:true});produce('scout',{queue:true});
  c.lastAttackedAt=g.turn*20;c.production.progress=c.production.cost;
  E.finishTurn(g);assert.equal(c.production.item,'scout');assert.equal(c.walls,20);
  assert(!c.productionQueue);assert.equal(E.shelvedProgress(c,repair),paid);
});

test('Realtime admission rejects a stale order and waits exactly 60 simulation seconds',()=>{
  const {g,q,c,option,status}=front();const sim=new RealtimeSimulation(g);
  try{
    const order={type:'produce',city:c.id,item:repair};
    sim.tick(.25);assert(option());sim.enqueue(q,[order],{manual:true});c.lastAttackedAt=g.realtime.time;
    sim.tick(.05);assert.equal(sim.stats.rejected,1);assert(!c.production);
    sim.tick(59.9);assert(!option());assert.equal(status().seconds,1);
    sim.tick(.05);assert(status().ready);assert(option());assert.equal(c.walls,40);
    sim.enqueue(q,[order],{manual:true});sim.tick(.05);assert.equal(c.production.item,repair);
    c.lastAttackedAt=g.realtime.time;sim.tick(59.95);
    assert.equal(c.production.progress,0);assert.equal(c.walls,40);
    sim.tick(20);assert(c.production.progress>0);
  }finally{sim.dispose();}
});

test('National turn mode counts a round only after the last seat',()=>{
  const {g,c,status}=front();g.settings.playMode='turns';const sim=new GameSimulation(g);
  try{
    c.lastAttackedAt=g.realtime.time;
    for(let n=0;n<9;n++){assert.equal(status().turns,3-Math.floor(n/3));sim.advanceTurnCursor();}
    assert(status().ready);assert.equal(c.walls,40);
  }finally{sim.dispose();}
});

test('Upgrading a wall preserves the old damage and an external full repair releases the order',()=>{
  const {g,q,c,produce,status}=front();q.techs.push('buttress');produce('medievalwalls');
  c.production.progress=c.production.cost;E.finishTurn(g);
  assert.equal(cityWallCapacity(c),200);assert.equal(c.walls,140);assert.equal(status().cost,30);
  produce();c.production.progress=11;c.walls=200;E.finishTurn(g);assert(!c.production);assert.equal(c.storedProduction,11);
});

test('Unmarked saves retain automatic repair, corrupted or duplicated projects fail loading',()=>{
  const {g,q,c,produce}=front();const legacy=JSON.parse(E.serialize(g));delete legacy.settings.wallRepair;
  const old=E.restore(JSON.stringify(legacy)),city=old.cities.find(v=>v.id===c.id);
  E.finishTurn(old);assert.equal(city.walls,45);assert(!E.wallRepairStatus(old,city));
  assert(!E.buildable(old,old.players[q.id],city,repair));produce();
  for(const change of [
    save=>{delete save.settings.wallRepair;},save=>{save.settings.wallRepair=2;},
    (save,v)=>{v.production.tile=v.tile;},(save,v)=>{v.production.repeat=true;},
    (save,v)=>{v.productionQueue={owner:v.owner,items:[{item:repair}]};}
  ]){
    const save=JSON.parse(E.serialize(g));change(save,save.cities.find(v=>v.id===c.id));
    assert.throws(()=>E.restore(JSON.stringify(save)));
  }
});

const driver=process.argv.find(a=>a.startsWith('--driver='))?.slice(9);
if(driver)test('Native player chooses a breached wall over routine development and defers minor chips',()=>{
  const {g,q,c,produce}=front(1,0);
  q.manual=false;
  const choose=()=>{
    const obs=E.observation(g,q);
    const child=spawnSync(driver,[],{input:JSON.stringify(obs)+'\n',encoding:'utf8',windowsHide:true,timeout:8000,maxBuffer:8e6});
    assert.equal(child.status,0,child.error?.message||child.stderr);
    return JSON.parse(child.stdout).orders.find(a=>a.type==='produce'&&a.city===c.id)?.item;
  };
  assert.equal(choose(),'warrior');
  E.addUnit(g,q.id,'warrior',c.tile);E.addUnit(g,q.id,'archer',neighbors(g.map,g.map.tiles[c.tile])[0].id);
  E.refreshVisibility(g);assert.equal(choose(),repair);
  c.walls=99;const alternative=choose();assert(alternative&&alternative!==repair);
  c.walls=0;produce();c.production.progress=c.production.cost;E.finishTurn(g);
  assert.equal(c.walls,100);assert.notEqual(choose(),repair);
});
