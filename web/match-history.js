const metric=(name,unit,icon,integer=false)=>({name,unit,icon,integer});
export const REVIEW_METRICS = {
  score:metric('综合分数','分','crown',true),science:metric('科技产出','每回合','science'),
  culture:metric('文化产出','每回合','culture'),cities:metric('城市数量','座','monument',true),
  population:metric('城市人口','人口','food',true),gold:metric('国库金币','金币','gold',true),
  netGold:metric('金币净收入','每回合','gold'),food:metric('食物产出','每回合','food'),
  production:metric('生产力','每回合','production'),faithRate:metric('信仰产出','每回合','faith'),
  faith:metric('信仰储备','信仰','faith'),trade:metric('活跃商路','条','m-compass',true),
  techs:metric('已研究科技','项','science',true),civics:metric('已完成市政','项','culture',true),
  districts:metric('建成区域','处','monument',true),buildings:metric('普通建筑','座','monument',true),
  wonders:metric('世界奇观','座','crown',true),space:metric('太空任务阶段','阶段','science',true),
  military:metric('军事单位','个单位','banners',true),wars:metric('交战文明','个','banners',true),
  tourism:metric('旅游产出','每回合','culture'),domestic:metric('国内游客','名','culture',true),
  visiting:metric('外来游客','名','culture',true),diplomacy:metric('外交胜利点','点','m-scroll',true),
  era:metric('时代分','分','crown',true),greatPeople:metric('已招募伟人','人','m-scroll',true),
  governors:metric('已任命总督','人','crown',true),religion:metric('宗教占多数文明','个','faith',true)
};
const METRICS=REVIEW_METRICS;
const GROUPS={
  overview:{name:'总览',list:['score','science','culture','cities','population','era']},
  economy:{name:'经济',list:['gold','netGold','food','production','faithRate','faith','trade']},
  progress:{name:'建设',list:['techs','civics','districts','buildings','wonders','space','greatPeople','governors']},
  competition:{name:'竞赛',list:['military','wars','tourism','domestic','visiting','diplomacy','religion']}
};
export function availableReviewMetrics(rows){
  const seen=new Set(),valid=new Set();
  for(const row of rows)for(const p of row.players)for(const k of Object.keys(p))if(Object.hasOwn(METRICS,k)&&hasNumber(p[k])&&!valid.has(k)){
    const key=k+':'+p.id;
    if(seen.has(key))valid.add(k);else seen.add(key);
  }
  return valid;
}
const PALETTE = ['#812c32','#15645d','#3c5190','#94611c','#643f7b','#397337','#a13e16','#386474','#a13769','#4f4c7a','#706019','#80483d','#1e7475','#546825','#a04b5b','#3a566d'];
const DASHES = ['', '7 3', '2 2.5', '9 3 2 3'];
const esc = s => String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const icon = name=>`<svg aria-hidden="true"><use href="#i-${name}"></use></svg>`;
const fmt = new Intl.NumberFormat('zh-CN',{maximumFractionDigits:1});
const detail = new Intl.NumberFormat('zh-CN',{maximumFractionDigits:2});
const short = new Intl.NumberFormat('zh-CN',{notation:'compact',maximumFractionDigits:1});
const roundLabel = turn=>turn===0?'开局':`第 ${turn} 回合`;
const hasNumber=v=>Number.isFinite(v)&&Math.abs(v)<=1e12;

export function timelineSeries(timeline, roster, metric) {
  const rows=timeline?.rows||[];
  return roster.map((p,i)=>({
    id:p.id,name:p.name,color:PALETTE[i%PALETTE.length],dash:DASHES[Math.floor(i/4)%DASHES.length],
    values:rows.map(r=>{const v=r.players.find(o=>o.id===p.id)?.[metric];return hasNumber(v)?v:null;})
  })).filter(p=>p.values.some(v=>v!==null));
}

export function metricScale(values, integer) {
  let lo=0,hi=0;
  for(const v of values) if(hasNumber(v)){lo=Math.min(lo,v);hi=Math.max(hi,v);}
  if(lo===hi) hi=1;
  const raw=(hi-lo)/4,power=10**Math.floor(Math.log10(raw));
  const r=raw/power;
  const step=Math.max(integer?1:0.1,(r<=1?1:r<=2?2:r<=2.5?2.5:r<=5?5:10)*power);
  const start=Math.floor(lo/step),stop=Math.ceil(hi/step);
  return {min:start*step,max:stop*step,ticks:Array.from({length:stop-start+1},(_,i)=>Number(((i+start)*step).toPrecision(12)))};
}

// Use the line's height at pointer x for hit testing, but snap the readout
// to an observed point. Never display an interpolated value as history.
export function hitTimeline(rows, series, turn, py, x, y, threshold=13) {
  if(!rows.length||!series.length)return null;
  let lo=0,hi=rows.length-1;
  while(lo<hi){
    const mid=(lo+hi)>>1;
    if(rows[mid].turn<turn)lo=mid+1;else hi=mid;
  }
  const right=lo,left=Math.max(0,right-1);
  const index=turn-rows[left].turn<=rows[right].turn-turn?left:right;
  const span=rows[right].turn-rows[left].turn;
  const t=span?Math.min(1,Math.max(0,(turn-rows[left].turn)/span)):0;
  const px=x(turn);
  let result=null,best=threshold;
  for(const s of series){
    const a=s.values[left],b=s.values[right];
    if(span&&a!==null&&b!==null){
      const distance=Math.abs(py-(y(a)+(y(b)-y(a))*t));
      if(distance<best){best=distance;result={index,id:s.id};}
      continue;
    }
    for(const at of left===right?[right]:[left,right]){
      if(s.values[at]===null)continue;
      const distance=Math.hypot(px-x(rows[at].turn),py-y(s.values[at]));
      if(distance<best){best=distance;result={index:at,id:s.id};}
    }
  }
  return result;
}

function axisTurns(rows, narrow) {
  const lo=rows[0].turn,hi=rows.at(-1).turn,span=hi-lo,target=narrow?3:6;
  if(span<=target) return Array.from({length:span+1},(_,i)=>lo+i);
  const raw=span/(target-1),power=10**Math.floor(Math.log10(raw)),ratio=raw/power;
  const step=Math.max(1,(ratio<=1?1:ratio<=2?2:ratio<=5?5:10)*power);
  const marks=[lo];
  for(let v=Math.ceil(lo/step)*step;v<hi;v+=step)if(v-lo>span*.095&&hi-v>span*.095)marks.push(v);
  if(hi!==lo)marks.push(hi);
  return marks;
}

// The result remains reachable after inspecting the map or restoring a finished save.
export function showResultShortcut(app,terminal,open) {
  const existing=app.querySelector('#review-results-opener');
  if(terminal===!!existing)return;
  if(!terminal){existing.remove();return;}
  const button=document.createElement('button');
  button.id='review-results-opener';button.type='button';button.title='查看结算';
  button.innerHTML=icon('m-scroll')+'<span>查看结算</span>';
  button.onclick=open;app.append(button);
}

export function mountMatchHistoryButton(host, game, open) {
  if (!game?.winner) return;
  const slot = host.querySelector('#victory-replay-slot, .victory-result-actions, .modal-actions');
  if(!slot||slot.querySelector('#victory-replay')) return;
  // Prefer the integration slot when the detailed victory style is present.
  const target=slot.querySelector('#victory-replay-slot')||slot;
  const button=document.createElement('button');
  button.id='victory-replay';button.type='button';button.className='button-secondary';button.innerHTML=`${icon('culture')} 赛后复盘`;
  button.addEventListener('click',open);
  target.append(button);
}

export function mountMatchHistory(host,game,{back}={}) {
  const timeline=game.reviewTimeline;
  const allRows=timeline?.rows||[];
  const available=availableReviewMetrics(allRows);
  const groups=Object.entries(GROUPS).filter(([,group])=>group.list.some(k=>available.has(k)));
  const metrics=groups.flatMap(([,group])=>group.list.filter(k=>available.has(k)));
  host.innerHTML=`<section class="match-review" aria-label="赛后复盘">
    <div class="match-review-heading"><button type="button" id="review-back">${icon('arrow')} 返回结算</button><span>${roundLabel(game.winner.turn)}终局</span></div>
    ${allRows.length<2||!metrics.length?'<div class="match-review-empty"><strong>没有足够的回合记录</strong><p>这份存档未保留可供比较的历史数据。</p></div>':`
    <div class="match-review-layout"><nav aria-label="复盘指标" class="match-review-metrics"><small>${metrics.length} 项指标</small>
    <div class="match-review-groups match-review-tabs" role="group" aria-label="指标分类">${groups.map(([key,g])=>`<button type="button" data-review-group="${key}" aria-pressed="false">${g.name}</button>`).join('')}</div>
    <div class="match-review-options">${groups.map(([key,g])=>`<div data-review-options="${key}" hidden>${g.list.filter(k=>available.has(k)).map(k=>`<button type="button" data-review-metric="${k}" aria-pressed="false">${icon(METRICS[k].icon)}<span>${METRICS[k].name}</span></button>`).join('')}</div>`).join('')}</div></nav>
    <div class="match-review-main"><header class="match-review-chart-head"><strong></strong><span></span></header>
    <div class="match-review-stage"></div><div class="match-review-legend" aria-label="显示或隐藏文明"></div>
    <p class="match-review-note" hidden></p>
    </div></div>`}</section>`;
  const backButton=host.querySelector('#review-back');
  backButton.onclick=()=>back?.();
  backButton.focus({preventScroll:true});
  if(!metrics.length) return;
  const selections=new Map();
  const selected=()=>selections.get(metric);
  const stage=host.querySelector('.match-review-stage'),legend=host.querySelector('.match-review-legend');
  const controls=[...host.querySelectorAll('[data-review-metric]')];
  const title=host.querySelector('.match-review-chart-head strong'),unit=host.querySelector('.match-review-chart-head span');
  const groupControls=[...host.querySelectorAll('[data-review-group]')];
  const groupOptions=[...host.querySelectorAll('[data-review-options]')];
  const notes=host.querySelector('.match-review-note'), groupMetrics=new Map();
  let group=groups[0][0],metric=metrics[0],rows=allRows,width=0,activeIndex=null,activeCiv=null,draw,series,cancelPointer;
  function refresh() {
    const m=METRICS[metric];
    title.textContent=m.name;unit.textContent=m.unit;
    for(const c of controls)c.setAttribute('aria-pressed',String(c.dataset.reviewMetric===metric));
    for(const c of groupControls)c.setAttribute('aria-pressed',String(c.dataset.reviewGroup===group));
    for(const pane of groupOptions)pane.hidden=pane.dataset.reviewOptions!==group;
    rows=allRows.filter(r=>r.players.some(p=>hasNumber(p[metric])));
    series=timelineSeries({rows},game.players,metric);
    const lo=rows[0].turn,hi=rows.at(-1).turn;
    notes.hidden=lo===0&&hi===game.winner.turn&&rows.length===hi-lo+1;
    notes.textContent=lo>0||hi<game.winner.turn?`仅有 ${roundLabel(lo)} 至 ${roundLabel(hi)}的记录；其余回合未记录此项。`:'长局按已记录的回合抽样显示。';
    if(!selections.has(metric))selections.set(metric,new Set(series.map(s=>s.id)));
    const chosen=selected();
    legend.innerHTML=series.map(s=>`<button type="button" data-review-civ="${s.id}" aria-pressed="${chosen.has(s.id)}" aria-label="${esc(s.name)}"><svg class="review-civ-dot" aria-hidden="true" viewBox="0 0 16 16" color="${s.color}"><circle cx="8" cy="8" r="6.5"/><path d="m5 8 2 2 4-4"/></svg><span>${esc(s.name)}</span></button>`).join('');
    paint();
  }
  function paint() {
    cancelPointer?.();
    const m=METRICS[metric], active=series.filter(s=>selected().has(s.id)), x0=rows[0].turn,x1=rows.at(-1).turn;
    width=Math.max(280,Math.round(stage.clientWidth)||600);
    const narrow=width<450,h=narrow?260:330;
    const pad={l:53,r:20,t:16,b:44}, chartW=width-pad.l-pad.r,chartH=h-pad.t-pad.b;
    const scale=metricScale(active.flatMap(s=>s.values),m.integer);
    const x=turn=>pad.l+chartW*(turn-x0)/Math.max(1,x1-x0), y=v=>pad.t+chartH*(1-(v-scale.min)/(scale.max-scale.min));
    const lines=active.map(s=>{
      let path='',markers='',previous=false;
      for(let i=0;i<rows.length;i++){
        const v=s.values[i];if(v===null){previous=false;continue;}
        if(!previous&&(i===rows.length-1||s.values[i+1]===null))markers+=`<circle cx="${x(rows[i].turn)}" cy="${y(v)}" r="3" fill="${s.color}"/>`;
        path+=`${previous?'L':'M'}${x(rows[i].turn).toFixed(1)} ${y(v).toFixed(1)}`;previous=true;
      }
      return `<path data-review-line="${s.id}" d="${path}" fill="none" stroke="${s.color}" stroke-width="2.3" stroke-dasharray="${s.dash}" stroke-linecap="round" stroke-linejoin="round"/>${markers}`;
    }).join('');
    const plot=`<svg class="match-review-plot" viewBox="0 0 ${width} ${h}" role="img" aria-label="${m.name}随回合变化的折线图">
      ${scale.ticks.map(t=>`<path class="review-grid" d="M${pad.l} ${y(t)}h${chartW}"/><text class="review-y" text-anchor="end" x="${pad.l-8}" y="${y(t)+4}">${short.format(t)}</text>`).join('')}
      <path class="review-axis" d="M${pad.l} ${pad.t}v${chartH}h${chartW}"/>
      ${axisTurns(rows,narrow).map(t=>`<text text-anchor="middle" x="${x(t)}" y="${h-23}">${t===0?'开局':fmt.format(t)}</text>`).join('')}
      <text text-anchor="middle" x="${pad.l+chartW/2}" y="${h-4}">回合</text>
      ${lines}${active.length?'':`<text class="review-no-series" text-anchor="middle" x="${pad.l+chartW/2}" y="${pad.t+chartH/2}">选择文明以显示走势</text>`}<path class="review-cursor" visibility="hidden"/><g class="review-dots"></g>
    </svg><div class="match-review-hover" hidden><strong></strong><div></div></div>`;
    stage.innerHTML=plot;
    stage.tabIndex=0;stage.setAttribute('aria-label','折线图。左右方向键查看所记录的回合。');
    const svg=stage.querySelector('svg'),cursor=stage.querySelector('.review-cursor'),dots=stage.querySelector('.review-dots');
    const tooltip=stage.querySelector('.match-review-hover');
    let drawnIndex,drawnCiv,pending=0,pointer=null;
    draw=(index,civ=null)=>{
      activeIndex=index;activeCiv=civ;
      if(drawnIndex===index&&drawnCiv===civ)return;
      drawnIndex=index;drawnCiv=civ;
      if(index===null){cursor.setAttribute('visibility','hidden');dots.replaceChildren();tooltip.hidden=true;return;}
      const row=rows[index],at=x(row.turn);
      cursor.setAttribute('d',`M${at} ${pad.t}v${chartH}`);cursor.setAttribute('visibility','visible');
      const present=active.filter(s=>(civ===null||s.id===civ)&&s.values[index]!==null);
      dots.innerHTML=present.map(s=>`<circle cx="${at}" cy="${y(s.values[index])}" r="4" fill="${s.color}"/>`).join('');
      tooltip.firstElementChild.textContent=roundLabel(row.turn);
      tooltip.lastElementChild.innerHTML=present.length?present.map(s=>`<div><span>${esc(s.name)}</span><b>${detail.format(s.values[index])}</b></div>`).join(''):'<span>该回合无此指标记录</span>';
      const point=civ!==null&&present.length===1;
      tooltip.classList.toggle('match-review-hover-left',at>width*.56);
      tooltip.classList.toggle('match-review-hover-point',point);
      if(point){
        const height=y(present[0].values[index]);
        tooltip.style.setProperty('--review-point-x',`${at/width*100}%`);
        tooltip.style.setProperty('--review-point-y',`${height/h*100}%`);
        tooltip.classList.toggle('point-flip-x',at>width*.5);
        tooltip.classList.toggle('point-flip-y',height>h*.34);
      }
      tooltip.hidden=false;
    };
    cancelPointer=()=>{if(pending)cancelAnimationFrame(pending);pending=0;pointer=null;};
    const inspect=(clientX,clientY)=>{
      const rect=svg.getBoundingClientRect();
      if(!rect.width||!rect.height)return;
      const px=(clientX-rect.left)*width/rect.width,py=(clientY-rect.top)*h/rect.height;
      if(px<pad.l-8||px>width-pad.r+8||py<pad.t-14||py>h-pad.b+14){draw(null);return;}
      const turn=Math.max(x0,Math.min(x1,x0+(px-pad.l)/chartW*(x1-x0)));
      const hit=hitTimeline(rows,active,turn,py,x,y);
      if(hit)draw(hit.index,hit.id);else draw(null);
    };
    svg.onpointermove=e=>{
      if(e.pointerType==='touch')return;
      pointer=[e.clientX,e.clientY];
      if(!pending)pending=requestAnimationFrame(()=>{pending=0;if(svg.isConnected&&pointer)inspect(...pointer);});
    };
    svg.onclick=e=>{cancelPointer();inspect(e.clientX,e.clientY);};
    stage.onpointerleave=e=>{cancelPointer();if(e.pointerType!=='touch')draw(null);};
    stage.onkeydown=e=>{
      if(!['ArrowRight','ArrowLeft','Home','End','Escape'].includes(e.key))return;
      if(e.key==='Escape'&&activeIndex===null)return;
      e.preventDefault();e.stopPropagation();cancelPointer();
      const i=activeIndex??(e.key==='ArrowLeft'?rows.length: -1);
      draw(e.key==='Escape'?null:e.key==='Home'?0:e.key==='End'?rows.length-1:Math.max(0,Math.min(rows.length-1,i+(e.key==='ArrowRight'?1:-1))));
    };
    stage.onblur=e=>{if(!stage.contains(e.relatedTarget)){cancelPointer();draw(null);}};
    draw(activeIndex,activeCiv);
  }
  const select=(key)=>{metric=key;groupMetrics.set(group,key);activeIndex=null;activeCiv=null;refresh();};
  for(const c of controls)c.onclick=()=>{if(metric!==c.dataset.reviewMetric)select(c.dataset.reviewMetric);};
  for(const c of groupControls)c.onclick=()=>{
    if(group===c.dataset.reviewGroup)return;
    group=c.dataset.reviewGroup;
    select(groupMetrics.get(group)||GROUPS[group].list.find(key=>available.has(key)));
  };
  legend.onclick=e=>{
    const b=e.target.closest('[data-review-civ]');if(!b)return;
    const id=Number(b.dataset.reviewCiv),chosen=selected();
    if(chosen.has(id))chosen.delete(id);else chosen.add(id);
    b.setAttribute('aria-pressed',String(chosen.has(id)));
    activeIndex=null;activeCiv=null;paint();
  };
  refresh();
  let watcher;
  if(typeof ResizeObserver==='function'){
    watcher=new ResizeObserver(()=>{
      if(!stage.isConnected){watcher.disconnect();return;}
      if(stage.clientWidth>0&&Math.max(280,Math.round(stage.clientWidth))!==width)paint();
    });
    watcher.observe(stage);
  }
  return ()=>{watcher?.disconnect();cancelPointer?.();};
}
