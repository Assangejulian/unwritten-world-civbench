// Game timers keep their legacy 20-second representation in saves and native observations.
// Present them as rounds in human games, including shared A/B council markup and tooltips.
export function gameTimeText(text,turnBased){
  if(!turnBased)return text;
  return text.replace(/经济周期/g,'回合').replace(/周期/g,'回合')
    .replace(/(\d[\d,]*(?:\.\d+)?)\s*(?:游戏|模拟)?秒/g,(_,n)=>Math.ceil(Number(n.replaceAll(',',''))/20)+' 回合');
}

// Keep real-time instructions, diagnostics and player-authored text verbatim.
const literal=[
  'script','style','textarea','input','pre','code','[contenteditable]','[data-game-time="off"]',
  '#modal:is([data-page="help"],[data-page="drivers"],[data-page="modelApi"],[data-page="audio"])',
  '.match-review','.driver-table','.driver-error','#audio-now','.audio-credits','.audio-settings',
  '#menu-world','#map-seed','#map-tacks-layer','#map-tacks-panel','#model-observer','.env-save-panel'
].join(',');
const excluded=el=>!el||el.closest(literal)||el.closest('#toast')&&/编译|毫秒/.test(el.textContent);
const scopeAttrs=['data-game-time','data-page','contenteditable'];
const watch={subtree:true,childList:true,characterData:true,attributes:true,attributeFilter:['title','aria-label',...scopeAttrs]};

export function installGameTimeLabels(context){
  // Only converted values need a reversible original. Detached nodes never keep the DOM alive.
  const text=new WeakMap(),attrs={title:new WeakMap(),'aria-label':new WeakMap()};
  let turns=false,disposed=false;
  function project(node,attr){
    const cache=attr?attrs[attr]:text,old=cache.get(node);
    const current=attr?node.getAttribute(attr):node.data;
    if(current==null||(!old&&(!turns||!/(?:周期|秒)/.test(current))))return;
    const raw=old&&old.shown===current?old.raw:current;
    const shown=turns&&!excluded(attr?node:node.parentElement)?gameTimeText(raw,true):raw;
    if(raw===shown)cache.delete(node);else cache.set(node,{raw,shown});
    if(current!==shown){if(attr)node.setAttribute(attr,shown);else node.data=shown;}
  }
  function subtree(root){
    if(root.nodeType===Node.TEXT_NODE){project(root);return;}
    // A node moved under a literal-only ancestor may still display its old projection.
    if(root.nodeType!==Node.ELEMENT_NODE)return;
    project(root,'title');project(root,'aria-label');
    if(!root.firstChild)return;
    const walker=document.createTreeWalker(root,NodeFilter.SHOW_TEXT);
    for(let node=walker.nextNode();node;node=walker.nextNode())project(node);
    for(const el of root.querySelectorAll('[title],[aria-label]')){
      project(el,'title');project(el,'aria-label');
    }
  }
  function rewrite(records){
    const mode=context()?.mode==='turns',switched=mode!==turns;
    turns=mode;
    // Disconnect only during our own writes. A mode switch also consumes pending app writes.
    observer.disconnect();
    try{
      const added=new Set();
      for(const r of records){
        if(r.type==='childList'){
          if(!switched)for(const node of r.addedNodes)added.add(node);
        }else if(scopeAttrs.includes(r.attributeName)){
          if(!switched)added.add(r.target);
        }else{
          // External writes supersede the old original, even if equal to the displayed text.
          const attr=r.attributeName;
          (attr?attrs[attr]:text).delete(r.target);
        }
      }
      if(switched){subtree(document.body);return;}
      for(const r of records)if((r.type==='characterData'||attrs[r.attributeName])&&r.target.isConnected)project(r.target,r.attributeName);
      // Process new roots once, not all siblings or the hidden research tree on every poll.
      outer:for(const node of added){
        if(!node.isConnected)continue;
        for(let p=node.parentElement;p;p=p.parentElement)if(added.has(p))continue outer;
        subtree(node);
      }
    }finally{observer.observe(document.body,watch);}
  }
  const observer=new MutationObserver(rewrite);
  const refresh=()=>{
    if(!disposed&&turns!==(context()?.mode==='turns'))rewrite(observer.takeRecords());
  };
  observer.observe(document.body,watch);
  window.addEventListener('hex:rendered',refresh);
  refresh();
  return {refresh,dispose(){disposed=true;observer.disconnect();window.removeEventListener('hex:rendered',refresh);}};
}
