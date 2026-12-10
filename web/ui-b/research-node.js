// Research cards have two independent controls. The card starts/plans; the seal only explains.
export const RESEARCH_NODE='.b5-node[data-b4-item]';
const PICK='.b5-node-pick',INFO='.b5-node-info';
const esc=value=>String(value??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const boostGlyph=(state)=>state==='earned'
  ?'<path d="m4 8 2.5 2.5L12 5"/>'
  :state==='none'?'<circle cx="8" cy="4.7" r=".7" fill="currentColor"/><path d="M8 7.2V11"/>'
  :'<path d="m8 2 1.3 4.7L14 8 9.3 9.3 8 14 6.7 9.3 2 8l4.7-1.3z"/>';
export function researchNodeControls({name,action,blocked,step,boostLabel,condition,earned,complete}){
  const state=earned&&condition?'earned':condition?(complete?'past':'new'):'none';
  const spoken=condition?boostLabel+'：'+condition+(earned?'，已触发':''):'无'+boostLabel+'条件';
  return `<button type="button" class="b5-node-pick" aria-label="${esc(name+' · '+action+(step?' · 路线第 '+step+' 步':''))}" aria-disabled="${blocked}"></button>
    <button type="button" class="b5-node-info" data-boost="${state}" aria-label="${esc('查看'+name+'详情 · '+spoken)}" aria-controls="b5-node-tip" aria-expanded="false"><span><svg aria-hidden="true" viewBox="0 0 16 16">${boostGlyph(state)}</svg></span></button>`;
}
export function researchTipHtml({name,era,status,boostLabel,condition,earned,complete,expense,prerequisites,unlocks,effects,plan,icon,unitIcon}){
  const row=(label,content,cls='')=>`<div class="b5-tip-row ${cls}"><dt>${label}</dt><dd>${content}</dd></div>`;
  const line=(x)=>`<span class="b5-tip-req${x.done?' is-done':''}">${x.done?'<i aria-label="已完成">✓</i>':''}${esc(x.name)}</span>`;
  return `<header>${icon}<div><strong>${esc(name)}</strong><small>${esc(era)} · ${esc(status)}</small></div></header><dl>
    ${row(boostLabel,condition?`<span>${esc(condition)}</span>${earned?'<em class="b5-tip-earned">已触发</em>':complete?'<em>未触发</em>':''}`:'无条件','b5-tip-boost')}
    ${row('花费',unitIcon+esc(expense))}
    ${row('前置',prerequisites.length?prerequisites.map(line).join(''):'无')}
    ${row('解锁',unlocks.length?esc(unlocks.join('、')):'无')}
    ${effects.length?row('效果',effects.map(x=>`<span class="b5-tip-effect">${esc(x)}</span>`).join('')):''}
    ${plan?row('路线',esc(plan)):''}</dl>`;
}
export function researchNodeTooltip(root,describe){
  const tip=document.createElement('div');
  tip.id='b5-node-tip';tip.setAttribute('role','tooltip');tip.hidden=true;root.append(tip);
  let shown=null,openTimer=0,closeTimer=0,frame=0,context='',lastHtml='';
  const stopTimers=()=>{clearTimeout(openTimer);clearTimeout(closeTimer);};
  const targetFor=(el)=>el?.closest?.(INFO)||el?.closest?.(RESEARCH_NODE)?.querySelector(PICK)||null;
  const identity=(el)=>el?{key:el.closest(RESEARCH_NODE).dataset.b4Item,info:el.matches(INFO)}:null;
  const resolve=(info)=>info?root.querySelector(`${RESEARCH_NODE}[data-b4-item="${CSS.escape(info.key)}"] ${info.info?INFO:PICK}`):null;
  function detach(anchor){if(!anchor)return;anchor.removeAttribute('aria-describedby');if(anchor.matches(INFO))anchor.setAttribute('aria-expanded','false');}
  function dismiss(){
    stopTimers();const was=!!shown;detach(shown?.anchor);shown=null;tip.hidden=true;return was;
  }
  function place(){
    if(!shown)return;
    const r=shown.anchor.closest(RESEARCH_NODE).getBoundingClientRect(),clip=root.querySelector('.b4-cx-body')?.getBoundingClientRect();
    if(clip&&(r.right<=clip.left||r.left>=clip.right||r.bottom<=clip.top||r.top>=clip.bottom)){dismiss();return;}
    const box=root.getBoundingClientRect(),left=Math.max(8,box.left+6),right=Math.min(innerWidth-8,box.right-6),top=Math.max(8,box.top+6),bottom=Math.min(innerHeight-8,box.bottom-6),gap=8;
    const clamp=(x,a,b)=>Math.min(Math.max(a,b),Math.max(a,x));
    tip.style.maxHeight=Math.min(Math.floor((bottom-top)*.68),420)+'px';
    const w=tip.offsetWidth,h=tip.offsetHeight;
    let x,y;
    if(right-r.right>=w+gap||r.left-left>=w+gap){
      x=right-r.right>=w+gap?r.right+gap:r.left-gap-w;
      y=clamp(r.top+(r.height-h)/2,top,bottom-h);
    }else{
      const below=bottom-r.bottom-gap,above=r.top-top-gap,under=below>=h||below>=above;
      if(Math.max(above,below)<h)tip.style.maxHeight=Math.max(60,under?below:above)+'px';
      const height=tip.offsetHeight;
      x=clamp(r.left+(r.width-w)/2,left,right-w);
      y=clamp(under?r.bottom+gap:r.top-gap-height,top,bottom-height);
    }
    tip.style.left=Math.round(x)+'px';tip.style.top=Math.round(y)+'px';
  }
  function display(anchor,source,pinned=false){
    if(!anchor?.isConnected||root.hidden)return dismiss();
    const id=identity(anchor),html=describe(id.key);
    if(!html)return dismiss();
    if(shown?.anchor!==anchor)detach(shown?.anchor);
    shown={anchor,id,source,pinned};
    if(lastHtml!==html){tip.innerHTML=html;tip.scrollTop=0;lastHtml=html;}
    tip.dataset.source=id.info?'boost':'node';tip.hidden=false;
    anchor.setAttribute('aria-describedby',tip.id);
    if(id.info)anchor.setAttribute('aria-expanded','true');
    place();
  }
  function toggle(info){
    stopTimers();
    if(shown?.pinned&&shown.id.key===identity(info).key)return dismiss();
    display(info,'focus',true);
  }
  function pointerOver(e){
    if(e.pointerType==='touch')return;
    if(tip.contains(e.target)){stopTimers();return;}
    if(shown?.pinned)return;
    const anchor=targetFor(e.target),prev=targetFor(e.relatedTarget);
    if(!anchor||anchor===prev)return;
    stopTimers();
    if(shown?.anchor===anchor)return;
    if(shown?.id.key===identity(anchor).key){display(anchor,'pointer');return;}
    openTimer=setTimeout(()=>display(anchor,'pointer'),160);
  }
  function pointerOut(e){
    if(e.pointerType==='touch'||shown?.pinned||shown?.source==='focus')return;
    if(!tip.contains(e.target)&&!targetFor(e.target))return;
    if(e.relatedTarget instanceof Node&&(tip.contains(e.relatedTarget)||targetFor(e.relatedTarget)))return;
    stopTimers();closeTimer=setTimeout(dismiss,180);
  }
  root.addEventListener('pointerover',pointerOver);root.addEventListener('pointerout',pointerOut);
  root.addEventListener('focusin',e=>{
    if(!e.target.matches(`${PICK}:focus-visible, ${INFO}:focus-visible`))return;
    const anchor=targetFor(e.target);
    if(shown?.pinned&&shown.id.key===identity(anchor).key)return;
    stopTimers();display(anchor,'focus');
  });
  root.addEventListener('focusout',e=>{
    if(shown?.pinned||shown?.source!=='focus'||e.target!==shown.anchor)return;
    // A move between button and seal gets its own focus-in, without reusing stale information.
    dismiss();
  });
  function schedulePlace(){if(shown&&!frame)frame=requestAnimationFrame(()=>{frame=0;place();});}
  root.addEventListener('scroll',schedulePlace,{capture:true,passive:true});
  window.addEventListener('resize',schedulePlace,{passive:true});
  return {
    dismiss,toggle,
    capture:()=>identity(targetFor(document.activeElement)),
    sync(token,focus=null){
      if(context!==token){dismiss();context=token;focus=null;}
      if(focus&&document.activeElement===document.body)resolve(focus)?.focus({preventScroll:true});
      if(shown){const {anchor,id,source,pinned}=shown;display(anchor.isConnected?anchor:resolve(id),source,pinned);}
    },
  };
}
