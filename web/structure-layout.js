// Map-only sprite footprints, in projected world units (before zoom).
const NEIGHBORS=[[1,0],[1,-1],[0,-1],[-1,0],[-1,1],[0,1]];
const EXTRACTIVE=new Set(['mine','quarry','well']);
const BROAD_WONDERS=new Set(['colosseum','knossos_palace','weiyang_palace','great_zimbabwe']);
const BROAD_DISTRICTS=new Set(['ikanda','basilikoi_paides','mongol_ordu','tenshu_keep','govplaza','diplomatic_quarter']);

function solidStructure(tile){
  return !!tile&&!tile.hidden&&(tile.cityId!=null||!!tile.district||tile.construction?.kind==='wonder'||!!tile.fort||!!tile.camp||EXTRACTIVE.has(tile.improvement));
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

export function facilityFootprintWidth(frame,width,density){
  if(EXTRACTIVE.has(frame))return Math.min(width,density===2?28:density===1?31:34);
  return density===2?Math.min(width,35):width;
}
