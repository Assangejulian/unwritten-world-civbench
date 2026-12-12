import assert from 'node:assert/strict';
import * as E from '../src/engine.mjs';
import {nameNewCity} from '../src/city-naming.mjs';
import {HISTORICAL_NATIONS} from '../src/nations.mjs';
import {civilizationTemplate} from '../src/rules.mjs';

function quickFound(g,p,tile){
  const site=tile??g.map.tiles.find(t=>E.canSettle(g,p,t)&&!g.units.some(u=>u.tile===t.id));
  assert(site,'fixture has room to expand');
  const u=E.addUnit(g,p.id,'settler',site.id);
  E.applyAction(g,p,{type:'found',unit:u.id});
  return g.cities.find(c=>c.tile===site.id&&c.owner===p.id);
}
const game=E.createGame({seed:'CIV-CITY-NAMES-01',players:2,size:'standard',leaders:['taizong','han-wudi'],playMode:'turns',barbarians:false,naturalWondersEnabled:false,climateEnabled:false});
const [tang,han]=game.players;
assert.equal(quickFound(game,tang,game.map.tiles[game.map.starts[0]]).name,'长安');
assert.equal(quickFound(game,han,game.map.tiles[game.map.starts[1]]).name,'长陵');
const history=[];
for(let i=0;i<24;i++)history.push(quickFound(game,tang).name);
assert(history.includes('洛阳')&&history.includes('安西')&&history.includes('沙州'));
assert.equal(new Set(game.cities.map(c=>c.name)).size,game.cities.length);
assert(game.cities.every(c=>!/[0-9０-９]/u.test(c.name)));
const stored=E.serialize(game),restored=E.restore(stored);
assert.deepEqual(restored.cities.map(c=>c.name),game.cities.map(c=>c.name));
const next=quickFound(game,game.players[0]).name;
assert.equal(quickFound(restored,restored.players[0]).name,next,'same world continuation yields the same name');
assert(!history.includes(next));

const legacy=JSON.parse(stored);
const older=legacy.cities.find(c=>c.name==='洛阳');
older.name='洛阳17';
delete legacy.players[0].cityNameCursor;
const old=E.restore(JSON.stringify(legacy));
assert.equal(old.cities.find(c=>c.id===older.id).name,'洛阳17','do not silently rename an existing save');
assert(!/[0-9０-９]/u.test(quickFound(old,old.players[0]).name));
console.log('PASS two civilizations sharing a capital, genuine founding past 24, old-save compatibility and deterministic continuation');

const keys=Object.keys(HISTORICAL_NATIONS),template=civilizationTemplate(0);
assert(keys.length>=24);
for(const leaderKey of [...keys,'legacy-fixture']){
  const p={id:0,leaderKey,alive:true,citySequence:0,capital:null,originalCapital:null};
  const g={players:[p],cities:[],cityStates:{states:[{name:'日内瓦'}]},rngState:17};
  const used=new Set(['日内瓦']);
  for(let i=0;i<360;i++){
    const n=nameNewCity(g,p,template);
    assert(n&&!used.has(n)&&!/[0-9０-９]/u.test(n),leaderKey+' duplicate or numbered name: '+n);
    used.add(n);p.citySequence++;p.capital=0;
    if(i%4!==0)g.cities.push({name:n}); // Even removed settlements cannot reset this leader's cursor.
  }
  assert.equal(g.rngState,17);
}
const hidden={id:0,leaderKey:'han-wudi',alive:true,citySequence:0,capital:null,originalCapital:null};
const other={id:1,leaderKey:'taizong',alive:true,citySequence:1,capital:1,originalCapital:1};
const reserve={players:[hidden,other],cities:[{name:'洛阳'}],cityStates:{states:[]}};
assert.equal(nameNewCity(reserve,other,template),'扬州');
assert.equal(nameNewCity(reserve,hidden,template),'长安');
const roster=keys.slice(0,16).map((leaderKey,id)=>({id,leaderKey,alive:true,citySequence:0,capital:null,originalCapital:null}));
const crowded={players:roster,cities:[],cityStates:{states:[{name:'日内瓦'},{name:'桑给巴尔'}]}};
for(let round=0;round<20;round++)for(const p of roster){
  const name=nameNewCity(crowded,p,civilizationTemplate(p.id));
  assert(!/[0-9０-９]/u.test(name));
  if(!round)p.capital=p.originalCapital=crowded.cities.length;
  p.citySequence++;crowded.cities.push({name});
}
assert.equal(new Set(crowded.cities.map(c=>c.name)).size,320);
console.log('PASS all palettes survive 360 foundings, and a shared 320-city world stays unique without numbered names');
