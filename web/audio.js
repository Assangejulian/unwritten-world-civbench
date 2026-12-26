import {language} from './i18n.js';
import {UNIT_SOUNDS,motionEvent} from './unit-sounds.js';
import {WeatherBed,plotCue} from './field-foley.js';
import {CUES,actionRate,sceneCues,weatherCues,selectionCue,audibleAt,soundForEvent} from './soundscape.js';
import {historicalNation} from '/nations.mjs';
import {TRACKS,PLAYLISTS,SOUND_SETS} from './audio-catalogue.js';

// Title-reel transition cues, one recording per medium (CC0, see assets/audio/CREDITS.md). Kept out of the generated
// audio-catalogue.js so the catalogue scripts never drop them.
const MENU_CUES=Object.freeze(Object.fromEntries([['stone',.72],['brush',.6],['flash',.62],['heavy',.66],['slr',.6],['digicam',.58],['phone',.55]].map(([k,volume])=>['menu-'+k,{files:['menu-'+k+'.ogg'],cooldown:1200,volume}])));
export const AUDIO_LIMITS=Object.freeze({voices:6,pending:2,buffers:24,pcmBytes:8*1024*1024,eventsPerSnapshot:2});
const ARCHIVE={
  atomicbomb:[['奥本海默 · 1965','如今我成了死神，世界的毁灭者。'],['J. Robert Oppenheimer · 1965','Now I am become Death, the destroyer of worlds.']],
  satellite:[['加加林 · 1961','出发！'],['Yuri Gagarin · 1961','Let’s go!']],
  moon:[['肯尼迪 · 1962','我们选择登月。'],['John F. Kennedy · 1962','We choose to go to the Moon.']]
};
const isBlast=id=>id==='alert-atomic'||id==='alert-fusion';
const TITLE_TRACK='lake-aria';
// Mechanical catch, glass medal case, and unfolding standards.
const UNIT_PANEL_CUES={upgrade:'gear-ratchet',trainVeteran:'desk-glass',mergeCorps:'gear-canvas'};
const PANEL_CUES=new Set(['desk-hall','desk-boot','desk-off','desk-scroll',...Object.values(UNIT_PANEL_CUES)]);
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
    this.context=null;this.unlocked=false;this.unlocking=null;this.voices=new Map();this.uiVoices=new Set();this.uiPlayed=0;this.lastUiSound=-Infinity;this.buffers=new Map();this.pending=new Map();this.lastVariant=new Map();this.cooldowns=new Map();this.bufferBytes=0;this.played=0;this.dropped=0;this.failed=new Set();this.music=null;this.gameMusic=null;this.titleMusic=null;this.handoff=null;this.track=null;this.desired=null;this.worldKey=null;this.sequence=0;this.menuShown=true;this.hidden=document.hidden;this.fadeTimer=null;this.switchTimer=null;this.transition=0;
    this.weather=new WeatherBed(this,CUES);
    this.cueTimers=new Set();this.blasts=new Set();this.soundGeneration=0;this.uiGeneration=0;
    this.film=null;this.launchSerial=0;
    this.preview=null;this.previewResume=null;this.previewError='';this.previewSerial=0;this.previewLoading=false;
    this.gameMusic=this.makeMusicElement();this.music=this.gameMusic;
    this.nations=[];this.nationBag=[];this.contactQueue=[];this.trackBags=new Map();this.musicScope=null;
    document.addEventListener('visibilitychange',()=>{
      this.hidden=document.hidden;this.transition++;clearInterval(this.fadeTimer);clearTimeout(this.switchTimer);
      if(this.hidden){this.watching=false;this.pauseMusic();this.stopVoices();void this.context?.suspend().catch(()=>{});}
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
  get musicLevel(){return this.preferences.music*(this.announcer ? .23 : 1)*(this.film?(this.film.music?0:.17):1);}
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
        // The first research tree can saturate the renderer while its icons
        // decode. Warm its short paper sound while idle, never delay a click.
        if(!this.unlocked&&this.context)window.requestIdleCallback?.(async()=>{
          if(this.pending.size)await Promise.allSettled(this.pending.values());
          if(!this.hidden)this.prime('desk-scroll');
        },{timeout:1200});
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
    if(menuShown){this.weather.stop();this.film?.stop();}
    this.menuShown=menuShown;
    if(menuShown&&this.watching){this.watching=false;this.stopVoices({ui:false});}
    if(this.desired?.menu===menuShown)return;
    this.stopPreview({resume:false});
    this.desired={mood:this.desired?.mood||'soft',menu:menuShown};
    this.updateMusic(true);this.onChange?.();
  }
  sync(game,session,player,menuShown,renderer,view=game.visuals?.view??player){
    const lastWorld=this.world;
    this.world=game;this.session=session;this.player=player;this.menuShown=menuShown;this.renderer=renderer;this.view=view;
    const live=!!(session?.running||session?.mode==='turns');
    const p=game.players.find(p=>p.id===(view>=0?view:player))||game.players[0];
    const war=Object.values(p.relations||{}).some(r=>r.status==='war');
    const mood=this.preferences.mood==='auto'?(war&&!menuShown?'heroic':game.cities.filter(c=>c.owner===p.id).length>=5?'majestic':'soft'):this.preferences.mood;
    const scope=[game.id,session?.world,view].join(':'),nations=encounteredMusicPlayers(game,view);
    const reset=this.musicScope!==scope,previous=new Set(this.nations.map(p=>p.id)),eligible=new Set(nations.map(p=>p.id));
    if(this.desired&&this.desired.menu!==menuShown)this.stopPreview({resume:false});
    if(reset){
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
    const journal=game.visuals,key=[scope,journal?.epoch,journal?.view].join(':');
    const fresh=this.worldKey!==key||(journal?.sequence||0)<this.sequence||game.turn<this.lastTurn;
    const watching=live&&!menuShown&&!this.hidden&&!renderer?.liveSpectatorSuspended&&!renderer?.simulationClock?.presentationPaused&&!session?.presentationPaused;
    if(fresh||!watching&&this.watching)this.stopVoices({ui:false});
    // A spectator can change speed while the plume is still on screen.
    for(const source of this.blasts)source.playbackRate.value=actionRate(game,renderer);
    const follow=!fresh&&this.watching&&watching;
    this.watching=watching;this.lastTurn=game.turn;
    const events=follow?(journal?.events||[]).filter(e=>e.id>this.sequence):[];
    const hazards=weatherCues(game.climate);
    const enabled=follow&&this.unlocked&&!this.preferences.muted&&this.preferences.effects>0;
    // Retain a new off-camera storm until it enters the viewport. Never replay
    // an old one on loading, unmuting or when it moves into the recent list.
    const weather=enabled&&renderer?hazards.filter(d=>!this.hazards.has(d.id)&&
      d.tiles.some(id=>audibleAt(game,renderer,id))):[];
    this.hazards=new Set(hazards.filter(d=>!enabled||this.hazards.has(d.id)||weather.includes(d)).map(d=>d.id));
    const chronicleKey=key,newest=game.events?.[0]?.id||0;
    const notices=follow&&this.chronicleKey===chronicleKey?(game.events||[]).filter(e=>e.id>(this.noticeSequence||0)&&(e.player===p.id||e.type==='space'&&e.player===null)):[];
    this.chronicleKey=chronicleKey;this.noticeSequence=newest;
    this.worldKey=key;this.sequence=journal?.sequence||0;
    this.weather.sync();
    if(watching&&!follow)void this.warmScene(key);
    const firsts=game.worldFirsts||[];
    const premieres=firsts.filter(k=>Object.hasOwn(ARCHIVE,k)&&!this.knownFirsts?.has(k));
    this.knownFirsts=new Set(firsts);
    // Advance all cursors even when muted, hidden, loading or changing seats.
    if(!enabled)return;
    const stillLive=()=>this.worldKey===key&&this.watching&&!this.menuShown&&!this.hidden;
    const seen=new Set(),releases=new Map();
    if(notices.some(e=>e.type==='space')&&!this.film){
      const serial=this.launchSerial;
      this.schedule('launch',{valid:()=>stillLive()&&serial===this.launchSerial&&!this.film,gain:premieres.length ? .42 : 1},.32);
    }
    if(premieres.length)this.announce(premieres,stillLive);
    // Compare known city footprints only. Losing sight of an intact district
    // or transferring ownership must not sound like a demolition.
    if(renderer&&lastWorld!==game&&lastWorld?.cities?.length){
      const previousCities=new Map(lastWorld.cities.map(c=>[c.id,c]));
      for(const c of game.cities){
        const old=previousCities.get(c.id);
        if(!old||old.owner!==c.owner)continue;
        const damaged=(tile,category)=>events.push({kind:'site',action:'damage',category,actor:{tile}});
        if(old.buildings?.length>c.buildings?.length&&c.owner===view)
          damaged(c.tile,'rubble');
        for(const d of old.districts||[]){
          const before=lastWorld.map.tiles[d.tile],after=game.map.tiles[d.tile];
          if(before?.hidden||before?.visible===false||!before?.district||!after||after.hidden||after.visible===false)continue;
          if(!after.district||after.pillaged&&!before.pillaged)damaged(d.tile,'districtfall');
        }
      }
    }
    // Realtime movement lives in the activity stream, not the combat journal.
    if(renderer&&lastWorld!==game&&lastWorld?.units&&game.units){
      const active=game.units.filter(u=>(view<0||u.owner===view)&&(
        ['move','rebase'].includes(u.activity?.action?.type)||
        (!game.realtime||game.settings?.playMode==='turns')&&UNIT_SOUNDS[u.type]?.surface==='air'));
      if(active.length){
        const prior=new Map(lastWorld.units.map(u=>[u.id,u]));
        const moved=new Set(events.filter(e=>e.kind==='move').map(e=>e.actor.id));
        for(const u of active){
          const old=prior.get(u.id),activity=u.activity;
          if(!old||old.type!==u.type||moved.has(u.id)||old.returnSequence!==u.returnSequence)continue;
          if(activity?.action?.type==='move'){
            const move=motionEvent(old,u);
            if(move)events.push(move);
          }else if(activity?.action?.type==='rebase'?old.activity?.started!==activity.started:
            old.carrierId!==u.carrierId||u.carrierId==null&&old.tile!==u.tile){
            events.push({kind:'work',action:'rebase',actor:{...old,carrierId:old.carrierId??activity?.action?.carrier??u.carrierId}});
          }
        }
      }
    }
    if(renderer&&(events.length||weather.length)){
      const clock=renderer.simulationClock;
      const speed=clock?.autonomous&&clock.rate>0?Math.min(1,clock.rate):1;
      for(const cue of sceneCues(game,session,renderer,events,weather)){
        if(seen.size>=AUDIO_LIMITS.eventsPerSnapshot)break;
        const {id,tile,pan,gain,variant,delay=0}=cue;
        if(seen.has(id)||delay>(cue.follows!=null&&id.startsWith('alert-')?9:3)/speed||this.cooling(id))continue;
        const valid=()=>stillLive()&&audibleAt(this.world,this.renderer,tile);
        // Keep each contact behind its own weapon on cold decodes.
        const release=cue.attack!=null?{}:null;
        // Match perceived contact to the screen. Only pre-roll events that
        // have a real wind-up. Direct clicks stay immediate.
        const output=Math.min(.09,(this.context?.outputLatency||0)+(this.context?.baseLatency||0));
        const transient=isBlast(id) ? .008 : 0;
        const lead=Math.min(delay*.45,output+transient);
        if(!this.schedule(id,{pan,endPan:cue.endPan,launchAt:cue.launchAt,blastAt:cue.blastAt,gain,variant,valid,after:releases.get(cue.follows)},delay-lead,release))continue;
        if(release)releases.set(cue.attack,release);
        seen.add(id);
      }
    }
    // Work announcements can arrive together with a character animation.
    for(const notice of notices){
      const kind={tech:'research',civic:'research',science:'research',exploration:'company-inspire',leader:'company-edict',trade:'trade',religion:'company-hymn',
        wonder:'company-inspire',victory:'ability',cyber:'desk-data',greatPerson:'company-inspire',espionage:'desk-seal'}[notice.type];
      if(!kind||seen.has(kind)||this.cooling(kind))continue;
      void this.play(kind,{gain:.5,valid:stillLive});break;
    }
  }
  cooling(id){
    const spec=CUES[id]||SOUND_SETS[id]||MENU_CUES[id];
    return spec&&performance.now()-(this.cooldowns.get(id)??-Infinity)<spec.cooldown;
  }
  schedule(id,options,delay,release){
    const start=()=>{
      // A realtime blast can arrive in a new snapshot while its long
      // warning is still decoding. A cached blast must not overtake it.
      if(isBlast(id))options.after??=this.pendingWarning;
      const ready=this.play(id,options);
      if(release)release.ready=ready;
      if(id==='alert-launch'){
        const warning=this.pendingWarning={ready};
        const clear=()=>{if(this.pendingWarning===warning)this.pendingWarning=null;};
        ready.then(clear,clear);
      }
    };
    if(delay<.025){start();return true;}
    if(this.cueTimers.size>=AUDIO_LIMITS.voices)return false;
    // Start the decode during the wind-up. Recheck the camera at contact.
    const spec=CUES[id]||SOUND_SETS[id];
    if(spec&&this.context){
      const i=spec.files.findIndex(f=>f!==this.lastVariant.get(id)&&this.buffers.has(f));
      options.variant??=i>=0?i:Math.max(0,spec.files.findIndex(f=>f!==this.lastVariant.get(id)));
      void this.buffer(spec.files[options.variant]);
    }
    // Recheck the flight clock if a spectator changes speed before impact.
    const track=Number.isFinite(options.blastAt)&&this.renderer?.simulationClock?.autonomous;
    const arm=seconds=>{
      const timer=setTimeout(()=>{
        this.cueTimers.delete(timer);
        if(track){
          const left=(options.blastAt-this.renderer.actionTime)/actionRate(this.world,this.renderer);
          const lead=Math.min(.09,(this.context?.outputLatency||0)+(this.context?.baseLatency||0))+.008;
          if(left>lead+.012){arm(left-lead);return;}
        }
        if(options.valid())start();
      },1000*(track?Math.min(.16,seconds):seconds));
      this.cueTimers.add(timer);
    };
    arm(delay);return true;
  }
  async accent(id,gain=1,valid=()=>true){
    const now=performance.now();
    if(this.hidden||this.preferences.muted||!this.preferences.effects||this.cooling(id))return false;
    this.lastAccent=now;
    if(!this.unlocked||this.context?.state!=='running')await this.unlock();
    if(!valid()||performance.now()-now>(id.startsWith('desk-')?350:1000))return false;
    return this.play(id,{ui:true,gain,valid});
  }
  openUnitPanel(kind){
    if(!Object.hasOwn(UNIT_PANEL_CUES,kind)||this.menuShown)return false;
    const scope=this.worldKey;
    return this.accent(UNIT_PANEL_CUES[kind],.8,()=>scope===this.worldKey&&!this.menuShown);
  }
  receipt(action,tone,immediate){
    if(tone!=='confirm')return this.feedback(tone);
    if(Object.hasOwn(UNIT_PANEL_CUES,action.type))this.releasePanelCue();
    // Successful map actions already have an audible animation. Avoid a second fanfare.
    if(immediate&&['move','jump','attack','attackCityState','cityAttack','heal','found','chop','improve','leaderAbility',
      'activateGreatPerson','establishPark','excavate','spread','theologicalDuel','concert','report',
      'religiousHeal','repair','buildFort','buildRoad','plantForest','fortify','upgrade','nuke','rebase',
      'buildDepot','buildTunnel','buildRailroad','destroyFort','destroyRoad','pillage','trainVeteran',
      'harvestResource','clearMarsh','removeImprovement','plunderTrade'].includes(action.type))return;
    if(['patrol','cancelPatrol'].includes(action.type))return this.accent('gear-radio');
    if(['mergeCorps','linkUnits','unlinkUnits','levyCityState','fortRelief'].includes(action.type))return this.accent('company-orders');
    if(action.type==='voteCongress'&&immediate)return this.accent('desk-vote-seal');
    if(action.type==='cyberOp')return this.accent('desk-data');
    if(['purchase','buyTile','trade','donateDisasterRelief'].includes(action.type))return this.accent('trade',.85);
    if(action.type==='relocateTrader')return this.accent('desk-wood');
    if(action.type==='setCityWorkTile'){
      const cue=action.mode==='lock'?'desk-vote-up':action.mode==='unlock'?'desk-vote-down':'desk-wood';
      return this.accent(cue,.82);
    }
    if(action.type==='setCityWorkFocus')return this.accent(action.focus==='auto'?'desk-inlay':'desk-switch');
    return this.accent('desk-seal',.9);
  }
  selectPlot(tile,selected){
    const id=plotCue(tile),scope=this.worldKey;
    if(!id||this.menuShown)return;
    return this.accent(id,1,()=>scope===this.worldKey&&!this.menuShown&&selected());
  }
  // Warm only the first handful of visible companies while the map loads.
  // A silent decoder can start before the first gesture without opening an
  // output device. Leave the other decode slot for live input.
  async warmScene(key){
    if(!this.world?.map?.tiles||!this.world.units?.length||this.hidden||
       this.preferences.muted||!this.preferences.effects)return;
    const ids=new Set();
    for(const unit of this.world.units){
      const tile=this.world.map.tiles[unit.tile];
      if(!tile||tile.hidden||tile.visible===false||this.view>=0&&unit.owner!==this.view)continue;
      ids.add(selectionCue(unit));
      if(ids.size===6)break;
    }
    const generation=this.soundGeneration;
    let decoder=this.context;
    if(!decoder){
      try{decoder=new OfflineAudioContext(1,1,44100);}catch{return;}
    }
    for(const id of [...ids,'desk-scroll','desk-hall','desk-inlay','desk-latch']){
      if(this.pending.size)await Promise.allSettled(this.pending.values());
      if(this.worldKey!==key||this.soundGeneration!==generation||this.hidden||this.menuShown||this.pending.size)break;
      const file=CUES[id]?.files[0];
      if(file&&!this.buffers.has(file))await this.buffer(file,decoder);
    }
  }
  primeUnit(actor){
    if(!actor||!this.context||this.hidden||this.preferences.muted||!this.preferences.effects)return;
    const spec=CUES[selectionCue(actor)];
    if(spec)void this.buffer(spec.files[0]);
  }
  selectUnit(actor,selected){
    if(!actor)return;
    this.primeUnit(actor);
    const scope=this.worldKey;
    const current=()=>scope===this.worldKey&&!this.menuShown&&selected();
    const id=selectionCue(actor);
    // The acknowledgement belongs to a deliberate click, even when two
    // adjacent units share the same equipment sample.
    if(performance.now()-(this.cooldowns.get(id)??-Infinity)>85)this.cooldowns.delete(id);
    const result=this.accent(id,id==='fleet-carrier' ? .65 : 1,current);
    // Warm one short local attack sample while its unit is selected.
    const attack=CUES[soundForEvent({kind:'attack',actor})];
    if(attack)void result.then(ok=>{if(ok&&current())void this.buffer(attack.files[0]);});
    return result;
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
    this.weather.stop();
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
  cachedBuffer(file){
    const record=this.buffers.get(file);
    if(!record)return null;
    this.buffers.delete(file);
    this.buffers.set(file,record);
    return record.buffer;
  }
  async buffer(file,decoder=this.context){
    if(this.buffers.has(file))return this.cachedBuffer(file);
    if(this.pending.has(file))return this.pending.get(file);
    if(this.pending.size>=AUDIO_LIMITS.pending)return null;
    const task=(async()=>{
      try{
        const response=await fetch('/assets/audio/sfx/'+file+'?foley=1',{cache:'force-cache',priority:decoder===this.context?'high':'auto'});if(!response.ok)throw new Error('Sound unavailable');
        const buffer=await decoder.decodeAudioData(await response.arrayBuffer()),bytes=buffer.length*buffer.numberOfChannels*4;
        if(bytes>AUDIO_LIMITS.pcmBytes)return null;
        while(this.buffers.size&&(this.buffers.size>=AUDIO_LIMITS.buffers||this.bufferBytes+bytes>AUDIO_LIMITS.pcmBytes)){const first=this.buffers.keys().next().value;this.bufferBytes-=this.buffers.get(first).bytes;this.buffers.delete(first);}
        this.buffers.set(file,{buffer,bytes});this.bufferBytes+=bytes;return buffer;
      }catch{return null;}finally{this.pending.delete(file);}
    })();this.pending.set(file,task);return task;
  }
  // Keep speeches intelligible even when several cities finish in one tick.
  // The generation fence also cancels pending decodes on a seat or game change.
  announce(items,live){
    const generation=this.soundGeneration;
    const valid=()=>generation===this.soundGeneration&&live();
    const queue=this.archiveQueue=(this.archiveQueue||Promise.resolve()).then(async()=>{
      for(const item of items){
        if(!valid())break;
        await new Promise(done=>setTimeout(done,500));
        if(!valid())break;
        let finish;
        const ended=new Promise(done=>{finish=done;});
        const played=await this.play('archive-'+item,{valid,finish});
        if(played)await ended;
      }
    }).finally(()=>{if(this.archiveQueue===queue)this.archiveQueue=null;});
  }
  caption(item,source){
    const [by,line]=ARCHIVE[item][language().startsWith('en')?1:0];
    const panel=document.createElement('div'),credit=document.createElement('span');
    panel.className='archive-quote';panel.translate=false;panel.setAttribute('role','status');
    credit.textContent=by;panel.append(credit,line);document.body.append(panel);
    this.announcer={source,panel};
    this.gameMusic.volume=Math.min(this.gameMusic.volume,this.musicLevel);
  }
  clearCaption(){
    if(!this.announcer)return;
    this.announcer.panel.remove();this.announcer=null;
    if(!this.menuShown&&this.music===this.gameMusic&&!this.gameMusic.paused&&!this.preferences.muted)this.gameMusic.volume=this.musicLevel;
  }
  releasePanelCue(){
    this.panelRequest=null;
    for(const entry of this.uiVoices)if(entry.panel){
      entry.release();
      this.uiVoices.delete(entry);
    }
  }
  async play(kind,{signal,gain=1,pan=0,endPan,launchAt,variant,valid=()=>true,ui=false,after,finish}={}){
    const spec=SOUND_SETS[kind]||CUES[kind]||MENU_CUES[kind],now=performance.now();
    if(signal?.aborted)return false;
    const generation=ui?this.uiGeneration:this.soundGeneration;
    if(!spec||!this.unlocked||!this.context||this.context.state!=='running'||this.hidden||this.preferences.muted||!this.preferences.effects||!valid())return false;
    const speech=kind.startsWith('archive-');
    // A new page supersedes the previous page sound. Don't let several
    // overlapping tails crowd out input feedback during rapid navigation.
    const panel=ui&&PANEL_CUES.has(kind);
    const request=panel?{}:null;
    if(panel&&!this.cooling(kind)){this.releasePanelCue();this.panelRequest=request;}
    const urgent=speech||kind==='launch'||kind.startsWith('alert-')||kind==='city-found'||kind==='city-collapse';
    if(urgent&&this.voices.size+this.uiVoices.size+this.pending.size>=AUDIO_LIMITS.voices){const oldest=[...this.voices.keys()].find(v=>v!==this.announcer?.source&&!this.blasts.has(v));if(oldest){try{oldest.stop();}catch{}this.voices.delete(oldest);}}
    // Reserve one voice for direct interaction during large engagements.
    const limit=AUDIO_LIMITS.voices-(ui||urgent?0:1);
    if(this.voices.size+this.uiVoices.size>=limit||now-(this.cooldowns.get(kind)??-Infinity)<spec.cooldown){this.dropped++;return false;}
    const candidates=spec.files.filter(file=>file!==this.lastVariant.get(kind));
    const choice=candidates.length?candidates:spec.files;
    const file=spec.files[variant]??choice[Math.floor(Math.random()*choice.length)];
    if(!this.buffers.has(file)&&!this.pending.has(file)&&this.pending.size>=AUDIO_LIMITS.pending){
      if(!urgent&&!ui){this.dropped++;return false;}
      await Promise.race(this.pending.values());
      if(generation!==(ui?this.uiGeneration:this.soundGeneration)||!valid()||this.hidden||this.preferences.muted||!this.preferences.effects)return false;
    }
    this.lastVariant.set(kind,file);this.cooldowns.set(kind,now);
    // Start cached feedback in this task, before a large panel redraw.
    const buffer=this.cachedBuffer(file)??await this.buffer(file);
    if(after?.ready)await after.ready;
    if(panel&&this.panelRequest!==request)return false;
    if((ui?this.uiGeneration:this.soundGeneration)!==generation||performance.now()-now>(speech?8000:ui&&kind.startsWith('desk-')?450:1300))return false;
    if(!buffer||signal?.aborted||!valid()||this.hidden||this.preferences.muted||!this.preferences.effects||this.context.state!=='running'||this.voices.size+this.uiVoices.size>=limit)return false;
    const source=this.context.createBufferSource(),volume=this.context.createGain(),panner=this.context.createStereoPanner();source.buffer=buffer;
    // The detonation and its aftershock are mastered to the animation clock.
    const blast=isBlast(kind);
    source.playbackRate.value=blast?actionRate(this.world,this.renderer):
      speech||kind==='alert-launch'||kind.startsWith('era-')?1:.97+Math.random()*.06;
    volume.gain.value=spec.volume*clamp(gain);panner.pan.value=pan;source.connect(volume);volume.connect(panner);panner.connect(this.output());
    if(ui){
      const release=()=>{
        const at=this.context.currentTime;
        volume.gain.setTargetAtTime(0,at,.009);
        source.stop(at+.055);
      };
      const entry={sources:[source],nodes:[volume,panner],out:volume,panel,release};
      signal?.addEventListener('abort',release,{once:true});
      this.uiVoices.add(entry);
      source.onended=()=>{
        signal?.removeEventListener('abort',release);
        this.uiVoices.delete(entry);source.disconnect();volume.disconnect();panner.disconnect();
      };
    }
    else{
      this.voices.set(source,volume.gain);
      if(blast)this.blasts.add(source);
      if(kind==='launch')this.eventLaunch={source,volume};
      if(speech)this.caption(kind.slice(8),source);
      source.onended=()=>{
        if(source===this.announcer?.source)this.clearCaption();
        if(source===this.eventLaunch?.source)this.eventLaunch=null;
        if(source===this.warning?.source)this.warning=null;
        if(blast)this.blasts.delete(source);
        this.voices.delete(source);source.disconnect();volume.disconnect();panner.disconnect();finish?.();
      };
    }
    // A fast simulation can resolve a launch before a full length sample
    // ends. Never allow the engine tail to start after its own blast.
    // Catch up through the warning if a snapshot or first decode took time.
    // Keep the ignition transient locked to the moment the mesh takes off.
    const offset=Number.isFinite(launchAt)?Math.min(.65,Math.max(0,performance.now()/1000-launchAt)):0;
    if(kind==='alert-launch'){
      this.warning={source,volume};
      if(Number.isFinite(endPan)){
        const start=this.context.currentTime-offset;
        panner.pan.setValueAtTime(pan,start+2);
        panner.pan.linearRampToValueAtTime(pan+.27*(endPan-pan),start+3.8);
        panner.pan.linearRampToValueAtTime(endPan,start+5.6);
      }
    }else if(Number.isFinite(endPan)){
      panner.pan.setValueAtTime(pan,this.context.currentTime);
      panner.pan.linearRampToValueAtTime(endPan,this.context.currentTime+Math.min(.8,buffer.duration*.88));
    }
    if(blast&&this.warning){
      const {source:horn,volume:level}=this.warning;
      level.gain.setTargetAtTime(0,this.context.currentTime,.009);
      horn.stop(this.context.currentTime+.045);
      this.warning=null;
    }
    source.start(0,kind.startsWith('era-')?(performance.now()-now)/1000:offset);this.played++;if(ui)this.uiPlayed++;this.lastCue=kind;return true;
  }
  // Title reel: play / pre-decode the medium cue of the next plate. Callers gate on a user gesture first.
  async cue(name){const kind='menu-'+name;if(!MENU_CUES[kind]||this.hidden||this.preferences.muted||!this.preferences.effects)return false;await this.unlock();return this.play(kind,{gain:1,ui:true});}
  prime(name){const spec=CUES[name]||MENU_CUES['menu-'+name];if(spec&&this.context&&!this.preferences.muted&&this.preferences.effects)void this.buffer(spec.files[0]);}
  async feedback(kind='click'){
    const requested=performance.now(),urgent=kind==='era'||kind==='turn'||kind==='intro';if(this.hidden||this.preferences.muted||!this.preferences.effects||(!urgent&&requested-this.lastUiSound<75))return false;
    if(!urgent)this.lastUiSound=requested;await this.unlock();
    if(performance.now()-requested>300||!this.context||this.context.state!=='running'||this.hidden||this.preferences.muted||!this.preferences.effects)return false;
    if(kind==='click'||kind==='select'||kind==='bead')return this.accent(kind==='click'?'desk-inlay':'desk-switch',.82);
    // Cartographer's desk voice: parchment page, brass catch, cornet calls and a light field drum. No hover sounds; quiet by design.
    const c=this.context,now=c.currentTime,level=1;
    const noise=()=>{if(!this._noise){const b=c.createBuffer(1,Math.floor(c.sampleRate*.5),c.sampleRate),d=b.getChannelData(0);for(let i=0;i<d.length;i++)d[i]=Math.random()*2-1;this._noise=b;}return this._noise;};
    const voice=(at,duration,build)=>{if(this.uiVoices.size>=4||this.voices.size+this.uiVoices.size>=AUDIO_LIMITS.voices)return false;const out=c.createGain();out.gain.value=level;out.connect(this.output());const nodes=[out],sources=[];build(out,nodes,sources,at);const lead=sources[0];if(!lead){out.disconnect();return false;}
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
    if(kind==='courier'){count(drum(now,.09));count(page(now+.15,.045));}
    else if(kind==='woodcut')count(chime([990,1485],now,.032));
    else if(kind==='press'){count(shutter(now,.05));count(page(now+.14,.06));count(tap(510,now+.26,.055));}
    else if(kind==='signal'){count(veil(now,.032));count(tap(1200,now+.2,.035));}
    else if(kind==='confirm'){count(tap(1240,now,.035));count(cornet([523.25,783.99],now+.03,.018,.14));}
    else if(kind==='decline'||kind==='error'){count(cornet([233.08,277.18],now,.02,.18));count(drum(now,.07));}
    else if(kind==='turn'){count(drum(now,.12));count(drum(now+.16,.08));count(cornet([392,587.33],now+.3,.02,.42));}
    else if(kind==='intro'){count(rumble(now,.05));count(drum(now+.12,.09));count(chime([523.25,659.25,783.99,1046.5],now+.5,.03));count(cornet([261.63,392,523.25],now+.95,.014,1.1));}
    else if(kind==='shutter')count(shutter(now,.05));
    else if(kind==='curtain')count(veil(now,.045));
    else if(kind==='era'){count(cornet([261.63,392,523.25],now,.022,1.0));count(drum(now,.13));count(drum(now+.42,.1));}
    else count(page(now,.05));
    if(!admitted)return false;this.uiPlayed++;return true;
  }
  stopVoices({ui=true,film=true}={}){
    this.weather.stop();
    if(film)this.film?.stop();
    if(this.menuShown&&!ui)this.releasePanelCue();
    this.archiveQueue=null;this.pendingWarning=null;this.warning=null;this.clearCaption();
    this.soundGeneration++;if(ui)this.uiGeneration++;
    for(const timer of this.cueTimers)clearTimeout(timer);
    this.cueTimers.clear();
    // Release in-world sounds on the audio clock before the title takes
    // over. Cutting a nonzero waveform can produce a loud pop.
    const release=this.menuShown&&!ui&&this.context?.state==='running';
    for(const [voice,gain] of this.voices)try{
      if(release){
        const now=this.context.currentTime;
        gain.cancelScheduledValues(now);
        gain.setTargetAtTime(0,now,.008);
        voice.stop(now+.05);
      }else voice.stop();
    }catch{try{voice.stop();}catch{}}
    this.voices.clear();this.blasts.clear();
    if(ui){for(const entry of this.uiVoices){for(const src of entry.sources)try{src.stop();}catch{}try{entry.out.disconnect();}catch{}for(const n of entry.nodes)try{n.disconnect();}catch{}}this.uiVoices.clear();}
  }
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
    this.weather.stop();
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
  get diagnostics(){return {lastCue:this.lastCue,scheduled:this.cueTimers.size,uiPlayed:this.uiPlayed,uiVoices:this.uiVoices.size,unlocked:this.unlocked,contextState:this.context?.state||'absent',voices:this.voices.size,pending:this.pending.size,buffers:this.buffers.size,pcmBytes:this.bufferBytes,played:this.played,dropped:this.dropped,track:this.track?.key||null,failed:[...this.failed],limits:AUDIO_LIMITS};}
}
export {TRACKS,soundForEvent};
