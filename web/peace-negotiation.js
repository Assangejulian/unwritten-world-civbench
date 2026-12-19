import {LEADERS,RESOURCES} from '/rules.mjs';
const esc=v=>String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
function dispatchNote(game,budget,seconds,joint){
 const turns=game.settings?.playMode==='turns'||game.playMode==='turns';
 const wait=n=>turns?Math.ceil(n/20)+' 回合':Math.ceil(n)+' 游戏秒';
 const reason=seconds>0?'还需 '+wait(seconds):!joint&&budget?.blocked||'可派遣';
 return `派遣不限次数 · 本方求援与议和共用 ${wait(game.diplomacy?.rules?.envoyCooldown??200)} 冷却 · ${reason} · 派遣费 10 金币`;
}
const modes={white:'无条件停战',concession:'主动让步',demand:'索取赔付',surrender:'投降并签约'};
export function peaceTermsMarkup(game,offer){
 const t=offer.terms||{mode:'white'},payer=game.players[t.mode==='demand'?offer.to:offer.from],recipient=game.players[t.mode==='demand'?offer.from:offer.to],names=new Map((offer.cityNames||[]).map(c=>[c.id,c.name]));
 const lines=[];if(t.gold)lines.push(`一次性支付 <b>${t.gold}</b> 金币`);if(t.cities?.length)lines.push('割让 '+t.cities.map(id=>'<b>'+esc(names.get(id)||game.cities.find(c=>c.id===id)?.name||'指定城池')+'</b>').join('、'));
 if(t.tradeShare)lines.push(`贸易路线金币收益的 <b>${t.tradeShare}%</b>，持续 ${t.durationTurns} 个周期`);if(t.resource)lines.push(`供应 <b>${esc(RESOURCES[t.resource]?.name)} × ${t.resourceAmount}</b>，持续 ${t.durationTurns} 个周期`);
 if(t.mode==='surrender')lines.push(`正式投降；保留剩余国土，双方停战保护持续 <b>${t.durationTurns}</b> 个周期`);
 const joint=offer.kind==='jointWar';if(joint)lines.unshift(`${esc(recipient?.name)} 加入战争，共同对抗 <b>${esc(game.players[offer.enemy]?.name)}</b>`,'共同战争期间相互通行 '+t.durationTurns+' 个周期；任一方退出后通行及后续资源、分成停止。');
 return `<div class="peace-term-heading"><strong>${joint?'联合战争 · 求援补偿':modes[t.mode]||modes.white}</strong>${lines.length?`<span>${esc(payer?.name)} → ${esc(recipient?.name)}</span>`:'<span>保留双方当前控制的城池</span>'}</div><ul class="peace-term-list">${(lines.length?lines:['双方停止交战，获得 20 个经济周期的停战保护。']).map(s=>'<li>'+s+'</li>').join('')}</ul>${t.message?'<blockquote>“'+esc(t.message)+'”</blockquote>':''}`;
}

export class PeaceNegotiation{
 constructor({onSend,onAnswer,onPause,onControl}){
  this.callbacks={onSend,onAnswer,onPause,onControl};this.seen=new Set();this.queue=[];this.dialog=document.createElement('dialog');this.dialog.id='peace-audience';this.dialog.setAttribute('aria-labelledby','peace-audience-title');document.body.append(this.dialog);
  this.dialog.addEventListener('close',()=>{this.offerId=null;this.composing=false;this.dialog.replaceChildren();});
 }
 update(game,session,context={}){
  this.game=game;this.session=session;this.context=context;
  if(this.world!==game.id){this.dialog.close();this.world=game.id;this.seen.clear();this.queue=[];for(const o of game.diplomacy?.proposals||[])if(o.envoy&&o.status!=='pending'&&o.createdAt<(session.time||0)-5)this.seen.add(o.id);}
  const offers=(game.diplomacy?.proposals||[]).filter(o=>o.envoy&&(context.view<0||[o.from,o.to].includes(context.view)));
  for(const offer of offers)if(!this.seen.has(offer.id)){this.seen.add(offer.id);this.queue.push(offer.id);}
  if(context.menuShown&&this.dialog.open)this.dialog.close();
  if(this.dialog.open&&!this.composing){const offer=offers.find(o=>o.id===this.offerId);if(!offer){this.dialog.close();return;}const key=this.offerKey(offer);if(key!==this.renderKey)this.renderOffer(offer);else this.updateCountdown(offer);}
  if(this.dialog.open&&this.composing){const context=game.diplomacy.negotiators.find(n=>n.player===this.from),budget=context?.budgets.find(b=>b.other===(this.enemy??this.to)),cooldown=Math.max(0,(budget?.readyAt||0)-(session.time??game.realtime?.time??game.turn*20)),label=this.dialog.querySelector('[data-compose-budget]');if(label)label.textContent=dispatchNote(game,budget,cooldown,this.enemy!==undefined);const button=this.dialog.querySelector('[type="submit"]');if(button)button.disabled=!budget?.warId||cooldown>0||this.enemy===undefined&&!!budget.blocked||session.busy||this.enemy!==undefined&&!context?.aidRequests?.some(a=>a.to===this.to&&a.enemy===this.enemy);}
  if(context.suppressAuto){this.queue=[];return;}// style B: envoys surface as notifications instead of auto-opening
  if(!this.dialog.open&&!context.menuShown&&!context.activeModal&&this.queue.length){const id=this.queue.shift(),offer=offers.find(o=>o.id===id);if(offer)this.openOffer(offer);}
 }
 offerKey(o){return JSON.stringify([o.status,o.decisionReason,o.reason,this.game.players[o.to]?.manual,this.remaining(o)>0,this.session.busy]);}
 remaining(o){if(o.kind==='jointWar')return 0;const r=this.game.players[o.from]?.relations?.[o.to];return o.status==='pending'?Math.max(0,(r?.warStartedAt??o.createdAt)+160-(this.session.time||0)):0;}
 updateCountdown(o){const label=this.dialog.querySelector('[data-peace-countdown]');if(label)label.textContent=o.status==='pending'?`${Math.ceil(Math.max(0,o.expiresAt-(this.session.time||0)))} 游戏秒内答复`:'';const war=this.dialog.querySelector('[data-peace-war-countdown]');if(war)war.textContent=this.remaining(o)>0?'战争仍需 '+Math.ceil(this.remaining(o))+' 游戏秒。请返回战场并恢复模拟，届时可再次接见。 ':'';}
 frame(from,to,title){
  const host=this.game.players[to],guest=this.game.players[from],leader=LEADERS.find(l=>l.key===host.leaderKey),image=leader?`<img class="audience-leader" src="/assets/leaders/${esc(leader.key)}.webp" alt="${esc(leader.name)}" decoding="async">`:'';
  return `<button class="audience-close" data-audience-close aria-label="返回战场">×</button><section class="audience-stage"><div class="audience-title"><small>${esc(host.name)} · 首都议事厅</small><h2 id="peace-audience-title">${esc(title)}</h2><p>${esc(guest.name)} 的来使递交外交文书</p></div>${image}<img class="audience-envoy" src="/assets/negotiation/envoy-audience.webp" alt="递交外交文书的来使" decoding="async"><div class="audience-names"><span>${esc(host.leader)}<small>${esc(host.name)}</small></span><span>外交来使<small>${esc(guest.name)}</small></span></div></section>`;
 }
 bindClose(){this.dialog.querySelector('[data-audience-close]').onclick=()=>this.dialog.close();}
 async openOffer(offer){
  this.composing=false;this.offerId=offer.id;this.renderOffer(offer);if(!this.dialog.open)this.dialog.showModal();
  if(offer.status==='pending'&&this.game.players[offer.to]?.manual&&this.session.running){try{await this.callbacks.onPause();}catch{} }
 }
 renderOffer(offer){
  this.renderKey=this.offerKey(offer);const host=this.game.players[offer.to],pending=offer.status==='pending',manual=host?.manual,remaining=this.remaining(offer),status={pending:'等待首都答复',accepted:offer.kind==='jointWar'?'援军已参战':'和约已签署',rejected:'提议已被拒绝',expired:offer.reason==='envoyKilled'?'来使遇害，谈判中止':'提议已失效'}[offer.status];
  const joint=offer.kind==='jointWar';
  const controls=pending&&manual?`<button class="button-primary" data-peace-answer="acceptDiplomacy" ${remaining>0||this.session.busy?'disabled':''}>${joint?'接受补偿并参战':'接受并签署'}</button><button data-peace-answer="rejectDiplomacy" ${this.session.busy?'disabled':''}>拒绝提议</button>`:pending?`<span>接见国由 AI 决定是否接受。</span><button data-peace-takeover>由我处理</button>`:'<button class="button-primary" data-peace-return>返回战场</button>';
  this.dialog.innerHTML=this.frame(offer.from,offer.to,joint?'联合战争会谈':'首都会谈')+`<section class="audience-document"><div class="audience-state"><strong class="${offer.status==='accepted'?'signed-seal':''}">${status}</strong><span data-peace-countdown></span></div>${peaceTermsMarkup(this.game,offer)}<p class="peace-rules-note"><span data-peace-war-countdown></span>双方派遣次数不限，各自计算冷却。${offer.decisionReason?' '+esc(offer.decisionReason):''}</p><p data-peace-error role="status"></p><div class="audience-actions">${controls}</div></section>`;
  this.bindClose();this.updateCountdown(offer);this.dialog.querySelector('[data-peace-return]')?.addEventListener('click',()=>this.dialog.close());
  this.dialog.querySelector('[data-peace-takeover]')?.addEventListener('click',async()=>{try{await this.callbacks.onControl(offer.to);}catch(e){this.error(e);}});
  this.dialog.querySelectorAll('[data-peace-answer]').forEach(button=>button.onclick=async()=>{button.disabled=true;try{await this.callbacks.onAnswer(offer.to,offer.id,button.dataset.peaceAnswer);}catch(e){this.error(e);button.disabled=false;}});
 }
 error(error){const label=this.dialog.querySelector('[data-peace-error]');if(label)label.textContent=error.message||String(error);}
 openCompose(from,to,enemy){
  this.composing=true;this.offerId=null;this.from=from;this.to=to;this.enemy=enemy;const joint=enemy!==undefined,context=this.game.diplomacy.negotiators.find(n=>n.player===from),budget=context?.budgets.find(b=>b.other===(enemy??to)),recommended=(joint?context?.aidRequests?.find(r=>r.to===to&&r.enemy===enemy)?.recommended:budget?.recommended)||{mode:joint?'concession':'white',gold:0,tradeShare:0,cities:[],durationTurns:20};
  this.dialog.innerHTML=this.frame(from,to,joint?'起草求援文书':'起草议和文书')+`<section class="audience-document">${joint?`<p class="peace-rules-note">求援对象：${esc(this.game.players[to].name)} · 联合对敌：${esc(this.game.players[enemy].name)}</p>`:''}<p class="peace-rules-note" data-compose-budget>${esc(dispatchNote(this.game,budget,budget?.cooldown||0,joint))}</p><form id="peace-compose"><div class="peace-fields"><label>提议类型<select name="mode">${Object.entries(joint?{concession:'提供求援补偿'}:modes).map(([key,label])=>`<option value="${key}" ${key===recommended.mode?'selected':''}>${label}</option>`).join('')}</select></label><label>一次性金币<input name="gold" type="number" min="0" max="5000" step="1" value="${recommended.gold||0}"></label><label>贸易收入分成 %<input name="tradeShare" type="number" min="0" max="40" step="1" value="${recommended.tradeShare||0}"></label><label>供应及分成期限<select name="durationTurns">${[10,20,30].map(n=>`<option value="${n}" ${n===(recommended.durationTurns||20)?'selected':''}>${n} 个经济周期</option>`).join('')}</select></label><label>供应资源<select name="resource"><option value="">不附加资源</option>${Object.entries(RESOURCES).map(([key,r])=>`<option value="${key}" ${key===recommended.resource?'selected':''}>${esc(r.name)}</option>`).join('')}</select></label><label>资源供应量<input name="resourceAmount" type="number" min="0" max="3" step="1" value="${recommended.resourceAmount||0}"></label></div><fieldset class="peace-city-choice"><legend>割让或索取城池 · 最多 3 座（首都除外）</legend><div data-peace-cities></div></fieldset><label class="peace-message">携带信息<textarea name="message" rows="2" maxlength="240" placeholder="给对方领袖的外交文书">${esc(recommended.message||'')}</textarea></label><p class="peace-rules-note">${joint?'签约后对方立即出兵，金币与城池即时交割；战时通行、资源与分成随战局持续，停战后中止。':'投降至少承担 20% 贸易分成与 20 周期停战，落印时重新核验资产与城池归属。'}</p><p data-peace-error role="status"></p><div class="audience-actions"><button type="submit" class="button-primary" ${!budget?.warId||budget.cooldown>0||(!joint&&budget.blocked)||joint&&!context?.aidRequests?.some(a=>a.to===to&&a.enemy===enemy)?'disabled':''}>封缄文书并派遣</button><button type="button" data-peace-cancel>返回战场</button></div></form></section>`;
  this.bindClose();const form=this.dialog.querySelector('form'),mode=form.elements.mode;
  const update=()=>{const kind=mode.value,disabled=kind==='white',list=kind==='demand'?(context?.knownCities||[]).filter(c=>c.owner===to):context?.cities||[];for(const name of ['gold','tradeShare','durationTurns','resource','resourceAmount'])form.elements[name].disabled=disabled;this.dialog.querySelector('[data-peace-cities]').innerHTML=disabled?'<span>保留双方现有城池，不附加赔付。</span>':list.map(c=>`<label><input type="checkbox" name="cities" value="${c.id}">${esc(c.name||'城池 '+c.id)}</label>`).join('')||'<span>暂无可用于此条款的已知城池。</span>';if(kind==='surrender'){form.elements.tradeShare.value=Math.max(20,+form.elements.tradeShare.value);form.elements.durationTurns.value='20';}};
  mode.onchange=update;update();form.elements.resource.onchange=()=>{form.elements.resourceAmount.value=form.elements.resource.value?'1':'0';};this.dialog.querySelector('[data-peace-cancel]').onclick=()=>this.dialog.close();
  form.onsubmit=async event=>{event.preventDefault();const data=new FormData(form),kind=data.get('mode'),terms=kind==='white'?{mode:kind,message:data.get('message')||''}:{mode:kind,gold:Number(data.get('gold')),tradeShare:Number(data.get('tradeShare')),durationTurns:Number(data.get('durationTurns')),resource:data.get('resource')||null,resourceAmount:Number(data.get('resourceAmount')),cities:data.getAll('cities').map(Number),message:data.get('message')||''};if(terms.cities?.length>3){this.error(Error('最多选择 3 座城池。'));return;}const button=form.querySelector('[type="submit"]');button.disabled=true;try{await this.callbacks.onSend(from,to,terms,enemy);this.dialog.close();}catch(e){this.error(e);button.disabled=false;}};
  if(!this.dialog.open)this.dialog.showModal();
 }
}
