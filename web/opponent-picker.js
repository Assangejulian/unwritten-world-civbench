const ranks = [
  ['academy.cpp','弱档','稳守家园，扩张较慢'],
  [null,'中档','使用席位原有的内置策略'],
  ['strategist.cpp','强档','优先扩张，按胜利方向规划生产']
];

export function avatar(index) {
  // Clip a scaled image so Chromium downsamples every atlas cell consistently.
  return `<i class="bot-face" aria-hidden="true"><img alt="" src="/assets/ui/opponent-portraits.webp" draggable="false" style="left:-${index%4*100}%;top:-${Math.floor(index/4)*100}%"></i>`;
}

// The controller type and the local driver's identity are independent choices.
export function setupOpponents(root,drivers,defaultFile,esc) {
  const roster=root.querySelector('#setup-roster');
  const challenges=drivers.filter(d=>d.challenge).sort((a,b)=>a.challenge.portrait-b.challenge.portrait);
  const menu=document.createElement('section');
  menu.id='seat-opponents';
  menu.setAttribute('role','menu');
  menu.setAttribute('aria-label','选择人机对手');
  menu.setAttribute('popover','manual');
  root.append(menu);

  const abort=new AbortController();
  const on=(el,event,fn,capture=false)=>el.addEventListener(event,fn,{signal:abort.signal,capture});
  let anchor=null, openTimer, closeTimer, locked=false;
  const stop=()=>{clearTimeout(openTimer);clearTimeout(closeTimer);};
  function close(restore=false) {
    stop();
    if(!anchor)return;
    if(menu.matches(':popover-open'))menu.hidePopover();
    anchor.setAttribute('aria-expanded','false');
    if(restore)anchor.focus({preventScroll:true});
    anchor=null;
    locked=false;
  }
  function options(id) {
    const levels=ranks.map(([file,name,style],index)=>{
      const key=file||defaultFile(id),driver=drivers.find(d=>d.file===key);
      return {file:key,name,style,index,disabled:!driver||driver.status==='unavailable'};
    });
    return [...levels,...challenges.map(d=>({file:d.file,...d.challenge,disabled:d.status==='unavailable'}))];
  }
  function label(id,file) {
    const o=options(id).find(item=>item.file===file);
    if(!o)return '<span>自定义</span>';
    if(!o.author)return '<span>'+esc(o.name)+'</span>';
    return `${avatar(o.portrait)}<span class="bot-label"><small>${esc(o.author)}</small><span>${esc(o.name)}</span></span>`;
  }
  function place() {
    if(!anchor)return;
    const a=anchor.getBoundingClientRect(),m=menu.getBoundingClientRect();
    const x=a.right+5+m.width<=innerWidth-10?a.right+5:innerWidth-10-m.width;
    const start=root.querySelector('#create-world').getBoundingClientRect();
    const bottom=innerWidth>900&&start.top>m.height+22?start.top:innerHeight;
    const y=innerWidth<=620?innerHeight-12-m.height:Math.max(10,Math.min(bottom-m.height-12,a.top-12));
    menu.style.left=Math.max(10,x)+'px';
    menu.style.top=Math.max(10,y)+'px';
  }
  function open(button,pin,keyboard=false) {
    stop();
    if(!button?.isConnected)return;
    if(anchor===button){
      locked=locked||pin;
      if(keyboard)(menu.querySelector('[aria-checked="true"]:enabled')||menu.querySelector('button:enabled'))?.focus();
      return;
    }
    close();
    anchor=button;
    locked=pin;
    const id=Number(button.dataset.botSeat),file=roster.querySelector(`[data-roster="${id}"]`).value;
    button.setAttribute('aria-expanded','true');
    menu.innerHTML=options(id).map(o=>{
      const checked=file===o.file;
      const mark=o.author?avatar(o.portrait):`<i class="bot-rank" aria-hidden="true">${['Ⅰ','Ⅱ','Ⅲ'][o.index]}</i>`;
      return `<button type="button" data-opponent="${esc(o.file)}" role="menuitemradio" aria-checked="${checked}"
        title="${esc(o.disabled?'驱动不可用':o.style)}" ${o.disabled?'disabled':''}>
        ${mark}<b>${esc(o.name)}</b>${o.author?'<small>'+esc(o.author)+'</small>':''}
        <span aria-hidden="true">${checked?'✓':''}</span></button>`;
    }).join('');
    menu.showPopover();
    menu.scrollTop=0;
    place();
    const selected=menu.querySelector('[aria-checked="true"]:enabled')||menu.querySelector('button:enabled');
    if(keyboard)selected?.focus({preventScroll:true});
    selected?.scrollIntoView({block:'nearest'});
  }
  function bind() {
    close();
    for(const button of roster.querySelectorAll('[data-bot-seat]')){
      const i=button.dataset.botSeat, row=button.closest('.setup-roster-row');
      const trigger=row.querySelector('[data-controller]');
      const arm=event=>{
        if(locked||event.pointerType==='touch')return;
        stop();openTimer=setTimeout(()=>open(button,false),240);
      };
      const leave=()=>{clearTimeout(openTimer);if(!locked)closeTimer=setTimeout(()=>close(),280);};
      for(const item of [button,trigger]){
        item.onpointerenter=arm;
        item.onpointerleave=leave;
      }
      trigger.onpointerdown=()=>close();
      button.onclick=e=>{
        if(anchor===button&&locked)close(true);
        else open(button,true,e.detail===0);
      };
      button.onkeydown=e=>{
        if(['ArrowDown','ArrowRight'].includes(e.key)){e.preventDefault();open(button,true,true);}
      };
    }
  }
  on(menu,'pointerenter',stop);
  on(menu,'pointerleave',()=>{if(!locked)closeTimer=setTimeout(()=>close(),280);});
  on(menu,'click',e=>{
    const choice=e.target.closest('[data-opponent]');
    if(!choice||!anchor)return;
    const id=anchor.dataset.botSeat,select=roster.querySelector(`[data-roster="${id}"]`);
    close();
    select.value=choice.dataset.opponent;
    select.dispatchEvent(new Event('change',{bubbles:true}));
    roster.querySelector(`[data-bot-seat="${id}"]`)?.focus({preventScroll:true});
  });
  on(window,'keydown',e=>{
    if(!anchor)return;
    if(e.key==='Escape'){e.preventDefault();e.stopPropagation();close(true);return;}
    if(e.key==='Tab'){close(menu.contains(e.target));return;}
    if(!menu.contains(e.target)||!['ArrowDown','ArrowUp','Home','End'].includes(e.key))return;
    e.preventDefault();
    const buttons=[...menu.querySelectorAll('button:enabled')],idx=buttons.indexOf(e.target);
    buttons[e.key==='Home'?0:e.key==='End'?buttons.length-1:(idx+(e.key==='ArrowUp'?-1:1)+buttons.length)%buttons.length].focus();
  },true);
  on(document,'pointerdown',e=>{if(!menu.contains(e.target)&&!anchor?.contains(e.target))close();},true);
  on(window,'resize',place);
  on(root,'scroll',e=>{if(!menu.contains(e.target))close();},true);
  return {label,bind,show:id=>open(roster.querySelector(`[data-bot-seat="${id}"]`),true),dispose(){close();abort.abort();menu.remove();}};
}
