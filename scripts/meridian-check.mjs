import assert from 'node:assert/strict';
import * as E from '../src/engine.mjs';
import {surveyGeography} from '../src/intelligence.mjs';
import {dist, nuclearRange, nuclearFootprint, TECHS} from '../src/rules.mjs';
import {publicPreview} from '../src/environment/projection.mjs';
import {field} from './imperial-fixture.mjs';

const world=()=>E.createGame({players:2,size:'small',gameSpeed:'standard',seed:'MERIDIAN',barbarians:false,climateEnabled:false});
const surveys=p=>Object.values(p.knownTiles).filter(t=>t.surveyed);
{
  const g=world(),p=g.players[0],start=p.explored.length;
  const initial=p.visible.slice();
  for(let turn=2;turn<=9;turn++){
    E.finishTurn(g,{actions:turn%2===0});
    assert.equal(surveys(p).length,Math.floor((turn-1)/4)*2);
    assert.deepEqual(p.visible,initial);
  }
  assert.equal(p.explored.length,start+4);
  assert.equal(surveyGeography(g,p),0);
  const copy=E.restore(E.serialize(g));
  assert.deepEqual(surveys(copy.players[0]),surveys(p));
  for(const game of [g,copy]){
    const player=game.players[0],origin=game.map.tiles[game.units.find(u=>u.owner===0&&u.type==='settler').tile];
    for(let n=1;n<90;n++){game.turn+=4;surveyGeography(game,player);}
    assert(surveys(player).every(t=>dist(origin,t,game.map)<=5));
    assert(surveys(player).length>4);
  }
  assert.deepEqual(g.players[0].explored,copy.players[0].explored);
  console.log('PASS bounded survey, time cadence, no sight change, save determinism',surveys(p).length);
}
{
  const g=world(),[p,q]=g.players;
  const enemy=g.units.find(u=>u.owner===q.id&&u.type==='settler');
  E.applyAction(g,q,{type:'found',unit:enemy.id});
  const c=g.cities.find(city=>city.owner===q.id);
  E.refreshVisibility(g);
  const tile=g.map.tiles[c.tile],seen=p.visible.slice(),met=p.met.slice(),wonders=p.naturalDiscoveries?.slice();
  assert(!seen.includes(tile.id));
  p.techs.push('satellites');E.refreshVisibility(g);
  assert(!p.explored.includes(tile.id));
  p.spaceStage=1;p.spaceLaunchDone=true;E.refreshVisibility(g);
  assert.equal(p.explored.length,g.map.tiles.length);
  const grove=surveys(p).find(t=>t.feature==='forest');
  assert(grove);
  g.map.tiles[grove.id].feature=null;E.refreshVisibility(g);
  assert.equal(p.knownTiles[grove.id].feature,'forest','survey cannot report later clearing');
  assert.deepEqual(p.visible,seen);assert.deepEqual(p.met,met);assert.deepEqual(p.naturalDiscoveries,wonders);
  const snapshot=E.snapshot(g,p.id),obs=E.observation(g,p);
  assert(!snapshot.cities.some(other=>other.id===c.id));
  assert(!snapshot.units.some(unit=>unit.owner===q.id));
  for(const memory of [snapshot.map.tiles[c.tile],obs.tiles.find(t=>t.id===c.tile)]){
    assert(memory.surveyed&&!memory.visible);
    assert.equal(memory.terrain,tile.terrain);
    for(const key of ['resource','owner','cityId','district','fort','road','improvement','camp','village','naturalWonder','archaeology','weather'])assert(!memory[key]&&memory[key]!==0,key);
  }
  const old=p.knownTiles[c.tile].hill;
  tile.hill=!old;E.refreshVisibility(g);assert.equal(p.knownTiles[c.tile].hill,old);
  const scout=E.addUnit(g,p.id,'scout',tile.id);E.refreshVisibility(g);
  assert(!p.knownTiles[c.tile].surveyed);assert.equal(p.knownTiles[c.tile].cityId,c.id);
  g.units=g.units.filter(u=>u!==scout);E.refreshVisibility(g);
  assert(!p.visible.includes(tile.id));assert.equal(p.knownTiles[tile.id].owner,q.id);
  console.log('PASS satellite geography only, no hidden settlements, armies, contact or discovery awards');
}
{
  const {g,p,home,tile}=field();
  const t=tile(4,3);
  p.techs=Object.keys(TECHS);p.spaceStage=0;
  Object.assign(t,{owner:p.id,territoryCity:home.id,district:{kind:'district',item:'spaceport',city:home.id}});
  home.buildings.push('spaceport');home.districts.push({item:'spaceport',tile:t.id});
  E.refreshVisibility(g);
  E.applyAction(g,p,{type:'produce',city:home.id,item:'satellite'});
  home.production.progress=E.orderCost(g,home);
  E.finishTurn(g);
  assert.equal(p.spaceStage,1);assert.equal(p.explored.length,g.map.tiles.length);
  assert(p.visible.length<g.map.tiles.length);
  console.log('PASS completed satellite project charts the world immediately');
}
{
  const {g,tile}=field();
  g.map.wrapX=true;
  assert.equal(dist(tile(0,10),tile(31,10),g.map),1);
  for(const [item,size,core] of [['atomicbomb',19,7],['hydrogenbomb',37,19]]){
    const outer=nuclearFootprint(g,tile(0,10).id,item);
    const inner=nuclearFootprint(g,tile(0,10).id,item,true);
    assert.equal(outer.length,size);assert.equal(inner.length,core);
    for(const row of [0,9,10,g.map.height-1])for(const col of [0,11,g.map.width-1])for(const innerRing of [false,true]){
      const origin=tile(col,row),radius=(item==='atomicbomb'?2:3)-Number(innerRing);
      const expected=g.map.tiles.filter(t=>dist(origin,t,g.map)<=radius).map(t=>t.id);
      assert.deepEqual(nuclearFootprint(g,origin.id,item,innerRing).sort((a,b)=>a-b),expected);
    }
    assert(inner.every(id=>outer.includes(id)));assert(inner.includes(tile(31,10).id));
  }
  assert.deepEqual(publicPreview({neutral:true,footprint:[0,1],enemyCityValue:100}),{neutral:true,footprint:[0,1]});
  assert.deepEqual(['bomber','stealthbomber','battleship','missilecruiser','nuclearsubmarine','missilesilo'].map(nuclearRange),[8,16,0,0,24,24]);
  console.log('PASS shared reach, wrapped core and preview privacy');
}
