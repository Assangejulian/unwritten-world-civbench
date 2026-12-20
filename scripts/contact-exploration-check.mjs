import assert from 'node:assert/strict';
import * as E from '../src/engine.mjs';
import {executeDriver} from '../src/drivers.mjs';
import {oceanTech,TECHS,researchPath} from '../src/rules.mjs';
import {contactExploration} from '../src/contact-exploration.mjs';
import {initializeClimate} from '../src/climate.mjs';

// A surveyed channel with distant unexplored coastline. Only the scout acts.
const g=E.createGame({seed:'SURVEY-CHANNEL',players:2,size:'small',playMode:'turns',nativeTurns:true,barbarians:false,naturalWondersEnabled:false,climateEnabled:false});
const [p,other]=g.players;
const row=15,base=g.map.width*row+14;
g.units=[];g.cityStates={version:1,states:[],seeded:true};
for(const t of g.map.tiles){
  const x=t.col-14;
  const terrain=Math.abs(t.row-row)>1||x<0||x>21?'mountain':x===0||x>=16?'grass':x===1||x===15?'coast':'ocean';
  Object.assign(t,{terrain,hill:false,feature:null,resource:null,river:false,riverEdges:[],cityId:null,owner:null,district:null,improvement:null,camp:false,ruin:false});
  delete t.cityState;delete t.cityStateTerritory;
}
delete g.climate;initializeClimate(g);
for(const who of g.players){
  who.met=[];who.knownTiles={};who.knownCities={};who.visible=[];who.explored=[];
  E.foundCity(g,who,E.addUnit(g,who.id,'settler',base+who.id*18));
}
const scout=E.addUnit(g,p.id,'scout',base);
E.refreshVisibility(g);
for(const t of g.map.tiles)if(t.col<=24&&!p.knownTiles[t.id]){
  p.knownTiles[t.id]={...t};p.explored.push(t.id);
}
assert.deepEqual(p.met,[]);
const sea=oceanTech(g);
p.techs=researchPath(TECHS,[],sea).filter(k=>k!==sea);
const progress=obs=>obs.legalActions.filter(a=>a.unit===scout.id&&a.type==='move'&&a.hint.surveyProgress>0);
const before=E.observation(g,p);
assert.equal(progress(before).length,0,'cannot reach the surveyed ocean frontier yet');
assert(!before.legalActions.some(a=>a.hint?.surveyVoyage));
p.techs.push(sea);
const obs=E.observation(g,p);
const options=progress(obs);
assert(options.length>0&&options.some(a=>!a.hint.exploration),'must make progress across already mapped water');
assert(obs.legalActions.some(a=>a.hint?.surveyVoyage),'a port with a reachable coast can fund an exploration ship');

// The same route remains useful after meeting a neighbour if another player is
// still unknown. Reuse legal moves from the channel, with a water-rich chart.
{
  const world=structuredClone(g),seat=world.players[0];
  world.players.push({...world.players[1],id:2});
  seat.met=[1];
  for(const t of Object.values(seat.knownTiles))if(t.col<13)t.terrain='coast';
  const probe=(overrides={},partial=false)=>{
    const input=structuredClone(obs);
    for(const a of input.legalActions){
      if(!a.hint)continue;
      delete a.hint.surveyVoyage;delete a.hint.surveyProgress;
      if(a.type==='move'&&a.unit===scout.id)Object.assign(a.hint,overrides);
    }
    if(partial)input.legalActions.push({type:'research',item:sea,hint:{strategicValue:0}});
    contactExploration(world,seat,input);
    return input;
  };
  assert(probe().legalActions.some(a=>a.hint?.surveyVoyage));
  assert(progress(probe({siegeDistance:20})).length>0);
  for(const condition of [{siegeDistance:5},{defenseDuty:true},{fleetActive:true},{siegeDistance:20,localCombat:true}]){
    assert.equal(progress(probe(condition)).length,0);
  }
  seat.aiState={ops:[{members:[scout.id]}]};
  assert.equal(progress(probe()).length,0);
  seat.aiState.ops=[];
  seat.techs=seat.techs.filter(k=>k!==sea);
  assert(probe({},true).legalActions.at(-1).hint.strategicValue>0);
  seat.met.push(2);
  assert.equal(probe({},true).legalActions.at(-1).hint.strategicValue,0);
  console.log('PASS maritime contact continues beyond the first neighbour and respects military assignments');
}
const unknown=g.map.tiles[base+13];
assert(!p.knownTiles[unknown.id]);unknown.terrain='mountain';
assert.deepEqual(progress(E.observation(g,p)),options,'hidden terrain must not influence routing');
unknown.terrain='ocean';
p.manual=true;
assert.equal(progress(E.observation(g,p)).length,0);
p.manual=false;
let moves=0;
for(let step=0;step<16&&!p.met.length;step++){
  const current=E.observation(g,p),response=await executeDriver(p,current);
  const move=response.orders.find(a=>a.type==='move'&&a.unit===scout.id);
  assert(move&&p.visible.includes(move.tile),'driver must use a visible legal move');
  p.memory=response.memory;
  E.applyAction(g,p,move);
  moves++;E.finishTurn(g);
}
assert.deepEqual(p.met,[other.id]);
assert.deepEqual(other.met,[p.id]);
assert(!E.observation(g,p).legalActions.some(a=>a.hint?.surveyProgress!==undefined||a.hint?.surveyVoyage),'stop once everyone is met');
console.log('First contact via surveyed ocean route:',moves,'native moves');
