import assert from 'node:assert/strict';
import {addUnit,applyAction,createGame,reachable,restore,serialize,snapshot,visual} from '../src/engine.mjs';
import {StateTransport} from '../src/state-transport.mjs';
import {field} from './imperial-fixture.mjs';

const checked=(label,test)=>{test();console.log('PASS '+label);};
const projected=(g,view)=>snapshot(g,view,{manualOptionsOnly:true,isolateWorld:true});
const moveOf=(v,id)=>v.visuals.events.findLast(e=>e.kind==='move'&&e.actor.id===id);
const see=(player,ids)=>{player.visible=ids.slice();player.explored=[...new Set([...player.explored,...ids])];};
const wire=value=>JSON.parse(JSON.stringify(value));

checked('Real movement captures the exact legal path for the owner and omniscient viewer',()=>{
  const {g,q,tile}=field(),actor=addUnit(g,q.id,'scout',tile(23,9).id);
  actor.moves=8;
  const legal=reachable(g,q,actor,true).find(r=>r.path.length>=3);
  assert(legal,'A multi-step destination should be reachable');
  applyAction(g,q,{type:'move',unit:actor.id,tile:legal.tile});
  for(const view of [-1,q.id]){
    const e=wire(moveOf(projected(g,view),actor.id));
    assert.deepEqual(e.path,legal.path);
    assert.equal(e.from,legal.path[0]);assert.equal(e.actor.tile,legal.tile);
    assert.equal(e.partial,undefined);assert.equal(e.audience,undefined);assert.equal(e.moveVisibleFrom,undefined);
  }
});

checked('Fog at emission is irreversible for old events, and current fog cuts a second suffix',()=>{
  const {g,p,q,z,tile}=field(),path=[6,7,8,9,10].map(x=>tile(x,9).id);
  const actor=addUnit(g,q.id,'scout',path.at(-1));
  const companion=addUnit(g,q.id,'warrior',tile(12,11).id);
  actor.linkedUnit=companion.id;companion.linkedUnit=actor.id;
  see(p,[path[0],...path.slice(2)]);see(z,[path.at(-1)]);
  const before=serialize(g),emitted=path.slice();
  visual(g,'move',actor,{from:path[0],path:emitted,linkedWith:companion.id});
  emitted[2]=tile(15,12).id;
  assert.equal(serialize(g),before,'Recording must not mutate the save');
  const current=()=>wire(moveOf(projected(g,p.id),actor.id));
  const atEmission=current();
  assert.deepEqual(atEmission.path,path.slice(2));assert.equal(atEmission.from,path[2]);assert.equal(atEmission.partial,true);
  assert.equal(atEmission.linkedWith,undefined);assert.equal(atEmission.actor.linkedUnit,undefined);
  assert.equal(atEmission.audience,undefined);assert.equal(atEmission.moveVisibleFrom,undefined);
  assert.equal(moveOf(projected(g,z.id),actor.id),undefined,'A visible endpoint alone is not a route');
  see(p,path);assert.deepEqual(current().path,path.slice(2),'Revealing a tile later does not authorize past motion there');
  see(p,[path[0],path[1],...path.slice(3)]);assert.deepEqual(current().path,path.slice(3),'No synthetic bridge across current fog');
  see(p,[path[0],path.at(-1)]);assert.equal(moveOf(projected(g,p.id),actor.id),undefined);
  see(p,path.slice(0,-1));assert.equal(moveOf(projected(g,p.id),actor.id),undefined,'No event when the enemy destination is not visible');
  see(z,path);assert.equal(moveOf(projected(g,z.id),actor.id),undefined,'A later observer cannot read an old unauthorized movement');
  for(const view of [-1,q.id]){
    const e=moveOf(projected(g,view),actor.id);
    assert.deepEqual(e.path,path);assert.equal(e.linkedWith,companion.id);
  }
});

checked('State transport reconnect and same-view delta use the current route projection',()=>{
  const {g,p,q,tile}=field(),path=[6,7,8,9].map(x=>tile(x,9).id);
  const actor=addUnit(g,q.id,'scout',path.at(-1));see(p,path);visual(g,'move',actor,{from:path[0],path});
  const t=new StateTransport();
  const state=(revision,since,view)=>wire(t.response(g.id,revision,view,since,g.id,()=>projected(g,view)));
  assert.deepEqual(moveOf(state(1,null,p.id).game,actor.id).path,path);
  see(p,path.slice(2));
  const update=state(2,1,p.id).delta;assert.equal(update.view,p.id);
  assert.deepEqual(moveOf(update.fields,actor.id).path,path.slice(2));
  assert.deepEqual(moveOf(state(2,null,p.id).game,actor.id).path,path.slice(2));
  assert.deepEqual(moveOf(state(2,null,-1).game,actor.id).path,path);
  see(p,path.slice(-1));
  assert.equal(moveOf(state(3,null,p.id).game,actor.id),undefined);
});

checked('Sonar detection is required along foreign submarine waypoints at capture and projection',()=>{
  const {g,p,q,tile}=field(),path=[6,7,8,9,10].map(x=>tile(x,9).id);
  for(const x of [6,7,8,9,10,11,12])tile(x,9).terrain='coast';
  const sonar=addUnit(g,p.id,'destroyer',tile(11,9).id),actor=addUnit(g,q.id,'submarine',path.at(-1));
  see(p,path);
  visual(g,'move',actor,{from:path[0],path});
  assert.deepEqual(moveOf(projected(g,p.id),actor.id).path,path.slice(-2));
  sonar.tile=tile(12,9).id;
  assert.equal(moveOf(projected(g,p.id),actor.id),undefined,'Detecting only the endpoint cannot reveal the previous step');
});

checked('Missing and mismatched enemy paths are never turned into speculative routes',()=>{
  const {g,p,q,tile}=field(),path=[6,7,8].map(x=>tile(x,9).id);
  const actor=addUnit(g,q.id,'scout',path.at(-1));see(p,path);
  visual(g,'move',actor,{from:path[0]});visual(g,'move',actor,{from:path[0],path:path.slice(0,-1)});
  assert.equal(moveOf(projected(g,p.id),actor.id),undefined);
  assert.equal(projected(g,-1).visuals.events.filter(e=>e.kind==='move'&&e.actor.id===actor.id).length,2);
});

checked('Two detected endpoints never authorize an enemy jump over an unrecorded middle',()=>{
  const {g,p,q,tile}=field(),path=[tile(6,9).id,tile(8,9).id],actor=addUnit(g,q.id,'scout',path[1]);
  see(p,path);
  visual(g,'move',actor,{from:path[0],path,jump:true});
  assert.equal(moveOf(projected(g,p.id),actor.id),undefined);
  assert.deepEqual(moveOf(projected(g,q.id),actor.id).path,path);
  assert.deepEqual(moveOf(projected(g,-1),actor.id).path,path);
});

checked('Restoring an unchanged save starts a fresh transient journal without replaying old routes',()=>{
  const g=createGame({players:2,size:'small',seed:'SPECTATOR-PROJECTION-RESTORE',barbarians:false});
  const actor=g.units[0],path=[actor.tile,actor.tile],before=serialize(g);
  visual(g,'move',actor,{from:path[0],path});
  const original=projected(g,-1);assert(moveOf(original,actor.id));
  assert.equal(serialize(g),before);
  const restored=restore(before),fresh=projected(restored,-1);
  assert.equal(fresh.visuals.sequence,0);assert.deepEqual(fresh.visuals.events,[]);
  assert.notEqual(fresh.visuals.epoch,original.visuals.epoch);
  assert.equal(serialize(restored),before);
});
