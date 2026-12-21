import assert from 'node:assert/strict';
import * as E from '../src/engine.mjs';
import {HARVESTS,RESOURCES} from '../src/rules.mjs';

function scenario(resource){
  const g=E.createGame({players:2,barbarians:false,size:'small',seed:'R53-LAND-15',playMode:'turns',autosaveEnabled:false});
  const p=g.players[0];p.manual=true;
  E.applyAction(g,p,{type:'found',unit:1});
  const c=g.cities[0];
  const t=g.map.tiles.find(t=>t.territoryCity===c.id&&t.cityId==null&&!g.units.some(u=>u.tile===t.id));
  Object.assign(t,{resource,terrain:RESOURCES[resource].improvement==='fishery'?'coast':'grass',feature:null,improvement:null,hill:false});
  const u=E.addUnit(g,0,'builder',t.id);
  E.refreshVisibility(g);
  return {g,p,c,t,u};
}
const bonus=Object.keys(RESOURCES).filter(k=>RESOURCES[k].category==='bonus');
assert.deepEqual(Object.keys(HARVESTS).sort(),bonus.sort());
for(const item of bonus){
  const {g,p,c,t,u}=scenario(item),spec=HARVESTS[item];
  p.techs=p.techs.filter(k=>k!==spec.tech);
  assert.equal(E.harvestOrder(g,p,u),null);
  p.techs.push(spec.tech);
  const action=E.legalActions(g,p).find(a=>a.type==='harvestResource'&&a.unit===u.id);
  assert(action,item);
  assert.equal(action.item,item);
  assert.equal(action.hint.yield,spec.yield);
  const balance=()=>({gold:p.gold,food:c.food,production:c.storedProduction})[spec.yield];
  const before=balance(),charges=u.charges;
  for(const tamper of [{amount:1},{city:-1},{tile:c.tile},{item:'horses'}]){
    assert.throws(()=>E.applyAction(g,p,{...action,...tamper}));
  }
  for(const [key,value] of Object.entries({owner:1,improvement:'mine',resource:'horses',district:{item:'campus'},territoryCity:null})){
    const saved=t[key];t[key]=value;
    assert.throws(()=>E.applyAction(g,p,action));t[key]=saved;
  }
  assert.equal(balance(),before);
  assert.equal(t.resource,item);
  assert.equal(u.charges,charges);
  E.applyAction(g,p,action);
  assert.equal(balance(),before+action.amount);
  assert.equal(u.charges,charges-1);
  assert(!t.resource);
  assert(!E.snapshot(g,0).map.tiles[t.id].resource);
  assert.throws(()=>E.applyAction(g,p,action));
  assert.equal(balance(),before+action.amount);
  console.log('PASS',item,action.amount,spec.yield);
}
{
  const {g,p,c,t,u}=scenario('stone');
  p.techs.push('masonry');
  u.charges=1;
  c.production={item:'settler',progress:0,cost:300};
  const order=E.harvestOrder(g,p,u);
  c.production.tile=t.id;
  assert.throws(()=>E.applyAction(g,p,order));
  delete c.production.tile;
  E.applyAction(g,p,order);
  assert.equal(c.production.progress,order.amount);
  assert(!g.units.includes(u));
  console.log('PASS building site, production progress and last charge');
}
