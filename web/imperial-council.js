import {leaderInsignia} from './leader-insignia.js';
import {BUILDINGS,UNITS,leaderDistrict,districtVariantDescription,districtBuildingPerk,RESOURCES,leaderFor,CIVICS,GOVERNMENTS} from '/rules.mjs';
import {AGENDAS,agendaEffect} from './national-agendas.js';
import {lmIcon,mountLmDefs,leaderMood,moodBadge} from './leader-meeting.js';
const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const safeAct=async(fn,a,p)=>{try{return await fn(a,p,{rethrow:true});}catch{return null;}};
const labels={requestPromise:'外交承诺',friendship:'宣布友谊',delegation:'派遣使团',embassy:'建立大使馆',typedAlliance:'缔结同盟',tradeDeal:'交易',demand:'索取',denounce:'公开谴责',formalWar:'正式战争',surpriseWar:'突袭战争'};
const icons={friendship:'❧',delegation:'✉',embassy:'⚑',typedAlliance:'⚭',tradeDeal:'⚖',demand:'◈',denounce:'♜',formalWar:'⚔',surpriseWar:'⚡'};
const GREETINGS={
 qin:'六王毕，四海一。远使见朕，所奏何事？',
 'han-wudi':'大汉旌旗万里，远客既入未央宫，且陈来意。',
 taizong:'长安朝会正闲，贵使不妨直言以告。',
 'wu-zetian':'明堂铜匦垂听四方，贵邦有何良策相商？',
 sejong:'集贤殿墨香未散，愿闻贵使济世之言。',
 tokugawa:'江户城门重重，来使既登殿前，请依礼进言。',
 alexander:'营外战马正嘶，痛快些，你是来饮酒还是结盟？',
 caesar:'军团营垒之间不尚虚言，请直陈你的提议。',
 augustus:'罗马秩序之下万邦安宁，贵使带来何方消息？',
 pericles:'雅典公民珍视言辞与契约，请在此陈说。',
 cyrus:'波斯驿道不阻来客，请畅所欲言。',
 darius:'二十行省皆奉王诏，贵使有何国书呈递？',
 cleopatra:'亚历山大港海风正暖，且看你能否带来令本皇心动的提案。',
 hatshepsut:'阿蒙神庙香烟袅袅，你是带着商队还是礼书而来？',
 ramesses:'卡纳克的石柱正待刻录新的功业，说出你的来意吧。',
 ashoka:'法敕碑下不论强弱，但求百姓安乐，请讲。',
 chandragupta:'孔雀王庭重实利、守盟约，你有何条件尽管摆上台面。',
 saladin:'清泉与书卷敬候远客，愿此次会谈不负信义二字。',
 suleiman:'帝国海关与御前议事已备妥，请呈你的照会。',
 genghis:'长生天底下最讨厌绕弯子，有话快说！',
 'mansa-musa':'骆驼铃声远道而来辛苦了，是谈商路、黄金还是书卷？',
 shaka:'祖鲁勇士不爱废话，朋友或对手，今日总要有个痛快话。',
 elizabeth:'潮汐不等人，远航的船队和契约都讲究干脆。请讲吧。',
 peter:'圣彼得堡的船坞正响个不停，你有新技艺还是新条约？',
 pachacuti:'云端石阶远迎贵客，愿与贵邦商议群山与城邦之好。'
};
const stripDialoguePrefix=(text,name)=>name&&text?.startsWith(name+'：')?text.slice(name.length+1):text;
let selectedGovernor='gov_agrarian',govPanel=null,draftKind='tradeDeal',draft={give:{},receive:{},durationTurns:30};
const time=g=>g.realtime?.time??g.turn*20;
const action=(a,label,disabled=false,extra='')=>`<button class="ic-action" data-imperial-action="${esc(JSON.stringify(a))}" ${disabled?'disabled':''} ${extra}>${label}</button>`;
const face=p=>`<img class="ic-portrait" src="/assets/leaders/${esc(p.leaderKey)}.webp" alt="${esc(leaderFor(p).name)}">`;
const smallFace=p=>`<img src="/assets/leaders/${esc(p.leaderKey)}-small.webp" alt="">`;
function bind(root,p,{control,act,redraw}){root.querySelectorAll('[data-imperial-action]').forEach(button=>button.onclick=async()=>{if(!control||button.disabled)return;button.disabled=true;try{await safeAct(act,JSON.parse(button.dataset.imperialAction),p.id,{rethrow:true});}catch{}finally{redraw?.();}});}
function bilateral(g,p,target){const edge=g.court?.relations.find(r=>r.from===p.id&&r.to===target||r.to===p.id&&r.from===target);return edge?edge.from===p.id?{ours:edge.a,theirs:edge.b}:{ours:edge.b,theirs:edge.a}:{ours:p.relations?.[target]||{},theirs:{}};}
const tension=r=>Math.max(0,Math.round((r.grievances||0)+(r.borderPressure||0)+(r.militaryPressure||0)));
function bundleSummary(g,b){const names=[];if(b.gold)names.push(`${b.gold} 金币`);if(b.goldPerTurn)names.push(`${b.goldPerTurn} 金币／周期`);if(b.faith)names.push(`${b.faith} 信仰`);if(b.favor)names.push(`${b.favor} 外交支持`);for(const r of b.resources||[])names.push(`${RESOURCES[r.key]?.name} × ${r.amount}`);if(b.cities?.length)names.push(`${b.cities.length} 城市`);if(b.works?.length)names.push(`${b.works.length} 巨作`);if(b.prisoners?.length)names.push(`${b.prisoners.length} 被俘间谍`);if(b.openBorders)names.push('开放边界');return names.join(' · ')||'—';}
const RES_LABEL={gold:'金币',goldPerTurn:'分期金币',faith:'信仰',favor:'外交支持',openBorders:'开放边界'};
let meetView='meet';
function itemCard(side,inner,icon,name,meta,on,disabled){return `<label class="lm-item${on?' on':''}${disabled?' off':''}">${lmIcon(icon)}<span class="lm-item-name">${esc(name)}${meta?`<small>${esc(meta)}</small>`:''}</span>${inner}</label>`;}
function assets(catalogue,side,disabled){if(!catalogue)return '<p class="lm-none">—</p>';const b=draft[side],number=(key,icon,name,max,meta)=>itemCard(side,`<input type="number" data-deal-side="${side}" data-deal-key="${key}" min="0" max="${max}" step="1" value="${b[key]||0}" ${disabled?'disabled':''} aria-label="${esc(name)}">`,icon,name,meta,(b[key]||0)>0,disabled),check=(key,id,icon,label,meta)=>itemCard(side,`<input type="checkbox" data-deal-side="${side}" data-deal-list="${key}" value="${id}" ${(b[key]||[]).includes(id)?'checked':''} ${disabled?'disabled':''}>`,icon,label,meta,(b[key]||[]).includes(id),disabled);
 return `<div class="lm-group"><h5>财富</h5>${number('gold','gold','金币',catalogue.gold,'可用 '+catalogue.gold)}${number('goldPerTurn','goldPerTurn','分期金币',500,'每周期')}${number('faith','faith','信仰',catalogue.faith,'可用 '+catalogue.faith)}${number('favor','favor','外交支持',Math.min(10000,catalogue.favor||0),'可用 '+(catalogue.favor||0))}</div><div class="lm-group"><h5>协定</h5>${itemCard(side,`<input type="checkbox" data-deal-side="${side}" data-deal-key="openBorders" ${b.openBorders?'checked':''} ${disabled?'disabled':''}>`,'openBorders','开放边界','协定期限内',!!b.openBorders,disabled)}</div><div class="lm-group"><h5>资源</h5>${catalogue.resources.map(r=>itemCard(side,`<input type="number" data-deal-side="${side}" data-deal-resource="${r.key}" min="0" max="${Math.min(3,r.amount)}" value="${b.resources?.find(v=>v.key===r.key)?.amount||0}" ${disabled?'disabled':''} aria-label="${esc(RESOURCES[r.key]?.name)}">`,'res-'+r.key,RESOURCES[r.key]?.name||r.key,'持有 '+r.amount,(b.resources?.find(v=>v.key===r.key)?.amount||0)>0,disabled)).join('')||'<small class="lm-none">无可交易资源</small>'}</div><div class="lm-group"><h5>城市与巨作</h5>${catalogue.cities.map(c=>check('cities',c.id,'city',c.name,'城市')).join('')}${catalogue.works.map(w=>check('works',w.id,'work',w.title,'巨作')).join('')}${!catalogue.cities.length&&!catalogue.works.length?'<small class="lm-none">—</small>':''}</div>${catalogue.prisoners?.length?`<div class="lm-group"><h5>被俘间谍</h5>${catalogue.prisoners.map(s=>check('prisoners',s.id,'prisoner','情报员 '+s.id,'可交换')).join('')}</div>`:''}`;
}
function chips(g,b,side,cat){const out=[],c=(icon,label,key)=>out.push(`<button type="button" class="lm-chip" data-chip="${esc(key)}" data-chip-side="${side}" title="移除">${lmIcon(icon)}<span>${esc(label)}</span></button>`);if(b.gold)c('gold',`${b.gold} 金币`,'gold');if(b.goldPerTurn)c('goldPerTurn',`${b.goldPerTurn} 金币／周期`,'goldPerTurn');if(b.faith)c('faith',`${b.faith} 信仰`,'faith');if(b.favor)c('favor',`${b.favor} 外交支持`,'favor');if(b.openBorders)c('openBorders','开放边界','openBorders');for(const r of b.resources||[])c('res-'+r.key,`${RESOURCES[r.key]?.name} × ${r.amount}`,'res:'+r.key);for(const id of b.cities||[])c('city',cat?.cities.find(x=>x.id===id)?.name||'城市','cities:'+id);for(const id of b.works||[])c('work',cat?.works.find(x=>x.id===id)?.title||'巨作','works:'+id);for(const id of b.prisoners||[])c('prisoner','情报员 '+id,'prisoners:'+id);return out.join('')||'<small class="lm-none">尚未选择</small>';}
const accessNames=['无','有限','公开','机密','绝密'];
const treatyNames={alliance:'同盟',friendship:'友谊',war:'交战中',denounced:'谴责',peace:'和平',truce:'停战'};
const charterLines={
 qin:'千里同轨，天下方能通行。','han-wudi':'驿骑西去，且看群山之外还有多少城郭。',
 taizong:'四方来朝，也当听四方之言。','wu-zetian':'铜匦已开，天下之事，皆可上闻。',
 sejong:'愿田间的百姓，也能读懂自己的文字。',tokugawa:'关隘有守，城下方能安居。',
 alexander:'翻过前面那座山，我们再看地图的边界。',caesar:'架桥渡河，军团明日便在对岸扎营。',
 augustus:'愿罗马的孩子生在和平，长在和平。',pericles:'在雅典，每一位公民都有发言之地。',
 cyrus:'王道所至，诸城皆可各安其俗。',darius:'驿站之间，传递的是整个帝国的消息。',
 cleopatra:'尼罗河的风会把远方的商船送来。',hatshepsut:'向蓬特扬帆，把乳香树带回两岸。',
 ramesses:'石匠们已在等候，今日要刻下什么功业？',ashoka:'让远行的人沿途都有树荫和清水。',
 chandragupta:'守好边境，方可从容谋划天下。',saladin:'让求学者和朝圣者都能平安抵达。',
 suleiman:'公正的法令，须在每一座城里生效。',genghis:'马蹄踏过草原，地平线上又升起一轮朝阳。',
 'mansa-musa':'让商队带回黄金，也带回书卷。',shaka:'号角响起时，两翼须如一人。',
 elizabeth:'随潮水出航吧，远方的港口在等着我们。',peter:'先学会造船，再把目光投向大海。',
 pachacuti:'顺着山势开出梯田，云上也会有收成。'
};
const signed=value=>value>0?'+'+value:String(value||0);
function score(value){
 return `<b class="lm-value" data-sign="${Math.sign(value)||0}">${esc(signed(value))}</b>`;
}
// Keep long disclosures outside the scrolling column. Templates never expose
// unprojected agendas. Keyboard focus and touch can open the same details.
function hint(key,label,body){
 return `<button type="button" class="lm-hint" data-hint="${key}">${label}<template>${body}</template></button>`;
}
function wireHints(stage){
 const tip=document.createElement('div');
 tip.id='lm-tooltip';tip.setAttribute('role','tooltip');tip.hidden=true;
 stage.append(tip);
 let current,leaveTimer;
 function hide(){
   clearTimeout(leaveTimer);
   current?.removeAttribute('aria-describedby');
   current=null;tip.hidden=true;tip.replaceChildren();
 }
 function show(button){
   clearTimeout(leaveTimer);
   if(button===current)return;
   hide();
   current=button;
   button.setAttribute('aria-describedby',tip.id);
   tip.replaceChildren(button.querySelector('template').content.cloneNode(true));
   tip.hidden=false;
   const pos=button.getBoundingClientRect(),box=stage.getBoundingClientRect();
   const w=tip.offsetWidth,h=tip.offsetHeight,pad=12;
   const x=pos.left-box.left,y=pos.top-box.top;
   let top=y+pos.height+10;
   if(top+h>box.height-pad)top=y-h-10;
   tip.style.left=Math.max(pad,Math.min(x,box.width-w-pad))+'px';
   tip.style.top=Math.max(pad,Math.min(top,box.height-h-pad))+'px';
 }
 for(const button of stage.querySelectorAll('[data-hint]')){
   button.onpointerenter=e=>{if(e.pointerType!=='touch')show(button);};
   button.onpointerleave=e=>{
     if(e.pointerType!=='touch'&&button===current)leaveTimer=setTimeout(hide,120);
   };
   button.onfocus=()=>show(button);
   button.onblur=()=>{if(button===current&&!tip.matches(':hover'))hide();};
   if(!button.hasAttribute('data-visit'))button.onclick=()=>show(button);
 }
 tip.onpointerenter=()=>clearTimeout(leaveTimer);
 tip.onpointerleave=e=>{if(e.pointerType!=='touch')hide();};
 stage.addEventListener('scroll',e=>{if(e.target!==tip)hide();},true);
 stage.addEventListener('pointerdown',e=>{if(!current?.contains(e.target)&&!tip.contains(e.target))hide();});
 new ResizeObserver(()=>{
   if(!stage.isConnected||!current)return;
   const button=current;
   hide();show(button);
 }).observe(stage);
}
function policyInfo(other,report,self){
 const clause=(a,label)=>a?`<section class="lm-preference">
    <header><strong>${esc(a.name)}</strong><small>${label}</small>${self?'':score(a.delta)}</header>
    <p><span class="lm-like">欣赏</span>　${esc(a.likesText)}<br><span class="lm-dislike">反感</span>　${esc(a.dislikesText)}</p>
    ${a.reason?`<p class="lm-reason">${esc(a.reason)}</p>`:''}</section>`:'';
 const doctrine=Object.hasOwn(AGENDAS,other.doctrine)?AGENDAS[other.doctrine]:null;
 const policy=doctrine?`<section><header><strong>${esc(doctrine.name)}</strong><small>国家议题</small></header><p>${esc(agendaEffect(other.doctrine))}</p></section>`:'';
 const secret=self?'':report.hidden?clause(report.hidden,'隐藏议程'):'<p class="lm-secret">隐藏议程需达到「公开」能见度</p>';
 const body=policy+clause(report.historical,'历史议程')+secret;
 return body?hint('policy','政策',body):'';
}
function rapport(g,p,other,report,ours,theirs,status){
 const mood=leaderMood(g,p,other);
 const mods=report.mods??other.attitudeToward?.mods??[];
 const total=report.total??other.attitudeToward?.opinion;
 const balance=Math.round((ours.grievances||0)-(theirs.grievances||0));
 const body=`<header><strong>关系修正</strong><span>态度 ${score(total)}</span></header>
    ${mods.map(m=>`<div class="lm-mod">${esc(m.label)}${score(m.value)}</div>`).join('')}
    <p class="lm-reason">对方压力 ${tension(theirs)}　我方压力 ${tension(ours)}</p>
    <div class="lm-mod">我方不满 ${Math.round(ours.grievances||0)} · 对方不满 ${Math.round(theirs.grievances||0)}${score(balance)}</div>
    ${ours.status==='war'&&ours.aggressor===other.id?'<p>我方净不满每满 25 点，可抵扣一次针对非首都的反击谴责。</p>':''}`;
 const access=report.accessLevel||0;
 const sources=`<header><strong>外交能见度</strong><span>${accessNames[access]}</span></header>
  <div class="lm-access">${accessNames.map((name,i)=>`<span class="${i<=access?'lit':''}">${name}</span>`).join('')}</div>
  <p>${(report.accessSources||[]).map(m=>esc(m.label)+' '+esc(signed(m.value))).join(' · ')}</p>
  ${(report.signals||[]).map(text=>`<p>${esc(text)}</p>`).join('')}`;
 return `<div class="lm-rapport"><b>${status}</b>
   ${hint('opinion',moodBadge(mood.k)+esc(mood.label),body)}
   ${hint('access','能见度 · '+accessNames[access]+(report.signals?.length?' ◆':''),sources)}
   ${policyInfo(other,report,false)}</div>`;
}
function foreignRelations(g,p,other,known,report){
 const home=p.id===other.id,now=time(g);
 const rows=known.filter(o=>o!==other&&o!==p).map(o=>{
   let detail='',standing,badge;
   if(home){
     const {ours:r,theirs:s}=bilateral(g,p,o.id),intel=g.court?.agendas?.[o.id];
     standing=r.status==='war'?'war':r.status==='alliance'?'alliance':r.friendUntil>now?'friendship':r.truceUntil>now?'truce':Math.max(r.denouncedUntil||0,s.denouncedUntil||0)>now?'denounced':'peace';
     const until=({friendship:r.friendUntil,alliance:r.allianceUntil,truce:r.truceUntil,denounced:Math.max(r.denouncedUntil||0,s.denouncedUntil||0)})[standing];
     const mood=leaderMood(g,p,o);
     badge=mood.k;
     detail=`<p>${esc(mood.label)} ${score(intel?.total??o.attitudeToward?.opinion)} · 能见度 ${accessNames[intel?.accessLevel||0]}</p>`;
     if(until>now)detail+=`<small>剩余 ${Math.ceil((until-now)/20)} ${g.settings?.playMode==='turns'?'回合':'周期'}</small>`;
   }else{
     // Third parties only expose their public treaty, never private attitudes.
     standing=report.relations?.find(r=>r.player===o.id)?.status;
     if(!standing)return '';
     badge=({war:'war',alliance:'ally',friendship:'green',truce:'yellow',denounced:'red'})[standing]||'neutral';
   }
   const name=esc(leaderFor(o).name),treaty=treatyNames[standing]||'中立';
   return `<button type="button" class="lm-country" data-visit="${o.id}" data-hint="country" aria-label="${name} · ${treaty}">${smallFace(o)}${moodBadge(badge)}<template><header><strong>${name}</strong><span>${esc(o.name)}</span></header><p>${esc(other.name)} · ${treaty}</p>${detail}</template></button>`;
 }).join('');
 return rows?`<div class="lm-connections"><span>${home?'万邦关系':'邦交'}</span><div>${rows}</div></div>`:'';
}
function abilityList(o,l,stats,g,command=null){
 const turns=g.settings?.playMode==='turns';
 const duration=s=>turns?Math.ceil(s/20)+' 回合':s+' 游戏秒';
 const entry=(kind,title,name,text,more='')=>name?`<div class="lm-skill" data-fx="${kind}">
    ${leaderInsignia(l.key,kind)}<div><h4>${esc(name)}<small>${title}</small></h4>
    <p>${esc(text)}</p>${more}</div></div>`:'';
 const unique=(item,kind)=>{
   const book=kind==='unit'?UNITS:BUILDINGS,s=book[item],base=book[s?.replaces];
   if(!s||!base)return '';
   const info=`<button class="replacement-info" data-base-kind="${kind}" data-base-key="${esc(s.replaces)}" aria-label="查看${esc(base.name)}属性">i</button>`;
   const effect=[s.abilityDescription,districtBuildingPerk(item,g)].filter(Boolean).join('。');
   return entry(kind,kind==='unit'?'特色单位':s.kind==='district'?'特色区域':'特色建筑',s.name,effect||'保留原版能力。',
    `<p class="lm-stats">替代${esc(base.name)} ${info}　${[...stats(s,kind),['造价',s.cost]].map(([label,value])=>esc(label)+' '+esc(value)).join(' · ')}</p>`);
 };
 const variant=leaderDistrict(o,g);
 return `<div class="lm-records" aria-label="领袖技能">${command??''}${entry('tradition','文明',o.trait,o.description)}
   ${l.origin?entry('passive','常驻',l.passiveName,l.passiveDescription):''}
   ${command?'':entry('active','主动',l.skill,l.description,`<p class="lm-stats">持续 ${duration(l.duration||40)} · 冷却 ${duration(l.cooldown||120)}</p>`)}
   ${entry('signature','标志',l.signature?.name,l.signature?.description)}
   ${unique(l.uniqueUnit,'unit')}${unique(l.uniqueBuilding,'building')}
   ${variant?entry('district','特色区域',variant.name,districtVariantDescription(variant,g)):''}</div>`;
}
export function mountCourt(root,g,p,{target,control,act,openLeader,redraw,peace,replacementStats,homeControls,bindHomeControls}){
 mountLmDefs();
 const known=[p,...g.players.filter(o=>o.id!==p.id&&o.alive&&(p.met?.includes(o.id)||g.visuals?.view<0))];
 const other=known.find(o=>o.id===target)??p,self=other.id===p.id;
 const before=root.querySelector('.ic-court.lm'),same=before?.dataset.seat===String(other.id)&&before?.dataset.owner===String(p.id);
 const offset=same?before.querySelector('.lm-scroll')?.scrollTop||0:0;
 if(!same){meetView='meet';draftKind='tradeDeal';draft={give:{},receive:{},durationTurns:30};}
 const leader=leaderFor(other),report=g.court?.agendas?.[other.id]||{};
 const contacts=foreignRelations(g,p,other,known,report);
 const head=`<header class="lm-name"><h3>${esc(leader.name)}</h3><span>${esc([other.name,GOVERNMENTS[other.government]?.name].filter(Boolean).join(' · '))}</span>${self?policyInfo(other,report,true):''}</header>`;
 const shell=`<section class="ic-court lm" data-view="${meetView}" data-seat="${other.id}" data-owner="${p.id}">
 <div class="lm-stage"><section class="lm-meet" ${meetView==='meet'?'':'inert aria-hidden="true"'}>
 <aside class="lm-gallery" style="--backdrop:url('/assets/leaders/${esc(other.leaderKey)}.webp')">${face(other)}</aside>
 <main class="lm-folio">${head}<div class="lm-scroll" tabindex="0" aria-label="${esc(leader.name)}">`;
 const records=abilityList(other,leader,replacementStats,g,self?homeControls(p,control):'');
 const bindPage=()=>{
   const stage=root.querySelector('.lm-stage');
   for(const btn of stage.querySelectorAll('[data-visit]'))btn.onclick=()=>openLeader(Number(btn.dataset.visit));
   stage.querySelector('.lm-scroll').scrollTop=offset;
   wireHints(stage);
 };
 if(self){
   root.innerHTML=`${shell}${contacts}${records}</div></main><blockquote class="lm-quote">「${esc(charterLines[leader.key]||leader.skill)}」</blockquote></section></div></section>`;
   bindPage();bindHomeControls(p,control);return;
 }
 const {ours,theirs}=bilateral(g,p,other.id),t=time(g),friend=(ours.friendUntil||0)>t,war=ours.status==='war',recent=(g.court?.dialogues||[]).find(d=>d.from===other.id&&d.to===p.id),pending=(g.court?.offers||[]).filter(o=>o.status==='pending'&&(o.from===other.id&&o.to===p.id||o.to===other.id&&o.from===p.id)),incoming=pending.filter(o=>o.to===p.id),outgoing=pending.some(o=>o.from===p.id),mine=g.court?.catalogues.find(c=>c.player===p.id),theirsAssets=g.court?.catalogues.find(c=>c.player===other.id),locked=!control||war||outgoing||(g.court?.ready?.[p.id+':'+other.id]||0)>t;
 const news=(g.court?.dialogues||[]).filter(d=>d.from===other.id&&d.to===p.id&&d.text).slice(1,4);
 const statusName=war?'战争':ours.status==='alliance'?esc(g.court.alliances[ours.allianceType]?.name||'同盟'):friend?'友谊':'和平',dealOffer=incoming.find(o=>o.deal),me=leaderFor(p),them=leader;
 const inAlliance=ours.status==='alliance',renewal=inAlliance&&ours.allianceUntil>t&&ours.allianceUntil-t<=(g.court?.rules?.renewalWindow||100),allianceButton=renewal?'续约':'结盟';
 const grounds=g.diplomacy?.warCauses?.[other.id]||[];
 const alternatives=grounds.map(cause=>action({type:'war',player:other.id,warKind:cause.kind},
   `${lmIcon('war')}<span>${esc(cause.name)}</span><small>不满 +${cause.grievances}</small>`,!control,
   `data-lm-kind="justifiedWar" data-cause="${esc(cause.kind)}" title="${esc(cause.reason)}"`)).join('');
 const blockedWar=!control||friend||ours.status==='alliance'||ours.truceUntil>t||theirs.truceUntil>t;
 const promiseSpec=o=>g.court?.promiseTypes?.[o.item];
 const terms=o=>`${g.court.promiseDuration} 回合 · 违约不满 +${g.court.breachPenalty}。 ${promiseSpec(o)?.terms||''}`;
 const pledges=(g.court?.pledges||[]).filter(o=>!war&&(o.from===p.id&&o.to===other.id||o.from===other.id&&o.to===p.id)).map(o=>
   `<p class="lm-pending" title="${esc(terms(o))}">${o.to===p.id?'我方':'对方'}承诺 · ${esc(promiseSpec(o).name)} · 剩余 ${Math.max(0,o.until-g.turn)} 回合</p>`).join('');
 const requests=(g.court?.requests||[]).filter(o=>o.player===other.id).map(o=>action({type:'requestPromise',player:other.id,item:o.item},
   `${lmIcon({withdrawal:'peace',conversion:'faith',settlement:'city',intrusion:'prisoner'}[o.item])}<span>要求${esc(promiseSpec(o).name)}</span><small>${g.court.promiseDuration} 回合</small>`,locked,
   `data-lm-kind="requestPromise" data-promise="${esc(o.item)}" title="${esc(terms(o))}"`)).join('');
 const btn=(kind,dis)=>action({type:kind,player:other.id},`${lmIcon(kind==='formalWar'?'war':kind)}<span>${kind==='friendship'&&friend?'已宣布友谊':incoming.some(o=>o.kind===kind)?'提案待处理':outgoing&&pending.some(o=>o.from===p.id&&o.kind===kind)?'等待答复…':kind==='delegation'&&ours.delegation?'使团已驻扎':kind==='embassy'&&ours.embassy?'已建立大使馆':labels[kind]}</span>${kind==='formalWar'?'<small>不满 +35</small>':kind==='surpriseWar'?'<small>不满 +70</small>':''}`,dis||incoming.some(o=>o.kind===kind),`data-lm-kind="${kind}"`);
 root.innerHTML=`${shell}${rapport(g,p,other,report,ours,theirs,statusName)}${contacts}<section class="lm-negotiations">
<div class="ic-incoming">${incoming.map(o=>`<article><b>对方提议 · ${esc(o.kind==='requestPromise'?promiseSpec(o)?.name:o.renewal?'续订同盟':labels[o.kind])}${o.allianceType?' · '+esc(g.court.alliances[o.allianceType]?.name):''}</b>${o.kind==='requestPromise'?`<p>${esc(terms(o))}</p>`:''}${o.deal?`<p>对方给予：${esc(bundleSummary(g,o.deal.give))}<br>我方给予：${esc(bundleSummary(g,o.deal.receive))}</p>`:''}<div>${action({type:'acceptCourt',offer:o.id},'同意',!control)}${action({type:'rejectCourt',offer:o.id},'拒绝',!control)}</div></article>`).join('')}</div>
${pledges}${outgoing?'<p class="lm-pending" role="status">文书已送达 · 等待对方答复</p>':''}<div class="lm-options" role="group" aria-label="外交选项">
<button type="button" class="lm-opt" data-deal-kind="tradeDeal" ${war?'disabled':''}>${lmIcon('trade')}<span>交易</span></button>
<button type="button" class="lm-opt" data-deal-kind="demand" ${war?'disabled':''}>${lmIcon('demand')}<span>索取</span></button>
<div class="ic-diplomatic-actions">${['friendship',p.civics?.includes('diplomacy')?'embassy':'delegation','denounce'].map(kind=>btn(kind,locked||kind==='friendship'&&friend||kind==='denounce'&&(friend||ours.status==='alliance')||kind==='delegation'&&!!(ours.delegation||ours.embassy)||kind==='embassy'&&!!ours.embassy)).join('')}
<label class="ic-alliance">${lmIcon('alliance')}<select id="ic-alliance" aria-label="同盟类型" ${locked||!friend||inAlliance?'disabled':''}>${Object.entries(g.court?.alliances||{}).map(([key,v])=>`<option value="${key}" title="${esc(v.description)}" ${key===ours.allianceType?'selected':''}>${esc(v.name)}</option>`).join('')}</select><button id="ic-alliance-send" class="ic-action" ${locked||incoming.some(o=>o.kind==='typedAlliance')||(!renewal&&(inAlliance||!friend||!p.civics?.includes('civilservice')))?'disabled':''} title="${renewal?'续约保留同盟等级':inAlliance?'到期前 5 回合可续约':allianceButton}">${allianceButton}</button></label></div>
<footer class="ic-war-actions">${requests}${war?`<button id="ic-peace" class="ic-action lm-peace">${lmIcon('peace')}<span>议和文书</span></button>`:alternatives+btn('formalWar',blockedWar||(ours.denouncedUntil||0)<=t||t-(ours.denouncedAt??t)<100)+btn('surpriseWar',blockedWar)}<small>${ours.truceUntil>t?'停战保护 '+Math.ceil((ours.truceUntil-t)/20)+' 周期':''}</small></footer>
</div>${control?'':'<p class="lm-readonly">观察者视角 · 只读</p>'}</section><h4 class="lm-caption">领袖与国典</h4>${records}
${news.length?`<h4 class="lm-caption">近期往来</h4>${news.map(d=>`<p class="lm-note">${esc(stripDialoguePrefix(d.text,leader.name))}</p>`).join('')}`:''}</div></main>
<blockquote class="lm-quote">${esc(stripDialoguePrefix(recent?.text,them.name)||report.quote||`「${GREETINGS[them.key]||'请说出你的来意。'}」`)}</blockquote></section>
<section class="lm-deal ic-negotiation" ${meetView==='deal'?'':'inert aria-hidden="true"'} data-kind="${draftKind}">
<header class="lm-deal-head"><button type="button" class="lm-back" data-lm-back>‹ 返回</button><h3>${lmIcon(draftKind==='demand'?'demand':'trade')}${draftKind==='demand'?'索取':'交易'} · ${esc(them.name)}</h3><span class="lm-duration">期限 <select id="ic-deal-duration" ${locked?'disabled':''}>${[10,20,30].map(n=>`<option ${n===draft.durationTurns?'selected':''}>${n}</option>`).join('')}</select> 周期</span></header>
<div class="ic-deal-columns lm-cols"><section class="lm-col lm-col-me"><h4>${smallFace(p)}<span>我方可给予<small>${esc(me.name)}</small></span></h4><div class="lm-items">${draftKind==='demand'?'<p class="lm-none">索取时我方不提供任何条件</p>':assets(mine,'give',locked)}</div></section>
<section class="lm-selected"><h4>议定条款</h4><div class="lm-sel-col"><h5>对方给予</h5><div class="lm-chips" data-sel="receive"></div></div><div class="lm-sel-col"><h5>我方给予</h5><div class="lm-chips" data-sel="give"></div></div>${dealOffer?`<div class="lm-incoming-deal"><h5>对方提案</h5><p>对方给予：${esc(bundleSummary(g,dealOffer.deal.give))}<br>我方给予：${esc(bundleSummary(g,dealOffer.deal.receive))}</p></div>`:''}</section>
<section class="lm-col lm-col-them"><h4>${smallFace(other)}<span>对方可给予<small>${esc(them.name)}</small></span></h4><div class="lm-items">${assets(theirsAssets,'receive',locked)}</div></section></div>
<footer class="lm-deal-foot"><span class="ic-negotiation-status">${outgoing?'文书待复':control?'':'观察者视角 · 只读'}</span><button type="button" class="ic-action lm-back2" data-lm-back>返回</button>${dealOffer?`<button type="button" class="ic-action" id="lm-accept" data-lm-accept="${dealOffer.id}" ${control?'':'disabled'}>接受提案</button>`:`<button type="button" class="ic-action" id="lm-accept" disabled title="对方尚未提出提案">接受</button>`}<button id="ic-deal-send" class="ic-action primary" ${locked?'disabled':''}>${draftKind==='demand'?'提出索取':'提议交易'}</button></footer>
</section></div>
</section>`;
 const court=root.querySelector('.ic-court'),setView=v=>{meetView=v;court.dataset.view=v;const m=court.querySelector('.lm-meet'),d=court.querySelector('.lm-deal');for(const [el,on] of [[m,v==='meet'],[d,v==='deal']]){el.toggleAttribute('inert',!on);on?el.removeAttribute('aria-hidden'):el.setAttribute('aria-hidden','true');}(v==='deal'?d.querySelector('.lm-back'):m.querySelector('[data-deal-kind]'))?.focus({preventScroll:true});};
 const refreshSel=()=>{for(const side of ['give','receive'])court.querySelector(`[data-sel="${side}"]`).innerHTML=chips(g,draft[side],side,side==='give'?mine:theirsAssets);court.querySelectorAll('.lm-item').forEach(l=>{const i=l.querySelector('input');l.classList.toggle('on',i.type==='checkbox'?i.checked:+i.value>0);});};
 bindPage();
 root.querySelectorAll('[data-deal-kind]').forEach(b=>b.onclick=()=>{const k=b.dataset.dealKind;if(k!==draftKind||k==='demand'){draftKind=k;if(k==='demand')draft.give={};meetView='deal';redraw();return;}setView('deal');});
 root.querySelectorAll('[data-lm-back]').forEach(b=>b.onclick=()=>setView('meet'));
 root.querySelector('[data-lm-accept]')?.addEventListener('click',async e=>{if(!control)return;e.currentTarget.disabled=true;await safeAct(act,{type:'acceptCourt',offer:+e.currentTarget.dataset.lmAccept||e.currentTarget.dataset.lmAccept},p.id);meetView='meet';redraw();});
 root.querySelectorAll('[data-deal-side]').forEach(el=>el.onchange=()=>{if(el.type==='number')el.value=String(Math.max(0,Math.min(+el.max,Math.floor(+el.value||0))));const b=draft[el.dataset.dealSide];if(el.dataset.dealResource){b.resources=(b.resources||[]).filter(r=>r.key!==el.dataset.dealResource);if(+el.value>0)b.resources.push({key:el.dataset.dealResource,amount:+el.value});}else if(el.dataset.dealList){const key=el.dataset.dealList;b[key]=(b[key]||[]).filter(id=>id!==+el.value);if(el.checked)b[key].push(+el.value);}else b[el.dataset.dealKey]=el.type==='checkbox'?el.checked:Math.floor(+el.value||0);refreshSel();});
 court.querySelector('.lm-selected').addEventListener('click',e=>{const c=e.target.closest('[data-chip]');if(!c||locked)return;const [k,id]=c.dataset.chip.split(':'),side=c.dataset.chipSide,sel=k==='res'?`[data-deal-side="${CSS.escape(side)}"][data-deal-resource="${CSS.escape(id)}"]`:id?`[data-deal-side="${CSS.escape(side)}"][data-deal-list="${CSS.escape(k)}"][value="${CSS.escape(id)}"]`:`[data-deal-side="${CSS.escape(side)}"][data-deal-key="${CSS.escape(k)}"]`,el=court.querySelector(sel);if(!el)return;if(el.type==='checkbox')el.checked=false;else el.value=0;el.dispatchEvent(new Event('change'));});
 root.querySelector('#ic-deal-duration').onchange=e=>draft.durationTurns=+e.target.value;root.querySelector('#ic-deal-send').onclick=async()=>{if(!control||locked||other.id===p.id)return;try{await safeAct(act,{type:draftKind,player:other.id,deal:structuredClone(draft)},p.id,{rethrow:true});}catch{}redraw();};root.querySelector('#ic-alliance-send').onclick=async()=>{if(!control)return;await safeAct(act,{type:'typedAlliance',player:other.id,allianceType:root.querySelector('#ic-alliance').value},p.id,{rethrow:true});redraw();};root.querySelector('#ic-peace')?.addEventListener('click',()=>peace(other.id));bind(root,p,{control,act,redraw});
 refreshSel();
 const dlg=root.closest('dialog');if(dlg&&!dlg.__lmCancel){dlg.__lmCancel=true;dlg.addEventListener('cancel',e=>{const c=dlg.querySelector('.ic-court.lm');if(c&&c.dataset.view==='deal'){e.preventDefault();c.querySelector('[data-lm-back]')?.click();}});dlg.addEventListener('keydown',e=>{if(e.key!=='Escape')return;const c=dlg.querySelector('.ic-court.lm');if(c&&c.dataset.view==='deal'){e.preventDefault();e.stopPropagation();c.querySelector('[data-lm-back]')?.click();}},true);}
}
// Civ VI-style governor office: a portrait-first accordion (the selected governor's card widens to show the
// full painting, title, office and standing effect), one command bar for that governor (appoint / assign /
// recall / promote / view skills) and an on-demand card with the promotion tree. The roster is mounted once
// per nation and then patched in place, so selecting a card (or re-clicking the selected one) never rebuilds
// the page or reloads a portrait.
const GOV_ACCENT={gov_agrarian:'#86c06c',gov_engineer:'#d39a5a',gov_merchant:'#4fa3d1',gov_warlord:'#d9774a',gov_educator:'#8a9cf0',gov_curator:'#c27ac6',gov_theologian:'#5fc4c0',gov_diplomat:'#46b39a'};
export function mountGovernors(root,g,p,{control,act,redraw,task}){const state=g.governors?.players.find(o=>o.player===p.id),catalogue=g.governors?.catalogue||[];if(!state||!catalogue.length){root.innerHTML='<p>总督档案尚未载入</p>';return;}
 if(task?.kind==='governor'){selectedGovernor=task.governor;govPanel=null;}
 if(!catalogue.some(d=>d.key===selectedGovernor))selectedGovernor=catalogue[0].key;
 const cities=g.cities.filter(c=>c.owner===p.id);
 const occupied=new Set(Object.values(state.roster).map(r=>r.city));
 cities.sort((a,b)=>Number(occupied.has(a.id))-Number(occupied.has(b.id)));
 const status=d=>{const s=state.roster[d.key],city=s&&cities.find(c=>c.id===s.city),wait=s?Math.max(0,Math.ceil((s.establishedAt-time(g))/20)):0;return !s?'未招募':city?esc(city.name)+(wait?' · 就职 '+wait+' 周期':''):'待命';};
 let section=root.querySelector(':scope > .ic-governors');
 if(!section||section.dataset.player!==String(p.id)||section.querySelectorAll('[data-governor-select]').length!==catalogue.length){
  root.innerHTML=`<section class="ic-governors an-gov r2-gov" data-player="${p.id}"><header class="ic-title"><span>IMPERIUM · 行省官署</span><strong class="an-titles" title="头衔用于任命新总督或晋升已任命的总督">可用头衔 <b></b></strong></header><div class="ic-governor-roster">${catalogue.map(d=>`<button type="button" data-governor-select="${d.key}" class="r2-gcard" style="--gacc:${GOV_ACCENT[d.key]||'#c9a46a'}" aria-label="${esc(d.name)} · ${esc(d.title)}"><img src="${d.portrait}" alt="${esc(d.name)}" decoding="async"><span class="r2-gplate"><small class="r2-grole">${esc(d.role)} · ${esc(d.title)}</small><b>${esc(d.name)}</b><span class="r2-gbase">${esc(d.base)}</span><em class="r2-gstate"></em><i class="an-gpips"></i></span></button>`).join('')}</div><div class="an-gov-bar"></div></section>`;
  section=root.querySelector('.ic-governors');
  section.querySelectorAll('[data-governor-select]').forEach(b=>b.onclick=()=>{if(selectedGovernor===b.dataset.governorSelect)return;selectedGovernor=b.dataset.governorSelect;govPanel=null;section._paint?.();});
 }
 const paint=()=>{
  const selected=catalogue.find(d=>d.key===selectedGovernor)||catalogue[0],r=state.roster[selected.key];
  const open=v=>r&&!r.promotions.includes(v.key)&&(!v.requires.length||v.requires.some(k=>r.promotions.includes(k))),canPromote=!!r&&state.titles>0&&selected.promotions.some(open);
  if(govPanel==='promote'&&!r)govPanel=null;
  section.querySelector('.an-titles b').textContent=state.titles;section.classList.toggle('an-gov-open',!!govPanel);
  for(const card of section.querySelectorAll('[data-governor-select]')){const d=catalogue.find(x=>x.key===card.dataset.governorSelect),s=state.roster[d.key];card.classList.toggle('selected',d.key===selected.key);card.classList.toggle('hired',!!s);card.classList.toggle('vacant',!s);card.setAttribute('aria-pressed',String(d.key===selected.key));const st=card.querySelector('.r2-gstate');st.innerHTML=status(d);st.dataset.state=!s?'vacant':s.city!==null?'seated':'idle';const pips=card.querySelector('.an-gpips');pips.textContent=s?.promotions.length?'◆'.repeat(s.promotions.length):'';pips.title=s?.promotions.length?'已授职 '+s.promotions.length+' 项':'';}
  const bar=section.querySelector('.an-gov-bar');
  bar.innerHTML=`<div class="an-gov-who"><h3>${selected.name} <small>${selected.title} · ${esc(selected.role)}</small></h3><small>驻城即 +4 忠诚 · ${selected.cycles} 周期就职 · ${status(selected)}</small></div><div class="an-gov-cmds ic-governor-assignment">${!r?action({type:'appointGovernor',governor:selected.key},'任命总督',!control||state.titles<1):`<label class="an-gov-city"><select id="ic-governor-city" aria-label="派遣城市" ${!control?'disabled':''}>${cities.map(c=>`<option value="${c.id}" ${c.id===r.city?'selected':''}>${esc(c.name)}</option>`).join('')}</select><button id="ic-governor-assign" class="ic-action" ${!control||!cities.length?'disabled':''}>派遣</button></label>${r.city!==null?action({type:'unassignGovernor',governor:selected.key},'召回',!control):''}`}<button type="button" class="ic-action an-gov-promote${canPromote?' ready':''}" data-gov-panel="promote" ${!r?'disabled title="先任命这位总督"':''}>晋升${canPromote?' ✦':''}</button><button type="button" class="ic-action an-gov-skills" data-gov-panel="skills">查看技能</button></div>`;
  bar.querySelector('#ic-governor-assign')?.addEventListener('click',async()=>{if(!control)return;await safeAct(act,{type:'assignGovernor',governor:selected.key,city:+bar.querySelector('#ic-governor-city').value},p.id,{rethrow:true});redraw();});
  bind(bar,p,{control,act,redraw});
  section.querySelector('.an-gov-pop')?.remove();
  if(govPanel){
   const tree=selected.promotions.map(v=>{const owned=r?.promotions.includes(v.key),available=open(v);return `<article class="${owned?'owned':available?'open':'locked'}"><header><b>${owned?'✓ ':''}${v.name}</b><small>${v.requires.length?v.requires.map(k=>selected.promotions.find(x=>x.key===k)?.name).join(' / '):'初阶'}</small></header><p>${esc(v.description)}</p>${govPanel==='promote'?action({type:'promoteGovernor',governor:selected.key,promotion:v.key},owned?'已授职':'晋升',!control||owned||!available||state.titles<1):`<small class="an-gov-state">${owned?'已授职':available?'可晋升':'未解锁'}</small>`}</article>`;}).join('');
   section.insertAdjacentHTML('beforeend',`<div class="an-gov-pop"><div class="an-gov-card" role="dialog" aria-label="${selected.name} · ${govPanel==='promote'?'晋升':'技能'}" style="--gacc:${GOV_ACCENT[selected.key]||'#c9a46a'}"><header><img src="${selected.portrait}" alt=""><div><small>${govPanel==='promote'?'晋升 · 可用头衔 '+state.titles:'技能一览'}</small><h4>${selected.name} <span>${selected.title}</span></h4></div><button type="button" class="an-gov-x" data-gov-panel="" aria-label="关闭">×</button></header><p class="an-gov-base">${esc(selected.base)}</p><section class="ic-promotions">${tree}</section></div></div>`);
   const pop=section.querySelector('.an-gov-pop');pop.addEventListener('click',e=>{if(e.target===pop){govPanel=null;paint();}});bind(pop,p,{control,act,redraw});
  }
  section.querySelectorAll('[data-gov-panel]').forEach(b=>b.onclick=()=>{govPanel=b.dataset.govPanel||null;paint();});
 };
 section._paint=paint;paint();
}
