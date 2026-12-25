import {UNITS,VETERAN_TRAITS,VETERAN_TRAINING_SECONDS,veteranCapacity,veteranChoices,
        formationStrength,mergedTraining,unitUpkeep} from '/rules.mjs';
import {progress,veteranBadge} from './veterans.js';

const title={upgrade:'兵种升级',trainVeteran:'老兵晋升',mergeCorps:'部队合编'};
const bust=type=>'<img class="up-bust" width="52" height="52" alt="" src="/assets/unit-busts/'+type+'.webp">';
const coin='<img class="up-coin" width="18" height="18" alt="金币" src="/assets/ui/annals/ic-gold.webp">';
const ready=(text,ok)=>'<span class="'+(ok?'up-pass':'up-fail')+'">'+(ok?'✓ ':'✕ ')+text+'</span>';
function upgradeCard(u,op,ctx){
 const {esc,turns,player}=ctx,from=UNITS[u.type],to=UNITS[op.item];
 const stats=[['近战','strength'],['远程','ranged'],['治疗','medical'],['射程','range'],['移动','moves']];
 const changes=stats.flatMap(([label,key])=>{
  const old=from[key]||0,value=to[key]||0,gain=value-old;
  if(!gain||key==='range'&&!to.ranged&&!from.ranged)return [];
  return ['<span>'+label+' '+old+' → '+value+' <b class="'+(gain>0?'up-pass':'up-fail')+'">'+(gain>0?'+':'')+gain+'</b></span>'];
 }).join('');
 const base=unitUpkeep(u.type,player,ctx.game).total,after=unitUpkeep(op.item,player,ctx.game).total;
 const maintenance='军费 '+base+(base!==after?' → '+after:'')+' / '+(turns?'回合':'周期');
 const cost='<span class="'+(player.gold>=op.goldCost?'':'up-fail')+'">'+coin+op.goldCost+'</span>';
 const missing=op.reasons.map(reason=>ready(esc(reason),false));
 const conditions=missing.length?missing:op.requirements.map(r=>ready(esc(r),true));
 const button='<button type="button" class="up-commit" data-unit-panel="upgrade" data-commit-order="'+op.item+'" '+(op.available?'':'disabled')+'>升级为'+esc(to.name)+'</button>';
 return '<section class="up-refit"><div class="up-vs"><div>'+bust(u.type)+'<strong>'+esc(from.name)+'</strong></div>'+
   '<div class="up-delta">'+(changes||'装备更新')+'</div><div>'+bust(op.item)+'<strong>'+esc(to.name)+'</strong></div></div>'+
   '<div class="up-checks">'+cost+conditions.join('')+'</div><footer><small>'+maintenance+'<br>'+(turns?'消耗本回合行动':'整备 '+op.seconds+' 秒')+'</small>'+button+'</footer></section>';
}
function medals(u,ctx,legal){
 const choices=veteranChoices(u),learned=u.veteranTraits||[],capacity=veteranCapacity(u);
 const spec=UNITS[u.type],air=spec.domain==='air';
 const permitted=new Set(legal.filter(a=>a.type==='trainVeteran').map(a=>a.item));
 const slots=Array.from({length:3},(_,i)=>{
  const key=learned[i];
  if(key)return '<span class="up-earned" title="'+VETERAN_TRAITS[key].description+'">'+veteranBadge(key)+VETERAN_TRAITS[key].name+'</span>';
  const threshold=Array.from({length:6},(_,level)=>level).find(level=>veteranCapacity({...u,level})>i);
  return i<capacity?'<span class="up-empty"><i>✦</i>可授勋</span>':'<span><i>'+['','Ⅰ','Ⅱ','Ⅲ','Ⅳ','Ⅴ'][threshold]+'</i>'+threshold+' 级</span>';
 }).join('');
 const home=ctx.tile.owner===u.owner&&!u.embarked&&(!air||u.airTrainingBase);
 const hint=!choices.length?(capacity>=3?'专长已满':'晋级后解锁新专长'):!home?(air?'需驻扎在己方可用的航空基地':u.embarked?'需先在己方领土登陆':'返回己方领土后可晋升'):
    !permitted.size?'恢复行动后可晋升':ctx.turns?'选择专长将消耗本回合行动':'专长训练需 '+VETERAN_TRAINING_SECONDS+' 秒';
 return '<section class="veteran-training"><div class="up-ribbon">'+slots+'</div><div class="up-status"><b>'+progress(u)+'</b><span>'+hint+'</span></div>'+
  '<div class="up-traits">'+choices.map(k=>{
   const trait=VETERAN_TRAITS[k];
   return '<button type="button" data-unit-panel="trainVeteran" data-veteran="'+k+'" data-commit-order="'+k+'" '+(permitted.has(k)?'':'disabled')+'>'+veteranBadge(k)+
     '<span><strong>'+trait.name+'</strong><small>'+trait.description+'</small></span></button>';
  }).join('')+'</div></section>';
}
const formationName=(u,tier)=>UNITS[u.type].domain==='sea'?(tier==='army'?'无敌舰队':'舰队'):(tier==='army'?'军队':'军团');
function mergeCard(u,v,ctx){
 const next=u.formation||v.formation?'army':'corps',name=formationName(u,next);
 const bonus=formationStrength(next)-formationStrength(u.formation);
 const {kept}=mergedTraining(u,v),lost=[...new Set([...(u.veteranTraits||[]),...(v.veteranTraits||[])])].filter(k=>!kept.includes(k));
 const traits=keys=>keys.map(k=>VETERAN_TRAITS[k].name).join('、');
 const flag=unit=>'<div>'+bust(unit.type)+'<strong>'+ctx.esc(UNITS[unit.type].name)+' #'+unit.id+'</strong><small>'+Math.round(unit.hp)+' ♥　'+(unit.level||0)+' 级</small></div>';
 return '<section class="up-formation"><div class="up-vs">'+flag(u)+'<div class="up-delta"><strong>› '+name+' ‹</strong><b class="up-pass">编制 +'+bonus+'</b></div>'+flag(v)+'</div>'+
  '<div class="up-inherit">保留 '+Math.max(u.level||0,v.level||0)+' 级'+(kept.length?' · '+traits(kept):'')+
  (lost.length?'<div class="up-fail">将失去 '+traits(lost)+'</div>':'')+'</div>'+
  '<footer><small>并入 #'+u.id+'，移除 #'+v.id+'</small><button class="up-commit" type="button" data-unit-panel="mergeCorps" data-commit-order="'+v.id+'">合编为'+name+'</button></footer></section>';
}

// Non-modal, one selection at a time. Reuse the dock's owner-only legal action list.
export function createUnitPanels({state,submit,prepare,sound}){
 let panel=null,current=null,frame=0;
 const dock=()=>document.getElementById('civ-unit-dock');
 function indicateOverflow(){
  const content=panel?.querySelector('.up-content');
  if(content)panel.toggleAttribute('data-more',content.scrollTop+content.clientHeight<content.scrollHeight-2);
 }
 function position(){
  frame=0;
  if(!current)return;
  const d=dock();
  if(!d||d.hidden)return close();
  const rect=d.getBoundingClientRect(),rail=d.querySelector('.cud-actions')?.getBoundingClientRect();
  const top=Math.min(rect.top,rail?.top??rect.top);
  const inset=innerWidth<620?12:Math.max(12,innerWidth-rect.right);
  panel.style.right=Math.min(inset,Math.max(12,innerWidth-panel.offsetWidth-12))+'px';
  panel.style.bottom=Math.max(10,innerHeight-top+10)+'px';
  panel.style.setProperty('--panel-room',Math.max(110,top-24)+'px');
  indicateOverflow();
 }
 function layout(){if(current&&!frame)frame=requestAnimationFrame(position);}
 function mark(){
  for(const el of dock()?.querySelectorAll('[data-unit-panel]')||[]){
   el.setAttribute('aria-controls','unit-panel');
   el.setAttribute('aria-expanded',String(el.dataset.unitPanel===current?.kind));
  }
 }
 function close(focus=false){
  if(!current)return;
  const {kind}=current;
  current=null;panel.hidden=true;panel.replaceChildren();mark();
  if(focus)dock()?.querySelector('[data-unit-panel="'+kind+'"]')?.focus({preventScroll:true});
 }
 function sync(){
  if(!current)return;
  const ctx=state(),u=ctx?.unit,d=dock();
  if(!u||current.id!==u.id||current.owner!==u.owner||current.type!==u.type||current.world!==ctx.world||d?.hidden||d?.currentUnit!==u.id)return close();
  if(current.pending)return;
  const {kind}=current,legal=d.legalActions;
  panel.inert=false;
  const loading=!legal&&kind!=='upgrade';
  let body;
  if(loading)body=current.body||'<div class="up-loading" role="status">正在核对指令…</div>';
  else if(kind==='trainVeteran')body=medals(u,ctx,legal);
  else if(kind==='mergeCorps')body=legal.filter(a=>a.type===kind).map(a=>ctx.units.find(v=>v.id===a.targetUnit&&v.owner===u.owner)).filter(Boolean).map(v=>mergeCard(u,v,ctx)).join('');
  if(kind==='upgrade')body=u.upgradeOptions?.map(op=>upgradeCard(u,op,ctx)).join('');
  if(!body)return close();
  if(current.body!==body){
   const scroll=panel.querySelector('.up-content')?.scrollTop||0;
   panel.innerHTML='<header><h3 id="up-title">'+title[kind]+'</h3><button type="button" data-up-close aria-label="关闭">×</button></header><div class="up-content">'+body+'</div>';
   panel.querySelector('.up-content').scrollTop=scroll;
   current.body=body;
  }
  panel.querySelector('.up-content').inert=loading;
  mark();layout();
 }
 async function click(event){
  if(event.target.closest('[data-up-close]'))return close(true);
  const b=event.target.closest('[data-commit-order]'),token=current;
  if(!token||token.pending||!b||b.disabled)return;
  const ctx=state(),u=ctx?.unit;
  if(!u||u.id!==token.id||ctx.world!==token.world||u.owner!==token.owner||u.type!==token.type)return close();
  const type=token.kind,item=b.dataset.commitOrder;
  const action={type,unit:u.id};
  if(type==='mergeCorps')action.targetUnit=Number(item);
  else action.item=item;
  if(type==='upgrade'){
   const op=u.upgradeOptions?.find(o=>o.item===item&&o.available);
   if(!op)return sync();
   action.expectedCost=op.goldCost;
  }else if(!dock().legalActions?.some(a=>a.type===type&&(type==='mergeCorps'?a.targetUnit===action.targetUnit:a.item===item)))return sync();
  token.pending=true;panel.inert=true;
  try{await submit(action,u.owner);if(current===token)close(true);}
  catch{if(current===token){token.pending=false;sync();}}
 }
 function open(kind){
  if(current?.kind===kind)return close(true);
  const ctx=state(),u=ctx?.unit;
  if(!u||!title[kind]||kind==='trainVeteran'&&UNITS[u.type].civilian)return;
  close();prepare();
  if(!panel){
   panel=document.createElement('aside');panel.id='unit-panel';panel.setAttribute('role','dialog');panel.setAttribute('aria-labelledby','up-title');
   panel.addEventListener('click',click);
   panel.addEventListener('scroll',indicateOverflow,true);
   document.getElementById('app').append(panel);
   window.addEventListener('resize',layout);
   new ResizeObserver(layout).observe(dock());
   document.addEventListener('pointerdown',e=>{
    if(current&&!panel.contains(e.target)&&!e.target.closest('[data-unit-panel]'))close();
   },true);
  }
  current={kind,id:u.id,type:u.type,owner:u.owner,world:ctx.world};
  panel.dataset.kind=kind;panel.hidden=false;panel.inert=false;
  sync();
  if(!current)return;
  position();sound(kind);
  panel.querySelector('[data-up-close]')?.focus({preventScroll:true});
 }
 return {open,close,sync,get visible(){return !!current;}};
}
