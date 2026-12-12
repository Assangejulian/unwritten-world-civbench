import {gamePace} from './rules.mjs';
import {victoryEnabled} from './victory-rules.mjs';

// The rule version is fixed when the world is created. In-flight v1 worlds are not migrated.
export const SPACE_RACE_VERSION=2;
const OLD_PROJECTS=Object.freeze(['satellite','moon','colony']);
const NEW_PROJECTS=Object.freeze(['satellite','moon','mars_colony','exoplanet']);
export const spaceProjects=g=>g.settings?.spaceRace===2?NEW_PROJECTS:OLD_PROJECTS;
export const lastSpaceProject=g=>spaceProjects(g).at(-1);
export const nextSpaceProject=(g,p)=>spaceProjects(g)[p.spaceStage];
export const EXPEDITION_LIGHT_YEARS=50;
export const MAX_EXPEDITION_DISRUPTIONS=2;
const MAX_BOOSTS={ground:1,orbital:2};
export const flightSpeed=s=>1+(s.boosts?.ground||0)+(s.boosts?.orbital||0);
export const hasSpaceRace=g=>[1,SPACE_RACE_VERSION].includes(g.settings?.spaceRace);
const enabled=g=>hasSpaceRace(g)&&victoryEnabled(g,'science');
const paceRounds=(g,n,min)=>Math.max(min,Math.round(n*gamePace(g).factor));
export const expeditionRounds=g=>paceRounds(g,40,8);
export const disruptionRounds=g=>paceRounds(g,5,2);

export function validateSpaceRace(g){
  if(g.settings.spaceRace!==undefined&&!hasSpaceRace(g))throw Error('Invalid space race rules.');
  const final=spaceProjects(g).length;
  for(const p of g.players){
    if(g.settings.spaceRace===2&&(!Number.isInteger(p.spaceStage)||p.spaceStage<0||p.spaceStage>final))throw Error('Invalid space stage.');
    const s=p.spaceExpedition;
    if(s===undefined){
      if(hasSpaceRace(g)&&p.spaceStage>=final)throw Error('Missing launched expedition.');
      continue;
    }
    if(!hasSpaceRace(g)||p.spaceStage!==final||!s||typeof s!=='object'||Array.isArray(s)||
        !Number.isSafeInteger(s.launchedRound)||s.launchedRound<1||s.launchedRound>g.turn||
        !Number.isSafeInteger(s.lastRound)||s.lastRound<s.launchedRound||s.lastRound>g.turn||
        !Number.isSafeInteger(s.travel)||s.travel<0||s.travel>expeditionRounds(g)||s.travel>(s.lastRound-s.launchedRound)*flightSpeed(s)||
        s.boosts!==undefined&&(!s.boosts||Object.keys(s.boosts).length!==2||
          Object.entries(MAX_BOOSTS).some(([key,max])=>!Number.isSafeInteger(s.boosts[key])||s.boosts[key]<0||s.boosts[key]>max))||
        !Number.isSafeInteger(s.hold)||s.hold<0||s.hold>disruptionRounds(g)||
        !Number.isSafeInteger(s.disruptions)||s.disruptions<0||s.disruptions>MAX_EXPEDITION_DISRUPTIONS||
        s.hold>0&&(!s.disruptions||s.travel===expeditionRounds(g)))throw Error('Invalid expedition record.');
  }
}
export function launchExpedition(g,p,event){
  if(!hasSpaceRace(g)||p.spaceStage!==spaceProjects(g).length||p.spaceExpedition)return false;
  p.spaceExpedition={launchedRound:g.turn,lastRound:g.turn,travel:0,hold:0,disruptions:0};
  event?.(g,'space',enabled(g)?'星际远征已启航，抵达目标星系后才结算科技胜利。':'星际远征已启航。本局未启用科技胜利。',p.id);
  // The geopolitical race is news; exact identity and all ground locations remain fogged.
  if(enabled(g))event?.(g,'space','检测到一支星际远征队出发。世界排名「科技」已更新航程。');
  return true;
}
export function advanceExpeditions(g){
  if(!hasSpaceRace(g))return;
  const round=g.turn-1,goal=expeditionRounds(g);
  for(const p of g.players){
    const s=p.spaceExpedition;
    if(!p.alive||!s||s.lastRound>=round||s.travel>=goal)continue;
    s.lastRound=round;
    if(s.hold>0)s.hold--;
    else s.travel=Math.min(goal,s.travel+flightSpeed(s));
  }
}
export function expeditionProgress(g,p){
  const s=p.spaceExpedition;if(!hasSpaceRace(g)||!s)return undefined;
  const target=expeditionRounds(g),arrived=s.travel>=target;
  return {
    distance:Math.floor(EXPEDITION_LIGHT_YEARS*s.travel/target),
    target:EXPEDITION_LIGHT_YEARS,remaining:arrived?0:Math.ceil((target-s.travel)/flightSpeed(s))+s.hold,
    delayed:s.hold,arrived,disruptions:s.disruptions
  };
}
export const remainingSupportSlots=(p,mode)=> (MAX_BOOSTS[mode]||0)-(p.spaceExpedition?.boosts?.[mode]||0);
export function canAccelerateExpedition(g,p,mode){
  const s=p?.spaceExpedition;
  return !!(enabled(g)&&p?.alive&&MAX_BOOSTS[mode]&&s&&s.travel<expeditionRounds(g)&&remainingSupportSlots(p,mode)>0);
}
export function accelerateExpedition(g,p,mode,event){
  if(!canAccelerateExpedition(g,p,mode))return false;
  const s=p.spaceExpedition;s.boosts??={ground:0,orbital:0};s.boosts[mode]++;
  event?.(g,'space',`远征提速：预计 ${expeditionProgress(g,p).remaining} 轮抵达。`,p.id);
  return true;
}
export function scienceComplete(g,p){
  return p.spaceStage===spaceProjects(g).length&&(!hasSpaceRace(g)||!!expeditionProgress(g,p)?.arrived);
}
export function canDelayExpedition(g,target){
  const s=target?.spaceExpedition;
  return !!(enabled(g)&&target?.alive&&s&&s.travel<expeditionRounds(g)&&s.hold===0&&s.disruptions<MAX_EXPEDITION_DISRUPTIONS);
}
export function delayExpedition(g,target,event){
  if(!canDelayExpedition(g,target))return 0;
  const s=target.spaceExpedition,delay=disruptionRounds(g);
  s.hold=delay;s.disruptions++;
  event?.(g,'space',`星际远征地面支援被干扰，预计晚 ${delay} 轮抵达。`,target.id);
  return delay;
}
export function spaceRaceView(g,view){
  if(!enabled(g))return undefined;
  const self=g.players[view],signals=[];
  for(const p of g.players){
    if(!p.alive||!p.spaceExpedition)continue;
    const {distance,target,remaining,delayed,arrived}=expeditionProgress(g,p);
    const identified=view<0||view===p.id||self?.met?.includes(p.id);
    signals.push({player:identified?p.id:null,distance,target,remaining,delayed,arrived});
  }
  // Countdown and distance can be public. Don't attach stable ids to unknown competitors.
  signals.sort((a,b)=>a.remaining-b.remaining||b.distance-a.distance||(a.player??-1)-(b.player??-1));
  const active=self?.spaceExpedition;
  return {warningRounds:paceRounds(g,8,5),signals,...(active?{
    support:{speed:flightSpeed(active),boosts:{ground:0,orbital:0,...active.boosts},limits:{...MAX_BOOSTS}}
  }:{})};
}
