// Seeded gameplay checks. Grant prerequisites and fast-forward production, but
// use normal player orders and turn settlement, not synthetic epoch events.
import assert from 'node:assert/strict';
import {test} from 'node:test';
import * as E from '../src/engine.mjs';
import {suzerain} from '../src/city-states.mjs';
import {epochCityBonuses} from '../src/epoch.mjs';
import {civilizationEra} from '../src/rules.mjs';
import {baseItem} from '../src/unique-content.mjs';

function world(leader,seed){
 const g=E.createGame({players:2,size:'small',leaders:[leader,'sejong'],barbarians:false,seed});
 for(const p of g.players){
  p.manual=true;
  const settler=g.units.find(u=>u.type==='settler'&&u.owner===p.id);
  E.applyAction(g,p,{type:'found',unit:settler.id});
 }
 return g;
}
function build(g,item){
 const p=g.players[0],c=g.cities[0];
 const option=E.productionOptions(g,p,c,{allSites:true}).find(x=>baseItem(x.item)===item&&!x.blocked&&!x.clearResource);
 assert(option,'missing production option: '+item);
 E.applyAction(g,p,{type:'produce',city:c.id,item:option.item,...(option.tile!=null?{tile:option.tile}:{})});
 c.production.progress=c.production.cost;
 E.finishTurn(g);
 assert(c.buildings.includes(option.item),'not built: '+item);
}

test('Pericles: theater culture follows live suzerainty, ties, war and save/load',()=>{
 const g=world('pericles','S63-PERICLES'),[p,q]=g.players,c=g.cities[0];
 p.civics.push('drama');
 build(g,'theater');
 const state=g.cityStates.states[0]; // Geneva's own benefit is science, not culture.
 assert.equal(state.name,'日内瓦');
 state.met=[p.id,q.id];p.envoys=4;q.envoys=3;
 const baseCulture=epochCityBonuses(g,c).flat.culture??0;
 const send=player=>E.applyAction(g,player,{type:'sendCityEnvoy',state:state.id});
 const check=(game,n)=>{
  const bonus=epochCityBonuses(game,game.cities[0]);
  assert.equal(bonus.flat.culture??0,baseCulture+n);
  assert.equal(bonus.multipliers.culture??0,n*.05);
 };
 send(p);send(p);
 const base=E.cityYields(g,c).culture;
 E.evaluate(g,()=>{
  check(g,0);
  send(p);
  assert.equal(suzerain(g,state),p.id);
  check(g,1);
 });
 const enhanced=E.cityYields(g,c).culture;
 assert(enhanced>base);
 const loaded=E.restore(E.serialize(g));
 check(loaded,1);
 assert.equal(E.snapshot(loaded,p.id).cities[0].yields.culture,enhanced);
 send(q);send(q);send(q);
 assert.equal(suzerain(g,state),null);
 check(g,0);
 assert.equal(E.cityYields(g,c).culture,base);
 send(p);
 check(g,1);
 E.applyAction(g,p,{type:'warCityState',state:state.id});
 assert.equal(suzerain(g,state),q.id);
 check(g,0);
});

test('Peter: one era-scaled reward per eligible completion; preserve old building counter',()=>{
 let g=world('peter','EPOCH-PETER-6');
 const owner=g.players[0];
 owner.techs.push('sailing','celestial','massproduction','apprenticeship','industrial');
 g.cities[0].population=8;owner.gold=2000;
 const coast=E.legalActions(g,owner).find(a=>a.type==='buyTile'&&g.map.tiles[a.tile].terrain==='coast');
 assert(coast,'expected a coastal plot for the harbor');
 E.applyAction(g,owner,coast);
 // Start with the original building-only save shape (#0, no #1).
 for(const [item,eligible] of [['industrial',false],['workshop',true],['factory',true],['harbor',true],['lighthouse',false],['shipyard',true]]){
  const p=g.players[0],control=E.restore(E.serialize(g));
  E.finishTurn(control);
  build(g,item);
  const scale=eligible?1+civilizationEra(p)*.5:0;
  for(const [bank,amount] of [['scienceBank',20],['cultureBank',15]]){
   const delta=p[bank]-control.players[0][bank];
   assert(Math.abs(delta-amount*scale)<1e-8,item+' '+bank+': '+delta);
  }
  if(item==='factory')assert.equal(p.epochState.fired['l:peter#0'],2);
  if(item==='harbor')assert.equal(p.epochState.fired['l:peter#0'],2);
  g=E.restore(E.serialize(g));
  assert.deepEqual(g.players[0].epochState.fired,p.epochState.fired);
 }
 assert.equal(g.players[0].epochState.fired['l:peter#0'],3);
 assert.equal(g.players[0].epochState.fired['l:peter#1'],1);
});
