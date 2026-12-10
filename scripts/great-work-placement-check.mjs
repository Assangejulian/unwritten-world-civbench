import assert from 'node:assert/strict';
import test from 'node:test';
import {createHash} from 'node:crypto';
import {field} from './imperial-fixture.mjs';
import {addUnit,applyAction,cityYields,foundCity,refreshVisibility,restore,serialize,event} from '../src/engine.mjs';
import {greatWorkYields,heritagePeriod,heritageView,workSlots} from '../src/heritage.mjs';
import {transferCityTerritory} from '../src/territory.mjs';
import {updateOpinion} from '../src/opinion.mjs';
import {beginWar} from '../src/warfare.mjs';
import {neighbors} from '../src/world.mjs';

const palace=c=>`${c.id}:palace:wildcard:0`;
const exhibit=(g,c,slot,type='writing',title='A travelling book')=>{
 const work={id:g.heritage.nextWork++,title,type,creator:'test',culture:2,tourism:2,city:c.id,slot};g.heritage.works.push(work);return work;
};
const addAmphitheater=(g,c)=>{
 const center=g.map.tiles[c.tile],t=neighbors(g.map,center).find(t=>!t.district&&t.cityId===null);
 Object.assign(t,{owner:c.owner,territoryCity:c.id,district:{item:'theater',city:c.id,kind:'district'}});
 c.districts.push({item:'theater',tile:t.id});c.buildings.push('theater','amphitheater');
 return workSlots(g,c).filter(s=>s.type==='writing').map(s=>s.id);
};
function setup(){
 const f=field(),{g,q,z,other,tile}=f;g.settings.playMode='turns';
 const temp=foundCity(g,q,addUnit(g,q.id,'settler',tile(17,7).id));
 other.owner=z.id;transferCityTerritory(g,other,z.id);
 assert.equal(q.capital,temp.id);assert(workSlots(g,temp).some(s=>s.id===palace(temp)));assert.equal(temp.isCapital,false);
 return {...f,temp};
}
function capture(g,p,c){
 const q=g.players[c.owner],t=neighbors(g.map,g.map.tiles[c.tile]).find(t=>!t.district&&!g.units.some(u=>u.tile===t.id));
 beginWar(g,p,q,event);const unit=addUnit(g,p.id,'warrior',t.id);c.hp=c.walls=0;refreshVisibility(g);
 applyAction(g,p,{type:'move',unit:unit.id,tile:c.tile});assert.equal(c.owner,p.id);
 applyAction(g,p,{type:'keepCity',city:c.id});
}
function stableSave(g){
 const saved=restore(serialize(g));assert.deepEqual(saved.heritage.works,g.heritage.works);
 const s=serialize(saved),hash=v=>createHash('sha256').update(v).digest('hex');
 assert.equal(hash(serialize(restore(s))),hash(s),'canonical save is byte-stable');return saved;
}

test('conquering a temporary capital rehouses the work locally first and respects other exhibitions',()=>{
 const {g,p,home,temp}=setup(),[local1,local2]=addAmphitheater(g,temp),[remote]=addAmphitheater(g,home);
 exhibit(g,temp,local1);exhibit(g,home,palace(home),'music','Music in the palace');
 const migrates=exhibit(g,temp,palace(temp));capture(g,p,temp);
 assert.equal(migrates.city,temp.id);assert.equal(migrates.slot,local2);assert.equal(greatWorkYields(g,temp).culture,4);
 assert.equal(workSlots(g,home).find(s=>s.id===remote).active,true);stableSave(g);
});

test('when the conquered city is full, find the conqueror’s compatible unreserved slot, never the enemy’s',()=>{
 const {g,p,q,home,temp,tile}=setup();
 const [local1,local2]=addAmphitheater(g,temp),[reserved,free]=addAmphitheater(g,home);
 exhibit(g,temp,local1);exhibit(g,temp,local2);const inTransit=exhibit(g,home,palace(home));
 applyAction(g,p,{type:'moveGreatWork',work:inTransit.id,slot:reserved});
 const foreign=foundCity(g,q,addUnit(g,q.id,'settler',tile(20,10).id));addAmphitheater(g,foreign);
 const migrates=exhibit(g,temp,palace(temp));capture(g,p,temp);
 assert.equal(migrates.city,home.id);assert.equal(migrates.slot,free);assert.equal(inTransit.transfer.slot,reserved);
 assert(heritageView(g,p).works.some(w=>w.id===migrates.id));assert(!heritageView(g,q).works.some(w=>w.id===migrates.id));stableSave(g);
});

test('no slots: store the work, yield and radiate nothing, reload, then move through the real action',()=>{
 const {g,p,q,home,temp,z}=setup(),w=exhibit(g,temp,palace(temp),'music');exhibit(g,home,palace(home),'art');
 capture(g,p,temp);assert.equal(w.slot,null);assert.equal(w.city,temp.id);assert.deepEqual(greatWorkYields(g,temp),{});
 assert.equal(heritageView(g,p).works.find(v=>v.id===w.id)?.slot,null);assert(!heritageView(g,q).works.some(v=>v.id===w.id));
 const saved=stableSave(g),without=restore(serialize(saved));without.heritage.works=without.heritage.works.filter(v=>v.id!==w.id);
 updateOpinion(saved);updateOpinion(without);
 assert.deepEqual(saved.cities.find(c=>c.id===temp.id).opinion,without.cities.find(c=>c.id===temp.id).opinion);
 assert.deepEqual(cityYields(saved,saved.cities.find(c=>c.id===temp.id)),cityYields(without,without.cities.find(c=>c.id===temp.id)));
 const owner=saved.players[p.id],rival=saved.players[z.id],ownCity=saved.cities.find(c=>c.id===home.id);
 saved.heritage.works=saved.heritage.works.filter(v=>v.id===w.id); // Make a legitimate destination available in the fixture.
 assert.throws(()=>applyAction(saved,rival,{type:'moveGreatWork',work:w.id,slot:palace(saved.cities.find(c=>c.id===rival.capital))}),/槽位/);
 applyAction(saved,owner,{type:'moveGreatWork',work:w.id,slot:palace(ownCity)});stableSave(saved);
 saved.turn++;heritagePeriod(saved);
 assert.equal(saved.heritage.works[0].slot,palace(ownCity));assert.equal(greatWorkYields(saved,ownCity).culture,2);stableSave(saved);
});

test('returning to the original capital cancels the vanished destination, but lets a sound outbound shipment arrive',()=>{
 for(const outbound of [false,true]){
  const {g,q,temp,other,tile}=setup(),depot=foundCity(g,q,addUnit(g,q.id,'settler',tile(20,10).id));
  const [slot]=addAmphitheater(g,depot),origin=outbound?{city:temp,slot:palace(temp)}:{city:depot,slot},destination=outbound?slot:palace(temp);
  const w=exhibit(g,origin.city,origin.slot);applyAction(g,q,{type:'moveGreatWork',work:w.id,slot:destination});
  capture(g,q,other);assert.equal(q.capital,other.id);assert(!workSlots(g,temp).some(s=>s.id===palace(temp)));
  if(!outbound){assert.equal(w.transfer,undefined);assert.equal(w.slot,slot);}
  else {assert.equal(w.slot,null);assert.equal(w.transfer.slot,slot);stableSave(g);g.turn++;heritagePeriod(g);assert.equal(w.slot,slot);}
  assert.equal(w.city,depot.id);stableSave(g);
 }
});

test('only the exact old removed palace slot is migrated; duplicates, wrong hosts, and current corrupt saves still fail',()=>{
 const {g,p,home,temp}=setup(),[slot]=addAmphitheater(g,home),w=exhibit(g,temp,palace(temp));
 capture(g,p,temp);assert.equal(w.slot,slot);
 const stale=()=>{const raw=JSON.parse(serialize(g));raw.heritage.works[0].city=temp.id;raw.heritage.works[0].slot=palace(temp);return raw;};
 assert.throws(()=>restore(JSON.stringify(stale())),/Invalid Great Work/);
 const old=()=>{const v=stale();delete v.heritage.workSlotRules;return v;};
 const loaded=restore(JSON.stringify(old()));assert.equal(loaded.heritage.works[0].slot,slot);stableSave(loaded);
 for(const invalid of [`${temp.id}:palace:wildcard:1`,`${temp.id}:library:writing:0`,palace(home),null,undefined]){
  const raw=old();raw.heritage.works[0].slot=invalid;assert.throws(()=>restore(JSON.stringify(raw)),/Invalid Great Work/);
 }
 const duplicate=old();duplicate.heritage.works.push({...duplicate.heritage.works[0],id:duplicate.heritage.nextWork++});
 assert.throws(()=>restore(JSON.stringify(duplicate)),/Invalid Great Work/);
 const badTransfer=old();badTransfer.heritage.works[0].transfer={slot:palace(temp),city:temp.id,arrives:20};
 assert.throws(()=>restore(JSON.stringify(badTransfer)),/Invalid Great Work transfer/);
});

test('capturing either end of a Great Work shipment preserves its source exhibit and releases the reservation immediately',()=>{
 for(const outbound of [false,true]){
  const {g,p,q,temp,tile}=setup(),depot=foundCity(g,q,addUnit(g,q.id,'settler',tile(20,10).id));
  const [atTemp]=addAmphitheater(g,temp),[atDepot]=addAmphitheater(g,depot);
  const source=outbound?temp:depot,sourceSlot=outbound?atTemp:atDepot,destination=outbound?atDepot:atTemp;
  const w=exhibit(g,source,sourceSlot);applyAction(g,q,{type:'moveGreatWork',work:w.id,slot:destination});
  capture(g,p,temp);
  assert.equal(w.city,source.id);assert.equal(w.slot,sourceSlot);assert.equal(w.transfer,undefined);
  stableSave(g);
 }
});
