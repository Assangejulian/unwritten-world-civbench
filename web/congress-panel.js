import {CONGRESS_TOPICS,extraVoteCost,CONGRESS_RULES,congressSchedule,congressTargetName} from '/congress.mjs';
import {leaderFor,civilizationEra} from '/rules.mjs';
import {ruleHelp} from './rule-help.js';
import {lmIcon} from './leader-insignia.js';

const motif={
 charter:'M24 5v36m-9 0h18M7 13l17-4 17 4M7 13l-5 14h12L7 13m34 0-7 14h12L41 13M2 27q6 11 12 0m20 0q6 11 12 0',
 luxuries:'M4 19l9-10h22l9 10-20 22L4 19h40M13 9l11 32L35 9M15 19l9-10 9 10',
 patronage:'M5 40h38M8 36V16l16-9 16 9v20M6 17h36M16 36V25a8 8 0 0 1 16 0v11M12 21v13m24 0V21M24 10v4',
 arms:'M24 5l15 6v12Q38 35 24 43 10 35 9 23V11L24 5Zm0 6v25M16 31l16-15m-16 0 16 15M13 22l8-8m6 0 8 8',
 doctrine:'M9 8h30q0 20-15 21Q9 28 9 8Zm15 21v10m-9 2q9-5 18 0M10 13Q-2 13 13 24m25-11q12 0-3 11M19 17h10m-5-5v11',
 fuel:'M8 40C2 13 26 16 39 5Q43 42 8 40Zm-2 3 27-30M19 29h11m-7-5v-6',
 digital:'M24 21a3 3 0 1 0 .1 0M6 10Q13 3 33 23T41 39Q31 43 13 24T6 10ZM42 10Q35 3 15 23T7 39Q17 43 35 24T42 10ZM24 3C11 3 11 45 24 45S37 3 24 3Z',
 leadership:'M6 13l10 10 8-15 8 15 10-10-5 21H11L6 13ZM12 39h24M24 22l3 4-3 4-3-4Z'
};
const sealKey={scholars:'doctrine',borders:'patronage',forces:'arms',protection:'charter',nonproliferation:'digital'};
function seal(topic){
 return `<i class="wc-wax" aria-hidden="true"><svg viewBox="0 0 48 48"><path d="${motif[sealKey[topic]||topic]||motif.charter}"/></svg></i>`;
}
function emblem(modern){
 const leaves=Array.from({length:9},(_,i)=>`<path transform="rotate(${i*8} 48 48)" d="M13 66q-7-6-6-14 7 4 6 14Zm1 0q4-3 4-10-6 3-4 10Z"/>`).join('');
 const center=modern?'M48 24a24 24 0 1 0 .1 0M24 48h48M48 24v48M28 35q20 7 40 0M28 61q20-7 40 0M48 24C30 35 30 61 48 72 66 61 66 35 48 24Z':'M48 22v43m-10 2h20M28 35q20-10 40 0M28 35l-9 17h18l-9-17Zm40 0-9 17h18l-9-17ZM19 52q9 14 18 0m22 0q9 14 18 0M30 70l30 4m6-4-30 4';
 return `<svg class="wc-emblem" viewBox="0 0 96 96" aria-hidden="true"><circle cx="48" cy="48" r="46" stroke-dasharray="1 3"/><circle cx="48" cy="48" r="44"/><path d="${center}" stroke-width="1.8"/><g fill="currentColor" stroke-width=".3">${leaves}<g transform="translate(96 0) scale(-1 1)">${leaves}</g></g><path d="M12 63q16 26 46 22M84 63Q68 89 38 85"/></svg>`;
}
const ballot=v=>typeof v==='string'?{choice:v,extra:0}:v;
const sides=a=>a.topic==='leadership'?['gain','lose']:['support','oppose'];
const selectedCost=d=>!d||d.choice==='abstain'?0:extraVoteCost(d.extra);
const signed=n=>n>0?'+'+n:String(n||0);
const cache=new WeakMap();

export function mountCongress(host,g,p,{control,act,esc,portrait}){
 const s=g.congress,c=s?.current,unit=g.settings.playMode==='turns'?'回合':'周期',income=p.diplomaticFavorIncome||{};
 const key=[g.id,p.id,c?.id].join('/'),previous=cache.get(host);
 const state=previous?.key===key?previous:{key,drafts:new Map(),busy:false};
 cache.set(host,state);
 const {interval,votingPeriods,effectPeriods}=congressSchedule(g);
 const known=id=>!!g.players[id]&&(id===p.id||g.visuals?.view<0||p.met?.includes(id));
 const nation=id=>known(id)?esc(g.players[id].short||g.players[id].name):'匿名席 '+(id+1);
 const face=id=>known(id)?portrait(leaderFor(g.players[id]),true):'<i class="wc-unknown">?</i>';
 const label=(a,target)=>target==null?'':CONGRESS_TOPICS[a.topic].targetType==='civ'?nation(target):esc(congressTargetName(a.topic,target));
 const seats=s?.seats||[],leaders=seats.filter(x=>x.known&&known(x.id)).sort((a,b)=>b.points-a.points||a.id-b.id);
 const points=p.victory?.diplomacy?.points??seats.find(x=>x.id===p.id)?.points??0;
 const funds=Math.floor(p.diplomaticFavor||0),allowed=control&&p.alive&&c?.participants.includes(p.id);
 const submitted=seats.filter(x=>x.submitted===c?.agenda.length).length;
 const left=Math.max(0,(c?.closesTurn??s?.nextTurn??g.turn)-g.turn);
 const when=c?`表决剩余 ${left} ${unit}　${submitted}/${seats.length} 国已投完`:s?.waitingForMedieval?'进入中世纪后召开':`距下届大会 ${left} ${unit}`;
 const rule=`每 ${interval} ${unit}召开，表决 ${votingPeriods} ${unit}，决议生效 ${effectPeriods} ${unit}。基础票于开会时锁定。附加票依次消耗 10、20、30…外交支持，最多 10 票。有效票须过半或刚好一半，平票不通过。先定方案，再按票数选目标。命中得 1 外交积分，方案落败全退，同方案但目标落败退一半。未投视为弃权。`;
 const detail=Object.entries({government:'政体',cityStates:'宗主城邦',alliances:'同盟',diplomaticDistrict:'外交区',occupation:'占领他国首都',league:'万国之盟'}).map(([k,n])=>n+'　'+signed(income[k])).join('\n');
 const rank=leaders.slice(0,3).map((x,i)=>(i+1)+'　'+nation(x.id)+'　'+x.points+' 分').join('\n');
 const remaining=()=>funds-(c?.agenda||[]).reduce((n,a)=>n+(a.ballots[p.id]?0:selectedCost(state.drafts.get(a.topic))),0);
 function chamber(){
  const modern=s.modern??civilizationEra(p)>=4;
  return `<section class="wc-chamber" aria-label="代表团席位" style="--count:${Math.max(1,seats.length)}">
  <svg class="wc-arc" viewBox="0 0 1000 180" preserveAspectRatio="none" aria-hidden="true">${[0,12,24,44,72].map((n,i)=>`<path d="M${22+n} 179Q500 ${-120+1.9*n} ${978-n} 179" opacity="${i===1?.8:.28}"/>`).join('')}</svg>
  ${emblem(modern)}
  ${seats.map(({id,weight,points,submitted},i)=>{
    const x=seats.length>1?2*i/(seats.length-1)-1:0,relation=p.relations?.[id];
    const status=id===p.id?'本国':({war:'交战',peace:'和平',alliance:'同盟'}[relation?.status]||'中立');
    const text=known(id)?`${nation(id)} · ${status} · 基础 ${weight} 票 · ${points} 积分`:nation(id);
    return `<span class="wc-seat ${id===p.id?'wc-self':''} ${submitted?'wc-lit':''}" style="left:${50+x*42}%;top:${22+x*x*43}%" title="${text}" aria-label="${text}" tabindex="0">${face(id)}<small>${known(id)?(c?weight+' 票':points+' 分'):'?'}</small></span>`;
  }).join('')}</section>`;
 }
 const targetList=a=>a.targets||(a.topic==='leadership'?c.participants:[]);
 const outcome=(a,choice)=>sides(a)[0]===choice?'A':'B';
 function voteCard(a,i){
   const topic=CONGRESS_TOPICS[a.topic],targets=targetList(a),own=ballot(a.ballots[p.id]),opts=sides(a);
   if(!state.drafts.has(a.topic))state.drafts.set(a.topic,{choice:null,target:null,extra:0});
   const d=own||state.drafts.get(a.topic),disabled=!allowed||!!own||state.busy,abs=d.choice==='abstain',cost=selectedCost(d),rest=remaining();
   const plus=extraVoteCost(d.extra+1)-cost,base=c.weights[p.id]||0;
   const selected=d.choice&&(abs||!targets.length||d.target!=null&&targets.includes(d.target)&&(topic.targetType!=='civ'||g.players[d.target]?.alive));
   const btn=(choice,txt)=>`<button type="button" data-choice="${choice}" aria-pressed="${choice===d.choice}" ${disabled?'disabled':''}>${txt}</button>`;
   const pick=(target,index)=>{
     const icon=topic.targetType==='civ'?face(target):['luxury','fuel'].includes(topic.targetType)?lmIcon('res-'+target):'';
     return `<button type="button" data-congress-target="${index}" aria-pressed="${d.target===target}" ${disabled||abs||topic.targetType==='civ'&&!g.players[target]?.alive?'disabled':''}>${icon}${label(a,target)}</button>`;
   };
   return `<article data-congress-topic="${a.topic}" data-index="${i}">
    <header>${seal(a.topic)}<h3>${esc(topic.name)}</h3><small>${a.submitted??0} 国已投</small></header>
    <div class="wc-options">${opts.map((choice,n)=>btn(choice,`<b>${n?'B':'A'}　${a.topic==='leadership'?(n?'扣除':'授予'):a.targets?(n?'制裁':'扶持'):(n?'反对':'赞成')}</b><span>${esc(n?topic.optionB||'维持现状。':topic.optionA||topic.description)}</span>`)).join('')}</div>
    <div class="wc-targets">${targets.map(pick).join('')}</div>
    ${own?`<div class="wc-record"><em>已表决</em>${abs?'弃权':outcome(a,d.choice)+' · '+label(a,d.target)+'　'+(base+d.extra)+' 票'}</div>`:allowed?`
    <div class="wc-budget">
     <button data-step="-1" aria-label="减少附加票" ${disabled||abs||d.extra===0?'disabled':''}>−</button>
     <div><b>${abs?0:base+d.extra} 票</b><small>${abs?'不消耗支持':`基础 ${base} ＋ 附加 ${d.extra}`}</small></div>
     <button data-step="1" aria-label="增加附加票" ${disabled||abs||plus>rest||d.extra>=CONGRESS_RULES.maxExtraVotes?'disabled':''}>+</button>
     <span>消耗 ${cost}<small>${abs||d.extra>=CONGRESS_RULES.maxExtraVotes?'':`下一票 +${plus}`}</small></span>
    </div>
    <footer>${btn('abstain','弃权')}<button data-congress-vote="${a.topic}" ${disabled||!selected||rest<0?'disabled':''}>${abs?'确认弃权':'落印表决'}</button></footer>`:'<div class="wc-record">旁听</div>'}
   </article>`;
 }
 function recess(){
   const live=s?.resolutions||[],active=live.length>0;
   const papers=active?live:(s?.upcoming||[]).map(topic=>({topic}));
   const crises=(g.diplomacy?.agendas||[]).filter(a=>a.emergency?.status==='active'||a.status==='voting');
   return `<div class="wc-recess"><section><h3>${active?'生效中的国际决议':'待议法案前瞻'}</h3>
   ${papers.map(r=>{
     const spec=CONGRESS_TOPICS[r.topic],side=r.choice?outcome(r,r.choice):null;
     return `<div class="wc-law">${seal(r.topic)}<div><b>${esc(spec.name)}${side?' · '+side+'　'+label(r,r.target):''}</b>
      ${active?`<p>${esc(side==='B'?spec.optionB:spec.optionA||spec.description)}</p><progress max="${effectPeriods}" value="${r.expires-g.turn}"></progress>`:`<p>${esc(spec.optionA||spec.description)}</p>${spec.optionB?`<p>${esc(spec.optionB)}</p>`:''}`}</div>
      ${active?`<small>${r.expires-g.turn} ${unit}</small>`:''}</div>`;
   }).join('')||'<p>暂无决议</p>'}
   </section><section><h3>外交积分</h3>
   <ol>${leaders.map(({id,points},i)=>`<li><small>${i+1}</small>${face(id)}${nation(id)}<progress max="20" value="${points}"></progress><b>${points}</b></li>`).join('')}</ol>
   <h3>特别紧急会议</h3>${crises.map(a=>{
     const e=a.emergency,top=Object.entries(e?.points||{}).filter(([id])=>known(+id)).sort((a,b)=>b[1]-a[1]).slice(0,3);
     return `<p>${esc(a.cityName||'国际援助')} · ${e?.remaining??Math.ceil(Math.max(0,a.endsAt-(g.realtime?.time??g.turn*20))/20)} ${unit}　${top.map(([id,n])=>nation(+id)+' '+n).join(' · ')}</p>`;
   }).join('')||'<p>暂无紧急会议</p>'}</section></div>`;
 }
 function history(){
  return `<details class="wc-history" ${host.querySelector('.wc-history[open]')?'open':''}><summary>历届大会档案　${s?.history?.length||0}</summary>
  ${(s?.history||[]).map(h=>h.agenda.map(a=>{
    const v=ballot(a.ballots[p.id]),r=a.result,win=r?.choice&&v?.choice===r.choice&&(!(a.targets||a.topic==='leadership')||v.target===r.target);
    return `<div><span>第 ${h.id} 届</span><b>${esc(CONGRESS_TOPICS[a.topic].name)}</b><span>${r?.choice?outcome(a,r.choice)+'　'+label(a,r.target):a.passed?'通过':'未通过'}</span><span>${sides(a).map(side=>a.tally?.[side]||0).join(' ∶ ')}</span><span>${win?'同案命中':v&&v.choice!=='abstain'?'未命中':'弃权'}</span></div>`;
  }).join('')).join('')}</details>`;
 }
 function render(){
  const top=host.scrollTop,targetScroll=[...host.querySelectorAll('.wc-targets')].map(el=>el.scrollTop);
  const progress=Math.min(1,Math.max(0,1-left/(c?votingPeriods:interval)));
  host.innerHTML=`<div class="wc">
    <div class="wc-head"><div><h2>万国公议</h2><span>${c?'第 '+c.id+' 届':'休会期'}</span>${ruleHelp('投票与退票规则',rule)}</div>
    <div class="wc-time">${when}<i style="--fill:${s?.waitingForMedieval?0:progress*100}%"></i></div>
    <div class="wc-summary"><span>外交积分 <b>${points}</b> / 20 ${ruleHelp('外交积分前三',rank)}</span>
    <span>外交支持 <b data-congress-favor>${funds}</b> ${signed(income.total)} / ${unit} ${ruleHelp('每'+unit+'外交支持明细',detail)}</span></div></div>
    ${chamber()}
    ${c?`<div class="wc-agenda" style="--n:${Math.min(3,c.agenda.length)}">${c.agenda.map(voteCard).join('')}</div>
       <div class="wc-ledger">${allowed?`预留 ${funds-remaining()}　投票后剩余 <b data-balance>${remaining()}</b> 外交支持<span>方案落败全退 · 目标落败退半</span>`:'旁听席'}</div>`:recess()}
    ${history()}
  </div>`;
  host.scrollTop=top;
  host.querySelectorAll('.wc-targets').forEach((el,i)=>el.scrollTop=targetScroll[i]||0);
  host.querySelector('.wc-agenda')?.addEventListener('click',async e=>{
    const b=e.target.closest('button'),row=b?.closest('article');
    if(!row||!allowed||state.busy||b.disabled)return;
    const a=c.agenda[+row.dataset.index],d=state.drafts.get(a.topic),data=b.dataset;
    if(a.ballots[p.id])return;
    if(data.congressVote){
      const action={type:'voteCongress',congress:c.id,topic:a.topic,choice:d.choice,extra:d.extra};
      if(d.choice!=='abstain'&&targetList(a).length)action.target=d.target;
      state.busy=true;
      const old=host.querySelector('.wc');
      old.querySelectorAll('article button').forEach(n=>n.disabled=true);
      try{await act(action,p.id);}finally{
        state.busy=false;
        if(host.querySelector('.wc')&&cache.get(host)===state)state.render();
      }
      return;
    }
    if(data.choice){
      d.choice=data.choice;
      if(d.choice==='abstain'){d.extra=0;d.target=null;}
    }else if(data.congressTarget!=null)d.target=targetList(a)[+data.congressTarget];
    else if(data.step)d.extra+=Number(data.step);
    const index=[...row.querySelectorAll('button')].indexOf(b);
    render();
    host.querySelectorAll('article')[+row.dataset.index]?.querySelectorAll('button')[index]?.focus({preventScroll:true});
  });
 }
 state.render=render;
 render();
}
