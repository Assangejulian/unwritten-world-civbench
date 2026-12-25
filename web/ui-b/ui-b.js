import {sourceText} from '../i18n.js';
import {landButton,orderArt} from '../order-art.js';
import {progress as unitExperience} from '../veterans.js';
import {unitModelKey} from '../great-person-art.js';
import {cityOwnerView} from '../city-owner-view.js';
// Universe presentation: layout and views use the shared game command bridge.
// Data source: the published client snapshot and shared control DOM. No additional requests.
// Shared controls are delegated or moved into the Universe layout.
import {UNITS,BUILDINGS,WONDERS,PROJECTS,RESOURCES,cityEraStyle,civilizationEra,nuclearOrigin} from '/rules.mjs';
import {ruleHelp} from '../rule-help.js';
import {GREAT_PEOPLE} from '/heritage-data.mjs';
import * as V4 from '/ui-b/ui-b-v4.js';
const itemName=k=>{for(const T of [UNITS,BUILDINGS,WONDERS,PROJECTS]){const v=T&&T[k];if(v)return v.name||k;}return k;};
let on=false,state=null,raf=0,observers=[],history=new Map(),built=false;
const $=id=>document.getElementById(id);
const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const clamp=(v,a=0,b=100)=>Math.max(a,Math.min(b,v));
const num=n=>{if(n===undefined||n===null||Number.isNaN(+n))return '—';const a=Math.abs(+n);return a>=1e6?(+n/1e6).toFixed(1)+'M':a>=1e4?(+n/1e3).toFixed(1)+'k':(Math.round(+n*10)/10).toLocaleString('zh-CN');};
const icon=k=>`<svg class="b-ic"><use href="#i-${k}"/></svg>`;
const set=(el,html)=>{if(el&&el.dataset.h!==html){el.dataset.h=html;el.innerHTML=html;}};
const VIC=[['domination','征服',v=>v?.domination&&[v.domination.owned,v.domination.total]],['science','科技',v=>v?.science&&[v.science.stage||0,v.science.total||3]],['culture','文化',v=>v?.culture&&[v.culture.tourism,v.culture.target]],['religion','宗教',v=>v?.religion&&[v.religion.converted,v.religion.total]],['diplomacy','外交',v=>v?.diplomacy&&[v.diplomacy.points,v.diplomacy.target]]];
const YIELDS=[['science','科技','#7f9fbf'],['culture','文化','#a48bbf'],['gold','国库','#c9a85c'],['faith','信仰','#b9a0a8']];
function focus(){const g=state?.game;if(!g)return null;const id=state.view>=0?state.view:state.selectedPlayer;return g.players.find(p=>p.id===id)||g.players[0];}
function lead(v){let best=null;for(const [k,label,f] of VIC){if(state?.game?.settings?.victories&&!state.game.settings.victories.includes(k))continue;const r=f(v);if(!r||!r[1])continue;const pct=r[0]/r[1];if(!best||pct>best.pct)best={k,label,pct};}return best;}

/* ---------- scaffolding ---------- */
function build(){
  if(built)return;built=true;const app=$('app');
  const hud=document.createElement('header');hud.id='b-hud';hud.className='b-layer';
  hud.innerHTML=`<button class="b-mark" data-b4-mainmenu title="主菜单"><svg class="b4i b-burger" aria-hidden="true"><use href="#b4-menu"/></svg><img src="/assets/branding/favicon.png" width="26" height="26" alt=""><span>诸文明</span></button>
<div class="b-clock"><small id="b-era"></small><strong id="b-turn"></strong><small id="b-year"></small></div>
<i class="b-orn" aria-hidden="true">❖</i><div class="b-yields" id="b-yields"></div><i class="b-orn" aria-hidden="true">❖</i>
<nav class="b-nav"><button data-emblem="banners" data-b4-roster aria-controls="b4-rpanel" aria-expanded="false" title="列国" aria-label="列国"><svg class="b-ic"><use href="#i-banners"/></svg><span>列国</span></button>${[['leaders','crown','领袖技能'],['tech','science','科技树'],['civic','lyre','市政树 · 政体'],['governors','seal','行省总督'],['worldsystems','citystate','城邦 · 密使 · 游观'],['greatpeople','quill','伟人名录'],['tradeCenter','trade-cycle','贸易路线'],['wonders','pyramid','世界奇观'],['diplomacy','diplomacy','外交 · 世界议会']].map(([m,i,t])=>m==='tech'||m==='civic'||m==='greatpeople'?`<button data-b4-codex="${m==='greatpeople'?'gp':m}" data-emblem="${i}" title="${t}" aria-label="${t}">${icon(i)}<span>${t}</span></button>`:`<button ${m==='tradeCenter'?'data-trade-center aria-haspopup="dialog" ':''}data-b-click='button[data-modal="${m}"]' ${m==='tradeCenter'?'':'data-emblem="'+i+'"'} title="${t}" aria-label="${t}">${icon(i)}<span>${t}</span></button>`).join('')}</nav>
<div class="b-victory" id="b-victory"></div><div class="b-menu" id="b-menu"><button class="b-menu-btn" data-b-menu title="更多" aria-label="更多">${'<i></i>'.repeat(3)}<span>更多</span></button><div class="b-menu-pop" role="menu">${[['button[data-modal="religion"]','faith','信仰议会'],['button[data-modal="congress"]','scales','世界大会'],['button[data-modal="climate"]','climate','气候与灾害'],['button[data-modal="drivers"]','code','C++ 驱动'],['button[data-modal="saves"]','save','存档'],['#menu-settings','m-settings','设置'],['button[data-modal="audio"]','audio','音乐与声音'],['#toggle-panels','eye','隐藏面板 · Tab'],['#fullscreen','','全屏 · F11'],['button[data-modal="help"]','help','说明']].map(([sel,i,t])=>`<button data-b-click='${sel}' role="menuitem">${i?icon(i):'<b class="b-glyph">⛶</b>'}<span>${t}</span></button>`).join('')}</div></div>`;
  const roster=document.createElement('div');roster.id='b-roster';roster.className='b-layer';
  roster.innerHTML=`<header class="nations-head"><div><span class="nations-kicker" lang="la">ATLAS GENTIUM</span><h2 id="nations-heading">列国</h2></div><small id="b-alive" title="现存文明 / 全部文明"></small><button type="button" data-close-nations aria-label="关闭列国" title="关闭列国 (Esc)">×</button></header><ol id="b-rows" aria-label="本局文明"></ol><footer id="b-roster-foot"><span class="nations-foot-label">观察视角与指挥权</span></footer>`;
  app.append(hud,roster);
  const tools=document.querySelector('.map-tools');
  if(tools&&!tools.querySelector('.b-mt-handle')){
    const handle=document.createElement('button');
    handle.type='button';handle.className='b-mt-handle';handle.dataset.bMaptools='1';
    handle.title='地图工具 · Q / E 旋转 · 中键拖动调视角 · 0 复位';
    handle.setAttribute('aria-label',handle.title);
    handle.setAttribute('aria-controls','b4-mmsearch');
    handle.setAttribute('aria-expanded','false');
    tools.classList.add('b-collapsed');
    tools.prepend(handle);
    addAtlasLenses(tools);
  }
  // Leaders are optional streamed artwork. Keep a readable coat of arms when an image fails.
  roster.addEventListener('error',e=>{if(e.target.matches?.('.nation-sigil img'))e.target.hidden=true;},true);
  hud.addEventListener('click',forward);roster.addEventListener('click',e=>{const row=e.target.closest('[data-b-player]');if(row){document.querySelector(`#players [data-player="${row.dataset.bPlayer}"]`)?.click();}});
  // Move the shared perspective controls into the roster footer.
  for(const sel of ['.perspective','#takeover','#rankings']){const el=document.querySelector('#council '+sel)||document.querySelector(sel);if(el){$('b-roster-foot').append(el);}}
}
function forward(e){const b=e.target.closest('[data-b-click]');if(!b)return;document.querySelector(b.dataset.bClick)?.click();}
// The renderer owns the exclusive lens. The original chart buttons own
// independent overlay settings, persistence and renderer invalidation.
function addAtlasLenses(tools){
  const items=[
    ['none','原图','#78928c','M3 6l6-2 6 2 6-2v14l-6 2-6-2-6 2z M9 4v14m6-12v14'],
    ['loyalty','忠诚','#43845e','M12 3l8 3v6q-1 6-8 9-7-3-8-9V6z M8 11l3 3 5-5'],
    ['opinion','舆论','#597ac2','M4 9h4l11-5v15L8 14H4z M8 14l2 6H7l-2-6'],
    ['toggle-yields','产出','#a98632','M4 20L16 8M6 17Q1 5 20 4q0 18-14 13Z'],
    ['toggle-resources','资源','#995f92','M3 9l5-5h8l5 5-9 11z M3 9h18M8 4l4 16 4-16'],
    ['toggle-grid','网格','#567a8d','M12 2l9 5v10l-9 5-9-5V7z M3 7l9 5 9-5m-9 5v10']
  ];
  const icon=d=>`<svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linejoin="round" stroke-linecap="round"><path d="${d}"/></svg>`;
  const tray=document.createElement('div');
  tray.id='atlas-lenses';
  tray.innerHTML=`<button type="button" aria-expanded="false" aria-controls="atlas-lens-list" title="地图滤镜" aria-label="地图滤镜">${icon('M17 10a7 7 0 1 1-14 0 7 7 0 1 1 14 0M15 15l6 6M6 10q0-4 4-4')}</button>
    <div hidden id="atlas-lens-list" role="group" aria-label="地图滤镜">
    ${items.map(([key,name,tint,d])=>`<button type="button" data-atlas-layer="${key}" style="--glass:${tint}"><i>${icon(d)}</i>${name}</button>`).join('')}</div>`;
  tools.after(tray);
  const trigger=tray.firstElementChild,list=tray.lastElementChild;
  const sync=()=>{
    const lens=window.__civ?.renderer?.mapLens||'none';
    trigger.dataset.active=lens;
    trigger.title=lens==='none'?'地图滤镜':'地图滤镜 · '+items.find(i=>i[0]===lens)?.[1];
    if(!list.hidden)for(const button of list.children){
      const key=button.dataset.atlasLayer;
      button.setAttribute('aria-pressed',key.startsWith('toggle-')?$(key).getAttribute('aria-pressed'):String(key===lens));
    }
  };
  const close=()=>{list.hidden=true;trigger.setAttribute('aria-expanded','false');};
  trigger.onclick=()=>{
    if(!list.hidden)return close();
    list.hidden=false;trigger.setAttribute('aria-expanded','true');sync();
  };
  list.onclick=e=>{
    const key=e.target.closest('button')?.dataset.atlasLayer;
    if(!key)return;
    if(key.startsWith('toggle-'))$(key).click();
    else window.__civ?.renderer?.setMapLens?.(key);
    sync();
  };
  document.addEventListener('pointerdown',e=>{if(!list.hidden&&!tray.contains(e.target))close();});
  // The map quality popover replaces the clicked row before this event bubbles.
  document.addEventListener('click',e=>{if(e.target.closest('[data-lens]'))sync();});
  tray.addEventListener('focusout',e=>{if(!tray.contains(e.relatedTarget))close();});
  window.addEventListener('keydown',e=>{
    if(list.hidden||e.key!=='Escape')return;
    e.preventDefault();e.stopPropagation();close();trigger.focus({preventScroll:true});
  },true);
  const watch=new MutationObserver(()=>{
    if($('app').classList.contains('menu-open')||!tools.classList.contains('b-collapsed'))close();
    else sync();
  });
  watch.observe($('app'),{attributes:true,attributeFilter:['class']});
  watch.observe(tools,{attributes:true,subtree:true,attributeFilter:['aria-pressed','aria-expanded']});
  watch.observe(document.documentElement,{attributes:true,attributeFilter:['data-renderer']});
  sync();
}
/* ---------- HUD ---------- */
function spark(key,val){const g=state.game,k=g.id+':'+key;let h=history.get(k);if(!h){h=[];history.set(k,h);}const last=h[h.length-1];if(!last||last.t!==g.turn)h.push({t:g.turn,v:+val||0});else last.v=+val||0;if(h.length>24)h.shift();
  if(h.length<2)return '<svg class="b-spark" viewBox="0 0 60 16"></svg>';const vs=h.map(x=>x.v),lo=Math.min(...vs),hi=Math.max(...vs),r=hi-lo||1;return `<svg class="b-spark" viewBox="0 0 60 16" preserveAspectRatio="none"><polyline points="${vs.map((v,i)=>(i/(vs.length-1)*60).toFixed(1)+','+(15-(v-lo)/r*14).toFixed(1)).join(' ')}"/></svg>`;}
function mapTools(){const b=$('toggle-borders');if(b){const m=sourceText(b).trim();if(b.dataset.bMode!==m)b.dataset.bMode=m;b.title='国家边界：'+(m==='隐藏'?'隐藏':'粗虚线')+'（点击显示 / 隐藏）';}for(const [id,t] of [['zoom-in','放大'],['zoom-out','缩小']]){const e=$(id);if(e&&!e.title)e.title=t;}}
function hud(){
  const p=focus();if(!p)return;const g=state.game;
  set($('b-era'),esc(sourceText($('era'))||''));set($('b-turn'),'第 <b>'+g.turn+'</b> 周期');set($('b-year'),esc(sourceText($('year'))||''));
  // yields strip is rendered by the v4 layer (Civ6-like currencies + resources)

  const v=p.victory,rows=v?VIC.map(([k,label,f])=>{if(!g.settings.victories.includes(k))return null;const r=f(v);if(!r)return null;return {k,label,pct:clamp(r[1]?r[0]/r[1]*100:0),r};}).filter(Boolean):[],best=rows.reduce((m,x)=>!m||x.pct>m.pct?x:m,null);
  // Keep a single rankings trigger, including its original click handler and focus return.
  const rank=$('civ-rankings-btn'),slot=$('b-victory');
  if(rank){
    if(rank.parentNode!==slot){
      rank.classList.add('b-laurel');
      rank.dataset.bVic='';
      rank.setAttribute('aria-describedby','b-victory-readout');
      const value=document.createElement('span');
      value.id='b-victory-readout';
      rank.append(value);slot.append(rank);
    }
    set($('b-victory-readout'),`<b>${best?Math.round(best.pct)+'%':'—'}</b><small>${best?best.label:'胜利'}</small>`);
  }
}

/* ---------- roster ---------- */
function roster(){
  // Scores and victory standings live in the rankings drawer; the roster lists nations in seat order with
  // who governs them (you, another player, an external agent or a C++ driver) and their attitude.
  const g=state.game,viewer=state.view,sorted=[...g.players].sort((a,b)=>(b.alive-a.alive)||(b.id===viewer)-(a.id===viewer)||a.id-b.id),me=viewer>=0?g.players[viewer]:null;
  set($('b-alive'),g.players.filter(p=>p.alive).length+' / '+g.players.length);
  const rows=sorted.map(p=>{
    const own=p.id===viewer, known=viewer<0||own||!!me?.met?.includes(p.id);
    const name=known?p.name:'未相遇的文明';
    const photo=known?document.querySelector(`#players [data-player="${p.id}"] .player-sigil img`)?.outerHTML||'':'';
    const sig=`<span class="nation-symbol">${known?esc(p.symbol):'？'}</span>${photo}`;
    const controller=(state.session?.controllers||g.controllers||[]).find(item=>item.seat===p.id);
    const badge=known&&controller?.known!==false&&controller?.kind==='agent'&&controller.displayName?`<span class="leader-ai-badge" title="${esc((p.leader||'')+'【'+controller.displayName+'】')}">【${esc(controller.displayName)}】</span>`:'';
    const rel=known&&me?.relations?.[p.id]?.status,att=known?p.attitudeToward:null;
    const detail=!known?'尚未建立联系':!p.alive?'已覆灭':own?'当前视角':rel==='war'?'交战中':rel==='alliance'?'盟友':att?'态度 '+(att.opinion>0?'+':'')+Math.round(att.opinion):viewer<0?'观战可见':'已相遇';
    const local=own&&(!state.session?.role||state.session.role==='seat'&&state.session.seat===p.id);
    const who=!known||!p.alive?'':controller?.kind==='agent'?'AI':p.manual?(local?'你':'玩家'):'电脑';
    return `<li><button type="button" data-b-player="${p.id}" class="nation-entry" aria-pressed="${p.id===state.selectedPlayer}" ${known?'':'disabled'} style="--civ:${known?esc(p.color):'#85939b'}"><span class="nation-sigil" aria-hidden="true">${sig}</span><span class="nation-caption"><strong>${esc(name)}</strong>${badge}<small>${esc(detail)}</small></span>${who?`<span class="nation-badge">${who}</span>`:''}</button></li>`;
  }).join('');
  const list=$('b-rows'),focused=document.activeElement?.closest('#b-rows [data-b-player]')?.dataset.bPlayer;
  set(list,rows);
  if(focused!==undefined&&!list.contains(document.activeElement))list.querySelector(`[data-b-player="${focused}"]:not(:disabled)`)?.focus({preventScroll:true});
}

/* ---------- dossier (unit / city): 2-4 key numbers, rest behind "⋯" ---------- */
import {yieldArt} from '../yield-art.js';
const CITY_YIELDS=[['food','食物'],['production','生产力'],['gold','金币'],['science','科技'],['culture','文化'],['faith','信仰']];
function crow(k,label,pct,value,cls='',title=''){return `<div class="b-crow k-${k} ${cls}" title="${esc(title)}">${icon(k)}<span>${label}</span><b>${value}</b><i><em style="width:${clamp(pct).toFixed(1)}%"></em></i></div>`;}
function bar(label,v,max,cls=''){const pct=clamp(max?v/max*100:0);return `<div class="b-meter ${cls}" title="${label} ${num(v)} / ${num(max)}"><span>${label}</span><i><em style="width:${pct.toFixed(1)}%"></em></i><b>${num(v)}</b></div>`;}
let lastSel='';
let dbox=null;
function morph(a,b){ // patch a's children to match b's in place: text/attrs only, no rebuild when structure is unchanged
  const an=[...a.childNodes],bn=[...b.childNodes];
  for(let i=0;i<bn.length;i++){const x=an[i],y=bn[i];
    if(!x){a.appendChild(y.cloneNode(true));continue;}
    if(x.nodeType!==y.nodeType||x.nodeName!==y.nodeName){a.replaceChild(y.cloneNode(true),x);continue;}
    if(x.nodeType===3){if(x.nodeValue!==y.nodeValue)x.nodeValue=y.nodeValue;continue;}
    if(x.nodeType!==1)continue;
    const liveHelp=name=>x.matches('button[data-rule-help]')&&y.matches('button[data-rule-help]')&&['aria-pressed','aria-describedby'].includes(name);
  for(const at of [...x.attributes])if(!liveHelp(at.name)&&!y.hasAttribute(at.name))x.removeAttribute(at.name);
    for(const at of [...y.attributes])if(!liveHelp(at.name)&&x.getAttribute(at.name)!==at.value)x.setAttribute(at.name,at.value);
    morph(x,y);}
  for(let i=an.length-1;i>=bn.length;i--)an[i].remove();
}
function reattach(){const ins=$('inspector');if(on&&dbox&&ins&&ins.classList.contains('b-has-dossier')&&dbox.parentNode!==ins)ins.prepend(dbox);}
function dossier(){
  const ins=$('inspector'),g=state.game,sel=state.selection;if(!ins)return;let box=dbox;ins.classList.toggle('b-has-selection',!!sel);
  const key=sel?sel.type+':'+sel.id:'';if(key!==lastSel){lastSel=key;ins.classList.remove('b-expanded');}
  let html='';const more='<button class="b-more" data-b-more title="展开全部详情">⋯</button>';
  if(sel?.type==='unit'){const u=g.units.find(x=>x.id===sel.id),spec=u&&UNITS[u.type];if(u&&spec){const o=g.players[u.owner]||g.cityStates?.states.find(s=>-s.id-1===u.owner),hp=u.hp??100,person=GREAT_PEOPLE.find(p=>p.key===u.greatPerson);
    const busy=u.activity?.action?.type||u.receivingTreatment||u.acted;
    html=`<h2><button type="button" data-unit-view="${esc(unitModelKey(u))}" title="查看单位" aria-label="${esc(person?.name||spec.name)} · 查看单位">${esc(person?.name||spec.name)}<svg width="16" height="16" viewBox="0 0 20 20" aria-hidden="true"><path fill="none" stroke="currentColor" stroke-width="1.4" stroke-linejoin="round" d="M10 1 18 5.5v9L10 19l-8-4.5v-9Z M2 5.5l8 4.6 8-4.6M10 10v9"/></svg></button></h2><p class="b-owner" style="--civ:${esc(o?.color||(u.cityState?'#adbdc1':'#a55'))}" title="${esc(o?.name||(u.mutiny?'叛军':'蛮族'))}"><i class="b-dot"></i>${esc(o?.short||o?.name||'—')}${u.level?`<span class="b-pips" title="晋升 ${u.level} 级">${'▴'.repeat(Math.min(5,u.level))}</span>`:''}<span class="b-state ${busy?'busy':'ready'}" title="${busy?'行动中 / 冷却':'待命'}"></span>${!spec.civilian&&u.owner>=0&&Number.isFinite(u.xp)?'<b class="b-unit-progress">'+unitExperience(u)+'</b>':''}${more}</p>
${bar('生命',hp,100,hp<34?'bad':hp<67?'warn':'ok')}<dl class="b-stats">${[['战力',spec.strength??spec.combat],['远程',u.ranged===false?0:spec.ranged],['移动',u.moves!==undefined?u.moves+'/'+(u.movementAllowance??spec.moves??'—'):spec.moves]].filter(([,v])=>v!==undefined&&v!==null&&v!==0).slice(0,3).map(([k,v])=>`<div><dd>${esc(v)}</dd><dt>${k}</dt></div>`).join('')}</dl>${(u.zocUntil||0)>(g.realtime?.time??g.turn*20)?'<p class="b-person-charge">控制区停步'+(g.settings?.playMode==='turns'?'':' · '+num(u.zocUntil-(g.realtime?.time??g.turn*20))+' 秒')+'</p>':''}${ins.querySelector('[data-civilian-mission]')?'<p class="b-person-charge">剩余 '+u.charges+' 次任务</p><button class="b-person-activate" data-b-mission>'+esc(sourceText(ins.querySelector('[data-civilian-mission]')))+'</button>':''}${u.type==='giantdeathrobot'?'<p class="b-person-charge">'+(u.ranged?'远程火炮 · 3 格':'远程火炮与跳跃 · 未来科技解锁')+'</p><button class="b-person-activate" data-b-jump '+(!ins.querySelector('[data-unit-action="jump"]')||ins.querySelector('[data-unit-action="jump"]').disabled?'disabled':'')+'>动力跳跃 · 2 移动力</button>':''}${spec.engineer?'<p class="b-person-charge b-works-left">工务次数 '+u.charges+'</p><div class="b-works">'+[...ins.querySelectorAll('[data-engineer-action]')].map(b=>'<button class="b-person-activate" data-b-engineer="'+esc(b.dataset.engineerAction)+'" '+(b.disabled?'disabled':'')+'>'+esc(sourceText(b))+'</button>').join('')+'</div>':''}${person?'<p class="b-person-charge">剩余 '+u.charges+' 次能力</p>'+(ins.querySelector('[data-open-great-person]')?'<button class="b-person-activate" data-b-great-person>能力档案 · 激活</button>':''):''}`;}}
  else if(sel?.type==='city'){const c=g.cities.find(x=>x.id===sel.id);if(c){const o=cityOwnerView(g,c.owner),y=c.yields||{},w=c.production,ps=c.productionStatus,spec=w&&(ps?.cost??w.cost),mhp=c.maxHp||200,gs=c.growthStatus,mine=c.owner===state.selectedPlayer&&!!window.__hexUi?.canControl?.(c.owner);
    const growth=gs?(gs.starvationTurns?['饥荒 '+gs.starvationTurns+' 周期','bad']:gs.turns?[gs.turns+' 周期',gs.multiplier<1?'warn':'']:['停滞','warn']):null;
    // Annals: a compact city card in the unit-card slot; the production gear opens the workshop list.
    const pct=w&&spec?clamp((w.progress||0)/spec*100):0,food=gs?clamp((c.food||0)/gs.capacity*100):0;
    const lux=Number.isFinite(y.luxuryAmenities)?y.luxuryAmenities:null,goods=Array.isArray(y.luxuryResources)?y.luxuryResources.map(id=>RESOURCES[id]?.name).filter(Boolean):[];
    const freedom=c.freeCity?`<div class="rule-city-amenity" data-free-city><span>${c.freeCity.progress===undefined?'独立经营':esc(g.players[c.freeCity.claimant]?.short||'归附进度')+' '+c.freeCity.progress+'%'}</span>${ruleHelp('自由城市','可被军事占领，也会在民意持续领先时和平归附。独立期间不向旧领主上缴产出。')}</div>`:'';
    const amenity=mine&&lux!==null&&Number.isFinite(y.amenities)?`<div class="rule-city-amenity"><span>宜居度 <b>${esc(num(y.amenities))}</b></span>${ruleHelp('宜居度与奢侈品',`奢侈品 +${num(lux)}${goods.length?' · '+goods.join('、'):' · 尚未分配'}。\n每种优先分给最缺宜居度的四座城市。同类通常不叠加，议会支持时可用两份，禁运期间不提供宜居度。`)}</div>`:'';

    const style=cityEraStyle(c.visualEra??(c.remembered?0:civilizationEra(o)));
    html=`<div class="an-ccard${mine?' mine':''}" style="--civ:${esc(o?.color||'#888')};--grow:${food.toFixed(1)}%"><div class="an-cmedal" title="人口 ${c.population??'—'}${growth?' · 增长 '+growth[0]:''}${gs?' · 食物 '+num(c.food)+' / '+num(gs.capacity):''}${y.housing!==undefined?' · 住房 '+num(y.housing):''}"><img src="/assets/order-models/city-${style}.webp" alt=""><b aria-label="人口 ${c.population??'—'}">${c.population??'—'}</b></div><div class="an-cbody"><h2>${esc(c.name)}${c.isCapital?'<span class="b-cap" title="首都">★</span>':''}</h2><p class="b-owner" style="--civ:${esc(o?.color||'#888')}" title="${esc(o?.name||'')}"><i class="b-dot"></i>${esc(o?.short||o?.name||'')}${growth?`<span class="an-cgrow ${growth[1]}" title="人口增长${gs.multiplier<1?' · 住房不足，增长速度 ×'+gs.multiplier:''}">${icon('food')}${growth[0]}${gs.multiplier<1?'<em class="b-tag">住房受限</em>':''}</span>`:''}${mine&&c.loyaltyStatus?.governance?.options.length?'<button class="b-tag" data-b-more title="治理新城">治理</button>':more}</p>
<dl class="b-yrow">${CITY_YIELDS.map(([k,l])=>y[k]!==undefined?`<div class="y-${k}" title="${l} ${num(y[k])}">${yieldArt(k)}<dd>${num(y[k])}</dd></div>`:'').join('')}</dl>
${amenity}${freedom}
${w&&spec?`<div class="an-cprod" title="已投入 ${num(w.progress||0)} / ${num(spec)}${ps?.paused?' · '+esc(c.wallRepair?.reason):ps?.rate?' · 每周期 +'+num(ps.rate):''}">${icon('production')}<span>${esc(w.name||itemName(w.item))}</span><b>${ps?.paused?'停工':ps?.turns?ps.turns+' 周期':'—'}</b><i><em style="width:${pct.toFixed(1)}%"></em></i></div>`:mine?'<div class="an-cprod idle" title="点击齿轮选择生产项目">'+icon('production')+'<span>尚未选择生产</span><b>空闲</b><i><em style="width:0%"></em></i></div>':''}${c.hp!==undefined&&c.hp<mhp?bar('城防',c.hp,mhp,c.hp<mhp/3?'bad':'warn'):''}</div>
${mine?`<div class="b-cacts an-cacts" role="group" aria-label="城市指令">${[['production','production','生产'],['gold','gold','金币购买'],['faith','faith','信仰购买']].map(([m,k,l])=>{const n=m==='production'?(c.options||[]).length:(c.purchases||[]).filter(x=>x.currency===m&&x.available).length;return `<button type="button" class="b-cact k-${m}${n?'':' muted'}" data-b-city-act="${m}" data-b-city="${c.id}" title="${l}${m==='production'?' · 可选 '+n+' 项':' · 当前可购买 '+n+' 项'}" aria-label="${l}">${icon(k)}<span>${l}</span></button>`;}).join('')}${landButton(false,c.id)}${landButton(true,c.id)}${nuclearOrigin(g,c)!=null?['atomicbomb','hydrogenbomb'].map(item=>{
  const count=item==='atomicbomb'?o.nuclearStockpile:o.thermonuclearStockpile;
  if(!count)return '';
  const label=itemName(item)+' × '+count;
  return `<button type="button" class="b-cact" data-b-launch="${item==='atomicbomb'?'city-nuke':'city-fusion'}" title="${label}" aria-label="${label}">${orderArt(item)}</button>`;
}).join(''):''}</div>`:''}</div>`;}}
  ins.classList.toggle('an-city',!!html&&sel?.type==='city');
  if(!html){box?.remove();ins.classList.remove('b-has-dossier','b-expanded','an-city');return;}
  if(!box){box=dbox=document.createElement('section');box.id='b-dossier';}
  if(box.parentNode!==ins)ins.prepend(box);ins.classList.add('b-has-dossier');
  const flat=document.documentElement.dataset.renderer==='2d';
  if(box.dataset.h!==html||box.dataset.flat!==String(flat)){
    box.dataset.h=html;box.dataset.flat=String(flat);
    const t=document.createElement('template');t.innerHTML=html;
    const inspect=flat&&t.content.querySelector('[data-unit-view]');
    if(inspect)inspect.replaceWith(inspect.textContent);
    morph(box,t.content);
  }
}

/* ---------- modal: text status -> visual status ---------- */
const openRows=new Set();
function diploRow(row){
  const h=row.querySelector('h3'),name=sourceText(h),p=row.querySelector(':scope>div>p'),t=sourceText(p),attEl=row.querySelector('.diplomatic-attitude'),att=sourceText(attEl),all=sourceText(row);
  const sig=name+'|'+all.length+'|'+t;if(row.dataset.bSig===sig)return;row.dataset.bSig=sig;
  // Icon-only court actions still announce their purpose on hover.
  for(const b of row.querySelectorAll('.buttons button'))if(!b.title.trim())b.title=b.textContent.trim();
  const st=/已覆灭/.test(t)?'dead':/尚未相遇/.test(t)?'unmet':/战争/.test(t)?'war':/联盟/.test(t)?'ally':'peace';row.dataset.bState=st;
  row.classList.toggle('b-open',openRows.has(name));
  const era=(t.match(/时代分 (\d+)/)||[])[1],ten=+((t.match(/不满度 (\d+)/)||[])[1]||0),op=attEl?clamp(+attEl.dataset.opinion||0,-100,100):null;
  const env=all.match(/共享来使：剩余 (\d+) \/ (\d+)/),noIntel=!!row.querySelector('.diplomatic-intel:not([data-intel-age])'),intelAge=row.querySelector('.diplomatic-intel[data-intel-age]')?.dataset.intelAge;
  const ic=[];
  if(st==='war')ic.push('<b class="b-i war" title="交战中">⚔</b>');
  if(st==='ally')ic.push('<b class="b-i ally" title="同盟">⛉</b>');
  if(/已公开谴责/.test(att))ic.push('<b class="b-i den" title="已公开谴责你">✕</b>');
  else if(/已宣布友好/.test(att))ic.push('<b class="b-i fr" title="已宣布友好">✦</b>');
  if(/正在谴责此国/.test(all))ic.push('<b class="b-i den2" title="你正在谴责此国">✕</b>');
  if(/停战保护/.test(all))ic.push('<b class="b-i truce" title="停战保护中">⏸</b>');
  if(st!=='dead'&&st!=='unmet'&&noIntel)ic.push('<b class="b-i unk" title="政体：尚未获取情报">?</b>');
  if(intelAge!==undefined)ic.push(`<b class="b-i intel" title="政体情报 ${intelAge} 周期前">◉</b>`);
  if(env)ic.push(`<span class="b-dots" title="共享来使 剩余 ${env[1]} / ${env[2]}">${Array.from({length:+env[2]},(_,i)=>`<i class="${i<+env[1]?'on':''}"></i>`).join('')}</span>`);
  const nums=st==='dead'||st==='unmet'?'':`${era!==undefined?`<span class="b-k" title="综合时代分（不作黄金时代门槛）"><b>${era}</b><small>综合时代</small></span>`:''}<span class="b-k ${ten>=70?'neg':ten>=40?'warn':''}" title="不满度 ${ten}"><b>${ten}</b><small>不满</small></span>`;
  const gauge=op===null?'':`<span class="b-mark ${op>=10?'pos':op<=-10?'neg':''}" title="对你的态度 ${op>0?'+':''}${Math.round(op)}"><i><em style="left:${((op+100)/2).toFixed(0)}%"></em></i><b>${op>0?'+':''}${Math.round(op)}</b></span>`;
  row.querySelector(':scope .b-dsum')?.remove();
  const d=document.createElement('div');d.className='b-dsum';d.innerHTML=`<span class="b-icons">${ic.join('')}</span>${gauge}${nums}`;h?.after(d);
}
function modal(){
  const mb=$('modal-body');if(!mb)return;
  for(const row of mb.querySelectorAll('.diplomatic-row'))diploRow(row);
  const G=state?.game;if(G)for(const b of mb.querySelectorAll('[data-leader]')){const pl=G.players[+b.dataset.leader];const gone=!!pl&&!pl.alive;if(b.classList.contains('b-gone')!==gone)b.classList.toggle('b-gone',gone);}
  for(const el of mb.querySelectorAll('.diplomatic-attitude[data-opinion]')){if(el.querySelector('.b-gauge'))continue;const text=sourceText(el);
    const reasons=(text.split(/[：:]/).slice(1).join('：')).split(/[，,]/).map(s=>s.trim()).filter(Boolean).map(s=>{const m=s.match(/^(.*?)\s*([+-]?\d+(?:\.\d+)?)$/);return m?{l:m[1],v:+m[2]}:{l:s,v:0};});
    const w=document.createElement('div');w.className='b-gauge';w.innerHTML=`<ul class="b-reasons">${reasons.map(r=>`<li><span>${esc(r.l)}</span><b class="${r.v<0?'neg':r.v>0?'pos':''}">${r.v>0?'+':''}${r.v||'—'}</b></li>`).join('')}</ul>`;el.prepend(w);}
  for(const el of mb.querySelectorAll('.diplomatic-intel[data-intel-age]')){const a=+el.dataset.intelAge||0,s=a<=5?'fresh':a<=15?'mid':'old';if(el.dataset.bStale!==s)el.dataset.bStale=s;}
}
function onDocClick(e){
  const inspect=e.target.closest('[data-unit-view]');
  if(inspect&&document.documentElement.dataset.renderer!=='2d'){
    import('../unit-gallery.js').then(({inspectUnit})=>{
      if(document.documentElement.dataset.renderer!=='2d')inspectUnit(inspect.dataset.unitView);
    })
      .catch(error=>{console.warn('[unit-gallery]',error);inspect.title='载入失败，请重试';});
    return;
  }
  const mb=e.target.closest('[data-b-menu]');
  if(mb){$('b-menu')?.classList.toggle('open');}else if(!e.target.closest('#b-menu'))$('b-menu')?.classList.remove('open');
  if(e.target.closest('.b-menu-pop [data-b-click]'))$('b-menu')?.classList.remove('open');
  const handle=e.target.closest('[data-b-maptools]');
  if(handle){
    const folded=handle.closest('.map-tools').classList.toggle('b-collapsed');
    handle.setAttribute('aria-expanded',String(!folded));
    if(folded){
      if($('b4-mm-results'))$('b4-mm-results').hidden=true;
      if($('map-fx-pop'))$('map-fx-pop').hidden=true;
      $('toggle-map-fx')?.setAttribute('aria-expanded','false');
      handle.focus({preventScroll:true});
    }
    return;
  }
  const mission=e.target.closest('[data-b-mission]');if(mission){$('inspector')?.querySelector('[data-civilian-mission]')?.click();return;}
  const engineer=e.target.closest('[data-b-engineer]');if(engineer){$('inspector')?.querySelector('[data-engineer-action="'+engineer.dataset.bEngineer+'"]')?.click();return;}
  const gp=e.target.closest('[data-b-great-person]');if(gp){$('inspector')?.querySelector('[data-open-great-person]')?.click();return;}
  const j=e.target.closest('[data-b-jump]');if(j){$('inspector')?.querySelector('[data-unit-action="jump"]')?.click();return;}
  const m=e.target.closest('[data-b-more]');if(m){$('inspector')?.classList.toggle('b-expanded');return;}
  const launcher=e.target.closest('[data-b-launch]');if(launcher){$(launcher.dataset.bLaunch)?.click();return;}
  const ca=e.target.closest('[data-b-city-act]');if(ca){window.__hexUi?.openWorkshop?.(+ca.dataset.bCity,ca.dataset.bCityAct);return;}
  const row=e.target.closest('#modal-body .diplomatic-row');if(row&&!e.target.closest('button,a,input,select')){const n=sourceText(row.querySelector('h3'));row.classList.toggle('b-open');row.classList.contains('b-open')?openRows.add(n):openRows.delete(n);}
}

/* ---------- selection slot: one bottom-right place for city / tile / unit details, beside the turn orb ---------- */
let slotKey='',slotRaf=0;
function slotBox(el){if(!el||el.hidden)return null;const cs=getComputedStyle(el);if(cs.display==='none'||cs.visibility==='hidden')return null;const r=el.getBoundingClientRect();return r.width&&r.height?r:null;}
function slot(){
  slotRaf=0;const app=$('app'),ins=$('inspector');if(!on||!app||!ins)return;
  const W=app.clientWidth||innerWidth,H=app.clientHeight||innerHeight,controls=app.classList.contains('player-controls'),dock=app.classList.contains('has-unit-command')&&app.classList.contains('unit-details-open')?slotBox($('civ-unit-dock')):null;
  let right,bottom;
  if(dock){const top=Math.min(dock.top,...[...$('civ-unit-dock').querySelectorAll('.cud-actions')].map(el=>slotBox(el)?.top??dock.top));right=Math.max(8,Math.round(W-dock.right));bottom=Math.ceil(H-top+10);}
  else{
    // Annals command cluster: the selection panel sits just left of the measured task orb, above the age plinth.
    const orb=controls?slotBox(document.querySelector('.pt-dock .pt-main')):null,label=orb&&slotBox(document.querySelector('.pt-dock .pt-main span')),edge=Math.min(orb?.left??W,label?.left??W);
    right=orb?Math.max(8,Math.round(W-edge+10)):controls?(W<620?132:188):58;bottom=orb?Math.max(24,Math.ceil(H-orb.bottom)):controls?92:148;
    const width=Math.min(ins.offsetWidth||330,W-right-8),left=W-right-width;
    for(const el of document.querySelectorAll('#city-workshop-launcher,#b4-age-dock,#turn-phase,.turnbar')){const r=slotBox(el);if(r&&r.left<W-right&&r.right>left&&r.top<H)bottom=Math.max(bottom,Math.ceil(H-r.top+10));}
  }
  const key=right+'|'+bottom;if(key===slotKey)return;slotKey=key;app.style.setProperty('--hud-sel-right',right+'px');app.style.setProperty('--hud-sel-bottom',bottom+'px');
}
function scheduleSlot(){if(on&&!slotRaf)slotRaf=requestAnimationFrame(slot);}
function paint(){raf=0;if(!on||!state?.game)return;try{build();mapTools();hud();roster();dossier();modal();V4.paint(state);}catch(e){console.warn('[ui-b]',e);}scheduleSlot();}
function schedule(){if(on&&!raf)raf=requestAnimationFrame(paint);}
function onRendered(e){state=e.detail;if(on&&state?.game){try{dossier();}catch(err){}}schedule();scheduleSlot();}
export function mount(){if(on)return;on=true;V4.mount();window.addEventListener('hex:rendered',onRendered);document.addEventListener('click',onDocClick);if(window.__hexUiState)state=window.__hexUiState;
  for(const [id,sub] of [['players',false],['inspector',false],['modal-body',true]]){
    const el=$(id);if(!el)continue;
    const mo=new MutationObserver(()=>{
      // Review cursor/legend updates belong to the chart, not the live roster or HUD.
      if(id==='modal-body'&&$('modal')?.dataset.page==='matchHistory')return;
      if(id==='inspector')reattach();
      schedule();
    });
    mo.observe(el,{childList:true,subtree:sub});observers.push(mo);
  }
  const app=$('app');if(app){const mo=new MutationObserver(scheduleSlot);mo.observe(app,{attributes:true,attributeFilter:['class']});observers.push(mo);}
  window.addEventListener('resize',scheduleSlot);schedule();}
