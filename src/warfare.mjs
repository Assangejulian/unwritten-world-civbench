import {canBuildTransportOn} from './natural-wonders.mjs';
import {FREE_CITY_OWNER,isFreeCity} from './free-city-owner.mjs';
import {ownersAtWar,stateForOwner,suzerain,cityStateOwner,cityStateBordersClosed} from './city-states.mjs';
import {validateEmergency,openTimedEmergency,settleTimedEmergencies,emergencyView} from './emergencies.mjs';
import {isFriend} from './court.mjs';
import {removeTradeRoutes} from './traders.mjs';
import {ageRecord} from './ages.mjs';
import {heritageEffects,heritageAura,heritageWarWearinessReduction} from './heritage.mjs';
import {affiliationStatus} from './religion.mjs';
import {deploymentFree,UNITS,TECHS,CIVICS,RESOURCES,dist,isWater,canonicalTileKey,resourceRevealed} from './rules.mjs';
import {BUILDINGS,PEACE_RULES} from './rules.mjs';
import {epochHooks} from './epoch-hooks.mjs';
import {buildingOperational} from './unique-content.mjs';
import {proposalAcceptance} from './ai.mjs';
import {neighbors} from './world.mjs';
import {geopoliticalContext,geopoliticalPressure,technologyEra,strategicBalance} from './geopolitics.mjs';
import {committedMilitaryUpkeep} from './military-economy.mjs';
import {availableStock,stockRules,stockPressure} from './strategic-stock.mjs';
import {normalizeTerms,initializePeaceRecords,campaignFor,startCampaign,envoyBudget,lendableSupply,recommendedTerms,recommendedAidTerms,validateTerms,peaceAssessment,fulfillTerms,expirePacts,negotiationOptions,effectiveSupplies,jointWarPassage} from './peace-terms.mjs';

export const WAR_RULES={minimumWarSeconds:160,trucePeriods:20,truceSeconds:400,allianceBreakSeconds:80,envoyCooldown:PEACE_RULES.envoyCooldown,proposalSeconds:80,agendaSeconds:60};
export const ACTION_LIMITS={active:24,moving:16,perNation:4};
export const timeOf=g=>g.realtime?.time??g.turn*20;
const clamp=(n,a,b)=>Math.max(a,Math.min(b,n));
const war=ownersAtWar;
export const protectedEnvoy=u=>u.type==='envoy'&&u.envoy?.protected===true;
export function unitCooldown(type,action){
  const s=UNITS[type]||{};
  if(action==='rebase')return 4;
  if(action==='move')return type==='scout'?.8:s.class==='cavalry'?1:s.civilian?2:s.domain==='sea'?1.4:1.8;
  if(action==='attack'||action==='cityAttack')return s.domain==='air'?12:s.siege?7:s.ranged?4.5:type==='tank'?5.5:3.5;
  return action==='buildFort'?4:2;
}
export function canEnterTerritory(g,u,t){
  if(t.cityState){const state=g.cityStates?.states.find(s=>s.id===t.cityState);if(state?.capturedBy===null&&u.owner!==cityStateOwner(state.id))return false;}
  const state=t.cityStateTerritory&&g.cityStates?.states.find(s=>s.id===t.cityStateTerritory&&s.capturedBy===null);
  if(state&&u.owner!==cityStateOwner(state.id)){
    if(!cityStateBordersClosed(state)||state.wars.includes(u.owner)||suzerain(g,state)===u.owner)return true;
    // Units already inside may leave after the city-state starts enforcing borders.
    return g.map.tiles[u.tile]?.cityStateTerritory===state.id;
  }
  if(t.owner==null||t.owner===u.owner||u.owner===-1)return true;
  // Border enforcement belongs to the territorial owner, not the visitor.
  if(!g.players[t.owner]?.civics.includes('empire'))return true;
  if(stateForOwner(g,u.owner))return ownersAtWar(g,u.owner,t.owner);
  if(protectedEnvoy(u)&&u.envoy.target===t.owner)return true;
  const relation=g.players[u.owner]?.relations[t.owner];
  if(UNITS[u.type]?.religious&&u.type!=='inquisitor'&&relation?.status!=='war')return true;
  if(u.borderExitOwner===t.owner&&g.map.tiles[u.tile].owner===t.owner)return true;
  return relation?.status==='war'||relation?.status==='alliance'||relation?.openBorders===true||jointWarPassage(g,u.owner,t.owner);
}
export function peaceRemaining(g,a,b){const r=g.players[a]?.relations[b];return r?.status==='war'?Math.max(0,(r.warStartedAt??Math.max(0,timeOf(g)-(g.turn-r.since)*20))+WAR_RULES.minimumWarSeconds-timeOf(g)):0;}
export function truceRemaining(g,a,b){return Math.max(0,Math.max(g.players[a]?.relations[b]?.truceUntil||0,g.players[b]?.relations[a]?.truceUntil||0)-timeOf(g));}
export function initializeWarfare(g){
  g.diplomacy??={proposals:[],agendas:[],nextId:1};
  const d=g.diplomacy;if(!Array.isArray(d.proposals)||d.proposals.length>64||!Array.isArray(d.agendas)||d.agendas.length>52||!Number.isInteger(d.nextId)||d.nextId<1)throw new Error('Invalid diplomatic save.');
  if(d.proposals.some(o=>!Number.isInteger(o.id)||!g.players[o.from]||!g.players[o.to]||o.from===o.to||!['peace','alliance','openBorders','jointWar'].includes(o.kind)||!['pending','accepted','rejected','expired'].includes(o.status)||![o.createdAt,o.expiresAt].every(Number.isFinite)||o.expiresAt<o.createdAt||o.kind==='jointWar'&&(!Number.isInteger(o.enemy)||!g.players[o.enemy]||[o.from,o.to].includes(o.enemy)||!Number.isInteger(o.warId)||!Number.isInteger(o.envoy)||!o.terms)))throw new Error('Invalid diplomatic proposal.');
  if(d.agendas.some(a=>!Number.isInteger(a.id)||!g.players[a.attacker]||!g.players[a.defender]||a.attacker===a.defender||!Number.isSafeInteger(a.city)||a.city<1||!['voting','resolved'].includes(a.status)||![a.createdAt,a.endsAt].every(Number.isFinite)||a.endsAt<a.createdAt||!a.votes||typeof a.votes!=='object'||Array.isArray(a.votes)||Object.entries(a.votes).some(([id,v])=>String(+id)!==id||!g.players[id]||!v||!['join','aid','observe'].includes(v.choice))||!validateEmergency(g,a)))throw new Error('Invalid diplomatic agenda.');
  // A target can legitimately be razed. Old rows without the archived tile
  // remain readable and are resolved by the authoritative turn step.
  for(const a of d.agendas){
    const c=g.cities.find(c=>c.id===a.city);
    if(c){a.cityName??=c.name;a.tile??=c.tile;}
    if(a.reason==='stateLiberation'&&(!g.cityStates?.states?.some(s=>s.tile===a.tile)||c&&(!c.cityStateOrigin||c.tile!==a.tile)))throw Error('Invalid liberation objective.');
  }
  if(d.cityIncidents!==undefined&&(!d.cityIncidents||typeof d.cityIncidents!=='object'||Array.isArray(d.cityIncidents)||Object.entries(d.cityIncidents).some(([key,at])=>!/^\d+:\d+$/.test(key)||!Number.isFinite(at)||at<0)))throw Error('Invalid city attack records.');
  for(const p of g.players){
    p.fortsDestroyed??=0;p.warWeariness??=0;
    if(p.defensePreparationUntil!==undefined&&(!Number.isFinite(p.defensePreparationUntil)||p.defensePreparationUntil<0))throw Error('Invalid defensive recovery state.');
    for(const r of Object.values(p.relations))if(r.betrayalUntil!==undefined&&(!Number.isSafeInteger(r.betrayalUntil)||r.betrayalUntil<0))throw Error('Invalid alliance break record.');
    for(const r of Object.values(p.relations))if(r.lastInvasionAt!==undefined&&(!Number.isFinite(r.lastInvasionAt)||r.lastInvasionAt<0))throw Error('Invalid invasion record.');
    for(const r of Object.values(p.relations))if(['loyaltyPressure','loyaltyGrievances'].some(k=>r[k]!==undefined&&(!Number.isFinite(r[k])||r[k]<0||r[k]>200))||r.warKind!==undefined&&!['standard','religious'].includes(r.warKind)&&!Object.hasOwn(causes,r.warKind)||r.convertedByTurn!==undefined&&(!Number.isSafeInteger(r.convertedByTurn)||r.convertedByTurn<1||r.convertedByTurn>g.turn))throw Error('Invalid loyalty diplomacy or war kind.');
    if(!Number.isInteger(p.fortsDestroyed)||p.fortsDestroyed<0||p.fortsDestroyed>40||!Number.isFinite(p.warWeariness)||p.warWeariness<0||p.warWeariness>65||p.envoyReadyAt!==undefined&&(!Number.isFinite(p.envoyReadyAt)||p.envoyReadyAt<0))throw new Error('Invalid national military state.');
    for(const r of Object.values(p.relations)){if(!['peace','war','alliance'].includes(r.status)||!Number.isFinite(r.grievances)||r.grievances<0||['warStartedAt','truceUntil','borderPressure','militaryPressure','condemnedUntil'].some(k=>r[k]!==undefined&&(!Number.isFinite(r[k])||r[k]<0)))throw new Error('Invalid diplomatic relation.');if(r.openBorders!==undefined&&typeof r.openBorders!=='boolean')throw new Error('Invalid border agreement.');if(r.status==='war')r.warStartedAt??=Math.max(0,timeOf(g)-(g.turn-r.since)*20);}
  }
  for(const t of g.map.tiles){if(t.fort&&(!g.players[t.fort.owner]&&!(t.fort.owner===FREE_CITY_OWNER&&t.owner===FREE_CITY_OWNER&&g.cities.some(c=>c.id===t.territoryCity&&isFreeCity(c)))||!Number.isFinite(t.fort.hp)||t.fort.hp<0||t.fort.hp>160))throw new Error('Invalid fortress.');}
  enforceAllianceCap(g);
  for(const u of g.units)if(u.type==='envoy'&&(!u.envoy||!g.players[u.envoy.target]||u.owner===u.envoy.target||typeof u.envoy.protected!=='boolean'||!['travelling','arrived','cancelled'].includes(u.envoy.state)||!g.cities.some(c=>c.id===u.envoy.capital)))throw new Error('Invalid envoy.');
  for(const u of g.units)if(u.type==='envoy'&&u.envoy.purpose!==undefined&&(u.envoy.purpose!=='jointWar'||!Number.isInteger(u.envoy.enemy)||!g.players[u.envoy.enemy]||[u.owner,u.envoy.target].includes(u.envoy.enemy)||!Number.isInteger(u.envoy.warId)||u.envoy.terms?.mode!=='concession'))throw Error('Invalid aid mission.');
  for(const pact of d.pacts||[])if(pact.kind!==undefined&&(pact.kind!=='jointWar'||!Number.isInteger(pact.enemy)||!g.players[pact.enemy]||[pact.from,pact.to].includes(pact.enemy)))throw Error('Invalid joint war obligation.');
  initializePeaceRecords(g);
  retireEliminatedDiplomacy(g);
  // Upgrade recorded old peace agreements in memory without changing saved geography.
  for(const {protectedStates:ids} of d.wars)if(ids!==undefined&&(!Array.isArray(ids)||!ids.length||
    ids.length>(g.cityStates?.states?.length||0)||new Set(ids).size!==ids.length||
    ids.some(id=>!g.cityStates.states.some(s=>s.id===id))))throw Error('Invalid protectorate targets.');
  for(const campaign of d.wars)if(campaign.status==='closed'&&campaign.closedAt!==undefined){
    for(const [a,b]of [[campaign.from,campaign.to],[campaign.to,campaign.from]]){
      const r=g.players[a].relations[b];if(r&&r.status!=='war')r.truceUntil=Math.max(r.truceUntil||0,campaign.closedAt+WAR_RULES.truceSeconds);
    }
  }
  return g;
}
export function retireEliminatedDiplomacy(g){
  const dead=new Set(g.players.filter(p=>!p.alive).map(p=>p.id));if(!dead.size)return;
  for(const p of g.players)for(const [id,r]of Object.entries(p.relations))if((dead.has(p.id)||dead.has(+id))&&(r.status!=='peace'||r.openBorders)){
    Object.assign(r,{status:'peace',openBorders:false,since:g.turn});delete r.tradeBorderUntil;p.planRevision++;
  }
  for(const w of g.diplomacy?.wars||[])if(w.status==='active'&&(dead.has(w.from)||dead.has(w.to))){w.status='closed';w.closedAt=timeOf(g);for(const [a,b]of [[w.from,w.to],[w.to,w.from]])g.players[a].relations[b].truceUntil=Math.max(g.players[a].relations[b].truceUntil||0,w.closedAt+WAR_RULES.truceSeconds);}
  for(const o of g.diplomacy?.proposals||[])if(o.status==='pending'&&(dead.has(o.from)||dead.has(o.to)||o.kind==='jointWar'&&dead.has(o.enemy)))o.status='expired';
  for(const p of g.diplomacy?.pacts||[])if(p.status==='active'&&(dead.has(p.from)||dead.has(p.to)))p.status='ended';
  for(const a of g.diplomacy?.agendas||[])if(a.status==='voting'&&(dead.has(a.attacker)||dead.has(a.defender)&&g.cities.find(c=>c.id===a.city)?.owner!==a.attacker)){a.status='resolved';a.result='civilizationEliminated';}
  g.units=g.units.filter(u=>u.type!=='envoy'||!(dead.has(u.owner)||dead.has(u.envoy?.target)||u.envoy.purpose==='jointWar'&&dead.has(u.envoy.enemy)));
  for(const id of dead)if(g.realtime?.queues)g.realtime.queues[id]=[];
}
export function publicDiplomacy(g,view=-1){const d=g.diplomacy||{proposals:[],agendas:[]},known=id=>view<0||id===view||g.players[view]?.met.includes(id),treaties=g.players.flatMap(a=>g.players.filter(b=>b.id>a.id&&known(a.id)&&known(b.id)).flatMap(b=>{const r=a.relations[b.id],reverse=b.relations[a.id],openBorders=!!(r?.openBorders||reverse?.openBorders);return r&&(r.status!=='peace'||openBorders||truceRemaining(g,a.id,b.id)>0)?[{from:a.id,to:b.id,status:r.status,openBorders,...(openBorders&&(!r.openBorders||!reverse?.openBorders)?{visitor:r.openBorders?a.id:b.id}:{}),truceUntil:Math.max(r.truceUntil||0,b.relations[a.id]?.truceUntil||0)}]:[];}));const supplies=effectiveSupplies(g);return {rules:WAR_RULES,limits:ACTION_LIMITS,treaties,warCauses:view<0?{}:Object.fromEntries(g.players[view].met.filter(id=>g.players[id]?.alive).map(id=>[id,warCauses(g,g.players[view],g.players[id])])),wars:(d.wars||[]).filter(w=>view<0||w.from===view||w.to===view),pacts:(d.pacts||[]).filter(w=>view<0||w.from===view||w.to===view),negotiators:g.players.filter(p=>view<0||p.id===view).map(p=>{const requests=aidMissionOptions(g,p),recommended=requests.length?recommendedAidTerms(g,p):null,options=negotiationOptions(g,p,supplies);for(const budget of options.budgets)budget.blocked=envoyDispatch(g,p,budget.other,undefined,budget).reason;return {...options,aidRequests:requests.map(r=>({...r,recommended}))};}),proposals:d.proposals.filter(p=>view<0||p.from===view||p.to===view),agendas:d.agendas.filter(a=>known(a.attacker)&&known(a.defender)).map(a=>({...a,cityName:view<0||g.players[view]?.knownCities?.[a.city]||g.players[view]?.visible.includes(a.tile)?a.cityName:undefined,tile:view<0||g.players[view]?.knownCities?.[a.city]||g.players[view]?.visible.includes(a.tile)?a.tile:undefined,emergency:emergencyView(g,a,view,timeOf(g)),votes:view<0?a.votes:Object.fromEntries(Object.entries(a.votes).filter(([id])=>+id===view))}))};}
export function diplomaticSummary(g,p,other,context){const r=p.relations[other.id]||{},geo=geopoliticalPressure(g,p,other,context);return {grievances:r.grievances||0,loyaltyPressure:r.loyaltyPressure||0,loyaltyGrievances:r.loyaltyGrievances||0,...geo,discontent:clamp((r.grievances||0)+geo.borderPressure+geo.militaryPressure,0,100),warWeariness:p.warWeariness||0,peaceRemaining:peaceRemaining(g,p.id,other.id),truceRemaining:truceRemaining(g,p.id,other.id),envoyBudget:envoyBudget(g,p.id,other.id),openBorders:r.status==='alliance'||!!r.openBorders};}
// The two directional values already drive AI attitudes. Only the excess can
// justify a counterattack, and spending it never clears unrelated pressure.
export function grievanceBalance(g,player,other){
  return (g.players[player]?.relations[other]?.grievances||0)-(g.players[other]?.relations[player]?.grievances||0);
}
const causes={
  territorial:{name:'领土争端',grievances:28,reason:'已掌握民族主义，至少两座己方城市与对方已知城市相距不超过 6 格'},
  holy:{name:'宗教圣战',grievances:18,reason:'已掌握神学，对方在近 30 回合主动转化我方城市'},
  colonial:{name:'殖民战争',grievances:18,reason:'科技领先至少三个时代'},
  protectorate:{name:'保护城邦',grievances:0,reason:'对方正与我方宗主城邦交战，在受保护城邦 3 格内对其作战 +3'},
  liberation:{name:'收复与解放',grievances:0,reason:'对方占领我方或盟友的城市，收复本国原有城市免除占领期'}
};
function liberationTarget(g,p,c){
  return c.originalOwner===p.id||p.relations[c.originalOwner]?.status==='alliance';
}
function canProtect(g,s,p,enemy){
  return s.capturedBy===null&&s.met?.includes(p.id)&&s.wars.includes(enemy)&&suzerain(g,s)===p.id;
}
export function warCauses(g,p,other){
  const r=p?.relations?.[other?.id];
  if(!r||r.status!=='peace'||!p.alive||!other.alive||!p.met.includes(other.id)||
     isFriend(g,p.id,other.id)||truceRemaining(g,p.id,other.id)>0)return [];
  const options=[];
  const add=kind=>options.push({kind,...causes[kind]});
  if(g.cityStates?.states?.some(s=>canProtect(g,s,p,other.id)))add('protectorate');
  // Do not disclose lost cities or frontier changes beyond the player's map.
  if(g.cities.some(c=>c.owner===other.id&&liberationTarget(g,p,c)&&p.visible.includes(c.tile)))add('liberation');
  if(p.civics.includes('theology')&&Number.isInteger(r.convertedByTurn)&&g.turn>=r.convertedByTurn&&g.turn-r.convertedByTurn<30)add('holy');
  if(technologyEra(p)-technologyEra(other)>=3)add('colonial');
  if(p.civics.includes('nationalism')){
    const known=Object.values(p.knownCities||{}).filter(c=>c.owner===other.id&&g.map.tiles[c.tile]);
    if(known.length&&g.cities.filter(c=>c.owner===p.id&&known.some(o=>
      dist(g.map.tiles[c.tile],g.map.tiles[o.tile],g.map)<=6)).length>=2)add('territorial');
  }
  return options;
}
export function protectionTargets(g,p,enemy){
  return g.cityStates.states.filter(s=>canProtect(g,s,p,enemy)).map(s=>s.id);
}
export function protectorateBonus(g,p,enemy,t,viewer){
  const r=p?.relations?.[enemy];
  if(r?.status!=='war'||r.warKind!=='protectorate'||r.aggressor!==p.id)return 0;
  const targets=campaignFor(g,p.id,enemy)?.protectedStates;
  return targets?.length&&g.cityStates.states.some(s=>targets.includes(s.id)&&
    (viewer==null||viewer<0||s.met.includes(viewer))&&dist(t,g.map.tiles[s.tile],g.map)<=3&&canProtect(g,s,p,enemy))?3:0;
}
export function changeGrievances(g,victim,against,amount){const r=g.players[victim]?.relations[against];if(r)r.grievances=clamp((r.grievances||0)+amount,0,200);}
export function cityAttacked(g,attacker,city,emit,{nuclear=false}={}){
  const defender=city.owner,r=g.players[attacker]?.relations[defender];if(attacker<0||!r)return;
  g.players[defender].relations[attacker].lastInvasionAt=timeOf(g);
  const time=timeOf(g),d=g.diplomacy,key=attacker+':'+city.id;d.cityIncidents??={};
  // A nuclear escalation can upgrade an existing ballot, even on a second hit.
  if(nuclear){
    const current=d.agendas.find(a=>a.attacker===attacker&&a.defender===defender&&a.status==='voting'&&a.reason!=='stateLiberation');
    if(current)Object.assign(current,{city:city.id,cityName:city.name,tile:city.tile,reason:'nuclear'});
  }
  if(time-(d.cityIncidents[key]??-Infinity)<400&&!nuclear)return;
  d.cityIncidents[key]=time;
  for(const [id,at]of Object.entries(d.cityIncidents))if(time-at>2400)delete d.cityIncidents[id];
  if(!nuclear&&r.warKind==='liberation'&&r.aggressor===attacker&&liberationTarget(g,g.players[attacker],city))return;
  if(!nuclear&&r.aggressor===defender&&!city.isCapital&&grievanceBalance(g,attacker,defender)>=25){
    changeGrievances(g,attacker,defender,-25);
    emit(g,'diplomacy',`反击抵扣 25 点不满，${city.name} 未引发联合谴责。`,attacker,null,[defender]);
    return;
  }
  for(const p of g.players)if(p.alive&&p.id!==attacker&&(p.id===defender||p.met.includes(attacker)&&p.met.includes(defender))){const allied=p.relations[defender]?.status==='alliance';changeGrievances(g,p.id,attacker,p.id===defender?25:allied?45:25);if(p.id!==defender)p.relations[attacker].condemnedUntil=time+800;}
  const started=!diplomaticMission(g,attacker,defender);
  if(started)recordAgenda(d,{city:city.id,cityName:city.name,tile:city.tile,attacker,defender,reason:nuclear?'nuclear':'cityAttack'},time);
  emit(g,'diplomacy',`${g.players[attacker].short} 攻打 ${city.name}，引发谴责。${started?'联合援助会议已召开。':''}`,attacker,null,[defender,...g.players.filter(p=>p.knownCities?.[city.id]&&p.met.includes(attacker)&&p.met.includes(defender)).map(p=>p.id)]);
}
export function beginWar(g,p,other,emit,{defensive=false,kind='standard'}={}){
  initializeWarfare(g);const time=timeOf(g),a=p.relations[other.id],b=other.relations[p.id],remaining=truceRemaining(g,p.id,other.id);
  if(remaining>0)throw new Error(`双方处于停战保护期，还需 ${Math.ceil(remaining/20)} 周期（${Math.ceil(remaining)} 游戏秒）。`);
  if(isFriend(g,p.id,other.id))throw Error('友谊有效期内不能宣战。');
  if(!a||a.status!=='peace'||b?.status!=='peace'||!p.met.includes(other.id))throw new Error('此国当前不能宣战。');
  if(kind==='colonial'&&technologyEra(p)-technologyEra(other)<3)throw Error('殖民战争需要领先对方至少三个科技时代。');
  const cause=Object.hasOwn(causes,kind)?causes[kind]:null;
  if(kind!=='standard'&&kind!=='religious'&&(!cause||!warCauses(g,p,other).some(c=>c.kind===kind)))throw Error('宣战理由不成立。');
  if(kind==='religious'&&(!affiliationStatus(g,p)?.canRevolt||p.religionParent!==other.id))throw Error('宗教战争需要支派信徒超过母宗，且双方都未进入现代。');
  const campaign=startCampaign(g,p.id,other.id);
  // Capture the actual targets before allied states join the war.
  if(kind==='protectorate')campaign.protectedStates=protectionTargets(g,p,other.id);
  for(const r of [a,b]){r.status='war';r.since=g.turn;r.warStartedAt=time;r.openBorders=false;delete r.tradeBorderUntil;r.aggressor=defensive?other.id:p.id;}expirePacts(g);
  for(const r of [a,b])r.warKind=kind;
  if(!defensive){
    const penalty=cause?.grievances??35;
    changeGrievances(g,other.id,p.id,penalty);
    if(penalty)for(const o of g.players)if(o.id!==p.id&&o.id!==other.id&&o.alive&&o.met.includes(p.id)&&o.met.includes(other.id))changeGrievances(g,o.id,p.id,Math.ceil(penalty*6/35));
  }
  if(!defensive&&a.betrayalUntil>g.turn&&kind==='standard'){
    const capital=g.cities.find(c=>c.owner===other.id&&c.id===other.capital);
    if(capital&&!diplomaticMission(g,p.id,other.id)){
      recordAgenda(g.diplomacy,{attacker:p.id,defender:other.id,city:capital.id,cityName:capital.name,tile:capital.tile,reason:'betrayal'},time);
      emit(g,'diplomacy',p.short+' 破盟后向旧盟友宣战，国际援助会议已召开。',other.id,null,[p.id]);
    }
  }
  for(const side of [a,b]){delete side.betrayalUntil;side.delegation=0;side.embassy=0;delete side.declaration;}
  removeTradeRoutes(g,r=>{const a=g.cities.find(c=>c.id===r.from),b=g.cities.find(c=>c.id===r.to);return a&&b&&((a.owner===p.id&&b.owner===other.id)||(a.owner===other.id&&b.owner===p.id));});
  for(const s of g.cityStates?.states||[]){if(s.capturedBy!==null)continue;const lord=suzerain(g,s);if(lord===p.id&&!s.wars.includes(other.id))s.wars.push(other.id);else if(lord===other.id&&!s.wars.includes(p.id))s.wars.push(p.id);}
  for(const o of [p,other])o.planRevision=(o.planRevision||0)+1;
  if(!defensive)epochHooks.fire?.(g,p.id,'warDeclared',{player:other.id});epochHooks.fire?.(g,other.id,'warReceived',{player:p.id});
  emit(g,'diplomacy',`${p.short} ${defensive?'决定援助受侵略国，向':'向'} ${other.short} ${cause?'宣布'+cause.name:'宣战'}。`,null,null,null,[p.id,other.id]);return true;
}
function settlePeace(g,a,b,emit){
  if(peaceRemaining(g,a,b)>0||!war(g,a,b))return false;
  for(const [x,y]of [[a,b],[b,a]]){const p=g.players[x],r=p.relations[y];if(r.lastInvasionAt!==undefined&&r.lastInvasionAt>=(r.warStartedAt||0))p.defensePreparationUntil=Math.max(p.defensePreparationUntil||0,timeOf(g)+400);}
  for(const [x,y]of [[a,b],[b,a]]){const r=g.players[x].relations[y];Object.assign(r,{status:'peace',since:g.turn,openBorders:false,truceUntil:Math.max(r.truceUntil||0,timeOf(g)+WAR_RULES.truceSeconds)});r.grievances=Math.max(0,r.grievances-10);g.players[x].planRevision++;}
  for(const s of g.cityStates?.states||[]){if(s.capturedBy!==null)continue;const lord=suzerain(g,s);if(lord===a)s.wars=s.wars.filter(id=>id!==b);else if(lord===b)s.wars=s.wars.filter(id=>id!==a);}
  const campaign=campaignFor(g,a,b);if(campaign){campaign.status='closed';campaign.closedAt=timeOf(g);}for(const offer of g.diplomacy.proposals)if(offer.status==='pending'&&[a,b].includes(offer.from)&&[a,b].includes(offer.to))offer.status='expired';
  allowBorderExit(g,a,b);allowBorderExit(g,b,a);
  g.units=g.units.filter(u=>u.type!=='envoy'||!((u.owner===a&&u.envoy.target===b)||(u.owner===b&&u.envoy.target===a)));
  epochHooks.fire?.(g,a,'peace',{player:b});epochHooks.fire?.(g,b,'peace',{player:a});
  const remaining=truceRemaining(g,a,b);emit(g,'diplomacy',`${g.players[a].short} 与 ${g.players[b].short} 达成和约，双方 ${Math.ceil(remaining/20)} 周期（${Math.ceil(remaining)} 游戏秒）内不得再次宣战或攻击。`,null,null,null,[a,b]);return true;
}
export function propose(g,p,to,kind,emit,details={}){
  initializeWarfare(g);const d=g.diplomacy,time=timeOf(g);
  if(kind==='jointWar'&&(!jointWarAllowed(g,p.id,to,details.enemy,details.warId)||!g.units.some(u=>u.id===details.envoy&&u.owner===p.id&&u.envoy?.purpose==='jointWar'&&u.envoy.enemy===details.enemy&&u.envoy.warId===details.warId&&u.envoy.state==='arrived'&&u.envoy.target===to)))throw Error('求援须由有效的来使抵达首都后提出。');
  if(kind==='alliance'&&(p.ageEffects?.corsair||g.players[to]?.ageEffects?.corsair))throw Error('私掠许可证生效期间不能结盟。');
  if(kind==='alliance'&&[p,g.players[to]].some(o=>!o||Object.values(o.relations).filter(r=>r.status==='alliance').length>=5))throw Error('联盟上限为五个文明。');
  if(d.proposals.some(x=>x.from===p.id&&x.to===to&&x.kind===kind&&x.status==='pending'))throw new Error('已有同类提议等待答复。');
  const proposal={id:d.nextId++,from:p.id,to,kind,createdAt:time,expiresAt:time+(details.envoy?peaceRemaining(g,p.id,to)+PEACE_RULES.proposalSeconds:WAR_RULES.proposalSeconds),status:'pending',...(kind==='jointWar'?{enemy:details.enemy}:{}),...(details.envoy?{envoy:details.envoy,warId:details.warId,terms:normalizeTerms(details.terms),cityNames:(details.terms?.cities||[]).map(id=>({id,name:g.cities.find(c=>c.id===id)?.name||'城池'}))}:{})};d.proposals.push(proposal);d.proposals=d.proposals.slice(-64);emit(g,'diplomacy',`${p.short} 向 ${g.players[to].short} 提议${{peace:'和谈',alliance:'联盟',openBorders:'相互开放边界',jointWar:'联合对敌'}[kind]}。`,p.id);return proposal;
}
function enforceAllianceCap(g){
  if(!g.players.some(p=>Object.values(p.relations).filter(r=>r.status==='alliance').length>5))return;
  // Keep the strongest established bilateral bonds. Excess old alliances become
  // peace with exit permission and a grace period, never an immediate war.
  const edges=[];for(const a of g.players)for(const b of g.players)if(b.id>a.id&&a.relations[b.id]?.status==='alliance')edges.push({a,b,cost:(a.relations[b.id].grievances||0)+(b.relations[a.id]?.grievances||0)});
  edges.sort((x,y)=>x.cost-y.cost||x.a.id-y.a.id||x.b.id-y.b.id);const count=new Map();let removed=0;
  for(const {a,b}of edges){if((count.get(a.id)||0)<5&&(count.get(b.id)||0)<5){count.set(a.id,(count.get(a.id)||0)+1);count.set(b.id,(count.get(b.id)||0)+1);continue;}
    for(const [p,q]of [[a,b],[b,a]])Object.assign(p.relations[q.id],{status:'peace',openBorders:false,since:g.turn,truceUntil:Math.max(p.relations[q.id].truceUntil||0,timeOf(g)+WAR_RULES.allianceBreakSeconds)});
    allowBorderExit(g,a.id,b.id);allowBorderExit(g,b.id,a.id);a.planRevision=(a.planRevision||0)+1;b.planRevision=(b.planRevision||0)+1;removed++;
  }
  g.diplomacy.allianceAdjustment={turn:g.turn,removed};
}
export function jointWarAllowed(g,from,to,enemy,warId){
 const a=g.players[from],b=g.players[to],e=g.players[enemy],campaign=campaignFor(g,from,enemy);
 return !!(a?.alive&&b?.alive&&e?.alive&&new Set([from,to,enemy]).size===3&&a.met.includes(to)&&a.met.includes(enemy)&&b.met.includes(enemy)&&war(g,from,enemy)&&campaign&&(warId===undefined||campaign.id===warId)&&['peace','alliance'].includes(a.relations[to]?.status)&&['peace','alliance'].includes(b.relations[from]?.status)&&b.relations[enemy]?.status==='peace'&&e.relations[to]?.status==='peace'&&truceRemaining(g,to,enemy)===0&&!isFriend(g,to,enemy));
}
export function envoyDestination(g,viewer,targetId){
  const other=g.players[targetId];if(!other?.alive)return null;
  const primary=other.capital!==null&&g.cities.find(c=>c.id===other.capital&&c.owner===targetId);
  if(primary&&(!viewer||viewer.knownCities?.[primary.id]))return primary;
  return g.cities.filter(c=>c.owner===targetId&&(!viewer||viewer.knownCities?.[c.id])).sort((a,b)=>b.population-a.population||a.id-b.id)[0]||null;
}
// Quotes, AI candidates and actual launches use the same eligibility and spawn test.
// Keep the deadline separate so a real-time client can count down between snapshots.
export function envoyDispatch(g,p,target,enemy,budget=envoyBudget(g,p.id,enemy??target)){
 const joint=enemy!==undefined;
 if(!budget.warId||!g.players[target]?.alive||!p.met.includes(target)||!(joint?jointWarAllowed(g,p.id,target,enemy,budget.warId):war(g,p.id,target)))return {reason:joint?'求援对象须认识敌国、未参战且不受友谊或停战保护。':'只能向当前交战的文明派遣议和来使。'};
 if(p.gold<10)return {reason:'派遣来使需要 10 金币。'};
 if(g.units.some(u=>u.owner===p.id&&u.type==='envoy'&&u.envoy.target===target))return {reason:'已派来使前往该国，可先召回。'};
 const home=envoyDestination(g,null,p.id),capital=envoyDestination(g,p,target);
 if(!home||!capital)return {reason:'双方须有城池，且至少发现一座对方城市。'};
 const spawn=[g.map.tiles[home.tile],...neighbors(g.map,g.map.tiles[home.tile])].find(t=>!isWater(t)&&t.owner===p.id&&deploymentFree(g,t.id,{owner:p.id,type:'envoy'}));
 if(!spawn)return {reason:'首都附近无来使部署位置。请腾出市中心或相邻的本国陆地。'};
 return {capital,spawn,reason:null};
}
export function aidMissionOptions(g,p){
 const requests=[];
 for(const enemy of p.met.filter(id=>p.relations[id]?.status==='war')){
  const budget=envoyBudget(g,p.id,enemy);if(budget.cooldown>0||p.gold<10)continue;
  for(const to of p.met)if(!envoyDispatch(g,p,to,enemy,budget).reason&&!g.diplomacy.proposals.some(o=>o.from===p.id&&o.to===to&&o.kind==='jointWar'&&o.enemy===enemy&&o.status==='pending'))requests.push({to,enemy,...budget});
 }
 return requests;
}
export function jointWarAssessment(g,p,offer,finance){
 const reject=reason=>({accept:false,score:-1000,compensation:0,reason});
 if(offer.to!==p.id||!jointWarAllowed(g,offer.from,p.id,offer.enemy,offer.warId))return reject('联盟、停战保护或原战争状态阻止参战。');
 let terms;try{terms=validateTerms(g,offer,{accept:true});if(terms.mode!=='concession')throw Error();}catch{return reject('目前无法兑现求援报价。');}
 const enemy=g.players[offer.enemy],sender=g.players[offer.from],own=g.units.filter(u=>u.owner===p.id&&u.hp>0&&!UNITS[u.type].civilian),cities=g.cities.filter(c=>c.owner===p.id),wars=Object.values(p.relations).filter(r=>r.status==='war').length;
 const ready=own.length?own.reduce((n,u)=>n+u.hp,0)/(own.length*100):0,balance=strategicBalance(g,p,enemy),partner=strategicBalance(g,p,sender),coalition=(balance.ourPower+partner.estimatedPower*.7+10)/(balance.estimatedPower+10);
 const known=Object.values(p.knownCities||{}).filter(c=>c.owner===enemy.id),distance=known.length&&cities.length?Math.min(...known.flatMap(k=>cities.map(c=>dist(g.map.tiles[k.tile],g.map.tiles[c.tile],g.map)))):99;
 const bill=finance?.projectedUpkeep??committedMilitaryUpkeep(g,p),cash=p.gold+terms.gold,reserve=Math.max(40,bill*3+(p.militaryArrears||0)),deficit=finance?Math.max(0,bill-finance.grossGold):bill*.5;
 if(own.length<3||ready<.55||wars>=2||(p.warWeariness||0)>=48||coalition<.8||distance>40)return reject('兵力、战线距离或国内战争压力不足以承担新的战争。');
 if((p.militaryArrears||0)>.01||cash<reserve+deficit*4)return reject('补偿仍不足以维持本国军费与作战储备。');
 const supplies=effectiveSupplies(g)[p.id],pressure=stockRules(g)?stockPressure(g,p,supplies):null;
 const stratVal=RESOURCES[terms.resource]?.category==='strategic'&&pressure?Math.round(12+Math.min(28,(pressure[terms.resource]||0)*.32)):supplies[terms.resource]?10:RESOURCES[terms.resource]?.category==='strategic'?24:RESOURCES[terms.resource]?.category==='luxury'?22:14;
 const resourceValue=terms.resourceAmount*stratVal*terms.durationTurns/20;
 const cityValue=terms.cities.length*55,tradeValue=terms.tradeShare*.7,compensation=Math.min(150,35*Math.log1p(terms.gold/Math.max(40,bill*3))+resourceValue+cityValue+tradeValue);
 const score=10+(p.relations[sender.id]?.status==='alliance'?28:0)+Math.min(32,(p.relations[enemy.id]?.grievances||0)*.35)+clamp(Math.log2(coalition)*28,-20,40)+compensation-Math.min(30,distance*.6)-(p.warWeariness||0)*1.2-wars*24-(p.strategy==='science'?12:0);
 return {accept:score>=30,score:Math.round(score),compensation:Math.round(compensation),powerRatio:Number(coalition.toFixed(2)),distance,reason:score>=30?'补偿、共同敌人和可见战力足以承担联合战争。':'补偿不足以弥补新战线与军费风险。'};
}
function missionValid(g,offer){if(!offer.envoy)return true;const u=g.units.find(u=>u.id===offer.envoy),c=g.cities.find(c=>c.id===u?.envoy?.capital);return u?.type==='envoy'&&u.owner===offer.from&&u.envoy?.target===offer.to&&u.envoy.state==='arrived'&&c?.owner===offer.to&&u.tile===c.tile&&(offer.kind!=='jointWar'||u.envoy.purpose==='jointWar'&&u.envoy.enemy===offer.enemy&&u.envoy.warId===offer.warId&&jointWarAllowed(g,offer.from,offer.to,offer.enemy,offer.warId));}
function agreementAllowed(g,offer){const a=g.players[offer.from],b=g.players[offer.to],r=a?.relations[b?.id];if(offer.kind==='jointWar')return missionValid(g,offer)&&jointWarAllowed(g,offer.from,offer.to,offer.enemy,offer.warId);if(offer.kind==='alliance'&&([a,b].some(p=>p?.ageEffects?.corsair||Object.values(p.relations).filter(r=>r.status==='alliance').length>=5)))return false;return a?.alive&&b?.alive&&missionValid(g,offer)&&(offer.kind==='peace'?r?.status==='war'&&peaceRemaining(g,a.id,b.id)===0:r?.status==='peace'&&(offer.kind!=='alliance'||a.civics.includes('civilservice')&&b.civics.includes('civilservice')));}
export function answerProposal(g,p,id,accept,emit){const offer=g.diplomacy?.proposals.find(o=>o.id===id&&o.to===p.id&&o.status==='pending');if(!offer||offer.expiresAt<timeOf(g))throw new Error('外交提议已失效。');if(accept&&!agreementAllowed(g,offer))throw new Error('尚未满足和谈或条约条件。');if(accept&&offer.terms)validateTerms(g,offer,{accept:true});offer.status=accept?'accepted':'rejected';offer.answeredAt=timeOf(g);
  if(accept){if(offer.kind==='jointWar'){beginWar(g,p,g.players[offer.enemy],emit,{defensive:g.players[offer.enemy].relations[offer.from]?.aggressor===offer.enemy});fulfillTerms(g,offer);g.units=g.units.filter(u=>u.id!==offer.envoy);g.players[offer.from].planRevision++;}else if(offer.kind==='peace'){if(offer.terms)fulfillTerms(g,offer);settlePeace(g,offer.from,offer.to,emit);}else for(const [x,y]of [[offer.from,offer.to],[offer.to,offer.from]]){const r=g.players[x].relations[y];r.openBorders=true;if(offer.kind==='openBorders')delete r.tradeBorderUntil;if(offer.kind==='alliance'){r.status='alliance';r.since=g.turn;ageRecord(g,g.players[x],['alliance'],`alliance:${y}`);}r.grievances=Math.max(0,r.grievances-8);g.players[x].planRevision++;}}
  if(!accept&&offer.envoy)g.units=g.units.filter(u=>u.id!==offer.envoy);
  emit(g,'diplomacy',`${p.short} ${accept?'接受':'拒绝'}了 ${g.players[offer.from].short} 的${{peace:'和谈',alliance:'联盟',openBorders:'开放边界',jointWar:'联合战争'}[offer.kind]}提议。`,null,null,null,[p.id,offer.from]);
}
export function sendEnvoy(g,p,target,addUnit,emit,input,enemy){
  initializeWarfare(g);
  const joint=enemy!==undefined,opponent=joint?enemy:target,other=g.players[target],time=timeOf(g),budget=envoyBudget(g,p.id,opponent);
  if(budget.cooldown>0)throw Error('本方来使冷却中，还需 '+(g.settings?.playMode==='turns'?Math.ceil(budget.cooldown/20)+' 回合':Math.ceil(budget.cooldown)+' 游戏秒')+'。');
  const {reason,capital,spawn}=envoyDispatch(g,p,target,enemy,budget);
  if(reason)throw Error(reason);
  const terms=validateTerms(g,{from:p.id,to:target,...(joint?{kind:'jointWar'}:{}),terms:input??(joint?recommendedAidTerms(g,p):recommendedTerms(g,p,target))});
  const u=addUnit(g,p.id,'envoy',spawn.id);u.envoy={target,capital:capital.id,protected:true,state:'travelling',sentAt:time,warId:budget.warId,terms,...(joint?{purpose:'jointWar',enemy}:{})};const campaign=campaignFor(g,p.id,opponent);campaign.uses++;campaign.nextEnvoyAt[p.id]=time+WAR_RULES.envoyCooldown;p.gold-=10;emit(g,'diplomacy',`${p.short} 派遣金光来使前往 ${other.short} 首都${joint?'请求联合攻打 '+g.players[enemy].short:'和谈'}。`,p.id,spawn.id);return u;
}
function proposeEnvoy(g,u,emit){const e=u.envoy,joint=e.purpose==='jointWar';if(joint?jointWarAllowed(g,u.owner,e.target,e.enemy,e.warId):war(g,u.owner,e.target))e.proposal=propose(g,g.players[u.owner],e.target,joint?'jointWar':'peace',emit,{envoy:u.id,warId:e.warId,terms:e.terms??normalizeTerms(),...(joint?{enemy:e.enemy}:{})}).id;}
export function envoyArrival(g,u,emit){if(u.type!=='envoy'||!u.envoy?.protected)return;const c=g.cities.find(c=>c.id===u.envoy.capital);if(!c||c.owner!==u.envoy.target||u.envoy.purpose==='jointWar'&&!jointWarAllowed(g,u.owner,u.envoy.target,u.envoy.enemy,u.envoy.warId)){u.envoy.protected=false;u.envoy.state='cancelled';return;}if(u.tile!==c.tile)return;u.envoy.protected=false;u.envoy.state='arrived';u.envoy.arrivedAt=timeOf(g);if(!canEnterTerritory(g,u,g.map.tiles[u.tile]))u.borderExitOwner=u.envoy.target;try{proposeEnvoy(g,u,emit);}catch{}emit(g,'diplomacy',`${g.players[u.owner].short} 的来使已抵达 ${c.name}，金光保护结束。`,null,c.tile,null,[u.owner,c.owner]);}
export function envoyKilled(g,u,killer,emit){if(u.type!=='envoy')return;const offer=g.diplomacy?.proposals.find(o=>o.envoy===u.id&&o.status==='pending');if(offer){offer.status='expired';offer.reason='envoyKilled';}changeGrievances(g,u.owner,killer,80);for(const p of g.players)if(p.alive&&p.id!==killer&&p.id!==u.owner&&p.met.includes(killer))changeGrievances(g,p.id,killer,12);emit(g,'diplomacy',`${g.players[u.owner].short} 的来使遭 ${g.players[killer]?.short||'蛮族'} 杀害，不满度大幅增加。`,null,u.tile,null,[u.owner,killer]);}
function recordAgenda(d,details,time){
 d.agendas.push({id:d.nextId++,...details,status:'voting',createdAt:time,endsAt:time+WAR_RULES.agendaSeconds,votes:{}});
 // Never evict a mission that still has a deadline because unrelated wars open ballots.
 while(d.agendas.length>52){const i=d.agendas.findIndex(a=>a.status==='resolved'&&a.emergency?.status!=='active');d.agendas.splice(i>=0?i:d.agendas.length-1,1);}
}
function diplomaticMission(g,attacker,defender){
 return g.diplomacy.agendas.find(a=>a.reason!=='stateLiberation'&&a.attacker===attacker&&a.defender===defender&&(a.status==='voting'||a.emergency?.status==='active'));
}
export function stateLiberationAgenda(g,attacker,defender,city,emit){
 if(defender==null||attacker===defender||!g.players[defender]?.alive||!g.players[defender].met.includes(attacker))return;
 const time=timeOf(g),d=g.diplomacy;
 if(d.agendas.some(a=>a.reason==='stateLiberation'&&a.tile===city.tile&&(a.status==='voting'||a.emergency?.status==='active'||time-a.createdAt<600)))return;
 recordAgenda(d,{city:city.id,cityName:city.name,tile:city.tile,attacker,defender,reason:'stateLiberation'},time);
 emit(g,'diplomacy',city.name+' 遭到吞并，原宗主国呼吁解放城邦。',defender,city.tile,[attacker]);
}
export function capitalAgenda(g,attacker,defender,city,emit){
 const aggressor=g.players[attacker]?.relations[defender]?.aggressor;
 if(!city.isCapital||city.originalOwner!==defender||aggressor!==undefined&&aggressor!==attacker)return;
 initializeWarfare(g);
 const same=diplomaticMission(g,attacker,defender);
 if(same){if(same.status==='voting'&&same.reason==='cityAttack')Object.assign(same,{city:city.id,cityName:city.name,tile:city.tile,reason:'capital'});return;}
 recordAgenda(g.diplomacy,{city:city.id,cityName:city.name,tile:city.tile,attacker,defender,reason:'capital'},timeOf(g));
 for(const p of g.players)if(p.id!==attacker&&p.id!==defender&&p.met.includes(attacker)&&p.met.includes(defender))changeGrievances(g,p.id,attacker,10);
 emit(g,'diplomacy',`${g.players[defender].short} 的首都被占领，国际援助议程已启动。`,attacker,null,[defender,...g.players.filter(p=>p.knownCities?.[city.id]&&p.met.includes(attacker)&&p.met.includes(defender)).map(p=>p.id)]);
}
export function aidAssessment(g,p,a){
  const own=g.units.filter(u=>u.owner===p.id&&!UNITS[u.type].civilian),cities=g.cities.filter(c=>c.owner===p.id),known=Object.values(p.knownCities||{}).filter(c=>c.owner===a.attacker||c.owner===a.defender),distance=known.length&&cities.length?Math.min(...known.flatMap(k=>cities.map(c=>dist(g.map.tiles[k.tile],g.map.tiles[c.tile],g.map)))):60;
  const ready=own.length?own.reduce((n,u)=>n+u.hp,0)/(own.length*100):0,domestic=clamp(50-(p.warWeariness||0)-cities.filter(c=>c.loyalty<60).length*10,0,100),wars=Object.values(p.relations).filter(r=>r.status==='war').length;
  const alliance=p.relations[a.defender]?.status==='alliance',hostility=p.relations[a.attacker]?.grievances||0;
  const score=(alliance?38:0)+Math.max(0,22-distance*1.3)+Math.min(25,hostility*.35)+domestic*.35+ready*20-wars*25-(own.length<4?35:0)-(p.gold<40?20:0)-(p.strategy==='domination'?5:0);
  return {score:Math.round(score),readiness:Math.round(ready*100),domestic,distance,choice:score>=70&&ready>.55&&own.length>=4?'join':score>=32&&p.gold>=30?'aid':'observe'};
}
export function voteAid(g,p,id,choice,emit){const a=g.diplomacy?.agendas.find(a=>a.id===id&&a.status==='voting');if(!a||timeOf(g)>=a.endsAt||p.id===a.attacker||p.id===a.defender||!['join','aid','observe'].includes(choice)||a.votes[p.id])throw new Error('议程或选择不可用。');if(!p.met.includes(a.attacker)||!p.met.includes(a.defender))throw new Error('尚未认识议程中的文明。');if(choice==='aid'&&(p.gold<30||!g.players[a.defender].alive))throw new Error('经济援助需要存续受援国与 30 金币。');if(choice==='join'&&(p.relations[a.attacker].status!=='peace'||truceRemaining(g,p.id,a.attacker)>0||isFriend(g,p.id,a.attacker)))throw new Error('联盟、友谊、现有战争或停战保护阻止参战。');a.votes[p.id]={choice,...aidAssessment(g,p,a),choice};emit(g,'diplomacy',`${p.short} 对援助议程作出了${{join:'军事干预',aid:'经济援助',observe:'观望'}[choice]}决定。`,p.id);}
export function diplomacyTurn(g,emit,{finance}={}){
  initializeWarfare(g);expirePacts(g);const time=timeOf(g);
  // Relations use remembered borders and visible troops, never hidden opponent armies.
  for(const p of g.players){if(!p.alive)continue;const context=geopoliticalContext(g,p,{cached:true});
    const fighting=Object.values(p.relations).some(r=>r.status==='war');p.warWeariness=clamp((p.warWeariness||0)+(fighting?1.5*(p.ageEffects?.arms&&Object.values(p.relations).some(r=>r.status==='war'&&r.aggressor===p.id)?.5:1)*(1-heritageWarWearinessReduction(g,p)):-3),0,65);
    for(const id of p.met){const r=p.relations[id];if(!r||!g.players[id]?.alive)continue;const geo=geopoliticalPressure(g,p,g.players[id],context);r.borderPressure=geo.borderPressure;r.militaryPressure=geo.militaryPressure;
      r.sharedEdges=geo.sharedEdges;r.cityProximity=geo.cityProximity;
      const trade=g.routes.some(route=>route.owner===p.id&&g.cities.some(c=>c.id===route.to&&c.owner===id)),tension=r.borderPressure+r.militaryPressure;
      const growth=r.status==='war'?0:clamp((tension-12)*.07,0,3.5),recovery=(r.status==='alliance'?.4:.25)+(trade?.65:0);
      r.grievances=clamp(r.grievances+growth-recovery,0,200);
    }
  }
  for(const u of g.units.filter(u=>u.type==='envoy')){const e=u.envoy;if(e.purpose==='jointWar'&&!jointWarAllowed(g,u.owner,e.target,e.enemy,e.warId)){e.protected=false;e.state='cancelled';}if(e.protected)envoyArrival(g,u,emit);if(e.state==='arrived'&&!e.proposal){try{proposeEnvoy(g,u,emit);}catch{}}}
  g.units=g.units.filter(u=>u.type!=='envoy'||u.envoy.state!=='cancelled');
  for(const offer of g.diplomacy.proposals){if(offer.status!=='pending')continue;if(offer.expiresAt<time||!missionValid(g,offer)){offer.status='expired';offer.reason=offer.expiresAt<time?'timeout':'missionLost';if(offer.envoy)g.units=g.units.filter(u=>u.id!==offer.envoy);continue;}const p=g.players[offer.to],r=p.relations[offer.from];if(p.manual||!agreementAllowed(g,offer))continue;
    const assessment=offer.kind==='peace'?peaceAssessment(g,p,offer):offer.kind==='jointWar'?jointWarAssessment(g,p,offer,finance?.(p)):null;
    const ruleDecision=assessment?assessment.accept:(r.grievances+r.borderPressure+r.militaryPressure<=(offer.kind==='alliance'?35:55)&&!Object.values(p.relations).some(r=>r.status==='war'));
    const attitudeDecision=proposalAcceptance(g,p,offer,assessment),accept=attitudeDecision===null?ruleDecision:attitudeDecision;
    if(assessment)offer.decisionReason=assessment.reason;answerProposal(g,p,offer.id,accept,emit);
  }
  settleTimedEmergencies(g,time,emit);
  for(const a of g.diplomacy.agendas){
    if(a.status!=='voting')continue;
    const city=g.cities.find(c=>c.id===a.city),defender=g.players[a.defender],attacker=g.players[a.attacker];
    const defense=['cityAttack','betrayal','nuclear'].includes(a.reason);
    if(!city||!attacker.alive||(defense?city.owner!==attacker.id&&(!defender.alive||attacker.relations[a.defender]?.status!=='war'):city.owner!==attacker.id)){a.status='resolved';a.result='noLongerOccupied';continue;}
    for(const p of g.players)if(p.alive&&!p.manual&&p.id!==a.attacker&&p.id!==a.defender&&!a.votes[p.id]&&p.met.includes(a.attacker)&&p.met.includes(a.defender)&&time<a.endsAt){
      let choice=aidAssessment(g,p,a).choice;
      if(choice==='join'&&(p.relations[a.attacker].status!=='peace'||truceRemaining(g,p.id,a.attacker)>0||isFriend(g,p.id,a.attacker)))choice=defender.alive&&p.gold>=30?'aid':'observe';
      if(choice==='aid'&&!defender.alive)choice='observe';
      voteAid(g,p,a.id,choice,emit);
    }
    if(time<a.endsAt)continue;
    a.status='resolved';
    for(const [id,vote]of Object.entries(a.votes)){
      const p=g.players[id];if(!p.alive)continue;
      if(vote.choice==='aid'&&defender.alive&&p.gold>=30){
        const amount=Math.min(150,Math.max(30,Math.floor(p.gold*.12)));p.gold-=amount;defender.gold+=amount;vote.deliveredGold=amount;vote.result='delivered';
        const resource=['iron','horses','oil'].find(key=>lendableSupply(g,p.id,key)>1);
        if(resource&&g.diplomacy.pacts.length<64){g.diplomacy.pacts.push({id:g.diplomacy.nextId++,from:p.id,to:a.defender,resource,resourceAmount:1,tradeShare:0,surrender:false,status:'active',startsAt:time,endsAt:time+400});vote.deliveredResource=resource;}
      }
      if(vote.choice==='join')try{beginWar(g,p,attacker,emit,{defensive:true});vote.result='joined';}catch{vote.result='blocked';}
    }
    openTimedEmergency(g,a,time,emit);
    emit(g,'diplomacy','国际援助议程表态结束。',a.defender,null,Object.keys(a.votes).map(Number));
  }
}
export function fortressLimit(p){return 5+3*Math.max(0,...p.techs.map(k=>TECHS[k]?.era||0),...p.civics.map(k=>CIVICS[k]?.era||0));}
export function fortressStatus(g,p){const destroyed=p.fortsDestroyed||0;return {used:g.map.tiles.filter(t=>t.fort?.owner===p.id&&t.fort.hp>0).length,limit:fortressLimit(p),destroyed,goldCost:Math.ceil(45*(1+destroyed*.3)),seconds:Math.min(172,12+destroyed*4)};}
export function fortConstructionSeconds(g,p,u){const tile=g.map.tiles[u.tile],city=g.cities.find(c=>c.id===tile.territoryCity&&c.owner===p.id),multiplier=u.type==='builder'&&city?Math.min(1,...city.buildings.filter(k=>buildingOperational(g,city,k,BUILDINGS)).map(k=>BUILDINGS[k]?.fortConstructionMultiplier||1)):1;return fortressStatus(g,p).seconds*multiplier;}
export function canBuildFort(g,p,u,t){if(u.type!=='builder'&&!UNITS[u.type]?.engineer||u.charges<=0||!p.techs.includes('masonry')||t.owner!==p.id||isWater(t)||t.terrain==='mountain'||t.cityId!==null||t.district||t.improvement||t.fort||t.naturalWonder)return false;const status=fortressStatus(g,p);return status.used<status.limit&&p.gold>=status.goldCost;}
export function fortressZone(g,t,owner){for(let dy=-1;dy<=1;dy++)for(let dx=-1;dx<=1;dx++){const row=t.row+dy,col=g.map.wrapX?(t.col+dx+g.map.width)%g.map.width:t.col+dx;if(row<0||row>=g.map.height||col<0||col>=g.map.width)continue;const f=g.map.tiles[row*g.map.width+col];if(f?.fort?.owner===owner&&f.fort.hp>0)return true;}return false;}
export function roadMultiplier(g,p,u,from,to){if(from.road&&to.road&&from.railroad&&to.railroad&&!from.roadPillaged&&!to.roadPillaged)return .25;if(!from.road||!to.road||from.roadPillaged||to.roadPillaged)return 1;return fortressZone(g,to,p?.id??u.owner)?.35:.6;}
export const DEPOT_COST=35;
export function depotSite(t,owner){
  return !!t&&!t.hidden&&(t.owner===owner||t.owner==null)&&!isWater(t)&&t.terrain!=='mountain'&&
    t.cityId==null&&!t.cityState&&!t.cityStateTerritory&&!t.district&&!t.fort&&!t.camp&&!t.village&&
    !t.naturalWonder&&!t.improvement&&!t.depot&&!t.roadPillaged&&canBuildTransportOn(t);
}
// A field depot is a roadside structure. Permanent development replaces it.
// When a border crosses it, the new territorial owner inherits the road and store.
export function reconcileDepot(g,t){
  if(t.cityId!=null||t.district||t.fort||t.improvement||t.camp||t.village||t.cityState||t.cityStateTerritory||
     isWater(t)||t.terrain==='mountain'||t.naturalWonder||!t.road||t.owner!=null&&t.owner<0||
     t.owner==null&&!g.players[t.depot.owner]?.alive)delete t.depot;
  else if(t.owner!=null&&t.depot.owner!==t.owner)t.depot={owner:t.owner};
}
export function validateDepots(g){
  if(g.settings.fieldLogistics!==undefined&&(g.settings.fieldLogistics!==1||g.settings.supplyLines!==1))throw Error('Invalid field logistics rules.');
  const check=t=>{
    if(t.depot===undefined)return;
    const owner=t.depot?.owner;
    if(g.settings.fieldLogistics!==1||!Number.isInteger(owner)||!g.players[owner]||Object.keys(t.depot).length!==1||
       t.owner!=null&&t.owner!==owner||!t.road||isWater(t)||t.terrain==='mountain'||t.cityId!=null||t.naturalWonder||
       t.fort||t.district||t.improvement||t.cityState||t.cityStateTerritory||t.camp||t.village)throw Error('Invalid field depot.');
  };
  for(const t of g.map.tiles)check(t);
  for(const p of g.players)for(const t of Object.values(p.knownTiles||{}))if(t)check(t);
}
export function fieldActions(g,p,u){if(UNITS[u.type].domain==='air'||!canBuildTransportOn(g.map.tiles[u.tile]))return [];const t=g.map.tiles[u.tile],actions=[];if((u.type==='builder'||UNITS[u.type]?.engineer)&&u.charges>0&&t.owner===p.id){if(t.pillaged||t.roadPillaged||t.fort&&t.fort.hp<160)actions.push({type:'repair',unit:u.id,hint:{utility:230}});if(canBuildFort(g,p,u,t))actions.push({type:'buildFort',unit:u.id,hint:{...fortressStatus(g,p),seconds:fortConstructionSeconds(g,p,u),resource:!!t.resource,frontier:neighbors(g.map,t).some(n=>n.owner>=0&&n.owner!==p.id&&p.relations[n.owner]?.status!=='alliance'),danger:Object.values(p.relations).some(r=>r.status==='war')}});if(!isWater(t)&&!t.road)actions.push({type:'buildRoad',unit:u.id,hint:{utility:80}});}
  const engineer=UNITS[u.type]?.engineer&&u.charges>0;
  if(g.settings.fieldLogistics===1&&engineer&&!isWater(t)&&t.terrain!=='mountain'){
    if(p.gold>=DEPOT_COST&&depotSite(t,p.id))actions.push({type:'buildDepot',unit:u.id,hint:{utility:115,goldCost:DEPOT_COST}});
    if(t.owner==null&&!t.cityState&&!t.cityStateTerritory&&(!t.depot||t.depot.owner===p.id)){
      if(!t.road)actions.push({type:'buildRoad',unit:u.id,hint:{utility:80}});
      if(t.roadPillaged&&t.road)actions.push({type:'repair',unit:u.id,hint:{utility:230}});
    }
  }
  if(g.settings.fieldLogistics===1&&t.depot&&t.owner==null&&!UNITS[u.type].civilian&&UNITS[u.type].strength>0&&
    !t.roadPillaged&&ownersAtWar(g,p.id,t.depot.owner))actions.push({type:'destroyRoad',unit:u.id,hint:{utility:175}});
  if(UNITS[u.type]?.engineer&&!isWater(t)&&(t.owner===p.id||t.owner===null)&&(!t.depot||t.depot.owner===p.id)){
    if(p.techs.includes('steam')&&!t.railroad&&t.terrain!=='mountain'&&(stockRules(g)?p.ageEffects?.steam||availableStock(g,p,'coal')>=1:p.gold>=15))actions.push({type:'buildRailroad',unit:u.id,hint:{utility:95,...(stockRules(g)?{strategicResource:'coal',amount:p.ageEffects?.steam?0:1}:{goldCost:15})}});
    if(u.charges>0&&p.techs.includes('steel')&&p.gold>=35&&neighbors(g.map,t).some(n=>n.terrain==='mountain'&&canBuildTransportOn(n)&&!n.tunnel&&(n.owner===p.id||n.owner===null)))actions.push({type:'buildTunnel',unit:u.id,hint:{utility:85,goldCost:35}});
  }
  if(!UNITS[u.type].civilian&&UNITS[u.type].strength>0&&(!isWater(t)||UNITS[u.type].domain==='sea')&&t.owner>=0&&t.owner!==p.id&&war(g,p.id,t.owner)){if(t.district?.kind!=='wonder'&&(t.improvement||t.district)&&!t.pillaged)actions.push({type:'pillage',unit:u.id,hint:{utility:145,resource:!!(t.resource&&resourceRevealed(t.resource,p))}});if(t.road&&!t.roadPillaged)actions.push({type:'destroyRoad',unit:u.id,hint:{utility:130}});if(t.fort?.hp>0)actions.push({type:'destroyFort',unit:u.id,hint:{utility:160}});}return actions;
}
export function applyFieldAction(g,p,u,type,emit){const t=g.map.tiles[u.tile];if(!fieldActions(g,p,u).some(a=>a.type===type))throw new Error('此地块不满足建造、掠夺或修复条件。');
  if(type==='buildFort'){const s=fortressStatus(g,p);p.gold-=s.goldCost;t.fort={owner:p.id,hp:160,style:p.leaderKey};delete t.fortRuin;u.charges--;}
  const crew=g.settings.fieldLogistics===1&&UNITS[u.type]?.engineer;
  if(type==='buildDepot'){p.gold-=DEPOT_COST;t.depot={owner:p.id};t.road=true;t.roadPillaged=false;u.charges--;}
  if(type==='buildRoad'){t.road=true;t.roadPillaged=false;if(!crew)u.charges--;}
  if(type==='buildRailroad'){
    ageRecord(g,p,['rail'],'rail:'+t.id);
    if(!stockRules(g))p.gold-=15;
    else if(!p.ageEffects?.steam)p.strategicStock.coal=Math.max(0,(p.strategicStock?.coal||0)-1);
    t.road=true;t.railroad=true;t.roadPillaged=false;}
  if(type==='buildTunnel'){const m=neighbors(g.map,t).find(n=>n.terrain==='mountain'&&canBuildTransportOn(n)&&!n.tunnel&&(n.owner===p.id||n.owner===null));if(!m)throw Error('周围没有可开凿隧道的山脉。');p.gold-=35;m.tunnel=true;m.road=true;u.charges--;}
  if(type==='repair'){
    // Builders restore roads and improvements with movement alone. Keep structural repairs separate.
    const structural=t.fort?.hp<160||(t.pillaged&&!t.improvement);
    const roadOnly=crew&&t.roadPillaged&&(t.owner==null||!t.pillaged&&!structural);
    if(!roadOnly&&(u.type!=='builder'||structural))u.charges--;
    if(t.owner===p.id)t.pillaged=false;
    t.roadPillaged=false;
    if(t.fort&&t.owner===p.id)t.fort.hp=160;
  }
  let lootNote='';
  if(type==='pillage'){
    t.pillaged=true;
    const era=Math.max(0,...p.techs.map(k=>TECHS[k]?.era||0)),mult=1+(heritageEffects(g,p).pillageYieldMultiplier||0)+(heritageEffects(g,u).pillageYieldMultiplier||0)+(u.veteranTraits?.includes('depredation')?.4:0);
    const amount=Math.round((t.resource&&resourceRevealed(t.resource,p)?35:22)*(1+era*.18)*mult);
    const district=t.district?.item,imp=t.improvement;
    let heal=10;
    if(district==='campus'){p.scienceBank=(p.scienceBank||0)+amount;lootNote=`，劫获 ${amount} 科技`;}
    else if(district==='theater'){p.cultureBank=(p.cultureBank||0)+amount;lootNote=`，劫获 ${amount} 文化`;}
    else if(district==='holy'){p.faith=(p.faith||0)+amount;lootNote=`，劫获 ${amount} 信仰`;}
    else if(!district&&['farm','plantation','pasture','fishery'].includes(imp)){heal=35;const bonusGold=Math.round(amount*.4);p.gold+=bonusGold;lootNote=`，恢复 ${heal} 生命并获得 ${bonusGold} 金币`;}
    else{p.gold+=amount;lootNote=`，劫获 ${amount} 金币`;}
    if(isWater(t)||neighbors(g.map,t).some(isWater))p.gold+=(heritageEffects(g,p).coastalRaidGold||0)+(heritageEffects(g,u).coastalRaidGold||0);
    u.hp=Math.min(UNITS[u.type]?.maxHp||100,u.hp+heal);changeGrievances(g,t.owner,p.id,5);
  }
  if(type==='destroyRoad')t.roadPillaged=true;
  if(type==='destroyFort'){const owner=t.fort.owner;t.fort.hp=0;g.players[owner].fortsDestroyed=Math.min(40,(g.players[owner].fortsDestroyed||0)+1);t.fortRuin={owner,style:t.fort.style};delete t.fort;p.gold+=25;}
  if(type==='pillage'&&(UNITS[u.type].class==='cavalry'&&heritageAura(g,u).cavalryPillageFreeMove||u.veteranTraits?.includes('depredation'))){u.moves=Math.max(0,u.moves-1);u.acted=u.moves<=0;}else {u.moves=0;u.acted=true;}if(u.charges===0&&(u.type==='builder'||u.type==='militaryengineer'))g.units=g.units.filter(x=>x.id!==u.id);emit(g,'build',`${p.short} 完成${{buildFort:'堡垒建造',buildRoad:'道路铺设',buildDepot:'前线补给站',buildRailroad:'铁路铺设',buildTunnel:'穿山隧道开凿',repair:'设施修复',pillage:'物资掠夺',destroyRoad:'道路破坏',destroyFort:'堡垒摧毁'}[type]}${lootNote}。`,p.id,t.id);
}
export function maintainFortresses(g,amount=1){let changed=false;for(const u of g.units){if(u.hp>=100||u.activity||UNITS[u.type].civilian||UNITS[u.type].domain==='air'||isWater(g.map.tiles[u.tile])||!fortressZone(g,g.map.tiles[u.tile],u.owner))continue;u.hp=Math.min(100,u.hp+amount);changed=true;}return changed;}
export function connectRoad(g,start,end,owner){if(!canBuildTransportOn(g.map.tiles[start])||!canBuildTransportOn(g.map.tiles[end]))return;const previous=new Map([[start,null]]),queue=[start],unit={owner,tile:start};for(let head=0;head<queue.length&&head<700;head++){const id=queue[head];if(id===end)break;for(const t of neighbors(g.map,g.map.tiles[id]))if(!previous.has(t.id)&&!isWater(t)&&t.terrain!=='mountain'&&canBuildTransportOn(t)&&canEnterTerritory(g,unit,t)){previous.set(t.id,id);queue.push(t.id);}}if(!previous.has(end))return;for(let id=end;id!==null;id=previous.get(id))g.map.tiles[id].road=true;}
export function allowBorderExit(g,owner,target){for(const u of g.units)if(u.owner===owner&&g.map.tiles[u.tile].owner===target)u.borderExitOwner=target;}
