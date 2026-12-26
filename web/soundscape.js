import {TURN_LAUNCH_SECONDS,UNIT_SOUNDS,impactCue,soundForEvent,strideVariant} from './unit-sounds.js';
export {selectionCue,soundForEvent} from './unit-sounds.js';

// These extra banks are kept separate from the generated soundtrack catalogue.
// The second column is a per-cue retrigger interval, in milliseconds.
export const CUES=Object.create(null);
function bank(prefix,rows){
  for(const [key,cooldown,volume] of rows){
    const id=prefix+'-'+key;
    CUES[id]={files:[id+'.ogg'],cooldown,volume};
  }
}
bank('era',[['stars',100,.69],['gears',100,.76],['deal',80,.64]]);
bank('field',[
  ['eruption',2300,.76],['flood',2100,.61],['blizzard',2300,.52],
  ['duststorm',2100,.51],['hurricane',2400,.62],['drought',1900,.49]
]);
bank('tile',[
  ['grass',108,.26],['brush',108,.24],['stone',108,.24],
  ['sand',108,.25],['snow',108,.24],['water',108,.23]
]);
bank('weather',[['rain',0,.3],['snow',0,.095]]);
bank('desk',[
  ['page',85,.26],
  ['boot',480,.47],['off',240,.35],['data',74,.28],['wood',370,.46],['glass',320,.38],
  ['press',320,.36],['scroll',190,.34],['hall',330,.38],['inlay',75,.22],
  ['seal',120,.32],['latch',105,.24],['switch',100,.24],
  ['vote-up',48,.3],['vote-down',48,.3],['vote-seal',240,.48]
]);
bank('company',[
  ['armor',160,.39],['tack',220,.43],['quiver',170,.42],['tools',150,.39],
  ['book',180,.4],['engine',220,.41],['rigging',200,.41],['orders',190,.32],
  ['charge',620,.64],['strike',240,.64],['fall',430,.52],['found',800,.56],
  ['inspire',730,.34],['hymn',900,.3],['heal',580,.3],['edict',1200,.37],
  ['concert',860,.38],['dig',520,.43],['timber',450,.52],['stomp',680,.47]
]);

bank('arms',[
  ['bow',185,.58],['longbow',185,.59],['crossbow',220,.51],['volley',345,.48],
  ['sling',240,.48],['hwacha',550,.48],['catapult',430,.5],['trebuchet',530,.51],
  ['spear',175,.46],['axe',190,.47],['blade',185,.46],['musket',330,.49],
  ['rifle',270,.46],['burst',290,.43],['machinegun',480,.43],['flak',440,.47],
  ['cannon',520,.54],['howitzer',590,.57],['tank',470,.52],['salvo',690,.49],
  ['servo',285,.38],['rail',480,.46]
]);
bank('fleet',[
  ['bridge',300,.29],['carrier',580,.52],['destroyer',450,.51],['broadside',690,.59],
  ['frigate',540,.51],['wake',780,.3],['sonar',460,.31],['torpedo',490,.49],
  ['oars',710,.32],['ram',470,.48],['prop',640,.38],['jet',580,.39],
  ['rotor',660,.42],['swarm',530,.34],['bomb',410,.43],['ignition',640,.57],
  ['nuclear',1200,.77],['depth',620,.59],['sinking',740,.46]
]);
bank('gear',[
  ['medkit',230,.31],['herbs',205,.32],['radio',190,.33],['film',200,.36],
  ['harness',190,.36],['scope',210,.34],['ratchet',170,.35],['whet',220,.33],
  ['bolt',210,.32],['breech',215,.37],['tracks',550,.38],['canvas',330,.34],
  ['chisel',360,.38],['pick',415,.42],['hoe',355,.43],['net',390,.41],
  ['shovel',350,.41],['wrench',360,.39],['drill',445,.36],['mallet',360,.4],
  ['saddle',240,.35],['relic',300,.31],['crate',250,.39],['fuse',230,.31],
  ['trumpet',490,.37],['quill',250,.33]
]);
bank('hit',[
  ['shield',170,.49],['mail',180,.48],['plate',200,.43],['cloth',155,.44],['leather',175,.46],
  ['lance',240,.56],['embed',135,.48],['pierce',135,.41],['deflect',160,.36],
  ['stone',205,.47],['crush',365,.55],['spall',225,.43],['ricochet',185,.35],
  ['rounds',190,.41],['hull',275,.52],['splash',310,.43],['breach',480,.52],
  ['shatter',400,.51],['shell',490,.54],['wreck',460,.52],['sea',535,.55],
  ['arc',260,.46],['wreckage',440,.49],['pebble',165,.42]
]);
bank('archive',[['atomicbomb',0,.96],['satellite',0,.93],['moon',0,.94]]);
bank('alert',[['launch',640,.98],['atomic',1200,.84],['fusion',1200,.89]]);
bank('city',[
  ['found',900,.69],['collapse',1550,.71],['districtfall',760,.5],['rubble',420,.42],
  ['building',420,.44],['district',600,.49],['recruit',410,.4],['keel',620,.42],['sail',860,.29],['work',440,.41]
]);
Object.freeze(CUES);

// Map positions are projected by the actual camera, including cylindrical wraps.
function spatial(game,renderer,id){
  if(!renderer||!Number.isInteger(id))return null;
  const t=game.map.tiles[id],w=renderer.width,h=renderer.height;
  if(!t||t.hidden||t.visible===false||!w||!h)return null;
  const center={x:w/2,y:h/2};
  const pos=renderer.screenNear?renderer.screenNear(t,center):renderer.screen(t);
  const x=pos.x/w-.5,y=pos.y/h-.5;
  if(!(Math.abs(x)<=.5&&Math.abs(y)<=.5))return null;
  return {gain:Math.max(.28,.88-Math.hypot(x,y)*.85),pan:1.56*x};
}
const weatherKey=d=>'field-'+d.type;
export function weatherCues(climate){
  if(!climate?.enabled)return [];
  // Short-lived hazards can already be in the recent list at the next snapshot.
  return [...(climate.disasters||[]),...(climate.recent||[]).filter(d=>d.turn===climate.turn)]
    .filter(d=>CUES[weatherKey(d)]);
}
const windup={'arms-blade':.146,'arms-spear':.1,'arms-axe':.16,'company-charge':.74,'company-stomp':.45,melee:.12,'fleet-ram':.32};
const releaseLead={'arms-bow':.06,'arms-longbow':.06,'arms-crossbow':.045,'arms-volley':.025,'arms-catapult':.1,'arms-trebuchet':.15};
const city=a=>a?.type==='city'||a?.population!=null||a?.walls!=null;
const rank={site:5,attack:7,death:5,work:5,hurt:4,move:2};
export function actionRate(game,renderer){
  const playback=renderer?.simulationClock;
  const scaled=(game?.realtime&&game.settings?.playMode!=='turns')||(renderer?.turnPresentation&&playback?.autonomous);
  return scaled&&playback?.rate>0?playback.rate:1;
}
export function sceneCues(game,session,renderer,events,weather){
  const realtime=!!(game.realtime&&game.settings?.playMode!=='turns');
  const cues=[],clock=game.realtime||renderer.turnPresentation?renderer.actionTime:performance.now()/1000;
  const speed=actionRate(game,renderer);
  // Convert presentation time to seconds before subtracting a recording's
  // wind-up. The animation can run in slow motion, the recording does not.
  const wait=time=>Number.isFinite(time-clock)?Math.max(0,(time-clock)/speed):0;
  function emit(id,tile,priority,delay,extra={},pos=id&&spatial(game,renderer,tile)){
    if(!pos)return;
    if(id==='alert-launch'){
      pos.gain=Math.max(.92,pos.gain);
      pos.endPan=spatial(game,renderer,extra.destination)?.pan??pos.pan;
    }
    cues.push({id,tile,...pos,priority,delay,...extra});
  }
  for(const d of weather){
    const tile=spatial(game,renderer,d.center)?d.center:d.tiles.find(id=>spatial(game,renderer,id));
    const pos=spatial(game,renderer,tile);
    if(pos)cues.push({id:weatherKey(d),tile,...pos,gain:pos.gain*(.8+.1*(d.severity||2)),priority:8});
  }
  // Realtime damage can arrive one snapshot after the shot. Only reuse
  // attacks from this camera's visual stream, never a hidden unit lookup.
  const fx=new Map(),engaged=new Map(),aim=new Map(),contacts=new Map();
  const first=events[0]?.id;
  function engage(e){
    for(const unit of [e.actor,e.target])if(unit?.id!=null&&!city(unit))engaged.set(unit.id,e);
  }
  for(const effect of renderer.effects||[]){
    fx.set(effect.id,effect);
    if(effect.kind==='attack'){
      if(effect.id<first&&clock>=effect.started&&clock-effect.started<1.5)engage(effect);
      if(effect.target&&!city(effect.target))aim.set(effect.target.id,effect.id);
    }else if(effect.kind==='hurt'&&aim.has(effect.actor?.id)){
      contacts.set(aim.get(effect.actor.id),effect.started);aim.delete(effect.actor.id);
    }
  }
  // With reduced motion or delayed snapshots the renderer may have already
  // discarded the shot. Search only recent, unconsumed projected attacks.
  const history=game.visuals?.events;
  if(realtime&&history?.length&&events.some(e=>e.kind==='hurt'&&!e.source&&!engaged.has(e.actor?.id))){
    const spent=new Set();
    for(let i=history.length-1;i>=0;i--){
      const shot=history[i];
      if(shot.id>=first||!Number.isFinite(shot.time))continue;
      if(session.time-shot.time>1.5)break;
      if(shot.kind==='hurt')spent.add(shot.actor.id);
      if(shot.kind!=='attack'||!(session.time>=shot.time))continue;
      const origin=game.map.tiles[shot.actor?.tile];
      if(!origin||origin.hidden||origin.visible===false)continue;
      for(const unit of [shot.actor,shot.target])
        if(unit?.id!=null&&!city(unit)&&!spent.has(unit.id)&&!engaged.has(unit.id))engaged.set(unit.id,shot);
    }
  }
  for(const e of events){
    if(e.linkedWith!=null||realtime&&Number.isFinite(e.time)&&Number.isFinite(session.time)&&Math.abs(session.time-e.time)>1.5)continue;
    const a=e.actor,tile=a?.tile,effect=fx.get(e.id),id=soundForEvent(e);
    if(e.kind==='nuke'){
      const launch=!realtime;
      if(launch){
        const lead=effect?(effect.started-clock-TURN_LAUNCH_SECONDS)/speed:0;
        emit('alert-launch',tile,11,Math.max(0,lead),{attack:e.id,destination:e.target?.tile,launchAt:performance.now()/1000+lead});
      }
      emit(id,e.target?.tile,10,effect?wait(effect.started):launch ? TURN_LAUNCH_SECONDS/speed : 0,{follows:e.id,blastAt:effect?.started});
      continue;
    }
    if(!rank[e.kind]||!a)continue;
    if(e.kind==='site'){
      emit(id,tile,e.action==='settled'||e.action==='razed'?9:e.category==='districtfall'?6:5,0);continue;
    }
    if(e.kind==='work'&&e.action==='found'){
      if(realtime)emit('city-work',tile,5,0);
      continue;
    }
    const start=e.kind==='move'?renderer.unitJourneys?.get(a.id)?.started:effect?.started;
    let delay=wait(start);
    if(e.kind==='attack'){
      engage(e);
      const contact=contacts.get(e.id)??effect?.contactAt;
      if(windup[id]!=null)delay=Math.max(delay,wait(contact)-windup[id]);
      else if(Number.isFinite(effect?.releaseAt))delay=Math.max(delay,wait(effect.releaseAt)-(releaseLead[id]||0));
      if(a.carrierId!=null&&UNIT_SOUNDS[a.type]?.surface==='air')emit('fleet-carrier',tile,5,wait(start));
      emit(id,tile,7,delay,{attack:e.id});
      // Buildings do not generate a separate unit hurt event.
      if(city(e.target))emit(impactCue(a,e.target),e.target.tile,6,Math.max(delay,wait(contact)),{follows:e.id});
    }else if(e.kind==='hurt'||e.kind==='death'){
      const attack=engaged.get(a.id),direct=attack?.target?.id===a.id&&!city(attack?.target);
      const source=e.source||(direct?attack?.actor:attack?.target);
      const sound=e.kind==='hurt'?impactCue(source,a):id;
      const priority=direct?(id==='fleet-sinking'||id==='hit-wreckage'?6.5:6):rank[e.kind];
      emit(sound,tile,priority,delay,{follows:attack?.id});
    }else if(e.kind==='move'){
      const pos=spatial(game,renderer,tile);
      if(!pos)continue;
      const dest=e.to??tile;
      const from=e.from===tile?pos:spatial(game,renderer,e.from),to=dest===tile?pos:spatial(game,renderer,dest);
      const extra=from&&to?{pan:from.pan,endPan:to.pan}:{};
      const charge=id==='horse'&&e.path?.length>=3;
      if(!charge&&(id==='horse'||id==='footsteps')){
        const terrain=game.map.tiles[to?dest:tile];
        extra.variant=strideVariant(id,terrain,a.activity?.index??e.id);
      }
      emit(charge?'company-charge':id,tile,id==='horse'?3:rank.move,delay,extra,pos);
    }else if(id==='alert-launch')emit(id,tile,11,delay,{destination:e.target?.tile});
    else emit(id,tile,rank[e.kind],delay);
  }
  cues.sort((a,b)=>b.priority-a.priority||b.gain-a.gain);
  // Under the two-cue budget, finish the loudest shot before admitting
  // another release elsewhere on the battlefield.
  if(cues[0]?.attack!=null){
    const paired=cues.findIndex(c=>c.follows===cues[0].attack);
    if(paired>1)cues.splice(1,0,cues.splice(paired,1)[0]);
  }
  return cues;
}
export const audibleAt=(game,renderer,tile)=>!!spatial(game,renderer,tile);
