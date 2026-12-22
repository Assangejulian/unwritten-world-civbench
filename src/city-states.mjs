import {ageRecord} from './ages.mjs';
import {cityStateOwner,stateForOwner,countsForTrade} from './trade-destinations.mjs';
import {FREE_CITY_OWNER,isFreeCity} from './free-city-owner.mjs';
import {heritageEffects} from './heritage.mjs';
import {accord,UNITS,TECHS,RESOURCES,GOVERNMENTS,nationalEffects,dist,isWater,productionCost,improvementFor,resourceImprovement,canEmbark,canChop,unitHasRanged,unitTransport,CITY_STATE_ENVOY_CAP,cityStateTruceActive,cityStateEnvoyBlock} from './rules.mjs';
import {unitDetected} from './movement-rules.mjs';
import {carrierFor,groupFor} from './carrier-groups.mjs';
import {clearFiringLine} from './tactical-sight.mjs';
import {neighbors,tilesInRange,seedNumber} from './world.mjs';
import {activeGovernor} from './governors.mjs';
import {stockRules,stockPressure} from './strategic-stock.mjs';
import {maintainCityStateQuest,projectedCityStateQuest,validateQuests} from './city-state-quests.mjs';
import {CITY_STATE_TYPES,BUILDINGS,PROJECTS,WONDERS} from './rules.mjs';
export {CITY_STATE_TYPES};
import {SUZERAIN_BONUSES,applyCharter,envoyTiers,envoyYield} from './city-state-charters.mjs';
import {baseItem,buildingOperational} from './unique-content.mjs';
export {SUZERAIN_BONUSES};
const CITY_STATES_BY_TYPE={};
for(const [name,{type}] of Object.entries(SUZERAIN_BONUSES))(CITY_STATES_BY_TYPE[type]??=[]).push(name);
const STATE_LIMIT=18;

function seedCityStates(g,state){
 state.seeded=true;
 const count=({small:6,standard:9,large:12,huge:15,massive:18})[g.settings?.size]??Math.min(STATE_LIMIT,Math.max(2,Math.floor(g.map.tiles.length/500)));
 const excluded=new Set(g.players.flatMap(p=>p.explored));
 for(const u of g.units)excluded.add(u.tile);
 const types=Object.keys(CITY_STATES_BY_TYPE);
 // Draw without replacement. Keep map and combat RNG streams untouched.
 const pools=types.map(type=>CITY_STATES_BY_TYPE[type].slice());
 const seed=seedNumber(g.seed);
 let sites=g.map.tiles.filter(t=>!isWater(t)&&t.terrain!=='mountain'&&t.owner===null&&!t.cityId&&!t.district&&!t.village&&!t.ruin&&!t.camp&&!t.resource&&!excluded.has(t.id)&&g.cities.every(c=>dist(t,g.map.tiles[c.tile],g.map)>=5)&&g.map.starts.every(id=>dist(t,g.map.tiles[id],g.map)>=6));
 for(let i=0;i<count&&sites.length;i++){
   const extra=i>=count-count%types.length,offset=extra?seed%types.length:0;
   const index=(i+offset)%types.length,pool=pools[index];
   const draw=i?seedNumber(g.seed+':state:'+i):seed;
   const name=pool.splice(draw%pool.length,1)[0],type=types[index];
   const tile=sites[(i*7919+g.map.tiles.length)%sites.length];
   const s={id:i+1,name,tile:tile.id,type,hp:200,envoys:{},met:[],wars:[],capturedBy:null,levyUntil:0};
   state.states.push(s);tile.cityState=s.id;
   sites=sites.filter(t=>dist(t,tile,g.map)>=6);
 }
}
const time=g=>g.realtime?.time??g.turn*20;
const int=(n,max=1e9)=>Number.isInteger(n)&&n>=0&&n<=max;
const military=p=>Object.values(p.relations).some(r=>r.status==='war');
export {cityStateOwner,stateForOwner};
export function ownersAtWar(g,a,b){
 if(a===b)return false;if(a===-1||b===-1)return true;
 if(a===FREE_CITY_OWNER||b===FREE_CITY_OWNER)return true;
 const state=stateForOwner(g,a),other=stateForOwner(g,b);
 if(state)return b>=0&&state.wars.includes(b);
 if(other)return a>=0&&other.wars.includes(a);
 return g.players[a]?.relations[b]?.status==='war';
}
// City-states have no civic tree; their existing population progression is the gate.
export const cityStateBordersClosed=s=>s.population>=3;
export const stateDefense=g=>{let maxEra=0;for(const p of g.players)if(p.alive)for(const k of p.techs||[]){const era=TECHS[k]?.era||0;if(era>maxEra)maxEra=era;}return Math.max(28+Math.floor(g.turn/30),22+maxEra*9);};
function statePlayer(g,s){
 let leader;
 for(const p of g.players)if(p.alive&&(!leader||p.techs.length>leader.techs.length||(p.techs.length===leader.techs.length&&p.id<leader.id)))leader=p;
 // Enumerate the same radius-four hexes in tile-id order, rather than
 // scanning the entire world once per independent city-state per turn.
 const visible=tilesInRange(g.map,g.map.tiles[s.tile],4).map(t=>t.id);
 return {id:cityStateOwner(s.id),alive:true,short:s.name,techs:leader?.techs||[],civics:[],policies:[],boosts:[],inspirations:[],relations:{},explored:s.territory,visible,faith:0,gold:0,planRevision:0,doctrine:'balanced'};
}
export function initializeCityStates(g,{seed=false}={}){
 g.cityStates??={version:1,states:[],seeded:false};const state=g.cityStates;if(state.version!==1||!Array.isArray(state.states)||state.states.length>STATE_LIMIT||new Set(state.states.map(s=>s.id)).size!==state.states.length||state.states.some(s=>s.id===0||cityStateOwner(s.id)===FREE_CITY_OWNER)||typeof state.seeded!=='boolean')throw Error('Invalid city states.');
 for(const s of state.states)if(!int(s.id)||!g.map.tiles[s.tile]||!Object.hasOwn(CITY_STATE_TYPES,s.type)||typeof s.name!=='string'||!Number.isFinite(s.hp)||s.hp<0||s.hp>200||!Array.isArray(s.met)||s.met.some(id=>!g.players[id])||!s.envoys||typeof s.envoys!=='object'||Object.entries(s.envoys).some(([id,n])=>!g.players[id]||!int(n,CITY_STATE_ENVOY_CAP))||!Array.isArray(s.wars)||s.wars.some(id=>!g.players[id])||s.capturedBy!==null&&!g.players[s.capturedBy]&&!(s.capturedBy===FREE_CITY_OWNER&&g.cities.some(c=>c.cityStateOrigin===s.id&&isFreeCity(c))))throw Error('Invalid city state.');
 for(const p of g.players){p.envoys??=0;p.influence??=0;if(!int(p.envoys,100)||!Number.isFinite(p.influence)||p.influence<0||p.influence>1000)throw Error('Invalid envoy reserve.');}
 if(seed&&!state.seeded)seedCityStates(g,state);
 for(const st of state.states){
  validateQuests(g,st);
  if(st.territory===undefined){st.territory=tilesInRange(g.map,g.map.tiles[st.tile],1).filter(t=>t.owner===null&&!t.cityId&&!t.district&&!t.fort&&!t.camp&&!t.village&&(!t.cityState||t.cityState===st.id)).map(t=>t.id);if(!st.territory.includes(st.tile))st.territory.push(st.tile);st.population=1;st.culture=0;st.foundedTurn=g.turn;}
  if(!Array.isArray(st.territory)||st.territory.length>19||new Set(st.territory).size!==st.territory.length||st.territory.some(id=>!g.map.tiles[id]||dist(g.map.tiles[id],g.map.tiles[st.tile],g.map)>2)||!Number.isInteger(st.population)||st.population<1||st.population>6||!Number.isFinite(st.culture)||st.culture<0||st.razed!==undefined&&typeof st.razed!=='boolean'||st.foundedTurn!==undefined&&(!Number.isInteger(st.foundedTurn)||st.foundedTurn<1||st.foundedTurn>g.turn))throw Error('Invalid city-state territory.');
  if(st.production!==undefined&&st.production!==null&&(!['warrior','swordsman','musket','infantry','archer','crossbow','builder'].includes(st.production.item)||!Number.isFinite(st.production.progress)||st.production.progress<0||!Number.isFinite(st.production.cost)||st.production.cost<=0))throw Error('Invalid city-state production.');
 }
 for(const u of g.units)if(u.owner<=-2&&(!stateForOwner(g,u.owner)||u.cityState!==stateForOwner(g,u.owner).id||u.type==='settler'||UNITS[u.type]?.heritage))throw Error('Invalid city-state unit.');
 const owned=new Map(state.states.filter(st=>st.capturedBy===null).flatMap(st=>st.territory.map(id=>[id,st.id])));for(const t of g.map.tiles){const id=owned.get(t.id);if(id&&t.owner===null)t.cityStateTerritory=id;else delete t.cityStateTerritory;}
}
function firstContact(g,p,st,emit,canQueue){
   const first=!st.met.length;
   if(first)st.envoys[p.id]=Math.min(CITY_STATE_ENVOY_CAP,(st.envoys[p.id]||0)+1);
   st.met.push(p.id);recordPort(g,p,st);maintainCityStateQuest(g,st,p,canQueue);
   emit(g,'diplomacy',p.short+' 发现城邦 '+st.name+'。'+(first?'首访使节已派驻。':''),p.id,st.tile);
}
export function discoverCityStates(g,emit,canQueue){
 if(g.cityStates?.states.some(s=>s.territory===undefined))initializeCityStates(g);
 const visible=new Map(g.players.map(p=>[p.id,new Set(p.visible)]));
 for(const st of g.cityStates?.states||[]){
  if(st.capturedBy!==null)continue;
  for(const p of g.players)if(p.alive&&!st.met.includes(p.id)&&st.territory.some(id=>visible.get(p.id).has(id))){
   firstContact(g,p,st,emit,canQueue);
  }
 }
}
function recordPort(g,p,state){
 if(neighbors(g.map,g.map.tiles[state.tile]).some(isWater))ageRecord(g,p,['portContact'],'port:'+state.id);
}
export function suzerain(g,s){
 if(!s||s.capturedBy!==null)return null;
 let winner=null,highest=0,tied=false;
 // A zero-envoy civilization can receive neither the governor bonus nor
 // suzerainty. Find the unique leader directly, without sorting every seat.
 for(const p of g.players){
  const n=s.envoys[p.id]||0;if(!p.alive||n<=0||s.wars.includes(p.id))continue;
  const total=n+(activeGovernor(g,p,'gov_diplomat','b')?2:0);
  if(total>highest){winner=p.id;highest=total;tied=false;}
  else if(total===highest)tied=true;
 }
 return highest>=3&&!tied?winner:null;
}
export function suzerainNames(g,p){
 const out=new Set();if(!p?.alive)return out;
 for(const s of g.cityStates?.states||[])if(s.envoys[p.id]&&suzerain(g,s)===p.id)out.add(s.name);
 return out;
}
// The diplomat's virtual votes can win office, but the higher charters require
// actual delegates. Rank is always derived so ties, war and capture revoke it.
const rankFor=n=>n>=9?3:n>=6?2:1;
export function suzerainRank(g,s){
 const lord=suzerain(g,s);
 return lord===null?0:rankFor(s.envoys[lord]);
}
export function suzerainTier(g,p,name){
 if(!p?.alive)return 0;
 const s=g.cityStates?.states.find(st=>st.name===name);
 return s?.envoys[p.id]&&suzerain(g,s)===p.id?rankFor(s.envoys[p.id]):0;
}
export function suzerainNationalEffects(g,p){
 const result={wallProduction:0,upgradeDiscount:0,gpRate:0,hattusa:false};
 if(!p?.alive)return result;
 for(const s of g.cityStates?.states||[]){
   const n=s.envoys[p.id];
   if(!n||(s.name!=='瓦莱塔'&&s.name!=='博洛尼亚'&&s.name!=='哈图沙')||suzerain(g,s)!==p.id)continue;
   const scale=accord(g,'protection',s.type)>0?1.5:1;
   if(s.name==='瓦莱塔'){result.wallProduction=(n>=9?.5:.25)*scale;result.upgradeDiscount=(n>=6?.15:.1)*scale;}
   if(s.name==='博洛尼亚')result.gpRate=(n>=9?.25:.15)*scale;
   if(s.name==='哈图沙')result.hattusa=true;
 }
 return result;
}
export function suzerainUniqueBonus(g,p,c){
 const out={flat:{},multipliers:{},housing:0,amenities:0};
 if(p?.alive)for(const s of g.cityStates?.states||[]){
   const n=s.envoys[p.id];
   if(n&&suzerain(g,s)===p.id)applyCharter(g,p,c,s,rankFor(n),out);
 }
 return out;
}
export function charterProduction(g,p,c,work){
 if(!work||work.repair)return 1;
 const key=baseItem(work.item),unit=UNITS[work.item];
 if(PROJECTS[work.item]||WONDERS[work.item]){
   const tier=suzerainTier(g,p,PROJECTS[work.item]?'香港':'布鲁塞尔');
   return tier?1.05+.05*tier:1;
 }
 let factor=1;
 if((unit?.domain==='sea'||key==='harbor'||key==='lighthouse'||key==='shipyard'||key==='seaport')&&suzerainTier(g,p,'奥克兰')===3)factor+=.2;
 if(unit&&!unit.civilian&&suzerainTier(g,p,'拉合尔')===3&&buildingOperational(g,c,'barracks',BUILDINGS)&&buildingOperational(g,c,'holy',BUILDINGS))factor+=.2;
 return factor;
}
export function charterCombat(g,p,u,defending,opponent,ranged){
 if(!p||UNITS[u.type]?.civilian)return 0;
 let bonus=0;
 if(u.levied){
   const state=g.cityStates?.states.find(s=>s.id===u.levied.state);
   if(state?.envoys[p.id]>=9&&suzerain(g,state)===p.id)bonus=3;
 }
 if(!defending&&!ranged&&opponent&&!UNITS[opponent.type]&&(opponent.type==='city'||opponent.population!=null||g.map.tiles[opponent.tile]?.cityState)&&(UNITS[u.type]?.domain||'land')==='land'){
   const tier=suzerainTier(g,p,'阿卡德');
   if(tier)bonus+=1+2*tier;
 }
 return bonus;
}
export function cityStateBonuses(g,c){
 const p=g.players[c.owner],flat={};
 if(!p?.alive)return flat;
 for(const s of g.cityStates?.states||[]){
   const n=s.envoys[p.id];
   if(!n||s.capturedBy!==null||s.wars.includes(p.id))continue;
   const lord=suzerain(g,s)===p.id,key=CITY_STATE_TYPES[s.type].yield;
   const value=envoyYield(g,c,p,s.type,n)+(lord&&c.id===p.capital?2:0);
   flat[key]=(flat[key]||0)+value*(lord&&accord(g,'protection',s.type)>0?1.5:1);
 }
 return flat;
}
export const levyCost=(g,p,s)=>{const fm=g.cities.some(c=>c.owner===p.id&&c.buildings?.includes('foreignministry')&&c.districts?.some(d=>d.item==='govplaza'&&!g.map.tiles[d.tile]?.pillaged))?.5:1;return Math.ceil((80+Math.max(0,...p.techs.map(k=>TECHS[k]?.era||0))*20)*fm*((s.envoys[p.id]||0)>=9&&suzerain(g,s)===p.id?.5:1)*(1-Math.max(activeGovernor(g,p,'gov_diplomat','b')?.3:0,Math.min(.75,heritageEffects(g,p).levyCostDiscount||0))));};
// Check diplomacy and seat visibility before evaluating terrain or returning commands.
const visibleHostileState=(p,s)=>s?.capturedBy===null&&s.met.includes(p.id)&&s.wars.includes(p.id)&&p.visible.includes(s.tile);
function stateHit(g,s,u,attack,defense,ctx){
 const amount=ctx.damage(g,attack,defense);
 if(ctx.heritageDamage)return ctx.heritageDamage(g,u,amount,{owner:cityStateOwner(s.id),tile:s.tile});
 const before=u.hp;
 u.hp=Math.max(0,before-amount);
 return before-u.hp;
}
function cityStateAttackProfile(g,p,s,u){
 if(!u||u.owner!==p.id||u.hp<=0||u.acted||u.moves<=0||u.activity||(u.attackUntil||0)>time(g))return null;
 const spec=UNITS[u.type],source=g.map.tiles[u.tile],target=g.map.tiles[s.tile];
 if(!spec||spec.civilian||spec.airOnly||spec.navalOnly)return null;
 const ranged=!unitTransport(u,source)&&unitHasRanged(p,u.type);
 // Only an occupying action can finish a breach. Don't spend another ranged unit on zero HP.
 if((ranged&&s.hp<=0)||dist(source,target,g.map)>(ranged?spec.range||2:1))return null;
 if(spec.domain==='air'){
  const carrier=carrierFor(g,u);
  if(carrier?carrier.activity:source.owner!==p.id||source.district?.item!=='airport'||source.pillaged)return null;
 }
 if(!ranged&&spec.domain==='sea'&&!neighbors(g.map,target).some(isWater))return null;
 if(ranged&&!clearFiringLine(g,u,target,p.id)&&!groupFor(g,u,p.id))return null;
 return {spec,ranged};
}

// Native batches check this before and after earlier orders. Do not disclose hidden target details.
export function cityStateAttackOrderFailure(g,p,u,action){
 const s=g.cityStates?.states.find(state=>state.id===action.state);
 return visibleHostileState(p,s)&&cityStateAttackProfile(g,p,s,u)?null:{code:'attackCityState.unavailable',reason:'不能攻击此城邦。'};
}
export function canSendCityEnvoy(p,s,g){return !cityStateEnvoyBlock(s,p.id,p.envoys,g);}
function envoyUtility(g,p,s,pressure){
 const goal=p.strategy==='adaptive'?p.focus:p.strategy;
 const match={science:'science',culture:'culture',faith:'religion',religion:'religion',commerce:'trade',gold:'trade',growth:'industry',industry:'industry',domination:'military',military:'military'}[goal];
 const n=s.envoys[p.id]||0;
 let rival=0;
 for(const other of g.players){
  const followers=s.envoys[other.id]||0;
  if(!other.alive||other.id===p.id||!followers||s.wars.includes(other.id))continue;
  rival=Math.max(rival,followers+(activeGovernor(g,other,'gov_diplomat','b')?2:0));
 }
 const votes=n+1+(activeGovernor(g,p,'gov_diplomat','b')?2:0);
 const claim=votes>=3&&votes>rival&&suzerain(g,s)!==p.id;
 // Keep defending disputed seats, but stop investing in secure protectorates.
 if(n>=9&&votes>=rival+3)return -40;
 let value=25+(s.type===match?45:0);
 if(claim)value+=goal==='diplomacy'?110:80;
 else if(rival>=3&&votes===rival)value+=50;
 else if(rival>votes+2)value-=35;
 if(n===0)value+=30;
 else if(n===2||n===5||n===8)value+=votes>rival?55:20;
 else if(n<9&&votes>rival)value+=12;
 if(pressure&&votes>=rival)for(const tid of s.territory||[]){
   const t=g.map.tiles[tid],key=t?.resource;
   if(key&&!t.pillaged&&t.owner===null&&pressure[key]>0&&p.explored.includes(tid)){
     value+=Math.min(45,Math.round(pressure[key]*.45));break;
   }
 }
 return value;
}
export function cityStateActions(g,p,supplies=null){
 const actions=[],pressure=stockRules(g)&&p.envoys?stockPressure(g,p,supplies||{}):null;
 for(const s of g.cityStates?.states||[]){
 if(s.capturedBy!==null||!s.met.includes(p.id))continue;
 const war=s.wars.includes(p.id);
 if(!cityStateEnvoyBlock(s,p.id,p.envoys,g))actions.push({type:'sendCityEnvoy',state:s.id,hint:{utility:envoyUtility(g,p,s,pressure)}});
 if(!war&&s.envoys[p.id]&&suzerain(g,s)===p.id&&(s.levyUntil||0)<=time(g)&&g.units.some(u=>u.owner===cityStateOwner(s.id)&&u.hp>0&&!UNITS[u.type].civilian)){
   const cost=levyCost(g,p,s);
   if(p.gold>=cost)actions.push({type:'levyCityState',state:s.id,hint:{utility:military(p)?90:-100,goldCost:cost}});
 }
 if(visibleHostileState(p,s))for(const u of g.units)if(cityStateAttackProfile(g,p,s,u)){
  actions.push({type:'attackCityState',unit:u.id,state:s.id,hint:{utility:170}});
 }
 if(war||!cityStateTruceActive(s,p.id,time(g)))actions.push({type:war?'peaceCityState':'warCityState',state:s.id,hint:{utility:-100}});}return actions;}
export function applyCityStateAction(g,p,a,ctx){if(!['sendCityEnvoy','levyCityState','peaceCityState','warCityState','attackCityState','liberateCityState'].includes(a.type))return false;const s=g.cityStates?.states.find(s=>s.id===a.state);if(!s||!s.met.includes(p.id))throw Error('尚未发现此城邦。');if(a.type==='liberateCityState'){if(s.razed||s.capturedBy!==p.id)throw Error('只能释放本国占据且未被摧毁的城邦。');ctx.liberate(s);s.capturedBy=null;s.hp=200;s.envoys[p.id]=Math.max(3,s.envoys[p.id]||0);s.wars=[];initializeCityStates(g);return true;}if(s.capturedBy!==null)throw Error('此城邦已被占领。');const war=s.wars.includes(p.id);
 if(a.type==='sendCityEnvoy'){const blocked=cityStateEnvoyBlock(s,p.id,p.envoys,g);if(blocked)throw Error(blocked+'。');p.envoys--;s.envoys[p.id]=(s.envoys[p.id]||0)+1;}
 if(a.type==='warCityState'){if(war||cityStateTruceActive(s,p.id,time(g)))throw Error('已在交战或处于停战保护。');if(accord(g,'protection',s.type)<0){
   p.warWeariness=Math.min(65,(p.warWeariness||0)+25);
   for(const q of g.players)if(q.alive&&q.id!==p.id&&q.met.includes(p.id)){
    const r=q.relations[p.id];
    r.grievances=Math.min(200,(r.grievances||0)+40);
    r.condemnedUntil=Math.max(r.condemnedUntil||0,time(g)+200);
   }
  }
  const lord=suzerain(g,s);s.wars.push(p.id);s.envoys[p.id]=0;if(s.quests)delete s.quests[p.id];for(const u of g.units.filter(v=>v.owner===p.id&&v.levied?.state===s.id)){const partner=g.units.find(v=>v.id===u.linkedUnit&&v.linkedUnit===u.id);if(partner){delete partner.linkedUnit;delete partner.activity;}delete u.linkedUnit;delete u.activity;delete u.moveOrder;delete u.stance;delete u.mutiny;delete u.levied;const home=s.territory.map(id=>g.map.tiles[id]).find(t=>!isWater(t)&&t.terrain!=='mountain'&&(t.id===u.tile&&!g.units.some(v=>v!==u&&v.hp>0&&v.tile===t.id)||ctx.deploymentFree(g,t.id)));if(!home){g.units=g.units.filter(v=>v!==u);continue;}delete u.supplyShortage;delete u.supplyDebt;u.owner=cityStateOwner(s.id);u.cityState=s.id;u.tile=home.id;u.moves=0;u.acted=true;}for(const q of g.players)if(q.id!==p.id&&(q.id===lord||q.met.includes(p.id)))q.relations[p.id].grievances=Math.min(200,q.relations[p.id].grievances+(q.id===lord?35:10));if(lord!==null&&lord!==p.id&&g.players[lord]?.alive)ctx.event(g,'diplomacy',`${p.short} 向 ${g.players[lord].short} 的宗主城邦 ${s.name} 宣战！`,lord,s.tile);}
 if(a.type==='peaceCityState'){if(!war)throw Error('未与此城邦交战。');s.wars=s.wars.filter(id=>id!==p.id);s.truces??={};s.truces[p.id]=time(g)+400;}
 if(a.type==='levyCityState'){const cost=levyCost(g,p,s),army=g.units.filter(u=>u.owner===cityStateOwner(s.id)&&u.hp>0&&!UNITS[u.type].civilian);if(war||suzerain(g,s)!==p.id||(s.levyUntil||0)>time(g)||p.gold<cost||!army.length)throw Error('征用条件不满足，或城邦尚无可征用的部队。');p.gold-=cost;s.levyUntil=time(g)+600;for(const u of army){u.owner=p.id;u.levied={state:s.id,until:s.levyUntil};u.moves=0;u.acted=true;delete u.activity;}}
 if(a.type==='attackCityState'){
  const u=g.units.find(u=>u.id===a.unit&&u.owner===p.id),profile=visibleHostileState(p,s)&&cityStateAttackProfile(g,p,s,u);
  if(!profile)throw Error('不能攻击此城邦。');
  const {spec,ranged}=profile;
  const rawAttack=ctx.unitCombatProfile?ctx.unitCombatProfile(g,u,false,{owner:cityStateOwner(s.id),tile:s.tile},{ranged}).strength:(ranged?spec.ranged:spec.strength),attack=rawAttack*(spec.consumable?1.5:1),defense=stateDefense(g),damage=Math.min(s.hp,ctx.damage(g,attack,defense));s.hp=Math.max(0,s.hp-damage);u.moves=0;u.acted=true;u.attackUntil=time(g)+5;u.cooldownUntil=u.attackUntil;
  if(!ranged)stateHit(g,s,u,defense,attack,ctx);
  if(spec.consumable)u.hp=0;
  if(u.hp>0&&damage>1)ctx.gainExperience?.(g,u,8,{attack:true});
  if(s.hp===0&&!ranged&&u.hp>0){g.units=g.units.filter(v=>v.owner!==cityStateOwner(s.id));s.production=null;ctx.annex(s);s.capturedBy=p.id;s.quests={};if(ctx.deploymentFree(g,s.tile))u.tile=s.tile;delete g.map.tiles[s.tile].cityState;}}
 p.planRevision++;ctx.event(g,'diplomacy',`${p.short} ${a.type==='sendCityEnvoy'?'向城邦派遣使节':a.type==='levyCityState'?'征用了城邦守备军':a.type==='warCityState'?'对城邦宣战':a.type==='attackCityState'?'攻击城邦':'与城邦议和'}：${s.name}。`,p.id,s.tile);return true;
}
function stGrow(g,s){s.culture+=2+Math.min(3,Object.values(s.envoys).reduce((a,n)=>a+n,0)*.2);s.population=Math.min(6,1+Math.floor((g.turn-(s.foundedTurn||g.turn))/24));if(s.culture<18||s.territory.length>=19)return;const next=tilesInRange(g.map,g.map.tiles[s.tile],2).filter(t=>!s.territory.includes(t.id)&&t.owner===null&&!t.cityId&&!t.cityState&&!t.cityStateTerritory&&!t.district&&!t.fort&&!t.camp&&!t.village&&t.terrain!=='mountain').sort((a,b)=>a.id-b.id)[0];if(next){s.territory.push(next.id);next.cityStateTerritory=s.id;s.culture-=18;}}
function stateEconomy(g,s,ctx){
 if(!ctx.applyAction||!ctx.reachable)return;
 const owner=cityStateOwner(s.id),p=statePlayer(g,s),own=g.units.filter(u=>u.owner===owner&&u.hp>0),army=own.filter(u=>!UNITS[u.type].civilian),workers=own.filter(u=>u.type==='builder');
 const plots=s.territory.map(id=>g.map.tiles[id]).filter(t=>t.owner===null&&t.id!==s.tile&&t.terrain!=='mountain'&&!t.district&&!t.fort&&!t.camp&&!t.village&&!t.naturalWonder);
 const land=plots.filter(t=>!isWater(t));
 // Independent builders also need to reach coastal luxuries, clear woodland
 // before planting and restore pillaged deposits without consuming a charge.
 const tasks=new Map();
 for(const t of plots){
  const luxury=RESOURCES[t.resource]?.category==='luxury';
  if(isWater(t)&&(!luxury||t.terrain!=='coast'||!canEmbark(p,'builder',g)))continue;
  if(luxury&&t.pillaged&&t.improvement===resourceImprovement(t)){tasks.set(t,'repair');continue;}
  const item=(!t.improvement||luxury)&&improvementFor(p,t);
  if(item)tasks.set(t,item);
  else if(luxury&&canChop(p,t)&&improvementFor(p,{...t,feature:null}))tasks.set(t,'chop');
 }
 const sites=[...tasks.keys()];
 const hasDeposit=key=>land.some(t=>t.resource===key&&t.improvement),available=key=>!!UNITS[key]&&(!UNITS[key].tech||p.techs.includes(UNITS[key].tech));
 const melee=['infantry','musket','swordsman','warrior'].find(key=>available(key)&&(!UNITS[key].resource||hasDeposit(UNITS[key].resource)));
 const ranged=['crossbow','archer'].find(available);
 const desired=!army.length?melee:sites.length&&!workers.length?'builder':army.length<2?(ranged&&!army.some(u=>UNITS[u.type].ranged)?ranged:melee):null;
 if(!s.production&&desired)s.production={item:desired,progress:0,cost:productionCost(g,desired)};
 if(s.production){
  s.production.progress=Math.min(s.production.cost,s.production.progress+2+s.population+(land.filter(t=>t.improvement).length*.5));
  if(s.production.progress>=s.production.cost&&g.units.length<2000&&own.length<4){
   const spot=[g.map.tiles[s.tile],...land].find(t=>ctx.deploymentFree(g,t.id));
   if(spot){const u=ctx.addUnit(g,owner,s.production.item,spot.id);u.cityState=s.id;u.acted=true;u.moves=0;ctx.event(g,'production',s.name+' 完成了 '+UNITS[u.type].name+'。',owner,s.tile);s.production=null;}
  }
 }
 for(const u of own){
  u.moves=ctx.movementAllowance(g,u);u.acted=false;
  if(u.type==='builder'){
   if(g.units.some(v=>v.hp>0&&ownersAtWar(g,owner,v.owner)&&dist(g.map.tiles[v.tile],g.map.tiles[u.tile],g.map)<=2))continue;
   const here=g.map.tiles[u.tile],item=tasks.get(here);
   if(item){
    if(item==='repair')here.pillaged=false;
    else if(item==='chop'){here.feature=null;u.charges--;}
    else{here.improvement=item;here.pillaged=false;u.charges--;}
    u.moves=0;u.acted=true;
    const action=item==='chop'||item==='repair'?item:'improve';
    ctx.visual?.(g,'work',u,{action,retired:u.charges===0});
    ctx.event(g,'build',s.name+' 的建造者完成了'+({chop:'林地清理',repair:'地块修复',improve:'地块改良'})[action]+'。',owner,here.id);
    if(!u.charges)u.hp=0;continue;
   }
   if(!sites.length)continue;
   const moves=ctx.reachable(g,p,u,true).filter(m=>s.territory.includes(m.tile)),target=sites.sort((a,b)=>dist(a,here,g.map)-dist(b,here,g.map)||a.id-b.id)[0];
   if(target&&moves.length){moves.sort((a,b)=>dist(g.map.tiles[a.tile],target,g.map)-dist(g.map.tiles[b.tile],target,g.map)||a.cost-b.cost||a.tile-b.tile);ctx.applyAction(g,p,{type:'move',unit:u.id,tile:moves[0].tile});}
  }else{
   // The garrison can only fight visible military units. In peacetime avoid
   // evaluating every unit/city and pathfinding for a guard that will stand still.
   const enemies=g.units.filter(v=>v.hp>0&&!UNITS[v.type].civilian&&ownersAtWar(g,owner,v.owner)&&p.visible.includes(v.tile));
   if(!enemies.length&&u.tile!==s.tile)continue;
   const targets=enemies.length?ctx.attackTargets(g,p,u).filter(a=>a.targetUnit!==undefined&&!UNITS[g.units.find(v=>v.id===a.targetUnit)?.type]?.civilian).sort((a,b)=>a.health-b.health):[];
   if(targets.length){ctx.applyAction(g,p,{type:'attack',unit:u.id,targetUnit:targets[0].targetUnit});continue;}
   const threat=enemies.filter(v=>dist(g.map.tiles[v.tile],g.map.tiles[s.tile],g.map)<=3).sort((a,b)=>dist(g.map.tiles[a.tile],g.map.tiles[s.tile],g.map)-dist(g.map.tiles[b.tile],g.map.tiles[s.tile],g.map)||a.id-b.id)[0];
   if(!threat&&u.tile!==s.tile)continue;
   const moves=ctx.reachable(g,p,u,true).filter(m=>s.territory.includes(m.tile));
   if(threat&&moves.length){moves.sort((a,b)=>dist(g.map.tiles[a.tile],g.map.tiles[threat.tile],g.map)-dist(g.map.tiles[b.tile],g.map.tiles[threat.tile],g.map)||a.cost-b.cost);ctx.applyAction(g,p,{type:'move',unit:u.id,tile:moves[0].tile});}
   else if(u.tile===s.tile&&moves.length){const m=moves.sort((a,b)=>a.cost-b.cost||a.tile-b.tile)[0];ctx.applyAction(g,p,{type:'move',unit:u.id,tile:m.tile});}
  }
 }
}
export function cityStatesTurn(g,ctx){
 initializeCityStates(g);
 for(const s of g.cityStates.states){
  for(const id of s.met)maintainCityStateQuest(g,s,g.players[id],ctx.canQueueQuest);
  if(s.capturedBy!==null)continue;stGrow(g,s);stateEconomy(g,s,ctx);
  for(const p of g.players)if(p.alive&&p.visible.includes(s.tile)&&!s.met.includes(p.id))firstContact(g,p,s,ctx.event,ctx.canQueueQuest);
  s.hp=Math.min(200,s.hp+5);
  for(const id of s.wars){const target=g.units.find(u=>u.owner===id&&u.hp>0&&!UNITS[u.type]?.civilian&&UNITS[u.type]?.domain!=='air'&&!UNITS[u.type]?.submarine&&!(u.type==='envoy'&&u.envoy?.protected)&&unitDetected(g,u,cityStateOwner(s.id))&&dist(g.map.tiles[u.tile],g.map.tiles[s.tile],g.map)<=2&&!g.cities.some(c=>c.owner===u.owner&&c.tile===u.tile));if(target){
    const before={...target},def=ctx.unitStrength?ctx.unitStrength(g,target,true,{owner:cityStateOwner(s.id),tile:s.tile}):UNITS[target.type].strength;
    const dealt=stateHit(g,s,target,stateDefense(g)+2,def,ctx);
    ctx.visual?.(g,'attack',{id:cityStateOwner(s.id),owner:cityStateOwner(s.id),tile:s.tile,type:'city'},{target:before});
    if(dealt)ctx.visual?.(g,'hurt',target,{damage:dealt});
    ctx.defenseExperience?.(g,target,dealt);
    if(target.hp<=0)ctx.visual?.(g,'death',before);
    ctx.event(g,'battle',s.name+' 的城防攻击了 '+UNITS[target.type].name+'。',target.owner,target.tile);
  }}
 }
 for(const p of g.players)if(p.alive){const gain=2+(GOVERNMENTS[p.government]?.slotTypes?.diplomatic||0)+(nationalEffects(p,time(g)).envoysPerPeriod||0);p.influence=Math.min(1000,p.influence+gain);while(p.influence>=30&&p.envoys<100){p.influence-=30;p.envoys++;}if(!p.manual){const a=cityStateActions(g,p).filter(a=>a.hint.utility>0).sort((a,b)=>b.hint.utility-a.hint.utility)[0];if(a)try{
    // Attack orders need the same combat and annexation hooks as human orders.
    if(a.type==='attackCityState'&&ctx.applyAction)ctx.applyAction(g,p,a);
    else applyCityStateAction(g,p,a,ctx);
  }catch{}}}
 for(const u of g.units)if(u.levied&&((u.levied.until||0)<=time(g)||suzerain(g,g.cityStates.states.find(s=>s.id===u.levied.state))!==u.owner)){
  const s=g.cityStates.states.find(s=>s.id===u.levied.state);ctx.event(g,'diplomacy','征用期满或宗主地位变化，城邦部队返乡。',u.owner,u.tile);
  const spot=s?.capturedBy===null?s.territory.map(id=>g.map.tiles[id]).find(t=>!isWater(t)&&t.terrain!=='mountain'&&(t.id===u.tile&&!g.units.some(v=>v!==u&&v.hp>0&&v.tile===t.id)||ctx.deploymentFree(g,t.id))):null;
  if(spot){const partner=g.units.find(v=>v.id===u.linkedUnit&&v.linkedUnit===u.id);if(partner){delete partner.linkedUnit;delete partner.activity;}delete u.linkedUnit;delete u.stance;delete u.mutiny;delete u.supplyShortage;delete u.supplyDebt;u.owner=cityStateOwner(s.id);u.cityState=s.id;u.tile=spot.id;u.acted=true;u.moves=0;delete u.activity;delete u.moveOrder;delete u.levied;}else u.hp=0;
 }
}

function envoysNeeded(g,s,viewer){
 if(!viewer||s.capturedBy!==null||s.wars.includes(viewer.id))return null;
 let threshold=3;
 for(const o of g.players){
  const n=s.envoys[o.id]||0;
  if(o!==viewer&&o.alive&&n>0&&!s.wars.includes(o.id))
   threshold=Math.max(threshold,n+1+(activeGovernor(g,o,'gov_diplomat','b')?2:0));
 }
 return Math.max(0,threshold-(activeGovernor(g,viewer,'gov_diplomat','b')?2:0)-(s.envoys[viewer.id]||0));
}
export function cityStatesView(g,view){
 const states=[];
 for(const {quests,...s} of g.cityStates?.states||[]){
  if(view>=0&&!s.met.includes(view))continue;
  const lord=suzerain(g,s),self=g.players[view],rank=lord!=null&&lord===view?rankFor(s.envoys[view]):0;
  const charter=Object.hasOwn(SUZERAIN_BONUSES,s.name)?SUZERAIN_BONUSES[s.name]:null;
  const n=s.capturedBy===null&&!s.wars.includes(view)?s.envoys[view]||0:0;
  states.push({...s,...(accord(g,'protection',s.type)<0?{envoysFrozen:true}:{}),
    bordersClosed:cityStateBordersClosed(s),met:undefined,
    quest:self?projectedCityStateQuest(g,{...s,quests},self):undefined,
    production:!self||self.visible.includes(s.tile)?s.production:undefined,
    suzerain:lord,suzerainTier:rank,envoysNeeded:envoysNeeded(g,s,self),envoyTiers:envoyTiers(s.type,n),
    suzerainBonus:charter?{...charter,tiers:charter.tiers.map((step,i)=>({...step,active:i<rank}))}:null,
    ...(self&&rank?{levyCost:levyCost(g,self,s)}:{})});
 }
 return {types:CITY_STATE_TYPES,states,reserves:g.players.filter(p=>view<0||p.id===view).map(p=>({player:p.id,envoys:p.envoys,influence:p.influence}))};
}
