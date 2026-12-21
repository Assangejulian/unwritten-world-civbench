// Exercise the actual worker protocol, including consecutive decisions on a mutable map.
import assert from 'node:assert/strict';
import * as E from '../src/engine.mjs';
import {ObservationPool} from '../src/observation-pool.mjs';
import {indexMap,tilesInRange} from '../src/world.mjs';

const pool=new ObservationPool(2);
const world=(size,seed)=>E.createGame({players:4,size,seed,playMode:'turns',autosaveEnabled:false});
const verify=async(g,seat=0,options={})=>{
 const before=E.serialize(g),o=await pool.prepare(g,g.players[seat],options);
 assert.equal(E.serialize(g),before);
 const copy=structuredClone(g);indexMap(copy.map);
 assert.deepEqual(o,E.observation(copy,copy.players[seat],options),'worker job '+pool.stats.jobs+' must match the in-memory world');
};
try{
 const g=world('small','DECISION-0'),p=g.players[0],u=g.units.find(v=>v.owner===p.id&&v.type==='settler');
 await verify(g);
 const tile=g.map.tiles[u.tile];
 const old=tile.riverEdges.slice();
 tile.riverEdges.push(0);tile.river=true;tile.hill=!tile.hill;
 await verify(g);
 tile.riverEdges=old;
 E.applyAction(g,p,{type:'found',unit:u.id});E.refreshVisibility(g);
 await verify(g);
 const plot=tilesInRange(g.map,tile,2).find(t=>!t.district&&!t.cityId&&t.owner===0);
 plot.district={item:'campus',kind:'district',city:g.cities[0].id};
 await verify(g);
 plot.district.item='holy';await verify(g);
 delete plot.district;plot.road=true;await verify(g);
 delete plot.road;await verify(g);
 const scout=g.units.find(v=>v.owner===p.id);
 await verify(g,0,{onlyUnit:scout.id});
 console.log('PASS full and unit-only decisions, changed edges, founding, nested fields, additions and deletions');
 const next=world('small','DECISION-1');
 await verify(next,1);
 await Promise.all([verify(next,2),verify(g,1),verify(next,3),verify(g,2)]);
 const huge=world('huge','DECISION-2');
 await verify(huge);await verify(huge,2);await verify(next);
 console.log('PASS world replacement, equal dimensions, changing sizes, interleaved seats and concurrent workers',pool.stats.jobs);
}finally{pool.dispose();}
