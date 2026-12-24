// Map-only footprints, in projected world units (before zoom).
export const MODEL_ZOOM=1.35;
const NEIGHBORS=[[1,0],[1,-1],[0,-1],[-1,0],[-1,1],[0,1]];
const EXTRACTIVE=new Set(['mine','quarry','well']);
const BROAD_WONDERS=new Set(['colosseum','knossos_palace','weiyang_palace','great_zimbabwe']);
const BROAD_DISTRICTS=new Set(['ikanda','basilikoi_paides','mongol_ordu','tenshu_keep','govplaza','diplomatic_quarter',
  'seowon','acropolis','jokamachi','chidao','westmarket']);
const METROPOLIS=new Set(['city-modern','city-information']);
const LANDMARKS=new Set(['broadcast','stadium','spaceport','govplaza']);
const LARGE_BUILDINGS=new Set(['university','lab','museum','opera','exchange','factory','powerplant',
  'nuclear','entertainment','diplomatic_quarter','roman_bath','lavra']);

// The ground tint, farmhouse and near rows must agree on the same banks.
export const activeFarm=t=>!!t&&!t.hidden&&!t.pillaged&&!t.construction&&t.improvement==='farm'&&t.terrain!=='coast'&&t.terrain!=='ocean';
// The ground painter and the crop mesh sampler share this curved survey.
// Whole numbers of rows per map column keep the pattern periodic at the seam.
export const FIELD_ROWS=[10,9,8,8,5];
export const FIELD_PITCH=35*Math.sqrt(3);
export const fieldFrequency=width=>width?2*Math.PI*Math.max(1,Math.round(width/4))/width:Math.PI/2;
export const rowBend=(z,phase)=>4.6*Math.sin(.057*z)+1.1*Math.sin(.106*z-.41)-.135*z+5.1*Math.sin(.047*z+phase);
export const headland=(column,z,phase)=>z+2.8*Math.sin(2*Math.PI*column+.02*z)+8.3*Math.cos(phase+z*.023);
export const FIELD_LENGTH=47;
// 0 grain, 1 rice, 2 tea, 3 grapes, 4 orchard. A visual rotation only;
// a known wheat resource always keeps its actual crop.
export function fieldCrop(t){
  if(!activeFarm(t)||t.resource||t.terrain!=='grass'&&t.terrain!=='plains')return 0;
  // Alternate flooded benches and upland hedges on cultivated hillsides.
  // Resource plots have already opted out of decorative crop rotation.
  if(t.hill)return t.riverEdges?.length||Math.sin(t.id*3.93+(t.variant??0)*.79)>.47?1:t.terrain==='grass'?2:0;
  if(t.terrain==='plains')return 0;
  if(t.riverEdges?.length)return 1;
  const patch=Math.floor((t.q+t.r*.5)/2)+Math.floor(t.r/2)*7;
  const season=(patch%11+11)%11;
  return season===1?4:season===4?3:season===7?2:0;
}
export function adjoiningFarm(index,t,i){
  const [dq,dr]=NEIGHBORS[i],n=index.get(`${t.q+dq},${t.r+dr}`);
  if(activeFarm(n)&&!t.riverEdges?.includes(i)&&!n.riverEdges?.includes((i+3)%6))return n;
}

function solidStructure(tile){
  return !!tile&&!tile.hidden&&(tile.cityId!=null||!!tile.district||!!tile.construction&&tile.visible!==false||!!tile.depot||!!tile.fort||!!tile.camp||EXTRACTIVE.has(tile.improvement));
}

export function structureDensity(index,tile){
  if(!index||!tile)return 0;
  // A same-row hex is about twice as far apart on screen as a diagonal one.
  // Two broad objects can still meet side to side, but generally need less room.
  let density=0;
  for(const [dq,dr] of NEIGHBORS){
    const neighbor=index.get(`${tile.q+dq},${tile.r+dr}`);
    if(!solidStructure(neighbor)||neighbor===tile||tile.id!=null&&neighbor.id===tile.id)continue;
    density=Math.max(density,dr!==0||neighbor.cityId!=null?2:1);
    if(density===2)break;
  }
  return density;
}

export function paintedStructureSize(kind,key,density){
  if(kind==='wonder'){
    const broad=BROAD_WONDERS.has(key);
    return {width:density===2?(broad?43:45):density===1?(broad?47:50):(broad?52:56),height:density===2?35:density===1?42:48,groundOffset:6};
  }
  if(kind==='district'){
    const broad=BROAD_DISTRICTS.has(key);
    return {width:density===2?(broad?34:37):density===1?42:broad?46:50,height:density===2?28:density===1?36:43,groundOffset:6};
  }
  return {width:56,height:48,groundOffset:6};
}

export function cityAttachmentSlots(count,walled){
  if(!count)return [];
  const span=walled?42:46;
  const pitch=span/count;
  return Array.from({length:count},(_,i)=>({
    offsetX:(i-(count-1)/2)*pitch,
    width:Math.min(count===1?28:20,pitch-Math.min(2,pitch*.2)),
    height:walled?17:18,groundOffset:walled?2:16
  }));
}

export function cityWallWidth(density){return density===2?56:density===1?60:64;}
export function cityCoreWidth(walled,density){return walled?(density===2?39:density===1?42:44):(density===2?46:density===1?50:55);}
export function fortificationWidth(density){return density===2?34:density===1?39:45;}
export function aqueductWidth(density){return density===2?37:density===1?43:49;}
export function airfieldWidth(density){return density===2?53:density===1?56:59;}
// Local model units. The baked atlases use span 22.6 even when the live
// airframe is scaled down for its berth.
export const airfield={x:1.3,z:6.6,y:.76,span:22.6,crop:28,
  types:['bomber','stealthbomber','fighter','jetfighter','stealthfighter']};
export const deckSpriteScale=3.68;
const deckSpans={bomber:7.4,stealthbomber:7.48,drone:5.6,swarmdrone:6.1};
export const deckSocket=stern=>stern?-6.72:5.48;
const runwaySpans={fighter:16.2,jetfighter:16.9,stealthfighter:17.5,bomber:19,stealthbomber:19.5,drone:11.8,swarmdrone:12.5};

export const deckAircraftSpan=type=>deckSpans[type]??7;
export const runwayAircraftSpan=type=>runwaySpans[type];

export function facilityFootprintWidth(frame,width,density){
  if(EXTRACTIVE.has(frame))return Math.min(width,density===2?28:density===1?31:34);
  return density===2?Math.min(width,35):width;
}

// GLBs include a soft grass skirt that the cropped paint sprites don't have.
// City era changes don't replant trees, so also use this upper bound for clearance.
export function metropolisWidth(width){return Math.min(56,width+4);}
export function largeDistrictModel(key){return LANDMARKS.has(key)||LARGE_BUILDINGS.has(key);}
export const miniatureScaleLimit=key=>key==='statue_of_liberty'?1.55:1.48;
export const worksiteWidth=(site,density)=>site.kind==='wonder'?paintedStructureSize('wonder',site.item,density).width:38;

export function miniatureWidth(key,width,density){
  // The terrace foundations follow the mountain cut even in crowded cities.
  if(key==='machu_picchu')return 47;
  if(key==='big_ben')return density===2?52:density===1?56:58;
  // The island is much narrower than other wonder bases. Keep the torch on
  // the bell tower skyline, with extra breathing room beside a diagonal port.
  if(key==='statue_of_liberty')return density===2?40:42;
  if(key==='cern_lhc'||key==='iter_reactor')return density===2?48:density===1?51:54;
  if(METROPOLIS.has(key))return metropolisWidth(width);
  if(LANDMARKS.has(key))return Math.max(width,density===2?42:density===1?46:49);
  if(LARGE_BUILDINGS.has(key))return Math.max(width,density===2?39:density===1?42:45);
  return width;
}
