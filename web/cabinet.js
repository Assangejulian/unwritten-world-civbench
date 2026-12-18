import {objet} from './court-art.js';
import {ERAS} from '/rules.mjs';
import {yieldArt} from './yield-art.js';

const name=(game,w)=>w.maker===undefined?'来源待考':w.battlefield?(game.players[w.maker]?.short||'来源待考'):'遗存 '+String(w.maker+1).padStart(2,'0');
const relic=w=>w.battlefield?'blade':w.title.includes('沉船')?'jar':['seal','tablet','jar'][w.id%3];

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
    return `<button type="button" class="cab-stand${work?' filled':''}${work?.transfer?' travelling':''}" ${enabled?'':'disabled'} ${canPick?`data-relic="${w.id}" draggable="true" aria-pressed="false"`:''} ${!work&&active&&s?`data-vacant="${html(s.id)}"`:''} title="${html([work?.title,origin,note].filter(Boolean).join(' · '))}">
      <span>${work?objet(relic(work)):'<i>＋</i>'}</span><b>${html(note)}</b><small>${html(origin)}</small></button>`;
  };
  const cases=[...rooms].map(([id,row])=>{
    const shown=row.filter(s=>s.active).map(s=>mounted.get(s.id)).filter(w=>w&&!w.transfer);
    const era=shown[0]?.era, themed=shown.length===3&&era!==undefined&&shown.every(w=>w.era===era&&w.maker!==undefined)&&new Set(shown.map(w=>(w.battlefield?'c':'s')+w.maker)).size===3;
    const sum=k=>shown.reduce((n,w)=>n+(w[k]||0),0)*(themed?2:1)*(k==='tourism'&&player.techs?.includes('radio')?2:1);
    const city=game.cities.find(c=>c.id===id);
    return `<article class="cab-case${themed?' themed':''}" data-case="${id}"><div class="cab-glass">
      <strong>${html(city?.name||'考古馆')}</strong><div class="cab-rack">${row.map(s=>stand(s)).join('')}</div></div>
      <div class="cab-plate">${themed?html(ERAS[era])+' · 三源特展 ×2':row.some(s=>s.active)?'考古博物馆　'+shown.length+' / 3':'展馆待修复'}</div>
      <div class="cab-income">${yieldArt('culture')} ${sum('culture')}　<svg width="19" height="19" viewBox="0 0 24 24" fill="none" stroke="#9fdad5" stroke-width="1.7" role="img" aria-label="旅游"><circle cx="12" cy="12" r="10"/><ellipse cx="12" cy="12" rx="4.5" ry="10"/><path d="M2 12h20M4 6q8 4 16 0M4 18q8-4 16 0"/></svg> ${sum('tourism')}</div></article>`;
  }).join('');
  const stored=items.filter(w=>w.slot===null&&!w.transfer);
  return `<section class="curio" aria-label="帝国珍奇柜"><div class="cab-rail"><button data-scroll-case="-1" aria-label="上一个展柜">‹</button><div class="cab-cases">${cases||'<p>建成考古博物馆后，这里会开放三个展位。</p>'}</div><button data-scroll-case="1" aria-label="下一个展柜">›</button></div>
    <details class="cab-drawer" ${stored.length?'open':''}><summary>修复抽屉 · ${stored.length}</summary><div class="cab-storage">${stored.map(w=>stand(null,w)).join('')}<button type="button" data-vacant="conservation" disabled>收入抽屉</button></div></details>
    <output aria-live="polite">同一时代，三种来源 · 文化与旅游翻倍</output></section>`;
}

export function wireCabinet(root,{player,act,prefs}){
  const cases=root.querySelector('.cab-cases'), note=root.querySelector('output');
  const buttons=sel=>[...root.querySelectorAll(sel)];
  const drawer=root.querySelector('.cab-drawer');
  const align=i=>{const card=cases.children[i];if(card)cases.scrollLeft=card.offsetLeft-(cases.clientWidth-card.offsetWidth)/2;};
  if(prefs.city!=null)align([...cases.children].findIndex(c=>+c.dataset.case===prefs.city));
  buttons('[data-scroll-case]').forEach(b=>b.onclick=()=>cases.scrollBy({left:+b.dataset.scrollCase*(cases.firstElementChild.offsetWidth+14)}));
  let chosen=null,busy=false;
  const pick=b=>{
    if(busy)return;
    chosen=b;
    buttons('[data-relic]').forEach(x=>x.setAttribute('aria-pressed',String(x===b)));
    root.classList.toggle('moving',!!b);
    const store=root.querySelector('[data-vacant="conservation"]');
    store.disabled=!b||drawer.contains(b);
    if(b&&!buttons('.cab-case [data-vacant]').length)drawer.open=true;
    note.textContent=b?b.title+'　·　选择空位，调馆需一回合':'同一时代，三种来源 · 文化与旅游翻倍';
  };
  buttons('[data-relic]').forEach(b=>{
    b.onclick=()=>pick(chosen===b?null:b);
    b.ondragstart=e=>{pick(b);e.dataTransfer.setData('text/plain',b.dataset.relic);e.dataTransfer.effectAllowed='move';};
  });
  buttons('[data-vacant]').forEach(b=>{
    b.ondragover=e=>{if(chosen&&!b.disabled)e.preventDefault();};
    b.ondrop=e=>{e.preventDefault();if(chosen&&e.dataTransfer.getData('text/plain')===chosen.dataset.relic)b.click();};
    b.onclick=async()=>{
      if(busy||b.disabled)return;
      if(!chosen){note.textContent='先点选一件文物，再选择展位';return;}
      busy=true;
      prefs.city=Number(b.closest('[data-case]')?.dataset.case??chosen.closest('[data-case]')?.dataset.case);
      try{await act({type:'moveGreatWork',work:+chosen.dataset.relic,slot:b.dataset.vacant},player.id,{rethrow:true});}
      catch{note.textContent='展位状态已变，请重新选择。';}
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
  box.innerHTML=`<strong>沉船遗珍 · 修复抽屉</strong><div class="cab-pieces">${['0,0 100,0 100,31 57,43 38,31 0,40','0,40 38,31 57,43 100,31 100,65 50,60 39,73 0,61','0,61 39,73 50,60 100,65 100,100 0,100'].map((line,i)=>`<button aria-label="旋转第 ${i+1} 片" style="--cut:polygon(${line.split(' ').map(pair=>pair.split(',').join('% ')+'%').join(',')})">${objet('jar')}</button>`).join('')}</div><output>轻点碎片，拼合双耳瓶</output><footer><button data-back>返回</button><button data-send disabled>送入展柜</button></footer>`;
  root.append(box);
  const turns=[3,1,2],send=box.querySelector('[data-send]');
  const back=()=>{box.remove();sheet.hidden=false;};
  box.querySelector('[data-back]').onclick=back;
  box.querySelectorAll('.cab-pieces button').forEach((b,i)=>{
    const turn=()=>b.style.setProperty('--turn',(turns[i]*90)+'deg');
    turn();b.onclick=()=>{
      turns[i]=(turns[i]+1)%4;turn();
      b.disabled=!turns[i];send.disabled=turns.some(Boolean);
      if(!send.disabled){box.classList.add('assembled');box.querySelector('output').textContent='双耳瓶已修复';}
    };
  });
  send.onclick=()=>{back();confirm();};
}
