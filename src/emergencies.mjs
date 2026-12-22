// The initial intervention ballot is unchanged. This second phase scores the
// actual aid delivered and the defense/recapture of the named city.
import {UNITS,dist,gamePace} from './rules.mjs';

export const EMERGENCY_RULES={minTurns:6,baseTurns:12,maxTurns:30,radius:3,guardPoints:3,rewardFavor:30};
const int=(n,min,max)=>Number.isSafeInteger(n)&&n>=min&&n<=max;
const finite=n=>Number.isFinite(n)&&n>=0;
const plain=o=>!!o&&typeof o==='object'&&!Array.isArray(o);
const active=a=>a.emergency?.status==='active';
const cityOf=(g,a)=>g.cities.find(c=>c.id===a.city);
const knowledge=(g,view,id)=>view<0||id===view||!!g.players[view]?.met.includes(id);

export function validateEmergency(g,a){
  if(a.cityName!==undefined&&(typeof a.cityName!=='string'||!a.cityName||a.cityName.length>100))return false;
  if(a.tile!==undefined&&!int(a.tile,0,g.map.tiles.length-1))return false;
  if(a.emergency===undefined)return true;
  const e=a.emergency;
  return a.status==='resolved'&&plain(e)&&['active','succeeded','failed','cancelled'].includes(e.status)&&finite(e.openedAt)&&e.openedAt>=a.endsAt&&finite(e.deadline)&&
    (e.deadline-e.openedAt)/20>=EMERGENCY_RULES.minTurns&&(e.deadline-e.openedAt)/20<=EMERGENCY_RULES.maxTurns&&
    int(e.lastScoredTurn,1,g.turn)&&typeof e.recapture==='boolean'&&plain(e.points)&&Object.entries(e.points).every(([id,score])=>String(+id)===id&&g.players[id]&&['aid','join'].includes(a.votes[id]?.choice)&&int(score,0,120))&&
    Array.isArray(e.winners)&&new Set(e.winners).size===e.winners.length&&e.winners.every(id=>int(id,0,g.players.length-1)&&e.points[id]>0)&&
    (e.status==='active'?e.resolvedAt===undefined&&!e.winners.length:finite(e.resolvedAt)&&e.resolvedAt>=e.openedAt&&(e.status==='succeeded'||!e.winners.length));
}

export function openTimedEmergency(g,a,now,emit){
  const c=cityOf(g,a);if(!c)return;
  const delivered=Object.entries(a.votes).filter(([,v])=>v.result==='joined'||v.result==='delivered');
  // No one intervened. Keep the historical vote but don't show an empty timed mission.
  if(!delivered.length)return;
  const length=Math.max(EMERGENCY_RULES.minTurns,Math.min(EMERGENCY_RULES.maxTurns,Math.round(EMERGENCY_RULES.baseTurns*gamePace(g).factor)));
  a.emergency={status:'active',openedAt:now,deadline:now+length*20,lastScoredTurn:g.turn,recapture:c.owner!==a.defender,winners:[],points:Object.fromEntries(delivered.map(([id,v])=>[id,Math.floor((v.deliveredGold||0)/15)+(v.deliveredResource?5:0)]))};
  const goal=a.reason==='stateLiberation'?'恢复城邦独立':c.owner===a.defender?'守住城市':'夺回城市';
  emit(g,'diplomacy','国际紧急援助已开启，请在限期内'+goal+'。',a.defender,null,delivered.map(([id])=>+id));
}

export function finishTimedEmergency(g,a,status,now,emit){
  if(!active(a))return;
  const e=a.emergency;e.status=status;e.resolvedAt=now;
  if(status==='succeeded'){
    const scores=Object.entries(e.points).filter(([id,n])=>g.players[id]?.alive&&n>0),best=Math.max(0,...scores.map(([,n])=>n));
    e.winners=scores.filter(([,n])=>n===best).map(([id])=>+id);
    for(const id of e.winners){const p=g.players[id];p.diplomaticFavor=Math.min(1e7,(p.diplomaticFavor||0)+EMERGENCY_RULES.rewardFavor);p.planRevision=(p.planRevision||0)+1;}
  }
  const title=a.cityName||cityOf(g,a)?.name||'目标城市';
  emit?.(g,'diplomacy',`${title}的紧急援助${status==='succeeded'?'成功':status==='cancelled'?'取消':'失败'}${e.winners.length?'；首功奖励 '+EMERGENCY_RULES.rewardFavor+' 外交支持':''}。`,a.defender,null,Object.keys(e.points).map(Number));
}

export function settleTimedEmergencies(g,now,emit){
  for(const a of g.diplomacy.agendas){
    if(!active(a))continue;
    const c=cityOf(g,a),e=a.emergency;
    // Annexed city records disappear on release or razing. Only independence wins.
    if(a.reason==='stateLiberation'){
      const s=g.cityStates.states.find(s=>s.tile===a.tile);
      if(s&&!s.razed&&s.capturedBy===null&&now<=e.deadline){finishTimedEmergency(g,a,'succeeded',now,emit);continue;}
      if(!c||now>=e.deadline){finishTimedEmergency(g,a,'failed',now,emit);continue;}
    }
    if(!c){finishTimedEmergency(g,a,'failed',now,emit);continue;}
    if(now>=e.deadline){finishTimedEmergency(g,a,c.owner===a.defender?'succeeded':'failed',now,emit);continue;}
    if(a.reason!=='stateLiberation'&&!g.players[a.defender].alive){
      // An intact occupied city may still be liberated. A third party's cession
      // cannot revive an eliminated civilization or count as coalition aid.
      if(c.owner!==a.attacker){finishTimedEmergency(g,a,'failed',now,emit);continue;}
    }
    if(e.lastScoredTurn>=g.turn)continue;
    e.lastScoredTurn=g.turn;
    const center=g.map.tiles[c.tile],guards={};
    for(const u of g.units){
      if(u.hp<=0||a.votes[u.owner]?.result!=='joined'||g.players[u.owner]?.relations[a.attacker]?.status!=='war'||UNITS[u.type]?.civilian||UNITS[u.type]?.domain==='air')continue;
      if(dist(g.map.tiles[u.tile],center,g.map)>EMERGENCY_RULES.radius)continue;
      guards[u.owner]=Math.min(EMERGENCY_RULES.guardPoints,(guards[u.owner]||0)+1);
    }
    for(const [id,n]of Object.entries(guards))e.points[id]=(e.points[id]||0)+n;
  }
}

export function emergencyLiberationRecipient(g,c,player){
  const now=g.realtime?.time??g.turn*20;
  const mission=g.diplomacy?.agendas.find(a=>a.reason!=='stateLiberation'&&a.city===c.id&&active(a)&&now<a.emergency.deadline&&a.attacker===c.capturePending?.previousOwner&&a.votes[player.id]?.result==='joined');
  return mission?g.players[mission.defender]:null;
}

export function emergencyView(g,a,view,now){
  const e=a.emergency;if(!e)return undefined;
  const known=id=>knowledge(g,view,id);
  return {...e,points:Object.fromEntries(Object.entries(e.points).filter(([id])=>known(+id))),winners:e.winners.filter(known),remaining:Math.max(0,Math.ceil((e.deadline-now)/20)),rewardFavor:EMERGENCY_RULES.rewardFavor};
}
