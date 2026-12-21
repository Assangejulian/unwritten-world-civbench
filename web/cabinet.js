import {objet} from './court-art.js';
import {ERAS} from '/rules.mjs';
import {yieldArt} from './yield-art.js';

const name=(game,w)=>w.maker===undefined?'来源待考':w.battlefield?(game.players[w.maker]?.short||'来源待考'):'遗存 '+String(w.maker+1).padStart(2,'0');
const RELIC_POOL=['jade','jar','tablet','ding','mask','seal','chalice','crown','astrolabe','blade'];
const relic=w=>{
  const kind=w.battlefield?.kind;
  if(kind==='nuclear')return 'trinitite';
  if(kind==='capital')return (w.era??0)<=1?'tablet':'crown';
  if(kind==='shipwreck')return (w.id||0)%2===0?'jar':'astrolabe';
  if(kind==='battle')return (w.era??0)>=3?'flintlock':(w.id||0)%2===0?'blade':'mask';
  if(w.title?.includes('沉船'))return 'jar';
  return RELIC_POOL[Math.abs((w.era||0)*3+(w.maker||0)*5+(w.id||0))%RELIC_POOL.length];
};

export function cabinet(game,player,html,control){
  const {works=[],slots=[]}=player.greatPeople||game.greatPeople||{};
  const rooms=new Map(),items=works.filter(w=>w.type==='artifact');
  for(const s of slots.filter(s=>s.type==='artifact')){
    if(!rooms.has(s.city))rooms.set(s.city,[]);
    rooms.get(s.city).push(s);
  }
  const mounted=new Map(items.map(w=>[w.slot,w])),reserved=new Map(items.filter(w=>w.transfer).map(w=>[w.transfer.slot,w]));
  const stand=(s,w=mounted.get(s?.id))=>{
    const incoming=s&&reserved.get(s.id), work=w||incoming,active=!s||s.active;
    const canPick=control&&w&&!work.transfer, enabled=canPick||control&&!work&&active;
    const note=incoming?'运入中':w?.transfer?'运出中':!active?'待维修':work?ERAS[work.era]||'年代待考':'空位';
    const origin=work?name(game,work):'';
    return `<button type="button" data-stand="${html(s?.id??'conservation')}" class="cab-stand${work?' filled':''}${work?.transfer?' travelling':''}" ${enabled?'':'disabled'} ${canPick?`data-relic="${w.id}" draggable="true" aria-pressed="false"`:''} ${!work&&active&&s?`data-vacant="${html(s.id)}"`:''} title="${html([work?.title,origin,note].filter(Boolean).join(' · '))}">
      <span>${work?objet(relic(work)):'<i aria-hidden="true">＋</i>'}</span><b>${html(note)}</b><small>${html(origin)}</small></button>`;
  };
  const cases=[...rooms].map(([id,row])=>{
    const shown=row.filter(s=>s.active).map(s=>mounted.get(s.id)).filter(w=>w&&!w.transfer);
    const era=shown[0]?.era;
    const origins=new Set(shown.filter(w=>w.maker!==undefined).map(w=>(w.battlefield?'c':'s')+w.maker));
    const sameEra=shown.length>=2&&era!==undefined&&shown.every(w=>w.era===era);
    const uniqueOrigins=shown.length>=2&&origins.size===shown.length;
    const themed=shown.length===3&&era!==undefined&&shown.every(w=>w.era===era&&w.maker!==undefined)&&origins.size===3;
    const sum=k=>shown.reduce((n,w)=>n+(w[k]||0),0)*(themed?2:1)*(k==='tourism'&&player.techs?.includes('radio')?2:1);
    const city=game.cities.find(c=>c.id===id);
    const hasActive=row.some(s=>s.active);
    const plate=themed
      ? `<div class="cab-plate"><span>✦ ${html(ERAS[era])} · 三源特展</span><b>×2</b></div>`
      : hasActive
        ? `<div class="cab-plate"><span>考古馆 ${shown.length}/3</span><em class="${sameEra?'ok':''}">${sameEra?'✓':'○'} 同时代</em><em class="${uniqueOrigins?'ok':''}">${uniqueOrigins?'✓':'○'} 异来源</em></div>`
        : '<div class="cab-plate"><span>展馆待修复</span></div>';
    return `<article class="cab-case${themed?' themed':''}" data-case="${id}"><div class="cab-glass">
      <div class="cab-motes" aria-hidden="true"></div>
      <strong>${html(city?.name||'考古馆')}</strong><div class="cab-rack">${row.map(s=>stand(s)).join('')}</div></div>
      ${plate}
      <div class="cab-income">${['culture','tourism'].map(k=>`<span class="yield-amount">${yieldArt(k)}<b>${sum(k)}</b></span>`).join('')}${themed?'<em class="theme-mult">双倍</em>':''}</div></article>`;
  }).join('');
  const stored=items.filter(w=>w.slot===null&&!w.transfer);
  return `<section class="curio" aria-label="帝国珍奇柜"><div class="cab-rail"><button data-scroll-case="-1" aria-label="上一个展柜">‹</button><div class="cab-cases">${cases||'<p>建成考古博物馆后，这里会开放三个展位。</p>'}</div><button data-scroll-case="1" aria-label="下一个展柜">›</button></div>
    <details class="cab-drawer" ${stored.length?'open':''}><summary>修复抽屉 · ${stored.length}</summary><div class="cab-storage">${stored.map(w=>stand(null,w)).join('')}<button type="button" data-vacant="conservation" disabled>收入抽屉</button></div></details>
    <output aria-live="polite">拖拽或点选文物调整展位</output></section>`;
}

export function wireCabinet(root,{player,act,prefs}){
  const cases=root.querySelector('.cab-cases'), note=root.querySelector('output');
  const buttons=sel=>[...root.querySelectorAll(sel)];
  const drawer=root.querySelector('.cab-drawer');
  const cards=buttons('[data-case]'),arrows=buttons('[data-scroll-case]');
  const align=(card,instant=false)=>{
    if(card)cases.scrollTo({left:card.offsetLeft-(cases.clientWidth-card.offsetWidth)/2,behavior:instant?'instant':'auto'});
  };
  const edges=()=>{
    arrows[0].disabled=cases.scrollLeft<2;
    arrows[1].disabled=cases.scrollLeft+cases.clientWidth>=cases.scrollWidth-2;
  };
  const update=()=>{
    const mid=cases.scrollLeft+cases.clientWidth/2;
    const near=cards.find(c=>Math.abs(c.offsetLeft+c.offsetWidth/2-mid)<=c.offsetWidth/2+1);
    if(near)prefs.city=+near.dataset.case;
    edges();
  };
  if(prefs.city!=null)align(cards.find(c=>+c.dataset.case===prefs.city),true);
  arrows.forEach(b=>b.onclick=()=>{
    const offset=cases.scrollLeft+cases.clientWidth/2;
    const nearest=cards.reduce((a,c)=>Math.abs(c.offsetLeft+c.offsetWidth/2-offset)<Math.abs(a.offsetLeft+a.offsetWidth/2-offset)?c:a,cards[0]);
    align(cards[cards.indexOf(nearest)+Number(b.dataset.scrollCase)]);
  });
  cases.addEventListener('scroll',update);
  edges();requestAnimationFrame(edges);
  if(prefs.delivered){
    const slot=buttons('.cab-stand').find(el=>el.dataset.stand===prefs.delivered);
    if(slot?.classList.contains('filled')){
      slot.classList.add('seated');slot.closest('.cab-case')?.classList.add('changed');
      delete prefs.delivered;
    }
  }
  let chosen=null,busy=false;
  const clearHover=()=>buttons('.drop-hover').forEach(x=>x.classList.remove('drop-hover'));
  const pick=b=>{
    if(busy)return;
    chosen=b;
    clearHover();
    buttons('[data-relic]').forEach(x=>x.setAttribute('aria-pressed',String(x===b)));
    root.classList.toggle('moving',!!b);
    const store=root.querySelector('[data-vacant="conservation"]');
    store.disabled=!b||drawer.contains(b);
    if(b&&!buttons('.cab-case [data-vacant]').length)drawer.open=true;
    note.textContent=b?`已拾取「${b.title.split(' · ')[0]}」 · 点击发光空位调馆`:'拖拽或点选文物调整展位';
  };
  buttons('[data-relic]').forEach(b=>{
    b.onclick=()=>pick(chosen===b?null:b);
    b.ondragend=e=>{clearHover();if(e.dataTransfer.dropEffect==='none'&&!busy)pick(null);};
    b.ondragstart=e=>{pick(b);e.dataTransfer.setData('text/plain',b.dataset.relic);e.dataTransfer.effectAllowed='move';};
  });
  buttons('[data-vacant]').forEach(b=>{
    b.ondragenter=e=>{if(chosen&&!b.disabled){e.preventDefault();b.classList.add('drop-hover');}};
    b.ondragleave=()=>b.classList.remove('drop-hover');
    b.ondragover=e=>{if(chosen&&!b.disabled){e.preventDefault();b.classList.add('drop-hover');}};
    b.ondrop=e=>{e.preventDefault();clearHover();if(chosen&&e.dataTransfer.getData('text/plain')===chosen.dataset.relic)b.click();};
    b.onclick=async()=>{
      if(busy||b.disabled)return;
      if(!chosen){note.textContent='先点选一件文物，再选择展位';return;}
      busy=true;
      prefs.city=Number(b.closest('[data-case]')?.dataset.case??chosen.closest('[data-case]')?.dataset.case);
      prefs.delivered=b.dataset.vacant;
      try{await act({type:'moveGreatWork',work:+chosen.dataset.relic,slot:b.dataset.vacant},player.id,{rethrow:true});}
      catch{delete prefs.delivered;note.textContent='展位状态已变，请重新选择。';}
      finally{busy=false;}
    };
  });
}

// The unfired order is kept in the mission dialog. Cancelling a repair never consumes a charge.
export function restoreWreck(root,confirm){
  if(root.querySelector('.cab-repair'))return;
  const sheet=root.querySelector('.mission-sheet');
  sheet.hidden=true;
  const box=document.createElement('div');
  box.className='curio cab-repair';
  box.innerHTML=`<strong>沉船遗珍 · 金缮修复案</strong><div class="cab-pieces">${['0,0 100,0 100,31 57,43 38,31 0,40','0,40 38,31 57,43 100,31 100,65 50,60 39,73 0,61','0,61 39,73 50,60 100,65 100,100 0,100'].map((line,i)=>`<button type="button" aria-label="旋转第 ${i+1} 片" style="--cut:polygon(${line.split(' ').map(pair=>pair.split(',').join('% ')+'%').join(',')})"><span>${objet('jar')}</span></button>`).join('')}<svg class="kintsugi-overlay" viewBox="0 0 100 100" aria-hidden="true"><path class="join" d="M22 35 L38 31 L57 43 L78 36 M17 65 L39 73 L50 60 L82 63"/></svg></div><output>轻点碎片归位，金缮合瓶</output><footer><button data-back>返回</button><button data-send disabled>送入展柜</button></footer>`;
  root.append(box);
  const motion=matchMedia('(prefers-reduced-motion:no-preference)');
  const turns=[3,1,2],send=box.querySelector('[data-send]');
  const back=()=>{box.remove();sheet.hidden=false;};
  box.querySelector('[data-back]').onclick=back;
  box.querySelectorAll('.cab-pieces button').forEach((b,i)=>{
    const turn=()=>b.style.setProperty('--turn',(turns[i]*90)+'deg');
    turn();b.onclick=()=>{
      ++turns[i];turn();
      b.disabled=turns[i]%4===0;
      if(b.disabled)b.setAttribute('aria-label',`第 ${i+1} 片已归位`);
      if(turns.every(n=>n%4===0)){
        box.classList.add('assembled');
        const finish=()=>{send.disabled=false;box.querySelector('output').textContent='✦ 双耳瓶已金缮修复';};
        if(motion.matches)setTimeout(finish,660);else finish();
      }
    };
  });
  send.onclick=()=>{back();confirm();};
}
