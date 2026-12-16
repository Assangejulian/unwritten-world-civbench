import {CIVICS,PRODUCTION,TECHS} from '/rules.mjs';

// Date the works, not the owner: completing a classical monument much
// later must not put a tower crane in its skyline. Unknown sites stay manual.
const towerSites=new Set(['burj_khalifa','sydney_opera','three_gorges_dam','iter_reactor','cern_lhc',
  'spaceport','airport','fast_telescope']);
const wheelSites=new Set(['oxford','mont_saint_michel','notre_dame','st_peters','venetian_arsenal','torre_de_belem']);
const earthworks=new Set(['machu_picchu','chichen_itza','teotihuacan_sun_pyramid','great_zimbabwe','borobudur']);
export function siteTools(key){
  const spec=PRODUCTION[key];
  const era=spec?.era??TECHS[spec?.tech]?.era??CIVICS[spec?.civic]?.era??0;
  if(era>=5&&towerSites.has(key))return 'tower';
  if(era>=4)return 'platform';
  if(!era||earthworks.has(key))return 'ramp';
  return wheelSites.has(key)?'wheel':'trestle';
}
