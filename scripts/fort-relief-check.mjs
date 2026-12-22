import assert from 'node:assert/strict';
import {field} from './imperial-fixture.mjs';
import * as E from '../src/engine.mjs';
import {FORT_RELIEF} from '../src/rules.mjs';
import {GameSimulation} from '../src/turns.mjs';
import {RealtimeSimulation} from '../src/realtime.mjs';
import {cleanActions} from '../src/environment/projection.mjs';

function scenario(){
  const {g,p,q,home,tile}=field();
  const road=[10,11,12,13].map(x=>Object.assign(tile(x,10),{owner:p.id,territoryCity:home.id,road:true}));
  const [start,middle,,end]=road;
  start.fort={owner:p.id,hp:160,style:p.leaderKey};
  const u=E.addUnit(g,p.id,'spearman',start.id),v=E.addUnit(g,p.id,'swordsman',end.id);
  u.hp=30;v.hp=46;
  const action={type:'fortRelief',unit:u.id,targetUnit:v.id};
  E.refreshVisibility(g);
  return {g,p,q,tile,road,start,middle,end,u,v,action};
}

assert.deepEqual(FORT_RELIEF,{turns:3,seconds:60,range:3});
{
  const {g,p,q,tile,road,start,end,u,v,action}=scenario();
  const builder=E.addUnit(g,p.id,'builder',start.id),settler=E.addUnit(g,p.id,'settler',end.id);
  E.addUnit(g,q.id,'scout',tile(10,9).id);
  E.refreshVisibility(g);
  const sim=new GameSimulation(g),path=road.map(t=>t.id);
  const preview=E.legalActions(g,p,{onlyUnit:u.id}).find(a=>a.type==='fortRelief');
  assert.equal(preview.targetUnit,v.id);
  assert.equal(preview.hint.health,46);
  assert.deepEqual(preview.hint.path,path);
  assert.deepEqual(cleanActions(g,p).find(a=>a.type==='fortRelief').preview.path,path);
  const turn=g.turn;
  sim.command(p,{...action,hint:{path:[start.id,end.id]}});
  assert.deepEqual([u.tile,v.tile,builder.tile,settler.tile],[end.id,start.id,start.id,end.id]);
  assert.deepEqual([u.hp,v.hp,u.moves,v.moves,u.acted,v.acted],[30,46,0,0,true,true]);
  assert.equal(E.snapshot(g,p.id).map.tiles[start.id].fort.reliefUntilTurn,turn+3);
  assert.equal(E.observation(g,p).tiles.find(t=>t.id===start.id).fort.reliefUntilTurn,turn+3);
  const rival=E.snapshot(g,q.id).map.tiles[start.id];
  assert.equal(rival.fort.hp,160);
  assert.equal(rival.fort.reliefUntilTurn,undefined);
  assert.equal(rival.fortRelief,undefined);
  const restored=E.restore(E.serialize(g));
  assert.equal(E.snapshot(restored,p.id).map.tiles[start.id].fort.reliefUntilTurn,turn+3);
  const [guard,relieved]=restored.units;
  for(const actor of [guard,relieved]){actor.acted=false;actor.moves=E.movementAllowance(restored,actor);}
  assert.deepEqual(E.fortReliefTargets(restored,restored.players[p.id],relieved),[]);
  const invalid=JSON.parse(E.serialize(g));
  invalid.map.tiles[start.id].fortRelief.reliefUntilTurn=turn+4;
  assert.throws(()=>E.restore(JSON.stringify(invalid)),/fortress relief/);
  const reverse={...action,unit:v.id,targetUnit:u.id};
  for(let n=1;n<=3;n++){
    for(let i=0;i<g.players.length;i++)await sim.endTurn(sim.activePlayer,{force:true,system:true});
    assert.equal(g.turn,turn+n);
    if(n===1)start.fort={owner:p.id,hp:160,style:p.leaderKey};
    if(n<3){
      assert.deepEqual(E.fortReliefTargets(g,p,v),[]);
      assert.throws(()=>sim.command(p,reverse));
    }
  }
  sim.command(p,reverse);
  assert.deepEqual([u.tile,v.tile],[start.id,end.id]);
}

{
  const {g,p,u,v,action,start,end}=scenario();
  const sim=new RealtimeSimulation(g);
  sim.enqueue(p,[action],{manual:true});
  sim.tick(.05);
  const deadline=g.realtime.time+60;
  assert.deepEqual([u.tile,v.tile,u.acted,v.acted],[end.id,start.id,true,true]);
  assert.ok(u.cooldownUntil>g.realtime.time&&v.cooldownUntil>g.realtime.time);
  assert.equal(E.snapshot(g,p.id).map.tiles[start.id].fort.reliefUntilTime,deadline);
  const restored=E.restore(E.serialize(g));
  assert.equal(E.snapshot(restored,p.id).map.tiles[start.id].fort.reliefUntilTime,deadline);
  g.realtime.time=deadline-.05;sim.ready();
  assert.deepEqual(E.fortReliefTargets(g,p,v),[]);
  g.realtime.time=deadline;
  assert.equal(E.fortReliefTargets(g,p,v)[0].targetUnit,u.id);
}

{
  const {g,p,q,u,v,tile,start,middle,end,action}=scenario();
  const blocked=()=>{
    assert.deepEqual(E.fortReliefTargets(g,p,u),[]);
    assert.throws(()=>E.applyAction(g,p,action));
    assert.deepEqual([u.tile,v.tile,start.fortRelief],[start.id,end.id,undefined]);
  };
  for(const [object,values] of [
    [start.fort,{hp:159,owner:q.id}],[start,{road:false,pillaged:true}],[end,{roadPillaged:true}],
    [middle,{road:false,owner:null,roadPillaged:true,terrain:'coast'}],
    [v,{type:'settler',owner:q.id,hp:100,acted:true,linkedUnit:1,moves:0,stance:'sleep',cooldownUntil:100,activity:{action:{type:'fortify'}}}],
    [u,{type:'builder',acted:true,moves:1,zocUntil:100,moveOrder:{tile:end.id}}],
  ])for(const [key,value] of Object.entries(values)){
    const old=object[key];object[key]=value;
    blocked();object[key]=old;
  }
  const visible=p.visible;p.visible=visible.filter(id=>id!==middle.id);
  blocked();p.visible=visible;
  const distant=Object.assign(tile(14,10),{owner:p.id,road:true});
  v.tile=distant.id;
  assert.deepEqual(E.fortReliefTargets(g,p,u),[]);
  assert.throws(()=>E.applyAction(g,p,action));
  v.tile=end.id;
  const blocker=E.addUnit(g,q.id,'warrior',middle.id);
  blocked();
  blocker.tile=tile(20,8).id;
  assert.equal(E.fortReliefTargets(g,p,u).length,1);
  // An unseen incoming reservation may invalidate execution, never a preview.
  blocker.activity={action:{type:'move'},to:middle.id};
  assert.equal(E.fortReliefTargets(g,p,u).length,1);
  assert.throws(()=>E.applyAction(g,p,action));
  assert.equal(start.fortRelief,undefined);
  delete blocker.activity;
  // A friendly civilian on the road does not obstruct either soldier.
  const worker=E.addUnit(g,p.id,'builder',middle.id);
  E.applyAction(g,p,action);
  assert.deepEqual([u.tile,v.tile,worker.tile],[end.id,start.id,middle.id]);
}
console.log('Fortress relief checks passed.');
