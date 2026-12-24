// Authored footprints in the same map units as company-catalog.js.
// Counts come from the loaded LOD so refining a mesh cannot stale them.
const foot=(height,width,prop)=>({family:'foot',style:'rigify',height,width,prop});
export const figures={
  builder:foot(10.092,7.483,'hand'),
  settler:foot(10.111,8.038,'hand'),
  militaryengineer:foot(10.333,9.146,'-'),
  archaeologist:foot(10.448,6.279,'brush'),
  naturalist:foot(10.599,6.72,'pencil'),
  missionary:foot(10.128,7.879,'hand'),
  apostle:foot(10.987,9.037,'book'),
  inquisitor:foot(10.541,7.749,'burner'),
  guru:foot(10.562,8.982,'beads'),
  envoy:foot(10.209,6.53,'scroll'),
  herbalist:foot(10.26,6.46,'herbs'),
  surgeon:foot(10.234,7.626,'case'),
  fieldmedic:foot(10.247,6.637,'hand'),
  rockband:foot(10.249,7.566,'guitar'),
  journalist:foot(10.316,11.6,'book'),
  great_person:foot(10.509,8.844,'scroll'),
  visitor_general:foot(11.29,6.564,'-'),
  visitor_writer:foot(10.342,6.601,'brush'),
  visitor_artist:foot(10.66,6.474,'brush'),
  visitor_musician:foot(10.814,7.746,'lute'),
  visitor_engineer:foot(10.595,6.785,'scroll'),
  visitor_merchant:foot(10.584,7.708,'book'),
  visitor_scientist:foot(10.213,6.767,'book'),
  visitor_scientist_renaissance:foot(10.215,6.505,'scroll'),
  visitor_scientist_modern:foot(10.126,6.618,'bluebook'),
  scout:foot(10.158,6.762,'hand'),
  warrior:foot(10.888,6.708,'hand'),
  archer:foot(10.201,6.56,'hand'),
  spearman:foot(12.441,6.699,'pole'),
  swordsman:foot(10.198,7.677,'hand'),
  crossbow:foot(10.237,6.99,'hand'),
  musket:foot(10.762,7.05,'gun'),
  rifleman:foot(10.558,7.05,'gun'),
  slinger:foot(10.215,6.62,'hand'),
  pikeman:foot(11.797,6.457,'pole'),
  manatarms:foot(10.308,11.355,'sword'),
  infantry:foot(10.407,7.289,'rifle'),
  skirmisher:foot(10.608,10.497,'pole'),
  ranger:foot(10.376,7.352,'rifle'),
  specops:foot(10.358,7.251,'rifle'),
  pikeandshot:foot(10.667,8.955,'pole'),
  warriormonk:foot(10.179,9.052,'-'),
  qin_crossbow:foot(11.443,7.268,'crossbow'),
  wuju_guard:foot(10.99,12.002,'sabre'),
  hatamoto_samurai:foot(11.947,9.514,'katana'),
  roman_legion:foot(10.575,10.912,'sword'),
  praetorian_guard:foot(11.307,10.594,'sword'),
  persian_immortal:foot(10.366,11.246,'pole'),
  janissary:foot(11.29,7.465,'-'),
  zulu_impi:foot(11.479,9.956,'spear'),
  warakaq:foot(10.376,7.331,'-'),
};

// Post-reflection weapon tips in local coordinates. Sampled once from
// the skinned meshes at release (.375) or contact (.5), shared by both
// LODs. The fourth entry corrects visual aim for the barrel's yaw and
// offset from the shoulder, without changing the unit's logical heading.
export const shotPoints={
  archer:[1.60,8.16,4.32,.43],crossbow:[1.26,7.26,3.72,.46],
  qin_crossbow:[1.36,7.11,4.13,.61],slinger:[3.53,5.96,3.97,0],
  musket:[.33,7.88,5.96,0],rifleman:[.34,7.92,5.90,0],
  infantry:[1.91,7.14,4.86,.61],ranger:[1.65,7.21,4.91,.61],
  specops:[1.60,7.06,4.69,.61],janissary:[.03,8.14,5.66,0],
  skirmisher:[-.98,8.74,6.73,0],persian_immortal:[-.56,8.11,7.15,0],
  warakaq:[2.23,6.18,3.30,0]
};
export const strikes={
  scout:[-.77,6.98,3.19],warrior:[-2.15,4.11,3.94],spearman:[-2.43,11.01,7.57],
  swordsman:[-2.68,7.43,3.59],pikeman:[4.17,7.52,3.76],manatarms:[-.26,4.78,8.40],
  pikeandshot:[.16,8.61,9.07],warriormonk:[1.95,8.40,5.67],wuju_guard:[.21,5.91,8.09],
  hatamoto_samurai:[.55,6.71,8.08],roman_legion:[-1.74,5.33,7.14],
  praetorian_guard:[-.50,6.15,7.26],zulu_impi:[-.537,6.699,6.324]
};
