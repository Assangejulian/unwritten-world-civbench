import {researchSummary} from '../civ-hud.js';
import {avatar as opponentAvatar} from '../opponent-picker.js';
import {leaderMood,moodBadge as face} from '../leader-meeting.js';
import {eraClock} from './era-clock.js';
import {dedicationPainting} from './era-art.js';
import {language,matchesText} from '../i18n.js';
import {congressOpeningLabel} from '/congress.mjs';
import {TREE_CARD_MEDAL as MED,progressionTreeLayout,bindProgressionTreeFocus} from '/ui-b/progression-tree-layout.js';
import {mountNationsDrawer} from '/ui-b/nations-drawer.js';
import {UNIT_SYMBOLS} from '/map.js';
import {EXPANSION_SYMBOLS,UNIT_ETCHINGS,insigniaMarkup} from '/unit-etchings.js';
import {researchUnlocks,researchPath,RESEARCH_EFFECTS,PROJECTS} from '/rules.mjs';
import {estimateResearch} from '/research-estimate.mjs';
import {CIVIC_PLATES,CIVIC_PLATE_SYMBOLS} from '/ui-b/ui-b-civic-plates.js';
// Universe "Epic Chronicle" presentation: Civ6-like top strip, World Tracker, diplomacy ribbon, notification feed,
// minimap search, swimlane tech/civic trees, government cards and the ages (era score) UI.
// Reads only the client snapshot already published by app.js (hex:rendered); acts only through window.__hexUi (existing legal routes).
import {TECHS,CIVICS,ERAS,UNITS,BUILDINGS,WONDERS,POLICIES,GOVERNMENTS,POLICY_TYPES,RESOURCES,TERRAINS,IMPROVEMENTS,AGE_BONUSES,AGE_TIERS,governmentSlots,assignPolicyCards,leaderFor,LEADERS} from '/rules.mjs';
import {ICON_SYMBOLS,chipIcon} from '/ui-b/ui-b-icons.js';
import {PICTO_SYMBOLS,pictoId} from '/ui-b/ui-b-picto.js';
import {PLATE_SYMBOLS,TECH_PLATES} from '/ui-b/ui-b-plates.js';
import {ERA_RELIEFS,RELIEF_VIEWBOX,AGE_ART,AGE_ART_VIEWBOX} from '/ui-b/ui-b-ages2-art.js';
import {ageChoiceModel,tagLabel,selectionError,ageObjective} from '/age-cards.js';
import {gpHtml,gpAct,GP_SYMBOLS} from '/ui-b/ui-b-gp.js';
import {AGENDAS,agendaKey,agendaEffect,agendaIcon} from '/national-agendas.js';
import {researchArt,unlockArt,effectArtKey} from './research-art.js';
import {RESEARCH_NODE,researchNodeControls,researchTipHtml,researchNodeTooltip} from '/ui-b/research-node.js';
const $=id=>document.getElementById(id);
const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const num=n=>{if(n===undefined||n===null||Number.isNaN(+n))return '—';const a=Math.abs(+n);return a>=1e6?(+n/1e6).toFixed(1)+'M':a>=1e4?(+n/1e3).toFixed(1)+'k':(Math.round(+n*10)/10).toLocaleString('zh-CN');};
const sgn=n=>(+n>=0?'+':'')+num(n);
const set=(el,html)=>{if(el&&el.dataset.h!==html){el.dataset.h=html;el.innerHTML=html;}};
const ic=(k,cls='')=>`<svg class="b4i ${cls}" aria-hidden="true"><use href="#b4-${k}"/></svg>`;
const UI=()=>window.__hexUi||{};
let govFilter='all',on=false,S=null,codex=null,codexTab='tech',govDraft=null,ageDismissed=new Set(),feedOpen=false,chronicleOpen=false,trackerOpen=true,searchIndex=null,searchKey='',lastAgeShown='',ribbonResize=null;

/* ---------------- icon sprite (inline SVG, engraved line style) ---------------- */
const P={
 flask:'<path d="M9 3h6M10 3v6L4.5 19a1.5 1.5 0 0 0 1.3 2h12.4a1.5 1.5 0 0 0 1.3-2L14 9V3"/><path d="M7 15h10"/>',
 lyre:'<path d="M7 4c-2 4-2 9 1 13M17 4c2 4 2 9-1 13M7 17h10M8 21h8M10 8v9M14 8v9M6 4h3M15 4h3"/>',
 coin:'<circle cx="12" cy="12" r="8"/><circle cx="12" cy="12" r="5"/><path d="M12 9v6"/>',
 faith:'<path d="M12 3v18M7 8h10M8 21h8"/>',
 route:'<path d="M3 17c4 0 4-10 9-10s5 10 9 10"/><circle cx="3" cy="17" r="1.6"/><circle cx="21" cy="17" r="1.6"/><path d="M12 4v3"/>',
 sword:'<path d="M14.5 4H20v5.5L9 20.5 3.5 15z"/><path d="M6 13l5 5M3 21l2.5-2.5"/>',
 swords:'<path d="M4 4l11 11M20 4L9 15M14 15l3 3 2-2-3-3M10 15l-3 3-2-2 3-3"/>',
 ship:'<path d="M3 16h18l-3 4H6zM12 3v13M12 4l6 8h-6M12 6l-5 6h5"/>',
 gear:'<circle cx="12" cy="12" r="3.2"/><path d="M12 2.5v3M12 18.5v3M2.5 12h3M18.5 12h3M5.3 5.3l2.1 2.1M16.6 16.6l2.1 2.1M5.3 18.7l2.1-2.1M16.6 7.4l2.1-2.1"/>',
 atom:'<circle cx="12" cy="12" r="1.6"/><ellipse cx="12" cy="12" rx="9" ry="3.6"/><ellipse cx="12" cy="12" rx="9" ry="3.6" transform="rotate(60 12 12)"/><ellipse cx="12" cy="12" rx="9" ry="3.6" transform="rotate(-60 12 12)"/>',
 book:'<path d="M4 5c3-1.5 5.5-1.5 8 0v14c-2.5-1.5-5-1.5-8 0zM20 5c-3-1.5-5.5-1.5-8 0v14c2.5-1.5 5-1.5 8 0z"/>',
 wheat:'<path d="M12 21V8M12 8c-3-1-4-3-4-5 3 0 4 2 4 5zM12 8c3-1 4-3 4-5-3 0-4 2-4 5zM12 13c-3-1-4-3-4-5 3 0 4 2 4 5zM12 13c3-1 4-3 4-5-3 0-4 2-4 5zM12 18c-3-1-4-3-4-5 3 0 4 2 4 5zM12 18c3-1 4-3 4-5-3 0-4 2-4 5z"/>',
 horse:'<path d="M6 21v-6l-2-3 3-6 3-1 2-3 1 3 4 2 3 5-2 1-3-2-1 4 2 6"/>',
 pick:'<path d="M4 8c4-4 12-4 16 0M12 6l-8 15"/>',
 wheel:'<circle cx="12" cy="12" r="8.5"/><circle cx="12" cy="12" r="1.8"/><path d="M12 3.5v17M3.5 12h17M6 6l12 12M18 6L6 18"/>',
 compass:'<circle cx="12" cy="12" r="9"/><path d="M15.5 8.5L13.2 13.2 8.5 15.5l2.3-4.7z"/><path d="M12 3v2M12 19v2M3 12h2M19 12h2"/>',
 plane:'<path d="M2.5 13l8-1.5L15 4h2l-2 7.5 5.5 1-1 2-5.5-.5-3 6.5h-2l1-6.5-7 .5z"/>',
 rocket:'<path d="M12 2c3 3 4.5 7 4 12l-4 3-4-3c-.5-5 1-9 4-12zM8 14l-3 3v3l3-2M16 14l3 3v3l-3-2M12 17v4"/><circle cx="12" cy="9" r="1.6"/>',
 bolt:'<path d="M13 2L5 14h6l-1 8 8-12h-6z"/>',
 crown:'<path d="M3 8l4.5 4L12 5l4.5 7L21 8l-2 10H5zM5 21h14"/>',
 scales:'<path d="M12 3v18M7 21h10M4 7h16M6 7l-3 7c0 1.5 6 1.5 6 0zM18 7l-3 7c0 1.5 6 1.5 6 0z"/>',
 temple:'<path d="M3 9l9-6 9 6zM5 9v10M9 9v10M15 9v10M19 9v10M3 21h18"/>',
 shield:'<path d="M12 3l8 3v6c0 5-3.5 8-8 9.5C7.5 20 4 17 4 12V6z"/><path d="M12 7v10M8 11h8"/>',
 star:'<path d="M12 3l2.7 5.6 6.1.9-4.4 4.3 1 6.1L12 17l-5.4 2.9 1-6.1L3.2 9.5l6.1-.9z"/>',
 column:'<path d="M5 4h14M6 6h12M8 6v13M12 6v13M16 6v13M5 19h14M4 21h16"/>',
 cannon:'<circle cx="7" cy="16" r="3.5"/><path d="M8 13l12-6 1 2-11 7"/><circle cx="7" cy="16" r="1"/>',
 house:'<path d="M3 11l9-7 9 7M5 10v10h14V10M10 20v-6h4v6"/>',
 pyramid:'<path d="M3 20h18M5 20l1.6-4h10.8l1.6 4M6.6 16l1.6-4h7.6l1.6 4M8.2 12l1.6-4h4.4l1.6 4M11 8V5h2v3"/>',
 card:'<rect x="6" y="3" width="12" height="18" rx="1"/><path d="M9 8h6M9 12h6M9 16h3"/>',
 flag:'<path d="M5 21V3M5 4h12l-2.5 4L17 12H5"/>',
 gem:'<path d="M6 4h12l3 5-9 11L3 9zM3 9h18M9 4l3 16 3-16"/>',
 hammer:'<path d="M14 4l6 6-2 2-6-6zM12.5 7.5L4 16l4 4 8.5-8.5"/>',
 seal:'<circle cx="12" cy="12" r="8"/><path d="M12 7l1.5 3 3.3.5-2.4 2.3.6 3.2L12 14.5 9 16l.6-3.2-2.4-2.3 3.3-.5z"/>',
 envoy:'<path d="M3 6h18v12H3z"/><path d="M3 6l9 7 9-7"/><circle cx="17" cy="16" r="3" fill="currentColor"/>',
 hourglass:'<path d="M6 3h12M6 21h12M7 3c0 6 10 6 10 9s-10 3-10 9M17 3c0 6-10 6-10 9s10 3 10 9"/>',
 skull:'<path d="M5 11a7 7 0 1 1 14 0c0 3-2 4-2 6H7c0-2-2-3-2-6z"/><circle cx="9" cy="11" r="1.5"/><circle cx="15" cy="11" r="1.5"/><path d="M10 20v-3M14 20v-3"/>',
 search:'<circle cx="10.5" cy="10.5" r="6.5"/><path d="M15.5 15.5L21 21"/>',
 menu:'<path d="M4 7h16M4 12h16M4 17h16"/>',
 bell:'<path d="M6 17V11a6 6 0 0 1 12 0v6l2 2H4zM10 21h4"/>',
 clasp:'<path d="M3 12l4-4 4 2 3-2 7 5-4 4-3-2-2 2-3-2-2 1z"/><path d="M11 10l3 3"/>',
 laurel:'<path d="M12 21C6 19 3 13 4 5M12 21c6-2 9-8 8-16"/><path d="M5 9c2 0 3 1 3 3M6 14c2 0 3 1 3 3M19 9c-2 0-3 1-3 3M18 14c-2 0-3 1-3 3"/>',
 sun:'<circle cx="12" cy="12" r="4"/><path d="M12 2v3M12 19v3M2 12h3M19 12h3M5 5l2 2M17 17l2 2M5 19l2-2M17 7l2-2"/>',
 moon:'<path d="M19 15A8 8 0 0 1 9 5a8 8 0 1 0 10 10z"/>',
 oil:'<path d="M12 3c3 5 6 8 6 12a6 6 0 0 1-12 0c0-4 3-7 6-12z"/>',
 iron:'<path d="M4 15l4-8h8l4 8-4 4H8z"/><path d="M8 7l4 8 4-8"/>',
 uranium:'<circle cx="12" cy="12" r="2"/><path d="M12 10L8 3a9 9 0 0 1 8 0zM13.7 13l7.6 1a9 9 0 0 1-4 7zM10.3 13l-3.6 8a9 9 0 0 1-4-7z"/>'
};
function sprite(){if($('b4-sprite'))return;const d=document.createElement('div');d.id='b4-sprite';d.hidden=true;d.innerHTML=`<svg xmlns="http://www.w3.org/2000/svg">${Object.entries({...P,...EXPANSION_SYMBOLS,...GP_SYMBOLS,...ICON_SYMBOLS,...PICTO_SYMBOLS,...PLATE_SYMBOLS,...CIVIC_PLATE_SYMBOLS,...Object.fromEntries(Object.entries(UNIT_SYMBOLS).map(([key,v])=>['unit-'+key,`<g transform="translate(12 12) scale(.5)">${insigniaMarkup(key)}</g>`]))}).map(([k,v])=>`<symbol id="b4-${k}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-linecap="round" stroke-linejoin="round">${v}</symbol>`).join('')}</svg>`;document.body.append(d);}
const ICON_RULES=[[/sail|ship|navig|cartog|steam|naval|shipbuild/,'ship'],[/flight|aero|plane|radar/,'plane'],[/rocket|space|satell/,'rocket'],[/electric|radio|telecom|comput|laser|robot|nano|digital/,'bolt'],[/atomic|nuclear|fission|fusion|physics|chem|science|theory|quantum/,'atom'],[/astro|math|calend/,'compass'],[/animal|horse|stirrup|caval/,'horse'],[/mining|mine/,'pick'],[/wheel/,'wheel'],[/gunpow|cannon|ballist|artill|siege/,'cannon'],[/bronze|iron|steel|tactic|armor|machin|archery|military|mobil|defens|training|nationalism|conscript|war/,'sword'],[/writing|educat|print|literacy|philo|recorded|enlight|scholar/,'book'],[/currency|bank|econom|trade|guild|merchant|capital|globaliz|commerce/,'coin'],[/mason|engineer|construct|architect|industr|factory|combust|replace|plastic|corps/,'gear'],[/pottery|agri|irrig|farm|craft|feudal|husband/,'wheat'],[/code|law|state|politic|civil|govern|monarchy|empire|suffrage|ideology|class/,'crown'],[/diplom|congress|league|alliance/,'scales'],[/myst|religio|divine|theo|reform|pantheon/,'temple'],[/drama|human|art|media|cultur|music|opera/,'lyre'],[/explor|colon/,'compass']];
const itemIcon=k=>CIVIC_PLATES[k]?'v-'+k:TECH_PLATES[k]?'p-'+k:'t-'+k;   // r6: technologies use their engraved plate drawing

/* ---------------- helpers ---------------- */
function viewer(){const g=S?.game;if(!g)return null;const id=S.view>=0?S.view:S.selectedPlayer;return g.players.find(p=>p.id===id)||g.players[0];}
function control(p){try{return !!UI().canControl?.(p.id);}catch{return false;}}
function portrait(o,cls=''){const has=LEADERS.some(l=>l.key===o.leaderKey);return has?`<img class="b4-face ${cls}" src="/assets/leaders/${esc(o.leaderKey)}-small.webp" alt="" loading="lazy" decoding="async">`:`<span class="b4-face b4-sigil ${cls}" style="--civ:${esc(o.color)}">${esc(o.symbol||o.short?.[0]||'?')}</span>`;}
const unlocks=(key,civic)=>researchUnlocks(key,civic).filter(u=>u.k!=='project'||
  (S?.game?.settings?.spaceRace===2?u.id!=='colony':!['mars_colony','exoplanet'].includes(u.id)));
const UKN={effect:'能力与加成',project:'项目',unit:'单位',building:'建筑',wonder:'奇观',policy:'政策卡',gov:'政体',res:'资源',imp:'改良设施'};
const chipSym=u=>u.k==='effect'?(RESEARCH_EFFECTS[u.id]?.icon||'gear'):u.k==='unit'&&UNIT_SYMBOLS[u.id]?'unit-'+u.id:pictoId(u.k,u.id)||'c-'+chipIcon(u.k,u.id||'');
const chip=(u,cls='')=>`<i class="b4-u ${u.k} ${u.t||''} ${cls}" data-tip="${u.k}|${esc(u.id||'')}|${esc(u.n)}" aria-label="${esc(UKN[u.k]||'')} · ${esc(u.n)}">${unlockArt(u,ic(chipSym(u)))}</i>`;
function unlockRow(list){
  // Only stack matching effect icons. The popover still lists every individual condition.
  const groups=new Map();
  for(const u of list){
    const key=effectArtKey(u)||u;
    if(!groups.has(key))groups.set(key,[]);
    groups.get(key).push(u);
  }
  const rows=[...groups.values()],shown=rows.length>5?4:rows.length,more=rows.slice(shown).flat();
  const icons=rows.slice(0,shown).map(group=>group.length===1?chip(group[0]):
    chip({...group[0],id:'',n:group.map(u=>u.n).join(' ')},'stacked')).join('');
  return icons+(more.length?`<i class="b4-u more" title="${esc(more.map(u=>u.n).join('、'))}">+${more.length}</i>`:'');
}
function progressOf(p,key,civic){
  const {spec,cost,progress:prog,boosted:boost,turns}=estimateResearch(S.game,p,key,civic);
  return spec?{spec,cost,prog,pct:Math.min(100,prog/cost*100),turns,boost}:null;
}

/* ---------------- scaffolding ---------------- */
function build(){
  sprite();const app=$('app');if(!app||$('b4-left'))return;
  const left=document.createElement('div');left.id='b4-left';left.className='b-layer';left.innerHTML=`<section id="b4-tracker"><header><button class="b4-tr-toggle" data-b4-tracker aria-expanded="${trackerOpen}">${ic('compass')}<span>世界进程</span><i></i></button></header><div class="b4-tr-body"></div></section>`;
  // Keep live trade and news controls attached while research progress changes.
  const desk=$('dispatch-desk');
  if(desk)left.querySelector('header').append(desk);
  const ribbon=document.createElement('nav');ribbon.id='b4-ribbon';ribbon.className='b-layer';ribbon.setAttribute('aria-label','外交丝带');bindWatch(ribbon);
  ribbon.addEventListener('focusin',e=>{if(e.target.matches(':focus-visible'))leaderTip(e.target);});
  for(const type of ['pointerleave','pointerdown','focusout'])ribbon.addEventListener(type,hideLeaderTip);
  const feed=document.createElement('aside');feed.id='b4-feed';feed.className='b-layer';
  const codexEl=document.createElement('section');codexEl.id='b4-codex';codexEl.hidden=true;codexEl.setAttribute('role','dialog');codexEl.setAttribute('aria-modal','true');
  const menu=document.createElement('dialog');menu.id='b4-mainmenu-dlg';
  menu.innerHTML=`<div class="b4-dlg"><i class="b4-orn-top"></i><small>THE GRAND COUNCIL</small><h2>返回主菜单？</h2><p>对局将暂停。快速保存会写入一个新的手动存档，不覆盖自动存档。</p><div class="b4-dlg-actions"><button data-b4-menu="back" class="b4-btn">返回游戏</button><button data-b4-menu="save" class="b4-btn gold">快速保存并回到菜单</button><button data-b4-menu="leave" class="b4-btn ghost">回到菜单</button></div><p class="b4-dlg-msg" role="status"></p></div>`;
  const age=document.createElement('dialog');age.id='b4-age';age.addEventListener('close',()=>{if(!age.open)stopAgeSound();});
  const mms=document.createElement('div');mms.id='b4-mmsearch';mms.className='b-layer';mms.innerHTML=`<label>${ic('search')}<input id="b4-mm-input" placeholder="搜索单位、资源、地形、城市" autocomplete="off" aria-label="小地图搜索"></label><ul id="b4-mm-results" role="listbox"></ul>`;
  const pulse=document.createElement('div');pulse.id='b4-pulse';pulse.hidden=true;const tip=document.createElement('div');tip.id='b4-tip';tip.hidden=true;tip.setAttribute('role','tooltip');document.body.append(tip);const rp=document.createElement('aside');rp.id='b4-rpanel';rp.className='b-layer';rp.setAttribute('aria-labelledby','nations-heading');rp.hidden=true;
  const ageDock=document.createElement('aside');ageDock.id='b4-age-dock';ageDock.className='b-layer';ageDock.setAttribute('aria-label','时代进度');
  const clock=$('b-hud')?.querySelector('.b-clock');if(clock)ageDock.append(clock);
  app.append(left,ribbon,feed,rp,codexEl,mms,pulse,ageDock);document.body.append(menu,age);bindProgressionTreeFocus(codexEl);
  ribbonResize?.disconnect();ribbonResize=new ResizeObserver(()=>{app.style.setProperty('--b4-ribbon-bottom',Math.ceil(ribbon.getBoundingClientRect().bottom-app.getBoundingClientRect().top+10)+'px');});
  // A breakpoint can shift the ribbon vertically without resizing its contents.
  ribbonResize.observe(ribbon);ribbonResize.observe(app);
  const roster=$('b-roster');if(roster){rp.append(roster);mountNationsDrawer(rp,app.querySelector('[data-b4-roster]'));}
  const input=$('b4-mm-input');
  input.addEventListener('input',onSearch);
  input.addEventListener('focus',onSearch);
  input.addEventListener('keydown',e=>{
    if(e.isComposing)return;
    if(e.key==='Enter')$('b4-mm-results').querySelector('[data-b4-tile]')?.click();
    if(e.key==='Escape'){
      e.preventDefault();e.stopPropagation();
      if(input.value){input.value='';onSearch();}
      else document.querySelector('[data-b-maptools][aria-expanded="true"]')?.click();
    }
  });
}

/* ---------------- top strip ---------------- */
const STRAT=Object.keys(RESOURCES).filter(k=>RESOURCES[k].category==='strategic').sort((a,b)=>{const order=['horses','iron','niter','coal','oil','aluminum','uranium'];return (order.includes(a)?order.indexOf(a):order.length)-(order.includes(b)?order.indexOf(b):order.length);});
const YI=[['science','科技','#8fc4f2'],['culture','文化','#c9a2ec'],['gold','国库','#e8c165'],['faith','信仰','#efe4c6']];
// Annals: painted yield/resource emblems (art-source/ui-overhaul-20261201) replace the engraved #i-* glyphs in the strip.
const ANI='/assets/ui/annals/',YART={science:'orb-research',culture:'orb-culture',gold:'ic-gold',faith:'orb-faith',route:'ic-route',horses:'ic-horses',iron:'ic-iron',niter:'ic-niter',coal:'ic-coal',oil:'ic-oil',aluminum:'ic-aluminum',uranium:'ic-uranium',lux:'ic-gem'};
const yart=k=>YART[k]?`<i class="an-yic" style="--art:url(${ANI}${YART[k]}.webp)" aria-hidden="true"></i>`:`<i class="b4-resource-glyph" aria-hidden="true">${esc(RESOURCES[k]?.icon||'◇')}</i>`;
function yieldTip(p,k,label,v,stock){let t=label+(stock!==null?' 储备 '+num(stock):'')+' · 每周期 '+sgn(v||0);const f=p.finance;
  if(k==='gold'&&f)t+=' · 毛收入 '+num(f.grossGold)+' − 军费 '+num(f.upkeep)+'（军饷 '+num(f.salary||0)+'、装备维护 '+num(f.maintenance||0)+'）'+((f.arrears||0)>0?' · 欠饷 '+num(f.arrears):'');
  if(k==='science'||k==='culture'){const civic=k==='culture',key=civic?p.civic:p.research,pr=key&&progressOf(p,key,civic);t+=pr?' · 正在'+(civic?'推进':'研究')+' '+pr.spec.name+(pr.turns?' · '+pr.turns+' 周期':''):control(p)?' · 尚未选择'+(civic?'市政':'科技'):'';}
  return t;}
// Hover/focus breakdown: which of the viewer's own cities produce the yield, the remainder from routes/policies,
// and for gold the payroll that turns gross income into the net figure. Uses only snapshot fields already shown.
function yieldBreakdown(p,k,label,v,stock){const g=S.game,f=p.finance,rows=g.cities.filter(c=>c.owner===p.id&&c.yields&&Number.isFinite(+c.yields[k])).map(c=>({n:c.name,v:+c.yields[k],cap:c.isCapital})).sort((a,b)=>b.v-a.v);
  const total=k==='gold'?(f?.grossGold??p.yields?.grossGold??v):v,citySum=rows.reduce((n,r)=>n+r.v,0),other=(+total||0)-citySum,lines=rows.slice(0,8).map(r=>`<li><span>${r.cap?'<i class="an-cap">★</i>':''}${esc(r.n)}</span><b>${sgn(r.v)}</b></li>`);
  if(rows.length>8)lines.push(`<li class="muted"><span>其余 ${rows.length-8} 座城市</span><b>${sgn(rows.slice(8).reduce((n,r)=>n+r.v,0))}</b></li>`);
  const shares=cityStateShare(p,k);if(shares.length){const sum=g.cities.reduce((n,c)=>n+(c.owner===p.id?+(c.cityStateYields?.[k]||0):0),0)||shares.reduce((n,s)=>n+s.v,0);lines.push(`<li class="an-cs tot"><span>其中来自城邦</span><b>${sgn(sum)}</b></li>`,...shares.map(s=>`<li class="an-cs"><span><i style="--d:${s.color}"></i>${esc(s.name)}${s.suz?' · 宗主':' · 使节 '+s.n}</span><b>${sgn(s.v)}</b></li>`));}
  if(Math.abs(other)>=.05)lines.push(`<li class="muted"><span>${k==='gold'?'商路与其他收入':'商路、政策与其他'}</span><b>${sgn(other)}</b></li>`);
  let foot='';
  if(k==='gold'&&f)foot=`<ul class="an-pop-sub"><li><span>总收入</span><b>${sgn(f.grossGold??total)}</b></li><li class="neg"><span>军饷</span><b>−${num(f.salary||0)}</b></li>${(f.maintenance||0)>0?`<li class="neg"><span>装备维护</span><b>−${num(f.maintenance)}</b></li>`:''}<li class="tot"><span>每周期净收入</span><b>${sgn(f.netGold??v??0)}</b></li>${(f.arrears||0)>0?`<li class="neg"><span>连续欠饷 ${f.unpaidPeriods||1} 周期</span><b>${num(f.arrears)}</b></li>`:''}</ul>${f.projectedUpkeep>f.upkeep?`<p class="an-pop-note">含待造部队的军费 <b>${num(f.projectedUpkeep)}</b></p>`:''}`;
  else if(k==='science'||k==='culture'){const civic=k==='culture',key=civic?p.civic:p.research,pr=key&&progressOf(p,key,civic);foot=`<p class="an-pop-note">${pr?`正在${civic?'推进':'研究'} <b>${esc(pr.spec.name)}</b> · ${Math.round(pr.pct)}%${pr.turns?' · '+pr.turns+' 周期':''}`:control(p)?'尚未选择'+(civic?'市政':'科技'):'自动研究中'}</p>`;}
  else if(k==='faith')foot=`<p class="an-pop-note">储备 <b>${num(p.faith||0)}</b> · 用于万神殿、宗教与信仰购买</p>`;
  return `<div class="an-pop" role="tooltip"><header>${yart(k)}<strong>${label}</strong><span>${stock!==null?num(stock)+' · ':''}${sgn(v||0)} / 周期</span></header>${lines.length?`<ul>${lines.join('')}</ul>`:'<p class="an-pop-note">暂无可见的城市产出</p>'}${foot}</div>`;}
// City-state envoy/suzerain flat bonuses (base values, before city multipliers), attributed per state.
function cityStateShare(p,k){const g=S.game,cs=g.cityStates,types=cs?.types||{},own=g.cities.filter(c=>c.owner===p.id&&Array.isArray(c.districts)),out=[];
  for(const s of cs?.states||[]){const t=types[s.type];if(!t||t.yield!==k||s.capturedBy!=null||s.wars?.includes(p.id))continue;const n=s.envoys?.[p.id]||0;let v=0;
    for(const c of own){const d=c.districts.some(x=>x.item===t.district);const cap=c.isCapital||c.id===p.capital;v+=(cap&&n>=1?2:0)+(d&&n>=3?2:0)+(d&&n>=6?2:0)+(s.suzerain===p.id&&cap?3:0);}
    if(v>0)out.push({name:s.name,v,n,suz:s.suzerain===p.id,color:t.color});}
  return out.sort((a,b)=>b.v-a.v);}
// Stockpile worlds (snapshot strategicStock ledger): stock and +income per period with the city-state part
// in its own ink; one popover lists every source, the queue reservation and what the stock trains.
const STOCK_SOURCE={deposit:r=>`${r.name?esc(r.name):'领土'} · ${r.tiles||1} 处矿点${r.n>(r.tiles||1)?' · 建筑加成':''}`,import:r=>'进口 · '+esc(S.game.players[r.other]?.name||'他国'),export:r=>'出口 · '+esc(S.game.players[r.other]?.name||'他国'),village:()=>'部落村庄馈赠',cityState:r=>`<i style="--d:${r.color||'#86d8c4'}"></i>城邦 ${esc(r.name)} · 宗主`};
function stockParts(it){const cs=it.sources.filter(r=>r.kind==='cityState').reduce((n,r)=>n+r.perPeriod,0);return {cs,own:it.income-cs};}
function stockCell(p,shown){const L=p.strategicStock;
  const items=shown.map(k=>{const it=L.items[k],{cs,own}=stockParts(it),full=it.stock>=L.cap;return `<span class="${it.stock>0||it.income>0?'':'zero'}${full?' full':''}" data-stock="${k}">${yart(k)}<b>${num(it.stock)}</b><small>${it.income>0?`${own>0?'+'+num(own):''}${cs>0?`<em class="an-cs-ink">+${num(cs)}</em>`:''}`:''}</small></span>`;}).join('');
  const pop=shown.map(k=>{const it=L.items[k],r=RESOURCES[k],rows=it.sources.map(s=>`<li class="${s.kind==='cityState'?'an-cs':s.n<0?'neg':''}"><span>${STOCK_SOURCE[s.kind]?.(s)||esc(s.kind)}</span><b>${sgn(s.perPeriod)}</b></li>`).join(''),left=L.cap-it.stock,net=it.net??it.income,eta=net>0&&left>0?Math.ceil(left/net):0;
    return `<section class="b4-stk" data-stock="${k}"><h5>${yart(k)}<strong>${esc(r.name)}</strong><span><b>${num(it.stock)}</b><small>/ ${L.cap}</small></span><em>${sgn(net)} / 周期</em></h5>${it.upkeep?`<p class="an-pop-note">部队补给 −${num(it.upkeep)} / 周期</p>`:''}${rows?`<ul>${rows}</ul>`:'<p class="an-pop-note">尚无来源：改良矿点、贸易进口，或成为拥有该资源的城邦的宗主</p>'}<p class="an-pop-note">${it.stock>=L.cap?'<b>已达储备上限</b>，新产出不再累积':eta?`${eta} 周期后达到上限`:net<0?'储备正在减少':'储备暂不增长'}${it.committed>0?` · 生产队列预留 <b>${num(it.committed)}</b>，可用 <b>${num(it.available)}</b>`:''}</p><p class="b4-stk-use">${it.users.map(u=>`<span class="${it.available>=u.cost?'ok':''}">${esc(u.name)} <b>${u.cost}</b></span>`).join('')}</p></section>`;}).join('');
  return `<div class="b-y b4-yx b4-ystrat b4-ystock" data-k="strategic" style="--c:#c9b48a" tabindex="0" aria-label="战略储备"><div class="b4-strat-items">${items}</div><div class="an-pop b4-stock-pop" role="tooltip"><header><strong>战略储备</strong><span>上限 ${L.cap} · 每处矿点 +${L.perCopy}/周期</span></header>${pop}<footer><i class="an-cs-ink">■</i> 青色为来自城邦的产出；训练、购买、升级相应单位时扣除储备</footer></div></div>`;}
// A strategic resource appears once its revealing technology is known (or stock already exists).
const stratShown=(p,k)=>(p.resources?.[k]||0)>0||(p.strategicStock?.items?.[k]?.stock||0)>0||!RESOURCES[k].tech||!!p.techs?.includes(RESOURCES[k].tech);
function yieldsHtml(p){const g=S.game,y=p.yields||{},routes=(g.routes||[]).filter(r=>r.owner===p.id).length,res=p.resources||{},known=p.resources!=null,lux=Object.entries(res).filter(([k,n])=>RESOURCES[k]?.category==='luxury'&&n>0);
  const main=YI.map(([k,label,col])=>{const v=y[k],stock=k==='gold'?p.gold:k==='faith'?p.faith:null,neg=k==='gold'&&((v??0)<0||(p.finance?.arrears||0)>0);
    return `<div class="b-y an-y${neg?' neg':''}" data-k="${k}" style="--c:${col}" tabindex="0" aria-label="${esc(yieldTip(p,k,label,v,stock))}">${yart(k)}<div><b>${stock!==null?num(stock):sgn(v||0)}</b>${stock!==null?`<small>${sgn(v||0)}</small>`:`<small class="b4-ylabel">${label}</small>`}</div>${yieldBreakdown(p,k,label,v,stock)}</div>`;}).join('');
  const routeCell=`<div class="b-y b4-yx" data-k="route" style="--c:#c9b27e" title="贸易路线 已用 / 容量">${yart('route')}<div><b>${routes}${p.tradeCapacity!==undefined?'<small class="cap">/'+p.tradeCapacity+'</small>':''}</b><small class="b4-ylabel">商路</small></div></div>`;
  const shown=known?STRAT.filter(k=>stratShown(p,k)):[];
  const strat=shown.length&&p.strategicStock?.items?stockCell(p,shown):shown.length?`<div class="b-y b4-yx b4-ystrat" data-k="strategic" style="--c:#c9b48a" aria-label="战略资源"><div class="b4-strat-items">${shown.map(k=>`<span class="${(res[k]||0)>0?'':'zero'}" title="${esc(RESOURCES[k].name)}：${res[k]??0}">${yart(k)}<b>${res[k]??0}</b></span>`).join('')}</div></div>`:'';
  const luxCell=`<div class="b-y b4-yx b4-ylux ${lux.length?'':'zero'}" data-k="lux" style="--c:#c48aa8" tabindex="0" aria-label="奢侈品明细" aria-describedby="b4-lux-pop">${yart('lux')}<div><b class="b4-lux-total">${known?lux.reduce((n,[,v])=>n+v,0):'—'}</b><small class="b4-ylabel">奢侈品</small></div><div class="b4-lux-pop" id="b4-lux-pop" role="tooltip"><strong>奢侈品</strong>${known?(lux.length?`<ul>${lux.map(([k,n])=>`<li><span>${esc(RESOURCES[k].icon)} ${esc(RESOURCES[k].name)}</span><b>${num(n)}</b></li>`).join('')}</ul><p>进口及宗主城邦共享的份额可用，不可转卖。</p>`:'<p>暂无可用奢侈品</p>'):'<p>情报未知</p>'}</div></div>`;
  return main+routeCell+strat+luxCell;}
function ageMeter(p){const g=S.game,A=g.ages,a=p.age;if(!A||!a)return '';const th=A.thresholds,full=a.score!==undefined,score=full?a.score:null,max=Math.max(th.golden+4,score||0),pct=score===null?0:Math.min(1,score/max),dPct=th.dark/max,gPct=th.golden/max;
  const arc=(f)=>{const ang=Math.PI*(1-f),x=20+16*Math.cos(ang),y=20-16*Math.sin(ang);return `${x.toFixed(2)} ${y.toFixed(2)}`;};
  const left=Math.max(0,A.nextTurn-g.turn),tier=a.tier||'normal';
  return `<button class="b4-age t-${tier}" data-b4-agehist aria-label="时代记录 · 时代分 ${score??'—'} / ${th.golden} · 距下个时代还有 ${left} 回合" title="${esc(AGE_TIERS[tier]?.name||'')} · 本时代得分 ${score??'—'}（黑暗 < ${th.dark} · 黄金 ≥ ${th.golden}）· ${left} 回合后时代更替"><svg viewBox="0 0 40 24" class="b4-gauge"><path d="M4 20A16 16 0 0 1 36 20" class="trk"/><path d="M4 20A16 16 0 0 1 ${arc(pct)}" class="val"/><circle r="1.6" cx="${arc(dPct).split(' ')[0]}" cy="${arc(dPct).split(' ')[1]}" class="tk d"/><circle r="1.6" cx="${arc(gPct).split(' ')[0]}" cy="${arc(gPct).split(' ')[1]}" class="tk g"/></svg><span><b>${score??'—'}</b><small>/${th.golden}</small></span><em>${esc(AGE_TIERS[tier]?.name||'')}</em>${agObjMini(p)}</button>`;}
function agObjMini(p){const o=ageObjective(p);if(!o)return '';return `<i class="b4-agobj ${o.done?'done':''}" title="本时代目标：${esc(o.label)} · ${o.points}/${o.cap} 时代分" aria-label="本时代目标 ${o.points}/${o.cap}">${AG_MARK_T}<u><s style="width:${(o.pct*100).toFixed(1)}%"></s></u><b>${o.points}/${o.cap}</b></i>`;}
function agObjPanel(p){const o=ageObjective(p);if(!o)return '';return `<div class="ag-objpanel ${o.done?'done':''}">${AG_MARK_T}<span><small>本时代目标 · 时代分</small><strong>${esc(o.label)}</strong><u role="progressbar" aria-valuemin="0" aria-valuemax="${o.cap}" aria-valuenow="${o.points}"><s style="width:${(o.pct*100).toFixed(1)}%"></s>${Array.from({length:o.cap-1},(_,i)=>`<i style="left:${((i+1)/o.cap*100).toFixed(2)}%"></i>`).join('')}</u></span><b>${o.points}<small>/${o.cap}</small></b></div>`;}

/* ---------------- world tracker ---------------- */
// Civ6-style research path: the queued steps after the current item (own perspective only).
const queueOf=(p,civic)=>{const q=p?.[civic?'civicQueue':'researchQueue'];return Array.isArray(q)?q:[];};
function planTail(p,civic){const q=queueOf(p,civic),cat=civic?CIVICS:TECHS,goal=q.length?cat[q[q.length-1]]:null;return goal?` · <i class="b4-plan-goal" title="研究路线：${esc(goal.name)}（之后还有 ${q.length} 项）">→${esc(goal.name)}</i>`:'';}
function tracker(p){const g=S.game,row=(civic)=>{const key=civic?p.civic:p.research,pr=key&&progressOf(p,key,civic);const icon=civic?'lyre':'flask';
    if(!pr)return `<button class="b4-tr ${civic?'civic':'tech'} idle" data-b4-codex="${civic?'civic':'tech'}"><span class="b4-tr-ring">${researchArt(civic?'idleCulture':'idleScience',ic(icon))}</span><div><strong>${civic?'选择市政':'选择科技'}</strong><small>${control(p)?'等待你的决策':'自动研究中'}</small></div></button>`;
    return `<button class="b4-tr ${civic?'civic':'tech'}" data-b4-codex="${civic?'civic':'tech'}" title="${esc(pr.spec.description)}"><span class="b4-tr-ring" style="--pct:${pr.pct.toFixed(1)}" aria-hidden="true">${researchArt(key,ic(itemIcon(key)))}</span><div><strong>${esc(pr.spec.name)}${pr.boost?' <i class="b4-boost">✦</i>':''}</strong><small>${pr.turns?pr.turns+' 周期':'—'}${planTail(p,civic)}</small><i class="b4-bar" role="progressbar" aria-label="${civic?'市政':'科技'}投入 ${num(pr.prog)} / ${num(pr.cost)}" aria-valuemin="0" aria-valuemax="${pr.cost}" aria-valuenow="${pr.prog}" title="已投入 ${num(pr.prog)} / ${num(pr.cost)} · 每回合 +${num(p.yields?.[civic?'culture':'science']||0)}"><em style="width:${pr.pct.toFixed(1)}%"></em></i><span class="b4-urow">${unlockRow(unlocks(key,civic))}</span></div></button>`;};
  const c=g.congress?.current,cg=g.congress;
  const congress=`<button class="b4-tr congress" data-b4-modal="congress"><span class="b4-tr-ring">${researchArt('parliament',ic('scales'))}</span><div><strong>世界议会</strong><small>${c?'第 '+c.id+' 届 · 投票剩 '+Math.max(0,c.closesTurn-g.turn)+' 周期':congressOpeningLabel(cg)}</small></div></button>`;
  return trackerOpen ? row(false)+row(true)+congress : '';
}

/* ---------------- diplomacy ribbon ---------------- */
let hold=null,consumeWatchClick=false;
function cancelWatch(){
  if(!hold)return;
  hold.animation.cancel();
  hold.ring.remove();
  hold=null;
}
function watchValid(){
  return hold&&hold.view===S.view&&hold.game===S.game.id&&hold.world===S.session?.world&&
    !document.hidden&&!$('app').classList.contains('menu-open')&&UI().canWatchLeaders?.()&&
    S.game.players[hold.seat]?.alive&&hold.button.isConnected;
}
function bindWatch(nav){
  document.addEventListener('pointerdown',()=>{consumeWatchClick=false;cancelWatch();},true);
  nav.addEventListener('pointerdown',e=>{
    const button=e.target.closest('[data-watch]');
    if(!button||e.button!==0||!e.isPrimary||e.target.closest('.b4-model-error')||!UI().canWatchLeaders?.())return;
    const seat=Number(button.dataset.b4Leader);
    button.setPointerCapture(e.pointerId);
    button.insertAdjacentHTML('beforeend','<svg class="b4-hold" aria-hidden="true" viewBox="0 0 56 56"><circle cx="28" cy="28" r="26" pathLength="100" stroke-dasharray="100"/></svg>');
    const ring=button.lastElementChild;
    const animation=ring.firstChild.animate([{strokeDashoffset:'100'},{strokeDashoffset:'0'}],{duration:800,fill:'forwards'});
    hold={button,ring,animation,seat,pointer:e.pointerId,view:S.view,game:S.game.id,world:S.session?.world};
    animation.onfinish=()=>{
      if(hold?.animation!==animation)return;
      if(!watchValid())return cancelWatch();
      consumeWatchClick=true;
      cancelWatch();
      UI().watchLeader(seat);
    };
  });
  nav.addEventListener('pointermove',e=>{
    if(hold?.pointer!==e.pointerId)return;
    const r=hold.button.getBoundingClientRect();
    if(e.clientX<r.left-5||e.clientX>r.right+5||e.clientY<r.top-5||e.clientY>r.bottom+5){
      consumeWatchClick=true;
      cancelWatch();
    }
  });
  for(const type of ['pointerup','pointercancel','lostpointercapture']){
    nav.addEventListener(type,e=>{if(hold?.pointer===e.pointerId)cancelWatch();});
  }
  for(const type of ['dragstart','contextmenu']){
    nav.addEventListener(type,e=>{if(e.target.closest('[data-watch]'))e.preventDefault();});
  }
  nav.addEventListener('keydown',e=>{
    const button=e.target.closest('[data-watch]');
    if(button&&e.shiftKey&&e.key==='Enter'){
      e.preventDefault();
      if(!e.repeat)UI().watchLeader(+button.dataset.b4Leader);
    }
  });
  window.addEventListener('blur',cancelWatch);
  document.addEventListener('visibilitychange',cancelWatch);
}
function ribbon(me){const g=S.game,runs=S.session?.managedRuns||[],list=g.players.filter(o=>o.alive&&(S.view<0||o.id===me?.id||me?.met?.includes(o.id)));
  const controllers=S.session?.controllers||g.controllers||[],watch=UI().canWatchLeaders?.();
  // Number repeated challengers by visible seat, never revealing a hidden opponent.
  const seats=new Map(),groups=new Map();
  for(const c of controllers){
    if(!c.known||c.kind!=='native'||!c.challenge)continue;
    seats.set(c.seat,c.challenge);
  }
  for(const o of list){
    const bot=seats.get(o.id);
    if(!bot)continue;
    const group=groups.get(bot.portrait)||[];
    group.push(o.id);
    groups.set(bot.portrait,group);
  }
  const indicator=watch&&S.view>=0?`<button class="b4-pov" data-watch-return title="返回全知视角" aria-label="返回全知视角"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M2 12Q12 -3 22 12Q12 27 2 12Z"/><circle cx="12" cy="12" r="4"/></svg>${esc(me.short)}视角 ×</button>`:'';
  return list.map(o=>{
    const active=watch&&S.view===o.id,hint=watch?(active?' · 长按返回全知视角':' · 长按切换视角'):'';
    const bot=seats.get(o.id),group=bot&&groups.get(bot.portrait);
    const number=group?.length>1?group.indexOf(o.id)+1:0;
    const credit=bot?' · '+esc(bot.name)+(number?' '+number+'/'+group.length:'')+' · '+esc(bot.author):'';
    const score=o.victory&&Number.isFinite(o.score)?' · '+(language()==='en'?'Score ':'总分 ')+o.score:'';
    const brief=[researchSummary(g,o),researchSummary(g,o,true)].filter(Boolean).map(line=>'&#10;'+esc(line)).join('');
    const badge=bot?opponentAvatar(bot.portrait)+(number?'<b class="bot-index" aria-hidden="true">'+number+'</b>':''):'';
    const m=me?.id===o.id?{k:'home',t:'本国 · 领袖技能'}:leaderMood(g,me,o),age=o.age?.tier,run=runs.find(run=>run.seat===o.id),broken=run&&(run.state==='failed'||!run.paused&&(run.error||run.connection==='disconnected'));return `<button class="b4-rb m-${m.k}" data-b4-leader="${o.id}" ${watch?'data-watch aria-keyshortcuts="Shift+Enter"':''} ${active?'aria-current="true"':''} style="--civ:${esc(o.color)}" title="${esc(o.name)} · ${esc(leaderFor(o).name)} · ${esc(m.t)}${credit}${age&&age!=='normal'?' · '+esc(AGE_TIERS[age]?.name):''}${score}${hint}${brief}">${portrait(o)}${badge}${face(m.k)}${broken?'<span class="b4-model-error" title="模型连接或输出异常，打开模型观察查看">!</span>':''}${age==='golden'||age==='heroic'?'<i class="b4-rb-age g"></i>':age==='dark'?'<i class="b4-rb-age d"></i>':''}</button>`;}).join('')+indicator;}

/* ---------------- notification feed ---------------- */
const EV={science:'flask',culture:'lyre',battle:'swords',military:'sword',conquest:'swords',wonder:'pyramid',greatperson:'star',age:'hourglass',religion:'temple',congress:'scales',diplomacy:'seal',city:'house',growth:'wheat',eliminated:'skull',trade:'route',space:'rocket',victory:'laurel',explore:'compass',build:'hammer',production:'hammer',world:'compass',leader:'crown'};
// World Chronicle as a compact strip of category medallions; details only in a hover/focus popover.
const CHRON=[['war','战争',['battle','military','conquest','eliminated'],'swords'],['diplo','外交',['diplomacy','congress','trade','alliance'],'seal'],['envoy','来使',['envoy','peace'],'envoy'],['science','科技',['science'],'flask'],['culture','文化',['culture'],'lyre'],['religion','宗教',['religion'],'temple'],['wonder','奇观',['wonder'],'pyramid'],['gp','伟人',['greatperson'],'star'],['city','城市',['city','growth','production','build'],'house'],['other','其他',null,'hourglass']];
const CHRON_OF=(()=>{const m={};for(const [k,,ts] of CHRON)for(const t of ts||[])m[t]=k;return m;})();
function chronicle(me,props){const g=S.game,evs=(g.events||[]).filter(e=>e.type!=='order'),by={};for(const [k] of CHRON)by[k]=[];for(const e of evs)by[CHRON_OF[e.type]||'other'].push(e);
  const recent=g.turn-4;
  return `<div class="b4-chron2"><span class="b4-ch-t" title="世界纪事" aria-label="世界纪事">${ic('book')}</span><div class="b4-ch-row">${CHRON.map(([k,name,,icon])=>{const list=by[k],env=k==='envoy'?props:[],n=list.filter(e=>e.turn>=recent).length+env.length,last=list.find(e=>e.tile!==null&&e.tile!==undefined);
    const rows=env.map(o=>{const f=g.players[o.from];return `<button class="b4-chr hot" data-b4-offer="${o.id}"><small>待复</small>${esc(f?.short||f?.name||'')} · ${o.kind==='jointWar'?'联合战争会谈':'议和文书'}</button>`;}).join('')+list.slice(0,8).map(e=>`<button class="b4-chr" ${e.tile!==null&&e.tile!==undefined?`data-b4-tile="${e.tile}"`:'disabled'}><small>${e.turn}</small>${esc(e.text)}</button>`).join('');
    return `<div class="b4-chc c-${k} ${n?'':'zero'}"><button class="b4-chb" ${env.length?`data-b4-offer="${env[0].id}"`:last?`data-b4-tile="${last.tile}"`:''} aria-label="${name}：最近 ${n} 条">${ic(icon)}${n?`<b>${n>99?'99+':n}</b>`:''}</button><div class="b4-chpop" role="tooltip"><header>${ic(icon)}<strong>${name}</strong><small>近 5 周期 ${n} 条 · 共 ${list.length+env.length} 条</small></header>${rows||'<p>暂无记录</p>'}</div></div>`;}).join('')}</div></div>`;}
function feed(me){const g=S.game,items=[];for(const o of g.court?.offers||[])if(o.status==='pending'&&o.to===me?.id&&S.view>=0){const from=g.players[o.from];items.push(`<button class="b4-n hot" data-b4-leader="${o.from}">${ic('seal')}<span><strong>${esc(from?.short)} · 文书待复</strong><small>${esc({friendship:'友谊',typedAlliance:'同盟',requestPromise:g.court?.promiseTypes?.[o.item]?.name||'外交承诺',delegation:'使团',embassy:'大使馆',tradeDeal:'交易',demand:'索取'}[o.kind]||'外交')}</small></span></button>`);}
  if(me?.age?.pending&&control(me))items.push(`<button class="b4-n hot age" data-b4-ageopen>${ic('hourglass')}<span><strong>${esc(AGE_TIERS[me.age.pending.tier]?.name)}来临</strong><small>选择 ${me.age.pending.count} 项时代加成</small></span></button>`);
  const props=(g.diplomacy?.proposals||[]).filter(o=>o.envoy&&o.status==='pending'&&(S.view<0?true:o.to===me?.id||o.from===me?.id));
  for(const o of props.slice(0,3)){const from=g.players[o.from],to=g.players[o.to];items.push(`<button class="b4-n hot envoy" data-b4-offer="${o.id}" style="--civ:${esc(from?.color)}">${ic('envoy')}<span><strong>来使 · ${esc(from?.short||from?.name)}${o.to!==me?.id?' → '+esc(to?.short):''}</strong><small>${o.kind==='jointWar'?'联合战争会谈':'议和文书'} · 点击查看</small></span></button>`);}
  document.documentElement.classList.toggle('b4-has-notice',items.length>0);
  return `<header><button class="b4-feed-toggle" data-b4-feed title="通知">${ic('bell')}<span>通知</span>${items.length?`<b>${items.length}</b>`:''}</button></header>${chronicle(me,props)}<div class="b4-feed-body">${items.join('')}</div>`;}

/* ---------------- minimap search ---------------- */
const FEATURE_NAMES={forest:'森林',jungle:'雨林',marsh:'沼泽',reef:'珊瑚礁',oasis:'绿洲',geothermal:'地热裂缝',floodplain:'泛滥平原',hills:'丘陵',ice:'冰原'};
function onSearch(){const q=$('b4-mm-input').value.trim(),ul=$('b4-mm-results');if(!q){ul.innerHTML='';ul.hidden=true;return;}const g=S?.game;if(!g)return;const me=viewer(),out=[];
  for(const c of g.cities)if(matchesText(c.name,q))out.push({t:c.tile,n:c.name,s:'城市 · '+(g.players[c.owner]?.short||''),i:'house'});
  for(const u of g.units){const s=UNITS[u.type];if(!s)continue;if(matchesText(s.name,q))out.push({t:u.tile,u:u.id,n:s.name,s:(u.owner===me?.id?'己方':g.players[u.owner]?.short||'蛮族')+' 单位',i:s.domain==='sea'?'ship':s.domain==='air'?'plane':s.civilian?'hammer':'sword'});if(out.length>40)break;}
  const seen=new Map();for(const t of g.map.tiles){if(t.hidden)continue;const names=[t.village&&'部落村庄',t.ruin&&'古代遗迹',t.camp&&'蛮族营寨',t.resource&&RESOURCES[t.resource]?.name,t.feature&&(FEATURE_NAMES[t.feature]||t.feature),TERRAINS[t.terrain]?.name].filter(Boolean);const hit=names.find(n=>matchesText(n,q));if(hit){const key=hit;const count=(seen.get(key)||0)+1;seen.set(key,count);if(count<=6)out.push({t:t.id,n:hit,s:`格 ${t.q},${t.r}${t.owner!==null&&t.owner!==undefined&&g.players[t.owner]?' · '+g.players[t.owner].short:''}`,i:t.resource&&RESOURCES[t.resource]?.name===hit?'gem':'compass'});}if(out.length>60)break;}
  ul.hidden=!out.length;ul.innerHTML=out.slice(0,12).map(r=>`<li><button data-b4-tile="${r.t}" data-b4-pulse="1"${r.u!==undefined?` data-b4-unit="${r.u}"`:''}>${ic(r.i)}<span>${esc(r.n)}</span><small>${esc(r.s)}</small></button></li>`).join('')||'';}
// A search hit selects the found unit / city so the inspector shows it (public projection only).
function jump(tile,pulse,unit){UI().focusTile?.(tile);if(pulse){UI().selectTile?.(tile,unit);const p=$('b4-pulse');if(p){p.hidden=false;p.classList.remove('go');void p.offsetWidth;p.classList.add('go');clearTimeout(jump.t);jump.t=setTimeout(()=>{p.hidden=true;},1800);}}}

/* ---------------- codex: tech / civic map ---------------- */
function layout(civic){
  const viewport=$('b4-codex')?.querySelector('.b4-cx-body'),budget=Math.max(140,Math.floor(viewport?.clientHeight||innerHeight-180)-2);
  return progressionTreeLayout(civic?CIVICS:TECHS,ERAS,civic,budget,language()==='en'?336:228);
}
// r5 "Neo-Classical" tree: flat hairline nodes with four explicit states, quiet orthogonal links, era zones.
const ERA_EN=['ANCIENT','CLASSICAL','MEDIEVAL','RENAISSANCE','INDUSTRIAL','MODERN','ATOMIC','INFORMATION','FUTURE'],ROMAN=['I','II','III','IV','V','VI','VII','VIII','IX'];
const SV=(d,cls)=>`<svg class="b5g ${cls}" viewBox="0 0 16 16" aria-hidden="true" width="12" height="12">${d}</svg>`;
const G_CHECK=SV('<path d="M3.5 8.4l3 3 6-6.6"/>','ck'),G_LOCK=SV('<rect x="3.5" y="7.2" width="9" height="6.3" rx="1.2"/><path d="M5.6 7.2V5.3a2.4 2.4 0 0 1 4.8 0v1.9"/><path d="M8 9.6v1.6"/>','lk'),G_DOT=SV('<circle cx="8" cy="8" r="2.6"/>','dt');
const ST_LABEL={done:'已完成',cur:'研究中',avail:'可研究',locked:'未解锁'};
function nodeState(p,civic,k){const cat=civic?CIVICS:TECHS,done=new Set(civic?p.civics:p.techs),cur=civic?p.civic:p.research;return done.has(k)?'done':k===cur?'cur':cat[k].requires.every(r=>done.has(r))?'avail':'locked';}
function treeHtml(p,civic){const g=S.game,cat=civic?CIVICS:TECHS,L=layout(civic),done=new Set(civic?p.civics:p.techs),q=(codex?.q||'').trim(),plan=queueOf(p,civic),planIndex=new Map(plan.map((k,i)=>[k,i+2]));
  const current=civic?p.civic:p.research,links=L.links.map(l=>{const s=(done.has(l.to)?'done':done.has(l.from)?'open':'')+(l.to===current&&!done.has(l.to)?' cur':'');return `<path d="${l.d}" class="b5-route ${s}${l.long?' long':''}${l.backward?' backward':''}" data-f="${esc(l.from)}" data-t="${esc(l.to)}"/>`;}).join('');
  const ctl=control(p),cards=Object.entries(cat).map(([k,s])=>{const pos=L.pos[k],st=nodeState(p,civic,k),pr=st==='done'?null:progressOf(p,k,civic),u=unlocks(k,civic),
      condition=civic?s.inspiration:s.eureka,earned=(civic?p.inspirations:p.boosts)?.includes(k),planned=plan.at(-1)===k,match=!q||[s.name,s.description,condition,...u.map(x=>x.n)].some(v=>v&&matchesText(v,q));
    const pct=pr?Math.round(pr.pct):0,turns=pr?.turns?`<b>${pr.turns}</b> 周期`:pr?`<b>${Math.ceil(pr.cost)}</b>`:'';
    const meta=st==='done'?`${G_CHECK}<span>已完成</span>`:st==='cur'?`${G_DOT}<span>${pr?.turns>=1000?turns:'<b>'+pct+'%</b>'+(pr?.turns?' · '+pr.turns+' 周期':'')}</span>`:st==='avail'?`<span>${turns}</span>`:`${G_LOCK}<span>${turns}</span>`;
    const action=st==='done'||st==='cur'?ST_LABEL[st]:!ctl?'观战只读':planned?'已在研究路线中':st==='locked'?'规划研究路线':'开始研究';
    const buttons=researchNodeControls({name:s.name,action,blocked:!ctl||planned||st==='cur'||st==='done',step:planIndex.get(k),boostLabel:civic?'灵感':'尤里卡',condition,earned,complete:st==='done'});
    return `<div class="b5-node s-${st}${match?(q?' hit':''):' dim'}" style="left:${pos.x-MED}px;top:${pos.y}px" data-b4-item="${k}">${planIndex.has(k)?`<i class="b5-plan" aria-hidden="true">${planIndex.get(k)}</i>`:''}<i class="b5-ic" aria-hidden="true">${researchArt(k,ic(itemIcon(k)))}</i><span class="b5-name${s.name.length>=6?' long':''}" aria-hidden="true">${esc(s.name)}</span><span class="b5-st" aria-hidden="true">${meta}</span><span class="b5-unl" aria-hidden="true">${unlockRow(u)}</span>${st==='cur'||(pr&&pr.prog>0)?`<i class="b5-bar" aria-hidden="true"><em style="width:${pr.pct.toFixed(1)}%"></em></i>`:''}${buttons}</div>`;}).join('');
  const eras=L.eras.map((b,i)=>`<div class="b5-era ${i%2?'odd':'even'}" data-e="${b.e}" style="left:${b.x}px;width:${b.w}px"><em class="b5-era-big" aria-hidden="true">${esc((b.name||'').replace('时代',''))}</em><header><i>${ROMAN[b.e]||''}</i><b>${esc(b.name)}</b><small>${ERA_EN[b.e]||''} ERA</small></header></div>`).join('');
  const lanes=L.lanes.map((l,i)=>`<div class="b5-lane ${i%2?'odd':'even'}" style="top:${l.y}px;height:${l.h}px;width:${L.width}px"></div>`).join('');
  // lane labels live in a separate rail outside the scroll body (never covers cards); it follows scrollTop
  lastRail=`<div class="b5-rail-in" style="height:${L.height}px">${L.lanes.map((l,i)=>`<div class="b5-rl ${i%2?'odd':'even'}" style="top:${l.y}px;height:${l.h}px"><span>${esc(l.name)}</span></div>`).join('')}</div>`;lastEras=L.eras;
  lastStrip=`<div class="b4-cs-in" style="width:${L.width}px">${progressStrip(p,civic,L)}</div>`;
  return `<div class="b5-tree routed${L.compact?' compact':''}${L.cardH<46?' dense':''}${L.scrollVertically?' tall':''}" data-height-budget="${L.budget}" style="width:${L.width}px;height:${L.height}px;--tree-card-width:${L.cardW}px;--tree-card-height:${L.cardH}px">${eras}${lanes}<svg class="b5-links" aria-hidden="true" width="${L.width}" height="${L.height}" style="width:${L.width}px;height:${L.height}px" viewBox="0 0 ${L.width} ${L.height}"><defs><marker id="b5-arrow" viewBox="0 0 8 8" refX="7" refY="4" markerWidth="7" markerHeight="7" markerUnits="userSpaceOnUse" orient="auto"><path d="M1 1L7 4L1 7" fill="none" stroke="context-stroke" stroke-width="1.4" stroke-linecap="round" stroke-linejoin="round"/></marker></defs>${links}</svg>${cards}</div>`;}
let lastStrip='',lastRail='',lastEras=[];
// Order public completion counts within each era, without inferring a rival's current node.
function progressStrip(p,civic,L){const g=S.game,full=S.view<0,known=g.players.filter(o=>o.alive&&(full||o.id===p.id||p.met?.includes(o.id))),groups=new Map();
  const field=civic?'civics':'techs';
  known.sort((a,b)=>(b.publicProgress?.[field]??-1)-(a.publicProgress?.[field]??-1));
  for(const o of known){const era=o.era??0;if(!groups.has(era))groups.set(era,[]);groups.get(era).push(o);}
  const marks=[];
  for(const [era,list] of [...groups].sort((a,b)=>a[0]-b[0])){
    const band=L.eras.filter(x=>x.e<=era).pop()||L.eras[0];
    const counts=[...new Set(list.map(o=>o.publicProgress?.[field]))].reverse();
    const slots=Math.min(counts.length,Math.max(1,Math.floor((band.w-20)/104)));
    const piles=Array.from({length:slots},()=>[]);
    for(const o of list){
      const rank=counts.indexOf(o.publicProgress?.[field]);
      piles[Math.floor(rank*slots/counts.length)].push(o);
    }
    piles.forEach((pile,i)=>marks.push({era,list:pile,x:band.x+20+104*i}));
  }
  // r6b: ruled track with era segments aligned to the tree's era columns
  const myEra=p.era??0,segs=L.eras.map(b=>`<div class="b6-seg${b.e===myEra?' cur':''}" style="left:${b.x}px;width:${b.w}px"><span><i>${ROMAN[b.e]||''}</i>${esc((b.name||'').replace('时代',''))}</span></div>`).join('');
  const self=full?'所选':'你';
  const pins=marks.map(m=>{const me=m.list.some(o=>o.id===p.id),n=m.list.length,list=me?[m.list.find(o=>o.id===p.id),...m.list.filter(o=>o.id!==p.id)]:m.list;
    const rows=list.map(o=>{const summary=researchSummary(g,o,civic);return `<li class="${o.id===p.id?'me':''}" style="--civ:${esc(o.color)}">${portrait(o)}<span><b>${esc(o.name)}${o.id===p.id?` <em>（${self}）</em>`:''}</b><small>${esc(summary||ERAS[o.era??0]||'')}</small></span></li>`;}).join('');
    const faces=list.slice(0,3).map((o,i)=>`<i class="b6-f${o.id===p.id?' me':''}" style="--civ:${esc(o.color)};z-index:${4-i}">${portrait(o)}</i>`).join('');
    return `<div class="b4-pm b6 ${me?'me':''} ${n>1?'multi':''}" style="--pin-x:${m.x}px;left:var(--pin-x)" tabindex="0" aria-label="${esc(ERAS[m.era]||'')}：${n} 个文明${me?`（含${self}）`:''}"><span class="b6-plq">${faces}${n>3?`<b>+${n-3}</b>`:n>1?`<b>${n}</b>`:''}${me?`<em class="b6-you">${self}</em>`:''}</span><div class="b4-pm-pop" role="tooltip"><header><small>${ROMAN[m.era]||''} · ${esc(ERA_EN[m.era]||'')} ERA</small><strong>${esc(ERAS[m.era]||'')}</strong><span>${n} 个文明</span></header><ul>${rows}</ul></div></div>`;}).join('');
  return `<div class="b6-track" aria-hidden="true">${segs}</div>${pins}`;}
// Use the same catalogue, cost quote, and prerequisite route as the authoritative research order.
let treeTip=null;
function treeTooltip(key){
  const p=viewer(),civic=codexTab==='civic',cat=civic?CIVICS:TECHS,s=cat[key];
  if(!s||!p||!['tech','civic'].includes(codexTab))return '';
  const done=civic?p.civics:p.techs,st=nodeState(p,civic,key),complete=st==='done',pr=progressOf(p,key,civic),u=unlocks(key,civic),
    path=st==='locked'?researchPath(cat,done,key):[],bank=(civic?p.cultureBank:p.scienceBank)||0,rate=p.yields?.[civic?'culture':'science']||0;
  const remaining=path.reduce((sum,k)=>{const x=progressOf(p,k,civic);return sum+Math.max(0,x.cost-x.prog);},0)-bank;
  const plan=path.length?`全路线 ${path.length} 项${rate>0?' · 约 '+Math.max(1,Math.ceil(remaining/rate))+' 周期':''}`:'';
  return researchTipHtml({name:s.name,era:ERAS[s.era],status:ST_LABEL[st],boostLabel:civic?'灵感':'尤里卡',condition:civic?s.inspiration:s.eureka,earned:pr.boost,complete,
    expense:complete?(pr.prog?num(Math.ceil(pr.prog))+' · 已完成':'已完成'):`${num(Math.ceil(pr.cost))}${pr.turns?' · 本项约 '+pr.turns+' 周期':''}`,
    prerequisites:s.requires.map(r=>({name:cat[r].name,done:done?.includes(r)})),unlocks:u.filter(x=>x.k!=='effect').map(x=>x.n),effects:u.filter(x=>x.k==='effect').map(x=>x.n),
    plan,icon:researchArt(key,ic(itemIcon(key))),unitIcon:ic(civic?'lyre':'flask')});
}
function treeToken(){return [S?.game?.id,S?.view,viewer()?.id,codexTab].join(':');}

/* ---------------- codex: government ---------------- */
const supplyNames={auto:'自动',front:'前线优先',veterans:'精锐优先',oldest:'按服役顺序'};
let agendaDraft=null,strategyPending=false,agendaTick=0;
function agendaHtml(p){
  if(!Object.hasOwn(AGENDAS,p.doctrine))return '';
  const order=p.strategicStock?.order;
  return `<section class="b4-national" aria-label="国家议题">
    <div class="b4-national-line"><h3>国家议题</h3><span id="national-cooldown"></span>
      ${Object.hasOwn(supplyNames,order)?`<label>军需补给<select id="supply-order" title="先预留生产所需的资源，再为部队补给。自动模式优先供应出征部队。">${Object.entries(supplyNames).map(([key,name])=>`<option value="${key}" ${key===order?'selected':''}>${name}</option>`).join('')}</select></label>`:''}
    </div>
    <div class="b4-agendas" role="group" aria-label="议题选择">${Object.entries(AGENDAS).map(([key,a])=>`<button type="button" data-agenda-pick="${key}" aria-label="${esc(a.name+' · '+agendaEffect(key))}">${agendaIcon(a.icon,'b4-agenda-icon')}</button>`).join('')}</div>
    <div class="b4-national-line"><p id="national-description" aria-live="polite"></p><button type="button" id="national-apply" class="b4-btn gold" disabled>颁布议题</button></div></section>`;
}
function strategyAllowed(p){return p?.alive&&control(p)&&!S.game.winner&&!strategyPending&&Object.hasOwn(AGENDAS,p.doctrine);}
function agendaTime(p){
  const session=window.__civ?.session||S.session;
  const seconds=Math.max(0,Math.ceil((p.doctrineReadyAt||0)-(session.time||0)));
  return seconds?(session.mode==='turns'?Math.ceil(seconds/(session.period||20))+' 回合':seconds+' 秒'):'';
}
// Keep the policy deck, open select and keyboard focus intact as the session clock advances.
function syncAgenda(){
  clearTimeout(agendaTick);
  const p=viewer(),apply=$('national-apply');
  if(!p||!apply||codexTab!=='gov'||$('b4-codex').hidden)return;
  const current=agendaKey(p),wait=agendaTime(p),enabled=strategyAllowed(p);
  if(agendaDraft?.game!==S.game.id||agendaDraft?.player!==p.id||agendaDraft.current!==current)
    agendaDraft={game:S.game.id,player:p.id,current,key:current};
  const key=agendaDraft.key;
  const group=$('b4-codex').querySelector('.b4-agendas');
  const preview=()=>{
    const pick=group.querySelector(':hover[data-agenda-pick]')||group.querySelector(':focus-visible[data-agenda-pick]');
    const id=pick?.dataset.agendaPick||((key!==current||apply.matches(':hover,:focus-visible'))?key:null);
    set($('national-description'),id?`<strong>${id===current?'现行 · ':''}${AGENDAS[id].name}</strong>${esc(agendaEffect(id))}`:'');
  };
  for(const b of group.querySelectorAll('[data-agenda-pick]')){
    b.onpointerenter=b.onpointerleave=b.onfocus=preview;
    b.onblur=()=>queueMicrotask(preview);
    b.setAttribute('aria-current',String(b.dataset.agendaPick===current));
    b.disabled=!enabled;
    b.setAttribute('aria-pressed',String(b.dataset.agendaPick===key));
  }
  apply.onpointerenter=apply.onpointerleave=apply.onfocus=preview;
  apply.onblur=()=>queueMicrotask(preview);
  preview();
  set($('national-cooldown'),wait?'冷却 '+wait:'');
  apply.disabled=!enabled||key===current||!!wait;
  set(apply,key===current?'议题已生效':'颁布议题');
  const select=$('supply-order');
  if(select){
    select.disabled=!enabled;
    if(!strategyPending&&select.value!==p.strategicStock.order)select.value=p.strategicStock.order;
  }
  if(wait&&S.session.mode!=='turns')agendaTick=setTimeout(syncAgenda,500);
}
async function submitStrategy(order){
  const p=viewer(),key=agendaDraft?.key,change=order===undefined;
  if(!strategyAllowed(p)||codexTab!=='gov'||$('b4-codex').hidden)return syncAgenda();
  if(change?(!Object.hasOwn(AGENDAS,key)||key===p.doctrine||agendaTime(p)):
    (!p.strategicStock?.order||!Object.hasOwn(supplyNames,order)||order===p.strategicStock.order))return syncAgenda();
  // A supply change uses the live doctrine, never an uncommitted agenda preview.
  const payload=change?{doctrine:key,strategy:AGENDAS[key].strategy}:{doctrine:p.doctrine,strategy:p.strategy,supplyOrder:order};
  strategyPending=true;
  syncAgenda();
  try{
    const result=await UI().mutate('strategy',{player:p.id,...payload});
    if(result&&change)UI().toast?.('国家议题已改为「'+AGENDAS[key].name+'」。');
  }finally{
    strategyPending=false;
    syncAgenda();
  }
}
function govHtml(p){const g=S.game,ctl=control(p);if(!p.government||!Array.isArray(p.policies))return '<p class="b4-note">他国政体与政策卡属于私人情报。请切换至全知观战或本国视野。</p>';
  if(!govDraft||govDraft.pid!==p.id||govDraft.base!==p.government+'|'+p.policies.join(','))govDraft={pid:p.id,base:p.government+'|'+p.policies.join(','),gov:p.government,cards:[...p.policies]};
  const gov=govDraft.gov,asg=assignPolicyCards(g,p,govDraft.cards,gov),status=p.politics||{cost:0,governmentCost:0,free:false,governmentReadyTurn:g.turn},changed=gov!==p.government||asg.slots.map(s=>s.card).filter(Boolean).sort().join()!==[...p.policies].sort().join(),cost=gov===p.government?status.cost:status.governmentCost;
  govDraft.cards=asg.slots.map(s=>s.card).filter(Boolean);
  const types=Object.keys(POLICY_TYPES),slotsBy=t=>asg.slots.map((s,i)=>({...s,i})).filter(s=>s.type===t);
  const card=(k,extra='',cls='')=>{const s=POLICIES[k];return `<span class="b4-pc ${s.type} ${cls}" ${extra}><i>${ic(pictoId('policy',k)||(s.type==='military'?'sword':s.type==='diplomatic'?'scales':s.type==='wildcard'?'star':'coin'))}</i><strong>${esc(s.name)}</strong><small>${esc(s.description)}</small></span>`;};
  const govs=Object.entries(GOVERNMENTS).filter(([,s])=>!s.civic||p.civics.includes(s.civic));
  return `<div class="b4-gov-head"><div class="b4-govs">${govs.map(([k,s])=>`<button class="b4-govc ${k===gov?'sel':''} ${k===p.government?'cur':''}" data-b4-gov="${k}" ${k!==p.government&&g.turn<status.governmentReadyTurn?'aria-disabled="true"':''} title="${esc(s.description)}">${ic(pictoId('gov',k)||'flag')}<strong>${esc(s.name)}</strong><small>${types.map(t=>s.slotTypes?.[t]?`<i class="d ${t}">${s.slotTypes[t]}</i>`:'').join('')}</small></button>`).join('')}</div>
   <div class="b4-gov-sum"><p>${esc(GOVERNMENTS[gov]?.description||'')}${g.turn<status.governmentReadyTurn?` · 第 ${status.governmentReadyTurn} 周期可更换政体`:''}</p>${(()=>{const e=p.epoch;if(!e)return '';const lg=e.government?.legacy,parts=[];if(lg)parts.push(lg.earned?`传承「${esc(lg.name)}」已获得`:`传承「${esc(lg.name)}」${Math.min(e.government.periods,lg.periods)} / ${lg.periods} 周期`);if(e.combos?.length)parts.push('生效组合：'+e.combos.map(c=>'「'+esc(c.name)+'」').join(''));if(e.legacies?.length)parts.push('永久传承 '+e.legacies.length+' 项：'+e.legacies.map(x=>esc(x.name)).join('、'));if(e.buffs?.length)parts.push('状态：'+e.buffs.map(b=>esc(b.name)+' '+b.remaining+' 周期').join('、'));return parts.length?`<small class="an-epoch">${parts.join(' · ')}</small>`:'';})()}<span>${ctl?'国库 '+num(p.gold)+' 金币':'观战只读 · 接管后可调整'}</span><button class="b4-btn gold" data-b4-govapply ${!ctl||!changed||(!status.free&&p.gold<cost)?'disabled':''}>${status.free?'提交 · 本次免费':'提交 · '+cost+' 金币'}</button></div></div>
   ${agendaHtml(p)}
   <div class="b4-gov-body"><div class="b4-slots">${types.map(t=>{const ss=slotsBy(t);if(!ss.length)return '';return `<div class="b4-slotrow ${t}"><h4>${POLICY_TYPES[t]}</h4><div>${ss.map(s=>s.card?card(s.card,`data-b4-unslot="${s.card}" role="button" tabindex="0" title="点击取下"`):`<span class="b4-pc empty ${t}"><small>空槽</small></span>`).join('')}</div></div>`;}).join('')}</div>
   <div class="b4-library"><nav class="an-libf" aria-label="按类别筛选政策卡">${[['all','全部'],...types.map(t=>[t,POLICY_TYPES[t]])].map(([t,n])=>{const c=Object.values(POLICIES).filter(s=>(t==='all'||s.type===t)&&p.civics.includes(s.civic)).length;return `<button type="button" class="an-lf ${t}${govFilter===t?' on':''}" data-b4-libf="${t}" aria-pressed="${govFilter===t}" ${c?'':'disabled'}>${esc(n)}<small>${c}</small></button>`;}).join('')}</nav>${types.filter(t=>govFilter==='all'||govFilter===t).map(t=>{const ks=Object.entries(POLICIES).filter(([,s])=>s.type===t&&p.civics.includes(s.civic)).map(([k])=>k);if(!ks.length)return '';return `<h4 class="${t}">${POLICY_TYPES[t]}</h4><div class="b4-lib">${ks.map(k=>card(k,`data-b4-slot="${k}" role="button" tabindex="0" title="${govDraft.cards.includes(k)?'已装备 · 点击取下':'点击装备'}"`,govDraft.cards.includes(k)?'in':'')).join('')}</div>`;}).join('')}</div></div>`;}

// Scroll sync (rAF-throttled): strip follows scrollLeft, lane rail follows scrollTop, and the era emblem behind
// the viewport crossfades between the eras under the view centre with a slight parallax. Only opacity/transform
// of a handful of fixed elements are written; nothing is re-rendered.
let scrollRaf=0;const embState=new Map(),RM=matchMedia('(prefers-reduced-motion: reduce)');
function syncScroll(el,b,force){const sl=b.scrollLeft,st=b.scrollTop,i=el.querySelector('.b4-cs-in'),r=el.querySelector('.b5-rail-in');if(i)i.style.setProperty('--pan-x',sl+'px');if(r)r.style.transform=`translateY(${-st}px)`;
  const svgs=el.querySelectorAll('.b5-emb-i');if(!svgs.length||!lastEras.length)return;const cx=sl+b.clientWidth*.5,F=Math.max(160,b.clientWidth*.22);
  if(force)embState.clear();
  // Annals: the era under the view centre is the dominant plate and never drops below .72, so while the next drawing is
  // still being revealed the previous one stays on the page (CSS eases opacity); plates near the dominant keep their ink.
  const ws=lastEras.map(band=>{const inside=Math.min(cx-band.x,band.x+band.w-cx);return Math.max(0,Math.min(1,.5+inside/F));}),dom=ws.indexOf(Math.max(...ws));
  lastEras.forEach((band,k)=>{const sv=svgs[k];if(!sv)return;const w=k===dom?Math.max(ws[k],.72):ws[k]*.8,dx=RM.matches?0:(band.x+band.w/2-cx)*.06;
    if((ws[k]>0||k===dom)&&!sv.classList.contains('an-drawn'))sv.classList.add('an-drawn');else if(ws[k]===0&&Math.abs(k-dom)>1&&sv.classList.contains('an-drawn'))sv.classList.remove('an-drawn');
    const key=w.toFixed(3)+'|'+dx.toFixed(1),prev=embState.get(sv);if(prev===key)return;embState.set(sv,key);sv.style.opacity=w.toFixed(3);sv.style.transform=`translate3d(${dx.toFixed(1)}px,0,0)`;});}
// R4: narrow viewports collapse the legend into a <details>; repaint when crossing the breakpoint (event-driven, not per frame).
const NARROW=matchMedia('(max-width:1140px)');NARROW.addEventListener?.('change',()=>{const el=document.getElementById('b4-codex');if(el&&!el.hidden&&el.querySelector('.b4-cx-headwrap'))codexPaint(viewer());});
let treeResizeObserver=null;
function treeWheel(e){const el=$('b4-codex'),b=el?.querySelector('.b4-cx-body');
  if(!on||el.hidden||e.ctrlKey||!['tech','civic'].includes(codexTab)||e.target.closest('.b4-pm-pop,#b5-node-tip')||!e.target.closest('.b5-mid,.b4-civstrip'))return;
  if(b.scrollHeight>b.clientHeight+2&&Math.abs(e.deltaY)>Math.abs(e.deltaX)&&!e.shiftKey)return;
  const delta=Math.abs(e.deltaX)>Math.abs(e.deltaY)?e.deltaX:e.deltaY;if(!delta)return;
  e.preventDefault();b.scrollLeft+=delta*(e.deltaMode===1?32:e.deltaMode===2?b.clientWidth:1);}
function fitTree(b){
  const tree=b.querySelector('.b5-tree');
  if(tree&&+tree.dataset.heightBudget!==Math.max(140,Math.floor(b.clientHeight)-2))codexPaint(viewer());
}
function codexPaint(p){const el=$('b4-codex');if(!el||el.hidden||!p)return;const civicTab=codexTab==='civic'||codexTab==='gov',gpTab=codexTab.startsWith('gp');
  const head=`<header class="b4-cx-head"><small>${codexTab==='tech'?'THE PURSUIT OF KNOWLEDGE':codexTab==='civic'?'THE CIVIC TRADITION':gpTab?'THE PANTHEON OF GREAT MINDS':'THE CHARTER OF GOVERNMENT'}</small><h2>${codexTab==='tech'?'科技树':codexTab==='civic'?'市政树':gpTab?'伟人':'政体与政策'}</h2>${gpTab?`<div class="b4-tabs"><button data-b4-tab="gp" class="${codexTab==='gp'?'on':''}">${ic('star')}伟人</button><button data-b4-tab="gphist" class="${codexTab==='gphist'?'on':''}">${ic('book')}先前招募记录</button><button data-b4-tab="gpover" class="${codexTab==='gpover'?'on':''}">${ic('scales')}概览</button><button data-open-cabinet>${ic('column')}珍奇柜</button></div>`:''}${civicTab?`<div class="b4-tabs"><button data-b4-tab="civic" class="${codexTab==='civic'?'on':''}">${ic('lyre')}市政树</button><button data-b4-tab="gov" class="${codexTab==='gov'?'on':''}">${ic('card')}政体与政策</button></div>`:''}${codexTab==='tech'||codexTab==='civic'?`<label class="b4-find">${ic('search')}<input id="b4-find" value="${esc(codex?.q||'')}" placeholder="查找名称或解锁内容" aria-label="查找"></label><details class="b4-keyd"${NARROW.matches?'':' open'}><summary>图例</summary><span class="b4-key"><i class="s-done"></i>已完成<i class="s-avail"></i>可研究<i class="s-cur"></i>研究中<i class="s-locked"></i>未解锁</span></details>`:''}<button class="b4-x" data-b4-close aria-label="关闭">${ic('menu')}</button></header>`;
  const body=gpTab?gpHtml(S,p,codexTab,control(p),portrait):codexTab==='gov'?govHtml(p):treeHtml(p,codexTab==='civic');
  let h=el.querySelector('.b4-cx-headwrap'),b=el.querySelector('.b4-cx-body');if(!h){el.innerHTML='<div class="b4-cx-headwrap"></div><div class="b5-mid"><div class="b5-emb" aria-hidden="true"></div><div class="b5-rail" aria-hidden="true"><header>行位</header><div class="b5-rail-clip"></div></div><div class="b4-cx-body" tabindex="0"></div></div><div class="b4-civstrip" aria-label="列国进度"><small><b>列国进度</b><i>仅已相遇</i></small><div class="b4-cs-clip"></div></div>';h=el.querySelector('.b4-cx-headwrap');b=el.querySelector('.b4-cx-body');treeTip=researchNodeTooltip(el,treeTooltip);
    // the strip lives outside the scroll body (so it never covers cards) and follows its horizontal scroll
    b.addEventListener('scroll',()=>{if(!scrollRaf)scrollRaf=requestAnimationFrame(()=>{scrollRaf=0;syncScroll(el,b);});},{passive:true});
    el.addEventListener('wheel',treeWheel,{passive:false});treeResizeObserver?.disconnect();treeResizeObserver=new ResizeObserver(()=>{
      if(on&&!el.hidden&&['tech','civic'].includes(codexTab))fitTree(b);
    });treeResizeObserver.observe(b);}
  const active=document.activeElement?.id==='b4-find';if(!active)set(h,head);const tree=codexTab==='tech'||codexTab==='civic',cs=el.querySelector('.b4-civstrip'),focus=tree&&b.dataset.h!==body?treeTip?.capture():null;set(b,body);cs.hidden=!tree;const mid=el.querySelector('.b5-mid');mid.classList.toggle('is-tree',tree);
  if(tree){set(cs.querySelector('.b4-cs-clip'),lastStrip);set(el.querySelector('.b5-rail-clip'),lastRail);set(el.querySelector('.b5-emb'),lastEras.map(b=>`<i class="b5-emb-i an-sketchbg" data-e="${b.e}" aria-hidden="true" style="opacity:0;--sk:url(/assets/ui/annals/sketch-${codexTab==='civic'?'civic':'tech'}-${b.e+1}.webp)"></i>`).join(''));syncScroll(el,b,true);
  }
  treeTip?.sync(treeToken(),focus);
  if(codexTab==='gov')syncAgenda();
}
let codexOpener=null;
export function openCodex(tab){
  const el=$('b4-codex');if(!el)return;
  if(el.hidden||codexTab!==tab)void window.__civ?.audio?.accent?.(tab==='gp'?'desk-glass':'desk-scroll');
  if(el.hidden)codexOpener=document.activeElement;
  treeTip?.dismiss();codexTab=tab;codex={q:''};govDraft=null;el.hidden=false;document.documentElement.classList.add('b4-codex-open');el.dataset.tab=tab;
  const h=el.querySelector('.b4-cx-headwrap');if(h)h.dataset.h='';
  codexPaint(viewer());
  if(!el.contains(document.activeElement))el.querySelector('[data-b4-close]')?.focus({preventScroll:true});
  if(tab==='tech'||tab==='civic')requestAnimationFrame(()=>{
    if(el.hidden||tab!==codexTab)return;
    // Measure the final header height before centering, especially on short landscape screens.
    const b=el.querySelector('.b4-cx-body');
    fitTree(b);
    const cur=b.querySelector('.b5-node.s-cur')||b.querySelector('.b5-node.s-avail');
    cur?.scrollIntoView({block:'center',inline:'center',behavior:'instant'});
    if(b.scrollLeft<4*MED)b.scrollLeft=0;
  });
}
function closeCodex(){
  clearTimeout(agendaTick);agendaDraft=null;
  const el=$('b4-codex');if(!el||el.hidden)return;treeTip?.dismiss();el.hidden=true;void window.__civ?.audio?.accent?.('desk-latch');
  document.documentElement.classList.remove('b4-codex-open');window.__civ?.renderer?.markCameraDirty?.();
  const opener=codexOpener;codexOpener=null;opener?.focus({preventScroll:true});
}

/* ---------------- ages dialog ---------------- */
const AGE_IC={g_inquiry:'flask',g_monument:'column',g_pax:'scales',g_valor:'swords',g_caravan:'coin',g_abundance:'wheat',n_steady:'gear',n_scholar:'book',n_patron:'lyre',n_treasury:'coin',n_garrison:'shield',d_isolation:'hammer',d_warlords:'sword',d_monastic:'temple',d_hoard:'gem',d_resolve:'shield'};
const MOMENT={eraFirst:'世界首个进入新时代',era:'进入新时代',tech:'世界首个完成科技',civic:'世界首个完成市政',city:'建立城市',wonder:'奇观落成',greatperson:'招募伟人',religion:'创立宗教',conquest:'征服城市',alliance:'结成同盟',space:'太空计划',dedication:'献礼目标达成',natural:'发现自然奇观',village:'访问部落村庄',ruin:'探索遗迹',camp:'清除蛮族营寨',voyage:'首次完成环球航行'};
const momentText=m=>{if(m.key==='heritage')return '历史传承 · '+m.text;if(m.key==='dedication')return '献礼目标达成'+(m.text?' · '+String(m.text):'');const name=m.key==='tech'?TECHS[m.text]?.name||m.text:m.key==='civic'?CIVICS[m.text]?.name||m.text:m.key==='wonder'?WONDERS[m.text.replace('奇观落成：','')]?.name||m.text.replace(/^奇观落成：/,''):m.key==='eraFirst'||m.key==='era'?ERAS[+m.text]||m.text:m.key==='alliance'?S.game.players[+m.text]?.short||m.text:null;return (MOMENT[m.key]||m.key)+(name?' · '+name:m.key==='city'||m.key==='conquest'||m.key==='greatperson'?' · '+m.text.replace(/^建立 /,''):m.key==='natural'?' · '+m.text.replace(/^发现自然奇观：/,''):'');};
const AG_MARK={target:'<svg class="ag-g" viewBox="0 0 16 16" aria-hidden="true"><circle cx="8" cy="8" r="6.2"/><circle cx="8" cy="8" r="3.4"/><circle cx="8" cy="8" r=".9" fill="currentColor"/></svg>',
 condition:'<svg class="ag-g" viewBox="0 0 16 16" aria-hidden="true"><path d="M6.6 9.4l2.8-2.8M5.4 7.6l-1.6 1.6a2.3 2.3 0 0 0 3.2 3.2l1.6-1.6M10.6 8.4l1.6-1.6a2.3 2.3 0 0 0-3.2-3.2L7.4 5.2"/></svg>',
 cost:'<svg class="ag-g" viewBox="0 0 16 16" aria-hidden="true"><path d="M8 2.5v11M4 13.5h8M2.5 5.5h11M4.5 5.5L2.6 10h3.8zM11.5 5.5L9.6 10h3.8z"/></svg>'};
const AG_MARK_T='<svg class="ag-g" viewBox="0 0 16 16" aria-hidden="true"><circle cx="8" cy="8" r="6.2"/><circle cx="8" cy="8" r="3.4"/><circle cx="8" cy="8" r=".9" fill="currentColor"/></svg>';
function agCard(c,i,t,m){const on=agePick.includes(c.key),tier=c.tier||t,art=AGE_ART[c.artKey],sem=c.semantic||m.semantic,did='ag-d-'+i,eN=e=>String(ERAS[e]??e).replace(/时代$/,''),sub=c.themeLabel&&c.themeLabel!==c.name?c.themeLabel:String(AGE_TIERS[tier]?.name||'').replace(/时代$/,'')+(c.eraMin!=null?' · '+eN(c.eraMin)+(c.eraMax!=null&&c.eraMax!==c.eraMin?'–'+eN(c.eraMax):''):'');
  return `<button type="button" class="b4-bonus ag-card ${esc(tier)} ${on?'on':''}" data-b4-bonus="${esc(c.key)}" aria-pressed="${on}" aria-describedby="${did}">
<span class="ag-art" aria-hidden="true">${art?`<svg viewBox="${AGE_ART_VIEWBOX}" fill="none" stroke="currentColor" stroke-linecap="round" stroke-linejoin="round">${art}</svg>`:`<i>${ic(AGE_IC[c.key]||'star')}</i>`}<span class="ag-check"><svg viewBox="0 0 16 16"><path d="M3.5 8.5l3 3 6-7"/></svg></span></span>
<span class="ag-theme">${esc(sub)}</span><strong>${esc(c.name)}</strong><span class="ag-sum">${esc(c.summary)}</span>${c.objective?`<span class="ag-obj" title="${esc(c.objective.label)}">${AG_MARK_T}<span>${esc(c.objective.label)}</span>${c.objective.cap?`<u aria-label="上限 ${c.objective.cap} 本期时代分">${Array.from({length:Math.min(12,c.objective.cap)},()=>'<i></i>').join('')}</u>`:''}</span>`:''}
<span class="ag-tags">${c.tags.map(x=>`<i>${esc(tagLabel(x))}</i>`).join('')}<b class="ag-mark m-${sem}" title="${esc(m.semanticLabel)}">${AG_MARK[sem]}${esc(c.mark||(sem==='target'?'本期时代分':sem==='cost'?'代价':'条件'))}</b></span>
<span class="ag-more" id="${did}" role="tooltip"><b>${esc(c.name)}</b>${esc(c.description)}${c.eraMin!=null?`<small>适用：${esc(ERAS[c.eraMin]||c.eraMin)}${c.eraMax!=null&&c.eraMax!==c.eraMin?' – '+esc(ERAS[c.eraMax]||c.eraMax):''}</small>`:''}</span></button>`;}
// test/preview only: renders arbitrary card keys with the production card markup (no state, no actions)
export function ages2CardSheet(keys){const keep=agePick;agePick=[];try{return keys.map((k,i)=>{const c=ageChoiceModel({age:{pending:{tier:'normal',count:1,options:[k]}}},AGE_BONUSES,AGE_TIERS).cards[0];return c?agCard(c,100+i,c.tier||'normal',{semantic:c.semantic,semanticLabel:''}):'';}).join('');}finally{agePick=keep;}}
let agePick=[],ageSound;
const offerKey=me=>[S.game.id,me.id,me.age?.pending?.index].join(':');
const historyKey=me=>[S.game.id,me.id,S.game.turn,me.era,me.age?.tier,me.age?.score,me.age?.pending?.index,me.age?.bonuses?.join(),language()].join('/');
function stopAgeSound(){
  ageSound?.abort();
  ageSound=null;
}
async function playAgeSound(d,cue){
  stopAgeSound();
  const audio=window.__civ?.audio;
  if(!audio||audio.hidden||audio.preferences?.muted||!audio.preferences?.effects)return;
  ageSound=new AbortController();
  const {signal}=ageSound;
  await audio.unlock();
  if(signal.aborted||!d.open)return;
  await audio.play(cue,{ui:true,signal});
}
function cardPainting(key,era,position){
  const b=AGE_BONUSES[key],file=dedicationPainting(b,era);
  const number=`<i aria-hidden="true">${['Ⅰ','Ⅱ','Ⅲ','Ⅳ'][position]}</i>`;
  if(file)return `<span class="era-paint portrait" style="background-image:url('/assets/ui/eras/${file}')">${number}</span>`;
  const atlas=Number.isInteger(b.artEra)?b.artEra:era,slot=b.slot??position;
  return `<span class="era-paint" style="background-image:url('/assets/ui/eras/${atlas}.webp');background-position:${slot%2?100:0}% ${slot>1?100:0}%;--crop:${slot>1?92:8}%">${number}</span>`;
}
function ageDialog(me,mode){
  const d=$('b4-age');if(!d)return;
  const g=S.game,a=me.age,A=g.ages;
  const prior=d.open&&d.classList.contains('t-hist');
  d.dataset.historyKey=historyKey(me);
  let cue;
  if(mode==='pick'&&a.pending){
    const m=ageChoiceModel(me,AGE_BONUSES,AGE_TIERS),t=m.tier,keys=m.cards.map(c=>c.key);
    const deal=offerKey(me);
    const replay=!d.open||prior||d.dataset.deal!==deal;
    if(replay)cue='era-deal';
    agePick=d.dataset.deal===deal?agePick.filter(k=>keys.includes(k)):[];
    const era=m.era??me.era??0,err=selectionError(m,agePick);
    d.dataset.deal=deal;
    d.className='ag2 era-stage t-'+t+(replay?' is-dealing':'');d.dataset.era=era;
    d.setAttribute('aria-label',m.tierName);
    const cards=m.cards.map((c,i)=>{
      const active=agePick.includes(c.key),rule=AGE_BONUSES[c.key];
      return `<button type="button" class="era-card ${active?'on':''}" data-b4-bonus="${esc(c.key)}" aria-pressed="${active}" style="--i:${i};--turn:${[-3,-1,1,3][i]}deg;--rise:${i===0||i===3?11:0}px">
        ${cardPainting(c.key,era,i)}
        <strong>${esc(c.name)}</strong>
        <span class="era-detail">${rule.gain?`${esc(rule.gain)}<span class="era-cost">${esc(rule.cost)}</span>`:esc(c.description)}</span>
        <span class="era-seal">${esc(c.tags.map(tagLabel).join(' · ')||m.semanticLabel)}</span>
        <span class="era-check" aria-hidden="true">✓</span>
      </button>`;
    }).join('');
    d.innerHTML=`<section class="era-layout era-hand">
      <header><h2>${esc(m.tierName)}</h2>
      <div class="era-picked" aria-live="polite"><span>${agePick.length} / ${m.count}</span>${Array.from({length:m.count},(_,i)=>`<i class="${i<agePick.length?'filled':''}"></i>`).join('')}</div></header>
      <div class="era-cards" role="group" aria-label="时代献礼候选">${cards}</div>
      <footer><button class="era-action later" data-b4-agelater>稍后（${Math.max(0,m.deadline-g.turn)}）</button><button class="era-action confirm" data-b4-ageconfirm ${err||!control(me)?'disabled':''}>确认献礼</button></footer>
    </section>`;
  }else{
    const hist=[{index:A.index,tier:a.tier,score:a.score,moments:a.moments,current:true},...(a.history||[]).slice().reverse()];
    const era=me.era??a.pending?.era??0;
    const showMotion=!prior||(Number(d.dataset.era)>=4)!==(era>=4);
    const score=a.score??0,th=A.thresholds;
    d.className='era-stage t-hist t-'+a.tier;d.dataset.era=era;
    d.setAttribute('aria-label',AGE_TIERS[a.tier].name+' · '+ERAS[era]);
    const record=`<aside class="era-ledger">
      <div class="era-score"><b>${score}</b> / ${th.golden} 时代分</div>
      <div class="era-track" style="--floor:${100*th.dark/th.golden}%;--filled:${Math.min(100,100*score/th.golden)}%"><i></i></div>
      <div class="era-targets"><span>普通 ${th.dark}</span><span>${a.tier==='dark'?'英雄':'黄金'} ${th.golden}</span></div>
      ${(a.bonuses||[]).map(k=>`<div class="era-effect"><strong>${esc(AGE_BONUSES[k]?.name||k)}</strong>${esc(AGE_BONUSES[k]?.description||'')}</div>`).join('')}
      ${agObjPanel(me)}
    </aside>
    <section class="era-histories"><h3>时代史册 · ${esc(me.name)}</h3>
    <ol class="b4-timeline">${hist.map(h=>`<li class="t-${h.tier} ${h.current?'cur':''}"><strong>第 ${h.index+1} 时代 · ${esc(AGE_TIERS[h.tier]?.name)}</strong> <b>${h.score??'—'} 分</b><ul>${(h.moments||[]).map(m=>`<li><em>+${m.points}</em>${esc(momentText(m))}</li>`).join('')||'<li class="none">暂无历史时刻</li>'}</ul></li>`).join('')}</ol></section>`;
    const html=`<section class="era-layout era-log">
      <header><div class="era-chapter">${ERAS[era]}</div><h2>${AGE_TIERS[a.tier].name}</h2></header>
      ${eraClock(g,era)}${record}
      <footer>${a.pending&&control(me)?'<button class="era-action confirm" data-b4-ageopen>选择献礼</button>':''}<button class="era-action later" data-b4-ageclose>合上史册</button></footer>
    </section>`;
    if(showMotion)d.innerHTML=html;
    else{
      // Preserve the live plate and its local animation clock across economy ticks.
      const update=document.createElement('template');update.innerHTML=html;
      const find=selector=>update.content.querySelector(selector);
      const scroll=d.querySelector('.b4-timeline').scrollTop;
      for(const selector of ['.era-chapter','h2','.ec-pointer','.b4-age-countdown','.era-ledger','.era-histories','footer'])
        d.querySelector(selector).replaceWith(find(selector));
      for(const attr of ['aria-label','aria-valuenow'])d.querySelector('.era-dial').setAttribute(attr,find('.era-dial').getAttribute(attr));
      d.querySelector('.b4-timeline').scrollTop=scroll;
    }
    if(showMotion)cue=era>=4?'era-gears':'era-stars';
  }
  if(!d.open)d.showModal();
  if(cue)void playAgeSound(d,cue);
}
/* ---------------- events ---------------- */
// A click makes one explicit choice: ready research starts now, locked research uses the normal queue.
const pendingResearch=new Set();
async function pickTreeNode(node){
  if(!codex||!['tech','civic'].includes(codexTab))return;
  const p=viewer(),civic=codexTab==='civic',cat=civic?CIVICS:TECHS,key=node.dataset.b4Item;
  if(!p||!Object.hasOwn(cat,key)||!control(p))return;
  const state=nodeState(p,civic,key),token=treeToken();
  if(state==='done'||state==='cur'||queueOf(p,civic).at(-1)===key||pendingResearch.has(token))return;
  pendingResearch.add(token);
  try{await UI().act?.({type:civic?'civic':'research',item:key},p.id);}finally{pendingResearch.delete(token);codexPaint(viewer());}
}
function onOpenPanel(e){
  if(!on||!S?.game)return;
  const name=e.detail?.name,tab=e.detail?.archive?null:{tech:'tech',civic:'civic',greatpeople:'gp'}[name],me=viewer();
  // Shared pages must also dismiss the codex instead of leaving it behind a modal.
  closeCodex();$('b4-age')?.close();
  if(!tab&&!(name==='age'&&me?.age))return;
  e.preventDefault();UI().closeModal?.();build();
  if(tab)openCodex(tab);else ageDialog(me,me.age.pending&&control(me)?'pick':'hist');
}
async function onClick(e){const t=e.target;
  // A refresh may replace the pressed portrait before the browser dispatches click.
  if(consumeWatchClick&&e.detail>0){consumeWatchClick=false;e.preventDefault();e.stopImmediatePropagation();return;}
  if(t.closest('[data-watch-return]')){e.preventDefault();UI().watchLeader(-1);return;}
  const modelError=t.closest?.('.b4-model-error');if(modelError){e.preventDefault();e.stopPropagation();document.dispatchEvent(new CustomEvent('hex:model-observe',{detail:{seat:Number(modelError.closest('[data-b4-leader]').dataset.b4Leader)}}));return;}
  const seal=t.closest('#b4-codex .b5-node-info');if(seal){treeTip?.toggle(seal);return;}
  if(t.closest('#b5-node-tip'))return;
  treeTip?.dismiss();
  const close=t.closest('[data-b4-close]');if(close){closeCodex();return;}
  const rm=t.closest('[data-research-modal]');if(rm){e.preventDefault();e.stopPropagation();UI().openModal?.(rm.dataset.researchModal);return;}
  const cx=t.closest('[data-b4-codex]');if(cx){e.preventDefault();e.stopPropagation();UI().openModal?.(cx.dataset.b4Codex==='gp'?'greatpeople':cx.dataset.b4Codex);return;}
  if(t.closest('[data-open-cabinet]')){closeCodex();UI().openModal('greatpeople',{archive:true,cabinet:true});return;}
  const tab=t.closest('[data-b4-tab]');if(tab){if(codexTab!==tab.dataset.b4Tab)void window.__civ?.audio?.accent?.('desk-scroll');codexTab=tab.dataset.b4Tab;$('b4-codex').dataset.tab=codexTab;govDraft=null;codexPaint(viewer());return;}
  const node=t.closest(RESEARCH_NODE);if(node&&node.closest('#b4-codex')){await pickTreeNode(node);return;}
  const pick=t.closest('#b4-codex [data-agenda-pick]');
  if(pick){if(agendaDraft&&strategyAllowed(viewer())){agendaDraft.key=pick.dataset.agendaPick;syncAgenda();}return;}
  if(t.closest('#b4-codex #national-apply')){await submitStrategy();return;}
  const lf=t.closest('[data-b4-libf]');if(lf){govFilter=lf.dataset.b4Libf;codexPaint(viewer());return;}
  const gv=t.closest('[data-b4-gov]');if(gv){if(gv.getAttribute('aria-disabled')==='true')return;govDraft.gov=gv.dataset.b4Gov;codexPaint(viewer());return;}
  const sl=t.closest('[data-b4-slot]');if(sl){const k=sl.dataset.b4Slot,p=viewer();if(!control(p))return;if(govDraft.cards.includes(k))govDraft.cards=govDraft.cards.filter(x=>x!==k);else{const next=[...govDraft.cards,k],asg=assignPolicyCards(S.game,p,next,govDraft.gov);if(!asg.remaining.length)govDraft.cards=next;else UI().toast?.('没有可容纳此卡的空槽。',true);}codexPaint(p);return;}
  const us=t.closest('[data-b4-unslot]');if(us){if(!control(viewer()))return;govDraft.cards=govDraft.cards.filter(x=>x!==us.dataset.b4Unslot);codexPaint(viewer());return;}
  const ap=t.closest('[data-b4-govapply]');if(ap){const p=viewer(),st=p.politics||{};ap.disabled=true;const gov=govDraft.gov;try{await UI().act?.({type:gov===p.government?'policies':'government',...(gov!==p.government?{item:gov}:{}),items:govDraft.cards.slice(),expectedCost:gov===p.government?st.cost:st.governmentCost},p.id);}finally{govDraft=null;codexPaint(viewer());}return;}
  const gpb=t.closest('[data-b4-gp]');if(gpb){const me=viewer();if(!me||gpb.disabled)return;gpb.disabled=true;try{await gpAct(UI,me,gpb.dataset.b4Gp,gpb.dataset.k);}finally{if(gpb.isConnected)gpb.disabled=false;}return;}
  const leader=t.closest('[data-b4-leader]');if(leader){e.preventDefault();UI().openLeader?.(+leader.dataset.b4Leader);return;}
  const md=t.closest('[data-b4-modal]');if(md){if(!$('b4-codex')?.hidden)closeCodex();UI().openModal?.(md.dataset.b4Modal,md.dataset.b4Archive?{archive:true}:undefined);return;}
  const tk=t.closest('[data-b4-tracker]');if(tk){trackerOpen=!trackerOpen;try{localStorage.setItem('hex.uiB.tracker',trackerOpen?'1':'0');}catch{}paint(S,true);return;}
  const fd=t.closest('[data-b4-feed]');if(fd){feedOpen=!feedOpen;document.documentElement.classList.toggle('b4-feed-collapsed',!feedOpen);try{localStorage.setItem('hex.uiB.feed',feedOpen?'1':'0');}catch{}return;}
  const ch=t.closest('[data-b4-chron]');if(ch){chronicleOpen=!chronicleOpen;paint(S,true);return;}
  const of=t.closest('[data-b4-offer]');if(of){UI().openOffer?.(+of.dataset.b4Offer);return;}
  const tl=t.closest('[data-b4-tile]');if(tl){jump(+tl.dataset.b4Tile,!!tl.dataset.b4Pulse,tl.dataset.b4Unit!==undefined?+tl.dataset.b4Unit:undefined);if(tl.dataset.b4Pulse){$('b4-mm-results').hidden=true;$('b4-mm-input').blur();}return;}
  const mm=t.closest('[data-b4-mainmenu]');if(mm){e.preventDefault();e.stopPropagation();const d=$('b4-mainmenu-dlg'),connected=!!S?.session?.role,canEnvSave=connected&&!!sessionStorage.getItem('hex-civ-host');d.querySelector('.b4-dlg-msg').textContent='';d.querySelector('.b4-dlg>p').textContent=canEnvSave?'隔离对局将继续运行；快速保存会将当前进度写入本地存档，供后续桌面载入。':connected?'对局将继续运行；可在菜单中调整界面与声音。':'对局将暂停。快速保存会写入一个新的手动存档，不覆盖自动存档。';d.querySelector('[data-b4-menu="save"]').disabled=connected&&!canEnvSave;d.showModal();return;}
  const mo=t.closest('[data-b4-menu]');if(mo){const d=$('b4-mainmenu-dlg'),msg=d.querySelector('.b4-dlg-msg'),k=mo.dataset.b4Menu;if(k==='back'){d.close();return;}
    if(k==='save'){d.querySelectorAll('button').forEach(b=>b.disabled=true);msg.textContent='正在快速保存…';try{const isEnv=!!S?.session?.role;if(isEnv&&!sessionStorage.getItem('hex-civ-host'))throw new Error('仅主机操作者可保存独立对局。');const r=isEnv?await UI().api('lobby/save-local',{match_id:S.session.match_id,label:'快速保存'}):await UI().api('save',{label:`快速保存 · 第 ${S.game.turn} 周期`});if(r?.unsaved){msg.textContent=`已保存第 ${r.turn} 回合，仍有未保存的新进度。`;return;}msg.textContent='已保存：'+(r?.file||'');d.close();await UI().showStartMenu?.();}catch(err){msg.textContent='保存失败：'+err.message;}finally{d.querySelectorAll('button').forEach(b=>b.disabled=false);}return;}
    if(k==='leave'){d.close();await UI().showStartMenu?.();return;}}
  const ah=t.closest('[data-b4-agehist]');if(ah){const me=viewer();if(me?.age)ageDialog(me,'hist');return;}
  const ao=t.closest('[data-b4-ageopen]');if(ao){const me=viewer();if(me)ageDialog(me,'pick');return;}
  const bn=t.closest('[data-b4-bonus]');if(bn){const me=viewer(),pd=me?.age?.pending;if(!pd)return;const k=bn.dataset.b4Bonus;agePick=agePick.includes(k)?agePick.filter(x=>x!==k):pd.count===1?[k]:[...agePick,k].slice(-pd.count);ageDialog(me,'pick');$('b4-age')?.querySelector(`[data-b4-bonus="${CSS.escape(k)}"]`)?.focus({preventScroll:true});return;}
  const ac=t.closest('[data-b4-ageconfirm]');if(ac){const me=viewer();ac.disabled=true;try{await UI().act?.({type:'ageBonus',items:agePick.slice()},me.id);agePick=[];$('b4-age').close();}catch{ac.disabled=false;}return;}
  const al=t.closest('[data-b4-agelater]');if(al){const me=viewer();ageDismissed.add(offerKey(me));$('b4-age').close();return;}
  if(t.closest('[data-b4-ageclose]')){$('b4-age').close();return;}
  if(!t.closest('#b4-mmsearch'))$('b4-mm-results')&&($('b4-mm-results').hidden=true);
}
function onInput(e){if(e.target.id==='b4-find'){treeTip?.dismiss();codex.q=e.target.value;const b=$('b4-codex').querySelector('.b4-cx-body');const p=viewer();set(b,treeHtml(p,codexTab==='civic'));const hit=b.querySelector('.b5-node.hit');hit?.scrollIntoView({block:'nearest',inline:'center',behavior:'smooth'});}}
function onKey(e){
  const el=$('b4-codex');if(!el||el.hidden)return;
  // This overlay is not a native <dialog>. Keep the world's Tab/Shift+Enter shortcuts
  // from intercepting normal keyboard navigation or ending a turn from a tree control.
  if(el.contains(e.target))e.stopPropagation();
  if(e.key==='Escape'){e.stopPropagation();e.preventDefault();if(!treeTip?.dismiss())closeCodex();}
  else if(e.key==='Enter'&&e.target.id==='b4-find'){
    const first=el.querySelector('.b5-node.hit .b5-node-pick');if(first){e.preventDefault();first.focus();}
  }
}
// Hover preview: light up only the hovered card's direct connectors (class toggles, no re-render).
const TIP_SRC={effect:RESEARCH_EFFECTS,project:PROJECTS,unit:UNITS,building:BUILDINGS,wonder:WONDERS,imp:IMPROVEMENTS,policy:POLICIES,gov:GOVERNMENTS,res:RESOURCES};
function chipTip(e){const c=e.target.closest?.(RESEARCH_NODE)?null:e.target.closest?.('.b4-u[data-tip]'),t=$('b4-tip');if(!t)return;if(!c){if(!t.hidden){t.hidden=true;t.dataset.k='';}return;}const k=c.dataset.tip;if(t.dataset.k!==k){t.dataset.k=k;const [kind,id,name]=k.split('|'),spec=TIP_SRC[kind]?.[id]||{},u={k:kind,id,n:name,t:spec.type};
    const extra=kind==='unit'&&spec.strength?`战斗力 ${spec.strength}${spec.moves?' · 移动 '+spec.moves:''}`:kind==='wonder'&&spec.englishName?esc(spec.englishName):kind==='policy'?esc(POLICY_TYPES[spec.type]||''):'';
    t.innerHTML=`${chip(u,'xl')}<div><small>${esc(UKN[kind]||'')}${extra?' · '+extra:''}</small><strong>${esc(name)}</strong>${spec.description?`<p>${esc(spec.description)}</p>`:''}</div>`;}
  placeTip(t,c);}
function placeTip(t,c){
  t.hidden=false;const r=c.getBoundingClientRect(),w=t.offsetWidth,h=t.offsetHeight;let x=r.left+r.width/2-w/2,y=r.top-h-10;if(y<8)y=r.bottom+10;x=Math.max(8,Math.min(innerWidth-w-8,x));t.style.left=x+'px';t.style.top=y+'px';}
let briefOwner=null;
function hideLeaderTip(){
  if(!briefOwner)return;
  briefOwner.title=briefOwner.dataset.brief;
  delete briefOwner.dataset.brief;
  briefOwner=null;
  const tip=$('b4-tip');tip.hidden=true;tip.dataset.k='';
}
function leaderTip(target){
  const button=target.closest?.('[data-b4-leader]');
  if(!button||hold||target.closest('.b4-model-error')){hideLeaderTip();return false;}
  if(briefOwner===button)return true;
  hideLeaderTip();
  if(!button.title.includes('\n'))return false;
  const [name,science,culture]=button.title.split('\n'),tip=$('b4-tip');
  briefOwner=button;
  button.dataset.brief=button.title;
  button.setAttribute('aria-label',button.title);
  button.title='';
  tip.dataset.k='leader';
  tip.innerHTML=`<div class="b4-brief"><strong>${esc(name)}</strong><span>${ic('flask')}${esc(science)}</span><span>${ic('lyre')}${esc(culture)}</span></div>`;
  placeTip(tip,button);
  return true;
}
let hovKey=null;function onOver(e){if(!leaderTip(e.target))chipTip(e);const c=e.target.closest?.('#b4-codex .b5-node');const k=c?.dataset.b4Item||null;if(k===hovKey)return;const svg=$('b4-codex')?.querySelector('.b5-links');if(!svg){hovKey=null;return;}
  if(hovKey)svg.querySelectorAll('path.pv').forEach(x=>x.classList.remove('pv'));hovKey=k;if(k)svg.querySelectorAll(`path[data-t="${k}"],path[data-f="${k}"]`).forEach(x=>x.classList.add('pv'));}

/* ---------------- public ---------------- */
export function mount(){if(on)return;on=true;try{trackerOpen=localStorage.getItem('hex.uiB.tracker')!=='0';feedOpen=localStorage.getItem('hex.uiB.feed')!=='0';}catch{}document.documentElement.classList.toggle('b4-feed-collapsed',!feedOpen);document.addEventListener('hex:open-panel',onOpenPanel);document.addEventListener('hex:close-panel',()=>{closeCodex();$('b4-age')?.close();});document.addEventListener('click',onClick,true);document.addEventListener('input',onInput);document.addEventListener('keydown',onKey,true);document.addEventListener('mouseover',onOver);
  document.addEventListener('change',e=>{if(e.target.matches?.('#b4-codex #supply-order'))void submitStrategy(e.target.value);});
}
export function paint(state,force){if(!on||!state?.game)return;S=state;build();const me=viewer();if(!me)return;
  const roster=$('b-roster'),rp=$('b4-rpanel');if(roster&&rp&&roster.parentNode!==rp)rp.append(roster);
  const strip=$('b-yields'),values=yieldsHtml(me);
  if(strip&&strip.dataset.h!==values){
    const key=strip.contains(document.activeElement)&&document.activeElement.closest('.b-y')?.dataset.k;
    set(strip,values);
    if(key)strip.querySelector('[data-k="'+CSS.escape(key)+'"]')?.focus({preventScroll:true});
  }
  let am=$('b4-agemeter');if(!am){const dock=$('b4-age-dock');if(dock){am=document.createElement('div');am.id='b4-agemeter';dock.append(am);}}set(am,ageMeter(me));
  const historyDialog=$('b4-age');
  if(historyDialog?.open&&historyDialog.classList.contains('t-hist')&&me.age&&historyDialog.dataset.historyKey!==historyKey(me))ageDialog(me,'hist');
  if(historyDialog?.open&&historyDialog.classList.contains('ag2')&&historyDialog.classList.contains('era-stage')){
    const offer=me.age?.pending;
    if(!offer||historyDialog.dataset.deal!==offerKey(me)){
      historyDialog.close();agePick=[];
    }else if(historyDialog.dataset.historyKey!==historyKey(me)){
      const focus=document.activeElement?.dataset?.b4Bonus;
      ageDialog(me,'pick');
      if(focus)historyDialog.querySelector(`[data-b4-bonus="${CSS.escape(focus)}"]`)?.focus({preventScroll:true});
    }
  }
  const track=$('b4-tracker');
  track.querySelector('[data-b4-tracker]').setAttribute('aria-expanded',String(trackerOpen));
  set(track.querySelector('.b4-tr-body'),tracker(me));
  if(hold&&!watchValid())cancelWatch();
  if(!hold)set($('b4-ribbon'),ribbon(me));
  if(briefOwner&&!briefOwner.isConnected)hideLeaderTip();
  set($('b4-feed'),feed(me));
  codexPaint(me);
  const pd=me.age?.pending,key=offerKey(me);if(!state.game.winner&&pd&&control(me)&&!ageDismissed.has(key)&&lastAgeShown!==key&&!$('b4-age')?.open&&!document.querySelector('#modal[open],#peace-audience[open]')&&$('start-menu')?.hidden!==false){lastAgeShown=key;agePick=[];ageDialog(me,'pick');}
  if(force)return;}
