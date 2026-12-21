import {ERAS} from '/rules.mjs';

const media=[
 ['驿传','八百里加急','羽檄','courier'],
 ['邸报','王城布告','木刻印本','woodcut'],
 ['晨报','号外','电传专号','press'],
 ['快讯','紧急直播','BREAKING NEWS','signal']
];
const esc=v=>String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const tone=e=>['battle','conquest','war'].includes(e.type)||/宣战|战火/.test(e.text)?'war':e.type==='wonder'?'wonder':['diplomacy','congress','alliance'].includes(e.type)?'court':'other';
const printed=e=>e.type!=='order'&&e.text;
const visible=(g,e)=>{const t=g.map.tiles[e.tile];return t&&!t.hidden&&t.visible!==false?t:null;};
const routeList=(g,p)=>(g.tradeRoutes||g.routes||[]).filter(r=>r.owner===p.id);
const city=(g,id)=>id<0?g.cityStates?.states.find(s=>-s.id-1===id):g.cities.find(c=>c.id===id)||g.rememberedCities?.find(c=>c.id===id);
const merchants=(g,p)=>g.units.filter(u=>u.owner===p.id&&u.type==='trader'&&u.moves>0&&!u.acted&&!u.activity&&u.tradeHome!=null);
export function abacus(g,p){
  const running=routeList(g,p),available=merchants(g,p),cap=p.tradeCapacity||0,total=Math.max(cap,running.length);
  if(!total)return '';
  const beads=Array.from({length:total},(_,i)=>{
    const r=running[i],u=available[i-running.length],label=r?(city(g,r.from)?.name||'')+' → '+(city(g,r.to)?.name||'目的地')+' · 余 '+r.remaining+' 回合':u?'待命 · '+(city(g,u.tradeHome)?.name||'商人'):g.settings?.traderRules?'空位 · 暂无待命商人':'选择商路';
    return `<button type="button" data-bead="${i}"${u?' data-merchant="'+u.id+'"':''} class="${r?'working':u||!g.settings?.traderRules?'ready':'empty'}" title="${esc(label)}" aria-label="${esc(label)}"><i></i></button>`;
  }).join('');
  return `<div class="trade-rack" role="group" aria-label="商路 ${running.length} / ${cap}"><span>${running.length}<small> / ${cap}</small></span><div>${beads}</div></div>`;
}
export function wireBeads(el,g,p,open){
  const running=routeList(g,p),available=merchants(g,p);
  el.querySelectorAll('[data-bead]').forEach(b=>b.onclick=async()=>{
    if(el.dataset.pending)return;
    const i=+b.dataset.bead,r=running[i],u=available[i-running.length];
    el.dataset.pending='1';
    b.classList.add('preview');
    try{await open({home:r&&city(g,r.from),unit:u,route:r,index:i});}
    finally{delete el.dataset.pending;b.classList.remove('preview');}
  });
}

function story(e,previous,g){
  if(e.type==='wonder'&&/建成了世界奇观|奇观落成/.test(e.text))return '奇观落成';
  if(e.type==='conquest'&&(e.capitalFall||/首都/.test(e.text)||previous?.cities.some(c=>c.tile===e.tile&&c.isCapital)))return '首都陷落';
  if(e.type==='battle'&&e.firstDetonation!==false&&/发动核打击.*爆炸/.test(e.text))return '核爆';
  if(/环球航行|环游世界|环球航路/.test(e.text))return '环球航行';
  if(/世界大战/.test(e.text))return '世界大战';
  if(/宣战|开战/.test(e.text)){
    const warring=x=>x.players.filter(p=>p.alive&&Object.values(p.relations||{}).some(r=>r?.status==='war')).length;
    const n=Math.max(4,Math.ceil(g.players.filter(p=>p.alive).length*.6));
    if(previous&&warring(previous)<n&&warring(g)>=n)return '世界大战';
  }
}
function mast(kind){
  return ['<i class="wax"></i>','<i class="broadsheet"></i>','<i class="ticker"></i>','<i class="scope"></i>'][kind];
}
const motion=()=>!matchMedia('(prefers-reduced-motion:reduce)').matches;
const readable=(e,g)=>Number.isInteger(e.tile)&&g.map.tiles[e.tile]&&!g.map.tiles[e.tile].hidden;

export function createDesk(app,{renderer,audio,openTrade,locate,canInterrupt}){
  const hud=document.createElement('aside'),paper=document.createElement('dialog');
  hud.id='dispatch-desk';paper.id='dispatch-paper';paper.setAttribute('aria-label','世界纪事');
  app.append(hud);document.body.append(paper);
  hud.innerHTML='<div class="desk-rack"></div><button type="button" class="gazette" aria-label="阅读世界纪事"></button>';
  const rack=hud.firstChild,news=hud.lastChild;
  let key,latest=0,read=0,mediaId=0,g,p,pending,opened,stamp,tradeStamp,alarm=0,lastSpecial=-1;
  const leads=new Map(),photos=new Map(),seen=new Set();
  const evs=()=>g.events.filter(printed);
  const issue=e=>`第 ${e.turn} 回合`;
  function paint(){
    const entries=evs(),first=entries[0],unread=entries.filter(e=>e.id>read).length;
    const next=[mediaId,first?.id,first?.text,unread].join('|');
    if(next===stamp)return;
    const fresh=stamp&&unread&&first?.id>read;stamp=next;
    const [caption,,,skin]=media[mediaId];
    news.className='gazette '+skin+' '+(first?tone(first):'other');
    news.title=first?.text||'世界纪事';
    news.innerHTML=`${mast(mediaId)}<strong>${caption}</strong>${unread?`<b>${unread}</b>`:''}`;
    if(fresh&&motion())news.animate([{opacity:.25,transform:'translateX(26px)'},{}],{duration:370,easing:'ease-out'});
  }
  function show(e=null,extra=false){
    if(!g)return;
    const entries=evs(),[caption,title,tag,skin]=media[mediaId];
    const pick=e||entries[0],head=pick&&leads.get(pick.id);
    opened=pick?.id;read=latest;paint();
    const valid=pick&&visible(g,pick);
    if(extra&&head&&valid&&!photos.has(pick.id)){
      const photo=renderer.instance?.pressPhoto?.(valid);
      if(photo)photos.set(pick.id,photo);
      if(photos.size>5)photos.delete(photos.keys().next().value);
    }
    const picture=photos.get(pick?.id);
    const mark=head||({war:'军情',wonder:'营造',court:'外交',other:'纪事'}[pick?tone(pick):'other']);
    const bars=['war','court','wonder','other'].map((k,i)=>`<span>${['军事','外交','建造','民生'][i]}<i style="--level:${Math.round(100*entries.filter(r=>tone(r)===k).length/Math.max(1,entries.length))}%"></i></span>`).join('');
    paper.className=skin+(extra?' extra':'');
    paper.innerHTML=`<section class="dispatch-page"><div class="dispatch-meta"><span>${esc(ERAS[p.era]||ERAS[0])}</span><b>${head?tag:'世界纪事'}</b><button data-dismiss aria-label="合上">×</button></div>
      <header>${mast(mediaId)}<strong>${head?title:caption}</strong><time>${pick?issue(pick):''}</time></header>
      <div class="dispatch-columns"><article>
      <small>◆　${mark}　◆</small>
      <h2>${esc(pick?.text||'暂无消息')}</h2>
      ${picture?`<figure><img alt="事件现场" src="${picture}"></figure>`:`<div class="press-seal">${mast(mediaId)}</div>`}
      ${pick&&readable(pick,g)?'<button data-locate>查看地点　↗</button>':''}
      ${mediaId===3?`<div class="wire-bars" aria-label="近期报道占比">${bars}</div>`:''}</article>
      <nav aria-label="近期消息">${entries.map((r,i)=>`<button data-news="${i}" class="${tone(r)}" aria-pressed="${r===pick}"><time>${issue(r)}${leads.has(r.id)?' · 特讯':''}</time>${esc(r.text)}</button>`).join('')}</nav>
      </div></section>`;
    paper.querySelector('[data-dismiss]').onclick=()=>paper.close();
    const focus=paper.querySelector('[data-locate]');
    if(focus)focus.onclick=()=>{paper.close();if(readable(pick,g))locate(pick.tile);};
    paper.querySelectorAll('[data-news]').forEach(b=>b.onclick=()=>{
      const at=b.parentElement.scrollTop;
      show(entries[+b.dataset.news]);
      paper.querySelector('nav').scrollTop=at;
      paper.querySelector('[aria-pressed=true]')?.focus({preventScroll:true});
    });
    if(!paper.open)paper.showModal();
    if(extra)void audio.feedback(skin);
  }
  paper.addEventListener('keydown',e=>e.stopPropagation());
  paper.onclick=e=>{if(e.target===paper)paper.close();};
  news.onclick=()=>{pending=null;show();};
  function tryPrint(){
    clearTimeout(alarm);
    if(!pending||paper.open)return;
    if(!canInterrupt()||document.hidden||document.querySelector('dialog[open]')){
      alarm=setTimeout(tryPrint,650);return;
    }
    const e=g.events.find(e=>e.id===pending.id);pending=null;
    if(e&&e.turn!==lastSpecial&&e.id>read){lastSpecial=e.turn;show(e,true);}
  }
  function sync(game,me,view,previous,live){
    const context=JSON.stringify([game.id,view,me.id]);
    const id=game.events[0]?.id||0;
    const reset=key!==context||id<latest||game.turn<g?.turn;
    g=game;p=me;mediaId=p.era>=5?3:p.era===4?2:p.era>=2||p.techs?.includes('printing')?1:0;
    if(reset){
      key=context;read=id;latest=id;pending=null;lastSpecial=-1;stamp=tradeStamp=null;
      photos.clear();leads.clear();seen.clear();paper.close();
    }
    const routes=routeList(g,p),merch=merchants(g,p);
    const ts=JSON.stringify([p.tradeCapacity,routes.map(r=>[r.id,r.remaining]),merch.map(u=>[u.id,u.tradeHome])]);
    if(ts!==tradeStamp){
      tradeStamp=ts;rack.innerHTML=abacus(g,p);rack.hidden=!rack.firstChild;
      wireBeads(rack,g,p,async args=>{void audio.feedback('bead');await openTrade(args);});
    }
    if(reset||id>latest){
      for(const e of evs().filter(e=>reset||e.id>latest).reverse()){
        const lead=story(e,previous,g);
        if(!lead||lead==='核爆'&&seen.has(lead))continue;
        seen.add(lead);leads.set(e.id,lead);
        if(!reset&&live&&!paper.open&&e.turn!==lastSpecial&&e.turn!==pending?.turn)pending=e;
      }
      for(const id of leads.keys())if(!g.events.some(e=>e.id===id))leads.delete(id);
      latest=id;
      if(pending&&!paper.open){clearTimeout(alarm);alarm=setTimeout(tryPrint,470);}
      if(paper.open&&opened&&!g.events.some(e=>e.id===opened))paper.close();
    }
    paint();
  }
  return {sync};
}
