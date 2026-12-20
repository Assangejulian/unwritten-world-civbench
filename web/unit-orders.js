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
  const row=(name,value,base=false)=>`<div class="duel-mod${base?' base':''}"><span>${esc(name)}</span><b class="${base?'':value>0?'gain':'cost'}">${!base&&value>0?'+':''}${fmt(value)}</b></div>`;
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
    const active=mods.length>5?[...mods].sort((x,y)=>Math.abs(y.value)-Math.abs(x.value)):mods;
    const visible=active.length>5?active.slice(0,4):active;
    const compact=active.slice(visible.length);
    const stack=compact.length?row('其余 '+compact.length+' 项',compact.reduce((s,m)=>s+m.value,0)):'';
    return `<article data-side="${offense?'own':'enemy'}" class="${fatal?'fatal':''}">
      <div class="duel-head">${portrait}<div class="duel-name"><small data-unit-faction>${esc(faction)}</small><strong>${esc(name)}</strong></div>
      <div class="duel-strength" aria-label="${role}战斗力 ${fmt(strength)}"><b>${fmt(strength)}</b></div></div>
      ${meter(life)}${isCity&&wall?meter(wall,true):''}
      <div class="duel-mods">${row('基础',base,true)}
      ${visible.map(m=>row(labels[m.key]||m.key,m.value)).join('')}${stack}</div>
    </article>`;
  };
  panel.innerHTML=`<div class="duel-pair">${side(b,false)}${side(a,true)}</div>
    <div class="duel-result ${grade}"><div class="duel-verdict">${mark(!own.after||!foe.after&&!city?'skull':h.ranged?'bow':'blades')}<b>${result}</b></div>
      ${declaration?'<div class="duel-note declare">中立</div>':note?'<div class="duel-note">'+esc(note)+'</div>':''}</div>`;
  for(const img of panel.querySelectorAll('img'))img.onerror=()=>img.remove();
  return panel;
}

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

// Keep the moving ink on a small independent layer. The map only reprojects it
// when the camera or target changes. CSS handles the hop even on a still map.
export function paintAttackArrow(layer,from,to,aim,dpr){
  const {ranged,neutral}=aim;
  const dx=to.x-from.x,dy=to.y-from.y,d=Math.hypot(dx,dy);
  if(d<9){layer.hidden=true;return;}
  const key=[from.x,from.y,to.x,to.y,dpr,neutral,ranged].join(':');
  if(!layer.hidden&&layer.dataset.projection===key)return;
  layer.dataset.projection=key;
  const scale=Math.min(1.15,d/114),length=d-36*scale;
  const bend=(dx<0?-1:1)*Math.min(length*(ranged ? .29 : .15),ranged?82:24);
  const head=length-20*scale,wide=4.7*scale;
  const height=x=>-4*bend*(x/length)*(1-x/length);
  const y=height(head),angle=Math.atan2(-y,length-head);
  const wing=12*scale*Math.sin(angle),wingY=12*scale*Math.cos(angle);
  const pad=Math.ceil(Math.abs(bend)+18*scale+3);
  const left=Math.floor(Math.min(from.x,to.x))-pad,top=Math.floor(Math.min(from.y,to.y))-pad;
  const width=Math.ceil(Math.abs(dx))+2*pad,heightPx=Math.ceil(Math.abs(dy))+2*pad;
  layer.width=Math.ceil(width*dpr);layer.height=Math.ceil(heightPx*dpr);
  Object.assign(layer.style,{left:left+'px',top:top+'px',width:width+'px',height:heightPx+'px'});
  layer.style.setProperty('--hop',-Math.round(7*scale)+'px');
  layer.hidden=false;
  const c=layer.getContext('2d');
  c.save();
  c.scale(dpr,dpr);
  c.translate(from.x-left,from.y-top);c.rotate(Math.atan2(dy,dx));c.translate(16*scale,0);
  const ribbon=new Path2D();
  ribbon.moveTo(0,-wide);
  ribbon.quadraticCurveTo(head/2,-2*bend*head/length-wide,head,y-wide);
  ribbon.lineTo(head+wing,y-wingY);
  ribbon.lineTo(length,0);
  ribbon.lineTo(head-wing,y+wingY);
  ribbon.lineTo(head,y+wide);
  ribbon.quadraticCurveTo(head/2,-2*bend*head/length+wide,0,wide);
  ribbon.lineTo(6*scale,height(6*scale));ribbon.closePath();
  const ink=c.createLinearGradient(0,0,length,0);
  ink.addColorStop(0,neutral?'#a45a13':'#8b2024');
  ink.addColorStop(.66,neutral?'#ffad1b':'#ee3d22');
  ink.addColorStop(1,neutral?'#ffe891':'#ff8051');
  c.lineJoin='round';c.shadowColor='#180901ae';c.shadowBlur=3*scale;c.shadowOffsetY=2*scale;
  c.strokeStyle='#401b0e';c.lineWidth=3.9*scale;c.stroke(ribbon);
  c.shadowColor='transparent';c.fillStyle=ink;c.fill(ribbon);
  c.strokeStyle='#ffe2a0';c.lineWidth=1.4*scale;c.stroke(ribbon);
  c.clip(ribbon);c.beginPath();c.moveTo(0,0);
  c.quadraticCurveTo(length/2,-2*bend,length,0);c.lineTo(length,-d);c.lineTo(0,-d);
  c.fillStyle='#ffefbe44';c.fill();
  c.restore();
}
