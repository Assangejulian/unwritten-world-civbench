// No player saves or persistent server state. Optional native driver takes one JSON observation.
import assert from 'node:assert/strict';
import {spawnSync} from 'node:child_process';
import {field} from './imperial-fixture.mjs';
import * as E from '../src/engine.mjs';
import {GameSimulation} from '../src/turns.mjs';
import {RealtimeSimulation} from '../src/realtime.mjs';
import {unitRoute} from '../src/player-planning.mjs';
import {planBatchMoves} from '../src/batch-intent.mjs';

const native=process.argv[2],move=(u,tile)=>({type:'move',unit:u.id,tile});
for(const [moving,waiting] of [['warrior','builder'],['settler','warrior']]){
 const {g,p,tile}=field(),from=tile(9,8).id,dest=tile(8,8).id;
 const a=E.addUnit(g,p.id,moving,from),b=E.addUnit(g,p.id,waiting,dest);
 E.refreshVisibility(g);
 const sim=new GameSimulation(g);
 assert.deepEqual(unitRoute(g,p,a,dest).path,[from,dest]);
 const obs=E.observation(g,p,{nativeRoutes:true,pathsForUnit:a.id});
 obs.legalActions=obs.legalActions.filter(o=>o.type==='move'&&o.unit===a.id&&o.tile===dest);
 assert.equal(obs.legalActions.length,1);
 if(native){
  for(const playMode of ['turns','realtime']){
   const run=spawnSync(native,[],{input:JSON.stringify({...obs,playMode}),encoding:'utf8',windowsHide:true});
   assert.equal(run.status,0,run.stderr);
   assert(JSON.parse(run.stdout).orders.some(o=>o.unit===a.id&&o.tile===dest),run.stdout);
  }
 }
 const moves=b.moves;
 sim.command(p,move(a,dest));
 assert.equal(a.tile,b.tile);
 assert.equal(b.moves,moves);
 assert.equal(E.linkedPartner(g,a),undefined);
 const saved=E.restore(E.serialize(g));
 assert.equal(saved.units.filter(v=>v.tile===dest).length,2);
 for(const kind of ['warrior','settler']){
  const other=E.addUnit(g,p.id,kind,tile(7,8).id);
  assert(!E.reachable(g,p,other).some(m=>m.tile===dest));
  assert.throws(()=>sim.command(p,move(other,dest)));
 }
 sim.command(p,move(b,from));
 assert.equal(a.tile,dest);
 assert.equal(b.tile,from);
 sim.dispose();
 console.log('PASS',moving,'joins',waiting,'without a link, blocks duplicates, saves and separates');
}

{
 const {g,p,tile}=field();
 const a=E.addUnit(g,p.id,'warrior',tile(6,8).id),b=E.addUnit(g,p.id,'builder',tile(7,8).id);
 const dest=tile(8,8).id;
 E.refreshVisibility(g);
 const reach=E.reachable(g,p,a,true).find(m=>m.tile===dest);
 assert.deepEqual(reach.path,[a.tile,b.tile,dest]);
 const sim=new GameSimulation(g);
 sim.command(p,{type:'linkUnits',unit:a.id,targetUnit:b.id});
 sim.command(p,move(a,b.tile));
 const stationary=E.addUnit(g,p.id,'settler',dest);
 assert(!E.reachable(g,p,a).some(m=>m.tile===dest));
 sim.command(p,{type:'unlinkUnits',unit:a.id});
 assert.equal(E.linkedPartner(g,b),undefined);
 sim.command(p,move(a,stationary.tile));
 assert.notEqual(a.tile,b.tile);
 sim.dispose();
 console.log('PASS transit, an explicit escort needs both slots, and breaking the link in place');
}

{
 const {g,p,tile}=field(),dest=tile(8,8).id;
 const u=E.addUnit(g,p.id,'builder',dest-1),v=E.addUnit(g,p.id,'warrior',dest+1),w=E.addUnit(g,p.id,'scout',dest-32);
 E.refreshVisibility(g);
 const sim=new RealtimeSimulation(g);
 const plan=planBatchMoves(g,p,[u.id,v.id,w.id],dest);
 assert.equal(plan.assignments.filter(a=>a.action.tile===dest).length,2);
 assert(sim.start(p,move(u,dest)));
 assert(!E.deploymentFree(g,dest,u));
 assert(E.deploymentFree(g,dest,v));
 assert(sim.start(p,move(v,dest)));
 assert(!sim.start(p,move(w,dest)));
 assert(!E.deploymentFree(g,dest,v));
 const saved=E.restore(E.serialize(g));
 assert.equal(saved.units.filter(a=>a.activity?.to===dest).length,2);
 sim.tick(3);
 assert.equal(u.tile,dest);
 assert.equal(v.tile,dest);
 assert.equal(sim.stats.rejected,0);
 sim.dispose();
 console.log('PASS timed reservations, batch destinations and both simultaneous impacts');
}

{
 const {g,p,home}=field();
 for(const t of g.map.tiles)if(t.owner===p.id&&t.id!==home.tile)t.terrain='mountain';
 E.addUnit(g,p.id,'warrior',home.tile);
 assert.equal(E.unitDeployment(g,p,home,'builder').id,home.tile);
 assert(!E.unitDeployment(g,p,home,'warrior'));
 const offers=E.cityPurchases(g,p,home);
 assert.equal(offers.find(o=>o.item==='builder').available,true);
 assert.equal(offers.find(o=>o.item==='warrior').available,false);
 E.applyAction(g,p,{type:'purchase',city:home.id,item:'builder'});
 assert.equal(g.units.filter(v=>v.tile===home.tile).length,2);
 assert(!E.unitDeployment(g,p,home,'builder'));
 console.log('PASS per-slot deployment and purchase quotes in a fully garrisoned city');
}

{
 const {g,p,q,tile}=field(),dest=tile(8,8).id;
 const a=E.addUnit(g,p.id,'warrior',dest-1),b=E.addUnit(g,q.id,'builder',dest);
 E.refreshVisibility(g);
 assert(!E.reachable(g,p,a).some(m=>m.tile===dest));
 p.relations[q.id].status=q.relations[p.id].status='war';
 assert(E.canCaptureCivilian(g,a,b));
 const guard=E.addUnit(g,q.id,'warrior',dest);
 assert(!E.canCaptureCivilian(g,a,b));
 assert(!E.canTargetUnit(g,a,b));
 assert(!E.reachable(g,p,a).some(m=>m.tile===dest));
 assert(E.attackTargets(g,p,a).some(m=>m.targetUnit===guard.id));
 console.log('PASS foreign civilians still require capture, the defending soldier shields the civilian');
}
