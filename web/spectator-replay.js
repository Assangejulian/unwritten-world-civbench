// Replay uses the current authorized snapshot, not browser-side movement history.
// Each route is one continuous recorded span. Never connect across missing cells.
const MAX_CHOICES=40,STEP_MS=800,MIN_FRAME_MS=1000/30,MAX_FRAME_MS=80;
function scopeOf(game,session,view){
  const journal=game?.visuals;
  return session?.mode==='turns'&&session.autonomous===true&&journal?.view===view&&
    Number.isInteger(journal.epoch)?JSON.stringify([game.id,session.world??null,view,journal.epoch]):null;
}
function safeRoute(event,game,view){
  const path=event?.path;
  if(event?.kind!=='move'||!Number.isInteger(event.id)||!event.actor||!Array.isArray(path)||
    path.length<2||event.from!==path[0]||event.actor.tile!==path.at(-1))return null;
  const foreign=view>=0&&event.actor.owner!==view;
  return path.every(id=>{
    const tile=game.map.tiles[id];
    return Number.isInteger(id)&&tile?.id===id&&!tile.hidden&&(!foreign||tile.visible===true);
  })?path:null;
}
const samePath=(a,b)=>a?.length===b?.length&&a?.every((tile,i)=>tile===b[i]);

export function createSpectatorReplay({root,renderer,describe}){
  const el=id=>root.querySelector('#movement-replay-'+id);
  const toggle=el('toggle'),panel=el('panel'),record=el('record'),play=el('play'),
    prev=el('prev'),next=el('next'),stop=el('stop'),status=el('status');
  const rate=el('rate'),speeds=root.ownerDocument?.getElementById('speed');
  if(rate&&speeds){
    rate.replaceChildren(...Array.from(speeds.options,option=>option.cloneNode(true)));
    rate.value='1';
  }
  let scope=null,choices=new Map(),selected='',active=null,playing=false,frame=0,last=undefined,optionsKey=null;
  let previousGame=null,previousWorld=null;

  function updateButtons(){
    const position=active?.progress??0,end=(active?.path.length??0)-1;
    const show=active?'第 '+(Math.floor(position+1e-6)+1)+' / '+active.path.length+' 格 · 历史回放':
      choices.size?'选择已记录的移动，不影响对局。':'当前没有可回放的移动。';
    if(status.textContent!==show)status.textContent=show;
    const playText=playing?'暂停回放':active&&position>0&&position<end?'继续回放':active&&position>=end?'重新慢放':'慢放';
    if(play.textContent!==playText)play.textContent=playText;
    play.disabled=!choices.has(selected);prev.disabled=!active||position<=0;
    next.disabled=!choices.has(selected)||!!active&&position>=end;stop.disabled=!active;
  }
  function pause(){
    if(frame)cancelAnimationFrame(frame);
    frame=0;playing=false;last=undefined;
  }
  function clear(){
    pause();
    if(active){active=null;renderer.setMovementReplay(null);}
    updateButtons();
  }
  function open(value){
    panel.hidden=!value;toggle.setAttribute('aria-expanded',String(value));
    if(!value)clear();
    else updateButtons();
  }
  function invalidate(){
    open(false);scope=null;previousGame=null;previousWorld=null;selected='';choices.clear();
    optionsKey=null;record.replaceChildren();record.disabled=true;toggle.hidden=true;
    updateButtons();
  }
  function paint(){
    if(!active)return;
    const {path,progress,type,color,label}=active;
    renderer.setMovementReplay({path,progress,type,color,label});
    updateButtons();
  }
  function focus(step){if(active)renderer.focus(active.path[step]);}
  function begin(){
    if(active)return true;
    const choice=choices.get(selected);
    if(!choice)return false;
    active={...choice,path:choice.path.slice(),progress:0};
    focus(0);paint();
    return true;
  }
  function tick(timestamp){
    frame=0;
    if(!playing||!active||document.hidden){last=undefined;return;}
    if(last===undefined)last=timestamp;
    const elapsed=timestamp-last;
    if(elapsed>=MIN_FRAME_MS){
      last=timestamp;
      active.progress=Math.min(active.path.length-1,active.progress+Math.min(MAX_FRAME_MS,elapsed)*(Number(rate?.value)||1)/STEP_MS);
      if(active.progress>=active.path.length-1)pause();
      paint();
    }
    if(playing)frame=requestAnimationFrame(tick);
  }
  function step(direction){
    if(!begin())return;
    pause();
    const offset=direction<0?Math.ceil(active.progress-1e-6)-1:Math.floor(active.progress+1e-6)+1;
    active.progress=Math.max(0,Math.min(active.path.length-1,offset));focus(active.progress);paint();
  }

  toggle.addEventListener('click',()=>open(panel.hidden));
  record.addEventListener('change',()=>{clear();selected=record.value;updateButtons();});
  play.addEventListener('click',()=>{
    if(playing){pause();updateButtons();return;}
    if(!begin())return;
    if(active.progress>=active.path.length-1){active.progress=0;focus(0);paint();}
    playing=true;last=undefined;if(!document.hidden)frame=requestAnimationFrame(tick);updateButtons();
  });
  prev.addEventListener('click',()=>step(-1));
  next.addEventListener('click',()=>step(1));
  stop.addEventListener('click',clear);
  panel.addEventListener('keydown',event=>{
    if(event.key==='Escape'){event.preventDefault();event.stopPropagation();open(false);toggle.focus();}
  });
  document.addEventListener('visibilitychange',()=>{
    if(frame)cancelAnimationFrame(frame);
    frame=0;last=undefined;
    if(playing&&!document.hidden)frame=requestAnimationFrame(tick);
  });

  function sync(game,session,view){
    const key=scopeOf(game,session,view);
    if(!key){if(scope||!toggle.hidden)invalidate();return;}
    if(scope!==key){invalidate();scope=key;}
    toggle.hidden=false;
    if(previousGame===game&&previousWorld===session.world)return;
    previousGame=game;previousWorld=session.world;
    const events=game.visuals.events||[];
    if(active){
      const event=events.find(e=>String(e.id)===active.id);
      if(!samePath(safeRoute(event,game,view),active.path))clear();
    }
    const fresh=new Map(),put=event=>{
      const path=safeRoute(event,game,view);
      if(!path)return;
      fresh.set(String(event.id),{id:String(event.id),path,type:event.actor.type,...describe(event)});
    };
    for(let i=events.length-1;i>=0&&fresh.size<MAX_CHOICES;i--)put(events[i]);
    if(selected&&!fresh.has(selected)){const saved=events.find(e=>String(e.id)===selected);if(saved)put(saved);}
    choices=fresh;
    if(!choices.has(selected))selected=choices.keys().next().value??'';
    const keyOptions=JSON.stringify([...choices].map(([id,v])=>[id,v.label]));
    if(keyOptions!==optionsKey){
      optionsKey=keyOptions;
      if(choices.size)record.replaceChildren(...[...choices].map(([id,v])=>{
        const option=document.createElement('option');option.value=id;option.textContent=v.label;return option;
      }));
      else{const option=document.createElement('option');option.textContent='暂无移动记录';record.replaceChildren(option);}
    }
    record.value=selected;record.disabled=!choices.size;
    updateButtons();
  }
  return {sync,invalidate,pausePlayback:()=>{pause();updateButtons();}};
}
