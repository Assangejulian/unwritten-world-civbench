// Keep the price, successor and blocking reasons from the owner's snapshot.
export function unitCare({u,spec,units,turns,territory,esc}){
  const options=u.upgradeOptions||[],buttons=[];
  if(options.length&&!options.some(o=>o.available)){
    const op=options.find(o=>o.available)||options[0];
    const title=options.map(o=>[units[o.item].name,o.goldCost+' 金币',...o.reasons].join(' · ')).join('\n');
    buttons.push(`<button type="button" data-care="upgrade" data-ready="${op.available}" title="${esc(title)}">↑ 升级${options.length>1?'兵种':esc(units[op.item].name)}${op.available?' · '+op.goldCost+' 金':''}</button>`);
  }
  if(!spec.civilian&&(u.stance==='recover'||u.hp<(u.maxHp||100))){
    const resting=u.stance==='recover',blocked=!resting&&(u.acted||u.moves<=0||u.activity||u.receivingTreatment);
    const label=resting?'停止休整':blocked&&turns?'下回合驻防':turns?'驻防至痊愈':'驻防恢复';
    const title=resting?'结束驻防疗伤':blocked?'等待行动恢复':(territory?'己方领土':'境外')+' · '+label;
    buttons.push(`<button type="button" data-care="${resting?'wake':turns?'recover':'fortify'}" title="${title}" ${blocked?'disabled':''}>${label}</button>`);
  }
  return buttons.length?'<div class="cud-care">'+buttons.join('')+'</div>':'';
}

import {unitModelKey} from './great-person-art.js';

// Stroke icons share a 24-unit grid and inherit the side's accent.
const strokes={
  blades:'M3 3l4 1 12 13-2 2L4 7z M14 20l6-6 M18 18l3 3 M21 3l-4 1-5 6 2 2 6-5z M10 14l-4 5-2-2 4-5 M4 14l6 6 M6 18l-3 3',
  bow:'M4 3Q20 4 21 20L4 3 M4 20L19 5 M14 5h5v5 M3 16v5h5',
  shield:'M12 2l8 3v7q0 6-8 10-8-4-8-10V5z M12 5v13',
  heart:'M12 20L3 11C-1 4 8 1 12 7 16 1 25 4 21 11Z',
  wall:'M3 21V5h4v4h3V5h4v4h3V5h4v16z M3 13h18 M9 13v4h12 M3 17h3 M14 17v4',
  tower:'M3 21V9h4v3h3V4h4v8h3V9h4v12z M2 21h20 M9 21v-4q3-4 6 0v4 M8 4h8L12 1z M3 14h3 M18 14h3',
  skull:'M6 16Q2 15 3 9a9 8 0 0 1 18 0q1 6-3 7v5H6z M7 11h2M15 11h2 M10 21v-3M14 21v-3',
};
const mark=name=>`<svg viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round" stroke-linecap="round"><path d="${strokes[name]}"/></svg>`;
function vitality(hp,max,amount){
  const before=Math.max(0,Math.round(hp)),cap=Math.max(before,max||100);
  const loss=Math.min(before,Math.max(0,Math.round(amount||0)));
  return {before,cap,loss,after:before-loss};
}

// Use the same projected estimate as the seat's command. Never sample the combat RNG.
export function duelOutcome({a,b,city,defense,hint:h,units}){
  const disposable=!!units[a.type].consumable;
  const own=vitality(a.hp,a.maxHp,disposable?a.hp:(h.retaliation||0)+(h.interception||0));
  const foe=vitality(city?h.cityHp??b.hp:b.hp,city?defense.maxHp:b.maxHp,h.civilianCapture?0:city?h.cityDamage??h.expectedDamage:h.expectedDamage);
  const wall=city&&h.walls>0?vitality(h.walls,defense.maxWalls,h.wallDamage):null;
  const open=city&&!foe.after&&!wall?.after,dead=!city&&!foe.after;
  const swing=(foe.loss+(wall?.loss||0))/foe.cap-own.loss/own.cap;
  let grade='even',result='势均力敌';
  if(h.civilianCapture){grade='up';result='可俘虏平民';}
  else if(!own.after&&!disposable){
    grade='down';result=dead?'双方阵亡':'我方阵亡';
  }else if(dead){grade='up';result='击溃敌军';}
  else if(open){grade='up';result=h.occupationEligible&&own.after?'可占领':'城防失守';}
  else if(wall&&!wall.after){grade='up';result='攻破城墙';}
  else if(disposable){result='一次性打击';}
  else if(wall&&wall.loss&&!foe.loss&&!own.loss){result='削弱城墙';}
  else if(city&&!foe.loss&&!wall?.loss&&!own.loss){result='未能破防';}
  else if(!own.loss&&(foe.loss||wall?.loss)){grade='up';result=h.ranged?'远程压制':'我方无损';}
  else if(swing>=.08){grade='up';result=swing>.24?'明显优势':'我方占优';}
  else if(swing<=-.08){grade='down';result=swing<-.24?'严重劣势':'我方不利';}
  const note=[disposable?'投弹后自毁':h.interception?'拦截 −'+Math.round(h.interception):h.ranged&&!h.retaliation?'无反击':'',
    h.siegeAid==='tower'?'攻城塔绕墙':h.siegeAid==='ram'?'攻城锤破墙':'',
    city&&h.cityDamageMultiplier<1?'攻城伤害 '+Math.round(h.cityDamageMultiplier*100)+'%':''].filter(Boolean).join(' · ');
  return {own,foe,wall,result,grade,note};
}

export function combatPanel(options){
  const {a,b,city,hint:h,labels,units,attackerFaction,defenderFaction,esc,fmt,action}=options;
  const {own,foe,wall,result,grade,note}=duelOutcome(options);
  const panel=document.createElement('section');
  panel.id='combat-hover';
  panel.className='duel';
  panel.setAttribute('role','status');
  const declaration=action.declareAgainst!==undefined;
  panel.setAttribute('aria-label',(declaration?'宣战并攻击':'战斗预估')+' · '+result);
  const meter=({before,after,cap,loss},isWall=false)=>{
    const label=isWall?'城墙':'生命';
    const delta=loss?'−'+loss:'无损';
    return `<div class="duel-meter${isWall?' wall':''}" data-before="${before}" data-after="${after}" data-max="${cap}" title="${label} ${before} / ${cap} · 预计${delta}">
      <div>${mark(isWall?'wall':'heart')}<span>${before} → <b>${after}</b>${cap!==100?' / '+cap:''}</span><em>${delta}</em></div>
      <div class="duel-bar" role="img" aria-label="${label} ${before} / ${cap}，预计剩余 ${after}"><i style="width:${after/cap*100}%"></i><s style="width:${loss/cap*100}%"></s></div>
    </div>`;
  };
  const row=(name,value,kind='')=>`<div class="duel-mod ${kind}"><span>${esc(name)}</span><b class="${kind==='base'||!value?'':value>0?'gain':'cost'}">${kind!=='base'&&value>0?'+':''}${fmt(value)}</b></div>`;
  const effects=[];
  const side=(unit,offense)=>{
    const isCity=city&&!offense,life=offense?own:foe;
    const strength=offense?h.strength:h.defense,mods=((offense?h.attackModifiers:h.defenseModifiers)||[]).filter(m=>m.value);
    const base=strength-mods.reduce((sum,m)=>sum+m.value,0);
    const name=isCity?unit.name:unit.greatPersonName||units[unit.type].name;
    const faction=offense?attackerFaction:defenderFaction;
    const role=offense?h.ranged?'远程':'进攻':isCity?'城防':'防御';
    const model=isCity?'':unitModelKey(unit);
    const art=!isCity&&/^[a-z0-9_]+$/.test(model)?`<img src="/assets/unit-busts/${model}.webp" alt="">`:'';
    const portrait=`<div class="duel-bust">${mark(isCity?'tower':offense?'blades':'shield')}${art}</div>`;
    const fatal=!life.after&&!isCity&&!h.civilianCapture;
    const active=mods.length>4?mods.sort((x,y)=>Math.abs(y.value)-Math.abs(x.value)):mods;
    const tail=active.slice(4);
    const summary=tail.length?row('其余 '+tail.length+' 项',tail.reduce((sum,m)=>sum+m.value,0),'summary'):'';
    effects.push(`<div class="duel-mods" data-side="${offense?'own':'enemy'}">${row('基础战力',base,'base')}
      ${active.map((m,i)=>row(labels[m.key]||m.key,m.value,i<4?'':'detail')).join('')}${summary}</div>`);
    return `<article data-side="${offense?'own':'enemy'}" class="${fatal?'fatal':''}">
      <div class="duel-head${name.length>4?' long':''}">${portrait}<div class="duel-name"><small data-unit-faction>${esc(faction)}</small><strong>${esc(name)}</strong></div>
      <div class="duel-strength" aria-label="${role}战斗力 ${fmt(strength)}"><b>${fmt(strength)}</b><small>${role}</small></div></div>
      ${meter(life)}${isCity&&wall?meter(wall,true):''}
    </article>`;
  };
  panel.innerHTML=`<div class="duel-pair">${side(b,false)}${side(a,true)}</div>
    <div class="duel-breakdown">${effects.join('')}</div>
    <div class="duel-result ${grade}"><div class="duel-verdict">${mark(!own.after||!foe.after&&!city?'skull':h.ranged?'bow':'blades')}<b>${result}</b></div>
      ${declaration?'<div class="duel-note declare">中立 · 攻击将宣战</div>':note?'<div class="duel-note">'+esc(note)+'</div>':''}
      <span class="duel-paging" hidden>PgUp / PgDn 翻页</span></div>`;
  for(const img of panel.querySelectorAll('img'))img.onerror=()=>img.remove();
  // The cursor stays on the map target. Do not give a transient preview
  // clickable controls or take over map zoom in order to reveal details.
  const list=panel.querySelector('.duel-breakdown'),paging=panel.querySelector('.duel-paging');
  const checkHeight=()=>{if(panel.isConnected)paging.hidden=list.scrollHeight<=list.clientHeight+1;};
  if(list.querySelector('.summary')||innerHeight<480)requestAnimationFrame(checkHeight);
  if(list.querySelector('.detail'))setTimeout(()=>{
    if(!panel.isConnected)return;
    panel.classList.add('expanded');
    checkHeight();
  },550);
  return panel;
}

globalThis.document?.addEventListener?.('keydown',event=>{
  if(!['PageUp','PageDown'].includes(event.key)||event.defaultPrevented||event.altKey||event.ctrlKey||event.metaKey)return;
  if(event.target.closest?.('input,textarea,select,dialog,[contenteditable]'))return;
  const list=document.querySelector('#combat-hover .duel-breakdown');
  if(!list||list.clientHeight>=list.scrollHeight)return;
  event.preventDefault();
  list.scrollTop+=(event.key==='PageDown'?1:-1)*Math.max(20,list.clientHeight-20);
});

// Only the signed declaration submits the attack. Escape and the initially
// focused cancel button return to the active unit without spending its turn.
export function warDeclaration(name){
  const dialog=document.createElement('dialog');
  dialog.id='war-declaration';
  dialog.setAttribute('aria-labelledby','war-question');
  dialog.innerHTML=`<form method="dialog">
    <div class="war-seal" aria-hidden="true">${mark('blades')}</div>
    <h2 id="war-question">是否向<strong></strong>宣战？</h2>
    <div class="war-actions">
      <button autofocus value="cancel">取消</button>
      <button value="declare">宣战并攻击</button>
    </div>
  </form>`;
  dialog.querySelector('strong').textContent=name;
  dialog.addEventListener('keydown',event=>event.stopPropagation());
  dialog.addEventListener('click',event=>{
    if(event.target===dialog)dialog.close();
  });
  return dialog;
}

// Build the paper strip on the map plane, then project its cross-sections.
// Height is a separate screen-space lift, so reversing an order never flips its arch.
export function arrowGeometry(from,to,aim,sy){
  const dx=to.x-from.x,dy=to.y-from.y,d=Math.hypot(dx,dy/sy);
  if(d<9)return null;
  const ux=dx/d,uz=dy/sy/d;
  const s=Math.min(aim.nuclear?1.48:1.27,d/110);
  const length=d-39*s,head=1-23*s/length;
  // A near vertical shot curves around the unit badge above the attacker.
  const bow=-(uz**3)*Math.min(39*s,length*.24);
  const arch=Math.min(aim.nuclear?125:aim.ranged?72:24,length*(aim.ranged ? .23 : .15))*(.18+.82*Math.abs(ux));
  const lift=Math.min(aim.nuclear?22:14,s*11,length*.09);
  const point=(t,wave,offset=0)=>{
    const along=19*s+t*length;
    const crest=Math.max(0,1-((wave-t)/.32)**2)**2;
    const curve=4*t*(1-t),slope=4-8*t;
    const up=curve*arch+lift*crest*(.5+.5*Math.sin(Math.PI*t));
    const tx=ux*length+bow*slope,tz=uz*length-arch*slope/sy;
    const width=offset*s*(1+.22*crest)/Math.hypot(tx,tz);
    return {x:from.x+along*ux+curve*bow-tz*width,y:from.y+along*uz*sy+tx*sy*width-up};
  };
  return {point,head,s,pad:Math.ceil(25*s+Math.abs(bow)+4),rise:Math.ceil(arch+lift)};
}

function drawRibbon(c,shape,neutral,wave){
  const {point,head,s}=shape;
  const tail=point(0,wave),tip=point(1,wave),rim=new Path2D(),fold=new Path2D();
  const trace=(path,p)=>path.lineTo(p.x,p.y);
  const edge=(t,side)=>point(t,wave,side*(6+t*2));
  const first=edge(0,-1);
  for(const path of [rim,fold]){
    path.moveTo(first.x,first.y);
    for(let i=1;i<=36;i++)trace(path,edge(i*head/36,-1));
    trace(path,point(head-.025,wave,-17));trace(path,tip);
  }
  trace(rim,point(head-.025,wave,17));
  for(let i=36;i>=0;i--)trace(rim,edge(i*head/36,1));
  trace(rim,point(.075,wave));rim.closePath();
  for(let i=35;i>=0;i--)trace(fold,point(i/36,wave));
  fold.closePath();
  const ink=c.createLinearGradient(tail.x,tail.y,tip.x,tip.y);
  ink.addColorStop(0,neutral?'#aa641a':'#92291f');
  ink.addColorStop(.64,neutral?'#ffb32c':'#f64422');
  ink.addColorStop(1,neutral?'#ffe384':'#ff8352');
  c.save();c.lineJoin='round';c.shadowColor='#1d0e09bc';c.shadowBlur=3*s;c.shadowOffsetY=2*s;
  c.strokeStyle='#45190e';c.lineWidth=3.4*s;c.stroke(rim);c.shadowColor='transparent';
  c.fillStyle=ink;c.fill(rim);c.clip(rim);
  c.fillStyle='#ffe8ac56';c.fill(fold);
  // Gilt crease and a moving glint on the lifted section of the paper.
  if(wave>-.32&&wave<1.32){
    const p=point(Math.max(0,Math.min(1,wave)),wave),r=28*s;
    const glow=c.createRadialGradient(p.x,p.y,0,p.x,p.y,r);
    glow.addColorStop(0,'#fff1b5ad');glow.addColorStop(1,'#ffe4a000');
    c.globalAlpha=Math.min(1,(wave+.32)*4,(1.32-wave)*4);c.fillStyle=glow;c.fill(rim);
  }
  c.restore();c.strokeStyle='#ffe2a0';c.lineWidth=1.35*s;c.stroke(rim);
}

// The small overlay shares its clock with CSS opacity. No terrain redraws while aiming.
export function paintAttackArrow(layer,from,to,aim,dpr,sy){
  const key=[from.x,from.y,to.x,to.y,dpr,aim.neutral,aim.ranged,aim.nuclear,sy].join(':');
  if(!layer.hidden&&layer.dataset.projection===key)return;
  const shape=arrowGeometry(from,to,aim,sy);
  if(!shape){layer.hidden=true;return;}
  const {pad,rise}=shape;
  const left=Math.max(-pad,Math.floor(Math.min(from.x,to.x))-pad);
  const top=Math.max(-pad,Math.floor(Math.min(from.y,to.y))-pad-rise);
  const width=Math.min(innerWidth+pad,Math.ceil(Math.max(from.x,to.x))+pad)-left;
  const height=Math.min(innerHeight+pad,Math.ceil(Math.max(from.y,to.y))+pad)-top;
  if(width<=0||height<=0){layer.hidden=true;return;}
  layer.dataset.projection=key;
  layer.width=Math.ceil(width*dpr);layer.height=Math.ceil(height*dpr);
  Object.assign(layer.style,{left:left+'px',top:top+'px',width:width+'px',height:height+'px'});
  layer.hidden=false;
  const c=layer.getContext('2d');
  c.scale(dpr,dpr);c.translate(-left,-top);
  cancelAnimationFrame(layer.inkFrame);
  let last;
  const paint=()=>{
    if(layer.hidden||!layer.isConnected)return;
    const clock=layer.getAnimations()[0];
    const progress=clock?.effect.getComputedTiming().progress??1;
    const wave=Math.min(1.32,progress*4-.32);
    if(wave!==last){
      c.clearRect(left,top,width+1,height+1);
      drawRibbon(c,shape,aim.neutral,wave);last=wave;
    }
    if(clock)layer.inkFrame=requestAnimationFrame(paint);
  };
  paint();
}
