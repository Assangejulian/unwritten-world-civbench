import {yieldText} from './yield-art.js';
// One delegated tooltip for rule annotations. Panels render buttons via ruleHelp()
// and don't need to rebind listeners after polling replaces their markup.
const escape=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const buttonSelector='button[data-rule-help]';
const tipId='civ-rule-help';
const mounted=new WeakSet();
export function ruleHelp(label,text){
 if(!String(text??'').trim())return '';
 return `<button type="button" class="rule-help" aria-label="${escape(label)}" aria-pressed="false" data-rule-help="${escape(text).replaceAll('\n','&#10;')}"><svg viewBox="0 0 24 24" aria-hidden="true" focusable="false"><use href="#i-help"/></svg></button>`;
}

export function mountRuleHelp(doc=document){
 if(mounted.has(doc))return;
 mounted.add(doc);
 const win=doc.defaultView;
 const tip=doc.createElement('div');
 tip.id=tipId;tip.className='rule-help-note';tip.setAttribute('role','tooltip');tip.hidden=true;
 const native=typeof tip.showPopover==='function';
 if(native)tip.setAttribute('popover','manual');
 let currentText=null,trigger=null,pinned=false,hideTimer=0,frame=0,described=null;
 const pick=target=>target?.closest?.(buttonSelector);
 const clear=()=>{if(hideTimer){win.clearTimeout(hideTimer);hideTimer=0;}};
 const close=()=>{
  clear();
  if(!trigger)return;
  if(described)trigger.setAttribute('aria-describedby',described);else trigger.removeAttribute('aria-describedby');
  trigger.setAttribute('aria-pressed','false');
  trigger=null;pinned=false;described=null;
  if(native&&tip.matches(':popover-open'))tip.hidePopover();
  tip.hidden=true;
 };
 const visible=r=>r.width>0&&r.height>0;
 function position(){
  if(!trigger)return;
  const r=trigger.getBoundingClientRect();
  if(!trigger.isConnected||!visible(r)){close();return;}
  const viewport=win.visualViewport;
  const left=viewport?.offsetLeft||0,top=viewport?.offsetTop||0,width=viewport?.width||win.innerWidth,height=viewport?.height||win.innerHeight;
  const edge=8,gap=6,xMin=left+edge,yMin=top+edge,xMax=left+width-edge,yMax=top+height-edge;
  if(r.right<xMin||r.left>xMax||r.bottom<yMin||r.top>yMax){close();return;}
  tip.style.setProperty('--rule-help-width',Math.min(314,Math.max(1,width-edge*2))+'px');
  const above=r.top-yMin-gap,below=yMax-r.bottom-gap,flip=below<Math.min(150,tip.scrollHeight)&&above>below;
  tip.style.maxHeight=Math.max(28,flip?above:below)+'px';
  const b=tip.getBoundingClientRect(),x=Math.max(xMin,Math.min(xMax-b.width,(r.left+r.right-b.width)/2)),y=Math.max(yMin,Math.min(yMax-b.height,flip?r.top-gap-b.height:r.bottom+gap));
  tip.style.left=Math.round(x)+'px';tip.style.top=Math.round(y)+'px';
 }
 const requestPosition=()=>{if(trigger&&!frame)frame=win.requestAnimationFrame(()=>{frame=0;position();});};
 function show(node,lock=false){
  clear();if(node===trigger){if(lock){pinned=true;node.setAttribute('aria-pressed','true');}return;}
  if(!node?.dataset.ruleHelp?.trim())return;
  close();trigger=node;described=node.getAttribute('aria-describedby');pinned=lock;
  node.setAttribute('aria-describedby',[described,tipId].filter(Boolean).join(' '));
  node.setAttribute('aria-pressed',String(lock));
  tip.innerHTML=yieldText(escape(node.dataset.ruleHelp));
  currentText=node.dataset.ruleHelp;
  // Native dialogs make the rest of the page inert. Mount within the closest
  // open dialog when relevant; manual popover still paints over its scroll clip.
  (node.closest('dialog[open]')||doc.body).append(tip);tip.hidden=false;
  if(native)tip.showPopover();
  position();
 }
 const delayed=()=>{clear();if(!pinned)hideTimer=win.setTimeout(()=>{if(!trigger?.matches(':hover,:focus-visible')&&!tip.matches(':hover'))close();},130);};
 doc.addEventListener('pointerover',e=>{if(e.pointerType==='touch')return;
  if(tip.contains(e.target)){clear();return;}
  const node=pick(e.target);if(node&&node!==pick(e.relatedTarget)&&(!pinned||node===trigger))show(node);
 });
 doc.addEventListener('pointerout',e=>{if(e.pointerType==='touch')return;
  const node=pick(e.target);if((node&&node!==pick(e.relatedTarget)&&node===trigger)||tip.contains(e.target)&&!tip.contains(e.relatedTarget))delayed();
 });
 doc.addEventListener('focusin',e=>{const node=pick(e.target);if(node?.matches(':focus-visible'))show(node);else if(!node&&pinned)close();});
 doc.addEventListener('focusout',e=>{if(pick(e.target)&&e.target===trigger&&!pinned)delayed();});
 doc.addEventListener('click',e=>{
  const node=pick(e.target);
  if(node){e.preventDefault();e.stopPropagation();if(node===trigger&&pinned)close();else show(node,true);}
  else if(trigger&&!tip.contains(e.target))close();
 },true);
 doc.addEventListener('keydown',e=>{if(trigger&&e.key==='Escape'){e.preventDefault();e.stopImmediatePropagation();close();}},true);
 doc.addEventListener('scroll',requestPosition,true);
 win.addEventListener('resize',requestPosition);
 win.visualViewport?.addEventListener('resize',requestPosition);
 win.visualViewport?.addEventListener('scroll',requestPosition);
 doc.addEventListener('close',()=>{if(trigger?.closest('dialog')&&!trigger.closest('dialog[open]'))close();},true);
 new win.MutationObserver(()=>{
  if(!trigger)return;
  if(!trigger.isConnected||!visible(trigger.getBoundingClientRect())||!trigger.dataset.ruleHelp?.trim()){close();return;}
  if(currentText!==trigger.dataset.ruleHelp){
   currentText=trigger.dataset.ruleHelp;tip.innerHTML=yieldText(escape(currentText));requestPosition();
  }
 }).observe(doc.body,{childList:true,subtree:true,attributes:true,attributeFilter:['data-rule-help']});
}

if(typeof document!=='undefined'){
 if(document.body)mountRuleHelp();else document.addEventListener('DOMContentLoaded',()=>mountRuleHelp(),{once:true});
}
