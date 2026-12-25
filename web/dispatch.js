import {ERAS} from '/rules.mjs';

const media=[
 ['驿传','八百里加急','羽檄','courier'],
 ['邸报','王城布告','木刻印本','woodcut'],
 ['万国晨报','号外','电传专号','press'],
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
    return `<button type="button" data-bead="${i}"${u?' data-merchant="'+u.id+'"':''} class="${r?'working':u||!g.settings?.traderRules?'ready':'empty'}" data-link="${r?'route-'+r.id:u?'unit-'+u.id:'none'}" title="${esc(label)}" aria-label="${esc(label)}"><i></i></button>`;
  }).join('');
  return `<div class="trade-rack" role="group" aria-label="商路 ${running.length} / ${cap}"><span>${running.length}<small> / ${cap}</small></span><div>${beads}</div></div>`;
}
export function wireBeads(el,g,p,open){
  const running=routeList(g,p),available=merchants(g,p);
  el.querySelectorAll('[data-bead]').forEach(b=>b.onclick=async()=>{
    if(el.dataset.pending)return;
    const i=+b.dataset.bead,r=running[i],u=available[i-running.length];
    el.dataset.pending='1';
    el.querySelectorAll('[aria-current]').forEach(x=>{x.removeAttribute('aria-current');x.classList.remove('preview');});
    b.classList.add('preview');
    try{await open({home:r&&city(g,r.from),unit:u,route:r,index:i});}
    finally{delete el.dataset.pending;if(!b.hasAttribute('aria-current'))b.classList.remove('preview');}
  });
}

function story(e,previous,g){
  if(e.type==='wonder'&&/建成了世界奇观|奇观落成/.test(e.text))return '奇观落成';
  if(e.type==='conquest'&&(e.capitalFall||/首都/.test(e.text)||previous?.cities.some(c=>c.tile===e.tile&&c.isCapital)))return '首都陷落';
  if(e.type==='battle'&&e.firstDetonation!==false&&/发动(?:热)?核打击.*爆炸/.test(e.text))return '核爆';
  if(/环球航行|环游世界|环球航路/.test(e.text))return '环球航行';
  if(/世界大战/.test(e.text))return '世界大战';
  if(/宣战|开战/.test(e.text)){
    const warring=x=>x.players.filter(p=>p.alive&&Object.values(p.relations||{}).some(r=>r?.status==='war')).length;
    const n=Math.max(4,Math.ceil(g.players.filter(p=>p.alive).length*.6));
    if(previous&&warring(previous)<n&&warring(g)>=n)return '世界大战';
  }
}
function mast(kind){
  if(kind===0)return `<i class="wax wax-img" aria-hidden="true"><img src="/assets/ui/chronicle/news-wax-seal.webp" alt="" draggable="false"></i>`;
  if(kind===3)return `<i class="scope" aria-hidden="true"><em class="live-dot"></em>LIVE</i>`;
  return `<i class="${['wax','broadsheet','ticker','scope'][kind]}" aria-hidden="true">${['驿','邸','报','LIVE'][kind]}</i>`;
}
const section=e=>({war:'军情',wonder:'奇观',court:'外交',other:'民生'}[tone(e)]);
// Break at clauses before splitting a short named event across lines.
const headline=text=>esc(text).replace(/(世界奇观|首都陷落|世界大战|环球航行|热核打击|核打击|奇观落成)([：，。！]?)/g,'<span>$1$2</span>');
const readable=(e,g)=>Number.isInteger(e.tile)&&g.map.tiles[e.tile]&&!g.map.tiles[e.tile].hidden;

export function createDesk(app,{renderer,audio,openTrade,locate,canInterrupt}){
  const hud=document.createElement('aside'),paper=document.createElement('dialog');
  hud.id='dispatch-desk';paper.id='dispatch-paper';paper.setAttribute('aria-label','世界纪事');
  app.append(hud);document.body.append(paper);
  hud.innerHTML='<div class="desk-rack"></div><button type="button" class="gazette" aria-label="阅读世界纪事"></button>';
  const rack=hud.firstChild,news=hud.lastChild;
  let key,latest=0,read=0,mediaId=0,g,p,pending,opened,stamp,tradeStamp,alarm=0,lastSpecial=-1,tickerTimer=null;
  const leads=new Map(),photos=new Map(),seen=new Set();
  const evs=()=>g.events.filter(printed);
  const issue=e=>`第 ${e.turn} 回合`;
  const stopTicker=()=>{if(tickerTimer){clearInterval(tickerTimer);tickerTimer=null;}};
  paper.addEventListener('close',stopTicker);
  function paint(){
    const entries=evs(),first=entries[0],unread=entries.filter(e=>e.id>read).length;
    const next=[mediaId,first?.id,first?.text,unread].join('|');
    if(next===stamp)return;
    const fresh=stamp&&unread&&first?.id>read&&first?.id!==Number(news.dataset.latest);news.dataset.latest=first?.id||0;stamp=next;
    const [caption,,,skin]=media[mediaId];
    const deskLabel=mediaId===2?'晨报':caption;
    news.className='gazette '+skin+' '+(first?tone(first):'other');
    news.title=first?.text||'世界纪事';
    news.innerHTML=`${mast(mediaId)}<strong>${deskLabel}</strong>${unread?`<b>${unread}</b>`:''}`;
    if(fresh)news.classList.add('arrived');
  }
  function show(e=null,extra=false){
    if(!g)return;
    stopTicker();
    const entries=evs(),[caption,title,tag,skin]=media[mediaId];
    const pick=e||entries[0],head=pick&&leads.get(pick.id);
    opened=pick?.id;read=latest;paint();
    const valid=pick&&visible(g,pick);
    if(extra&&head&&valid&&!photos.has(pick.id)){
      const photo=renderer.instance?.pressPhoto?.(valid);
      if(photo)photos.set(pick.id,photo);
      if(photos.size>5)photos.delete(photos.keys().next().value);
    }
    const picture=valid&&photos.get(pick?.id);
    const mark=head||(pick?section(pick):'纪事');
    const isSignal=mediaId===3,isCourier=mediaId===0,isWoodcut=mediaId===1,isPress=mediaId===2;
    const bars=['war','court','wonder','other'].map((k,i)=>`<span>${['军事','外交','建造','民生'][i]}<i style="--level:${Math.round(100*entries.filter(r=>tone(r)===k).length/Math.max(1,entries.length))}%"></i></span>`).join('');
    const locBtn=pick&&readable(pick,g)?'<button data-locate>查看地点　↗</button>':'';
    const sealBlock=`<div class="press-seal">${mast(mediaId)}</div>`;
    const figCaption=isCourier?'▲ 驿使绘录':isWoodcut?'▲ 铜版摹图':'▲ 现场电讯传真';
    const photoPlate=picture
      ? `<figure class="news-plate"><img alt="事件现场" src="${picture}"><figcaption>${figCaption}${pick?' · '+issue(pick):''}</figcaption></figure>`
      : sealBlock;
    const navList=`<nav aria-label="近期消息">${isPress||isWoodcut?'<span class="nav-head">电讯简报</span>':''}${entries.map((r,i)=>`<button data-news="${i}" class="${tone(r)}" aria-pressed="${r===pick}"><time><b>${leads.has(r.id)?'特讯':section(r)}</b>${issue(r)}</time>${esc(r.text)}</button>`).join('')}</nav>`;

    let inner='';
    if(isSignal){
      inner=`<div class="dispatch-meta"><span>${esc(ERAS[p.era]||ERAS[0])}</span><b>SAT-FEED · CH 01</b><button data-dismiss aria-label="合上">×</button></div>
        <header>${mast(mediaId)}<strong>${head?title:caption}</strong><time>${pick?issue(pick):''}</time></header>
        <div class="dispatch-columns"><article>
          <div class="broadcast-frame">
            <div class="cam-hud" aria-hidden="true"><span class="cam-tag"><em class="live-dot"></em>CAM-01 · SAT</span><span class="cam-time">${pick?issue(pick):''}</span></div>
            ${picture?`<figure class="news-plate"><img alt="事件现场" src="${picture}"></figure>`:sealBlock}
            <div class="chyron"><span class="chyron-tag">${mark}</span><h2>${headline(pick?.text||'暂无消息')}</h2></div>
          </div>
          <div class="broadcast-foot">
            ${locBtn}
            <div class="signal-ticker" aria-hidden="true"><b class="tk-label">滚动</b><span class="tk-text">${esc(pick?.text||'全球信号连接中')}</span></div>
          </div>
          <div class="wire-bars" aria-label="近期报道占比">${bars}</div>
        </article>${navList}</div>`;
    } else if(isCourier){
      inner=`<div class="dispatch-meta"><span>${esc(ERAS[p.era]||ERAS[0])}</span><b>${head?tag:'驿递文书'}</b><button data-dismiss aria-label="合上">×</button></div>
        <header>${mast(mediaId)}<strong>${head?title:caption}</strong><time>${pick?issue(pick):''}</time></header>
        <div class="dispatch-columns"><article>
          <span class="rubric-seal" aria-hidden="true">${mark}</span>
          <h2>${headline(pick?.text||'暂无消息')}</h2>
          ${photoPlate}
          ${locBtn}
        </article>${navList}</div>`;
    } else if(isPress){
      inner=`<div class="press-masthead">
          <div class="press-ear left"><small>${esc(ERAS[p.era]||ERAS[0])}</small><b>${pick?issue(pick):''}</b></div>
          <div class="press-title-wrap">
            <div class="era-banner" aria-hidden="true"><img src="/assets/ui/chronicle/news-press-banner.webp" alt=""></div>
            <strong>${caption}<em>${head?title:'专电'}</em></strong>
          </div>
          <div class="press-ear right"><small>${head?tag:'电传专号'}</small><b>No.${String(pick?.id||1).padStart(4,'0')}</b><button data-dismiss aria-label="合上">×</button></div>
        </div>
        <div class="lead-banner"><span class="lead-kicker">◆ ${mark} ◆</span><h2>${headline(pick?.text||'暂无消息')}</h2></div>
        <div class="dispatch-columns"><article>${photoPlate}${locBtn}</article>${navList}</div>`;
    } else {
      // woodcut Renaissance broadsheet folio
      inner=`<div class="dispatch-meta"><span>${esc(ERAS[p.era]||ERAS[0])}</span><b>${head?tag:'雕版官报'}</b><button data-dismiss aria-label="合上">×</button></div>
        <div class="era-banner" aria-hidden="true"><img src="/assets/ui/chronicle/news-woodcut-banner.webp" alt=""></div>
        <header>${mast(mediaId)}<strong>${head?title:caption}</strong><time>${pick?issue(pick):''}</time></header>
        <div class="lead-banner"><span class="lead-kicker">◆ ${mark} ◆</span><h2>${headline(pick?.text||'暂无消息')}</h2></div>
        <div class="dispatch-columns"><article>${photoPlate}${locBtn}</article>${navList}</div>`;
    }

    paper.className=skin+(extra?' extra':'')+(paper.open?' switching':'');
    paper.innerHTML=`<section class="dispatch-page">${inner}</section>`;
    paper.querySelector('[data-dismiss]').onclick=()=>paper.close();
    const focus=paper.querySelector('[data-locate]');
    if(focus)focus.onclick=()=>{paper.close();if(readable(pick,g))locate(pick.tile);};
    paper.querySelectorAll('[data-news]').forEach(b=>b.onclick=()=>{
      const at=b.parentElement.scrollTop;
      show(entries[+b.dataset.news]);
      paper.querySelector('nav').scrollTop=at;
      paper.querySelector('[aria-pressed=true]')?.focus({preventScroll:true});
    });
    if(isSignal&&entries.length>1&&matchMedia('(prefers-reduced-motion:no-preference)').matches){
      let ti=Math.max(0,entries.indexOf(pick));
      const tk=paper.querySelector('.tk-text');
      tickerTimer=setInterval(()=>{
        if(!paper.open||!tk?.isConnected){stopTicker();return;}
        ti=(ti+1)%Math.min(entries.length,8);
        tk.classList.remove('tk-swap');void tk.offsetWidth;
        tk.textContent=entries[ti].text;
        tk.classList.add('tk-swap');
      },3600);
    }
    if(!paper.open){
      paper.showModal();
      if(!extra)void audio.accent?.(['desk-scroll','desk-scroll','desk-press','desk-data'][mediaId]);
    }
    if(extra)void audio.feedback(skin);
  }
  paper.addEventListener('keydown',e=>e.stopPropagation());
  paper.onclick=e=>{if(e.target===paper)paper.close();};
  news.onclick=()=>{pending=null;show();};
  let revealUntil=0;
  function tryPrint(){
    clearTimeout(alarm);
    if(!pending||paper.open)return;
    // A modal pauses the scene. Let an on-screen detonation finish first.
    const map=renderer.instance||renderer;
    if(map.effects?.some(e=>{
      if(e.kind!=='nuke'||e.started+e.duration<=map.actionTime)return false;
      const tile=g.map.tiles[e.target?.tile];
      if(!tile||tile.hidden||tile.visible===false)return false;
      const center=map.screenNear?.(tile,{x:map.width/2,y:map.height/2})||map.screen?.(tile);
      return center&&center.x>=0&&center.y>=0&&center.x<=map.width&&center.y<=map.height;
    }))revealUntil=performance.now()+1300;
    if(performance.now()<revealUntil){alarm=setTimeout(tryPrint,220);return;}
    if(audio.archiveQueue||!canInterrupt()||document.hidden||document.querySelector('dialog[open]')){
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
      tradeStamp=ts;
      const tray=abacus(g,p), cap=p.tradeCapacity||0;
      // A single bead remains directly usable. Larger racks open below the index.
      // Initial sync precedes mounting the tracker. Group the first paint too.
      const grouped=Math.max(cap,routes.length)>1&&document.documentElement.dataset.ui==='b';
      rack.innerHTML=grouped?`<details class="trade-summary"><summary aria-label="商路 ${routes.length} / ${cap}" title="商路">${routes.length}/${cap}<i style="--fraction:${routes.length/Math.max(1,cap,routes.length)}"></i></summary>${tray}</details>`:tray;
      rack.hidden=!tray;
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
