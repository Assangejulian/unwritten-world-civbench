import assert from 'node:assert/strict';
import * as E from '../src/engine.mjs';
import {initializeClimate,startDisaster,settleClimate} from '../src/climate.mjs';
import {cleanActions,projectSeat,readSection} from '../src/environment/projection.mjs';
import {actionSpec} from '../src/environment/catalog.mjs';
import {field} from './imperial-fixture.mjs';

function fixture(two=false){
 const f=field(),{g,p,q,z,home}=f,t=g.map.tiles[home.tile];
 p.met=[q.id,...(two?[z.id]:[])];q.met=[p.id];z.met=two?[p.id]:[];
 g.settings.climateEnabled=true;g.settings.disasterIntensity=0;g.settings.victories=['score'];
 t.river=true;t.hill=false;home.population=5;delete g.climate;initializeClimate(g);
 q.gold=z.gold=1000;
 return f;
}
function make(f,severity=2){
 const {g,home}=f,before=home.hp;
 const d=startDisaster(g,'flood',home.tile,{severity});assert(d);
 g.turn++;settleClimate(g,{event:E.event});
 assert(home.hp<before);
 return g.climate.relief?.entries[0];
}
function after(g,turn){
 while(g.turn<turn){g.turn++;settleClimate(g,{event:E.event});}
}

{
 const f=fixture(),{g,p,q,z,home}=f,e=make(f);
 assert(e);assert.equal(e.victim,p.id);assert.deepEqual(e.invited,[q.id]);
 const visible=E.snapshot(g,q.id).climate.relief[0];assert(!('source' in visible));assert(!('tile' in visible));assert(!('invited' in visible));
 assert.equal(E.snapshot(g,z.id).climate.relief.length,0);
 assert(!E.snapshot(g,z.id).events.some(event=>event.type==='disasterRelief'));
 assert.equal(readSection(projectSeat(g,q.id),'climate').value.relief[0].id,e.id);
 assert.equal(actionSpec('joinDisasterRelief').group,'climate');
 assert.deepEqual(cleanActions(g,q).filter(a=>a.type==='joinDisasterRelief').map(a=>a.choice),['join','decline']);
 assert.throws(()=>E.applyAction(g,z,{type:'joinDisasterRelief',relief:e.id,choice:'join'}));
 assert.throws(()=>E.applyAction(g,p,{type:'joinDisasterRelief',relief:e.id,choice:'join'}));
 assert.throws(()=>E.applyAction(g,q,{type:'donateDisasterRelief',relief:e.id,amount:100}));
 E.applyAction(g,q,{type:'joinDisasterRelief',relief:e.id,choice:'join'});
 const money=[p.gold,q.gold];
 assert.throws(()=>E.applyAction(g,q,{type:'donateDisasterRelief',relief:e.id,amount:'100'}));
 E.applyAction(g,q,{type:'donateDisasterRelief',relief:e.id,amount:100});
 assert.deepEqual([p.gold,q.gold],[money[0]+100,money[1]-100]);assert.equal(e.total,100);
 assert.throws(()=>E.applyAction(g,q,{type:'donateDisasterRelief',relief:e.id,amount:25}));assert.equal(e.total,100);
 assert.equal(E.observation(g,q).legalActions.filter(a=>a.type==='donateDisasterRelief').length,0);
 after(g,g.turn+1);assert.equal(g.climate.relief.entries.length,1,'continuing flood must not duplicate invitations');
 const saved=E.serialize(g);let restored=E.restore(saved);
 assert.deepEqual(restored.climate.relief,g.climate.relief);
 const election=restored.climate.relief.entries[0];
 after(restored,e.ends);
 assert.equal(election.result.status,'funded');assert.deepEqual(election.result.award,[{player:q.id,favor:30}]);
 assert.equal(restored.players[q.id].diplomaticFavor,30);
 after(restored,e.ends+1);assert.equal(restored.players[q.id].diplomaticFavor,30);
 assert.deepEqual(E.restore(E.serialize(restored)).climate.relief,restored.climate.relief);
 const malformed=JSON.parse(saved);malformed.climate.relief.entries[0].total=5;assert.throws(()=>E.restore(JSON.stringify(malformed)),/relief/);
 const unpaid=JSON.parse(saved);unpaid.climate.relief.entries[0].choices[q.id]='decline';assert.throws(()=>E.restore(JSON.stringify(unpaid)),/relief/);
 console.log('PASS actual flood activation, private invitations/events, catalog and climate projection, save, atomic donation, one-time scoring');
}
{
 const f=fixture(true),{g,p,q,z}=f,e=make(f),join=x=>E.applyAction(g,x,{type:'joinDisasterRelief',relief:e.id,choice:'join'}),donate=(x,amount)=>E.applyAction(g,x,{type:'donateDisasterRelief',relief:e.id,amount});
 join(q);join(z);donate(q,50);after(g,g.turn+1);donate(z,50);
 assert.equal(E.snapshot(g,q.id).climate.relief[0].rank,1);assert.equal(E.snapshot(g,q.id).climate.relief[0].ranks,undefined);
 after(g,e.ends);assert.deepEqual(e.result.award,[{player:q.id,favor:30},{player:z.id,favor:15}]);
 assert.deepEqual(E.snapshot(g,q.id).climate.relief[0].result.award,[{player:q.id,favor:30}],'unknown donors never surface by name or id');
 assert.equal(E.snapshot(g,p.id).climate.relief[0].ranks.length,2);
 console.log('PASS funded ranking and deterministic ties with post-settlement identity masking');
}
{
 const weak=fixture();assert.equal(make(weak,1),undefined,'minor disaster is not a competition');
 const f=fixture(),{g,q,p}=f,e=make(f,3);
 q.manual=false;
 const a=E.observation(g,q).legalActions.find(a=>a.type==='joinDisasterRelief');assert(a);E.applyAction(g,q,{type:a.type,relief:a.relief,choice:a.choice});
 assert(E.observation(g,q).legalActions.some(a=>a.type==='donateDisasterRelief'&&a.hint.goldCost===a.amount));
 E.applyAction(g,q,{type:'donateDisasterRelief',relief:e.id,amount:25});
 after(g,e.ends);
 assert.equal(e.result.status,'shortfall');assert.deepEqual(e.result.award,[]);assert.equal(q.diplomaticFavor,0);
 const legacy=fixture();assert(!E.restore(E.serialize(legacy.g)).climate.relief);
 console.log('PASS minor-event suppression, treasury-aware native candidates, shortfall, and legacy roundtrip');
}

{
 const {MatchRuntime}=await import('../src/environment/match.mjs');
 const {listen}=await import('../src/environment/http.mjs');
 const runtime=await MatchRuntime.create({profile:'benchmark',players:3,size:'small',seed:'RELIEF-HTTP',barbarians:false,climateEnabled:true,disasterIntensity:0,seats:[0,1,2].map(seat=>({seat,kind:'agent',displayName:'Relief '+seat})),execute:async()=>({orders:[]})});
 const g=runtime.game,[donor,victim,unknown]=g.players;
 const city=E.foundCity(g,victim,g.units.find(u=>u.owner===victim.id&&u.type==='settler')),center=g.map.tiles[city.tile];
 center.river=true;center.hill=false;delete g.climate;initializeClimate(g);
 donor.gold=500;donor.met=[victim.id];victim.met=[donor.id];unknown.met=[];
 const hazard=startDisaster(g,'flood',center.id,{severity:2});assert(hazard);g.climate.lastTurn=0;
 settleClimate(g,{event:E.event});const entry=g.climate.relief.entries[0];assert(entry);
 const connection=runtime.connectionCard(),host=await listen(runtime,{port:0});
 try{
  async function request(seat,route,body){
   const token=connection.seats.find(t=>t.seat===seat).token;
   const res=await fetch(host.url+'/v1/'+route,{method:'POST',headers:{Authorization:'Bearer '+token,'Content-Type':'application/json'},body:JSON.stringify(body)});
   assert.equal(res.status,200);
   return res.json();
  }
  const observe=seat=>request(seat,'observe',{section:'climate'});
  const a=await observe(0);
  assert.equal(a.value.relief[0].id,entry.id);
  assert.deepEqual((await observe(2)).value.relief,[]);
  const chosen=await request(0,'act',{observation_token:a.observation_token,request_id:'join-r1',action:{type:'joinDisasterRelief',relief:entry.id,choice:'join'}});
  assert.equal(chosen.status,'applied');
  const b=await observe(0);
  const command={observation_token:b.observation_token,request_id:'donate-r1',action:{type:'donateDisasterRelief',relief:entry.id,amount:100}};
  const paid=await request(0,'act',command);assert.equal(paid.status,'applied');
  assert.deepEqual(await request(0,'act',command),paid,'duplicate transport attempt reads original receipt');
  assert.equal(donor.gold,400);assert.equal(entry.total,100);
  const c=await observe(0);
  const duplicate=await request(0,'act',{observation_token:c.observation_token,request_id:'different-r1',action:command.action});assert.equal(duplicate.status,'rejected');
  assert.equal(donor.gold,400);
  console.log('PASS authenticated local HTTP/MCP match observe and act, transport replay and engine-level duplicate denial');
 }finally{await new Promise(resolve=>host.server.close(resolve));runtime.simulation.dispose();}
}
