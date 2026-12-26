// Use only the projected tile inspected by the player, never a hidden resource.
export function plotCue(tile){
  if(!tile||tile.hidden||tile.visible===false)return null;
  const {terrain,feature}=tile;
  if(terrain==='coast'||terrain==='ocean'||tile.weather?.inundated||feature==='marsh'||feature==='oasis')return 'tile-water';
  if(terrain==='mountain'||feature==='geothermal'||tile.road||tile.district)return 'tile-stone';
  if(terrain==='snow'||terrain==='tundra')return 'tile-snow';
  if(feature==='forest'||feature==='jungle')return 'tile-brush';
  if(terrain==='desert')return 'tile-sand';
  if(tile.hill)return 'tile-stone';
  return terrain==='grass'||terrain==='plains'?'tile-grass':null;
}

// SkyCycle already determines when rain changes to snow. Sample that same
// signed amount on existing game syncs, without a second weather clock.
function precipitation(audio){
  const r=audio.renderer;
  if(!audio.watching||!audio.unlocked||audio.hidden||audio.menuShown||audio.film||audio.preview||
    audio.preferences.muted||!audio.preferences.effects||audio.context?.state!=='running'||
    r?.liveSpectatorSuspended||r?.simulationClock?.presentationPaused||audio.session?.presentationPaused||
    r?.mapFx?.weather===0||!r?.cam||!r.game?.map||r.game.id!==audio.world?.id)return 0;
  const amount=r.sky?.state?.value?.w;
  if(!Number.isFinite(amount)||Math.abs(amount)<.025)return 0;
  const center=r.tileAtWorld?.(r.cam.x,r.cam.y);
  const known=audio.world?.map?.tiles?.[center?.id];
  if(!center||center.hidden||center.visible===false||!known||known.hidden||known.visible===false)return 0;
  return Math.max(-1,Math.min(1,amount));
}

// The weather bed has one active loop and at most one fading tail. Route
// through the existing effects slider and limiter, outside the combat pool.
export class WeatherBed{
  constructor(audio,cues){
    this.audio=audio;
    this.cues=cues;
  }
  sync(){
    const a=this.audio,amount=precipitation(a);
    if(!amount)return this.stop(.42);
    const id=amount>0?'weather-rain':'weather-snow';
    const spec=this.cues[id],file=spec?.files[0];
    if(!file)return this.stop();
    const level=spec.volume*Math.sqrt(Math.abs(amount));
    if(this.active?.id===id){
      if(this.active.level!==level){
        this.active.level=level;
        this.active.gain.gain.setTargetAtTime(level,a.context.currentTime,.18);
      }
      return;
    }
    if(this.request?.id===id)return;
    this.stop(.42);
    if(this.failed===file&&a.context.currentTime<this.retryAfter)return;
    const request=this.request={id,scope:a.worldKey};
    return this.start(request,file,spec.volume);
  }
  async start(request,file,volume){
    const a=this.audio,ctx=a.context;
    // Let cues from this same snapshot claim their decode slots first.
    await Promise.resolve();
    if(this.request!==request)return;
    if(!a.buffers.has(file)&&a.pending.size){this.request=null;return;}
    const buffer=await a.buffer(file);
    if(this.request!==request)return;
    this.request=null;
    if(!buffer){
      this.failed=file;
      this.retryAfter=ctx.currentTime+20;
      return;
    }
    const amount=precipitation(a);
    if(ctx!==a.context||request.scope!==a.worldKey||!amount||
      (amount>0)!==(request.id==='weather-rain'))return;
    const source=ctx.createBufferSource(),gain=ctx.createGain();
    const loop=this.active={id:request.id,source,gain,level:volume*Math.sqrt(Math.abs(amount))};
    source.buffer=buffer;
    source.loop=true;
    gain.gain.value=0;
    source.connect(gain);
    gain.connect(a.output());
    source.onended=()=>{
      source.disconnect();
      gain.disconnect();
      if(this.active===loop)this.active=null;
      if(this.tail===loop)this.tail=null;
    };
    source.start();
    gain.gain.setTargetAtTime(loop.level,ctx.currentTime,.26);
  }
  stop(fade=.06){
    this.request=null;
    const a=this.audio,ctx=a.context;
    const cut=a.hidden||a.preferences.muted||!a.preferences.effects||ctx?.state!=='running';
    if(this.tail&&(cut||this.active)){
      this.tail.source.stop();
      this.tail.gain.disconnect();
      this.tail=null;
    }
    if(!this.active)return;
    const {source,gain}=this.active;
    if(cut){
      source.stop();
      gain.disconnect();
    }else{
      this.tail=this.active;
      gain.gain.setTargetAtTime(0,ctx.currentTime,fade/6);
      source.stop(ctx.currentTime+fade);
    }
    this.active=null;
  }
}
