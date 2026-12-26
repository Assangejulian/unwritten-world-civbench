// Use actual panel transitions, not polling renders. The archive owns its own tabs.
const papers=new Set(['tech','civic','settings','setup','saves','history','round','matchHistory','climate','audio','drivers','modelApi','help','update','religion']);
const archive={states:'hall',spies:'seal',opinion:'press',tourism:'scroll',cyber:'boot',citizens:'wood'};
const controls='button,input[type="button"],input[type="submit"],[role="button"],[role="tab"],[role="menuitem"],[role="switch"],[role="checkbox"],[role="radio"],summary,a[href]';
const inert=':disabled,[aria-disabled="true"],[inert],[hidden]';
const pages='[role="tab"],[data-dip-tab],[data-dc-view],[data-heritage-next],[data-heritage-prev],[data-work-next],[data-work-prev],[data-religion-next],[data-religion-prev],[data-religion-tab],[data-b4-libf],[data-gov-panel],[data-next-motion]';
const toggles='summary,[aria-pressed],[aria-expanded],[role="switch"],[role="checkbox"],[role="radio"],[data-progress-sort],[data-b4-feed],[data-b4-tracker],[data-b4-chron],[data-b4-slot],[data-b4-unslot],[data-b4-bonus]';
// These controls already play a cue on a real transition, including delayed server replies.
const dedicated=[
  '#audio-preview','#settings-preview','[data-bead]','[data-world-tab]','[data-cr-tab]','[data-cr-close]',
  '[data-unit-panel]','[data-unit-upgrade]','[data-veteran]','.citizen-priorities [data-yield]',
  '[data-modal]','[data-b4-modal]','[data-research-modal]','[data-b4-codex]','[data-b4-tab]','[data-b4-close]',
  '[data-b4-ageopen]','[data-b4-agehist]','[data-b4-ageconfirm]','[data-b4-govapply]','[data-b4-gp]',
  '[data-cw-row]','[data-cw-queue]','[data-cw-dequeue]','[data-cw-repeat]'
].join(',');

// The rankings drawer is mounted lazily. Observe only its state, not the tables
// which are redrawn after every world update.
function watchRankings(accent){
  function bind(drawer){
    let current=null;
    const read=()=>drawer.getAttribute('aria-hidden')==='false'?drawer.dataset.tab||'overview':null;
    const update=()=>{
      const next=read(),prev=current;
      if(next===prev)return;
      current=next;
      if(!next&&document.getElementById('modal')?.open)return;
      accent(!next?'latch':prev?'page':'scroll',()=>read()===next);
    };
    new MutationObserver(update).observe(drawer,{attributes:true,attributeFilter:['aria-hidden','data-tab']});
    update();
  }
  const drawer=document.getElementById('civ-rankings');
  if(drawer)return bind(drawer);
  const observer=new MutationObserver(()=>{
    const added=document.getElementById('civ-rankings');
    if(added){observer.disconnect();bind(added);}
  });
  observer.observe(document.body,{childList:true});
}
export function bindSoundControls(audio){
  const modal=document.getElementById('modal');
  let tab=null,page=null,lastClick=-Infinity,lastId=null,serial=0;
  function accent(id,valid){
    serial++;
    if(audio.unlocked||audio.unlocking)void audio.accent('desk-'+id,1,valid);
  }
  function changeTab(next,prev){
    tab=next;
    if(next===prev)return;
    const id=prev==='cyber'?'off':archive[next]||'inlay';
    accent(id,()=>modal.open&&tab===next);
  }
  new MutationObserver(()=>{
    const next=modal.open?(modal.hasAttribute('data-workshop')?'cityWorkshop':modal.dataset.page||'dialog'):null;
    if(page===next)return;
    const old=page;page=next;
    if(next==='worldsystems')return;
    const terminal=old==='worldsystems'&&tab==='cyber';
    tab=null;
    if(!next){
      if(document.querySelector('#civ-rankings[aria-hidden="false"],dialog[open]'))return;
      if(terminal||!(performance.now()-audio.lastAccent<75))accent(terminal?'off':'latch',()=>!modal.open);
      return;
    }
    const cabinet=next==='greatpeople'||next==='unitMission'&&modal.querySelector('.cab-cases,.cabinet,.cab-repair');
    const id=terminal?'off':next==='trade'||next==='cityWorkshop'?'wood':cabinet?'glass':papers.has(next)?'scroll':'hall';
    accent(id,()=>page===next);
  }).observe(modal,{attributes:true,attributeFilter:['open','data-page','data-workshop']});
  watchRankings(accent);
  // Independent dialogs can close via Escape, backdrop, or keyboard activation.
  // Defer until the native open/close operation has actually succeeded.
  document.addEventListener('beforetoggle',event=>{
    const dialog=event.target;
    if(!dialog.matches?.('dialog:is(#peace-audience,#unit-gallery,#war-declaration,#b4-mainmenu-dlg,.construction-consent,.clp,#dispatch-paper,#b4-age)'))return;
    const opening=event.newState==='open';
    if(opening&&dialog.matches('.clp,#dispatch-paper,#b4-age'))return;
    const start=performance.now();
    setTimeout(()=>{
      if(event.defaultPrevented||dialog.open!==opening||audio.lastAccent>=start||audio.lastUiSound>=start)return;
      if(!opening&&document.querySelector('dialog[open]'))return;
      const id=!opening?'latch':dialog.id==='unit-gallery'?'glass':dialog.id==='peace-audience'?'hall':dialog.id==='b4-mainmenu-dlg'?'wood':'press';
      accent(id,()=>dialog.open===opening);
    },0);
  },true);

  // Workshop arrow shortcuts switch tabs directly without dispatching click.
  document.addEventListener('keydown',event=>{
    const button=event.target.closest?.('[data-cw-mode]');
    if(!button||button.closest(inert)||!['ArrowLeft','ArrowRight','Home','End'].includes(event.key))return;
    setTimeout(()=>{
      const selected=modal.querySelector('[data-cw-mode][aria-selected="true"]');
      if(modal.open&&selected&&selected.dataset.cwMode!==button.dataset.cwMode)accent('page',()=>modal.open&&selected.isConnected);
    },0);
  },true);

  // Give material-specific cues and immediate command receipts precedence over a click.
  document.addEventListener('click',event=>{
    const button=event.target.closest?.(controls);
    if(!button||button.closest(inert)||button.matches(dedicated)||!button.getClientRects().length||
       button.matches('[aria-busy="true"],[role="tab"][aria-selected="true"],input[type="checkbox"],input[type="radio"]'))return;
    // The receipt owns the seal. Never play a generic click while the vote is pending.
    if(button.matches('.wc [data-submit-slate]')){audio.prime('desk-vote-seal');return;}
    if(button.matches('.wc-budget [data-step]')){
      accent(button.dataset.step==='1'?'vote-up':'vote-down',()=>modal.open&&modal.dataset.page==='congress');
      return;
    }
    const time=performance.now();
    const id=button.matches('.lm-country')?'hall':
      button.matches('.lm-hint')?'switch':
      button.matches('[data-deal-kind="tradeDeal"]')?'wood':
      button.matches('[data-deal-kind="demand"],[data-lm-kind="denounce"],[data-lm-kind$="War"]')?'press':
      button.matches('.lm [data-imperial-action],.lm #leader-activate,.lm #ic-alliance-send,.lm #ic-deal-send,.lm #lm-accept')?'seal':
      button.matches('[data-lm-back],.lm-chip,[data-up-close],[data-dismiss],[data-close],.close,[data-back],[data-upd-cancel],[data-b4-agelater],[data-b4-ageclose]')?'latch':
      button.closest('.ws[data-tab="cyber"]')?'data':
      button.matches(pages)?'page':
      button.matches(toggles)?'switch':
      button.closest('.cab-case,.cab-drawer,[data-scroll-case]')?'glass':
      button.closest('[data-trade],.trade-rack')?'wood':
      button.matches('[type="submit"],.button-primary,[data-religion-confirm],[data-b4-menu="save"]')?'seal':'inlay';
    if(id===lastId&&time-lastClick<74)return;
    lastClick=time;lastId=id;
    const token=++serial;
    setTimeout(()=>{
      if(serial!==token||performance.now()-time>240||audio.lastAccent>=time-12||audio.lastUiSound>=time-12)return;
      void audio.accent('desk-'+id);
    },38);
  },true);
  document.addEventListener('change',event=>{
    if(event.target.matches?.('select,input[type="checkbox"],input[type="radio"],input[type="range"]')&&!event.target.matches('[data-cw-work-focus]')&&!event.target.closest(inert))
      accent(tab==='cyber'?'data':'switch');
  },true);
  return changeTab;
}
