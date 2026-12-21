// Play through the new catalogue without touching a host or a saved game.
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import * as E from '../src/engine.mjs';
import * as R from '../src/rules.mjs';
import * as A from '../src/ages.mjs';
import {dedicationPainting} from '../web/ui-b/era-art.js';
import {neighbors,tilesInRange} from '../src/world.mjs';
import {CHRONICLE_DEDICATIONS as deck} from '../src/age-data.mjs';
import {replacementFor} from '../src/unique-content.mjs';
import {REWORKED_LEADERS as leaders} from '../src/leader-rework.mjs';

function field(leader){
 const g=E.createGame({seed:'Chronicle',players:2,size:'small',barbarians:false,naturalWondersEnabled:false,climateEnabled:false,leaderRulesVersion:2,leaders:[leader,'qin']});
 const [p,q]=g.players;
 for(const t of g.map.tiles)Object.assign(t,{terrain:'grass',hill:false,feature:null,river:false,resource:null,owner:null,cityId:null,district:null,improvement:null,fort:null});
 const cities=g.players.map(o=>{
   const u=g.units.find(u=>u.owner===o.id&&u.type==='settler');
   u.tile=g.map.tiles.slice(20*g.map.width+20+o.id*8).find(t=>E.canSettle(g,o,t)).id;
   return E.foundCity(g,o,u);
 });
 const c=cities[0];g.units=[];c.population=9;
 for(const t of tilesInRange(g.map,g.map.tiles[c.tile],3))if(t.owner===null){t.owner=p.id;t.territoryCity=c.id;}
 p.visible=g.map.tiles.map(t=>t.id);p.explored=[...p.visible];p.manual=true;
 return {g,p,q,c};
}
function pending(g,p,tier,era,version=3){
 const options=R.dedicationOptions(tier,era,version);
 Object.assign(p.age,{tier,bonuses:[],score:0,objectiveProgress:{points:0,seen:[]},pending:{options,tier,era,count:tier==='heroic'?3:1,deadline:g.turn+3,index:g.ages.index}});
 return options;
}
const {g,p,c}=field('sejong'),themes=new Set();
assert.equal(dedicationPainting({artFile:'paintings/ark.webp'},2),'paintings/ark.webp');
assert.equal(dedicationPainting({artFile:'../ark.webp'},2),null);
const positive=new Set(),risk=new Set();
assert.equal(Object.keys(deck).length,108);
for(let era=0;era<9;era++){
 const atlas=readFileSync(new URL(`../web/assets/ui/eras/${era}.webp`,import.meta.url));
 assert.equal(atlas.subarray(8,12).toString(),'WEBP');
 for(const tier of ['normal','dark','golden','heroic']){
  const options=pending(g,p,tier,era);
  assert.equal(new Set(options).size,4);
  const art=options.map(k=>dedicationPainting(deck[k],era));
  assert.equal(new Set(art).size,4,'four distinct illustrations');
  if(tier!=='dark')assert.deepEqual(art,R.dedicationOptions('normal',era,3).map(k=>dedicationPainting(deck[k],era)));
  for(const file of art){
   assert.match(file,/^paintings\/[a-z]+[.]webp$/);
   (tier==='dark'?risk:positive).add(file);
  }
  for(const [slot,k] of options.entries()){
   const b=deck[k];themes.add(b.name);
   assert.equal(b.slot,slot);assert.equal(b.eraMin,era);assert.equal(b.eraMax,era);
   assert(!/undefined|NaN/.test(b.description));assert(b.description&&b.summary);
   assert.equal(b.tier,tier==='heroic'?'golden':tier);
   if(tier==='dark')assert(Object.values(b.effects).some(n=>n<0),k);
  }
  const count=p.age.pending.count;
  const choices=A.autoPick(p,tier,count,g);
  assert.equal(new Set(choices).size,count);assert(choices.every(x=>options.includes(x)));
  assert.throws(()=>A.chooseAgeBonus(g,p,[]));
  if(count===3)assert.throws(()=>A.chooseAgeBonus(g,p,[options[0],options[0],options[1]]));
  A.chooseAgeBonus(g,p,choices);
  assert.deepEqual(p.ageEffects,A.computeEffects(tier,choices));
  if(tier==='normal'){
   for(const key of options){
    pending(g,p,tier,era);A.chooseAgeBonus(g,p,[key]);
    const {events,cap,milestone}=deck[key].objective,kinds=Object.keys(events);
    const hit=id=>A.ageRecord(g,p,kinds,id);
    hit('first');hit('first');
    assert.equal(p.age.objectiveProgress.points,Math.max(...Object.values(events)));
    assert.deepEqual(A.ageCityBonuses(g,p,c).flat,{});
    for(let j=0;j<9;j++)hit('next'+j);
    assert.equal(p.age.score,cap);
    assert.equal(A.ageCityBonuses(g,p,c).flat[milestone.resource],milestone.amount);
   }
  }
 }
}
assert.equal(themes.size,36);
assert.equal(positive.size,20);
assert.equal(risk.size,12);
assert.equal(new Set([...positive,...risk]).size,32);
for(const file of [...positive,...risk]){
 const bytes=readFileSync(new URL(`../web/assets/ui/eras/${file}`,import.meta.url));
 assert.equal(bytes.subarray(8,12).toString(),'WEBP',file);
}
console.log('PASS 32 unique paintings, 9 eras and 4 tiers');
for(const version of [2,3]){
 const options=pending(g,p,'heroic',5,version);
 const next=E.restore(E.serialize(g));
 assert.deepEqual(next.players[0].age.pending.options,options);
 A.chooseAgeBonus(next,next.players[0],options.slice(0,3));
 assert.deepEqual(E.restore(E.serialize(next)).players[0].age.bonuses,options.slice(0,3));
}
pending(g,p,'normal',1);p.age.pending.options[0]=R.dedicationOptions('normal',1,2)[0];
assert.throws(()=>E.restore(E.serialize(g)),/pending era pool/);
console.log('PASS 9 atlases, 36 themes, 108 variants, 36 offers, objective limits, legacy and mixed saves');

for(const [id,v] of Object.entries(R.DISTRICT_VARIANTS)){
 const {g,p,c,q}=field(v.leader),item=v.base,site=neighbors(g.map,g.map.tiles[c.tile]).find(t=>t.cityId==null);
 if(item==='harbor')site.terrain='coast';
 assert.equal(R.districtVariant(q,item),null);
 assert.equal(R.districtVariant({...p,leaderRulesVersion:1},item),null);
 assert.equal(R.productionCost(g,item,p),Math.ceil(.85*R.productionCost(g,item,q)));
 const upgrade=replacementFor(p,v.requires);
 for(const key of [item,upgrade]){
  const b=R.BUILDINGS[key];if(b.tech&&!p.techs.includes(b.tech))p.techs.push(b.tech);
  if(b.civic&&!p.civics.includes(b.civic))p.civics.push(b.civic);
  const plot=key===item?{tile:site.id}:{};
  E.refreshVisibility(g);
  if(key===item)assert(E.productionOptions(g,p,c,{allSites:true}).some(o=>o.item===item&&o.variant===id&&o.tile===site.id),id);
  E.applyAction(g,p,{type:'produce',city:c.id,item:key,...plot});
  c.production.progress=E.orderCost(g,c);E.finishTurn(g,{actions:false});
  assert(c.buildings.includes(key),key);
 }
 const projection=E.snapshot(g,p.id).map.tiles[site.id].district;
 assert.equal(projection.variant,id);assert.equal(R.districtStatus(item,c,projection).level,2);
 const before=E.cityYields(g,c)[v.yield];site.pillaged=true;
 assert(E.cityYields(g,c)[v.yield]<before,id);
 site.pillaged=false;assert.equal(E.cityYields(g,c)[v.yield],before);
 const saved=E.restore(E.serialize(g));
 assert.equal(E.snapshot(saved,p.id).map.tiles[site.id].district.variant,id);
 c.owner=q.id;site.owner=q.id;
 assert.equal(E.snapshot(g,-1).map.tiles[site.id].district.variant,undefined);
 console.log('PASS',id,'placement, completion, upgrade, pillage, repair state, restore and owner change');
}
for(const [item,levels] of Object.entries(R.DISTRICT_LEVELS)){
 for(const [i,options] of levels.entries())for(const key of options){
  assert(R.BUILDINGS[key],key);
  const status=R.districtStatus(item,{buildings:[key]});
  assert.equal(status.level,i+1,key);assert.equal(status.stage,key);
 }
}
assert.equal(R.districtStatus('theater',{buildings:['archaeological_museum']}).level,3);
assert.equal(R.districtStatus('campus',{buildings:['lab']}).level,4);
assert.equal(leaders.sejong.passive.cities.find(x=>x.when==='capital').flat.science,1);
assert.equal(leaders.pachacuti.passive.cities[0].flat.food,1);
assert.equal(leaders.augustus.passive.effects.settlerProduction,.1);
assert.equal(leaders['mansa-musa'].passive.effects.purchaseDiscount,.15);
console.log('PASS all district stages and four targeted leader adjustments');
