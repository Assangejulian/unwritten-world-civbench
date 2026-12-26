// A unit's selection gesture, travel, weapon and receiving surface are independent.
// Keep the registry data-only so title and music-only pages need no game rules.
const roster=Object.create(null);
function group(types,select,move,attack,surface){
  const profile=Object.freeze({select,move,attack,surface});
  for(const type of types.split(' ')){
    if(roster[type])throw Error('Duplicate unit sound '+type);
    roster[type]=profile;
  }
}
group('herbalist','gear-herbs','footsteps',null,'cloth');
group('surgeon fieldmedic','gear-medkit','footsteps',null,'cloth');
group('ambulance','gear-medkit','company-engine',null,'steel');
group('envoy','desk-seal','footsteps',null,'cloth');
group('settler','gear-crate','footsteps',null,'cloth');
group('builder','company-tools','footsteps',null,'leather');
group('scout','gear-scope','footsteps','arms-blade','leather');
group('warrior','company-armor','footsteps','arms-axe','wood');
group('archer','company-quiver','footsteps','arms-bow','leather');
group('spearman','company-armor','footsteps','arms-spear','wood');
group('swordsman manatarms','gear-whet','footsteps','arms-blade','mail');
group('pikeman','company-armor','footsteps','arms-spear','mail');
group('pikeandshot','gear-fuse','footsteps','arms-musket','plate');
group('slinger','company-quiver','footsteps','arms-sling','cloth');
group('horseman courser','company-tack','horse','company-charge','leather');
group('knight','company-tack','horse','company-charge','plate');
group('cuirassier','company-tack','horse','arms-musket','plate');
group('cavalry','company-tack','horse','arms-rifle','leather');
group('heavychariot scythed_chariot','gear-harness','horse','company-charge','wood');
group('camelrider','gear-saddle','horse','company-charge','leather');
group('catapult','gear-ratchet','wheels','arms-catapult','wood');
group('trebuchet','gear-ratchet','wheels','arms-trebuchet','wood');
group('batteringram','gear-mallet','wheels','fleet-ram','wood');
group('siegetower','gear-ratchet','wheels',null,'wood');
group('crossbow','gear-ratchet','footsteps','arms-crossbow','mail');
group('musket','gear-fuse','footsteps','arms-musket','cloth');
group('rifleman','gear-bolt','footsteps','arms-rifle','cloth');
group('cannon bombard','gear-fuse','wheels','arms-cannon','steel');
group('artillery','gear-breech','wheels','arms-howitzer','steel');
group('rocketartillery','gear-radio','gear-tracks','arms-salvo','steel');
group('tank modernarmor','gear-breech','gear-tracks','arms-tank','steel');
group('infantry','gear-bolt','footsteps','arms-burst','cloth');
group('mechanized','company-engine','gear-tracks','arms-machinegun','steel');
group('machinegun','gear-bolt','footsteps','arms-machinegun','steel');
group('skirmisher','company-quiver','footsteps','arms-crossbow','leather');
group('ranger','gear-scope','footsteps','arms-rifle','leather');
group('specops','gear-radio','footsteps','arms-burst','leather');
group('atcrew','gear-breech','footsteps','arms-cannon','cloth');
group('modernat','gear-radio','footsteps','arms-salvo','leather');
group('antiair','gear-breech','wheels','arms-flak','steel');
group('sam','gear-radio','gear-tracks','arms-salvo','steel');
group('autonomousinfantry','arms-servo','arms-servo','arms-burst','steel');
group('giantdeathrobot','arms-servo','gear-tracks','arms-rail','steel');
group('galley athenian_trireme','company-rigging','fleet-oars','fleet-ram','timber');
group('quadrireme','company-rigging','fleet-oars','arms-volley','timber');
group('caravel punt_expedition_ship','company-rigging','city-sail','fleet-ram','timber');
group('frigate privateer sea_dog','company-rigging','city-sail','fleet-frigate','timber');
group('ptolemaic_flagship','company-rigging','fleet-oars','fleet-ram','timber');
group('ironclad','company-engine','fleet-wake','fleet-frigate','hull');
group('destroyer','fleet-bridge','fleet-wake','fleet-destroyer','hull');
group('battleship','fleet-bridge','fleet-wake','fleet-broadside','hull');
group('missilecruiser','gear-radio','fleet-wake','arms-salvo','hull');
group('assaultship','fleet-bridge','fleet-wake','fleet-destroyer','hull');
group('aircraftcarrier','fleet-carrier','fleet-wake','fleet-carrier','hull');
group('submarine nuclearsubmarine','fleet-sonar','water','fleet-torpedo','sub');
group('great_admiral','fleet-bridge','city-sail',null,'timber');
group('bomber','gear-radio','fleet-prop','fleet-bomb','air');
group('fighter','fleet-prop','fleet-prop','arms-machinegun','air');
group('jetfighter stealthfighter','gear-radio','fleet-jet','arms-salvo','air');
group('stealthbomber','fleet-jet','fleet-jet','fleet-bomb','air');
group('drone swarmdrone','desk-data','fleet-swarm','fleet-swarm','air');
group('observationdrone','gear-radio','fleet-swarm',null,'air');
group('helicopter','gear-radio','fleet-rotor','arms-salvo','air');
group('balloon','gear-canvas','gear-canvas',null,'cloth');
group('missionary guru','gear-relic','footsteps',null,'cloth');
group('apostle inquisitor','company-book','footsteps','faith','cloth');
group('warriormonk','gear-relic','footsteps','melee','cloth');
group('trader','gear-saddle','wheels',null,'wood');
group('militaryengineer','gear-wrench','footsteps',null,'leather');
group('archaeologist','gear-chisel','footsteps',null,'cloth');
group('naturalist','gear-scope','footsteps',null,'cloth');
group('rockband','company-concert','footsteps',null,'cloth');
group('journalist','gear-film','footsteps',null,'cloth');
group('great_person','gear-quill','footsteps',null,'cloth');
group('qin_crossbow','gear-ratchet','footsteps','arms-volley','plate');
group('han_cavalry hetairoi','company-tack','horse','company-charge','mail');
group('xuanjia_knight mamluk_knight','gear-harness','horse','company-charge','plate');
group('wuju_guard','company-armor','footsteps','arms-spear','plate');
group('hwacha','gear-fuse','wheels','arms-hwacha','wood');
group('hatamoto_samurai','gear-whet','footsteps','arms-blade','plate');
group('roman_legion','gear-whet','footsteps','arms-blade','wood');
group('praetorian_guard','company-armor','footsteps','arms-blade','plate');
group('persian_immortal','company-quiver','footsteps','arms-longbow','wood');
group('maryannu_chariot','gear-harness','horse','arms-bow','wood');
group('dharma_elephant maurya_war_elephant','gear-trumpet','company-stomp','company-stomp','plate');
group('janissary','gear-fuse','footsteps','arms-musket','cloth');
group('keshig','company-quiver','horse','arms-bow','leather');
group('mandekalu_cavalry','gear-saddle','horse','company-charge','mail');
group('cossack','gear-bolt','horse','arms-rifle','cloth');
group('zulu_impi','company-armor','footsteps','arms-spear','leather');
group('warakaq','company-quiver','footsteps','arms-sling','cloth');
export const UNIT_SOUNDS=Object.freeze(roster);

export const IMPROVEMENT_SOUNDS=Object.freeze({
  farm:'gear-hoe',mine:'gear-pick',pasture:'gear-harness',camp:'gear-canvas',
  quarry:'gear-chisel',plantation:'gear-shovel',fishery:'gear-net',well:'gear-drill',lumbermill:'company-timber',
  alcazar:'gear-mallet',cahokia_mound:'gear-shovel',colossal_head:'gear-chisel',
  mahavihara:'company-book',moai:'gear-chisel',trading_dome:'trade'
});
export const WORK_SOUNDS=Object.freeze({
  found:'city-found',fortify:'company-armor',upgrade:'gear-wrench',heal:'company-heal',
  leaderAbility:'company-edict',activateGreatPerson:'company-inspire',establishPark:'company-inspire',
  concert:'company-concert',report:'menu-slr',excavate:'company-dig',spread:'company-hymn',
  religion:'company-hymn',religiousHeal:'company-heal',chop:'company-timber',plantForest:'gear-shovel',
  clearMarsh:'gear-shovel',buildRoad:'gear-mallet',buildFort:'gear-mallet',repair:'gear-wrench',
  improve:'city-work',harvestResource:'gear-hoe',removeImprovement:'gear-pick',trainVeteran:'gear-relic',
  buildDepot:'gear-crate',buildRailroad:'gear-mallet',buildTunnel:'gear-drill',nuke:'alert-launch',
  plunderTrade:'gear-crate',pillage:'company-timber',
  destroyFort:'hit-crush',destroyRoad:'gear-pick'
});
const surface=actor=>actor?.transport?'timber':UNIT_SOUNDS[actor?.type]?.surface||
  (actor?.type==='city'||actor?.walls!=null||actor?.population!=null?'stone':'cloth');
export function selectionCue(actor){
  return actor?.transport?'company-rigging':UNIT_SOUNDS[actor?.type]?.select||'company-orders';
}
// Realtime paths use a one-based destination index. The simulation moves
// 'started' forward at every leg, including when a poll skips the first one.
export function motionEvent(old,actor){
  const leg=actor?.activity,last=old?.activity;
  if(!old||leg?.action?.type!=='move'||old.id!==actor.id||old.type!==actor.type||
     old.owner!==actor.owner||old.returnSequence!==actor.returnSequence)return null;
  if(last?.action?.type==='move'&&last.started===leg.started&&last.from===leg.from&&last.to===leg.to)return null;
  // Only the issuing member of a moving formation owns the order metadata.
  if(actor.linkedUnit!=null&&!leg.action.detach&&leg.manual===undefined)return null;
  return {kind:'move',actor,from:leg.from,to:leg.to};
}

// Hooves have one take per surface. Boots alternate two takes on each.
export function strideVariant(id,tile,step){
  const surface=tile.road||tile.railroad?1:
    ['snow','tundra','desert'].includes(tile.terrain)?2:
    tile.terrain==='grass'||tile.feature==='forest'||tile.feature==='jungle'?0:1;
  return id==='footsteps'?2*surface+(step&1):surface;
}
const projectiles=new Set(['arms-bow','arms-longbow','arms-crossbow','arms-volley']);
const explosives=new Set(['arms-cannon','arms-howitzer','arms-tank','arms-salvo','arms-flak','arms-hwacha',
  'fleet-bomb','fleet-swarm','fleet-broadside','fleet-destroyer','fleet-frigate','fleet-carrier','fleet-torpedo']);
const gunfire=new Set(['arms-musket','arms-burst','arms-machinegun','arms-rifle']);
export function weaponCue(actor){
  if(actor?.type==='city')return 'arms-cannon';
  if(actor?.type==='giantdeathrobot'&&actor.ranged===false)return 'arms-servo';
  return UNIT_SOUNDS[actor?.type]?.attack||null;
}
export function impactCue(source,victim){
  const material=surface(victim),weapon=weaponCue(source);
  const iron=['plate','steel','hull','mail'].includes(material);
  if(weapon==='faith')return 'gear-relic';
  if(weapon==='arms-rail')return 'hit-arc';
  if(weapon==='fleet-torpedo'||material==='sub')return 'fleet-depth';
  if(explosives.has(weapon)){
    if(material==='stone')return 'hit-breach';
    if(material==='timber')return 'hit-wreck';
    if(material==='hull')return 'hit-sea';
    if(material==='air'||material==='steel')return 'hit-shatter';
    return 'hit-shell';
  }
  if(weapon==='arms-catapult'||weapon==='arms-trebuchet'||weapon==='fleet-ram')
    return material==='timber'?'hit-hull':iron?'hit-spall':'hit-crush';
  if(material==='stone')return 'hit-stone';
  if(projectiles.has(weapon))return iron?'hit-deflect':material==='wood'||material==='timber'?'hit-embed':'hit-pierce';
  if(gunfire.has(weapon))return iron?'hit-ricochet':material==='timber'?'hit-hull':'hit-rounds';
  if(weapon==='arms-sling')return iron?'hit-deflect':'hit-pebble';
  if(weapon==='company-charge'||weapon==='company-stomp')return iron?'hit-plate':'hit-lance';
  return ({wood:'hit-shield',timber:'hit-hull',steel:'hit-spall',air:'hit-shatter',hull:'hit-spall'})[material]||'hit-'+material;
}
export function soundForEvent(e){
  const a=e.actor,p=UNIT_SOUNDS[a?.type];
  switch(e.kind){
    case 'attack':return weaponCue(a);
    case 'hurt':return impactCue(e.source,a);
    case 'death':{
      if(a?.transport)return 'hit-splash';
      const m=surface(a);
      if(['hull','sub','timber'].includes(m))return 'fleet-sinking';
      if(['steel','air'].includes(m))return 'hit-wreckage';
      return 'company-fall';
    }
    case 'move':return e.jump?'arms-servo':a?.transport?'water':p?.move||'footsteps';
    case 'work':
      if(e.action==='fortify'&&p?.surface==='air')return 'gear-wrench';
      if(e.action==='improve')return IMPROVEMENT_SOUNDS[e.item]||WORK_SOUNDS.improve;
      if(e.action==='heal'&&a?.type==='herbalist')return 'gear-herbs';
      if(e.action==='rebase')return a?.carrierId!=null?'fleet-carrier':p?.move||'fleet-jet';
      return WORK_SOUNDS[e.action]||'build';
    case 'site':return e.action==='settled'?'city-found':e.action==='razed'?'city-collapse':'city-'+e.category;
    case 'nuke':return e.item==='hydrogenbomb'?'alert-fusion':'alert-atomic';
    default:return null;
  }
}

export const TURN_LAUNCH_SECONDS=5.6;
