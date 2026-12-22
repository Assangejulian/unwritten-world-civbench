import assert from 'node:assert/strict';
import * as E from '../src/engine.mjs';
import {CITY_STATE_TYPES} from '../src/rules.mjs';
import {SUZERAIN_BONUSES,cityStateOwner,initializeCityStates,cityStateBonuses,cityStatesView,cityStateActions,levyCost,suzerain,suzerainTier,suzerainUniqueBonus} from '../src/city-states.mjs';
import {diplomaticFavorIncome} from '../src/congress.mjs';
import {field} from './imperial-fixture.mjs';
import {beginWar} from '../src/warfare.mjs';

function setup(name='日内瓦'){
 const f=field(),{g,p,q,tile}=f;
 const s={id:1,tile:tile(11,3).id,name,type:SUZERAIN_BONUSES[name].type,met:[p.id,q.id],envoys:{},capturedBy:null,wars:[],hp:200,levyUntil:0};
 g.map.tiles[s.tile].cityState=s.id;
 g.cityStates.states.push(s);
 initializeCityStates(g);
 const assign=n=>{s.envoys[p.id]=n;};
 const issue=kind=>{s.quests[p.id]={kind,issuedTurn:g.turn,expiresTurn:g.turn+14,status:'active'};};
 return {...f,s,assign,issue};
}
function district(f,item,x,y){
 const {g,p,home,tile}=f,t=tile(x,y);
 t.owner=p.id;t.territoryCity=home.id;t.district={item,kind:'district',city:home.id};
 home.districts.push({item,tile:t.id});home.buildings.push(item);
 return g.map.tiles[t.id];
}
assert.equal(Object.keys(SUZERAIN_BONUSES).length,30);
for(const type of Object.keys(CITY_STATE_TYPES))assert.equal(Object.values(SUZERAIN_BONUSES).filter(a=>a.type===type).length,5);
for(const [size,count] of Object.entries({small:6,standard:9,large:12,huge:15,massive:18})){
 const options={size,players:2,seed:'CHARTER-'+size,autosaveEnabled:false};
 const g=E.createGame(options),states=g.cityStates.states;
 assert.equal(states.length,count);
 assert.equal(new Set(states.map(s=>s.name)).size,count);
 const types={};
 for(const s of states){
   assert.equal(SUZERAIN_BONUSES[s.name].type,s.type);
   types[s.type]=(types[s.type]||0)+1;
 }
 assert.equal(Object.keys(types).length,6);
 const counts=Object.values(types);
 assert(Math.max(...counts)-Math.min(...counts)<=1);
 const names=game=>game.cityStates.states.map(s=>[s.name,s.type,s.tile]);
 assert.deepEqual(names(E.restore(E.serialize(g))),names(g));
 if(size==='small')assert.deepEqual(names(E.createGame(options)),names(g));
}
console.log('PASS 30 permanent identities, six balanced categories, deterministic sites on five map sizes and round trips');

{
 const f=setup(),{g,p,q,s,home,assign}=f,campus=district(f,'campus',4,3);
 const yields=()=>cityStateBonuses(g,home).science||0;
 assign(1);assert.equal(yields(),2);
 assign(3);assert.equal(yields(),4);
 home.buildings.push('library');assert.equal(yields(),6);
 assign(6);assert.equal(yields(),6);
 home.buildings.push('jiphyeonjeon');assert.equal(yields(),8);
 assign(9);assert.equal(yields(),8);
 home.buildings.push('lab');assert.equal(yields(),11);
 campus.pillaged=true;assert.equal(yields(),4);campus.pillaged=false;
 const dip=district(f,'diplomatic_quarter',3,4);
 home.buildings.push('consulate','chancery');assert.equal(yields(),14);
 dip.pillaged=true;assert.equal(yields(),11);
 const view=()=>cityStatesView(g,p.id).states[0];
 assert.deepEqual(view().envoyTiers.map(t=>t.count),[1,3,6,9]);
 assert.deepEqual(view().suzerainBonus.tiers.map(t=>t.active),[true,true,true]);
 assert.equal(view().suzerainTier,3);
 assert.equal(cityStatesView(g,2).states.length,0);
 assert.equal(cityStatesView(g,q.id).states[0].suzerainTier,0);
 const unique=()=>suzerainUniqueBonus(g,p,home).multipliers.science;
 assert.equal(unique(),.15);
 s.envoys[q.id]=9;
 assert.equal(view().suzerain,null);assert.equal(view().suzerainTier,0);
 assert.equal(unique(),undefined);assert.equal(yields(),9);
 s.wars=[p.id];assert.equal(yields(),0);
 s.wars=[];s.envoys[q.id]=0;assign(3);assert.equal(unique(),.12);
 s.capturedBy=q.id;assert.equal(yields(),0);assert.equal(unique(),undefined);
}
console.log('PASS empty districts, unique replacement stages, pillage, diplomatic quarter, tied seats, private projections, war and capture');

{
 const {g,p,q,s,assign}=setup();
 p.envoys=10;p.strategy='science';
 const score=()=>cityStateActions(g,p).find(a=>a.type==='sendCityEnvoy').hint.utility;
 assign(4);const mid=score();
 assign(5);assert(score()>mid);
 assign(6);const ordinary=levyCost(g,p,s);
 E.refreshVisibility(g);assert(p.visible.includes(s.tile));
 assign(9);assert(score()<0);
 assert.equal(levyCost(g,p,s),Math.ceil(ordinary/2));
 assert.equal(diplomaticFavorIncome(g,p,suzerain).cityStates,2);
 s.envoys[q.id]=9;
 assert(score()>mid);
 E.refreshVisibility(g);assert(!p.visible.includes(s.tile));
 assert.equal(levyCost(g,p,s),ordinary);
 assert.equal(diplomaticFavorIncome(g,p,suzerain).cityStates,0);
}
console.log('PASS AI prioritizes unlocks and contested seats, high-rank territory visibility, levy cost and diplomatic favor revoke on ties');

{
 const {g,p,home,s,assign}=setup();
 for(const [name,info] of Object.entries(SUZERAIN_BONUSES)){
   s.name=name;s.type=info.type;
   for(const [i,count] of [3,6,9].entries()){
    assign(count);
    assert.equal(suzerainTier(g,p,name),i+1);
    const view=cityStatesView(g,p.id).states[0];
    assert.equal(view.suzerainBonus.tiers.filter(t=>t.active).length,i+1);
    const result=E.cityYields(g,home);
    for(const key of ['food','gold','culture','faith','science','production'])assert(Number.isFinite(result[key]),name+' '+key);
   }
 }
 const project='research';
 const work={item:project},rate=()=>E.productionRate(g,home,work,100);
 s.name='香港';s.type='industry';assign(0);const base=rate();assert(base>0);
 for(const [n,factor] of [[3,1.1],[6,1.15],[9,1.2]]){assign(n);assert(Math.abs(rate()-base*factor)<1e-6);}
}
console.log('PASS 90 charter projections, finite city yields, and project output at all three ranks');

{
 const f=setup('喀布尔'),{g,p,q,tile,s,assign}=f;
 const u=E.addUnit(g,0,'warrior',tile(8,3).id),v=E.addUnit(g,1,'warrior',tile(9,3).id);
 E.refreshVisibility(g);
 assign(9);
 const base=E.unitCombatProfile(g,u,false,v).strength;
 u.levied={state:s.id,until:600};
 assert.equal(E.unitCombatProfile(g,u,false,v).strength,base+3);
 s.envoys[q.id]=9;
 assert.equal(E.unitCombatProfile(g,u,false,v).strength,base);
}
console.log('PASS levied combat bonus tracks the current owner of the charter');

{
 const {g,p,q,tile,assign}=setup('喀布尔');
 g.settings.playMode='turns';p.civics=[];q.civics=[];
 beginWar(g,p,q,E.event);
 assign(9);
 const attacker=E.addUnit(g,p.id,'warrior',tile(26,3).id);
 const defender=E.addUnit(g,q.id,'warrior',tile(27,3).id);
 E.refreshVisibility(g);
 E.applyAction(g,p,{type:'attack',unit:attacker.id,targetUnit:defender.id});
 assert.equal(attacker.xp,12);assert.equal(defender.xp,2);
}
{
 const {g,p,other,tile,assign}=setup('阿卡德');
 const u=E.addUnit(g,p.id,'warrior',tile(27,3).id);
 const profile=(defending,ranged)=>E.unitCombatProfile(g,u,defending,other,{ranged}).modifiers.find(m=>m.key==='cityState')?.value;
 for(const [count,expected] of [[3,3],[6,5],[9,7]]){
  assign(count);assert.equal(profile(false,false),expected);
  assert.equal(profile(false,true),undefined);assert.equal(profile(true,false),undefined);
 }
}
{
 const f=setup(),{g,p,s,home,assign}=f;
 p.governors.roster.gov_diplomat={city:home.id,establishedAt:0,promotions:['b']};
 assign(1);assert.equal(suzerain(g,s),p.id);
 assert.equal(suzerainTier(g,p,s.name),1);
 assign(4);assert.equal(suzerainTier(g,p,s.name),1);
 assign(7);assert.equal(suzerainTier(g,p,s.name),2);
 assign(9);p.ageEffects={league:true};
 const income=diplomaticFavorIncome(g,p,suzerain);
 assert.equal(income.cityStates,2);assert.equal(income.league,1);
}
console.log('PASS offensive XP versus defensive XP, melee city bonuses, virtual votes and no double-counting League income');

{
 const f=setup('奥克兰'),{g,p,home,tile,assign}=f;
 const t=tile(4,3);Object.assign(t,{terrain:'coast',owner:p.id,territoryCity:home.id});
 home.workLocks=[t.id];
 const base=E.cityYields(g,home);
 assert(home.worked.includes(t.id));
 assign(3);
 const first=E.cityYields(g,home);
 assign(6);
 const second=E.cityYields(g,home);
 assert(first.production>base.production);assert(second.gold>first.gold);
}
console.log('PASS Auckland worked-water output changes at both early thresholds');


{
 const {g,p,s,home,tile,issue}=setup('库马西');
 p.civics.push('commerce');p.visible=g.map.tiles.map(t=>t.id);p.explored=[...p.visible];
 p.knownTiles=Object.fromEntries(g.map.tiles.map(t=>[t.id,structuredClone(t)]));
 const unit=E.addUnit(g,p.id,'trader',tile(3,4).id);unit.tradeHome=home.id;
 issue('tradeRoute');
 const trade=E.legalActions(g,p).find(a=>a.type==='trade'&&a.targetCity===cityStateOwner(s.id));
 assert(trade?.hint.cityStateQuest>0);
 E.applyAction(g,p,trade);
 assert.equal(s.quests[p.id].status,'completed');assert.equal(s.envoys[p.id],1);
 issue('greatPerson');
 const recruit=E.legalActions(g,p).find(a=>a.type==='patronizeGreatPerson');
 assert(recruit?.hint.cityStateQuest>0);
 E.applyAction(g,p,recruit);
 assert.equal(s.quests[p.id].status,'completed');assert.equal(s.envoys[p.id],2);
 p.religion='wisdom';
 const missionary=E.addUnit(g,p.id,'missionary',tile(4,3).id);
 missionary.religionOwner=p.id;missionary.charges=2;
 issue('spread');
 const spread=E.legalActions(g,p).find(a=>a.type==='spread'&&a.targetCity===home.id);
 assert(spread?.hint.cityStateQuest>0);
 E.applyAction(g,p,spread);
 assert.equal(s.quests[p.id].status,'completed');assert.equal(s.envoys[p.id],3);
}
console.log('PASS trade, Great Person and religious commissions award actual city-state envoys only after successful actions');
