import assert from 'node:assert/strict';
import {spawnSync} from 'node:child_process';
import {resolve} from 'node:path';
import {field} from './imperial-fixture.mjs';
import * as E from '../src/engine.mjs';
import {beginWar} from '../src/warfare.mjs';
import {WALL_TIERS,TECHS} from '../src/rules.mjs';
import {RealtimeSimulation} from '../src/realtime.mjs';

const driver=resolve(process.argv[2]||'bin/01_astra.exe');
const results=[];
function choose(input){
  const r=spawnSync(driver,[],{input:JSON.stringify(input)+'\n',encoding:'utf8',windowsHide:true,timeout:12000,maxBuffer:8e6});
  assert.equal(r.status,0,r.error?.message||r.stderr);
  return JSON.parse(r.stdout).orders;
}
function setup(walls=450,hp=200,tier=4) {
  const {g,p,q,other:city,tile}=field();
  Object.assign(g.settings,{playMode:'turns',autosaveEnabled:false,strategicStock:0});
  p.manual=false;p.civics=[];p.techs=Object.keys(TECHS);g.turn=130;
  Object.assign(city,{walls,hp,buildings:WALL_TIERS.slice(1,tier+1).map(t=>t.building)});
  beginWar(g,p,q,E.event);
  const add=(kind,x,y,owner=p.id)=>E.addUnit(g,owner,kind,tile(x,y).id);
  const state=()=>[city.walls,city.hp,city.owner];
  function orders(test,actors) {
    E.refreshVisibility(g);
    const input=E.observation(g,p);
    input.legalActions=input.legalActions.filter(a=>actors.some(u=>u.id===a.unit));
    const options=input.legalActions.filter(a=>a.type==='attack');
    for(const u of actors)assert(options.some(a=>a.unit===u.id&&a.targetCity===city.id),test+' missing legal city target '+u.type);
    const orders=choose(input);
    const attacks=orders.filter(a=>a.type==='attack');
    const log={test,start:state(),actions:orders.map(a=>[a.unit,a.type]),attacks:[]};
    if(test==='guard-gun')log.targets=options.filter(a=>a.targetUnit&&a.unit===actors[0].id).map(a=>[a.targetUnit,a.distance,a.health,a.hint.expectedDamage]);
    results.push(log);
    if(process.env.FIRE_TRACE)console.error(test,JSON.stringify(orders));
    for(const a of attacks){
      const u=actors.find(u=>u.id===a.unit);
      const action=options.find(o=>o.unit===a.unit&&o.targetCity===a.targetCity&&o.targetUnit===a.targetUnit);
      assert(action);
      const {expectedDamage,wallDamage,cityDamage,openCityDamage,siegeAid}=action.hint;
      const row={actor:u.id,kind:u.type,city:a.targetCity,enemy:a.targetUnit,priority:a.priority,expectedDamage,wallDamage,cityDamage,openCityDamage,siegeAid};
      if(!g.realtime){
        E.applyAction(g,p,a);
        row.after=state();
      }
      log.attacks.push(row);
    }
    return attacks;
  }
  return {g,p,q,city,add,orders,state};
}

{
  const {add,orders}=setup();
  const team=[add('machinegun',26,3),add('machinegun',28,5),add('crossbow',30,3)];
  assert.equal(orders('intact',team).length,0);
}
{
  const {add,orders,state}=setup(1);
  const gun=add('machinegun',26,3);
  assert.equal(orders('last-wall',[gun]).length,1);
  assert.deepEqual(state(),[0,200,1]);
}
{
  const {add,orders,state}=setup();
  const a=add('machinegun',26,3),b=add('machinegun',27,2),c=add('rocketartillery',28,5);
  const v=add('warrior',27,3,1);v.hp=1;
  const shots=orders('wall-and-threat',[a,b,c]);
  assert.equal(shots.length,2);assert.equal(shots[0].unit,c.id);assert(shots[0].targetCity);
  assert.equal(shots[1].targetUnit,v.id);assert(state()[0]<440);assert.equal(state()[1],200);
}
{
  const {add,orders,city,p}=setup(10);
  const a=add('machinegun',26,3),b=add('machinegun',28,5),c=add('rocketartillery',30,3);
  const x=add('infantry',27,3),y=add('mechanized',29,3);
  const shots=orders('breach-fire-occupy',[a,b,c,x,y]);
  assert.equal(shots.length,3);assert.equal(shots[0].unit,c.id);
  assert([a.id,b.id].includes(shots[1].unit));assert([x.id,y.id].includes(shots[2].unit));
  assert.equal(city.owner,p.id);
}
{
  const {add,orders,city,p}=setup(200,20,2);
  const a=add('trebuchet',26,3),x=add('infantry',27,3),y=add('mechanized',29,3);
  add('siegetower',28,2);
  const shots=orders('tower-bypass',[a,x,y]);
  assert.equal(shots.length,2);assert.equal(shots[0].unit,a.id);
  assert.equal(results.at(-1).attacks[1].siegeAid,'tower');
  assert(results.at(-1).attacks[0].after[0]>0);assert.equal(city.owner,p.id);
}
{
  const {add,orders,city,p}=setup(0,1,0);
  const a=add('machinegun',26,3),b=add('machinegun',28,5),x=add('infantry',27,3),y=add('mechanized',29,3);
  const shots=orders('last-city-hp',[a,b,x,y]);
  assert.equal(shots.length,2);assert([x.id,y.id].includes(shots[1].unit));assert.equal(city.owner,p.id);
}
{
  const {add,orders}=setup();
  const mg=add('machinegun',26,3),gun=add('rocketartillery',29,2);
  const bait=add('warrior',24,3,1),threat=add('warrior',28,2,1);bait.hp=threat.hp=1;
  const shots=orders('guard-gun',[mg,gun]);
  const [first,second]=results.at(-1).targets;
  assert.deepEqual(first.slice(1),second.slice(1));assert.equal(first[0],bait.id);
  assert.equal(shots[0].unit,gun.id);assert(shots[0].targetCity);
  assert.equal(shots[1].targetUnit,threat.id);
}
{
  const {g,p,city,add,orders,state}=setup(10,10);
  g.settings.playMode='realtime';const sim=new RealtimeSimulation(g);
  try {
    const gun=add('rocketartillery',30,3),melee=add('infantry',27,3);
    const shots=orders('pending-occupier',[gun,melee]);
    assert.equal(shots.length,1);assert.equal(shots[0].unit,gun.id);
    assert.deepEqual(results.at(-1).actions,[[gun.id,'attack']]);
    sim.enqueue(p,shots);sim.tick(.05);assert.deepEqual(state(),[10,10,1]);
    sim.tick(2);assert.deepEqual(state(),[0,0,1]);
    results.at(-1).attacks[0].after=state();
    const entry=orders('occupy-after-impact',[melee]);
    assert.equal(entry.length,1);assert.equal(entry[0].unit,melee.id);
    sim.enqueue(p,entry);sim.tick(.05);sim.tick(2);assert.equal(city.owner,p.id);
    assert.equal(sim.stats.rejected,0);results.at(-1).attacks[0].after=state();
  } finally {sim.dispose();}
}
{
  const {g,add,orders,state,p,city}=setup(100,200,1);
  g.settings.playMode='realtime';const sim=new RealtimeSimulation(g);
  try {
    const u=add('crossbow',26,3);
    assert.equal(orders('realtime-intact',[u]).length,0);
    const manual=E.observation(g,p).legalActions.find(a=>a.unit===u.id&&a.type==='attack'&&a.targetCity===city.id);
    assert.equal(manual.hint.wallDamage,1);
    sim.enqueue(p,[manual],{manual:true});sim.tick(.05);sim.tick(1.2);
    assert.deepEqual(state(),[99,200,1]);
    assert(!E.attackTargets(g,p,u).some(a=>a.targetCity===city.id));sim.tick(Math.max(0,u.attackUntil-g.realtime.time)+.1);
    assert.equal(orders('realtime-after-cooldown',[u]).length,0);
    city.walls=1;
    const shots=orders('realtime-last-wall',[u]);assert.equal(shots.length,1);
    sim.enqueue(p,[{type:'fortify',unit:u.id}]);const id=g.realtime.queues[0][0].id;
    sim.enqueue(p,shots);assert.equal(g.realtime.queues[0][0].id,id);assert.equal(g.realtime.queues[0][0].action.type,'attack');
    sim.tick(.05);sim.tick(1.2);assert.deepEqual(state(),[0,200,1]);
    assert.equal(sim.stats.rejected,0);
    results.at(-1).attacks[0].after=state();
  } finally {sim.dispose();}
}
for(const occupied of [0,5])for(const mode of ['garrison','walls','both']){
  const {g,p,q,home,tile}=field();g.settings.playMode='turns';p.manual=false;
  Object.assign(home,{occupation:occupied,walls:100,buildings:['walls']});beginWar(g,p,q,E.event);
  const mg=E.addUnit(g,p.id,'machinegun',home.tile);
  const archer=E.addUnit(g,q.id,'archer',tile(2,3).id),infantry=E.addUnit(g,q.id,'warrior',tile(4,3).id);
  archer.hp=infantry.hp=1;E.refreshVisibility(g);
  const input=E.observation(g,p);
  input.legalActions=input.legalActions.filter(a=>(mode!=='walls'&&a.unit===mg.id)||(mode!=='garrison'&&a.type==='cityAttack'&&a.city===home.id));
  assert.equal(input.enemies.find(e=>e.id===infantry.id).canCapture,true);
  assert.equal(input.enemies.find(e=>e.id===archer.id).canCapture,false);
  const orders=choose(input);
  assert.equal(orders.length,mode==='both'?2:1);
  assert.equal(orders[0].targetUnit,occupied?infantry.id:archer.id);
  if(mode==='both')assert.notEqual(orders[0].targetUnit,orders[1].targetUnit);
  for(const a of orders){
    E.applyAction(g,p,a);
    assert(!g.units.some(u=>u.id===a.targetUnit));
  }
  results.push({test:'defense-'+mode,occupied,archer:archer.id,infantry:infantry.id,orders});
}
console.log(JSON.stringify({passed:true,driver,results},null,2));
