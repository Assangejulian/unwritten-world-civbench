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
 const result=(k,label)=>({k,label,t:label+(Number.isFinite(op)?' · 态度 '+(op>0?'+':'')+Math.round(op):'')+(gr>0?' · 不满度 '+Math.round(gr):'')});
 if(r?.status==='war')return result('war','交战中');
 if(r?.status==='alliance')return result('ally','同盟');
 if(gr>=70||op<=-45||att?.denounced)return result('red','非常不满');
 if(gr>=40||op<=-15)return result('yellow','不满');
 if(op>=25||att?.friend||(r?.friendUntil||0)>(game.realtime?.time??game.turn*20))return result('green','友善');
 return result('neutral','中立');
}
