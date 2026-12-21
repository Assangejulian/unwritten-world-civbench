// Current and legacy offers retain their own rules and their original era.
// Key the illustration by subject, so changing the order of a hand is safe.
const subjects={
  foundations:['monument','gate'],
  scholastic:['astrolabe','abbey'],
  caravan:['coinage','dusk'],
  pilgrimage:['lantern','inquisition'],
  ocean_charter:['waters','corsair'],
  printing:['ink','inquisition'],
  workshops:['mill','baron'],
  gunfoundry:['cannon','gate'],
  research_network:['league','abbey'],
  civic_mobilization:['skyline','iron'],
  world_exchange:['postcard','elite'],
  arsenal_reform:['arms','baron'],
  orbital_systems:['earthrise','fallout'],
  digital_museums:['postcard','flower'],
  planetary_infrastructure:['ark','pulse'],
  strategic_networks:['automata','eye']
};
const periodSubjects={
  1:{scholastic:['ink','abbey']},
  4:{printing:['ink','elite'],workshops:['steam','baron'],gunfoundry:['arms','iron']},
  5:{world_exchange:['league','elite'],research_network:['cyclotron','abbey']},
  6:{research_network:['cyclotron','fallout'],civic_mobilization:['hydro','iron'],
     world_exchange:['postcard','flower'],arsenal_reform:['jet','pulse']},
  7:{strategic_networks:['cipher','eye']}
};
export function dedicationPainting(card,era){
  if(/^(?:paintings\/)?[a-z0-9_-]+[.]webp$/.test(card.artFile||''))return card.artFile;
  if(Number.isInteger(card.artEra))return null;
  const key=card.artKey||card.theme;
  const pair=periodSubjects[era]?.[key]||subjects[key];
  const id=pair?.[card.tier==='dark'?1:0];
  return id?'paintings/'+id+'.webp':null;
}
