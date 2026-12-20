import {historicalNation} from '/nations.mjs';
import {TRACKS,PLAYLISTS,SOUND_SETS} from './audio-catalogue.js';

// Title-reel transition cues, one recording per medium (CC0, see assets/audio/CREDITS.md). Kept out of the generated
// audio-catalogue.js so the catalogue scripts never drop them.
const MENU_CUES=Object.freeze(Object.fromEntries([['stone',.72],['brush',.6],['flash',.62],['heavy',.66],['slr',.6],['digicam',.58],['phone',.55]].map(([k,volume])=>['menu-'+k,{files:['menu-'+k+'.ogg'],cooldown:1200,volume}])));
export const AUDIO_LIMITS=Object.freeze({voices:6,pending:2,buffers:24,pcmBytes:8*1024*1024,eventsPerSnapshot:2});
const TITLE_TRACK='lake-aria';
const clamp=n=>Math.max(0,Math.min(1,Number(n)||0));
const shuffled=items=>{const result=[...items];for(let i=result.length-1;i>0;i--){const j=Math.floor(Math.random()*(i+1));[result[i],result[j]]=[result[j],result[i]];}return result;};
export function encounteredMusicPlayers(game,view){
  if(view===-1)return game.players.filter(p=>p.alive!==false);
  const own=game.players.find(p=>p.id===view);if(!own)return [];
  const ids=[own.id,...(own.met||[])];
  return [...new Set(ids)].map(id=>game.players.find(p=>p.id===id)).filter(p=>p&&(p.id===own.id||p.alive!==false));
}
export class GameAudio {
  constructor(onDelay){
    this.onDelay=onDelay;
    this.preferences={music:.25,effects:.55,muted:false,mood:'auto'};
    try{const saved=JSON.parse(localStorage.getItem('hex-civilizations-audio'));if(saved){this.preferences.music=clamp(saved.music);this.preferences.effects=clamp(saved.effects);this.preferences.muted=!!saved.muted;if(['auto','soft','majestic','heroic'].includes(saved.mood))this.preferences.mood=saved.mood;}}catch{}
    this.context=null;this.unlocked=false;this.unlocking=null;this.voices=new Set();this.uiVoices=new Set();this.uiPlayed=0;this.lastUiSound=-Infinity;this.buffers=new Map();this.pending=new Map();this.lastVariant=new Map();this.cooldowns=new Map();this.bufferBytes=0;this.played=0;this.dropped=0;this.failed=new Set();this.music=null;this.gameMusic=null;this.titleMusic=null;this.handoff=null;this.track=null;this.desired=null;this.worldKey=null;this.sequence=0;this.menuShown=true;this.hidden=document.hidden;this.fadeTimer=null;this.switchTimer=null;this.transition=0;
    this.film=null;this.launchSerial=0;
    this.preview=null;this.previewResume=null;this.previewError='';this.previewSerial=0;this.previewLoading=false;
    this.gameMusic=this.makeMusicElement();this.music=this.gameMusic;
    this.nations=[];this.nationBag=[];this.contactQueue=[];this.trackBags=new Map();this.musicScope=null;
    document.addEventListener('visibilitychange',()=>{
      this.hidden=document.hidden;this.transition++;clearInterval(this.fadeTimer);clearTimeout(this.switchTimer);
      if(this.hidden){this.pauseMusic();this.stopVoices();void this.context?.suspend().catch(()=>{});}
      else if(this.unlocked&&!this.preferences.muted){void this.context?.resume().catch(()=>{});this.updateMusic();}
    });
  }
  makeMusicElement(){
    const media=new Audio();media.preload='none';media.volume=0;
    let waiting;
    media.addEventListener('waiting',()=>{if(!this.hidden)waiting??=performance.now();});
    media.addEventListener('playing',()=>{
      if(waiting!=null)this.onDelay?.(media===this.titleMusic?'menu-music':'game-music',waiting,performance.now()-waiting);
      waiting=null;
    });
    for(const event of ['pause','emptied','error'])media.addEventListener(event,()=>{waiting=null;});
    media.addEventListener('ended',()=>{if(this.music===media)this.preview?this.stopPreview():this.nextTrack();});
    for(const event of ['timeupdate','loadedmetadata'])media.addEventListener(event,()=>{if(this.music===media&&this.preview)this.onChange?.();});
    media.addEventListener('error',()=>{
      if(this.music!==media)return; // A fading, inactive element cannot choose a new track.
      if(this.preview){this.previewError='此曲暂时无法播放，请换一首重试。';media.pause();this.onChange?.();return;}
      if(this.track){this.failed.add(this.track.key);this.nextTrack();this.onChange?.();}
    });
    return media;
  }
  pauseMusic(except=null){
    for(const media of [this.gameMusic,this.titleMusic])if(media&&media!==except){media.pause();if(except)media.volume=0;}
    if(!except)this.handoff=null;
  }
  get musicLevel(){return this.preferences.music*(this.film?(this.film.music?0:.17):1);}
  playMusic({fade=false}={}){
    const media=this.music,token=this.transition,alternate=media===this.titleMusic?this.gameMusic:this.titleMusic;
    if(this.handoff?.media===media&&this.handoff.token===token)return;
    const outgoing=alternate&&!alternate.paused?alternate:null;
    if(!media.paused&&media.readyState>=3&&!outgoing){media.volume=this.musicLevel;return;}
    if(media.paused)media.volume=outgoing||fade?0:this.musicLevel;
    const pending={media,token};this.handoff=pending;
    // Don't release the audible source merely because a new URL was assigned.
    // play() resolves only when playback has actually started.
    void media.play().then(()=>{
      if(this.handoff!==pending||this.transition!==token||this.music!==media)return;
      const done=()=>{if(this.handoff===pending){this.handoff=null;media.volume=this.musicLevel;this.pauseMusic(media);}};
      if(outgoing||fade)this.fadeTo(this.musicLevel,token,done,outgoing);else{media.volume=this.musicLevel;done();}
    }).catch(()=>{if(this.handoff===pending)this.handoff=null;});
  }
  async unlock(){
    if(this.preferences.muted||this.hidden)return;
    if(this.unlocking)return this.unlocking;
    this.unlocking=(async()=>{
      try{
        if(this.preferences.effects>0&&this.context?.state!=='running'){const Context=window.AudioContext||window.webkitAudioContext;if(Context){this.context??=new Context({latencyHint:'interactive'});await this.context.resume();}}
        // Every pointer press and key calls unlock. Retry blocked playback without
        // overwriting the volume of a playing track halfway through a fade.
        if(!this.unlocked||this.music.paused){this.unlocked=true;this.updateMusic();}
      }catch{this.unlocked=false;}
    })();
    try{await this.unlocking;}finally{this.unlocking=null;}
  }
  setPreferences(next){
    for(const key of ['music','effects'])if(key in next)this.preferences[key]=clamp(next[key]);
    if('muted' in next)this.preferences.muted=!!next.muted;
    const moodChanged=next.mood&&next.mood!==this.preferences.mood;
    if(['auto','soft','majestic','heroic'].includes(next.mood))this.preferences.mood=next.mood;
    try{localStorage.setItem('hex-civilizations-audio',JSON.stringify(this.preferences));}catch{}
    if(this.effectsBus){
      const volume=this.effectsBus.gain,now=this.context.currentTime;
      volume.cancelScheduledValues(now);
      if(this.preferences.muted||!this.preferences.effects)volume.setValueAtTime(0,now);
      else volume.setTargetAtTime(this.preferences.effects,now,.012);
    }
    if(this.film){
      if(this.preferences.muted||!this.preferences.effects&&!(this.film.music&&this.preferences.music))this.film.stop();
      else if(this.film.music){
        const level=this.film.gain.gain,now=this.context.currentTime;
        level.cancelScheduledValues(now);
        if(this.preferences.music)level.setTargetAtTime(this.preferences.music,now,.022);
        else level.setValueAtTime(0,now);
      }
    }
    if(this.preferences.muted||this.preferences.effects===0){
      this.stopVoices({film:!this.film?.music});
      if(!this.film)void this.context?.suspend().catch(()=>{});
    }
    if(!this.preferences.muted&&(!this.unlocked||this.preferences.effects>0&&this.context?.state!=='running'))void this.unlock();
    if(this.world)this.sync(this.world,this.session,this.player,this.menuShown,this.renderer,this.view);
    if(moodChanged)this.updateMusic(true);else this.updateMusic();
    this.onChange?.();
  }
  setMenuScene(menuShown){
    if(menuShown)this.film?.stop();
    this.menuShown=menuShown;
    if(this.desired?.menu===menuShown)return;
    this.stopPreview({resume:false});
    this.desired={mood:this.desired?.mood||'soft',menu:menuShown};
    this.updateMusic(true);this.onChange?.();
  }
  sync(game,session,player,menuShown,renderer,view=game.visuals?.view??player){
    this.world=game;this.session=session;this.player=player;this.menuShown=menuShown;this.renderer=renderer;this.view=view;
    if(menuShown||!session?.running)this.stopVoices({ui:false,film:menuShown});
    const p=game.players.find(p=>p.id===(view>=0?view:player))||game.players[0];
    const war=Object.values(p.relations||{}).some(r=>r.status==='war');
    const mood=this.preferences.mood==='auto'?(war&&!menuShown?'heroic':game.cities.filter(c=>c.owner===p.id).length>=5?'majestic':'soft'):this.preferences.mood;
    const scope=[game.id,session?.world,view].join(':'),nations=encounteredMusicPlayers(game,view);
    const reset=this.musicScope!==scope,previous=new Set(this.nations.map(p=>p.id)),eligible=new Set(nations.map(p=>p.id));
    if(this.desired&&this.desired.menu!==menuShown)this.stopPreview({resume:false});
    if(reset){
      if(this.musicScope!==null)this.film?.stop();
      const keepTitle=menuShown&&this.desired?.menu;
      if(!keepTitle){this.stopPreview({resume:false});this.transition++;clearTimeout(this.switchTimer);clearInterval(this.fadeTimer);this.gameMusic.pause();this.gameMusic.volume=0;if(this.music===this.gameMusic)this.track=null;}
      this.musicScope=scope;this.nationBag=[];this.contactQueue=[];this.trackBags.clear();this.failed.clear();
    }
    else {
      this.contactQueue=this.contactQueue.filter(id=>eligible.has(id));
      this.contactQueue.push(...nations.filter(p=>!previous.has(p.id)).map(p=>p.id));
      this.nationBag=this.nationBag.filter(id=>eligible.has(id));
    }
    this.nations=nations;
    const desired={mood,menu:menuShown},changed=reset||this.desired?.menu!==menuShown||this.track?.nationId!==undefined&&!eligible.has(this.track.nationId);
    this.desired=desired;if(changed)this.updateMusic(true);this.onChange?.();
    const journal=game.visuals,key=[game.id,journal?.epoch,journal?.view].join(':');
    const events=this.worldKey===key?(journal?.events||[]).filter(e=>e.id>this.sequence):[];
    const chronicleKey=game.id+':'+journal?.view,newest=game.events?.[0]?.id||0;
    const notices=this.chronicleKey===chronicleKey?(game.events||[]).filter(e=>e.id>(this.noticeSequence||0)&&(e.player===p.id||e.type==='space'&&e.player===null)):[];
    this.chronicleKey=chronicleKey;this.noticeSequence=newest;
    this.worldKey=key;this.sequence=journal?.sequence||0;
    const live=!!(session?.running||session?.mode==='turns'),stillLive=()=>this.worldKey===key&&!this.menuShown&&!this.hidden&&!!(this.session?.running||this.session?.mode==='turns');
    if(!menuShown&&!this.hidden&&this.unlocked&&live&&!this.film&&notices.some(e=>e.type==='space')){
      const serial=this.launchSerial;
      const valid=()=>serial===this.launchSerial&&!this.film&&stillLive();
      clearTimeout(this.launchTimer);
      this.launchTimer=setTimeout(()=>{if(valid())void this.play('launch',{gain:1,pan:0,valid});},320);
    }
    if(!menuShown&&!this.hidden&&this.unlocked&&live)for(const notice of notices.filter(e=>e.type!=='space').slice(0,1)){
      const kind={tech:'research',civic:'research',leader:'ability',trade:'trade',religion:'faith',wonder:'ability',victory:'ability'}[notice.type];
      if(kind)void this.play(kind,{gain:.5,valid:stillLive});
    }
    // Consume every sequence, including muted/hidden/menu events. Never replay a backlog.
    if(menuShown||this.hidden||!live||!renderer||!this.unlocked)return;
    let admitted=0;
    for(const event of events){
      if(admitted>=AUDIO_LIMITS.eventsPerSnapshot)break;
      if(event.kind==='nuke'){const ground=game.map.tiles[event.target?.tile];if(ground&&!ground.hidden&&!(journal.view>=0&&ground.visible===false)){void this.feedback('nuke');admitted++;}continue;}
      const tile=game.map.tiles[event.actor?.tile];if(!tile||tile.hidden||journal.view>=0&&tile.visible===false)continue;
      const center={x:renderer.width/2,y:renderer.height/2},screen=renderer.screenNear?renderer.screenNear(tile,center):renderer.screen(tile);
      if(screen.x<0||screen.y<0||screen.x>renderer.width||screen.y>renderer.height)continue;
      if(Number.isFinite(event.time)&&Math.abs((session.time||0)-event.time)>1.5)continue;
      const kind=soundForEvent(event);if(!kind)continue;
      const distance=Math.hypot((screen.x-center.x)/renderer.width,(screen.y-center.y)/renderer.height);
      const valid=stillLive;
      void this.play(kind,{gain:Math.max(.25,.8-distance),pan:Math.max(-.8,Math.min(.8,(screen.x-center.x)/center.x)),valid});admitted++;
    }
  }
  // Only full-length films own this bus. Compact events retain the normal cue.
  startFilm(kind,duration){
    const inert=()=>{};
    if(!/^(satellite|victory-(science|culture|domination|score|diplomacy|religion))$/.test(kind)||!(duration>0&&Number.isFinite(duration)))return inert;
    if(this.film?.kind===kind)return this.film.stop;
    this.film?.stop();
    const music=kind!=='satellite';
    if(!this.unlocked||this.hidden||this.preferences.muted||!this.preferences.effects&&!(music&&this.preferences.music))return inert;
    const Context=window.AudioContext||window.webkitAudioContext;
    if(!this.context&&!Context)return inert;
    try{this.context??=new Context({latencyHint:'interactive'});}catch{return inert;}
    const ctx=this.context,gain=ctx.createGain(),controller=new AbortController(),started=performance.now();
    const film=this.film={kind,music,gain,controller,layers:new Map()};
    const stop=film.stop=()=>{
      if(this.film!==film)return;
      this.film=null;controller.abort();clearTimeout(film.deadline);
      for(const {source,output} of film.layers.values()){
        const audible=output===gain&&music?this.preferences.music:this.preferences.effects;
        if(audible&&ctx.state==='running'&&!this.preferences.muted&&!this.hidden){
          output.gain.cancelScheduledValues(ctx.currentTime);
          output.gain.setTargetAtTime(0,ctx.currentTime,.01);
          try{source.stop(ctx.currentTime+.055);}catch{}
        }else{
          try{source.stop();}catch{}
          source.disconnect();output.disconnect();
        }
      }
      if(!this.hidden&&!this.preferences.muted&&!this.music.paused)this.music.volume=this.musicLevel;
    };
    ++this.launchSerial;
    if(this.eventLaunch){
      this.eventLaunch.volume.gain.setTargetAtTime(0,ctx.currentTime,.012);
      try{this.eventLaunch.source.stop(ctx.currentTime+.06);}catch{}
    }
    film.deadline=setTimeout(stop,duration*1000+75);
    // Both stems start on one audio clock. A zero slider stays silent and can
    // be raised mid-film without restarting the cue or losing synchronization.
    const load=async suffix=>{
      const version=suffix&&['victory-science','victory-culture','victory-diplomacy'].includes(kind)?3:2;
      const url='/assets/film-score/'+kind+suffix+'.ogg'+(music?'?score='+version:'');
      const response=await fetch(url,{cache:'force-cache',signal:controller.signal});
      if(!response.ok)throw Error('Film sound unavailable');
      const bytes=await response.arrayBuffer();
      if(this.film===film)return ctx.decodeAudioData(bytes);
    };
    const parts=music?['','-fx']:[''];
    void Promise.all([ctx.resume(),Promise.allSettled(parts.map(load))]).then(([,results])=>{
      if(this.film!==film)return;
      const when=ctx.currentTime+.012,elapsed=(performance.now()-started)/1000+.012;
      if(elapsed>=duration||ctx.state!=='running')return stop();
      const bus=this.output();
      results.forEach(({value:buffer},index)=>{
        if(!buffer)return;
        const score=music&&index===0,channel=score?'music':'effects';
        const source=ctx.createBufferSource(),rate=buffer.duration/duration;
        const output=index===0?gain:ctx.createGain();
        source.buffer=buffer;source.playbackRate.value=rate;
        output.gain.setValueAtTime(0,when);
        output.gain.linearRampToValueAtTime(score?this.preferences.music:1,when+.025);
        source.connect(output);output.connect(score?this.limiter:bus);
        film.layers.set(channel,{source,output});
        film.source??=source;
        source.onended=()=>{
          source.disconnect();output.disconnect();film.layers.delete(channel);
          if(!film.layers.size&&this.film===film)stop();
        };
        source.start(when,elapsed*rate);
      });
      if(!film.layers.size)return stop();
      if(!this.music.paused)this.music.volume=this.musicLevel;
    }).catch(stop);
    return stop;
  }
  output(){
    if(!this.effectsBus){
      const c=this.context,bus=this.effectsBus=c.createGain();
      bus.gain.value=this.preferences.effects;
      // A single shared safety limiter for coincident combat and interface sounds.
      const limiter=this.limiter=c.createDynamicsCompressor();
      limiter.threshold.value=-5;limiter.knee.value=4;limiter.ratio.value=12;
      limiter.attack.value=.003;limiter.release.value=.16;
      bus.connect(limiter);limiter.connect(c.destination);
    }
    return this.effectsBus;
  }
  async buffer(file){
    if(this.buffers.has(file)){const record=this.buffers.get(file);this.buffers.delete(file);this.buffers.set(file,record);return record.buffer;}
    if(this.pending.has(file))return this.pending.get(file);
    if(this.pending.size>=AUDIO_LIMITS.pending)return null;
    const task=(async()=>{
      try{
        const response=await fetch('/assets/audio/sfx/'+file,{cache:'force-cache'});if(!response.ok)throw new Error('Sound unavailable');
        const buffer=await this.context.decodeAudioData(await response.arrayBuffer()),bytes=buffer.length*buffer.numberOfChannels*4;
        if(bytes>AUDIO_LIMITS.pcmBytes)return null;
        while(this.buffers.size&&(this.buffers.size>=AUDIO_LIMITS.buffers||this.bufferBytes+bytes>AUDIO_LIMITS.pcmBytes)){const first=this.buffers.keys().next().value;this.bufferBytes-=this.buffers.get(first).bytes;this.buffers.delete(first);}
        this.buffers.set(file,{buffer,bytes});this.bufferBytes+=bytes;return buffer;
      }catch{return null;}finally{this.pending.delete(file);}
    })();this.pending.set(file,task);return task;
  }
  async play(kind,{gain=1,pan=0,valid=()=>true,ui=false}={}){
    const spec=SOUND_SETS[kind]||MENU_CUES[kind],now=performance.now();
    if(!spec||!this.unlocked||!this.context||this.context.state!=='running'||this.hidden||this.preferences.muted||!this.preferences.effects||!valid())return false;
    if(kind==='launch'&&this.voices.size+this.uiVoices.size+this.pending.size>=AUDIO_LIMITS.voices){const oldest=this.voices.values().next().value;if(oldest){try{oldest.stop();}catch{}this.voices.delete(oldest);}}
    if(this.voices.size+this.uiVoices.size+this.pending.size>=AUDIO_LIMITS.voices||now-(this.cooldowns.get(kind)||-Infinity)<spec.cooldown||this.pending.size>=AUDIO_LIMITS.pending){this.dropped++;return false;}
    const candidates=spec.files.filter(file=>file!==this.lastVariant.get(kind)),file=(candidates.length?candidates:spec.files)[Math.floor(Math.random()*(candidates.length||spec.files.length))];
    this.lastVariant.set(kind,file);this.cooldowns.set(kind,now);
    const buffer=await this.buffer(file);
    if(!buffer||!valid()||this.hidden||this.preferences.muted||!this.preferences.effects||this.context.state!=='running'||this.voices.size+this.uiVoices.size>=AUDIO_LIMITS.voices)return false;
    const source=this.context.createBufferSource(),volume=this.context.createGain(),panner=this.context.createStereoPanner();source.buffer=buffer;source.playbackRate.value=.97+Math.random()*.06;volume.gain.value=this.preferences.effects*spec.volume*clamp(gain);panner.pan.value=pan;source.connect(volume);volume.connect(panner);panner.connect(this.context.destination);
    if(ui){const entry={sources:[source],nodes:[volume,panner],out:volume};this.uiVoices.add(entry);source.onended=()=>{this.uiVoices.delete(entry);source.disconnect();volume.disconnect();panner.disconnect();};}
    else{
      this.voices.add(source);
      if(kind==='launch')this.eventLaunch={source,volume};
      source.onended=()=>{
        if(source===this.eventLaunch?.source)this.eventLaunch=null;
        this.voices.delete(source);source.disconnect();volume.disconnect();panner.disconnect();
      };
    }
    source.start();this.played++;return true;
  }
  // Title reel: play / pre-decode the medium cue of the next plate. Callers gate on a user gesture first.
  async cue(name){const kind='menu-'+name;if(!MENU_CUES[kind]||this.hidden||this.preferences.muted||!this.preferences.effects)return false;await this.unlock();return this.play(kind,{gain:1,ui:true});}
  prime(name){const spec=MENU_CUES['menu-'+name];if(spec&&this.context&&!this.preferences.muted&&this.preferences.effects)void this.buffer(spec.files[0]);}
  async feedback(kind='click'){
    const requested=performance.now(),urgent=kind==='nuke'||kind==='era'||kind==='turn'||kind==='intro';if(this.hidden||this.preferences.muted||!this.preferences.effects||(!urgent&&requested-this.lastUiSound<75))return false;
    if(!urgent)this.lastUiSound=requested;await this.unlock();
    if(performance.now()-requested>300||!this.context||this.context.state!=='running'||this.hidden||this.preferences.muted||!this.preferences.effects)return false;
    // Cartographer's desk voice: parchment page, brass catch, cornet calls and a light field drum. No hover sounds; quiet by design.
    const c=this.context,now=c.currentTime,level=this.preferences.effects;
    const noise=()=>{if(!this._noise){const b=c.createBuffer(1,Math.floor(c.sampleRate*.5),c.sampleRate),d=b.getChannelData(0);for(let i=0;i<d.length;i++)d[i]=Math.random()*2-1;this._noise=b;}return this._noise;};
    const voice=(at,duration,build)=>{if((kind!=='nuke'&&this.uiVoices.size>=4)||this.voices.size+this.uiVoices.size>=AUDIO_LIMITS.voices)return false;const out=c.createGain();out.gain.value=level;out.connect(c.destination);const nodes=[out],sources=[];build(out,nodes,sources,at);const lead=sources[0];if(!lead){out.disconnect();return false;}
      const entry={sources,nodes,out};this.uiVoices.add(entry);lead.onended=()=>{this.uiVoices.delete(entry);for(const n of nodes)try{n.disconnect();}catch{}};for(const src of sources){src.start(at);src.stop(at+duration+.02);}return true;};
    const env=(node,at,peak,attack,decay)=>{node.gain.setValueAtTime(0,at);node.gain.linearRampToValueAtTime(peak,at+attack);node.gain.exponentialRampToValueAtTime(.0001,at+attack+decay);};
    const tap=(freq,at,peak)=>voice(at,.08,(out,nodes,sources)=>{const o=c.createOscillator(),g=c.createGain();o.type='triangle';o.frequency.setValueAtTime(freq,at);o.frequency.exponentialRampToValueAtTime(freq*.62,at+.06);env(g,at,peak,.003,.06);o.connect(g);g.connect(out);
      const n=c.createBufferSource(),f=c.createBiquadFilter(),ng=c.createGain();n.buffer=noise();f.type='bandpass';f.frequency.value=1800;f.Q.value=1.4;env(ng,at,peak*.35,.001,.025);n.connect(f);f.connect(ng);ng.connect(out);nodes.push(o,g,n,f,ng);sources.push(o,n);});
    const drum=(at,peak)=>voice(at,.5,(out,nodes,sources)=>{const o=c.createOscillator(),g=c.createGain();o.type='sine';o.frequency.setValueAtTime(118,at);o.frequency.exponentialRampToValueAtTime(48,at+.32);env(g,at,peak,.006,.42);o.connect(g);g.connect(out);
      const n=c.createBufferSource(),f=c.createBiquadFilter(),ng=c.createGain();n.buffer=noise();f.type='lowpass';f.frequency.value=420;env(ng,at,peak*.5,.002,.16);n.connect(f);f.connect(ng);ng.connect(out);nodes.push(o,g,n,f,ng);sources.push(o,n);});
    const horn=(freqs,at,peak,hold)=>voice(at,hold+.9,(out,nodes,sources)=>{const f=c.createBiquadFilter(),g=c.createGain();f.type='lowpass';f.frequency.setValueAtTime(500,at);f.frequency.linearRampToValueAtTime(1500,at+.35);g.gain.setValueAtTime(0,at);g.gain.linearRampToValueAtTime(peak,at+.32);g.gain.setValueAtTime(peak,at+hold);g.gain.exponentialRampToValueAtTime(.0001,at+hold+.85);f.connect(g);g.connect(out);nodes.push(f,g);
      for(const freq of freqs)for(const detune of [-6,6]){const o=c.createOscillator();o.type='sawtooth';o.frequency.value=freq;o.detune.value=detune;o.connect(f);nodes.push(o);sources.push(o);}});
    const page=(at,peak)=>voice(at,.2,(out,nodes,sources)=>{const n=c.createBufferSource(),f=c.createBiquadFilter(),g=c.createGain();n.buffer=noise();f.type='bandpass';f.Q.value=.9;f.frequency.setValueAtTime(900,at);f.frequency.exponentialRampToValueAtTime(3200,at+.16);g.gain.setValueAtTime(0,at);g.gain.linearRampToValueAtTime(peak,at+.035);g.gain.exponentialRampToValueAtTime(.0001,at+.18);n.connect(f);f.connect(g);g.connect(out);nodes.push(n,f,g);sources.push(n);});
    const cornet=(freqs,at,peak,len)=>horn(freqs,at,peak,len);
    const rumble=(at,peak)=>voice(at,3.6,(out,nodes,sources)=>{const n=c.createBufferSource(),f=c.createBiquadFilter(),g=c.createGain();n.buffer=noise();n.loop=true;f.type='lowpass';f.frequency.setValueAtTime(1400,at);f.frequency.exponentialRampToValueAtTime(70,at+3.2);env(g,at,peak,.02,3.3);n.connect(f);f.connect(g);g.connect(out);
      const o=c.createOscillator(),og=c.createGain();o.type='sine';o.frequency.setValueAtTime(64,at);o.frequency.exponentialRampToValueAtTime(28,at+2.6);env(og,at,peak*.9,.01,2.8);o.connect(og);og.connect(out);nodes.push(n,f,g,o,og);sources.push(n,o);});
    // Title entry: a struck bronze chime (inharmonic partials, one voice) and a burst of plate-camera shutter noise.
    const chime=(notes,at,peak)=>voice(at,3.2,(out,nodes,sources)=>{notes.forEach((freq,i)=>{const t=at+i*.11;for(const [ratio,share] of [[1,1],[2.76,.32],[5.4,.12]]){const o=c.createOscillator(),g=c.createGain();o.type='sine';o.frequency.value=freq*ratio;env(g,t,peak*share,.004,2.6/ratio+.4);o.connect(g);g.connect(out);nodes.push(o,g);sources.push(o);}});});
    const shutter=(at,peak)=>voice(at,.16,(out,nodes,sources)=>{for(const [dt,f0] of [[0,4200],[.07,2600]]){const n=c.createBufferSource(),f=c.createBiquadFilter(),g=c.createGain();n.buffer=noise();f.type='bandpass';f.Q.value=2.2;f.frequency.value=f0;env(g,at+dt,peak,.001,.03);n.connect(f);f.connect(g);g.connect(out);nodes.push(n,f,g);sources.push(n);}});
    // Leaving the title: a soft air swell as the plate dissolves into the map (band-passed noise falling in pitch).
    const veil=(at,peak)=>voice(at,1.1,(out,nodes,sources)=>{const n=c.createBufferSource(),f=c.createBiquadFilter(),g=c.createGain();n.buffer=noise();n.loop=true;f.type='bandpass';f.Q.value=.7;f.frequency.setValueAtTime(2600,at);f.frequency.exponentialRampToValueAtTime(260,at+1);g.gain.setValueAtTime(0,at);g.gain.linearRampToValueAtTime(peak,at+.28);g.gain.exponentialRampToValueAtTime(.0001,at+1.05);n.connect(f);f.connect(g);g.connect(out);nodes.push(n,f,g);sources.push(n);});
    let admitted=0;const count=ok=>{if(ok)admitted++;};
    if(kind==='bead'){count(tap(610,now,.065));count(tap(410,now+.065,.04));}
    else if(kind==='courier'){count(drum(now,.09));count(page(now+.15,.045));}
    else if(kind==='woodcut')count(chime([990,1485],now,.032));
    else if(kind==='press'){count(shutter(now,.05));count(page(now+.14,.06));count(tap(510,now+.26,.055));}
    else if(kind==='signal'){count(veil(now,.032));count(tap(1200,now+.2,.035));}
    else if(kind==='confirm'){count(tap(1240,now,.035));count(cornet([523.25,783.99],now+.03,.018,.14));}
    else if(kind==='decline'||kind==='error'){count(cornet([233.08,277.18],now,.02,.18));count(drum(now,.07));}
    else if(kind==='select')count(tap(1480,now,.04));
    else if(kind==='turn'){count(drum(now,.12));count(drum(now+.16,.08));count(cornet([392,587.33],now+.3,.02,.42));}
    else if(kind==='nuke'){count(rumble(now,.3));count(drum(now,.2));count(drum(now+.4,.14));}
    else if(kind==='intro'){count(rumble(now,.05));count(drum(now+.12,.09));count(chime([523.25,659.25,783.99,1046.5],now+.5,.03));count(cornet([261.63,392,523.25],now+.95,.014,1.1));}
    else if(kind==='shutter')count(shutter(now,.05));
    else if(kind==='curtain')count(veil(now,.045));
    else if(kind==='era'){count(cornet([261.63,392,523.25],now,.022,1.0));count(drum(now,.13));count(drum(now+.42,.1));}
    else count(page(now,.05));
    if(!admitted)return false;this.uiPlayed++;return true;
  }
  stopVoices({ui=true,film=true}={}){
    if(film){
      clearTimeout(this.launchTimer);this.launchSerial++;
      this.film?.stop();
    }
    for(const voice of this.voices)try{voice.stop();}catch{}this.voices.clear();if(ui){for(const entry of this.uiVoices){for(const src of entry.sources)try{src.stop();}catch{}try{entry.out.disconnect();}catch{}for(const n of entry.nodes)try{n.disconnect();}catch{}}this.uiVoices.clear();}}
  playlist(){
    if(!this.desired)return [];
    const ids=this.desired.menu?[TITLE_TRACK]:this.nations.flatMap(p=>this.nationTracks(p).map(t=>t.key));
    return [...new Set(ids)].map(id=>TRACKS.find(t=>t.key===id)).filter(t=>t&&!this.failed.has(t.key));
  }
  nationTracks(p){
    const regional=PLAYLISTS[historicalNation(p)?.culture]||PLAYLISTS.classical;
    const available=ids=>[...new Set(ids)].map(id=>TRACKS.find(t=>t.key===id)).filter(t=>t&&!this.failed.has(t.key));
    const preferred=available(regional[this.desired?.mood]||regional.soft);
    return preferred.length?preferred:available(Object.values(regional).flat());
  }
  chooseTrack(){
    let nation=null,tracks=this.playlist();if(!tracks.length)return null;
    if(!this.desired.menu){
      const candidates=this.nations.filter(p=>this.nationTracks(p).length),ids=new Set(candidates.map(p=>p.id));
      this.contactQueue=this.contactQueue.filter(id=>ids.has(id));this.nationBag=this.nationBag.filter(id=>ids.has(id));
      if(!this.nationBag.length){this.nationBag=shuffled([...ids]);if(this.nationBag[0]===this.track?.nationId&&this.nationBag.length>1)[this.nationBag[0],this.nationBag[1]]=[this.nationBag[1],this.nationBag[0]];}
      const id=this.contactQueue.length?this.contactQueue.shift():this.nationBag[0];this.nationBag=this.nationBag.filter(n=>n!==id);
      nation=candidates.find(p=>p.id===id);tracks=this.nationTracks(nation);
    }
    const bagKey=(nation?.id??'menu')+':'+this.desired.mood,allowed=new Set(tracks.map(t=>t.key));
    let bag=(this.trackBags.get(bagKey)||[]).filter(id=>allowed.has(id));
    if(!bag.length)bag=shuffled([...allowed]);
    let index=bag.findIndex(id=>id!==this.track?.key);
    if(index<0&&tracks.length>1){bag=shuffled([...allowed]);index=bag.findIndex(id=>id!==this.track?.key);}
    const [id]=bag.splice(Math.max(0,index),1);this.trackBags.set(bagKey,bag);
    return {...tracks.find(t=>t.key===id),...(nation?{nationId:nation.id,nationName:nation.short||nation.name}: {})};
  }
  async previewTrack(key){
    const track=TRACKS.find(t=>t.key===key);if(!track)return false;
    if(this.preferences.muted||!this.preferences.music){this.previewError='请先取消静音，并调高音乐音量。';this.onChange?.();return false;}
    if(!this.preview)this.previewResume={track:this.track,media:this.music,time:this.music.currentTime,scope:this.musicScope,menu:this.desired?.menu,mood:this.desired?.mood};
    const serial=++this.previewSerial;this.transition++;clearTimeout(this.switchTimer);clearInterval(this.fadeTimer);
    // Preview on the game deck while in the title. Never replace the retained Lake Aria source.
    if(this.music===this.titleMusic)this.music=this.gameMusic;
    this.pauseMusic(this.music);
    this.preview=track;this.previewError='';this.previewLoading=true;this.music.pause();this.music.loop=false;this.track={...track,preview:true};this.music.src='/assets/audio/music/'+track.key+'.ogg';this.music.volume=this.preferences.music;this.onChange?.();
    try{
      await this.unlock();
      if(serial!==this.previewSerial||!this.preview||this.hidden||this.preferences.muted||!this.preferences.music)return false;
      await this.music.play();return serial===this.previewSerial;
    }catch{if(serial===this.previewSerial)this.previewError='此曲暂时无法播放，请换一首重试。';return false;}
    finally{if(serial===this.previewSerial){this.previewLoading=false;this.onChange?.();}}
  }
  stopPreview({resume=true}={}){
    if(!this.preview){this.previewError='';return false;}
    const saved=this.previewResume;this.preview=null;this.previewResume=null;this.previewError='';this.previewLoading=false;this.previewSerial++;
    const token=++this.transition;clearTimeout(this.switchTimer);clearInterval(this.fadeTimer);this.music.pause();this.track=null;
    const retainedTitle=saved?.media&&saved.media===this.titleMusic&&saved.media!==this.music&&saved.track?.titleMenu;
    if(retainedTitle)this.music=saved.media; // Also restore the pointer when abandoning preview on a scene change.
    if(resume){
      if(saved?.track&&saved.menu===this.desired?.menu&&(saved.menu||saved.scope===this.musicScope&&saved.mood===this.desired?.mood)&&!this.failed.has(saved.track.key)){
        this.track=saved.track;this.music.loop=!!saved.track.titleMenu;
        if(!retainedTitle){
          const media=this.music;
          media.addEventListener('loadedmetadata',()=>{if(token===this.transition&&!this.preview&&this.music===media&&this.track?.key===saved.track.key)media.currentTime=Math.min(saved.time||0,Math.max(0,(media.duration||0)-.1));},{once:true});
          media.src='/assets/audio/music/'+saved.track.key+'.ogg';
        }
        this.updateMusic();
      }else this.updateMusic(true);
    }
    this.onChange?.();return true;
  }
  nextTrack(){if(this.desired?.menu){if(!this.stopPreview())this.updateMusic();return;}this.stopPreview({resume:false});this.updateMusic(true);}
  updateMusic(force=false){
    if(!this.unlocked||this.hidden||this.preferences.muted||!this.preferences.music){this.transition++;clearTimeout(this.switchTimer);clearInterval(this.fadeTimer);this.pauseMusic();return;}
    // Manual listening shares the active decoder and never consumes civilization shuffle bags.
    if(this.preview){this.music.volume=this.preferences.music;if(!this.previewLoading&&!this.previewError&&this.music.paused&&!this.music.ended)void this.music.play().catch(()=>{});return;}
    if(!this.desired)return;
    const list=this.playlist();if(!list.length){this.transition++;clearTimeout(this.switchTimer);clearInterval(this.fadeTimer);this.pauseMusic();this.track=null;this.onChange?.();return;}
    if(this.desired.menu){
      clearTimeout(this.switchTimer);
      // Retain just one title decoder and its playhead while playing a match.
      // It stays paused in the background except for a short ready-first handoff.
      this.titleMusic??=this.makeMusicElement();
      const media=this.titleMusic,src='/assets/audio/'+list[0].file;
      if(this.music!==media||media.getAttribute('src')!==src){
        this.transition++;clearInterval(this.fadeTimer);this.music=media;
        if(media.getAttribute('src')!==src)media.src=src;
      }
      this.track={...list[0],titleMenu:true};media.loop=true;this.playMusic();
      this.onChange?.();return;
    }
    if(!force&&this.track&&!this.track.titleMenu&&!this.music.ended&&!this.failed.has(this.track.key)){this.playMusic();return;}
    clearTimeout(this.switchTimer);const token=++this.transition;
    const replace=()=>{
      if(token!==this.transition)return;
      const next=this.chooseTrack();if(!next)return;
      const media=this.gameMusic;this.music=media;
      media.pause();media.loop=false;media.volume=0;this.track=next;media.src='/assets/audio/music/'+next.key+'.ogg';
      this.playMusic({fade:true});this.onChange?.();
    };
    // A natural end has no audible tail to debounce or fade out.
    if(this.music.ended){replace();return;}
    this.switchTimer=setTimeout(()=>{
      if(token!==this.transition)return;
      if(this.music===this.titleMusic)replace();else this.fadeTo(0,token,replace);
    },force?180:0);
  }
  fadeTo(target,token,done,outgoing=null){
    clearInterval(this.fadeTimer);const media=this.music,start=media.volume,from=outgoing?.volume||0;
    let elapsed=0,last=performance.now();
    const timer=setInterval(()=>{
      if(token!==this.transition){clearInterval(timer);return;}
      // A delayed UI task must not collapse the rest of the crossfade into one step.
      const now=performance.now();elapsed+=Math.min(32,now-last);last=now;
      const f=Math.min(1,elapsed/250);
      media.volume=clamp(start+((target?this.musicLevel:target)-start)*f);
      if(outgoing)outgoing.volume=clamp(from*(1-f));
      if(f===1){clearInterval(timer);done?.();}
    },25);
    this.fadeTimer=timer;
  }
  get diagnostics(){return {uiPlayed:this.uiPlayed,uiVoices:this.uiVoices.size,unlocked:this.unlocked,contextState:this.context?.state||'absent',voices:this.voices.size,pending:this.pending.size,buffers:this.buffers.size,pcmBytes:this.bufferBytes,played:this.played,dropped:this.dropped,track:this.track?.key||null,failed:[...this.failed],limits:AUDIO_LIMITS};}
}
export function soundForEvent(event){
  const type=event.actor?.type;
  if(event.kind==='attack'){
    if(['rocketartillery','missilecruiser','drone'].includes(type))return 'missile';
    if(['modernarmor','assaultship'].includes(type))return 'cannon';
    if(['infantry','mechanized'].includes(type))return 'gun';
    if(['catapult'].includes(type))return 'siege';
    if(['cannon','bombard','artillery','tank','frigate','destroyer','battleship','city'].includes(type))return 'cannon';
    if(['musket','rifleman'].includes(type))return 'gun';
    if(['archer','crossbow','slinger'].includes(type))return 'bow';
    return 'melee';
  }
  if(event.kind==='move'){
    if(event.actor?.transport||['galley','frigate','destroyer','battleship','missilecruiser','assaultship'].includes(type))return 'water';
    if(['horseman','knight','courser','cuirassier','cavalry'].includes(type))return 'horse';
    if(['tank','catapult','cannon','bombard','artillery','mechanized','modernarmor','rocketartillery'].includes(type))return 'wheels';
    return 'footsteps';
  }
  if(event.kind==='work')return event.action==='leaderAbility'?'ability':event.action==='religion'||event.action==='spread'?'faith':'build';
  if(event.kind==='hurt')return 'impact';
  return null;
}

export {TRACKS};
