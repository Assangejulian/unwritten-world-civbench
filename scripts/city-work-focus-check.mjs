import assert from 'node:assert/strict';
import test from 'node:test';
import * as E from '../src/engine.mjs';
import {GameSimulation} from '../src/turns.mjs';
import {transferCityTerritory} from '../src/territory.mjs';
import {field} from './imperial-fixture.mjs';

export function cityFocusFixture(){
  const f=field(),{g,p,home,tile}=f;
  home.population=1;p.civics=[];p.techs=[];
  const food=tile(2,4),production=tile(3,4),gold=tile(4,4);
  for(const [t,spec] of [
    [food,{terrain:'grass',feature:'jungle',improvement:'farm',resource:'wheat'}],
    [production,{terrain:'plains',hill:true,improvement:'mine'}],
    [gold,{terrain:'plains',resource:'gold',improvement:'mine',river:true}],
  ])Object.assign(t,{owner:p.id,territoryCity:home.id,...spec});
  E.refreshVisibility(g);
  return {...f,food,production,gold};
}
const pick=(g,c)=>{const y=E.cityYields(g,c);return {worked:[...c.worked],food:y.food,production:y.production,gold:y.gold};};
const current=(g,c)=>g.cities.find(d=>d.id===c.id);

if(import.meta.main){
test('each focus works real existing plots; yields change immediately without handing out any bonus',t=>{
  const {g,p,home,food,production,gold}=cityFocusFixture();
  const s=new GameSimulation(g);t.after(()=>s.dispose());
  const action=focus=>({type:'setCityWorkFocus',city:home.id,focus});
  const base=pick(g,home);assert.deepEqual(base.worked,[food.id]);
  assert(E.legalActions(g,p).some(a=>a.type==='setCityWorkFocus'&&a.focus==='production'&&a.city===home.id));
  s.command(p,action('production'));
  const workshop=E.snapshot(g,p.id,{isolateWorld:true,manualOptionsOnly:true});
  const row=current(workshop,home);
  const build=pick(g,home);
  assert.equal(row.workFocus,'production');assert.deepEqual(row.worked,[production.id]);assert.deepEqual(build.worked,[production.id]);
  assert(build.production>base.production&&build.food<base.food);
  assert.equal(row.yields.production,build.production);
  assert.throws(()=>s.command(p,{...action('production'),focus:'constructor'}),/市民侧重无效/);
  const buildAtSave=E.restore(E.serialize(g)),after=current(buildAtSave,home);
  assert.equal(after.workFocus,'production');assert.deepEqual(pick(buildAtSave,after),build);
  s.command(p,action('gold'));
  const business=pick(g,home);assert.deepEqual(business.worked,[gold.id]);
  assert(business.gold>build.gold&&business.gold>base.gold);
  s.command(p,action('food'));assert.deepEqual(pick(g,home).worked,[food.id]);
  s.command(p,action('auto'));assert(!Object.hasOwn(home,'workFocus'));
  assert.deepEqual(pick(g,home),base);
});

test('ownership and save validation are strict; conquered cities do not inherit the former owner’s focus',t=>{
  const {g,p,q,home,other}=cityFocusFixture(),s=new GameSimulation(g);t.after(()=>s.dispose());
  const attempt={type:'setCityWorkFocus',city:other.id,focus:'production'};
  assert.throws(()=>s.command(p,attempt),/城市不属于此玩家/);
  assert.throws(()=>s.command(p,{...attempt,city:String(home.id)}),/城市不属于此玩家/);
  s.command(p,{...attempt,city:home.id});
  q.visible=[...new Set([...q.visible,home.tile])];
  assert.equal(current(E.snapshot(g,q.id,{isolateWorld:true}),home).workFocus,undefined);
  const raw=JSON.parse(E.serialize(g));current(raw,home).workFocus='forged';
  assert.throws(()=>E.restore(JSON.stringify(raw)),/Invalid city work focus/);
  home.owner=q.id;
  transferCityTerritory(g,home,q.id);
  assert.equal(home.workFocus,undefined);
  assert.equal(current(E.restore(E.serialize(g)),home).workFocus,undefined);
});

test('combined priorities survive saves, reject forged weights and leave locked jobs untouched',t=>{
  const {g,p,q,home,food,production}=cityFocusFixture();
  const sim=new GameSimulation(g);t.after(()=>sim.dispose());
  const focus=f=>sim.command(p,{type:'setCityWorkFocus',city:home.id,focus:f});
  const prefs={food:-1,production:1,science:1};
  focus(prefs);prefs.food=1;
  const chosen=pick(g,home);
  assert.deepEqual(chosen.worked,[production.id]);
  assert.deepEqual(home.workFocus,{food:-1,production:1,science:1});
  const copy=E.restore(E.serialize(g)),city=current(copy,home);
  assert.deepEqual(city.workFocus,home.workFocus);
  assert.deepEqual(pick(copy,city),chosen);
  q.visible.push(home.tile);q.explored.push(home.tile);
  assert.equal(current(E.snapshot(g,q.id,{isolateWorld:true}),home).workFocus,undefined);
  for(const invalid of [null,[],{},['science'],{science:3},{science:0},{fake:1},{constructor:1},{gold:'1'},{faith:true}]){
    assert.throws(()=>focus(invalid));
    const raw=JSON.parse(E.serialize(g));current(raw,home).workFocus=invalid;
    assert.throws(()=>E.restore(JSON.stringify(raw)),/Invalid city work focus/);
  }
  sim.command(p,{type:'setCityWorkTile',mode:'lock',city:home.id,tile:food.id});
  assert.deepEqual(pick(g,home).worked,[food.id]);
  focus({faith:1});assert.equal(home.workFocus,'faith');
  focus('auto');assert.equal(home.workFocus,undefined);
  assert.deepEqual(pick(g,home).worked,[food.id]);
});

test('automatic remains the old ranking; manual specialists remain assigned at every focus',t=>{
  const {g,p,home,tile}=cityFocusFixture(),s=new GameSimulation(g);t.after(()=>s.dispose());
  delete g.settings.purchaseTempoRules;
  const saved=E.restore(E.serialize(g)),c=current(saved,home);
  assert.equal(c.workFocus,undefined);assert.deepEqual(pick(saved,c),pick(g,home));
  const holy=tile(3,5);holy.owner=p.id;holy.territoryCity=home.id;holy.district={item:'holy',city:home.id,kind:'district'};
  home.districts=[{item:'holy',tile:holy.id}];home.buildings.push('shrine');
  s.command(p,{type:'setSpecialists',city:home.id,mode:'manual',assignments:{holy:1}});
  for(const focus of ['food','production','gold','science','culture','faith',{production:1,faith:-1},'auto']){
    s.command(p,{type:'setCityWorkFocus',city:home.id,focus});
    assert.deepEqual(pick(g,home).worked,[]);
    assert.equal(home.specialistsAssigned.holy,1);
  }
});
}
