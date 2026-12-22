export {RESOURCE_MARKS,RESOURCE_NAME_ZOOM,drawResource,drawResourceLabel} from './resource-badges.js';
import {UNIT_ETCHINGS,UNIT_ANIMATION_HINTS} from './unit-etchings.js';
// Each unit uses the same atlas artwork with a distinct motion profile.
export const UNIT_MOTIONS={
  great_person:{family:'civilian',cadence:11,bob:1.4,swing:.035},
  great_admiral:{family:'naval',cadence:7,bob:.8,swing:.08},
  herbalist:{family:'civilian',cadence:11,bob:1.4,swing:.035},
  surgeon:{family:'civilian',cadence:11,bob:1.4,swing:.035},
  fieldmedic:{family:'civilian',cadence:13,bob:1.4,swing:.035},
  ambulance:{family:'vehicle',cadence:20,bob:.5,swing:.02},
  bomber:{family:'bomb',cadence:18,bob:.5,swing:.02},
  trebuchet:{family:'siege',cadence:18,bob:.6,swing:.04},
  envoy:{family:'civilian',cadence:11,bob:1.4,swing:.035},
  settler:{family:'civilian',cadence:10,bob:1.4,swing:.04},
  builder:{family:'civilian',cadence:12,bob:1.7,swing:.06},
  trader:{family:'civilian',cadence:7,bob:.65,swing:.03},
  scout:{family:'melee',cadence:17,bob:2.8,swing:.11},
  warrior:{family:'melee',cadence:12,bob:2,swing:.16},
  archer:{family:'arrow',cadence:13,bob:1.8,swing:.07},
  spearman:{family:'melee',cadence:12,bob:1.8,swing:.09},
  swordsman:{family:'melee',cadence:13,bob:2,swing:.2},
  horseman:{family:'cavalry',cadence:16,bob:3.2,swing:.1},
  catapult:{family:'siege',cadence:19,bob:.7,swing:.07},
  crossbow:{family:'arrow',cadence:12,bob:1.8,swing:.06},
  knight:{family:'cavalry',cadence:15,bob:2.7,swing:.14},
  musket:{family:'bullet',cadence:12,bob:1.6,swing:.09},
  cannon:{family:'shell',cadence:20,bob:.7,swing:.1},
  tank:{family:'shell',cadence:24,bob:.5,swing:.025},
  galley:{family:'naval',cadence:7,bob:.8,swing:.08},
  frigate:{family:'shell',cadence:6,bob:.9,swing:.07},
  missionary:{family:'civilian',cadence:11,bob:1.4,swing:.035},
  rifleman:{family:'bullet',cadence:14,bob:1.7,swing:.075},
  bombard:{family:'shell',cadence:20,bob:.65,swing:.1},
  destroyer:{family:'shell',cadence:6,bob:.6,swing:.045}
};

Object.assign(UNIT_MOTIONS,{infantry:{family:'bullet',cadence:14,bob:1.7,swing:.075},mechanized:{family:'bullet',cadence:21,bob:.5,swing:.02},modernarmor:{family:'shell',cadence:24,bob:.5,swing:.02},rocketartillery:{family:'missile',cadence:20,bob:.5,swing:.02},missilecruiser:{family:'missile',cadence:6,bob:.6,swing:.04},assaultship:{family:'naval',cadence:6,bob:.6,swing:.04},drone:{family:'bomb',cadence:18,bob:.4,swing:.02},apostle:{family:'civilian',cadence:11,bob:1.4,swing:.035},inquisitor:{family:'civilian',cadence:11,bob:1.4,swing:.035}});
UNIT_MOTIONS.destroyer.family='naval';
for(const type of ['submarine','nuclearsubmarine'])UNIT_MOTIONS[type]={family:'torpedo',cadence:6,bob:.45,swing:.02};
UNIT_MOTIONS.aircraftcarrier={family:'naval',cadence:6,bob:.45,swing:.02};
export const uniqueMotionBases={"qin_crossbow":"crossbow","han_cavalry":"horseman","xuanjia_knight":"knight","wuju_guard":"manatarms","hwacha":"crossbow","hatamoto_samurai":"manatarms","hetairoi":"horseman","roman_legion":"swordsman","praetorian_guard":"swordsman","athenian_trireme":"galley","persian_immortal":"swordsman","scythed_chariot":"horseman","ptolemaic_flagship":"galley","punt_expedition_ship":"galley","maryannu_chariot":"horseman","dharma_elephant":"pikeman","maurya_war_elephant":"horseman","mamluk_knight":"knight","janissary":"musket","keshig":"courser","mandekalu_cavalry":"knight","zulu_impi":"pikeman","sea_dog":"frigate","cossack":"cavalry","warakaq":"crossbow"};


Object.assign(UNIT_MOTIONS,{slinger:{family:'arrow',cadence:13,bob:1.8,swing:.12},pikeman:{family:'melee',cadence:12,bob:1.8,swing:.09},manatarms:{family:'melee',cadence:13,bob:2,swing:.2},courser:{family:'cavalry',cadence:17,bob:3.2,swing:.1},cuirassier:{family:'cavalry',cadence:15,bob:2.7,swing:.14},cavalry:{family:'cavalry',cadence:17,bob:3,swing:.12},artillery:{family:'shell',cadence:20,bob:.7,swing:.1},battleship:{family:'shell',cadence:6,bob:.6,swing:.045}});

Object.assign(UNIT_MOTIONS,{fighter:{family:'bullet',cadence:18,bob:.4,swing:.02},jetfighter:{family:'missile',cadence:18,bob:.4,swing:.02},stealthfighter:{family:'missile',cadence:18,bob:.4,swing:.02},stealthbomber:{family:'bomb',cadence:18,bob:.4,swing:.02},antiair:{family:'bullet',cadence:20,bob:.5,swing:.02},sam:{family:'missile',cadence:20,bob:.5,swing:.02}});

Object.assign(uniqueMotionBases,Object.fromEntries(Object.entries(UNIT_ETCHINGS).map(([key,v])=>[key,v[0]])));
// Register replacements after every base motion profile has been initialized.
for(const [key,base]of Object.entries(uniqueMotionBases))UNIT_MOTIONS[key]={...UNIT_MOTIONS[base]};
for(const key of ['persian_immortal','maryannu_chariot','keshig'])UNIT_MOTIONS[key].family='arrow';
UNIT_MOTIONS.hwacha.family='arrow';
for(const [type,hint]of Object.entries(UNIT_ANIMATION_HINTS))UNIT_MOTIONS[type].family=hint.family;
