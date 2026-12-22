import {CONGRESS_TOPICS,extraVoteCost,CONGRESS_RULES,congressSchedule,congressTargetName} from '/congress.mjs';
import {leaderFor,UNITS,unitRoleClass,CITY_STATE_TYPES} from '/rules.mjs';
import {baseItem} from '/unique-content.mjs';
import {ruleHelp} from './rule-help.js';
import {lmIcon} from './leader-insignia.js';

const motif={
 digital:'M9 9h30v30H9ZM17 17h14v14H17ZM16 3v6m8-6v6m8-6v6M16 39v6m8-6v6m8-6v6M3 16h6m-6 8h6m-6 8h6m30-16h6m-6 8h6m-6 8h6',
 scholars:'M6 38V12q9-3 18 4 9-7 18-4v26q-9-3-18 3-9-6-18-3Zm18-22v25M11 20l8 2m-8 5 8 2m10-7 8-2m-8 9 8-2',
 protection:'M6 41h36V12h-6v6h-6V6H18v12h-6v-6H6Zm13 0V30a5 5 0 0 1 10 0v11M24 12v6',
 borders:'M7 41V6h34v35M15 40V14h18v26M2 28h23l-7-7m7 7-7 7',
 charter:'M24 5v36m-9 0h18M7 13l17-4 17 4M7 13l-5 14h12L7 13m34 0-7 14h12L41 13M2 27q6 11 12 0m20 0q6 11 12 0',
 luxuries:'M4 19l9-10h22l9 10-20 22L4 19h40M13 9l11 32L35 9M15 19l9-10 9 10',
 patronage:'M5 40h38M8 36V16l16-9 16 9v20M6 17h36M16 36V25a8 8 0 0 1 16 0v11M12 21v13m24 0V21M24 10v4',
 arms:'M24 5l15 6v12Q38 35 24 43 10 35 9 23V11L24 5Zm0 6v25M16 31l16-15m-16 0 16 15M13 22l8-8m6 0 8 8',
 doctrine:'M9 8h30q0 20-15 21Q9 28 9 8Zm15 21v10m-9 2q9-5 18 0M10 13Q-2 13 13 24m25-11q12 0-3 11M19 17h10m-5-5v11',
 fuel:'M8 40C2 13 26 16 39 5Q43 42 8 40Zm-2 3 27-30M19 29h11m-7-5v-6',
 nonproliferation:'M24 21a3 3 0 1 0 .1 0M6 10Q13 3 33 23T41 39Q31 43 13 24T6 10ZM42 10Q35 3 15 23T7 39Q17 43 35 24T42 10ZM24 3C11 3 11 45 24 45S37 3 24 3Z',
 leadership:'M6 13l10 10 8-15 8 15 10-10-5 21H11L6 13ZM12 39h24M24 22l3 4-3 4-3-4Z'
};
const sealKey={forces:'arms'};
function seal(topic){
 return `<i class="wc-wax" aria-hidden="true"><svg viewBox="0 0 48 48"><path d="${motif[sealKey[topic]||topic]||motif.charter}"/></svg></i>`;
}
function emblem(modern){
 const leaves=Array.from({length:9},(_,i)=>`<path transform="rotate(${i*8} 48 48)" d="M13 66q-7-6-6-14 7 4 6 14Zm1 0q4-3 4-10-6 3-4 10Z"/>`).join('');
 const center=modern?'M48 24a24 24 0 1 0 .1 0M24 48h48M48 24v48M28 35q20 7 40 0M28 61q20-7 40 0M48 24C30 35 30 61 48 72 66 61 66 35 48 24Z':'M48 22v43m-10 2h20M28 35q20-10 40 0M28 35l-9 17h18l-9-17Zm40 0-9 17h18l-9-17ZM19 52q9 14 18 0m22 0q9 14 18 0M30 70l30 4m6-4-30 4';
 return `<svg class="wc-emblem" viewBox="0 0 96 96" aria-hidden="true"><circle cx="48" cy="48" r="46" stroke-dasharray="1 3"/><circle cx="48" cy="48" r="44"/><path d="${center}" stroke-width="1.8"/><g fill="currentColor" stroke-width=".3">${leaves}<g transform="translate(96 0) scale(-1 1)">${leaves}</g></g><path d="M12 63q16 26 46 22M84 63Q68 89 38 85"/></svg>`;
}
// Small, unframed marks are read at the same scale as the target labels.
const emblems={
 science:'M8 3h8M10 3v7L4 20h16l-6-10V3M8 14h8M10 17h1',
 culture:'M3 5q9-3 18 0-1 14-9 16Q4 19 3 5Zm4 5 3 1m4 0 3-1m-8 5q3 3 6 0',
 religion:'M12 2C11 8 4 10 5 16a7 7 0 0 0 14 0q0-4-3-7l-1 4ZM9 20q-1-3 3-6 4 3 3 6',
 trade:'M12 2v20M3 6l9-2 9 2m-16 0-3 9h6L5 6m14 0-3 9h6l-3-9M7 22h10',
 industry:'M5 20 17 8m-7-4 4-2 8 7-4 3-2-3-10 13-4-3L14 7Z',
 military:'M12 2 3 5v7q1 6 9 10 8-4 9-10V5ZM12 6v11m-4-7h8',
 campus:'M2 7 12 2l10 5H2Zm3 3v8m5-8v8m4-8v8m5-8v8M2 21h20',
 holy:'M3 21h18M5 18v-7l7-8 7 8v7M10 20v-6h4v6M12 2V0',
 harbor:'M12 7a3 3 0 1 0-.1 0V21M6 10h12M2 13q10 15 20 0m-4 1 4-1v5M2 18v-5l4 1',
 preserve:'M12 22V10m0 5 5-5m-5 8-6-6m-2 4Q0 9 12 2q12 6 8 15l-8 3Z',
 waterpark:'M2 17q2-3 5 0t5 0 5 0 5 0M2 21q2-3 5 0t5 0 5 0 5 0M7 14V5q2-5 4 0m2 9V5q2-5 4 0M7 8h6m-6 4h6',
 entertainment:'M4 12a8 8 0 1 0 0-.1Zm0 0h16M12 4v16M6 6l12 12M6 18 18 6M4 22l8-10 8 10',
 diplomatic_quarter:'M2 5h20v14H2ZM2 5l10 9L22 5M2 19l7-8m13 8-7-8',
 stars:'M12 2l3 7h7l-6 5 2 7-6-4-6 4 2-7-6-5h7Z',
 healing:'M12 21 3 12Q-1 2 8 4l4 4 4-4q9-2 5 8Z',
 ancestors:'M3 21h18M7 18V7l5-5 5 5v11Zm3-8h4',
 harvest:'M12 22V3M12 10Q4 10 5 4Zm0 0q8 0 7-6Zm0 8q8 0 7-6Zm0 0q-8 0-7-6Z',
 wisdom:'M12 6Q7 3 2 4v15q6-1 10 2 4-3 10-2V4q-5-1-10 2v15',
 harmony:'M2 12a10 10 0 1 0 .1-1M12 2c8 0 6 10 0 10S6 22 12 22M12 6v1m0 10v1',
 artist:'M4 17Q-3 6 11 2q11-1 11 10-1 4-6 3-5-1-3 5-3 4-9-3ZM7 9v1m4-5v1m5 1v1',
 writer:'M3 21 17 7M6 17Q4 5 22 2q-1 10-7 12h-4l2 2-7 1Z',
 musician:'M8 17V6l12-3v12M8 10l12-3M8 17q-6-1-6 3t6-1Zm12-2q-6-1-6 3t6-1Z',
 merchant:'M3 6h18l-3-4H6Zm0 0v4q3 4 6 0 3 4 6 0 3 4 6 0V6M5 12v9h14v-9M9 21v-6h5v6'
};
const symbol={scientist:'science',engineer:'industry',admiral:'harbor',prophet:'religion',general:'military',barracks:'military',commercial:'trade',theater:'culture',industrial:'industry',govplaza:'campus',art:'artist',sea:'harbor',craft:'industry'};
const unitBusts={air:'fighter',naval:'frigate',siege:'catapult',cavalry:'horseman',melee:'swordsman',ranged:'archer',land:'warrior'};
const options={
 charter:['商路特许','贸易禁运'],luxuries:['复本生效','全面禁奢'],patronage:['鼓励建设','暂停建设'],arms:['军备补贴','提高军费'],
 doctrine:['宗教扶持','限制传教'],scholars:['优先资助','冻结资助'],borders:['鼓励移民','限制扩张'],forces:['强化军种','削减军力'],
 fuel:['能源补贴','限制发电'],protection:['宗主增益','冻结使节'],nonproliferation:['核武特许','核武裁减'],digital:['数字保护','网络制裁'],leadership:['授予积分','扣除积分']
};
function targetIcon(type,k){
 if(type==='luxury'||type==='fuel')return lmIcon('res-'+k);
 if(type==='arm'||type==='force')return `<img src="/assets/unit-busts/${unitBusts[k]}.webp" alt="">`;
 const color=type==='state'?CITY_STATE_TYPES[k].color:'#e6c178';
 return `<svg class="wc-mark" aria-hidden="true" viewBox="0 0 24 24" style="--wc-hue:${color}"><path d="${emblems[symbol[k]||k]||emblems.stars}"/></svg>`;
}
const sides=a=>a.topic==='leadership'?['gain','lose']:['support','oppose'];
const signed=n=>n>0?'+'+n:String(n||0);
const costOf=d=>!d||d.choice==='abstain'?0:extraVoteCost(d.extra);
const cache=new WeakMap();

export function mountCongress(host,g,p,{control,act,esc,portrait}){
 const s=g.congress,c=s.current,unit=g.settings.playMode==='turns'?'回合':'周期',income=p.diplomaticFavorIncome||{};
 const key=[g.id,g.visuals?.epoch,p.id,c?.id].join('/'),previous=cache.get(host);
 const state=previous?.key===key?previous:{key,drafts:new Map(),busy:false};
 cache.set(host,state);
 const {interval,votingPeriods,effectPeriods}=congressSchedule(g);
 const known=id=>!!g.players[id]&&(id===p.id||g.visuals?.view<0||p.met?.includes(id));
 const nation=id=>known(id)?esc(g.players[id].short||g.players[id].name):'匿名代表团 #'+(id+1);
 const face=id=>known(id)?portrait(leaderFor(g.players[id]),true):'<i class="wc-unknown">?</i>';
 const typeOf=a=>CONGRESS_TOPICS[a.topic].targetType;
 const label=(a,target)=>target==null?'':typeOf(a)==='civ'?nation(target):esc(congressTargetName(a.topic,target));
 const seats=s.seats||[],leaders=seats.filter(x=>x.known&&known(x.id)).sort((a,b)=>b.points-a.points||a.id-b.id);
 const points=p.victory?.diplomacy?.points??seats.find(x=>x.id===p.id)?.points??0;
 const funds=Math.floor(p.diplomaticFavor||0),allowed=control&&p.alive&&c?.participants.includes(p.id);
 const left=Math.max(0,(c?.closesTurn??s.nextTurn??g.turn)-g.turn);
 const when=c?`表决剩余 ${left} ${unit}`:s.waitingForMedieval?'进入中世纪后召开':`距下届大会 ${left} ${unit}`;
 const rule=`每 ${interval} ${unit}召开，表决 ${votingPeriods} ${unit}，决议生效 ${effectPeriods} ${unit}。基础票于开会时锁定。附加票依次消耗 10、20、30…外交支持，最多 ${CONGRESS_RULES.maxExtraVotes} 票。有效票须至少占半数，平票不通过。先定方案，再按票数选目标。命中得 1 外交积分，方案落败全退，同方案但目标落败退一半。未投视为弃权。`;
 const detail=Object.entries({government:'政体',cityStates:'宗主城邦',alliances:'同盟',diplomaticDistrict:'外交区',occupation:'占领他国首都',league:'万国之盟'}).map(([k,n])=>n+'　'+signed(income[k])).join('\n');
 const rank=leaders.slice(0,3).map((x,i)=>(i+1)+'　'+nation(x.id)+'　'+x.points+' 分').join('\n');
 const targets=a=>a.targets||(a.topic==='leadership'?c.participants:[]);
 const pending=(c?.agenda||[]).filter(a=>!a.ballots[p.id]);
 for(const a of pending)if(!state.drafts.has(a.topic))state.drafts.set(a.topic,{choice:null,target:null,extra:0});
 const remaining=()=>funds-pending.reduce((n,a)=>n+costOf(state.drafts.get(a.topic)),0);
 const complete=a=>{
  const d=state.drafts.get(a.topic);
  return d.choice==='abstain'||d.choice&&(!targets(a).length||targets(a).includes(d.target));
 };
 const ownCities=g.cities.filter(x=>x.owner===p.id);
 function hint(a,k){
  switch(typeOf(a)){
   case 'luxury':return `我方 ${p.resources?.[k]||0} 份 · ${a.developed?.includes(k)?'已开发':'未开发'}`;
   case 'state':return `现存 ${a.stateCounts?.[k]||0} · 宗主 ${(g.cityStates?.states||[]).filter(t=>t.type===k&&t.suzerain===p.id).length}`;
   case 'district':return ownCities.filter(city=>city.districts.some(d=>baseItem(d.item)===k)).length+' 城';
   case 'person':return signed(Math.round((g.greatPeople?.candidates?.find(x=>x.classKey===k)?.rate||0)*100)/100)+' / '+unit;
   case 'religion':return a.majority===k?'本国主流':'';
   case 'arm':case 'force':return g.units.filter(u=>{
    if(u.owner!==p.id||u.hp<=0||UNITS[u.type]?.civilian)return false;
    const role=unitRoleClass(u.type);
    return role===k||k==='land'&&!['naval','siege','air'].includes(role);
   }).length+' 支';
   case 'civ':return !known(k)?'':a.topic==='leadership'?(seats.find(x=>x.id===k)?.points??0)+' 分':k===p.id?'本国':({war:'交战',peace:'和平',alliance:'同盟'}[p.relations?.[k]?.status]||'中立');
   case 'fuel':return '运行 '+(a.operating?.[k]||0)+' 座';
   default:return '';
  }
 }
 function voteText(a,v,base){
  if(!v||v.choice==='abstain')return '弃权';
  return [sides(a)[0]===v.choice?'A':'B',label(a,v.target),(base+v.extra)+' 票'].filter(Boolean).join(' · ');
 }
 function voteRow(a,i){
  const topic=CONGRESS_TOPICS[a.topic],own=a.ballots[p.id],d=own||state.drafts.get(a.topic);
  const disabled=!allowed||!!own||state.busy,abs=d.choice==='abstain',cost=costOf(d),rest=remaining();
  const plus=extraVoteCost(d.extra+1)-cost,base=c.weights[p.id]||0;
  const btn=(choice,txt)=>`<button type="button" data-choice="${choice}" aria-pressed="${choice===d.choice}" ${disabled?'disabled':''}>${txt}</button>`;
  const pick=(k,index)=>{
   const icon=typeOf(a)==='civ'?face(k):targetIcon(typeOf(a),k),note=hint(a,k);
   return `<button type="button" data-congress-target="${index}" aria-pressed="${d.target===k}" ${disabled||abs?'disabled':''}>${icon}<span>${label(a,k)}${note?`<small>${note}</small>`:''}</span></button>`;
  };
  const alternative=(choice,n)=>{
   const name=options[a.topic]?.[n]||(n?'反对':'赞成');
   return btn(choice,`<b>${n?'B':'A'}　${name}</b><span>${esc(n?topic.optionB||'维持现状。':topic.optionA||topic.description)}</span>`);
  };
  return `<article data-congress-topic="${a.topic}" data-index="${i}">
   <header>${seal(a.topic)}<h3>${esc(topic.name)}</h3></header>
   <div class="wc-options">${sides(a).map(alternative).join('')}</div>
   ${targets(a).length?`<div class="wc-targets">${targets(a).map(pick).join('')}</div>`:''}
   ${own?`<div class="wc-record">已表决　${voteText(a,own,base)}　消耗 ${cost}</div>`:allowed?`
   <div class="wc-budget">
    <button data-step="-1" aria-label="减少附加票" ${disabled||abs||d.extra===0?'disabled':''}>−</button>
    <b>${abs?0:base+d.extra} 票</b>
    <button data-step="1" aria-label="增加附加票" ${disabled||abs||plus>rest||d.extra>=CONGRESS_RULES.maxExtraVotes?'disabled':''}>+</button>
    <small>${abs?'不消耗支持':`基础 ${base} ＋ 附加 ${d.extra}　消耗 ${cost}${d.extra>=CONGRESS_RULES.maxExtraVotes?'':'　下一票 '+plus}`}</small>
    ${btn('abstain','弃权')}
   </div>`:''}
  </article>`;
 }
 function emergencies(){
  const crises=(g.diplomacy?.agendas||[]).filter(a=>a.emergency?.status==='active'||a.status==='voting');
  if(!crises.length)return c?'':'<p class="wc-quiet">暂无特别紧急会议</p>';
  return `<section class="wc-aid"><h3>特别紧急会议</h3>${crises.map(a=>{
   const e=a.emergency,top=Object.entries(e?.points||{}).filter(([id])=>known(+id)).sort((a,b)=>b[1]-a[1]).slice(0,3);
   const cause={stateLiberation:'城邦解放',betrayal:'背盟干预',nuclear:'核袭救援'}[a.reason];
   return `<p>${esc([cause,a.cityName].filter(Boolean).join(' · ')||'国际援助')} · ${e?.remaining??Math.ceil(Math.max(0,a.endsAt-(g.realtime?.time??g.turn*20))/20)} ${unit}　${top.map(([id,n])=>nation(+id)+' '+n).join(' · ')}</p>`;
  }).join('')}</section>`;
 }
 function recess(){
  const live=s.resolutions||[],active=live.length>0;
  const papers=active?live:(s.upcoming||[]).map(topic=>({topic}));
  return `<section class="wc-recess"><h3>${active?'生效中的国际决议':'待议法案前瞻'}</h3>
   ${papers.map(r=>{
    const spec=CONGRESS_TOPICS[r.topic],side=r.choice?(sides(r)[0]===r.choice?'A':'B'):null;
    return `<div class="wc-law">${seal(r.topic)}<div><b>${esc(spec.name)}${side?' · '+side+'　'+label(r,r.target):''}</b>
     ${active?`<p>${esc(side==='B'?spec.optionB:spec.optionA||spec.description)}</p><progress max="${effectPeriods}" value="${r.expires-g.turn}"></progress>`:`<p>${spec.optionB?'A　':''}${esc(spec.optionA||spec.description)}</p>${spec.optionB?`<p>B　${esc(spec.optionB)}</p>`:''}`}</div>
     ${active?`<small>剩余 ${r.expires-g.turn} ${unit}</small>`:''}</div>`;
   }).join('')||'<p>暂无决议</p>'}
  </section>`;
 }
 function history(){
  if(!s.history?.length)return '';
  return `<section class="wc-history"><h3>历届大会纪要</h3>${s.history.map(h=>`
   <details data-log="${h.id}"><summary>第 ${h.id} 届　<small>${h.agenda.map(a=>esc(CONGRESS_TOPICS[a.topic].name)).join('　·　')}</small></summary>
   ${h.agenda.map(a=>{
    const v=a.ballots[p.id],r=a.result,win=r?.choice&&v?.choice===r.choice&&(!(a.targets||a.topic==='leadership')||v.target===r.target);
    const totals=sides(a).map(side=>a.tally?.[side]||0);
    const side=r?.choice===sides(a)[0]?'A':'B';
    const result=r?.choice?[side,label(a,r.target),a.topic==='leadership'?(side==='A'?'+2 外交积分':'−2 外交积分'):''].filter(Boolean).join(' · '):a.passed?'通过':'未通过';
    const own=h.weights[p.id]!=null;
    const refund=v?.choice&&v.choice!=='abstain'?`　${win?'命中 '+signed(v.points??1)+' 外交积分':'未命中'}　退还 ${v.refund||0} 支持`:'';
    return `<div class="wc-minutes"><b>${esc(CONGRESS_TOPICS[a.topic].name)}　${result}</b>
     <span>A　${totals[0]}　∶　${totals[1]}　B</span>
     ${a.targetTally?`<div><small>各目标得票</small>${Object.entries(a.targetTally).map(([k,n])=>`<small>${label(a,typeOf(a)==='civ'?+k:k)}　${n[0]} ∶ ${n[1]}</small>`).join('')}</div>`:''}
     ${own?`<p>本国选票　${voteText(a,v,h.weights[p.id])}${refund}</p>`:''}</div>`;
   }).join('')}</details>`).join('')}</section>`;
 }
 function ranking(){
  return `<details class="wc-ranking" data-log="rank"><summary>外交积分</summary>
   <ol>${leaders.map(({id,points},i)=>`<li><small>${i+1}</small>${face(id)}${nation(id)}<progress max="20" value="${points}"></progress><b>${points}</b></li>`).join('')}</ol></details>`;
 }
 function ledger(){
  if(!allowed)return '<div class="wc-ledger">旁听席</div>';
  if(!pending.length)return '<div class="wc-ledger wc-signed" role="status">本届选票已提交　·　等待开票</div>';
  const rest=remaining(),missing=pending.filter(a=>!complete(a));
  return `<div class="wc-ledger">
   <span>预留 ${funds-rest}　投后剩余 <b data-balance>${rest}</b> 支持</span>
   <small aria-live="polite">${rest<0?'外交支持不足':missing.length?`<button data-next-motion="${missing[0].topic}">${missing.length} 项待表决　›</button>`:'方案落败全退 · 目标落败退半'}</small>
   <button data-submit-slate ${state.busy||missing.length||rest<0?'disabled':''}>${state.busy?'正在提交':'提交全部表决'}</button>
  </div>`;
 }
 function render(){
  const old=host.querySelector('.wc');
  const top=old?.dataset.session===key?old.querySelector('.wc-scroll').scrollTop:0;
  const opened=[...host.querySelectorAll('[data-log][open]')].map(el=>el.dataset.log);
  host.innerHTML=`<div class="wc ${s.modern?'wc-modern':''}" data-session="${esc(key)}">
   <div class="wc-head">
    <div>${emblem(s.modern)}<h2>万国公议</h2><span>${c?'第 '+c.id+' 届':'休会期'}</span>${ruleHelp('投票与退票规则',rule)}</div>
    <div class="wc-time">${when}${c?'<small>匿名表决</small>':''}</div>
    <div class="wc-summary"><span>外交积分 <b>${points}</b> / 20 ${ruleHelp('外交积分前三',rank)}</span>
     <span>外交支持 <b data-congress-favor>${funds}</b> <small>（${signed(income.total)} / ${unit}）</small> ${ruleHelp('每'+unit+'外交支持明细',detail)}</span></div>
   </div>
   <div class="wc-scroll" tabindex="0" aria-label="大会议程"><div class="wc-stream">
    ${c?`<div class="wc-agenda">${c.agenda.map(voteRow).join('')}</div>`:recess()}
    ${emergencies()}${history()}${c?'':ranking()}
   </div></div>
   ${c?ledger():''}
  </div>`;
  const root=host.querySelector('.wc');
  for(const el of root.querySelectorAll('[data-log]'))el.open=opened.includes(el.dataset.log);
  root.querySelector('.wc-scroll').scrollTop=top;
  root.querySelector('[data-next-motion]')?.addEventListener('click',e=>{
   const row=root.querySelector(`[data-congress-topic="${e.currentTarget.dataset.nextMotion}"]`);
   const target=row.querySelector('[data-choice][aria-pressed=true]')?'[data-congress-target]:enabled':'[data-choice]:enabled';
   row.scrollIntoView({block:'start',behavior:matchMedia('(prefers-reduced-motion: reduce)').matches?'instant':'smooth'});
   row.querySelector(target)?.focus({preventScroll:true});
  });
  root.querySelector('[data-submit-slate]')?.addEventListener('click',async()=>{
   if(!allowed||state.busy||remaining()<0||!pending.length||!pending.every(complete))return;
   const votes=pending.map(a=>{
    const {choice,target,extra}=state.drafts.get(a.topic);
    return {topic:a.topic,choice,extra,...(choice!=='abstain'&&targets(a).length?{target}:{})};
   });
   state.busy=true;
   render();
   try{await act({type:'voteCongress',congress:c.id,votes},p.id);}
   finally{
    state.busy=false;
    if(host.querySelector('.wc')&&cache.get(host)===state)state.render();
   }
  });
  root.querySelector('.wc-agenda')?.addEventListener('click',e=>{
   const b=e.target.closest('button'),row=b?.closest('article');
   if(!row||!allowed||state.busy||b.disabled)return;
   const a=c.agenda[+row.dataset.index],d=state.drafts.get(a.topic),data=b.dataset;
   if(a.ballots[p.id])return;
   if(data.choice){
    d.choice=data.choice===d.choice&&d.choice==='abstain'?null:data.choice;
    if(d.choice==='abstain'){d.extra=0;d.target=null;}
   }else if(data.congressTarget!=null)d.target=targets(a)[+data.congressTarget];
   else if(data.step)d.extra+=Number(data.step);
   const index=[...row.querySelectorAll('button')].indexOf(b);
   render();
   host.querySelectorAll('.wc-agenda article')[+row.dataset.index]?.querySelectorAll('button')[index]?.focus({preventScroll:true});
  });
 }
 state.render=render;
 render();
}
