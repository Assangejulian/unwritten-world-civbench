const METRICS = {
  score: {name:'综合分数', unit:'分', icon:'crown', integer:true},
  science: {name:'科技产出', unit:'每回合', icon:'science'},
  culture: {name:'文化产出', unit:'每回合', icon:'culture'},
  gold: {name:'国库金币', unit:'金币', icon:'gold', integer:true},
  cities: {name:'城市数量', unit:'座', icon:'monument', integer:true},
  population: {name:'城市人口', unit:'人口', icon:'food', integer:true},
  military: {name:'军事单位', unit:'个单位', icon:'banners', integer:true}
};
const PALETTE = ['#812c32','#15645d','#3c5190','#94611c','#643f7b','#397337','#a13e16','#386474','#a13769','#4f4c7a','#706019','#80483d','#1e7475','#546825','#a04b5b','#3a566d'];
const DASHES = ['', '7 3', '2 2.5', '9 3 2 3'];
const esc = s => String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const icon = name=>`<svg aria-hidden="true"><use href="#i-${name}"></use></svg>`;
const fmt = new Intl.NumberFormat('zh-CN',{maximumFractionDigits:1});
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
  const rows=timeline?.rows||[];
  const metrics=Object.keys(METRICS).filter(key=>timelineSeries(timeline,game.players,key).some(p=>p.values.filter(v=>v!==null).length>=2));
  host.innerHTML=`<section class="match-review" aria-label="赛后复盘">
    <div class="match-review-heading"><button type="button" id="review-back">${icon('arrow')} 返回结算</button><span>${roundLabel(game.winner.turn)}终局</span></div>
    ${rows.length<2||!metrics.length?'<div class="match-review-empty"><strong>没有足够的回合记录</strong><p>这份存档未保留可供比较的历史数据。</p></div>':`
    <div class="match-review-layout"><nav aria-label="复盘指标" class="match-review-metrics"><small>指标</small>${Object.entries(METRICS).map(([key,m])=>`<button type="button" data-review-metric="${key}" aria-pressed="false" ${metrics.includes(key)?'':'disabled'}>${icon(m.icon)}<span>${m.name}</span></button>`).join('')}</nav>
    <div class="match-review-main"><header class="match-review-chart-head"><strong></strong><span></span></header>
    <div class="match-review-stage"></div><div class="match-review-legend" aria-label="显示或隐藏文明"></div>
    ${rows[0].turn>0||rows.at(-1).turn<game.winner.turn?'<p class="match-review-note">仅显示存档保留的回合。</p>':''}
    </div></div>`}</section>`;
  const backButton=host.querySelector('#review-back');
  backButton.onclick=()=>back?.();
  backButton.focus({preventScroll:true});
  if(!metrics.length) return;
  const chosen=new Set(game.players.map(p=>p.id));
  const stage=host.querySelector('.match-review-stage'),legend=host.querySelector('.match-review-legend');
  const controls=[...host.querySelectorAll('[data-review-metric]')];
  const title=host.querySelector('.match-review-chart-head strong'),unit=host.querySelector('.match-review-chart-head span');
  let metric=metrics[0],width=0,activeIndex=null,draw,series;
  function refresh() {
    const m=METRICS[metric];
    title.textContent=m.name;unit.textContent=m.unit;
    for(const c of controls)c.setAttribute('aria-pressed',String(c.dataset.reviewMetric===metric));
    series=timelineSeries(timeline,game.players,metric);
    if(!series.some(s=>chosen.has(s.id)))for(const s of series)chosen.add(s.id);
    const count=series.filter(s=>chosen.has(s.id)).length;
    legend.innerHTML=series.map(s=>`<button type="button" data-review-civ="${s.id}" aria-pressed="${chosen.has(s.id)}" aria-label="${esc(s.name)}" ${chosen.has(s.id)&&count===1?'aria-disabled="true"':''}><svg aria-hidden="true" width="20" height="10"><path d="M1 5h18" stroke="${s.color}" stroke-width="3" stroke-dasharray="${s.dash}"/></svg><span>${esc(s.name)}</span></button>`).join('');
    paint();
  }
  function paint() {
    const m=METRICS[metric], active=series.filter(s=>chosen.has(s.id)), x0=rows[0].turn,x1=rows.at(-1).turn;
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
      ${lines}<path class="review-cursor" visibility="hidden"/><g class="review-dots"></g>
    </svg><div class="match-review-hover" hidden><strong></strong><div></div></div>`;
    stage.innerHTML=plot;
    stage.tabIndex=0;stage.setAttribute('aria-label','折线图。左右方向键查看所记录的回合。');
    const svg=stage.querySelector('svg'),cursor=stage.querySelector('.review-cursor'),dots=stage.querySelector('.review-dots');
    const tooltip=stage.querySelector('.match-review-hover');
    draw=(index)=>{
      activeIndex=index;
      if(index===null){cursor.setAttribute('visibility','hidden');dots.replaceChildren();tooltip.hidden=true;return;}
      const row=rows[index],at=x(row.turn);
      cursor.setAttribute('d',`M${at} ${pad.t}v${chartH}`);cursor.setAttribute('visibility','visible');
      const present=active.filter(s=>s.values[index]!==null);
      dots.innerHTML=present.map(s=>`<circle cx="${at}" cy="${y(s.values[index])}" r="4" fill="${s.color}"/>`).join('');
      tooltip.firstElementChild.textContent=roundLabel(row.turn);
      tooltip.lastElementChild.innerHTML=present.length?present.map(s=>`<div><span>${esc(s.name)}</span><b>${fmt.format(s.values[index])}</b></div>`).join(''):'<span>该回合无此指标记录</span>';
      tooltip.classList.toggle('match-review-hover-left',at>width*.56);tooltip.hidden=false;
    };
    const inspect=event=>{
      const rect=svg.getBoundingClientRect(), px=(event.clientX-rect.left)*width/rect.width;
      if(px<pad.l-6||px>width-pad.r+6){draw(null);return;}
      const turn=x0+(px-pad.l)/chartW*(x1-x0);
      let lo=0,hi=rows.length-1;
      while(lo<hi){const mid=(lo+hi)>>1;if((rows[mid].turn+rows[mid+1].turn)/2<turn)lo=mid+1;else hi=mid;}
      draw(lo);
    };
    svg.onpointermove=inspect;svg.onclick=inspect;
    stage.onpointerleave=e=>{if(e.pointerType!=='touch')draw(null);};
    stage.onkeydown=e=>{
      if(!['ArrowRight','ArrowLeft','Home','End','Escape'].includes(e.key))return;
      if(e.key==='Escape'&&activeIndex===null)return;
      e.preventDefault();e.stopPropagation();
      const i=activeIndex??(e.key==='ArrowLeft'?rows.length: -1);
      draw(e.key==='Escape'?null:e.key==='Home'?0:e.key==='End'?rows.length-1:Math.max(0,Math.min(rows.length-1,i+(e.key==='ArrowRight'?1:-1))));
    };
    stage.onblur=e=>{if(!stage.contains(e.relatedTarget))draw(null);};
    draw(activeIndex);
  }
  for(const c of controls)c.onclick=()=>{metric=c.dataset.reviewMetric;activeIndex=null;refresh();};
  legend.onclick=e=>{
    const b=e.target.closest('[data-review-civ]');if(!b||b.getAttribute('aria-disabled')==='true')return;
    const id=Number(b.dataset.reviewCiv);
    if(chosen.has(id))chosen.delete(id);else chosen.add(id);
    refresh();legend.querySelector(`[data-review-civ="${id}"]`)?.focus({preventScroll:true});
  };
  refresh();
  if(typeof ResizeObserver==='function'){
    const watcher=new ResizeObserver(()=>{
      if(!stage.isConnected){watcher.disconnect();return;}
      if(stage.clientWidth>0&&Math.max(280,Math.round(stage.clientWidth))!==width)paint();
    });
    watcher.observe(stage);
  }
}
