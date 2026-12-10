import assert from 'node:assert/strict';
import test from 'node:test';
import * as E from '../src/engine.mjs';
import {purchaseCost} from '../src/rules.mjs';
import {GameSimulation} from '../src/turns.mjs';
import {field} from './imperial-fixture.mjs';

const quote=(g,p,c,item,currency='gold')=>E.cityPurchases(g,p,c).find(r=>r.item===item&&r.currency===currency);
const spend=(s,g,p,row,currency)=>{assert(row?.available,JSON.stringify(row));const money=p[currency];s.command(p,row.action);assert.equal(Math.round((money-p[currency])*100)/100,row.cost);};
function setup(t,{legacy=false}={}){
  const f=field(),{g,p,home,tile}=f;
  const next=E.foundCity(g,p,E.addUnit(g,p.id,'settler',tile(12,3).id));
  home.population=next.population=4;
  p.gold=p.faith=100000;
  if(legacy)delete g.settings.purchaseTempoRules;
  E.refreshVisibility(g);
  const s=new GameSimulation(g,{execute:()=>({orders:[],memory:null})});t.after(()=>s.dispose());
  assert(s.turnBased&&s.activePlayer===p.id);
  return {...f,next,s};
}
function religionCity({g,p,tile},c,x){
  const site=tile(x,4);
  site.owner=p.id;site.territoryCity=c.id;site.district={item:'holy',city:c.id,kind:'district'};
  c.districts.push({item:'holy',tile:site.id});
  c.buildings.push('shrine','temple');
  c.religion=p.id;c.faithPressure={secular:0,[p.id]:500};
  E.refreshVisibility(g);
}

test('only subsequent same-civilization military purchases are charged; city and native quotes agree',t=>{
  const {g,p,q,home,next,other,s}=setup(t);
  s.command(p,{type:'produce',city:next.id,item:'warrior'});
  const face=purchaseCost(g,'warrior',p,home),builder=quote(g,p,home,'builder').cost,settler=quote(g,p,home,'settler').cost;
  const otherFace=quote(g,q,other,'warrior').cost;
  const monument=quote(g,p,home,'monument').cost;
  const first=quote(g,p,home,'warrior');assert.equal(first.cost,face);assert.equal(first.rushFee,undefined);
  spend(s,g,p,first,'gold');
  const city=quote(g,p,next,'warrior'),ai=E.legalActions(g,p).find(a=>a.type==='purchase'&&a.city===next.id&&a.item==='warrior');
  assert.equal(city.cost,Math.ceil(face*1.3));assert.equal(city.cost,ai.hint.goldCost);assert.equal(city.rushFee,city.cost-face);
  assert.equal(quote(g,q,other,'warrior').cost,otherFace);
  assert.equal(quote(g,p,home,'builder').cost,builder);
  assert.equal(quote(g,p,home,'settler').cost,settler);
  spend(s,g,p,quote(g,p,home,'monument'),'gold');
  assert.equal(monument,purchaseCost(g,'monument',p,home));
  assert.equal(p.purchaseTempo.military,1);
  spend(s,g,p,city,'gold');
  assert.equal(quote(g,p,home,'warrior').cost,Math.ceil(face*1.7));
});

test('unaffordable or failed deployment does not count; round resets and midround save cannot reset it',async t=>{
  const {g,p,home,next,s}=setup(t);
  spend(s,g,p,quote(g,p,home,'warrior'),'gold');
  const q=quote(g,p,next,'warrior'),funds=p.gold;
  p.gold=q.cost-1;
  assert.throws(()=>s.command(p,q.action),/金币不足/);
  assert.equal(p.purchaseTempo.military,1);assert.equal(p.gold,q.cost-1);
  p.gold=funds;
  const old=E.serialize(g),back=E.restore(old),savedCity=back.cities.find(c=>c.id===next.id);
  assert.equal(quote(back,back.players[p.id],savedCity,'warrior').cost,q.cost);
  assert.equal(back.players[p.id].purchaseTempo.military,1);
  for(const t of g.map.tiles.filter(t=>t.owner===p.id&&t.territoryCity===next.id))if(!g.units.some(u=>u.tile===t.id))E.addUnit(g,p.id,'warrior',t.id);
  assert.throws(()=>s.command(p,q.action),/没有合法部署空间/);
  assert.equal(p.purchaseTempo.military,1);assert.equal(p.gold,funds);
  const round=g.turn;
  for(const who of g.players)await s.endTurn(who.id);
  assert.equal(g.turn,round+1);
  assert.equal(quote(g,p,next,'warrior').cost,purchaseCost(g,'warrior',p,next));
});

test('first two faith recruits remain ordinary, then religion uses its own quota across unit types',t=>{
  const f=setup(t),{g,p,home,next,s}=f;p.religion='harvest';
  religionCity(f,home,3);religionCity(f,next,12);
  const relax=()=>{const raw=E.restore(E.serialize(g));delete raw.settings.purchaseTempoRules;return raw;};
  const compare=(c,item)=>{const b=relax(),d=b.cities.find(d=>d.id===c.id);return quote(b,b.players[p.id],d,item,'faith').cost;};
  const first=quote(g,p,home,'missionary','faith'),secondBase=compare(next,'apostle');
  assert.equal(first.cost,compare(home,'missionary'));spend(s,g,p,first,'faith');
  const second=quote(g,p,next,'apostle','faith');assert.equal(second.cost,secondBase);spend(s,g,p,second,'faith');
  const third=quote(g,p,home,'missionary','faith');
  assert.equal(third.cost,Math.ceil(compare(home,'missionary')*1.2));assert(third.rushFee>0);
  const ai=E.legalActions(g,p).find(a=>a.type==='recruitFaith'&&a.city===home.id&&a.item==='missionary');assert.equal(ai.hint.faithCost,third.cost);
  assert.equal(quote(g,p,home,'warrior').cost,purchaseCost(g,'warrior',p,home));assert.equal(p.purchaseTempo.military,0);
  assert.equal(quote(g,p,home,'rockband','faith').cost,compare(home,'rockband'));
  const beforeFaith=p.faith;
  p.faith=0;assert.throws(()=>s.command(p,third.action),/Faith recruitment unavailable/);
  assert.equal(p.purchaseTempo.religious,2);p.faith=beforeFaith;
  spend(s,g,p,third,'faith');assert.equal(p.purchaseTempo.religious,3);
  const after=E.restore(E.serialize(g)),row=quote(after,after.players[p.id],after.cities.find(c=>c.id===next.id),'apostle','faith');
  assert(row?.rushFee>0);
});

test('legacy saves still quote the old rule; malformed or future counters cannot enter play',t=>{
  const {g,p,home,next,s}=setup(t,{legacy:true});
  spend(s,g,p,quote(g,p,home,'warrior'),'gold');assert.equal(quote(g,p,next,'warrior').cost,purchaseCost(g,'warrior',p,next));
  assert.equal(p.purchaseTempo,undefined);
  const baseline=JSON.parse(E.serialize(g));
  assert.equal(E.restore(JSON.stringify(baseline)).settings.purchaseTempoRules,undefined);
  for(const [rules,ledger] of [[2,null],[1,{turn:g.turn+1,military:0,religious:0}],[1,{turn:g.turn,military:-1,religious:0}],[1,{turn:g.turn,military:2001,religious:0}],[1,{turn:g.turn,military:0,religious:0,other:1}],[undefined,{turn:g.turn,military:0,religious:0}]]){
    const raw=structuredClone(baseline);raw.settings.purchaseTempoRules=rules;if(ledger)raw.players[p.id].purchaseTempo=ledger;
    assert.throws(()=>E.restore(JSON.stringify(raw)),/Invalid purchase tempo (ledger|rules)/);
  }
});

test('buying in every available city cannot recreate all-at-once deployment from the same funds',t=>{
  const counts=[];
  for(const legacy of [true,false]){
    const {g,p,home,next,s}=setup(t,{legacy});
    const cash=15*purchaseCost(g,'warrior',p,home);p.gold=cash;
    // Widen the synthetic deployment space identically in both games.
    for(const x of [3,12])for(let q=x-2;q<=x+2;q++)for(let r=2;r<=4;r++){const tile=g.map.tiles[r*g.map.width+q];if(tile.cityId===null)tile.owner=p.id;}
    let bought=0;
    for(;;){const row=[home,next].map(c=>quote(g,p,c,'warrior')).find(x=>x.available);if(!row)break;spend(s,g,p,row,'gold');bought++;}
    counts.push(bought);
  }
  assert.deepEqual(counts,[15,6]);
});
