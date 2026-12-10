import assert from 'node:assert/strict';
import * as E from '../src/engine.mjs';
import {POWER_CAPACITY,usesPowerGrid} from '../src/power-grid.mjs';
import {field} from './imperial-fixture.mjs';
import {initializeClimate,climateCityEmissions} from '../src/climate.mjs';

function setup(){
  const f=field(),{g,p,tile,home}=f;
  const relay=E.foundCity(g,p,E.addUnit(g,p.id,'settler',tile(8,3).id));
  const remote=E.foundCity(g,p,E.addUnit(g,p.id,'settler',tile(13,3).id));
  const demand=['factory','lab','broadcast'];
  home.buildings.push(...demand,'windplant');relay.buildings.push(...demand);remote.buildings.push(...demand);
  g.settings.victories=['score'];g.settings.climateEnabled=true;g.settings.disasterIntensity=0;initializeClimate(g);
  return {...f,relay,remote};
}
function grid(g,...cities){return cities.map(c=>E.cityPower(g,c));}
{
  const {g,p,home,relay,remote}=setup();
  let [a,b,c]=grid(g,home,relay,remote);
  assert.equal(a.needed,6);assert.equal(a.supplied,POWER_CAPACITY.windplant);assert.equal(a.unserved,2);
  assert.equal(b.supplied,0);assert.equal(c.supplied,0);
  relay.buildings.push('coalplant');p.strategicStock={coal:2};
  [a,b,c]=grid(g,home,relay,remote);
  assert.equal(a.supplied,6);assert.equal(b.supplied,6);assert.equal(c.supplied,0);
  assert.deepEqual(a.sources.map(s=>s.plant),['windplant','coalplant']);
  assert.equal(a.supplied+b.supplied+c.supplied,12);
  assert.deepEqual(E.snapshot(g,p.id).cities.find(x=>x.id===home.id).power,a);
  assert.equal(E.snapshot(g,1).cities.find(x=>x.id===home.id)?.power,undefined);
  const saved=E.serialize(g),clone=E.restore(saved);
  assert.equal(E.serialize(E.restore(E.serialize(clone))),E.serialize(clone));
  assert.deepEqual(grid(clone,...[home,relay,remote].map(c=>clone.cities.find(x=>x.id===c.id))),[a,b,c]);
  assert.throws(()=>E.restore(saved.replace('"powerGrid":1','"powerGrid":2')),/Invalid power grid/);
  assert.equal(p.strategicStock.coal,2,'projection never spends fuel');
  const emissions=climateCityEmissions(g,relay,{fuel:'coal',units:2}).sources.coal;
  E.finishTurn(g,{actions:false});
  assert.equal(p.strategicStock.coal,0,'two resource units supplied eight routed power');
  assert.equal(E.cityPower(g,home).supplied,4);
  if(g.climate.enabled)assert.equal(g.climate.accounts[p.id].sources.coal,emissions);
  const atFour=E.cityYields(g,home),atZero=E.cityYields(g,home,{needed:6,supplied:0,powered:false});
  for(const k of ['science','production','culture'])assert(atFour[k]>atZero[k],'partial supply boosts '+k);
  console.log('PASS one finite grid, renewable priority, partial yield, private projection, exact restore and fossil charge');
}
{
  const {g,p,home,relay,remote}=setup();
  g.cities.reverse();
  const normal=grid(g,home,relay,remote);g.cities.reverse();
  assert.deepEqual(grid(g,home,relay,remote),normal);
  delete g.settings.powerGrid;
  const legacy=E.restore(E.serialize(g));
  assert.equal(usesPowerGrid(legacy),false);
  assert.equal(E.cityPower(legacy,legacy.cities.find(c=>c.id===home.id)).supplied,6);
  assert.equal(E.cityPower(legacy,legacy.cities.find(c=>c.id===relay.id)).supplied,6);
  console.log('PASS deterministic order and old-save electrical rules remain pinned');
}
