import {captureLaunchSite} from './launch-site.js';

// The seat projection already has every science milestone, even when a map
// launch is absent or its event has rotated out. Never request another seat.
const titles={
  satellite:['卫星发射任务成功','Satellite launch successful'],
  moon:['载人登月任务成功','Lunar landing successful'],
  mars_colony:['火星殖民任务成功','Mars settlement established'],
  exoplanet:['系外远征启航成功','Interstellar expedition launched'],
  arrival:['系外行星探索任务成功','Exoplanet exploration successful']
};

const endings={
  domination:['征服胜利','Domination Victory'],culture:['文化胜利','Cultural Victory'],
  religion:['宗教胜利','Religious Victory'],science:['科技胜利','Science Victory'],
  score:['分数胜利','Score Victory'],diplomacy:['外交胜利','Diplomatic Victory']
};
function finalReel(game,view){
  const w=game.winner,p=game.players[w?.player];
  if(!p||!Object.hasOwn(endings,w.type))return null;
  const known=view<0||view===w.player||game.players[view]?.met?.includes(w.player);
  return {kind:'victory-'+w.type,type:w.type,info:{
    color:known&&/^#[0-9a-f]{6}$/i.test(p.color)?p.color:'#9c513a',
    name:known?p.short||p.name:'',turn:w.turn,score:w.score
  }};
}

export function missionProgress(game,view){
  const science=game.players.filter(p=>view===-1||p.id===view)
    .map(p=>p.victory?.science).filter(Boolean);
  const stage=Math.max(0,...science.map(s=>s.stage));
  const steps=science.some(s=>s.total===4)?['satellite','moon','mars_colony','exoplanet']:['satellite','moon','exoplanet'];
  const progress=steps.slice(0,stage);
  if(science.some(s=>s.expedition?.arrived))progress.push('arrival');
  return progress;
}

export function createMissionTheater(renderer,audio){
  let key,turn,baseline=[],ended=false,current,queue=[],frame,previousFocus,interrupted=false;
  const uncover=()=>{
    const map=current?.covered;
    if(map){map.coveredByMission=false;map.dirty=true;current.covered=null;}
  };
  const stop=()=>{
    cancelAnimationFrame(frame);
    if(!current)return;
    uncover();
    current.load?.abort();
    current.stopSound?.();
    current.film?.dispose();
    current.panel.remove();
    current=null;
    window.removeEventListener('keydown',keyDown,true);
    if(previousFocus?.isConnected)previousFocus.focus({preventScroll:true});
  };
  const reset=()=>{queue=[];stop();key=null;};
  const finish=()=>{stop();play();};
  const keyDown=e=>{
    if(e.ctrlKey||e.metaKey||e.altKey||e.key==='F11')return;
    e.preventDefault();e.stopImmediatePropagation();
    if(!e.repeat&&['Escape','Enter',' '].includes(e.key))finish();
  };
  function play(){
    if(current||!queue.length||document.hidden||document.querySelector('dialog[open]'))return;
    const entry=queue.shift(),item=entry.kind,english=document.documentElement.lang.startsWith('en');
    const panel=document.createElement('section');
    panel.id='space-mission';panel.dataset.mission=item;panel.translate=false;
    const caption=(entry.type?endings[entry.type]:titles[item])[+english];
    panel.setAttribute('aria-label',caption);
    const canvas=document.createElement('canvas');
    const title=document.createElement('div');
    title.setAttribute('role','status');
    if(entry.type){
      panel.dataset.victory=entry.type;
      const heading=document.createElement('span'),byline=document.createElement('small');
      heading.textContent=caption;
      const round=english?'Turn '+entry.info.turn:'第 '+entry.info.turn+' 回合';
      byline.textContent=[entry.info.name,round].filter(Boolean).join(' · ');
      heading.append(byline);title.append(heading);
    }else title.textContent=caption;
    const button=document.createElement('button');
    button.type='button';button.textContent=english?'Skip  »':'跳过  »';
    button.onclick=finish;
    previousFocus=document.activeElement;
    panel.append(canvas,title,button);document.body.append(panel);
    const show=current={panel};
    window.addEventListener('keydown',keyDown,true);
    button.focus({preventScroll:true,focusVisible:false});
    const reduced=matchMedia('(prefers-reduced-motion: reduce)').matches;
    const compact=()=>{
      if(current!==show)return;
      uncover();
      show.stopSound?.();show.stopSound=null;
      show.film?.dispose();show.film=null;
      window.removeEventListener('keydown',keyDown,true);
      if(previousFocus?.isConnected)previousFocus.focus({preventScroll:true});
      panel.classList.add('compact','success');
      const start=performance.now();
      const tick=now=>{
        if(current!==show)return;
        if(now-start>2800)finish();else frame=requestAnimationFrame(tick);
      };
      frame=requestAnimationFrame(tick);
    };
    if(reduced)return compact();
    canvas.addEventListener('webglcontextlost',()=>{if(current===show&&show.film){cancelAnimationFrame(frame);compact();}},{once:true});
    const source=entry.type?import('./victory-chronicle.js'):import('./space-cinema.js');
    source.then(async module=>{
      if(current!==show)return;
      if(entry.type){
        const load=show.load=new AbortController();
        const timeout=setTimeout(()=>load.abort(),5500);
        try{
          show.film=await module.makeChronicle(canvas,entry.type,load.signal);
        }catch(error){
          if(current!==show)return;
          console.warn('Falling back to the model scene',error);
        }finally{clearTimeout(timeout);}
        if(current!==show){show.film?.dispose();return;}
        if(!show.film){
          const fallback=await import('./victory-cinema.js');
          if(current!==show)return;
          show.film=fallback.makeFinale(canvas,entry.type,entry.info);
        }
      }else show.film=module.makeCinema(canvas,item,entry.site);
      const film=show.film;
      if(film.ready)await Promise.race([film.ready,new Promise(resolve=>setTimeout(resolve,1000))]);
      if(current!==show||!show.film)return;
      let start;
      const tick=now=>{
        if(current!==show)return;
        start??=now;
        const time=(now-start)/1000;
        if(time>=film.duration)return finish();
        try{film.draw(time);}
        catch(error){console.warn('Mission view unavailable',error);return compact();}
        panel.classList.toggle('success',time>=(film.titleAt??film.duration-3.2));
        panel.style.opacity=String(Math.min(1,(film.duration-time)*2));
        frame=requestAnimationFrame(tick);
      };
      film.draw(0);
      if(entry.type||item==='satellite'){
        try{show.stopSound=audio?.startFilm?.(item,film.duration);}catch(error){console.warn('Film sound unavailable',error);}
      }
      // Do not rasterize a second 3D world behind an opaque cutaway.
      // Keep polling, simulation time and seat projection unchanged.
      const map=renderer?.instance;
      if(map){show.covered=map;map.keys.clear();map.coveredByMission=true;}
      panel.classList.add('ready');
      frame=requestAnimationFrame(tick);
    }).catch(error=>{console.warn('Mission view unavailable',error);compact();});
  }
  document.addEventListener('visibilitychange',()=>{interrupted=true;reset();});
  return {
    get busy(){return !!current||!!queue.length;},
    reset,
    replay(game,view){
      const entry=finalReel(game,view);
      if(entry&&game.visuals?.view===view&&!current&&!document.hidden){queue=[entry];play();}
    },
    sync(game,session,view,menu){
      if(!game||menu||document.hidden||view!==game.visuals?.view){reset();return;}
      const nextKey=JSON.stringify([game.id,session?.world_epoch??session?.world,game.visuals.epoch,view]);
      const progress=missionProgress(game,view);
      if(interrupted||key!==nextKey||game.turn<turn||progress.length<baseline.length){
        reset();key=nextKey;interrupted=false;
      }else{
        for(const kind of progress)if(!baseline.includes(kind))queue.push({kind,site:captureLaunchSite(game,view,kind)});
        if(!ended&&game.winner&&!matchMedia('(prefers-reduced-motion: reduce)').matches){
          const entry=finalReel(game,view);
          if(entry)queue.push(entry);
        }
      }
      turn=game.turn;baseline=progress;ended=!!game.winner;
      play();
    }
  };
}
