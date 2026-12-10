import assert from 'node:assert/strict';
import * as E from '../src/engine.mjs';
import * as H from '../src/heritage.mjs';
import {FREE_CITY_OWNER} from '../src/free-city-owner.mjs';
import {ownersAtWar} from '../src/city-states.mjs';
import {projectSeat,readSection} from '../src/environment/projection.mjs';
import {neighbors} from '../src/world.mjs';
import {field} from './imperial-fixture.mjs';

function fixture({capital=false,assets=false}={}){
  const f=field(),{g,p,q,z,home,tile}=f;
  const c=capital?home:E.foundCity(g,p,E.addUnit(g,p.id,'settler',tile(11,3).id));
  const rear=capital?E.foundCity(g,p,E.addUnit(g,p.id,'settler',tile(1,12).id)):home;
  const strong=E.foundCity(g,q,E.addUnit(g,q.id,'settler',tile(capital?8:16,3).id));
  strong.population=28;c.population=3;c.loyalty=1;c.food=8;
  const ring=neighbors(g.map,g.map.tiles[c.tile]),wall=assets;
  if(wall){c.buildings.push('walls');c.walls=100;}
  if(assets){
    const site=ring[0],wonder=ring[1],fort=ring[2];
    c.buildings.push('theater','amphitheater','pyramids');c.districts.push({item:'theater',tile:site.id});
    Object.assign(site,{owner:p.id,territoryCity:c.id,district:{item:'theater',kind:'district',city:c.id}});
    Object.assign(wonder,{owner:p.id,territoryCity:c.id,district:{item:'pyramids',kind:'wonder',city:c.id}});
    g.wonders.pyramids={item:'pyramids',owner:p.id,city:c.id,tile:wonder.id,birthGranted:true};
    Object.assign(fort,{owner:p.id,territoryCity:c.id,fort:{owner:p.id,hp:95}});
    const slot=H.workSlots(g,c).find(s=>s.type==='writing');
    g.heritage.works.push({id:g.heritage.nextWork++,title:'留在城中的手稿',type:'writing',city:c.id,slot:slot.id,culture:2,tourism:2});
    g.routes.push({id:g.nextId++,owner:p.id,from:c.id,to:rear.id,remaining:10,path:[c.tile,rear.tile]});
  }
  const keep=g.cities.filter(v=>v.owner===p.id).length,guard=E.addUnit(g,p.id,'scout',c.tile);
  E.refreshVisibility(g);E.finishTurn(g,{actions:false});
  assert.equal(c.owner,FREE_CITY_OWNER);assert.ok(c.freeCity);assert.equal(c.freeCity.formerOwner,p.id);
  assert.equal(g.cities.filter(v=>v.owner===p.id).length,keep-1);assert.equal(g.players.length,3);
  assert.equal(g.map.tiles[c.tile].owner,FREE_CITY_OWNER);assert.equal(c.occupation,0);
  assert.notEqual(guard.tile,c.tile);
  assert.ok(!E.legalActions(g,p).some(a=>a.city===c.id&&['produce','cityAttack','purchase'].includes(a.type)));
  assert.equal(p.knownCities[c.id].owner,FREE_CITY_OWNER);
  return {...f,c,strong,ring,rear};
}
{
  const {g,p,q,z,c,ring,rear}=fixture({capital:true,assets:true});
  assert.equal(p.originalCapital,c.id);assert.equal(p.capital,rear.id);
  assert.equal(g.wonders.pyramids.city,c.id);assert.equal(g.wonders.pyramids.owner,FREE_CITY_OWNER);
  assert.equal(g.heritage.works[0].city,c.id);assert.equal(g.map.tiles[ring[2].id].fort.owner,FREE_CITY_OWNER);
  assert.equal(g.routes.some(r=>r.from===c.id||r.to===c.id),false);
  assert.ok(!H.heritageView(g,p).works.some(w=>w.city===c.id));
  const neutral=E.snapshot(g,-1).cities.find(v=>v.id===c.id);
  assert.equal(neutral.freeCity.treasury,16);assert.ok(neutral.yields.food>0);assert.deepEqual(neutral.options,[]);
  assert.equal(E.snapshot(g,z.id).cities.find(v=>v.id===c.id),undefined);
  const next=E.restore(E.serialize(g)),saved=next.cities.find(v=>v.id===c.id);
  assert.deepEqual(saved.freeCity,c.freeCity);assert.equal(next.heritage.works[0].city,c.id);assert.equal(next.wonders.pyramids.owner,FREE_CITY_OWNER);
  assert.equal(next.map.tiles[ring[2].id].fort.owner,FREE_CITY_OWNER);
  const tamper=JSON.parse(E.serialize(g));tamper.cities.find(v=>v.id===c.id).freeCity.formerOwner=77;
  assert.throws(()=>E.restore(JSON.stringify(tamper)),/Invalid free city/);
  const phase=c.freeCity.treasury;
  E.finishTurn(g,{actions:false});assert.equal(c.owner,FREE_CITY_OWNER);assert.ok(c.freeCity.treasury>phase);
  for(let i=0;i<8&&c.owner===FREE_CITY_OWNER;i++)E.finishTurn(g,{actions:false});
  assert.equal(c.owner,q.id);assert.equal(c.freeCity,undefined);assert.equal(c.id,p.originalCapital);
  assert.equal(g.wonders.pyramids.owner,q.id);assert.equal(g.heritage.works[0].city,c.id);assert.equal(g.map.tiles[ring[2].id].fort.owner,q.id);
  assert.equal(E.restore(E.serialize(g)).cities.find(v=>v.id===c.id).owner,q.id);
  console.log('Capital survives real loyalty collapse, independent economy, preserved wonders/works/forts, save and peaceful affiliation.');
}
{
  const {g,p,q,z,c,ring}=fixture({assets:true});assert.ok(ownersAtWar(g,q.id,FREE_CITY_OWNER));
  // Clear the evicted scout from the neutral battery's range to isolate the shot.
  g.units=g.units.filter(u=>u.owner!==p.id);
  const soldier=E.addUnit(g,q.id,'tank',ring[0].id);
  E.refreshVisibility(g);
  const state=projectSeat(g,q.id),entry=readSection(state,'cities').items.find(x=>x.id===c.id);
  assert.equal(entry.owner,FREE_CITY_OWNER);assert.ok(entry.freeCity);assert.equal(entry.freeCity.treasury,undefined);
  assert.equal(E.observation(g,q).freeCities[0].id,c.id);
  const before=soldier.hp;E.finishTurn(g,{actions:false});assert.ok(soldier.hp<before);
  c.hp=1;c.walls=0;
  assert.equal(c.owner,FREE_CITY_OWNER);
  const attack=E.legalActions(g,q).find(a=>a.type==='attack'&&a.unit===soldier.id&&a.targetCity===c.id);
  assert.ok(attack);assert.equal(attack.enemy,FREE_CITY_OWNER);E.applyAction(g,q,attack);
  assert.equal(c.owner,q.id);assert.equal(c.freeCity,undefined);
  assert.equal(c.capturePending.previousFreeOwner,p.id);
  assert.equal(E.restore(E.serialize(g)).cities.find(v=>v.id===c.id).capturePending.previousOwner,FREE_CITY_OWNER);
  const liberty=E.legalActions(g,q).find(a=>a.type==='liberateCity'&&a.city===c.id);
  assert.ok(liberty);E.applyAction(g,q,liberty);assert.equal(c.owner,p.id);assert.equal(c.freeCity,undefined);
  assert.equal(g.wonders.pyramids.owner,p.id);assert.equal(g.heritage.works[0].city,c.id);
  console.log('Scoped city observation, wall fire, real siege/capture and voluntary release of a free city pass.');
}
{
  const {g,p,q,z,c,strong}=fixture();
  const zHorizon=E.snapshot(g,z.id);assert.ok(!zHorizon.cities.some(v=>v.id===c.id));
  const ro=E.restore(E.serialize(g));
  for(let i=0;i<3;i++){E.finishTurn(g,{actions:false});E.finishTurn(ro,{actions:false});}
  assert.equal(E.serialize(ro),E.serialize(g),'neutral accounting and pressure are deterministic after restore');
  const historical=field();assert.doesNotThrow(()=>E.restore(E.serialize(historical.g)));
  // Declining neighboring pressure cannot confer a minimum-time automatic transfer.
  strong.population=1;
  assert.equal(c.owner,FREE_CITY_OWNER);
  for(let i=0;i<3;i++)E.finishTurn(g,{actions:false});
  assert.equal(c.owner,FREE_CITY_OWNER);
  console.log('Old saves, no unseen free city leakage, contested pressure and deterministic replay.');
}
