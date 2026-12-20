import {unitModelKey} from './great-person-art.js';

// Stroke icons share a 24-unit grid and inherit the side's accent.
const strokes={
  blades:'M3 3l4 1 12 13-2 2L4 7z M14 20l6-6 M18 18l3 3 M21 3l-4 1-5 6 2 2 6-5z M10 14l-4 5-2-2 4-5 M4 14l6 6 M6 18l-3 3',
  bow:'M4 3Q20 4 21 20L4 3 M4 20L19 5 M14 5h5v5 M3 16v5h5',
  shield:'M12 2l8 3v7q0 6-8 10-8-4-8-10V5z M12 5v13',
  heart:'M12 20L3 11C-1 4 8 1 12 7 16 1 25 4 21 11Z',
  wall:'M3 21V5h4v4h3V5h4v4h3V5h4v16z M3 13h18 M9 13v4h12 M3 17h3 M14 17v4',
  tower:'M3 21V9h4v3h3V4h4v8h3V9h4v12z M2 21h20 M9 21v-4q3-4 6 0v4 M8 4h8L12 1z M3 14h3 M18 14h3',
  star:'M12 2l3 6 7 1-5 5 1 7-6-3-6 3 1-7-5-5 7-1z',
  peak:'M1 20l8-14 8 14z M13 12l3-6 7 14h-4 M6 12l3 2 3-2',
  standard:'M5 22V3q3-2 8 0t8 0v10q-3 2-8 0t-8 0',
  wound:'M9 3h6v6h6v6h-6v6H9v-6H3V9h6z',
  arrows:'M2 12h8M6 8l4 4-4 4 M22 12h-8M18 8l-4 4 4 4',
  eye:'M1 12Q12-3 23 12 12 27 1 12Z M16 12a4 4 0 1 1-8 0 4 4 0 1 1 8 0',
  age:'M4 3h16M4 21h16M7 3v5l10 8v5M17 3v5L7 16v5',
  supply:'M2 7l10-5 10 5v10l-10 5-10-5z M2 7l10 5 10-5 M12 12v10 M7 5l10 5v4',
  fleet:'M12 2v14 M5 9V6h14v3 M2 14l10-4 10 4-4 6 M2 21q3-2 5 0t5 0 5 0 5 0',
  skull:'M6 16Q2 15 3 9a9 8 0 0 1 18 0q1 6-3 7v5H6z M7 11h2M15 11h2 M10 21v-3M14 21v-3',
  up:'M3 17l9-10 9 10-9-5z',down:'M3 7l9 10 9-10-9 5z',even:'M4 9h16 M4 15h16'
};
const mark=name=>`<svg viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round" stroke-linecap="round"><path d="${strokes[name]}"/></svg>`;
const badges={
  wall:['walls','fort'],shield:['homeland','fortified','bastion','homePolicy','cityScreen','cityAdvances'],
  wound:['wounded'],age:['epoch','dedication','advances'],supply:['supplyShortage','fieldSupply'],
  standard:['leader','government','civilization','nationalism','national','governor','foreignMinistry'],
  peak:['hill','woods','marsh','natural','river','terrainTraining'],fleet:['carrierGroup','antiSubmarine','antiNaval','embarked'],
  arrows:['flanking','support','formation','combinedLimit','militaryAlliance'],eye:['intelligence'],
  blades:['assault','infantryCounter','antiCavalry','siegeVsUnit','consumable']
};
const badgeFor=key=>Object.keys(badges).find(k=>badges[k].includes(key))||'star';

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
  const {a,b,city,hint:h,labels,units,attackerFaction,defenderFaction,esc,fmt,preview}=options;
  const {own,foe,wall,result,grade,note}=duelOutcome(options);
  const panel=document.createElement('section');
  panel.id=preview?'combat-hover':'combat-forecast';
  panel.className='duel';
  panel.setAttribute('role',preview?'status':'dialog');
  panel.setAttribute('aria-label','战斗预估 · '+result);
  const meter=({before,after,cap,loss},isWall=false)=>{
    const label=isWall?'城墙':'生命';
    const delta=loss?'−'+loss:'无损';
    return `<div class="duel-meter${isWall?' wall':''}" data-before="${before}" data-after="${after}" data-max="${cap}" title="${label} ${before} / ${cap} · 预计${delta}">
      <div>${mark(isWall?'wall':'heart')}<span>${before} → <b>${after}</b>${cap!==100?' / '+cap:''}</span><em>${delta}</em></div>
      <div class="duel-bar" role="img" aria-label="${label} ${before} / ${cap}，预计剩余 ${after}"><i style="width:${after/cap*100}%"></i><s style="width:${loss/cap*100}%"></s></div>
    </div>`;
  };
  const row=(icon,name,value,base=false)=>`<div class="duel-mod${base?' base':''}">${mark(icon)}<span>${esc(name)}</span><b class="${base?'':value>0?'gain':'cost'}">${!base&&value>0?'+':''}${fmt(value)}</b></div>`;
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
    const active=preview&&mods.length>5?[...mods].sort((x,y)=>Math.abs(y.value)-Math.abs(x.value)):mods;
    const visible=preview&&active.length>5?active.slice(0,4):active;
    const compact=active.slice(visible.length);
    const stack=compact.length?row('arrows','其余 '+compact.length+' 项',compact.reduce((s,m)=>s+m.value,0)):'';
    return `<article data-side="${offense?'own':'enemy'}" class="${fatal?'fatal':''}">
      <div class="duel-head">${portrait}<div class="duel-name"><small data-unit-faction>${esc(faction)}</small><strong>${esc(name)}</strong></div>
      <div class="duel-strength" aria-label="${role}战斗力 ${fmt(strength)}"><b>${fmt(strength)}</b><small>${role}</small></div></div>
      ${meter(life)}${isCity&&wall?meter(wall,true):''}
      <div class="duel-mods">${row(offense?h.ranged?'bow':'blades':'shield','基础战力',base,true)}
      ${visible.map(m=>row(badgeFor(m.key),labels[m.key]||m.key,m.value)).join('')}${stack}</div>
    </article>`;
  };
  panel.innerHTML=`<div class="duel-pair">${side(b,false)}${side(a,true)}<div class="duel-seal">${mark(h.ranged?'bow':'blades')}</div></div>
    <div class="duel-result ${grade}">${mark(!own.after||!foe.after&&!city?'skull':grade)}<small>预计</small><b>${result}</b>${note?'<span>'+esc(note)+'</span>':''}</div>
    ${preview?'':'<footer><button type="button" data-abort>取消</button><button type="button" data-engage>'+mark(h.ranged?'bow':'blades')+(h.civilianCapture?'确认俘虏':'确认攻击')+'</button></footer>'}`;
  for(const img of panel.querySelectorAll('img'))img.onerror=()=>img.remove();
  return panel;
}
