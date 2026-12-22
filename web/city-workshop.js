import {matchesText} from './i18n.js';
import {yieldArt,yieldText} from './yield-art.js';
import {FACILITY_FRAMES,MODERNIZATION_FRAMES,EXPANSION_FACILITY_FRAMES} from './facility-expansion.js';
import {landButton,orderArt} from './order-art.js';
import {ruleHelp} from './rule-help.js';
import {workshopScene} from './workshop-scenes.js';
import {DISTRICT_VARIANTS,districtVariant,districtVariantDescription,districtBuildingPerk,UNITS,BUILDINGS,WONDERS,PROJECTS,WALL_REPAIR,PRODUCTION,RESOURCES,YIELD_LABELS,TECHS,CIVICS,TERRAINS,dist,tileYield,cityEraStyle,civilizationEra,productionQueueConflict} from '/rules.mjs';
import {etchingSvg} from './unit-etchings.js';
import {PICTO_SYMBOLS,pictoId} from './ui-b/ui-b-picto.js';
// Civ6-style production panel (2026-12-09): a narrow dark column with the current order, its queue, three modes,
// grouped and collapsible lists (districts, buildings, wonders, units, projects) and a compact detail bar.
// Districts and wonders appear once; choosing one opens the map placement lens instead of listing raw tile ids.
const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const num=n=>Number(n||0).toLocaleString('zh-CN',{maximumFractionDigits:1});
const motifs={production:'M5 20L17 4M13 3l6 4-4 6-6-4M3 17l4 4',gold:'M12 2a10 10 0 1 0 0 20a10 10 0 1 0 0-20M8 7h7M9 12h6M8 17h7M12 5v14',faith:'M12 2v20M4 8h16M7 4l10 16M17 4L7 20',building:'M3 21h18M5 20V9h14v11M3 9l9-6 9 6M8 11v7M12 11v7M16 11v7',unit:'M6 21L18 3M14 3l5 1-1 5M4 13l7 4M3 18l4 3',district:'M12 2l9 5v10l-9 5-9-5V7ZM12 2v10l9 5M12 12L3 7M12 12v10',wonder:'M4 21h16M6 21V11h12v10M5 11l7-8 7 8M9 21v-5h6v5',project:'M12 2l3 7 7 3-7 3-3 7-3-7-7-3 7-3Z',spy:'M3 10h18M6 10l2-7 4 2 4-2 2 7M7 13h3M14 13h3M8 18l4 3 4-3',queue:'M4 6h16M4 12h16M4 18h10M18 16v6M15 19h6',repeat:'M18 4l3 3-3 3M21 7H8a4 4 0 0 0-4 4m2 9-3-3 3-3m-3 3h13a4 4 0 0 0 4-4',map:'M3 6l6-3 6 3 6-3v15l-6 3-6-3-6 3zM9 3v15M15 6v15'};
export const workshopIcon=key=>yieldArt(key)||`<svg viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="1.25" stroke-linecap="round" stroke-linejoin="round"><path d="${motifs[key]||motifs.unit}"/></svg>`;
export const DISTRICT_YIELD={campus:'science',holy:'faith',industrial:'production',commercial:'gold',theater:'culture',harbor:'gold'};
let draft={city:null,query:'',category:'all',collapsed:new Set()};
const category=k=>k==='spy'||UNITS[k]?'unit':WONDERS[k]?'wonder':PROJECTS[k]?'project':BUILDINGS[k]?.kind==='district'?'district':BUILDINGS[k]?'building':'project';
const pendingOrders=new WeakSet();
const EFFECT_DWELL=450,tooltipCleanup=new WeakMap(),yieldLabels={...YIELD_LABELS,tourism:'旅游',housing:'住房',amenities:'宜居度'};
const WORK_FOCUS=[['auto','自动平衡'],['food','优先成长'],['production','优先制造'],['gold','优先商务'],['science','优先科技'],['culture','优先文化'],['faith','优先信仰']];
const GROUPS=[['district','区域'],['building','建筑'],['wonder','奇观'],['unit','单位'],['project','项目']];
function title(row){return row.item==='spy'?'间谍':DISTRICT_VARIANTS[row.variant]?.name||PRODUCTION[row.item]?.name||row.name||row.item;}
// Reuse the same atlas coordinates and portraits as the map. No new texture downloads per row.
function facilityBadge(key){
 const sheets=[[FACILITY_FRAMES,'facility-atlas.png',6,4],[MODERNIZATION_FRAMES,'modernization/atlas-v2.webp',6,4],[EXPANSION_FACILITY_FRAMES,'modernization/facility-expansion.webp',3,2]];
 for(const [frames,file,cols,rows] of sheets){
  const i=frames.indexOf(key);
  if(i<0)continue;
  return `<i aria-hidden="true" class="cw-mini" style="background-image:url('/assets/${file}');background-size:${cols*100}% ${rows*100}%;background-position:${i%cols*100/(cols-1)}% ${Math.floor(i/cols)*100/(rows-1)}%"></i>`;
 }
 return '';
}
export function workshopGlyph(key){
 if(key==='atomicbomb'||key==='hydrogenbomb')return orderArt(key);
 if(key==='manhattan'||key==='ivy')return '<img class="cw-park-model" alt="" src="/assets/air-warfare/'+(key==='manhattan'?'missilesilo-icon.webp':'fusion.svg')+'">';
 if(key===WALL_REPAIR)return '<img class="cw-park-model" alt="" src="/assets/ui/annals/orb-defense.webp">';
 if(['waterpark','ferriswheel','aquarium','aquaticscenter'].includes(key))return `<img class="cw-park-model" alt="" src="/assets/order-models/${key}.webp">`;
 if(key==='spy')return workshopIcon('spy');if(UNITS[key]&&/^[a-z0-9_]+$/.test(key))return `<img alt="" class="cw-face" loading="lazy" src="/assets/unit-busts/${key}.webp">`;
 const model=facilityBadge(PRODUCTION[key]?.replaces||key);if(model)return model;
 const spec=PRODUCTION[key],base=spec?.replaces||key,symbol=PICTO_SYMBOLS[pictoId(WONDERS[key]?'wonder':'building',base)]||PICTO_SYMBOLS[pictoId('building',key)];return etchingSvg(key)||(symbol?`<svg viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="1.15" stroke-linecap="round" stroke-linejoin="round">${symbol}</svg>`:workshopIcon(category(key)));}
const adjacencyText=(item,n)=>n>0?`相邻 +${n} ${YIELD_LABELS[DISTRICT_YIELD[PRODUCTION[item]?.replaces||item]]||''}`.trim():'';
function effectDetails(row,game){
  const item=row.item,spec=PRODUCTION[item]||{},u=UNITS[item],w=WONDERS[item],cat=category(item),metrics=[];
  const yields=spec.recurringYields||spec.yields;
  if(yields)for(const [key,value] of Object.entries(yields))if(Number.isFinite(value)&&value)metrics.push((value>0?'+':'')+num(value)+' '+(yieldLabels[key]||key));
  for(const [key,label] of [['housing','住房'],['amenities','宜居度'],['defense','城防']])if(spec[key]&&!yields?.[key]&&!(item==='aqueduct'&&key==='housing'))metrics.push('+'+num(spec[key])+' '+label);
  if(u){
    if(u.strength)metrics.push('战斗力 '+u.strength);
    if(u.ranged)metrics.push('远程 '+u.ranged+' / 射程 '+u.range);
    if(u.moves)metrics.push('移动 '+u.moves);
    if(u.antiCavalry)metrics.push('反骑兵 +'+u.antiCavalry);
    if(u.medical)metrics.push('治疗 '+u.medical);
    if(u.charges)metrics.push('使用次数 '+u.charges);
    if(u.conversion)metrics.push('传播基础强度 '+u.conversion);
  }
  const notable=spec.abilityDescription,ordinary=spec.description;
  const plotYield=DISTRICT_YIELD[spec.replaces||item];
  if(cat==='district'&&row.placement&&plotYield)metrics.push('最佳相邻 +'+row.best+' '+yieldLabels[plotYield]);
  const special=DISTRICT_VARIANTS[row.variant];
  const benefit=special?districtVariantDescription(special,game):districtBuildingPerk(item,game);
  const descriptions=[benefit,ordinary,notable&&ordinary!==notable&&!ordinary?.includes(notable)?notable:null].filter(Boolean);
  if(!descriptions.length&&item==='settler')descriptions.push('在合法地块建立新城市，建城消耗本单位。');
  if(!descriptions.length&&item==='builder')descriptions.push('消耗次数改良地块或采伐，建设道路等设施。');
  if(row.recruitment){
    const {count,nextCost}=row.recruitment;
    metrics.push('全国第 '+(count+1)+' 名', '下一名 '+num(nextCost)+' '+YIELD_LABELS[row.currency||'production']);
    descriptions.push(item==='settler'?'全国累计招募。生产、金币和信仰共用计数，初始和俘获的单位不计。':'全国累计招募。生产和购买分别计数。');
    descriptions.push('下次报价按当前回合和本城加成估算。');
  }
  if(item==='spy')descriptions.push('可派至其他城市执行情报任务，也可留在国内反间谍。');
  if(!descriptions.length&&item==='inquisitor')descriptions.push('消耗使用次数，在符合条件的本国城市清除异教影响。');
  if(!descriptions.length&&u?.religious)descriptions.push('消耗使用次数，向符合条件的城市传播本单位信条。');
  if(!descriptions.length&&u)descriptions.push(u.civilian?'非战斗单位，执行其专属民事命令。':u.domain==='sea'?'海军单位，可在符合航行条件的水域活动。':u.domain==='air'?'从已启用的基地或适配航母出动。':u.recon?'侦察单位，适合探索未知地块。':'参与陆上作战；战斗力和移动力如上。');
  const requires=[spec.tech&&TECHS[spec.tech]?.name,spec.civic&&CIVICS[spec.civic]?.name,spec.building&&PRODUCTION[spec.building]?.name,spec.resource&&RESOURCES[spec.resource]?.name].filter(Boolean);
  const restrictions=[];
  if(w?.placement){
    const p=w.placement;if(p.hill===false)restrictions.push('平地');else if(p.hill===true)restrictions.push('丘陵');
    if(p.requiresRiver)restrictions.push('邻河');
    if(p.requiresAdjacentDistrict)restrictions.push('邻近'+(PRODUCTION[p.requiresAdjacentDistrict]?.name||'所需区域'));
    if(p.requiresDistrictBuilding)restrictions.push('需要 '+(PRODUCTION[p.requiresDistrictBuilding]?.name||'对应建筑'));
  }
  return {metrics,descriptions,requires:[...new Set(requires)],restrictions};
}
function effectMarkup(row,game){
  const {metrics,descriptions,requires,restrictions}=effectDetails(row,game);
  if(row.rushFee)metrics.push('本回合追加招募 +' + num(row.rushFee) + (row.currency==='gold'?' 金币':' 信仰'));
  return `<header><i class="cw-ic">${workshopGlyph(row.item)}</i><div><small>${GROUPS.find(([k])=>k===category(row.item))?.[1]||'项目'}效果</small><strong>${esc(title(row))}</strong></div></header>`+
    (metrics.length?`<div class="cw-tip-metrics">${metrics.map(x=>`<span>${yieldText(esc(x))}</span>`).join('')}</div>`:'')+
    descriptions.map(d=>`<p>${esc(d)}</p>`).join('')+
    (restrictions.length?`<small>选址：${restrictions.map(esc).join(' · ')}</small>`:'')+
    (requires.length?`<small>条件：${requires.map(esc).join(' · ')}</small>`:'')+
    (row.reasons?.length?`<p class="cw-tip-lock">${row.reasons.map(esc).join('；')}</p>`:'');
}
function mountEffectTooltip(root,rows,game){
  const box=root.querySelector('.cw6'),tip=box.querySelector('.cw-tip'),lookup=new Map(rows.map(row=>[row.id,row]));
  let timer=null,anchor=null;
  function hide(){
    clearTimeout(timer);timer=null;
    if(anchor)anchor.removeAttribute('aria-describedby');
    anchor=null;tip.hidden=true;
  }
  function display(el,id){
    const row=lookup.get(id);
    if(!row||!el.isConnected||!box.closest('dialog')?.open){hide();return;}
    if(anchor&&anchor!==el)hide();anchor=el;
    tip.innerHTML=effectMarkup(row,game);tip.hidden=false;el.setAttribute('aria-describedby',tip.id);
    const a=el.getBoundingClientRect(),b=box.getBoundingClientRect(),h=tip.offsetHeight,below=a.bottom-b.top+7;
    tip.style.top=Math.min(Math.max(7,box.clientHeight-h-7),below+h<=box.clientHeight-7?below:Math.max(7,a.top-b.top-h-7))+'px';
  }
  function delay(el,id){
    hide();anchor=el;
    timer=setTimeout(()=>{timer=null;if(anchor===el)display(el,id);},EFFECT_DWELL);
  }
  for(const el of box.querySelectorAll('[data-cw-effect],[data-cw-row]')){
    const id=el.dataset.cwEffect||el.dataset.cwRow;
    el.addEventListener('pointerenter',e=>{
      if(e.pointerType==='touch'||anchor===el)return;
      const focus=document.activeElement;
      if(focus!==el&&box.contains(focus)&&focus?.matches(':focus-visible'))return;
      delay(el,id);
    });
    el.addEventListener('pointermove',e=>{if(e.pointerType!=='touch'&&anchor!==el&&(e.movementX||e.movementY))delay(el,id);});
    el.addEventListener('pointerleave',()=>{if(anchor===el&&document.activeElement!==el)hide();});
    el.addEventListener('focus',()=>{if(el.matches(':focus-visible'))delay(el,id);});
    el.addEventListener('blur',()=>{if(anchor===el)hide();});
  }
  for(const el of box.querySelectorAll('[data-cw-information]')){
    const id=el.dataset.cwInformation;
    el.addEventListener('focus',()=>{if(el.matches(':focus-visible'))delay(el,id);});
    el.addEventListener('blur',()=>{if(anchor===el)hide();});
    el.onclick=()=>{if(!tip.hidden&&anchor===el)hide();else{hide();display(el,id);}};
  }
  box.addEventListener('keydown',e=>{if(e.key==='Escape'&&!tip.hidden){e.preventDefault();e.stopPropagation();hide();}});
  box.querySelector('.cw-list')?.addEventListener('scroll',()=>{
    const el=anchor;if(!el)return;
    const still=el.matches(':hover,:focus-visible');
    if(still&&timer!==null)return;
    if(still)delay(el,el.dataset.cwEffect||el.dataset.cwRow||el.dataset.cwInformation);else hide();
  },{passive:true});
  tooltipCleanup.set(root,hide);
}
export function mountCityWorkshop(root,ctx){
 const {game,player:p,city:c,control,mode='production',onMode,act,redraw,close,takeControl,place}=ctx;if(!c)return;
 tooltipCleanup.get(root)?.();
 if(draft.city!==c.id)draft={city:c.id,query:'',category:'all',collapsed:new Set(),workersOpen:false,workerTile:null};
 const old=root.querySelector('.cw-list'),scroll=old?.scrollTop||0,focused=root.querySelector('.cw-search')===document.activeElement,caret=focused?document.activeElement.selectionStart:null;
 const work=c.production,status=c.productionStatus,queue=c.productionQueue?.owner===c.owner?c.productionQueue.items:[];
 const repeatButton=(item,on=false)=>{const hint=on?'关闭后仍会做完本次。':'完工后继续；队列优先。';return `<button type="button" class="cw-repeat" data-cw-repeat="${esc(item)}" aria-pressed="${on}" title="${hint}" aria-description="${hint}">${workshopIcon('repeat')}<span>${on?'停止重复':'重复此项目'}</span></button>`;};
 const power=c.power,powerSources=power?.sources?.map(row=>`${game.cities.find(city=>city.id===row.city)?.name||''} ${BUILDINGS[row.plant]?.name||'电站'} +${row.supplied}`).join('、');
 const powerHint=power?.needed>0?` · <span data-cw-power="${power.powered?'full':'limited'}">供电 ${power.supplied}/${power.needed}</span> ${ruleHelp('供电说明',`缺电时电力加成按比例降低。
${powerSources||'当前没有可用电源。'}`) }`:'';
 const workFocus=c.workFocus||'auto',lowFood=Number(c.yields?.netFood)<0;
 const center=game.map.tiles[c.tile],locks=new Set(c.workLocks||[]);
 const workerTiles=control&&mode==='production'?game.map.tiles.filter(t=>!t.hidden&&t.owner===c.owner&&t.id!==c.tile&&t.terrain!=='mountain'&&t.cityId==null&&!t.district&&!t.fort&&(t.territoryCity!=null||locks.has(t.id))&&dist(t,center,game.map)<=3).sort((a,b)=>Number(locks.has(b.id))-Number(locks.has(a.id))||Number(b.territoryCity===c.id)-Number(a.territoryCity===c.id)||dist(a,center,game.map)-dist(b,center,game.map)||a.id-b.id):[];
 if(!workerTiles.some(t=>t.id===draft.workerTile))draft.workerTile=workerTiles[0]?.id??null;
 const workerMode=t=>locks.has(t?.id)?'unlock':t?.territoryCity===c.id?'lock':'swap';
 const workerText=t=>({unlock:'解锁',lock:'锁定',swap:'划归本城'})[workerMode(t)];
 const workerLabel=t=>{const y=tileYield(t,p,game),name=RESOURCES[t.resource]?.name||TERRAINS[t.terrain]?.name||'地块';return (locks.has(t.id)?'◆ ':t.territoryCity!==c.id?'⇆ ':'')+name+' '+(t.col+1)+','+(t.row+1)+' · '+['food','production','gold'].filter(k=>y[k]).map(k=>y[k]+YIELD_LABELS[k]).join(' ');};
 const selectedWorker=workerTiles.find(t=>t.id===draft.workerTile);
 const workerMarkup=workerTiles.length?`<div class="cw-worker-controls"><details class="cw-worker-locks" ${draft.workersOpen?'open':''}><summary>工作地块 <b>${locks.size}</b></summary><div><select data-cw-worker-tile aria-label="工作地块">${workerTiles.map(t=>`<option value="${t.id}" ${t.id===draft.workerTile?'selected':''}>${esc(workerLabel(t))}</option>`).join('')}</select><button type="button" class="quiet-button" data-cw-worker-action>${workerText(selectedWorker)}</button></div></details><button class="rule-help" type="button" aria-pressed="false" aria-label="工作地块说明" data-rule-help="锁定地块优先占用一名市民。重叠三环内的地块可划归本城；建设中的地块不能划转。"><svg viewBox="0 0 24 24" aria-hidden="true"><use href="#i-help"/></svg></button></div>`:'';

 // One row per item: placement items aggregate their legal sites (best adjacency first).
 let rows;
 if(mode==='production'){
  const byItem=new Map();
  for(const o of c.options||[]){
   if(o.tile===undefined){byItem.set(o.item+':',{...o,available:true,action:{type:'produce',city:c.id,item:o.item}});continue;}
   const key=o.item+':place',row=byItem.get(key)||{item:o.item,variant:o.variant,cost:o.cost,turns:o.turns,available:true,placement:true,sites:[]};
   row.sites.push(o);row.turns=Math.min(row.turns,o.turns);byItem.set(key,row);
  }
  if(c.wallRepair&&!c.wallRepair.ready)byItem.set(WALL_REPAIR+':',{item:WALL_REPAIR,available:false,reasons:[c.wallRepair.reason]});
  for(const row of byItem.values())if(row.placement){row.sites.sort((a,b)=>(b.adjacency||0)-(a.adjacency||0));row.best=row.sites[0].adjacency||0;row.shelved=Math.max(0,...row.sites.map(s=>s.shelved||0));}
  const reserved=Object.entries(p.wonderReservations||{}).filter(([item,ownerCity])=>WONDERS[item]&&ownerCity!==c.id&&!byItem.has(item+':place')&&work?.item!==item).map(([item,ownerCity])=>({item,id:item+':reserved',available:false,turns:'—',reasons:['已由'+(game.cities.find(other=>other.owner===c.owner&&other.id===ownerCity)?.name||'本国另一座城市')+'预留（在建或已排队）']}));
  rows=[...byItem.entries()].map(([id,row])=>({...row,id})).concat((c.stockBlocked||[]).map(o=>({...o,id:o.item+':blocked',available:false,turns:'—'})),reserved);
 }else rows=(c.purchases||[]).filter(r=>r.currency===mode).map(r=>({...r,id:r.item+':'+(r.tile??'')}));
 const q=draft.query.toLowerCase(),filtered=rows.filter(r=>(draft.category==='all'||category(r.item)===draft.category)&&(!q||matchesText(title(r),q)||matchesText(PRODUCTION[r.item]?.description||'',q)));
 const ordered=GROUPS.flatMap(([g])=>filtered.filter(r=>category(r.item)===g).sort((a,b)=>Number(b.available)-Number(a.available)));

 const current=r=>mode==='production'&&!!work&&work.item===r?.item&&(r.placement||(work.tile??null)===(r.tile??null));
 const cost=r=>!r.available&&r.cost===undefined?'—':mode==='production'?(current(r)&&status?.turns?status.turns:r.turns)+' 周期':yieldArt(mode)+num(r.cost);
 const canShowQueue=row=>mode==='production'&&!!work&&!!row&&!productionQueueConflict(c,row.item);

 const meta=r=>{if(!r.available)return esc(r.reasons?.join('；')||'暂不可建');const next=r.recruitment?' → '+num(r.recruitment.nextCost):'';
  if(mode!=='production'&&next)return '下次'+yieldArt(mode)+num(r.recruitment.nextCost);
  if(mode!=='production')return '立即'+(UNITS[r.item]?'部署':'完成')+(r.rushFee?' · 加急 +'+num(r.rushFee):'');
  const parts=[];if(r.wallRepair)parts.push('城墙 '+num(c.walls)+' → '+num(r.wallRepair.capacity));if(r.placement){parts.push(r.sites.length+' 处可选');const adj=adjacencyText(r.item,r.best);if(adj)parts.push('最佳'+yieldText(esc(adj)));}
  if(r.obsolete)parts.push('旧式装备');if(r.shelved)parts.push('已存进度 '+num(r.shelved));parts.push(yieldArt('production')+num(r.cost)+next);
  if(r.stockCost)parts.push(esc(RESOURCES[PRODUCTION[r.item]?.resource]?.name||'')+' '+r.stockCost);return parts.join(' · ');};
 const rowHtml=r=>{
  const active=current(r),enabled=control&&r.available&&!active;
  const placeNow=mode==='production'&&r.placement&&enabled;
  const queueAllowed=queue.length<5&&(!r.placement||r.sites.some(s=>!s.queueBlocked)),itemName=esc(title(r));
  const queueLabel=r.placement?'选位并加入队列':'加入生产队列';
  const queueButton=control&&r.available&&canShowQueue(r)?`<button type="button" class="cw-row-queue" data-cw-${r.placement?'place-queue':'queue'}="${esc(r.id)}" aria-label="${queueLabel}：${itemName}" title="${queueAllowed?queueLabel:queue.length>=5?'生产队列已满':'没有可排队的地块'}" ${queueAllowed?'':'disabled'}>${workshopIcon('queue')}</button>`:'';
  const repeat=mode==='production'&&enabled&&PROJECTS[r.item]?.repeatable?repeatButton(r.item):'';
  return `<div class="cw-entry${placeNow?' cw-entry-place':''}"><button type="button" class="cw-row ${r.available?'':'blocked'} ${active?'current':''}" data-cw-row="${esc(r.id)}" ${placeNow?`aria-label="${itemName}，在地图上选址"`:''} ${active?'aria-current="true"':''} ${enabled?'':'disabled'}><i class="cw-ic">${workshopGlyph(r.item)}</i><span><strong>${itemName}</strong><small>${meta(r)}</small></span><b>${active?'✓ 当前':placeNow?'选址 ›':cost(r)}</b></button>${repeat}${queueButton}<button class="cw-info" data-cw-information="${esc(r.id)}" aria-label="查看${itemName}的效果">i</button></div>`;
 };
 const groups=GROUPS.map(([g,label])=>{const list=ordered.filter(r=>category(r.item)===g);if(!list.length)return '';const shut=draft.collapsed.has(g)&&!q;return `<section class="cw-group ${shut?'shut':''}"><button class="cw-group-head" data-cw-group="${g}" aria-expanded="${!shut}">${workshopIcon(g)}<span>${label}</span><small>${list.filter(r=>r.available).length}/${list.length}</small></button>${shut?'':list.map(rowHtml).join('')}</section>`;}).join('');

 const pct=work&&status?.cost?Math.min(100,work.progress/status.cost*100):0;

 root.innerHTML=`<section class="cw cw6" data-cw-scene="${mode}" aria-label="城市生产与购买" style="--civ:${esc(p.color||'#b48a3c')}"><header class="cw-heading"><div class="cw-seal"><img src="/assets/order-models/city-${cityEraStyle(c.visualEra??civilizationEra(p))}.webp" width="40" height="40" alt=""></div><div><small>城市管理</small><h2>${esc(c.name)}</h2><p>${esc(p.name)} · 人口 ${c.population}${powerHint}</p></div>${control&&ctx.buyLand?landButton(false):''}<button class="cw-close" aria-label="关闭城市生产">×</button></header>
 ${workshopScene(mode,{city:c,player:p})}
 ${mode==='production'?`<div class="cw-yields">${['food','production','gold','science','culture','faith'].map(k=>`<span class="y-${k}" title="${YIELD_LABELS[k]} / 周期">${yieldArt(k)}<b>${num(c.yields?.[k])}</b></span>`).join('')}</div>
 <label class="cw-work-focus"><span><b>市民侧重</b><small>${Number.isInteger(c.worked?.length)?'已耕作 '+c.worked.length+' 格 · ':''}${lowFood?'<em>食物不足</em>':'调整工作地块'}</small></span><select data-cw-work-focus aria-label="市民侧重" title="影响自动挑选的工作地块与专家，不额外增加产出；仍保留手动指定的专家。" ${control?'':'disabled'}>${typeof workFocus==='object'?'<option disabled value="custom" selected>自定偏好</option>':''}${WORK_FOCUS.map(([key,label])=>`<option value="${key}" ${key===workFocus?'selected':''}>${label}</option>`).join('')}</select></label>
 ${workerMarkup}
 <div class="cw-current"${work?' data-cw-effect="active-order" tabindex="0"':''}><span class="cw-ring" style="--pct:${pct.toFixed(1)}">${work?workshopGlyph(work.item):workshopIcon('production')}</span><div><small>当前生产</small><div class="cw-current-title"><strong>${work?esc(districtVariant(p,work.item,game)?.name||PRODUCTION[work.item]?.name):'等待安排'}</strong>${control&&PROJECTS[work?.item]?.repeatable?repeatButton(work.item,work.repeat===true):''}</div><progress max="${status?.cost||1}" value="${work?.progress||0}"></progress><small>${work?`${num(work.progress)} / ${num(status?.cost||work.cost)} · ${status?.paused?'停工 · '+esc(c.wallRepair?.reason||'城墙已完好'):(status?.turns||'—')+' 周期'}${work.tile!=null?' · 地块 '+work.tile:''}${work.funded?' · 已有资助订单':''}`:''}</small></div></div>
 ${queue.length?`<ol class="cw-queue" aria-label="生产队列">${queue.map((qi,i)=>`<li data-cw-effect="queue-${i}" tabindex="0"><i class="cw-ic">${workshopGlyph(qi.item)}</i><span>${i+1}. ${esc(districtVariant(p,qi.item,game)?.name||PRODUCTION[qi.item]?.name||qi.item)}</span>${control?`<button class="cw-dequeue" data-cw-dequeue="${i}" aria-label="移出队列：${esc(PRODUCTION[qi.item]?.name||qi.item)}">×</button>`:''}</li>`).join('')}</ol>`:''}`:''}
 <div class="cw-tabs" role="tablist" aria-label="生产与购买方式">${[['production','生产'],['gold','金币'],['faith','信仰']].map(([k,label])=>`<button role="tab" id="cw-tab-${k}" aria-selected="${mode===k}" aria-controls="cw-content" tabindex="${mode===k?0:-1}" data-cw-mode="${k}">${workshopIcon(k)}<span>${label}<small>${k==='gold'?num(p.gold):k==='faith'?num(p.faith):num(c.yields?.production)+'/周期'}</small></span></button>`).join('')}</div>
 <div class="cw-tools"><label><span aria-hidden="true">⌕</span><input class="cw-search" type="search" placeholder="查找生产项目" aria-label="查找生产项目" value="${esc(draft.query)}"></label><select aria-label="筛选项目类型" class="cw-filter">${[['all','全部'],...GROUPS].map(([k,n])=>`<option value="${k}" ${draft.category===k?'selected':''}>${n}</option>`).join('')}</select></div>
 <div id="cw-content" class="cw-content" role="tabpanel" aria-labelledby="cw-tab-${mode}"><div class="cw-list" tabindex="0" aria-label="可选项目">${groups||'<p class="cw-empty">没有符合筛选条件的项目。<br>完成研究、建设前置设施，或调整筛选。</p>'}</div>
 ${!control?'<button class="cw-take-control">切换本国视野并接管</button>':''}<p class="cw-error" role="alert" hidden></p></div><aside id="cw-effect-tooltip" class="cw-tip" role="tooltip" hidden></aside></section>`;
 const fail=e=>{const error=root.querySelector('.cw-error');if(error){error.hidden=false;error.textContent=e.message;}};
 const land=root.querySelector('[data-cw-land]');if(land)land.onclick=ctx.buyLand;
 root.querySelector('.cw-close').onclick=close;const takeover=root.querySelector('.cw-take-control');if(takeover)takeover.onclick=async()=>{takeover.disabled=true;try{await takeControl?.();}catch(e){fail(e);takeover.disabled=false;}};
 root.querySelectorAll('[data-cw-mode]').forEach(b=>{b.onclick=()=>{onMode(b.dataset.cwMode);};b.onkeydown=e=>{if(!['ArrowLeft','ArrowRight','Home','End'].includes(e.key))return;e.preventDefault();const tabs=[...root.querySelectorAll('[data-cw-mode]')],i=tabs.indexOf(b),n=e.key==='Home'?0:e.key==='End'?2:(i+(e.key==='ArrowRight'?1:2))%3;onMode(tabs[n].dataset.cwMode);root.querySelectorAll('[data-cw-mode]')[n]?.focus();};});
 root.querySelector('.cw-search').oninput=e=>{draft.query=e.target.value;redraw();};root.querySelector('.cw-filter').onchange=e=>{draft.category=e.target.value;redraw();};
 root.querySelectorAll('[data-cw-group]').forEach(b=>b.onclick=()=>{const g=b.dataset.cwGroup;if(draft.collapsed.has(g))draft.collapsed.delete(g);else draft.collapsed.add(g);redraw();});
 const submitRow=async(row,queued=false)=>{
  if(!control||!row?.available||!queued&&current(row))return;
  if(row.placement&&place){place(row.item,{queue:queued&&!!work});return;}
  await act(queued?{...row.action,queue:true}:row.action,p.id,{rethrow:true});redraw();
 };
 const rowById=id=>ordered.find(r=>r.id===id);
 // The order row commits once. Queue and info controls are siblings, never nested click targets.
 for(const button of root.querySelectorAll('[data-cw-row],[data-cw-place-queue],[data-cw-queue]')){
   const data=button.dataset,row=rowById(data.cwRow??data.cwPlaceQueue??data.cwQueue);
   button.onclick=async event=>{
     if(!row||button.disabled||pendingOrders.has(root)||event.detail>1)return;
     pendingOrders.add(root);button.setAttribute('aria-busy','true');button.disabled=true;
     try{await submitRow(row,data.cwRow===undefined);}
     catch(e){fail(e);}
     finally{pendingOrders.delete(root);button.removeAttribute('aria-busy');button.disabled=false;}
   };
 }
 mountEffectTooltip(root,[...ordered,...(work?[{id:'active-order',item:work.item,recruitment:c.options?.find(o=>o.item===work.item)?.recruitment,variant:districtVariant(p,work.item,game)?.id}]:[]),...queue.map((qi,i)=>({id:'queue-'+i,item:qi.item,variant:districtVariant(p,qi.item,game)?.id}))],game);
 const focusInput=root.querySelector('[data-cw-work-focus]');
 if(focusInput)focusInput.onchange=async()=>{
  focusInput.disabled=true;
  try{await act({type:'setCityWorkFocus',city:c.id,focus:focusInput.value},p.id,{rethrow:true});redraw();}
  catch(e){focusInput.value=typeof workFocus==='object'?'custom':workFocus;focusInput.disabled=!control;fail(e);}
 };
 const workerDetails=root.querySelector('.cw-worker-locks'),workerSelect=root.querySelector('[data-cw-worker-tile]'),workerButton=root.querySelector('[data-cw-worker-action]');
 if(workerDetails)workerDetails.ontoggle=()=>{draft.workersOpen=workerDetails.open;};
 if(workerSelect)workerSelect.onchange=()=>{draft.workerTile=Number(workerSelect.value);workerButton.textContent=workerText(workerTiles.find(t=>t.id===draft.workerTile));};
 if(workerButton)workerButton.onclick=async()=>{if(!control)return;workerButton.disabled=true;try{await act({type:'setCityWorkTile',city:c.id,tile:draft.workerTile,mode:workerMode(workerTiles.find(t=>t.id===draft.workerTile))},p.id,{rethrow:true});draft.workersOpen=true;redraw();}catch(e){workerButton.disabled=false;fail(e);}};

 root.querySelectorAll('[data-cw-repeat]').forEach(button=>{button.onclick=async()=>{
  button.disabled=true;const item=button.dataset.cwRepeat,repeat=button.getAttribute('aria-pressed')!=='true';
  try{await act({type:'produce',city:c.id,item,repeat},p.id,{rethrow:true});redraw();
    root.querySelector(`.cw-current [data-cw-repeat="${CSS.escape(item)}"]`)?.focus({preventScroll:true});}
  catch(e){fail(e);button.disabled=false;}
 };});

 root.querySelectorAll('[data-cw-dequeue]').forEach(b=>b.onclick=async()=>{b.disabled=true;try{await act({type:'dequeue',city:c.id,index:Number(b.dataset.cwDequeue)},p.id,{rethrow:true});redraw();}catch(e){fail(e);b.disabled=false;}});
 if(old)root.querySelector('.cw-list').scrollTop=scroll;if(focused){const input=root.querySelector('.cw-search');input.focus();if(caret!==null)input.setSelectionRange(caret,caret);}
}
