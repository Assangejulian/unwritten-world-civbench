
const fs=require('node:fs/promises');
const path=require('node:path');

// The window can stop servicing JS while the desktop and game server are
// healthy. Keep at most one outstanding sample and probe /health only on a
// sustained delay. Never record URLs, player names, actions or save contents.
const sample='(()=>{const c=window.__civ;if(!c||document.hidden)return null;return {turn:c.game?.turn,menu:!!c.menuShown,busy:!!c.session?.busy,frames:c.renderer.gpuFrames,delays:c.slowOperations.filter(d=>d.ms>=1500).slice(-8)}})()';
const metrics=['main-thread','animation-frame','frame-gap','map-render','menu-music','game-music','map-update','end-turn','state','observation','unit-plan','action','save','new','load'];
function watchGameWindow(win,{app,origin,health,root}){
  const page=win.webContents,log=path.join(root,'logs','desktop-stalls.jsonl');
  let pending=0,busySince=0,blocked=false,busyReported=false,context={},lastDelay=-1,lastTick=0;
  let writes=Promise.resolve();
  function record(event,data={}){
    const freeMiB=Math.round(require('node:os').freemem()/1048576);
    const line=JSON.stringify({time:new Date().toISOString(),event,freeMiB,...context,...data})+'\n';
    writes=writes.then(async()=>{
      await fs.mkdir(path.dirname(log),{recursive:true});
      const stat=await fs.stat(log).catch(()=>null);
      if(stat?.size>=128*1024)await fs.rename(log,log+'.1');
      await fs.appendFile(log,line);
    }).catch(()=>{});
  }
  function probe(event,ms){
    record(event,{ms});
    const start=Date.now();
    void health().then(result=>record('local-server',{ok:!!result,ms:Date.now()-start}),()=>record('local-server',{ok:false,ms:Date.now()-start}));
  }
  function samplePage(){
    const now=Date.now();
    if(win.isDestroyed()||page.isDestroyed()||!win.isVisible()||win.isMinimized()||!page.getURL().startsWith(origin)){
      lastTick=0;busySince=0;busyReported=false;blocked=false;return;
    }
    if(lastTick&&now-lastTick>3500)record('desktop-timer-gap',{ms:now-lastTick});
    lastTick=now;
    if(pending){
      if(!blocked&&now-pending>=2000){blocked=true;probe('renderer-wait',now-pending);}
      return;
    }
    pending=now;
    page.executeJavaScript(sample).then(row=>{
      if(!row||win.isDestroyed()||!win.isVisible()||win.isMinimized())return;
      const elapsed=Date.now()-now;
      if(blocked||elapsed>=2000)record('renderer-response',{ms:elapsed});
      context={turn:Number(row.turn),menu:!!row.menu,busy:!!row.busy,frames:Number(row.frames)};
      let latest=lastDelay;
      for(const d of row.delays){
        const end=d.start+d.ms;
        latest=Math.max(latest,end);
        // Long turns can be normal. Distinguish them from actual frame stalls.
        if(end>lastDelay&&metrics.includes(d.kind)&&(d.kind!=='end-turn'||d.ms>=3000)){
          const timings={};
          for(const key of ['scriptMs','renderMs','blockingMs'])if(Number.isFinite(d[key]))timings[key]=d[key];
          record(d.kind,{ms:Number(d.ms),turn:Number(d.turn),menu:d.scene==='menu',busy:!!d.busy,...timings});
        }
      }
      lastDelay=latest;
      if(!row.busy){busySince=0;busyReported=false;}
      else if(!busySince)busySince=now;
      else if(!busyReported&&now-busySince>=4000){busyReported=true;probe('turn-wait',now-busySince);}
    }).catch(()=>{}).finally(()=>{pending=0;blocked=false;});
  }
  const timer=setInterval(samplePage,1000);
  timer.unref();
  const gpuGone=(_,details)=>{if(details.type==='GPU')record('gpu-exit',{code:details.exitCode,reason:details.reason});};
  app.on('child-process-gone',gpuGone);
  page.on('did-start-loading',()=>{lastDelay=-1;context={};});
  page.on('render-process-gone',(_,details)=>record('renderer-exit',{code:details.exitCode,reason:details.reason}));
  win.once('closed',()=>{clearInterval(timer);app.off('child-process-gone',gpuGone);});
}
module.exports={watchGameWindow};
