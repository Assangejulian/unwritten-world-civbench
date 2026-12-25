// Use actual panel transitions, not polling renders. The archive owns its own tabs.
const papers=new Set(['tech','civic','settings','setup','saves','history','round','matchHistory','climate','audio','drivers','modelApi']);
const archive={states:'hall',spies:'seal',opinion:'press',tourism:'scroll',cyber:'boot',citizens:'wood'};
const controls='button,[role="button"],[role="tab"],[role="menuitem"],summary,a[href]';
const inert=':disabled,[aria-disabled="true"],[inert]';
export function bindSoundControls(audio){
  const modal=document.getElementById('modal');
  let tab=null,page=null,lastClick=-Infinity,serial=0;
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
    const next=modal.open?modal.dataset.page||'dialog':null;
    if(page===next)return;
    const old=page;page=next;
    if(next==='worldsystems')return;
    const terminal=old==='worldsystems'&&tab==='cyber';
    tab=null;
    if(!next){
      if(terminal||!(performance.now()-audio.lastAccent<75))accent(terminal?'off':'latch',()=>!modal.open);
      return;
    }
    const cabinet=next==='greatpeople'||next==='unitMission'&&modal.querySelector('.cab-cases,.cabinet,.cab-repair');
    const id=terminal?'off':next==='trade'?'wood':cabinet?'glass':papers.has(next)?'scroll':'hall';
    accent(id,()=>page===next);
  }).observe(modal,{attributes:true,attributeFilter:['open','data-page']});

  // Give material-specific cues and immediate command receipts precedence over a click.
  document.addEventListener('click',event=>{
    const button=event.target.closest?.(controls);
    if(!button||button.closest(inert)||!button.getClientRects().length||
       button.matches('#audio-preview,#settings-preview,[data-bead],[data-world-tab]'))return;
    // These controls are acknowledged by an actual panel transition or server
    // receipt, which can arrive well after the generic click's 38 ms window.
    if(button.matches('[data-unit-panel],[data-unit-upgrade],[data-veteran],.citizen-priorities [data-yield]'))return;
    // The receipt owns the seal. Never play a generic click while the vote is pending.
    if(button.matches('.wc [data-submit-slate]')){audio.prime('desk-vote-seal');return;}
    if(button.matches('.wc-budget [data-step]')){
      accent(button.dataset.step==='1'?'vote-up':'vote-down',()=>modal.open&&modal.dataset.page==='congress');
      return;
    }
    const time=performance.now();
    if(time-lastClick<74)return;
    lastClick=time;
    const id=button.matches('.lm-country')?'hall':
      button.matches('.lm-hint')?'switch':
      button.matches('[data-deal-kind="tradeDeal"]')?'wood':
      button.matches('[data-deal-kind="demand"],[data-lm-kind="denounce"],[data-lm-kind$="War"]')?'press':
      button.matches('.lm [data-imperial-action],.lm #leader-activate,.lm #ic-alliance-send,.lm #ic-deal-send,.lm #lm-accept')?'seal':
      button.matches('[data-lm-back],.lm-chip,[data-up-close]')?'latch':
      button.closest('.ws[data-tab="cyber"]')?'data':
      button.closest('.cab-case,.cab-drawer,[data-scroll-case]')?'glass':
      button.closest('[data-trade],.trade-rack')?'wood':
      button.matches('[aria-pressed],[role="switch"],[aria-expanded]')?'switch':
      button.matches('[data-dismiss],[data-close],.close')?'latch':
      button.matches('[type="submit"],.button-primary')?'seal':'inlay';
    const token=++serial;
    setTimeout(()=>{
      if(serial!==token||audio.lastAccent>=time-12||audio.lastUiSound>=time-12)return;
      void audio.accent('desk-'+id);
    },38);
  },true);
  document.addEventListener('change',event=>{
    if(event.target.matches?.('select,input[type="checkbox"],input[type="radio"]')&&!event.target.matches('[data-cw-work-focus]')&&!event.target.closest(inert))
      accent(tab==='cyber'?'data':'switch');
  },true);
  return changeTab;
}
