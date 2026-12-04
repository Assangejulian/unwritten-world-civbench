// World-space contact profiles measured against the map sprite's idle silhouette.
// A person uses the default profile unless the feet or footprint are a clear
// outlier. Width is calibrated independently of the sun-directed tail.
const profiles=Object.freeze({
  // Wide land artwork: the two elephant silhouettes and wheeled platforms.
  dharma_elephant:[0,0,16.3],maurya_war_elephant:[1.5,-1.3,20.5],
  hwacha:[0,-.8,16],scythed_chariot:[0,0,16],maryannu_chariot:[0,0,19.2],
  heavychariot:[0,-1,13.8],catapult:[0,-.7,16],trebuchet:[-2.4,-1.9,14.8],
  cannon:[0,0,14],artillery:[-1.5,0,16.4],machinegun:[0,0,15.3],
  batteringram:[0,-1.2,14],siegetower:[0,-2,16.8],
  giantdeathrobot:[0,-.8,17.6],mechanized:[3.5,-3,14.3],
  modernarmor:[2.6,-.8,14.5],rocketartillery:[2.8,-.8,13.7],
  // Hull centers can be offset from the center of the authored texture.
  galley:[0,0,0,20.5],frigate:[0,0,0,18.5],quadrireme:[0,0,0,19.3],
  caravel:[0,0,0,17.3],privateer:[0,0,0,17],ironclad:[1.3,0,0,19.5],
  battleship:[0,-.5,0,24],destroyer:[5,-.7,0,14],
  missilecruiser:[6.7,-1.7,0,16.5],assaultship:[8.7,-1.1,0,14.5],
  aircraftcarrier:[3.6,-2.1,0,19.5],great_admiral:[0,-1.5,0,17.5],
  submarine:[2.5,-.6,0,12.5],nuclearsubmarine:[0,0,0,13.5],
  athenian_trireme:[0,0,0,19.5],ptolemaic_flagship:[0,-.5,0,24.5],
  punt_expedition_ship:[0,0,0,20.8],sea_dog:[0,0,0,17.1],
  // Only used while parked; moving aircraft retain their pose-based origin.
  bomber:[-3.5,-.6,0,0],jetfighter:[-3.6,-1.9,0,0],stealthbomber:[2.4,-.6,0,0]
});
const transports=Object.freeze({wood:[1.3,-.8,0,15.6],cargo:[1.8,0,0,17.5]});
export function unitShadowCalibration(type,transport,scaleSign=1){
  const p=transport?transports[transport]:profiles[type];
  return p?{x:p[0]*Math.sign(scaleSign||1),z:p[1],contact:p[2]||0,hull:p[3]||0}:null;
}
