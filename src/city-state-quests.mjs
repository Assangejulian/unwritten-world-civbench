// Diplomatic commissions belong to (city-state, seat), not to the envoy bank.
// The engine alone reports completions; there is no client-selectable reward action.
import {BUILDINGS,CIVICS,TECHS,UNITS,dist,gamePace,CITY_STATE_ENVOY_CAP} from './rules.mjs';
import {baseItem} from './unique-content.mjs';
import {cityStateOwner,usesStateTrade} from './trade-destinations.mjs';
import {seedNumber,tilesInRange} from './world.mjs';

const TYPES=new Set(['train','build','eureka','inspiration','camp','tradeRoute','greatPerson','spread']);
const STATUS=new Set(['active','completed']);
const interval=g=>Math.max(8,Math.round(25*gamePace(g).factor));
const eligible=(s,p)=>p?.alive&&s.capturedBy===null&&s.met.includes(p.id)&&!s.wars.includes(p.id)&&(s.envoys[p.id]||0)<CITY_STATE_ENVOY_CAP;
const plain=o=>!!o&&typeof o==='object'&&!Array.isArray(o);
const int=(n,min,max)=>Number.isSafeInteger(n)&&n>=min&&n<=max;

export function validateQuests(g,s){
  s.quests??={};
  if(!plain(s.quests)||Object.entries(s.quests).some(([id,q])=>String(Number(id))!==id||!g.players[id]||!s.met.includes(+id)||!plain(q)||!TYPES.has(q.kind)||!STATUS.has(q.status)||!int(q.issuedTurn,1,g.turn)||!int(q.expiresTurn,q.issuedTurn+1,q.issuedTurn+250)||
    (q.status==='completed'?!int(q.completedTurn,q.issuedTurn,Math.min(g.turn,q.expiresTurn-1)):q.completedTurn!==undefined)||
    (q.kind==='train'?!Object.hasOwn(UNITS,q.item):q.kind==='build'?!Object.hasOwn(BUILDINGS,q.item):q.item!==undefined)||
    (q.kind==='camp'?!int(q.tile,0,g.map.tiles.length-1):q.tile!==undefined)))throw Error('Invalid city-state quest.');
}

function options(g,s,p,canQueue){
  const choices=[],known=k=>p.techs.includes(k)||p.civics.includes(k);
  const eureka=Object.keys(TECHS).some(k=>!p.techs.includes(k)&&!p.boosts.includes(k)&&TECHS[k].requires.every(known));
  const inspiration=Object.keys(CIVICS).some(k=>!p.civics.includes(k)&&!p.inspirations.includes(k)&&CIVICS[k].requires.every(known));
  if(eureka)choices.push({kind:'eureka'});
  if(inspiration)choices.push({kind:'inspiration'});
  // One modern, affordable troop or a useful builder; never ask for a retired or resource-blocked type.
  const first=items=>{for(const item of items){const choice=canQueue(p,item);if(choice)return choice;}return null;};
  const military=first(['infantry','machinegun','cannon','crossbow','archer','slinger','warrior']);
  if(military)choices.push({kind:'train',item:military});
  else {const builder=canQueue(p,'builder');if(builder)choices.push({kind:'train',item:builder});}
  const building=first([{science:'campus',culture:'theater',religion:'holy',trade:'commercial',industry:'industrial',military:'barracks'}[s.type],'monument','granary','watermill']);
  if(building)choices.push({kind:'build',item:building});
  const center=g.map.tiles[s.tile];
  // A commission must not reveal an unseen camp, or encourage a trek across the map.
  const visible=new Set(p.visible),camp=tilesInRange(g.map,center,5).filter(t=>t.camp&&visible.has(t.id)).sort((a,b)=>dist(a,center,g.map)-dist(b,center,g.map)||a.id-b.id)[0];
  if(camp)choices.push({kind:'camp',tile:camp.id});
  // City-states are not religious target cities. Request an actual successful
  // missionary action instead. Only offer advanced jobs with a plausible actor.
  const units=g.units.filter(u=>u.owner===p.id&&u.hp>0);
  if(usesStateTrade(g)&&p.explored.includes(s.tile)&&units.some(u=>u.type==='trader')&&
    !g.routes.some(r=>r.owner===p.id&&r.to===cityStateOwner(s.id))&&
    g.cities.some(c=>c.owner===p.id&&dist(g.map.tiles[c.tile],center,g.map)<=15))choices.push({kind:'tradeRoute'});
  if(p.greatPeople&&Object.values(p.greatPeople.points).some(n=>n>0))choices.push({kind:'greatPerson'});
  if(p.religion&&units.some(u=>u.charges>0&&['missionary','apostle'].includes(u.type)&&(u.religionOwner??p.id)===p.id))choices.push({kind:'spread'});
  return choices;
}

export function maintainCityStateQuest(g,s,p,canQueue){
  s.quests??={};
  if(!eligible(s,p)){if(s.capturedBy!==null||s.wars.includes(p?.id)||!p?.alive)delete s.quests[p?.id];return;}
  const previous=s.quests[p.id];
  if(previous&&previous.expiresTurn>g.turn&&!(previous.status==='active'&&previous.kind==='camp'&&!g.map.tiles[previous.tile].camp))return;
  if(typeof canQueue!=='function')return;
  const all=options(g,s,p,canQueue);
  // Prefer a fresh kind when there is a second legitimate option.
  const fresh=all.filter(q=>q.kind!==previous?.kind),pool=fresh.length?fresh:all;
  if(!pool.length){delete s.quests[p.id];return;}
  const pick=pool[seedNumber(g.seed+':city-quest:'+s.id+':'+p.id+':'+g.turn)%pool.length];
  s.quests[p.id]={...pick,issuedTurn:g.turn,expiresTurn:g.turn+interval(g),status:'active'};
}

const same=(q,job)=>q.kind===job.kind&&(q.kind==='camp'?q.tile===job.tile:!q.item||baseItem(q.item)===baseItem(job.item));
export function creditCityStateQuest(g,p,job,emit){
  for(const s of g.cityStates?.states||[]){
    const q=s.quests?.[p.id];
    if(!q||q.status!=='active'||q.expiresTurn<=g.turn||!eligible(s,p)||!same(q,job)||q.kind==='tradeRoute'&&job.state!==s.id)continue;
    q.status='completed';q.completedTurn=g.turn;
    s.envoys[p.id]=(s.envoys[p.id]||0)+1;
    p.planRevision=(p.planRevision||0)+1;
    // Deliberately no tile: another seat seeing the city-state must not learn our quest.
    emit?.(g,'diplomacy',`完成${s.name}委托，使节已派驻该城邦（+1）。`,p.id);
  }
}

export function cityStateQuestLabel(q){
  if(q.kind==='eureka')return '触发一次科技尤里卡';
  if(q.kind==='inspiration')return '触发一次市政灵感';
  if(q.kind==='camp')return '清除指定蛮族营寨';
  if(q.kind==='tradeRoute')return '建立通往本城邦的商路';
  if(q.kind==='greatPerson')return '招募或赞助一位伟人';
  if(q.kind==='spread')return '向一座城市传播本国信仰';
  return q.kind==='train'?'招募'+UNITS[q.item].name:'建成'+BUILDINGS[q.item].name;
}

export function projectedCityStateQuest(g,s,p){
  const q=s.quests?.[p?.id];
  if(!q||!p.alive||q.expiresTurn<=g.turn||s.capturedBy!==null||s.wars.includes(p.id)||(q.status==='active'&&!eligible(s,p)))return undefined;
  return {...q,label:cityStateQuestLabel(q),remaining:q.expiresTurn-g.turn,reward:{envoys:1,state:s.id}};
}

export function cityStateQuestHints(g,p){
  const production=new Map(),camps=new Map(),markets=new Map(),actions=new Map();
  for(const s of g.cityStates?.states||[]){
    const q=s.quests?.[p.id];if(!q||q.status!=='active'||q.expiresTurn<=g.turn||!eligible(s,p))continue;
    if(q.kind==='tradeRoute'){markets.set(cityStateOwner(s.id),30);continue;}
    if(q.kind==='spread'||q.kind==='greatPerson'){
      for(const action of q.kind==='spread'?['spread']:['recruitGreatPerson','patronizeGreatPerson'])actions.set(action,Math.min(45,(actions.get(action)||0)+22));
      continue;
    }
    const map=q.kind==='camp'?camps:q.item?production:null;if(!map)continue;
    const key=q.kind==='camp'?q.tile:baseItem(q.item);
    map.set(key,Math.min(45,(map.get(key)||0)+22));
  }
  return {production,camps,markets,actions};
}
