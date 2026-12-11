import {ruleHelp} from './rule-help.js';
// The authority publishes only progress and identities already visible to this seat.
export function flightText(f,unit='回合'){
 if(f.arrived)return `已抵达 · ${f.target} 光年`;
 return `${f.distance}/${f.target} 光年 · 还需 ${f.remaining} ${unit}${f.delayed?'（地面支援受干扰）':''}`;
}
export function scienceClock(g){return g.settings?.playMode==='turns'?'回合':'周期';}
export function raceSignalName(g,s){
 return s.player==null?'未确认文明':g.players.find(o=>o.id===s.player)?.short||'已知文明';
}
export function spaceRacePanel(g,esc){
 const trips=g.scienceRace?.signals||[];
 if(!trips.length)return '';
 const unit=scienceClock(g),support=g.scienceRace?.support;
 return `<section class="cr-space-race" aria-label="星际远征"><h3>星际远征 ${ruleHelp('远征说明', '在航天港完成地面或轨道激光站可为自己的远征提速。密使可干扰已侦察到的对手航天港，每支远征最多被拖延两次。')}</h3>${support?`<small>本国航速 ×${support.speed} · 地面 ${support.boosts.ground}/${support.limits.ground} · 轨道 ${support.boosts.orbital}/${support.limits.orbital}</small>`:''}<ol>${trips.map(t=>{const pct=Math.max(0,Math.min(100,(t.distance/Math.max(1,t.target))*100));return `<li class="${t.arrived?'is-arrived':''}"><div><span>${esc(raceSignalName(g,t))}</span><strong>${esc(flightText(t,unit))}</strong></div><div class="r6-star-telemetry" style="--sr:${pct}%"><span class="r6-star-rail" aria-hidden="true"><i class="r6-star-fill"></i><em class="r6-star-probe">✦</em></span><meter aria-label="已行进光年" min="0" max="${t.target}" value="${t.distance}"></meter></div></li>`;}).join('')}</ol></section>`;
}
export function createSpaceRaceWarnings(){
 let signature='',announced=false,urgent=false;
 return (g,view,session)=>{
   const scope=g.id+':'+view;
   if(scope!==signature){signature=scope;announced=false;urgent=false;}
   if(view<0||g.winner||!g.players.find(p=>p.id===view)?.manual||
     session?.mode==='turns'&&(session.activePlayer!==view||session.phase==='ai'||session.busy))return null;
   // signals are already sorted by the server. Never inspect an unmet civilization's row.
   const next=g.scienceRace?.signals.find(s=>s.player!==view&&!s.arrived);
   if(!next)return null;
   const alarming=next.remaining<=g.scienceRace.warningRounds;
   // A named dispatch already occupies the compact HUD. Keep the fallback
   // for a publicly visible but unidentified expedition, not a second alert.
   if(alarming&&g.victoryThreat)return null;
   if(alarming?urgent:announced)return null;
   announced=true;if(alarming)urgent=true;
   const name=raceSignalName(g,next);
   return {urgent:alarming,text:`${alarming?'科技胜利预警':'星际竞赛'}：${name}的远征队还需 ${next.remaining} ${scienceClock(g)}抵达。详情见「世界排名 · 科技」。`};
 };
}
