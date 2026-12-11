// Order continuation is opt-in and obeys the ordinary city's economic settlement.
import assert from 'node:assert/strict';
import {test} from 'node:test';
import * as E from '../src/engine.mjs';
import {MatchRuntime} from '../src/environment/match.mjs';
import {actionSpec} from '../src/environment/catalog.mjs';
import {transferCityTerritory} from '../src/territory.mjs';
import {field} from './imperial-fixture.mjs';

const fixture=()=>{const f=field();f.home.buildings.push('campus','theater','holy');return f;};
const produce=(f,item,action={})=>E.applyAction(f.g,f.p,{type:'produce',city:f.home.id,item,...action});
const finish=f=>{f.home.production.progress=f.home.production.cost+5;E.finishTurn(f.g);};
const linked=f=>Object.assign(f,{home:f.g.cities.find(c=>c.id===f.home.id),p:f.g.players[f.p.id]});
const roundTrip=f=>linked({...f,g:E.restore(E.serialize(f.g))});
const completed=f=>f.g.events.filter(e=>e.text===f.home.name+' 完成 科研资助。').length;

test('three ongoing projects opt in; the old one-off operation is unchanged',()=>{
 for(const [item,bank] of [['research','scienceBank'],['festival','cultureBank'],['prayer','faith']]){
  const a=fixture(),b=fixture();produce(a,item,{repeat:true});produce(b,item);
  finish(a);finish(b);
  assert.equal(a.home.production.item,item);assert.equal(a.home.production.repeat,true);
  assert.equal(b.home.production,null);assert.equal(a.home.production.progress,b.home.storedProduction);
  assert.equal(a.p[bank],b.p[bank]);
 }
 assert(actionSpec('produce').fields.includes('repeat'));assert(!actionSpec('purchase').fields.includes('repeat'));
});

test('a readback preserves one authoritative repeat, not duplicate awards in one tick',()=>{
 let f=fixture();produce(f,'research',{repeat:true});f.home.production.progress=12;
 f=roundTrip(f);assert.equal(f.home.production.progress,12);assert.equal(f.home.production.repeat,true);
 assert.equal(E.snapshot(f.g,f.p.id).cities.find(c=>c.id===f.home.id).production.repeat,true);
 f.home.production.progress=f.home.production.cost*3;E.finishTurn(f.g);
 assert.equal(completed(f),1);assert(f.home.production.progress>=f.home.production.cost);
 E.finishTurn(f.g);assert.equal(completed(f),2);assert.equal(f.home.production.repeat,true);
});

test('turning repeat off preserves current progress; replacing never restores it from the shelf',()=>{
 const f=fixture();produce(f,'research');f.home.production.progress=10;
 produce(f,'research',{repeat:true});assert.equal(f.home.production.progress,10);
 produce(f,'research',{repeat:false});assert.equal(f.home.production.progress,10);
 finish(f);assert.equal(f.home.production,null);assert.equal(completed(f),1);
 produce(f,'research',{repeat:true});finish(f);
 produce(f,'scout');assert.throws(()=>produce(f,'research',{repeat:false}),/不再是当前生产/);
 assert.equal(f.home.production.item,'scout');
 produce(f,'research');assert.equal(f.home.production.repeat,undefined);
});

test('normal queue wins; losing a prerequisite stops repeat without granting the project reward',()=>{
 const f=fixture();produce(f,'research',{repeat:true});produce(f,'scout',{queue:true});
 finish(f);assert.equal(f.home.production.item,'scout');assert.equal(f.home.production.repeat,undefined);
 const g=fixture();produce(g,'research',{repeat:true});g.home.production.progress=14;
 g.home.buildings=g.home.buildings.filter(k=>k!=='campus');E.finishTurn(g.g);
 assert.equal(g.home.production,null);assert(g.home.storedProduction>=14);
 assert.equal(completed(g),0);
});

test('non-projects, finite projects, duplicate queue semantics, invalid flags and capture are safe',()=>{
 const f=fixture();
 for(const [item,action] of [['scout',{repeat:true}],['satellite',{repeat:true}],['atomicbomb',{repeat:true}],['research',{repeat:true,queue:true}],['research',{repeat:'yes'}]]){
  const before=E.serialize(f.g);assert.throws(()=>produce(f,item,action),/不支持重复/);
  assert.equal(E.serialize(f.g),before);
 }
 produce(f,'scout');
 f.home.production.repeat=true;assert.throws(()=>E.restore(E.serialize(f.g)),/Invalid repeating project/);
 delete f.home.production.repeat;assert.doesNotThrow(()=>roundTrip(f));
 produce(f,'research',{repeat:true});assert.throws(()=>E.applyAction(f.g,f.q,{type:'produce',city:f.home.id,item:'research',repeat:false}));
 transferCityTerritory(f.g,f.home,f.q.id);assert.equal(f.home.production,null);
});

test('MCP seats can opt in using the authorized player action, without disclosing rival work',async()=>{
 const match=await MatchRuntime.create({
  profile:'interactive',seed:'REPEATING-EXTERNAL-SEATMATES',players:2,size:'small',barbarians:false,
  seats:[{seat:0,kind:'agent',displayName:'Agent 0'},{seat:1,kind:'agent',displayName:'Agent 1'}],
  execute:async()=>({orders:[],memory:null,ms:0}),prepareObservation:async()=>({legalActions:[]}),
 });
 try{
  for(const p of match.game.players)E.foundCity(match.game,p,match.game.units.find(u=>u.owner===p.id&&u.type==='settler'));
  const [city,rival]=match.game.cities,player=match.game.players[0],token=match.connectionCard().seats.find(s=>s.seat===0).token;
  city.buildings.push('campus');rival.production={item:'research',tile:null,cost:45,progress:0,repeat:true};
  E.refreshVisibility(match.game);player.explored.push(rival.tile);player.visible.push(rival.tile);
  const act=async repeat=>{
   // Buildable/yield caches warm lazily after arranging the fixture directly.
   await match.observe(token);
   return match.act(token,{observation_token:(await match.observe(token)).observation_token,action:{type:'produce',city:city.id,item:'research',repeat}});
  };
  assert.equal((await act(true)).status,'applied');
  const seen=(await match.observe(token,{section:'cities',limit:40})).items;
  assert.equal(seen.find(c=>c.id===city.id).production.repeat,true);
  assert.equal(seen.find(c=>c.id===rival.id).production,null);
  assert.equal((await act(false)).status,'applied');assert.equal(city.production.repeat,undefined);
 }finally{match.simulation.dispose();}
});
