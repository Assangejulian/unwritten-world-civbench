// Era score / ages (时代系统). Symmetric for every civilization; deterministic (no RNG); save-compatible.
import {countsForTrade} from './trade-destinations.mjs';
import {workSlots} from './heritage.mjs';
import {suzerain} from './city-states.mjs';
import {neighbors} from './world.mjs';
import {isWater,AGE_BONUSES,AGE_TIERS,civilizationEra,developmentFactor,AGE_BASE_PERIODS,standardRounds,dedicationOptions,researchCost,usesSpecialtySlot,dist,automated,UNITS,BUILDINGS,WONDERS,TECHS,CIVICS,ERAS,unitTransport} from './rules.mjs';
import {baseItem,buildingOperational} from './unique-content.mjs';

export {AGE_BASE_PERIODS};
export function agePeriods(g,index){return Math.max(10,Math.round(AGE_BASE_PERIODS*developmentFactor(g,index)));}
function ageClock(g){
  const index=Math.max(0,Math.floor(standardRounds(g)/AGE_BASE_PERIODS));
  const length=agePeriods(g,index);
  let elapsed=0;
  if(index>0)elapsed+=agePeriods(g,0);
  if(index>1)elapsed+=agePeriods(g,1)+(index-2)*length;
  return {index,startTurn:1+elapsed,length};
}
export function ageThresholds(index){const dark=8+2*Math.max(0,index);return {dark,golden:dark+10};}
const CAPS={tech:6,civic:6,city:5,conquest:9};
const POINTS={eraFirst:5,era:2,tech:1,civic:1,city:1,wonder:4,greatperson:2,religion:4,conquest:3,alliance:3,space:3,dedication:1,heritage:1,natural:2,village:1,ruin:1,camp:2,voyage:3};
const LABEL={eraFirst:'世界首个进入',era:'进入',tech:'世界首个完成科技',civic:'世界首个完成市政',city:'建立城市',wonder:'奇观落成',greatperson:'招募伟人',religion:'创立宗教',conquest:'征服城市',alliance:'结成同盟',space:'太空计划'};
const blankAge=(g,p,tier='normal')=>({tier,score:0,archivedScore:0,counts:{},moments:[],bonuses:[],pending:null,objectiveProgress:{points:0,seen:[]},era:civilizationEra(p),allies:Object.entries(p.relations||{}).filter(([,r])=>r.status==='alliance').map(([id])=>+id),religion:!!p.religion,space:p.spaceStage||0,history:[]});

export function ensureAges(g){
  if(g.ages&&g.players.every(p=>p.age))return g.ages;
  if(!g.ages){
    g.ages={version:1,...ageClock(g),lastEventId:g.eventId??0,lastCityId:Math.max(0,...g.cities.map(c=>c.id)),knownTech:{},knownCivic:{},eraFirst:{},wonders:Object.keys(g.wonders||{})};
    for(const p of g.players){for(const k of p.techs||[])g.ages.knownTech[k]=1;for(const k of p.civics||[])g.ages.knownCivic[k]=1;const e=civilizationEra(p);for(let i=1;i<=e;i++)g.ages.eraFirst[i]=1;}}
  for(const p of g.players)if(!p.age){p.age=blankAge(g,p);p.ageEffects=computeEffects(p.age.tier,p.age.bonuses);}
  return g.ages;
}
function recordMoment(g,p,key,text,points){
  const a=p.age;a.score+=points;a.moments.unshift({turn:g.turn,key,points,text});
  if(a.moments.length>40)a.moments.length=40;
}
function award(g,p,key,text,cap){
  const a=p.age;
  if(cap!==undefined){a.counts[key]=(a.counts[key]||0)+1;if(a.counts[key]>cap)return;}
  recordMoment(g,p,key,text,POINTS[key]);
}
export function ageHeritage(g,p,points,text){
  // Loyalty pressure still uses the cumulative heritage stat across eras.
  p.heritageEraScore=(p.heritageEraScore||0)+points;
  ensureAges(g);recordMoment(g,p,'heritage',text,points);
}
export function ageNaturalDiscovery(g,p,name){ensureAges(g);award(g,p,'natural','发现自然奇观：'+name);ageRecord(g,p,['natural'],'natural:'+name);}
export function ageExploration(g,p,key){
  const labels={village:'访问部落村庄',ruin:'探索遗迹',camp:'清除蛮族营寨',voyage:'首次完成环球航行'};
  ensureAges(g);award(g,p,key,labels[key]);return POINTS[key];
}

// Called only after an authoritative accomplishment succeeds. Bounded identities prevent
// pillage/repair, duplicate callbacks and save/reload from farming the same objective.
export function ageRecord(g,p,kinds,identity){
  const a=p?.age;if(a?.tier!=='normal'||a.pending)return;
  const bonus=AGE_BONUSES[a.bonuses[0]],goal=bonus?.objective;if(!goal)return;
  const points=Math.max(0,...kinds.map(k=>goal.events[k]||0));if(!points)return;
  const progress=a.objectiveProgress??={points:0,seen:[]},id=String(identity);
  if(progress.points>=goal.cap||progress.seen.includes(id))return;
  const earned=Math.min(points,goal.cap-progress.points);progress.points+=earned;progress.seen.push(id);
  const reached=goal.milestone&&progress.points-earned<goal.milestone.at&&progress.points>=goal.milestone.at;
  if(reached){
    p.planRevision=(p.planRevision||0)+1;
    if(goal.milestone.gold)p.gold+=goal.milestone.gold;
  }
  const paid=reached&&goal.milestone.gold;
  recordMoment(g,p,'dedication',`${bonus.name}：${goal.label}${paid?' · 获得 '+goal.milestone.gold+' 金币':''}`,earned);
}

// One event per actual unlock. The bonus is banked on that item, even if another is in progress.
export function ageBoost(g,p,key,civic=false){
  ageRecord(g,p,[civic?'inspiration':'eureka'],(civic?'inspiration:':'eureka:')+key);
  if(!p.ageEffects?.[civic?'ink':'astrolabe'])return;
  const ledger=civic?p.civicProgress:p.researchProgress;
  const held=ledger[key]||0;
  ledger[key]=Math.max(held,Math.min(researchCost(g,key,civic,true),held+.08*researchCost(g,key,civic,false)));
}
export function recordRoutePairs(g,p){
  if(p.age?.bonuses[0]!=='n4_coinage')return;
  const n=g.routes.filter(r=>r.owner===p.id&&countsForTrade(g,r,'foreignRoute')).length;
  for(let i=2;i<=Math.min(n,20);i+=2)ageRecord(g,p,['routePair'],'routePair:'+i);
}
export function remoteCity(g,p,c){
  const capital=g.cities.find(o=>o.id===p.capital&&o.owner===p.id);
  return !!capital&&dist(g.map.tiles[capital.tile],g.map.tiles[c.tile],g.map)>=9;
}
export function ageBuild(g,p,c,item,identity){
  if(p.age?.tier!=='normal'||p.age.pending||AGE_BONUSES[p.age.bonuses[0]]?.generation!==4)return;
  const unit=UNITS[item],key=baseItem(item),kinds=[key];
  if(unit){
    if(['coal','iron','niter'].includes(unit.resource))kinds.push('heavy');
    if(unit.domain==='air')kinds.push('aircraft');
    if(automated(item)||item.startsWith('stealth'))kinds.push('machine');
  }else{
    if(usesSpecialtySlot(item))kinds.push('specialty');
    let district=key;
    for(let i=0;i<8&&BUILDINGS[district]?.building;i++)district=baseItem(BUILDINGS[district].building);
    if(['commercial','harbor'].includes(district))kinds.push('tradeBuilding');
    if(p.age.bonuses[0]==='n4_ink'&&(district==='theater'||(BUILDINGS[item]||WONDERS[item])&&workSlots(g,c).some(s=>s.host===key||s.host===item)))kinds.push('artBuilding');
    if(district==='industrial')kinds.push('industry');
    if(['hydroplant','windplant','solarplant','powerplant'].includes(key))kinds.push('cleanPlant');
    if(key==='powerplant')kinds.push('cleanFusion');
  }
  ageRecord(g,p,kinds,identity);
}
const selectedRules=p=>(p.age?.bonuses||[]).map(k=>AGE_BONUSES[k]).filter(Boolean);
const activeBuilding=(g,c,key)=>(c.buildings||[]).some(k=>baseItem(k)===key&&buildingOperational(g,c,k,BUILDINGS));
export function ageCityBonuses(g,p,c,definitions=selectedRules(p)){
  const flat={},multipliers={};
  const count=when=>{
    if(when==='capital')return Number(c.id===p.capital);
    if(when==='coastal')return Number(neighbors(g.map,g.map.tiles[c.tile]).some(isWater));
    if(when==='river')return Number(!!g.map.tiles[c.tile]?.river);
    if(when==='largeCity')return Number(c.population>=10);
    if(['route','foreignRoute','domesticRoute'].includes(when))return Math.min(4,g.routes.filter(r=>r.owner===p.id&&r.from===c.id&&countsForTrade(g,r,when)).length);
    if(when==='workedMine'||when==='workedImprovement')return Math.min(4,(c.worked||[]).filter(id=>{const t=g.map.tiles[id];return t?.owner===p.id&&!t.pillaged&&t.improvement&&(when!=='workedMine'||t.improvement==='mine');}).length);
    return Number(activeBuilding(g,c,when));
  };
  for(const b of definitions)for(const rule of b.cities||[]){const n=count(rule.when);for(const [k,v]of Object.entries(rule.flat||{}))flat[k]=(flat[k]||0)+n*v;for(const [k,v]of Object.entries(rule.multipliers||{}))multipliers[k]=(multipliers[k]||0)+n*v;}
  const reward=definitions[0]?.objective?.milestone;
  if(reward?.resource&&p.age?.objectiveProgress?.points>=reward.at)flat[reward.resource]=(flat[reward.resource]||0)+reward.amount;
  const active=id=>definitions.some(b=>b.generation===4&&b.tier==='dark'&&b.theme===id);
  if(active('abbey')&&activeBuilding(g,c,'holy'))multipliers.science=.5;
  if(active('baron')){
    if(activeBuilding(g,c,'bank'))multipliers.gold=.4;
    if(activeBuilding(g,c,'factory'))multipliers.production=.3;
  }
  if(active('elite')&&(c.id===p.capital||c.population>=10)){
    for(const k of ['production','food','gold','science','faith','culture','tourism'])multipliers[k]=.2;
  }
  return {flat,multipliers};
}
export function ageUnitBonus(g,u,defending=false,opponent=null,ranged=false){
  const p=g.players[u.owner],s=UNITS[u.type],t=g.map.tiles[u.tile];if(!p||!s||s.civilian||unitTransport(u,t))return 0;
  const conditions={homeDefense:defending&&t.owner===p.id,siegeAttack:!defending&&!!s.siege};
  const e=p.ageEffects;
  const rival=g.players[opponent?.owner];
  if(e?.pulse&&rival&&rival.techs.length>p.techs.length)return 5;
  if(e?.dusk&&!defending&&!ranged&&(s.domain||'land')==='land'&&!s.siege&&!s.support&&!s.recon&&u.type!=='scout'&&(!s.ranged||s.class==='cavalry'))return 5;
  if(e?.gate&&conditions.homeDefense)return 3;
  return selectedRules(p).flatMap(b=>b.units||[]).reduce((n,r)=>n+(conditions[r.when]?r.combat:0),0);
}

// Save validation (R3). Missing fields of an otherwise valid age state get defaults; present-but-malformed values are rejected,
// matching restore()'s convention for other systems. Derived effects (p.ageEffects) are never trusted: they are recomputed from
// the validated tier + bonuses, so restoring the same save any number of times yields the same state.
const isObj=v=>v!==null&&typeof v==='object'&&!Array.isArray(v),isInt=(v,lo=0,hi=Number.MAX_SAFE_INTEGER)=>Number.isInteger(v)&&v>=lo&&v<=hi;
const poolOf=tier=>tier==='heroic'?'golden':tier,countOf=tier=>tier==='heroic'?3:1;
const bad=what=>{throw new Error('Invalid age state: '+what+'.');};
const flagMap=(v,what)=>{if(v===undefined||v===null)return {};if(!isObj(v)||Object.values(v).some(x=>x!==1))bad(what);return v;};
function validMoments(v,max,turn,what){if(v===undefined||v===null)return [];if(!Array.isArray(v)||v.length>max)bad(what);
  for(const m of v)if(!isObj(m)||!isInt(m.turn,0,turn+1)||!Object.hasOwn(POINTS,m.key)||(m.key==='dedication'?!isInt(m.points,1,3):m.key==='heritage'?!isInt(m.points,1,2):m.points!==POINTS[m.key])||typeof m.text!=='string'||m.text.length>500)bad(what);return v;}
// Legacy worlds (saved before the age system) are migrated exactly once, at the first mutation entry point
// (applyAction / finishTurn / event) after restore, so the baseline is taken BEFORE any new accomplishment.
const LEGACY=new WeakSet();
export function migrateLegacyAges(g){if(LEGACY.has(g)){LEGACY.delete(g);ensureAges(g);}}
export function validateAges(g){
  if(g.ages===undefined||g.ages===null){  // legacy save: keep restore byte-minimal, migrate before the first new work (see migrateLegacyAges)
    delete g.ages;for(const p of g.players){if('age' in p)delete p.age;if('ageEffects' in p)delete p.ageEffects;}LEGACY.add(g);return null;}
  const A=g.ages,turn=g.turn;if(!isObj(A)||A.version!==1)bad('version');
  if(!isInt(A.length,10,600)||!isInt(A.index,0,10000)||!isInt(A.startTurn,1,turn+1))bad('timing');  // elapsed time beyond one age is legal (e.g. turn advanced by tools); the next settlement rolls the boundary
  if(!isInt(A.lastEventId,0,Math.max(0,g.eventId??0))||!isInt(A.lastCityId,0,Math.max(0,g.nextId??0)))bad('cursor');
  A.knownTech=flagMap(A.knownTech,'knownTech');A.knownCivic=flagMap(A.knownCivic,'knownCivic');A.eraFirst=flagMap(A.eraFirst,'eraFirst');
  if(A.wonders===undefined||A.wonders===null)A.wonders=Object.keys(g.wonders||{});
  if(!Array.isArray(A.wonders)||A.wonders.some(k=>typeof k!=='string')||new Set(A.wonders).size!==A.wonders.length)bad('wonders');
  for(const p of g.players){
    if(p.age===undefined||p.age===null){p.age=blankAge(g,p);}
    const a=p.age;if(!isObj(a)||!Object.hasOwn(AGE_TIERS,a.tier))bad('tier');
    if(!Number.isFinite(a.score)||a.score<0||a.score>100000)bad('score');a.archivedScore??=0;if(!Number.isFinite(a.archivedScore)||a.archivedScore<0||a.archivedScore>1e8)bad('archived score');
    if(a.counts===undefined||a.counts===null)a.counts={};
    if(!isObj(a.counts)||Object.entries(a.counts).some(([k,n])=>!Object.hasOwn(CAPS,k)||!isInt(n,0,100000)))bad('counts');
    a.moments=validMoments(a.moments,40,turn,'moments');
    if(a.bonuses===undefined||a.bonuses===null)a.bonuses=[];
    if(!Array.isArray(a.bonuses)||a.bonuses.length>countOf(a.tier)||new Set(a.bonuses).size!==a.bonuses.length||a.bonuses.some(k=>AGE_BONUSES[k]?.tier!==poolOf(a.tier)))bad('bonuses');
    const chosen=a.bonuses.map(k=>AGE_BONUSES[k]);
    if(chosen.some(b=>b.generation===4)&&(chosen.some(b=>b.generation!==4)||chosen.length!==countOf(a.tier)||Math.max(...chosen.map(b=>b.eraMin))>Math.min(...chosen.map(b=>b.eraMax))))bad('incompatible choices');
    if(a.initialPatrons!==undefined&&(!a.bonuses.includes('n4_league')||!Array.isArray(a.initialPatrons)||a.initialPatrons.length>(g.cityStates?.states?.length||0)||a.initialPatrons.some(id=>!g.cityStates.states.some(s=>s.id===id))))bad('initial patrons');
    if(a.pending===undefined)a.pending=null;
    if(a.pending!==null){const pd=a.pending,pool=Object.entries(AGE_BONUSES).filter(([,b])=>b.tier===poolOf(pd?.tier)).map(([k])=>k);
      if(!isObj(pd)||pd.tier!==a.tier||pd.count!==countOf(pd.tier)||!Array.isArray(pd.options)||!pd.options.length||new Set(pd.options).size!==pd.options.length||pd.options.some(k=>!pool.includes(k))||pd.options.length<pd.count
        ||!isInt(pd.deadline,1,turn+10)||!isInt(pd.index,0,10001)||a.bonuses.length)bad('pending');
      pd.era??=Math.min(8,civilizationEra(p));if(!isInt(pd.era,0,8))bad('pending era');
      const generation=Math.max(...pd.options.map(k=>AGE_BONUSES[k].generation||1));
      if(generation>=2){
        const expected=dedicationOptions(pd.tier,pd.era,generation);if(pd.options.length!==4||pd.options.some(k=>!expected.includes(k)))bad('pending era pool');
      }else if(pd.options.length>4)pd.options=pd.options.slice(0,4);  // One-time legacy pending migration; selected bonuses are untouched.
    }
    if(a.objectiveProgress===undefined||a.objectiveProgress===null)a.objectiveProgress={points:0,seen:[]};
    const op=a.objectiveProgress,goal=AGE_BONUSES[a.bonuses[0]]?.objective;
    if(!isObj(op)||!isInt(op.points,0,goal?.cap||0)||!Array.isArray(op.seen)||op.seen.length>(goal?.cap||0)||new Set(op.seen).size!==op.seen.length||op.seen.some(k=>typeof k!=='string'||k.length>200)||op.points<op.seen.length||(op.points>0&&!op.seen.length))bad('objective progress');
    if(a.era===undefined||a.era===null)a.era=civilizationEra(p);if(!isInt(a.era,0,20))bad('era');
    if(a.allies===undefined||a.allies===null)a.allies=[];
    if(!Array.isArray(a.allies)||new Set(a.allies).size!==a.allies.length||a.allies.some(id=>!isInt(id,0,g.players.length-1)||id===p.id))bad('allies');
    a.religion??=!!p.religion;if(typeof a.religion!=='boolean')bad('religion');
    a.space??=p.spaceStage||0;if(!isInt(a.space,0,100))bad('space');
    if(a.history===undefined||a.history===null)a.history=[];
    if(!Array.isArray(a.history)||a.history.length>24)bad('history');
    for(const h of a.history){if(!isObj(h)||!isInt(h.index,0,10000)||!Object.hasOwn(AGE_TIERS,h.tier)||!Number.isFinite(h.score)||h.score<0)bad('history');h.moments=validMoments(h.moments,10,turn,'history moments');}
    p.ageEffects=computeEffects(a.tier,a.bonuses);  // derived, recomputed idempotently
  }
  return A;
}

export function computeEffects(tier,bonuses){const e={...(AGE_TIERS[tier]?.effects||{})};for(const k of bonuses){const b=AGE_BONUSES[k];if(b?.generation===4&&b.tier!=='normal')e[b.theme]=1;for(const [x,n] of Object.entries(AGE_BONUSES[k]?.effects||{}))e[x]=Math.round(((e[x]||0)+n)*1000)/1000;}return e;}
function weights(p){const f=p.focus||'balanced',s=p.strategy||'adaptive',w={science:1,culture:1,gold:1,production:1,food:.8,faith:.6,combat:.8,tourism:.5,housing:.6,xpMultiplier:.4,upgradeDiscount:.3,congressVotes:.4,builderCharges:.4};
  const boost={science:['science'],culture:['culture','tourism'],gold:['gold'],growth:['food','housing'],industry:['production','builderCharges'],military:['combat','xpMultiplier','upgradeDiscount'],naval:['combat','production'],faith:['faith','culture']}[f]||[];for(const k of boost)w[k]=(w[k]||1)+1.2;
  if(/war|conquest|military|domination/.test(s)){w.combat+=1;w.xpMultiplier+=.5;}if(Object.values(p.relations||{}).some(r=>r.status==='war')){w.combat+=.8;}return w;}
export function autoPick(p,tier,count,g=null,options=p.age?.pending?.options||dedicationOptions(tier,civilizationEra(p))){const pool=poolOf(tier),w=weights(p);
  const cities=g?g.cities.filter(c=>c.owner===p.id):[],units=g?g.units.filter(u=>u.owner===p.id&&u.hp>0):[],war=Object.values(p.relations||{}).some(r=>r.status==='war'),queued=cities.map(c=>c.production?.item).filter(Boolean);
  const stressed=(p.militaryArrears||0)>0||(p.gold||0)<30;if(stressed)w.gold+=3;
  const ranked=options.filter(k=>AGE_BONUSES[k]?.tier===pool).map(k=>{const b=AGE_BONUSES[k];let v=0;for(const [x,n] of Object.entries(b.effects)){const scale=['cyberPower','cyberDefense'].includes(x)?.04:['combat','housing','congressVotes','builderCharges','missionaryCharges','tradeCapacity','spyCapacity','cyberCapacity'].includes(x)?.12:1;let utility=w[x]??.5;
      if(/Production$/.test(x)){const kind=x.slice(0,-10);const fits=queued.filter(item=>kind==='military'?UNITS[item]&&!UNITS[item].civilian:kind==='naval'?UNITS[item]?.domain==='sea':kind==='district'?BUILDINGS[item]?.kind==='district':kind==='project'?['research','festival','prayer','satellite','moon','colony'].includes(item):item===kind).length;utility=.3+fits/Math.max(1,cities.length)*2;}
      if(x==='xpMultiplier')utility=war?1.5:.3;if(x==='upgradeDiscount')utility=units.length?1:.1;v+=utility*n*scale;}
    if(g){for(const c of cities){const local=ageCityBonuses(g,p,c,[b]);for(const [k,n]of Object.entries(local.flat))v+=(w[k]??.5)*n*.04/Math.max(1,cities.length);for(const [k,n]of Object.entries(local.multipliers))v+=(w[k]??.5)*n/Math.max(1,cities.length);}
      for(const r of b.units||[])v+=r.combat*.035*(war?1.6:.2)*Math.min(1,units.filter(u=>!UNITS[u.type].civilian&&(r.when!=='siegeAttack'||UNITS[u.type].siege)).length/3);
      if(b.generation===4){
        const military=units.filter(u=>!UNITS[u.type].civilian).length;
        const useful={monument:(p.faith>100?1.2:.4)+.1*cities.length,astrolabe:.2+.3*cities.filter(c=>activeBuilding(g,c,'commercial')||activeBuilding(g,c,'harbor')).length,
          ink:.12*cities.reduce((s,c)=>s+c.districts.length,0),lantern:p.religion||p.focus==='faith'?.8:.15,
          waters:units.filter(u=>UNITS[u.type].domain==='sea').length*.2,coinage:g.routes.filter(r=>r.owner===p.id).length*.3,
          steam:.35*cities.filter(c=>activeBuilding(g,c,'industrial')).length,arms:war?1:0,league:.35*Object.values(p.relations).filter(r=>r.status==='alliance').length,
          earthrise:p.spaceStage||p.focus==='science'?1.5:.55,postcard:p.focus==='culture'?1.4:.4,automata:war?1.4:.5,ark:.25*cities.length,
          gate:cities.length<3||units.some(u=>u.type==='settler')||queued.includes('settler')?-10:.3,abbey:cities.some(c=>activeBuilding(g,c,'holy'))?.45:-1,
          dusk:war&&military>2?.7:-.1,inquisition:p.religion?.5:-1,corsair:Object.values(p.relations).some(r=>r.status==='alliance')?-5:-.4,
          elite:cities.filter(c=>c.population<10).length*-.3,fallout:-2,eye:-.8,pulse:war?.7:-.5,flower:p.focus==='culture'?.7:-.3};
        v+=useful[b.theme]??0;
      }
      if(b.objective){const e=b.objective.events,routeCount=g.routes.filter(r=>r.owner===p.id).length,potential={eureka:p.research?2:0,inspiration:p.civic?2:0,conversion:p.religion?1:0,ownTech:p.research?3:1,ownCivic:p.civic?3:1,city:units.some(u=>u.type==='settler')?2:.1,improvement:units.some(u=>u.type==='builder')?4:.2,route:routeCount,foreignRoute:routeCount*.7,greatperson:p.focus==='faith'?1.5:.5,conquest:war?1.5:0,alliance:Object.values(p.relations||{}).filter(r=>r.status==='peace').length*.2,space:p.spaceStage>0?1:0};
        for(const item of queued){const base=baseItem(item),kind=BUILDINGS[item]?.kind;potential[base]=(potential[base]||0)+1;if(usesSpecialtySlot(item))potential.specialty=(potential.specialty||0)+1;if(kind)potential[kind]=(potential[kind]||0)+1;if(UNITS[item]&&!UNITS[item].civilian){potential.military=(potential.military||0)+1;if(UNITS[item].domain==='sea')potential.naval=(potential.naval||0)+1;}}
        v+=Math.min(b.objective.cap,Object.entries(e).reduce((n,[key,pts])=>n+pts*(potential[key]||0),0))*.12;
      }
    }return [k,v];}).sort((a,b)=>b[1]-a[1]||(a[0]<b[0]?-1:1));
  return ranked.slice(0,count).map(([k])=>k);}
function apply(g,p,items,ctx){const a=p.age;a.bonuses=items;a.pending=null;a.objectiveProgress={points:0,seen:[]};p.ageEffects=computeEffects(a.tier,items);p.planRevision=(p.planRevision||0)+1;
  const e=p.ageEffects;
  if(e.fallout){
    p.diplomaticFavor=0;
    for(const id of p.met){const r=g.players[id]?.relations[p.id];if(r)r.grievances=Math.min(200,(r.grievances||0)+40);}
  }
  if(e.corsair)for(const [id,r] of Object.entries(p.relations))if(r.status==='alliance'){
    for(const [x,y] of [[p,g.players[id]],[g.players[id],p]]){
      const rel=x.relations[y.id];
      rel.status='peace';rel.openBorders=(rel.tradeBorderUntil||0)>(g.realtime?.time??g.turn*20);
      delete rel.allianceType;delete rel.allianceUntil;delete rel.alliancePoints;
      if(!rel.openBorders)ctx?.allowBorderExit?.(g,x.id,y.id);
      x.planRevision=(x.planRevision||0)+1;
    }
  }
  if(e.earthrise){
    const k=['satellites','lasers','robotics','fusion','futuretech',...Object.keys(TECHS).filter(k=>TECHS[k].era===8)].find(k=>TECHS[k]&&!p.techs.includes(k)&&!p.boosts.includes(k));
    if(k){if(ctx?.boost)ctx.boost(g,p,k);else p.boosts.push(k);}
  }
  if(e.automata){
    for(const u of g.units)if(u.owner===p.id&&automated(u.type))delete u.supplyShortage;
    const c=g.cities.find(c=>c.owner===p.id&&c.id===p.capital),fusion=p.techs.includes('fusion');
    if(c)for(const item of fusion?['giantdeathrobot']:['drone','drone']){
      let plot=ctx?.unitDeployment?.(g,p,c,item);
      if(!plot&&!fusion&&ctx?.unitDeployment){
        for(const other of g.cities)if(other.owner===p.id&&other!==c&&(plot=ctx.unitDeployment(g,p,other,item)))break;
      }
      if(plot)ctx.addUnit(g,p.id,item,plot.id);
      else if(g.heritage&&(g.heritage.pendingGrants?.length||0)<64)(g.heritage.pendingGrants??=[]).push({owner:p.id,city:c.id,type:item});
    }
  }
  if(items.includes('n4_league'))a.initialPatrons=(g.cityStates?.states||[]).filter(s=>suzerain(g,s)===p.id).map(s=>s.id);
}

export function chooseAgeBonus(g,p,items,ctx){ensureAges(g);const a=p.age,pd=a?.pending;if(!pd)throw new Error('当前没有待选择的时代加成。');
  if(!Array.isArray(items)||items.length!==pd.count||new Set(items).size!==items.length||items.some(k=>!pd.options.includes(k)))throw new Error(`请从可选加成中选择 ${pd.count} 项。`);
  apply(g,p,items.slice(),ctx);}

// Settle on success before a busy turn can evict entries from the event log.
// The turn sweep also covers pending events in saves made by older versions.
export function settleAgeMoments(g){
  const A=ensureAges(g);
  const fresh=(g.events||[]).filter(e=>e.id>=A.lastEventId);A.lastEventId=g.eventId??A.lastEventId;
  for(const e of fresh){const p=g.players[e.player];if(!p?.alive||!p.age)continue;
    if(e.type==='greatperson'&&/加入了/.test(e.text))award(g,p,'greatperson',e.text);
    else if(e.type==='conquest'&&/占领了/.test(e.text))award(g,p,'conquest',e.text,CAPS.conquest);}
  for(const c of g.cities)if(c.id>A.lastCityId){const p=g.players[c.originalOwner];if(p?.alive&&p.age&&c.owner===c.originalOwner)award(g,p,'city',`建立 ${c.name}`,CAPS.city);}
  A.lastCityId=Math.max(A.lastCityId,...g.cities.map(c=>c.id));
}

export function ageTurn(g,ctx={}){
  const A=ensureAges(g),emit=ctx.event||(()=>{});
  settleAgeMoments(g);
  for(const [k,w] of Object.entries(g.wonders||{}))if(!A.wonders.includes(k)){A.wonders.push(k);const p=g.players[w.owner];if(p?.alive&&p.age)award(g,p,'wonder',`奇观落成：${WONDERS[k]?.name||k}`);}
  for(const p of g.players){if(!p.alive||!p.age)continue;const a=p.age;
    for(const k of p.techs||[])if(!A.knownTech[k]){A.knownTech[k]=1;award(g,p,'tech',TECHS[k]?.name||k,CAPS.tech);}
    for(const k of p.civics||[])if(!A.knownCivic[k]){A.knownCivic[k]=1;award(g,p,'civic',CIVICS[k]?.name||k,CAPS.civic);}
    const era=civilizationEra(p);while(a.era<era){a.era++;if(!A.eraFirst[a.era]){A.eraFirst[a.era]=1;award(g,p,'eraFirst',ERAS[a.era]||String(a.era));}else award(g,p,'era',ERAS[a.era]||String(a.era));}
    if(p.religion&&!a.religion){a.religion=true;award(g,p,'religion','创立宗教');}
    if((p.spaceStage||0)>a.space){a.space=p.spaceStage;award(g,p,'space','太空计划阶段');}
    for(const [id,r] of Object.entries(p.relations||{}))if(r.status==='alliance'&&!a.allies.includes(+id)){a.allies.push(+id);award(g,p,'alliance',g.players[+id]?.name||String(id));}
    if(a.bonuses[0]==='n4_league'){
      for(const s of g.cityStates?.states||[])if(!a.initialPatrons?.includes(s.id)&&suzerain(g,s)===p.id)ageRecord(g,p,['suzerain'],'suzerain:'+s.id);
      for(const [id,r] of Object.entries(p.relations))if(r.status==='alliance')ageRecord(g,p,['alliance'],'alliance:'+id);
    }
    if(a.bonuses[0]==='n4_coinage')recordRoutePairs(g,p);
    if(a.pending&&g.turn>=a.pending.deadline)apply(g,p,autoPick(p,a.pending.tier,a.pending.count,g),ctx);
  }
  // age boundary
  if(g.turn-A.startTurn<A.length)return;
  const {dark,golden}=ageThresholds(A.index);
  for(const p of g.players){if(!p.alive||!p.age)continue;const a=p.age;
    if(a.pending)apply(g,p,autoPick(p,a.pending.tier,a.pending.count,g),ctx);
    const tier=a.score>=golden?(a.tier==='dark'?'heroic':'golden'):a.score<dark?'dark':'normal';
    a.history.push({index:A.index,tier:a.tier,score:a.score,moments:a.moments.slice(0,10)});if(a.history.length>24)a.archivedScore=(a.archivedScore||0)+a.history.shift().score;
    const count=countOf(tier),era=Math.min(8,civilizationEra(p)),options=dedicationOptions(tier,era);
    delete a.initialPatrons;
    a.tier=tier;a.score=0;a.counts={};a.moments=[];a.bonuses=[];p.ageEffects=computeEffects(tier,[]);
    a.objectiveProgress={points:0,seen:[]};a.pending={tier,count,options,era,deadline:g.turn+3,index:A.index+1};
    if(!p.manual)apply(g,p,autoPick(p,tier,count,g),ctx);
    emit(g,'age',`${p.short} 进入${AGE_TIERS[tier].name}。`,p.id);
  }
  A.index++;A.startTurn=g.turn;
  if(g.settings.openingPace===1)A.length=agePeriods(g,A.index);
}

export function agesView(g){const {length:N,index,startTurn:start}=g.ages??ageClock(g);return {index,startTurn:start,length:N,nextTurn:start+N,thresholds:ageThresholds(index)};}
export function ageView(p,full){const a=p.age;if(!a)return {tier:'normal'};if(!full)return {tier:a.tier};const b=AGE_BONUSES[a.bonuses[0]];return {tier:a.tier,score:a.score,moments:a.moments.slice(0,24),bonuses:a.bonuses,pending:a.pending,objective:b?.objective?{points:a.objectiveProgress?.points||0,cap:b.objective.cap,label:b.objective.label}:null,history:a.history.map(h=>({index:h.index,tier:h.tier,score:h.score,moments:h.moments})),effects:p.ageEffects||{}};}
