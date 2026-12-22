import {mountLmDefs} from './leader-insignia.js';
export {lmIcon,LM_ICON_KEYS,mountLmDefs} from './leader-insignia.js';
// Small leader avatars anywhere in the HUD open the meeting with that leader.
function avatarDelegate(e){const img=e.target.closest?.('img.cr-face,img.leader-avatar,.cr-face');if(!img||e.target.closest('[data-history-pick],[data-congress-target],[data-meeting],[data-court-target],[data-b4-leader],[data-audience]'))return;const src=img.getAttribute?.('src')||'',m=src.match(/leaders\/([^/]+?)-small\.webp/);const g=window.__civ?.game;if(!m||!g||!window.__hexUi?.openLeader)return;const o=g.players?.find(p=>p.leaderKey===decodeURIComponent(m[1]));if(!o)return;e.preventDefault();e.stopPropagation();window.__hexUi.openLeader(o.id);}
if(typeof document!=='undefined'&&!window.__lmDelegate){window.__lmDelegate=true;document.addEventListener('click',avatarDelegate,true);const ready=()=>mountLmDefs();document.readyState==='loading'?document.addEventListener('DOMContentLoaded',ready):ready();}

export function leaderMood(game,me,other){
 const r=me?.relations?.[other.id],att=other.attitudeToward,op=att?.opinion;
 const edge=game.court?.relations?.find(x=>x.from===other.id&&x.to===me?.id||x.to===other.id&&x.from===me?.id);
 const theirSide=edge?.from===other.id?edge?.a:edge?.b;
 const gr=theirSide?.grievances??other.relations?.[me?.id]?.grievances??0;
 const result=(k,label)=>({k,label,t:label+(Number.isFinite(op)?' · 态度 '+(op>0?'+':'')+op:'')+(gr>0?' · 不满度 '+Math.round(gr):'')});
 if(r?.status==='war')return result('war','交战中');
 if(r?.status==='alliance')return result('ally','同盟');
 if(gr>=70||op<=-45||att?.denounced)return result('red','非常不满');
 if(gr>=40||op<=-15)return result('yellow','不满');
 if(op>=25||att?.friend||(r?.friendUntil||0)>(game.realtime?.time??game.turn*20))return result('green','友善');
 return result('neutral','中立');
}
// Use the same mood badge on the map and in the audience.
const moodMark={
 home:'M4 8l4 3 4-6 4 6 4-3-2 9H6ZM6 20h12',
 neutral:'M8 8v2m8-2v2M8 16h8',
 green:'M8 8v2m8-2v2M6.5 14q5.5 8 11 0',
 yellow:'M8 8v2m8-2v2M7 17q5-5 10 0',
 red:'M5 6l5 3m9-3-5 3M8 10v1m8-1v1M7 18q5-7 10 0',
 ally:'M5 7l7-3 7 3v6q0 4-7 8-7-4-7-8ZM8 12l3 3 5-6',
 war:'M4 4l15 15m1-15L5 19M3 16l5 5m8 0 5-5'
};
export const moodBadge=k=>`<svg viewBox="0 0 24 24" aria-hidden="true" class="b4-mood ${k}"><path stroke="${['war','ally','home'].includes(k)?'#ffeaca':'#241912'}" stroke-linejoin="round" d="${moodMark[k]||moodMark.neutral}"/></svg>`;
