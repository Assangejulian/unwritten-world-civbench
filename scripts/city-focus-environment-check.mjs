import assert from 'node:assert/strict';
import {MatchRuntime} from '../src/environment/match.mjs';
import {foundCity} from '../src/engine.mjs';

const match=await MatchRuntime.create({
 profile:'interactive',seed:'FOCUS-EXTERNAL-SEATS',players:2,size:'small',barbarians:false,
 seats:[{seat:0,kind:'agent',displayName:'Agent 0'},{seat:1,kind:'agent',displayName:'Agent 1'}],
 execute:async()=>({orders:[],memory:null,ms:0}),prepareObservation:async()=>({legalActions:[]}),
});
try{
 for(const p of match.game.players)foundCity(match.game,p,match.game.units.find(u=>u.owner===p.id&&u.type==='settler'));
 const [city,foreign]=match.game.cities;
 const p=match.game.players[0];p.explored.push(foreign.tile);p.visible.push(foreign.tile);
 const token=match.connectionCard().seats.find(s=>s.seat===0).token;
 const options=await match.options(token,{city:city.id,type:'setCityWorkFocus',include_catalogue:true});
 assert.deepEqual(options.actions.map(a=>a.focus),['food','production','gold','science','culture','faith']);
 assert.deepEqual(options.catalogue.find(a=>a.type==='setCityWorkFocus').fields,['city','focus']);
 assert.equal((await match.options(token,{city:foreign.id,type:'setCityWorkFocus'})).total,0);
 const decision=await match.observe(token);
 assert.equal((await match.act(token,{observation_token:decision.observation_token,action:{type:'setCityWorkFocus',city:city.id,focus:'production'}})).status,'applied');
 const seen=await match.observe(token,{section:'cities',limit:40});
 assert.equal(seen.items.find(c=>c.id===city.id).workFocus,'production');
 const other=seen.items.find(c=>c.id===foreign.id);
 assert(other,'foreign city must be visible in the fixture');
 assert.equal(Object.hasOwn(other,'workFocus'),false);
 for(const action of [{type:'setCityWorkFocus',city:foreign.id,focus:'gold'},{type:'setCityWorkFocus',city:city.id,focus:'not-a-valid-focus'}]){
   const hash=match.gameplayHash(),visible=await match.observe(token);
   assert.equal((await match.act(token,{observation_token:visible.observation_token,action})).status,'rejected');
   assert.equal(match.gameplayHash(),hash);
 }
 console.log('PASS external city focus options, authoritative act, privacy and rejection');
}finally{match.simulation.dispose();}
