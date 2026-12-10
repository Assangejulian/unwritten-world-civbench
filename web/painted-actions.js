import {UNIT_ETCHINGS,UNIT_ANIMATION_HINTS} from './unit-etchings.js';
import {PREPARED_UNIT_ATLAS_URL} from './prepared-unit-config.js';
import {preparedEntry} from './prepared-unit-atlas.js';
// Real ImageGen pose sheets. Original portrait atlases remain available as fallbacks.
export const PAINTED_UNITS={
  knight:{file:'knight-painted-v2.png',baseSign:1,size:64},
  archer:{file:'archer-painted-v3.png',baseSign:1,size:54,muzzle:[.84,.52],normalize:'height'},
  tank:{file:'tank-painted-v2.png',baseSign:1,size:66,muzzle:[.91,.57]},
  battleship:{file:'battleship-painted-v2.png',baseSign:1,size:72,muzzle:[.83,.73]}
};
const people=['settler','builder','scout','warrior','spearman','swordsman','crossbow','musket','missionary','rifleman','slinger','pikeman','manatarms','envoy'];
const riders=['horseman','courser','cuirassier','cavalry'];
const equipment=['catapult','cannon','bombard','artillery'];
for(const type of people)PAINTED_UNITS[type]={file:type+'-painted-v3.png',baseSign:1,size:54,normalize:['settler','builder','missionary'].includes(type)?null:'height',muzzle:['crossbow','musket','rifleman','slinger'].includes(type)?[.85,.47]:null};
for(const type of riders)PAINTED_UNITS[type]={file:type+'-painted-v3.png',baseSign:1,size:66};
for(const type of equipment)PAINTED_UNITS[type]={file:type+'-painted-v3.png',baseSign:1,size:66,muzzle:[.84,.48]};
for(const type of ['galley','frigate','destroyer'])PAINTED_UNITS[type]={file:type+'-painted-v3.png',baseSign:1,size:72,muzzle:type==='galley'?null:[.82,.60]};
PAINTED_UNITS.roman_legion={file:'leader-rework/roman_legion-living.png',deathFile:'leader-rework/roman_legion-death.png',baseSign:1,size:54,normalize:'height',lazy:true,deathDuration:2.4};
PAINTED_UNITS.qin_crossbow={file:'leader-rework/qin_crossbow-living.png',deathFile:'leader-rework/qin_crossbow-death.png',baseSign:1,size:54,normalize:'height',muzzle:[.85,.47],lazy:true,deathDuration:2.4};
PAINTED_UNITS.han_cavalry={file:'leader-rework/han_cavalry-living.png',deathFile:'leader-rework/han_cavalry-death.png',baseSign:1,size:66,lazy:true,deathDuration:2.4};
PAINTED_UNITS.xuanjia_knight={file:'leader-rework/xuanjia_knight-living.png',deathFile:'leader-rework/xuanjia_knight-death.png',baseSign:1,size:66,lazy:true,deathDuration:2.4};
PAINTED_UNITS.wuju_guard={file:'leader-rework/wuju_guard-living-v2.png',deathFile:'leader-rework/wuju_guard-death.png',baseSign:1,size:54,normalize:'height',lazy:true,deathDuration:2.4};
PAINTED_UNITS.hwacha={file:'leader-rework/hwacha-living.png',deathFile:'leader-rework/hwacha-death.png',baseSign:1,size:72,lazy:true,deathDuration:2.4,muzzle:[.85,.35]};
PAINTED_UNITS.hatamoto_samurai={file:'leader-rework/hatamoto_samurai-living.png',deathFile:'leader-rework/hatamoto_samurai-death.png',baseSign:1,size:62,normalize:'height',lazy:true,deathDuration:2.4};
PAINTED_UNITS.hetairoi={file:'leader-rework/hetairoi-living.png',deathFile:'leader-rework/hetairoi-death-v2.png',baseSign:1,size:66,lazy:true,deathDuration:2.4};
PAINTED_UNITS.praetorian_guard={file:'leader-rework/praetorian_guard-living.png',deathFile:'leader-rework/praetorian_guard-death.png',baseSign:1,size:54,normalize:'height',lazy:true,deathDuration:2.4};
PAINTED_UNITS.athenian_trireme={file:'leader-rework/athenian_trireme-living-v4.png',deathFile:'leader-rework/athenian_trireme-death.png',baseSign:1,size:76,lazy:true,deathDuration:2.4};
PAINTED_UNITS.persian_immortal={file:'leader-rework/persian_immortal-living.png',deathFile:'leader-rework/persian_immortal-death.png',baseSign:1,size:54,normalize:'height',lazy:true,deathDuration:2.4,muzzle:[.85,.47]};
PAINTED_UNITS.scythed_chariot={file:'leader-rework/scythed_chariot-living.png',deathFile:'leader-rework/scythed_chariot-death.png',baseSign:1,size:72,lazy:true,deathDuration:2.4};
PAINTED_UNITS.ptolemaic_flagship={file:'leader-rework/ptolemaic_flagship-living.png',deathFile:'leader-rework/ptolemaic_flagship-death.png',baseSign:1,size:76,lazy:true,deathDuration:2.4};
PAINTED_UNITS.punt_expedition_ship={file:'leader-rework/punt_expedition_ship-living.png',deathFile:'leader-rework/punt_expedition_ship-death.png',baseSign:1,size:76,lazy:true,deathDuration:2.4};
PAINTED_UNITS.maryannu_chariot={file:'leader-rework/maryannu_chariot-living.png',deathFile:'leader-rework/maryannu_chariot-death.png',baseSign:1,size:72,lazy:true,deathDuration:2.4,muzzle:[.85,.47]};
PAINTED_UNITS.dharma_elephant={file:'leader-rework/dharma_elephant-living.png',deathFile:'leader-rework/dharma_elephant-death.png',baseSign:1,size:72,lazy:true,deathDuration:2.4};
PAINTED_UNITS.maurya_war_elephant={file:'leader-rework/maurya_war_elephant-living.png',deathFile:'leader-rework/maurya_war_elephant-death.png',baseSign:1,size:76,lazy:true,deathDuration:2.4,rowSplits:[197,394,593,803]};
PAINTED_UNITS.mamluk_knight={file:'leader-rework/mamluk_knight-living.png',deathFile:'leader-rework/mamluk_knight-death.png',baseSign:1,size:66,lazy:true,deathDuration:2.4};
PAINTED_UNITS.janissary={file:'leader-rework/janissary-living.png',deathFile:'leader-rework/janissary-death.png',baseSign:1,size:60,normalize:'height',lazy:true,deathDuration:2.4,muzzle:[.85,.47]};
PAINTED_UNITS.keshig={file:'leader-rework/keshig-living.png',deathFile:'leader-rework/keshig-death.png',baseSign:1,size:66,lazy:true,deathDuration:2.4,muzzle:[.85,.47]};
PAINTED_UNITS.mandekalu_cavalry={file:'leader-rework/mandekalu_cavalry-living.png',deathFile:'leader-rework/mandekalu_cavalry-death.png',baseSign:1,size:66,lazy:true,deathDuration:2.4};
PAINTED_UNITS.zulu_impi={file:'leader-rework/zulu_impi-living.png',deathFile:'leader-rework/zulu_impi-death.png',baseSign:1,size:58,normalize:'height',lazy:true,deathDuration:2.4};
PAINTED_UNITS.sea_dog={file:'leader-rework/sea_dog-living.png',deathFile:'leader-rework/sea_dog-death.png',baseSign:1,size:76,lazy:true,deathDuration:2.4,muzzle:[.85,.60]};
PAINTED_UNITS.cossack={file:'leader-rework/cossack-living.png',deathFile:'leader-rework/cossack-death.png',baseSign:1,size:66,lazy:true,deathDuration:2.4};
PAINTED_UNITS.warakaq={file:'leader-rework/warakaq-living.png',deathFile:'leader-rework/warakaq-death.png',baseSign:1,size:54,normalize:'height',lazy:true,deathDuration:2.4,muzzle:[.85,.47]};

// Bowing changes posture, not character scale; use one fit for all envoy poses.
PAINTED_UNITS.envoy={file:'envoy-painted-v1.webp',deathFile:'negotiation/envoy-death.webp',baseSign:1,size:54,normalize:null};
PAINTED_UNITS.bomber={file:'siege-aviation/bomber.webp',baseSign:1,size:76,normalize:null,muzzle:[.55,.78]};
for(const type of ['submarine','nuclearsubmarine'])PAINTED_UNITS[type]={file:`naval-warfare/${type}.webp`,baseSign:1,size:76,normalize:null,grid:true,lazy:true,muzzle:[.86,.72]};
PAINTED_UNITS.aircraftcarrier={file:'carrier/aircraftcarrier.webp',deathFile:'carrier/aircraftcarrier-death.webp',baseSign:1,size:82,normalize:null,grid:true,lazy:true,deathGrid:true,deathPrepared:true,deathDuration:2.4};
for(const type of ['fighter','jetfighter','stealthfighter','stealthbomber','antiair','sam'])PAINTED_UNITS[type]={file:`air-warfare/${type}.webp`,baseSign:1,size:['antiair','sam'].includes(type)?70:76,normalize:null,grid:true,lazy:true,muzzle:type==='stealthbomber'?[.55,.78]:[.85,.45]};
// Independently calibrated deaths preserve the existing living-frame geometry.
for(const type of ['fighter','jetfighter','stealthfighter','bomber','stealthbomber','antiair','sam','submarine','nuclearsubmarine'])Object.assign(PAINTED_UNITS[type],{deathFile:`unit-deaths/${type}-death.webp`,deathGrid:true,deathPrepared:true,deathDuration:2.4});
PAINTED_UNITS.trebuchet={file:'siege-aviation/trebuchet.webp',baseSign:1,size:70,normalize:null,muzzle:[.84,.48]};
for(const type of ['herbalist','surgeon','fieldmedic','ambulance'])PAINTED_UNITS[type]={file:`medical/${type}.webp`,deathFile:`medical/${type}-death.webp`,baseSign:1,size:type==='ambulance'?70:54,normalize:null,grid:true,lazy:true};
for(const key of Object.keys(UNIT_ETCHINGS)){const hint=UNIT_ANIMATION_HINTS[key];PAINTED_UNITS[key]={file:'unit-poses/'+key+'.webp',deathFile:'unit-poses/'+key+'-death.webp',baseSign:1,size:['quadrireme','caravel','privateer','ironclad','helicopter','giantdeathrobot'].includes(key)?76:['heavychariot','machinegun','atcrew','modernat','batteringram','siegetower','balloon','observationdrone','rockband'].includes(key)?70:54,normalize:null,grid:true,lazy:true,deathGrid:true,deathPrepared:true,coherentScale:true,deathDuration:2.4,muzzle:hint.muzzle,muzzleHeight:hint.muzzleHeight,workFrames:hint.family==='civilian'?null:[0,1,2,3,2,1,0,1]};}
export const PAINTED_ACTIONS={idle:[0,1,2,3],move:[4,5,6,7,8,9,10,11],attack:[12,13,14,15,16,17,18,19]};
for(const type of ['infantry','mechanized','modernarmor','rocketartillery','missilecruiser','assaultship','drone','apostle','inquisitor'])PAINTED_UNITS[type]={file:`world-systems/${type}.webp`,deathFile:`world-systems/${type}-death.webp`,baseSign:1,size:['infantry','apostle','inquisitor'].includes(type)?54:['missilecruiser','assaultship','drone'].includes(type)?76:70,normalize:null,grid:true,lazy:true,muzzle:type==='drone'?[.5,.75]:['infantry','mechanized','modernarmor'].includes(type)?[.86,.48]:null};
// Both drone roles use the approved new airframe; the attack role retains its real bomb projectile.
PAINTED_UNITS.drone={...PAINTED_UNITS.observationdrone,muzzle:[.5,.75],workFrames:[0,1,2,3,2,1,0,1]};
PAINTED_UNITS.camelrider.size=70;PAINTED_UNITS.swarmdrone.size=70;
// The first-generation living sheets contain no casualty cells. Keep the prepared,
// ground-anchored 4×2 atlas separate and decode it only for an actual casualty.
const legacyCasualties='knight archer tank battleship settler builder scout warrior spearman swordsman crossbow musket missionary rifleman slinger pikeman manatarms horseman courser cuirassier cavalry catapult cannon bombard artillery galley frigate destroyer trebuchet'.split(' ');
for(const type of legacyCasualties)PAINTED_UNITS[type].casualtyFile='unit-casualties/'+type+'.webp';
// Target rendered map size at DEFAULT_ZOOM (unitScale = 1.29) without altering normalized 128x128 frame pixels or spec.size.
const UNIT_SIZE_TARGETS={
  ...Object.fromEntries(['settler','builder','scout','warrior','spearman','swordsman','crossbow','musket','missionary','rifleman','slinger','pikeman','manatarms','envoy','archer','herbalist','surgeon','fieldmedic','infantry','apostle','inquisitor','skirmisher','ranger','specops','pikeandshot','militaryengineer','archaeologist','naturalist','rockband','guru','warriormonk','roman_legion','qin_crossbow','wuju_guard','hatamoto_samurai','praetorian_guard','persian_immortal','janissary','zulu_impi','warakaq'].map(t=>[t,{h:41.4}])),
  ...Object.fromEntries(['machinegun','atcrew','modernat'].map(t=>[t,{h:35,maxW:54}])),
  ...Object.fromEntries(['drone','observationdrone'].map(t=>[t,{w:44,maxH:34}])),
  ...Object.fromEntries(['horseman','knight','courser','cuirassier','cavalry','han_cavalry','xuanjia_knight','hetairoi','mamluk_knight','keshig','mandekalu_cavalry','cossack'].map(t=>[t,{h:46,maxW:62}])),
  ...Object.fromEntries(['scythed_chariot','maryannu_chariot'].map(t=>[t,{h:44,maxW:70}])), heavychariot:{h:44,maxH:58,maxW:68},
  dharma_elephant:{h:54,maxW:72},maurya_war_elephant:{h:54,maxW:76},
  bombard:{w:54},cannon:{w:58},antiair:{w:58},artillery:{w:66},
  hwacha:{h:46,maxW:56},batteringram:{w:62,maxH:52},catapult:{w:66},trebuchet:{h:46,maxW:68},siegetower:{h:58,maxW:60},
  ambulance:{w:60},sam:{w:64},tank:{w:68},mechanized:{w:68},modernarmor:{w:72},rocketartillery:{w:72},
  balloon:{h:58,maxW:56},helicopter:{w:72},
  fighter:{w:70},jetfighter:{w:72},stealthfighter:{w:74},bomber:{w:82},stealthbomber:{w:84},
  galley:{w:68},athenian_trireme:{w:70},punt_expedition_ship:{w:70},caravel:{w:68,maxH:60},quadrireme:{w:72,maxH:60},
  privateer:{w:74,maxH:64},sea_dog:{w:74},frigate:{w:76},ironclad:{w:78,maxH:66},ptolemaic_flagship:{w:80},
  submarine:{w:70},nuclearsubmarine:{w:78},
  destroyer:{w:78},missilecruiser:{w:86,maxH:68},assaultship:{w:88},battleship:{w:90},aircraftcarrier:{w:96},
  giantdeathrobot:{h:72,maxW:78},
  camelrider:{h:50,maxW:64},journalist:{h:41.4,maxW:56},autonomousinfantry:{h:43},swarmdrone:{w:48,maxH:36}
};
// The selected archer releases at pose 16, after two full-draw poses.
const attackTimes={archer:[0,.0625,.125,.1875,.375,.625,.75,.875],knight:[0,.08,.18,.30,.43,.54,.71,.87],tank:[0,.12,.26,.34,.46,.60,.73,.86],battleship:[0,.12,.26,.34,.43,.60,.75,.87]};
for(const type of ['fighter','jetfighter','antiair','submarine','nuclearsubmarine'])attackTimes[type]=[0,.375,.48,.60,.72,.8125,.875,.9375];
for(const type of ['stealthfighter','stealthbomber','sam'])attackTimes[type]=[0,.10,.375,.48,.60,.72,.8125,.875];
for(const type of [...people,...riders,...equipment,'galley','frigate','destroyer'])attackTimes[type]=[0,.10,.22,.375,.50,.625,.75,.875];
// These sheets ignite at pose 14. Preserve anticipation while synchronizing release.
for(const type of ['artillery','bombard'])attackTimes[type]=[0,.10,.375,.48,.60,.72,.8125,.875];
// New atlases paint release in cell 16; align it to the shared ranged release phase.
for(const [type,hint]of Object.entries(UNIT_ANIMATION_HINTS))if(['arrow','bullet','shell','missile'].includes(hint.family))attackTimes[type]=[0,.09,.18,.28,.375,.53,.70,.87];
export function paintedFrameIndex(type,action,index,slots=16){
  if(!Number.isFinite(index))return PAINTED_ACTIONS.idle[0];
  const list=PAINTED_ACTIONS[action]||PAINTED_ACTIONS.idle;if(index<0)return PAINTED_ACTIONS.idle[0];
  const phase=((index%slots)+slots)%slots/slots;
  if(action==='work')return (PAINTED_UNITS[type]?.workFrames||(['settler','builder','missionary','envoy','apostle','inquisitor','herbalist','surgeon','fieldmedic','ambulance'].includes(type)||UNIT_ANIMATION_HINTS[type]?.family==='civilian'?PAINTED_ACTIONS.attack:[0,1,2,3,2,1,0,1]))[Math.min(7,Math.floor(phase*8))];
  if(action==='attack'){const times=attackTimes[type];if(times)return list[Math.max(0,times.findLastIndex(t=>phase>=t))];}
  return list[Math.min(list.length-1,Math.floor(phase*list.length))];
}
function canvas(n){const c=document.createElement('canvas');c.width=c.height=n;return c;}
function loadImage(url){return new Promise((resolve,reject)=>{const image=new Image();image.onload=()=>resolve(image);image.onerror=()=>reject(new Error('Could not load '+url));image.src=url;});}
// New prepared atlases retain fixed cell anchors, including disconnected kits and crews.
export function splitGridPoses(image,count,columns){
 const w=image.width/columns,h=image.height/(count/columns),poses=[];
 for(let i=0;i<count;i++){const crop=canvas(w);crop.height=h;const c=crop.getContext('2d',{willReadFrequently:true});c.drawImage(image,i%columns*w,Math.floor(i/columns)*h,w,h,0,0,w,h);const rgba=c.getImageData(0,0,w,h).data;let left=w,right=0,top=h,bottom=0;for(let p=0;p<w*h;p++)if(rgba[p*4+3]>=24){const x=p%w,y=Math.floor(p/w);left=Math.min(left,x);right=Math.max(right,x);top=Math.min(top,y);bottom=Math.max(bottom,y);}if(right<=left||bottom<=top)throw Error('Empty prepared medical pose '+i);poses.push({canvas:crop,bounds:{left:0,right:w-1,top:0,bottom:h-1,visibleLeft:left,visibleRight:right,visibleTop:top,coreTop:top,coreBottom:bottom,anchorX:w/2,anchorY:h*.88}});}
 return {scale:1,poses,count};
}
// Recover complete silhouettes even when artwork extends across nominal cells.
// Original PNGs are preserved; masks and aligned frames exist only in memory.
export function splitPoses(image,count,columns,resolution,usedCount=count,software=true,rowSplits=null){
  const splitSet=rowSplits?new Set(rowSplits):null;
  const bandOf=rowSplits?y=>{let b=0;while(b<rowSplits.length&&y>rowSplits[b])b++;return b;}:null;
  const source=canvas(Math.max(image.width,image.height));source.width=image.width;source.height=image.height;const ctx=source.getContext('2d',{willReadFrequently:true});ctx.drawImage(image,0,0);
  const w=image.width,h=image.height,total=w*h,rgba=ctx.getImageData(0,0,w,h).data,alpha32=new Uint32Array(rgba.buffer),labels=new Int16Array(total),components=[],queue=new Int32Array(total);
  for(let p=0;p<total;p++){
    if(labels[p]||(alpha32[p]>>>24)<48)continue;
    const id=components.length+1;let head=0,tail=1,left=w,right=0,top=h,bottom=0;queue[0]=p;labels[p]=id;
    while(head<tail){
      const at=queue[head++],y=(at/w)|0,x=at-y*w;
      if(x<left)left=x;if(x>right)right=x;if(y<top)top=y;if(y>bottom)bottom=y;
      if(x>0){const n=at-1;if(!labels[n]&&(alpha32[n]>>>24)>=48){labels[n]=id;queue[tail++]=n;}}
      if(x+1<w){const n=at+1;if(!labels[n]&&(alpha32[n]>>>24)>=48){labels[n]=id;queue[tail++]=n;}}
      if(y>0&&!splitSet?.has(y-1)){const n=at-w;if(!labels[n]&&(alpha32[n]>>>24)>=48){labels[n]=id;queue[tail++]=n;}}
      if(y+1<h&&!splitSet?.has(y)){const n=at+w;if(!labels[n]&&(alpha32[n]>>>24)>=48){labels[n]=id;queue[tail++]=n;}}
    }
    components.push({id,left,right,top,bottom,count:tail});
  }
  const ordered=[],alternates=[];
  if(bandOf){
    const rows=count/columns,byRow=Array.from({length:rows},()=>[]);
    for(const c of components.filter(c=>c.count>2000)){const r=bandOf((c.top+c.bottom)>>1);if(r>=0&&r<rows)byRow[r].push(c);}
    for(const row of byRow){
      row.sort((a,b)=>a.left-b.left);ordered.push(...row.slice(0,columns));
      // Some reviewed source rows contain extra full-sized alternate paintings.
      // They aren't detached kit belonging to the last selected pose.
      alternates.push(...row.slice(columns));
    }
    if(ordered.length!==count)throw new Error(`Expected ${count} complete poses across split rows, found ${ordered.length}`);
  }else{
    const bodies=components.filter(c=>c.count>2000).sort((a,b)=>b.count-a.count).slice(0,count).sort((a,b)=>(a.top+a.bottom)-(b.top+b.bottom));
    if(bodies.length!==count)throw new Error(`Expected ${count} complete poses, found ${bodies.length}`);
    for(let row=0;row<count/columns;row++)ordered.push(...bodies.slice(row*columns,(row+1)*columns).sort((a,b)=>a.left-b.left));
  }
  const bodyLabels=new Map(ordered.map((b,i)=>[b.id,i+1])),owners=new Uint8Array(total);let head=0,tail=0;
  for(let p=0;p<total;p++){const owner=bodyLabels.get(labels[p]);if(owner){owners[p]=owner;queue[tail++]=p;}}
  // Expand from opaque cores into their own soft alpha edges and connected smoke.
  while(head<tail){
    const at=queue[head++],y=(at/w)|0,x=at-y*w,own=owners[at];
    if(x>0){const n=at-1;if(!owners[n]&&(alpha32[n]>>>24)>0){owners[n]=own;queue[tail++]=n;}}
    if(x+1<w){const n=at+1;if(!owners[n]&&(alpha32[n]>>>24)>0){owners[n]=own;queue[tail++]=n;}}
    if(y>0&&!splitSet?.has(y-1)){const n=at-w;if(!owners[n]&&(alpha32[n]>>>24)>0){owners[n]=own;queue[tail++]=n;}}
    if(y+1<h&&!splitSet?.has(y)){const n=at+w;if(!owners[n]&&(alpha32[n]>>>24)>0){owners[n]=own;queue[tail++]=n;}}
  }
  const bounds=ordered.map(b=>({...b,visibleLeft:b.left,visibleRight:b.right,visibleTop:b.top,coreTop:b.top,coreBottom:b.bottom,anchorX:0,anchorY:b.bottom+1}));
  // Unconnected flecks belong to the nearest silhouette, rather than the next row.
  for(let p=0;p<total;p++)if((alpha32[p]>>>24)>0&&!owners[p]){const y=(p/w)|0,x=p-y*w,rb=bandOf?bandOf(y):-1;let best=-1,distance=Infinity;for(let i=0;i<bounds.length;i++){const b=bounds[i];if(bandOf&&bandOf((b.top+b.bottom)>>1)!==rb)continue;const dx=x<b.left?b.left-x:x>b.right?x-b.right:0,dy=y<b.top?b.top-y:y>b.bottom?y-b.bottom:0,d=dx*dx+dy*dy;if(d<distance){best=i;distance=d;}}if(best<0)for(let i=0;i<bounds.length;i++){const b=bounds[i],dx=x<b.left?b.left-x:x>b.right?x-b.right:0,dy=y<b.top?b.top-y:y>b.bottom?y-b.bottom:0,d=dx*dx+dy*dy;if(d<distance){best=i;distance=d;}}// On a deliberately truncated row, keep the unused painting and its antialias fringe out of all live frames.
    if(bandOf&&(distance>((bounds[best].coreBottom-bounds[best].coreTop)*.32)**2||
      alternates.some(b=>bandOf((b.top+b.bottom)>>1)===rb&&
      (Math.max(b.left-x,0,x-b.right)**2+Math.max(b.top-y,0,y-b.bottom)**2)<distance)))continue;
    owners[p]=best+1;}
  const weights=bounds.map(()=>({x:0,total:0}));
  for(let p=0;p<total;p++)if(owners[p]){const i=owners[p]-1,b=bounds[i],y=(p/w)|0,x=p-y*w,alpha=alpha32[p]>>>24;if(labels[p]===b.id&&y>b.coreBottom-(b.coreBottom-b.coreTop)*.35){weights[i].x+=x*alpha;weights[i].total+=alpha;}if(x<b.left)b.left=x;if(x>b.right)b.right=x;if(y<b.top)b.top=y;if(y>b.bottom)b.bottom=y;if(alpha>=24){if(x<b.visibleLeft)b.visibleLeft=x;if(x>b.visibleRight)b.visibleRight=x;if(y<b.visibleTop)b.visibleTop=y;}}
  bounds.forEach((b,i)=>b.anchorX=weights[i].total?weights[i].x/weights[i].total:(b.left+b.right)/2);
  const used=bounds.slice(0,usedCount),half=Math.max(...used.map(b=>Math.max(b.anchorX-b.visibleLeft,b.visibleRight-b.anchorX))),up=Math.max(...used.map(b=>b.anchorY-b.visibleTop)),scale=Math.min(resolution*.46/half,resolution*.83/up);
  const crops=bounds.map(b=>{const crop=document.createElement('canvas');crop.width=b.right-b.left+1;crop.height=b.bottom-b.top+1;return {canvas:crop,pixels:crop.getContext('2d',software?{willReadFrequently:true}:undefined).createImageData(crop.width,crop.height),buf32:null,bounds:b};});
  for(const crop of crops)crop.buf32=new Uint32Array(crop.pixels.data.buffer);
  for(let p=0;p<total;p++)if(owners[p]){const {canvas:crop,buf32,bounds:b}=crops[owners[p]-1],y=(p/w)|0,x=p-y*w;buf32[(y-b.top)*crop.width+x-b.left]=alpha32[p];}
  for(const crop of crops)crop.canvas.getContext('2d',software?{willReadFrequently:true}:undefined).putImageData(crop.pixels,0,0);
  // Cropped poses own their pixels; release the decoded full atlas reference.
  return {scale,poses:crops.map(({canvas,bounds})=>({canvas,bounds})),count};
}
function quantile(values,fraction){const total=values.reduce((a,b)=>a+b,0);let sum=0;for(let i=0;i<values.length;i++){sum+=values[i];if(sum>=total*fraction)return i;}return values.length-1;}
// Body dimensions exclude thin raised weapons, smoke and separated particles.
// A single conservative fit then applies to every pose; no per-action zoom.
function normalizeBody(sheet,spec,resolution){
  const measures=sheet.poses.map(({canvas:crop,bounds:b})=>{
    const cw=crop.width,ch=crop.height,c=crop.getContext('2d',{willReadFrequently:true}),buf32=new Uint32Array(c.getImageData(0,0,cw,ch).data.buffer);
    const rows=new Array(ch).fill(0),columns=new Array(cw).fill(0),yLo=ch*.46,yHi=ch*.90;
    for(let y=0;y<ch;y++){const row=y*cw,mid=y>yLo&&y<yHi;for(let x=0;x<cw;x++){const a=buf32[row+x]>>>24;if(a<80)continue;rows[y]+=a;if(mid)columns[x]+=a;}}
    const height=quantile(rows,.975)-quantile(rows,.025),width=quantile(columns,.98)-quantile(columns,.02);
    return {height,width,bounds:b};
  });
  const metric=spec.normalize==='chassis'?'width':'height',reference=measures.slice(0,4).map(m=>m[metric]).sort((a,b)=>a-b)[2];
  const factors=measures.map(m=>spec.normalize?Math.max(.94,Math.min(1.06,reference/Math.max(1,m[metric]))):1);
  const half=Math.max(...sheet.poses.map(({bounds:b},i)=>Math.max(b.anchorX-b.visibleLeft,b.visibleRight-b.anchorX)*factors[i]));
  const up=Math.max(...sheet.poses.map(({bounds:b},i)=>(b.anchorY-b.visibleTop)*factors[i]));
  const fit=Math.min(resolution*.46/half,resolution*.83/up);
  sheet.poses.forEach((pose,i)=>{const b=pose.bounds;pose.scale=fit*factors[i];pose.bodyMetric=measures[i][metric]*pose.scale;pose.bodyHeight=measures[i].height*pose.scale;pose.visibleWidth=(b.visibleRight-b.visibleLeft+1)*pose.scale;pose.visibleHeight=(b.coreBottom-b.visibleTop+1)*pose.scale;});
  sheet.normalization={metric,reference,factors,fit};
}
export class PaintedUnitAtlas{
  constructor({preparedUrl=PREPARED_UNIT_ATLAS_URL}={}){
    this.sheets=new Map();this.frames=new Map();this.errors=[];this.resolution=128;this.pending=new Map();this.casualties=new Map();
    this.preparedUrl=preparedUrl;this.preparedManifest=null;
  }
  async loadPrepared(type,spec){
    const url=new URL(this.preparedUrl,document.baseURI),n=this.resolution;
    this.preparedManifest??=fetch(url).then(response=>{
      if(!response.ok)throw Error('Prepared unit manifest unavailable');
      return response.json();
    });
    const manifest=await this.preparedManifest;
    if(!manifest?.units||!Object.hasOwn(manifest.units,type))return null;
    const entry=preparedEntry(manifest,type,n);
    if(entry.death!==Boolean(spec.deathFile))throw Error('Prepared unit death catalogue differs');
    const image=await loadImage(new URL(entry.file,url).href);
    const rows=Math.ceil((Math.max(...Object.values(entry.frames).map(frame=>frame.cell))+1)/4);
    if(image.width!==4*n||image.height!==rows*n)throw Error('Incorrect prepared unit atlas dimensions');
    const {size,displaySize,topRatio}=entry.frames.L0.meta;
    return {spec:{...spec,size},displaySize,topRatio,prepared:{image,frames:entry.frames},death:entry.death?{prepared:true}:null};
  }
  async load(onReady=()=>{}){
    await Promise.allSettled(Object.entries(PAINTED_UNITS).filter(([,spec])=>!spec.lazy).map(([type])=>this.ensure(type,onReady)));
    this.loaded=true;
  }
  ensure(type,onReady=()=>{}){
    if(this.sheets.has(type))return Promise.resolve();if(this.pending.has(type))return this.pending.get(type);const spec=PAINTED_UNITS[type];if(!spec)return Promise.resolve();
    const task=(async()=>{
      try{
        if(this.preparedUrl){
          const sheet=await this.loadPrepared(type,spec).catch(()=>null);
          if(sheet){this.sheets.set(type,sheet);onReady(type);return;}
        }
        const images=await Promise.all([loadImage('/assets/'+spec.file),spec.attackFile?loadImage('/assets/'+spec.attackFile):null,spec.deathFile?loadImage('/assets/'+spec.deathFile):null]);
        // The legacy bomber retains its calibrated GPU crop path and exact living pixels.
        const split=spec.grid?splitGridPoses:(image,count,columns,resolution,usedCount=count,rowSplits=null)=>splitPoses(image,count,columns,resolution,usedCount,type!=='bomber',rowSplits);
        const yieldFrame=()=>spec.lazy?new Promise(r=>setTimeout(r,0)):Promise.resolve();
        const sheet=split(images[0],20,4,this.resolution,spec.attackFile?12:20,spec.rowSplits||null);
        await yieldFrame();
        const attack=images[1]?split(images[1],8,4,this.resolution):null;
        if(attack)await yieldFrame();
        const death=images[2]?(spec.deathGrid?splitGridPoses:split)(images[2],8,4,this.resolution):null;
        if(attack){const a=sheet.poses[0].bounds,b=attack.poses[0].bounds;attack.scale=Math.min(attack.scale,(a.coreBottom-a.coreTop)*sheet.scale/(b.coreBottom-b.coreTop));}
        if(death)await yieldFrame();
        normalizeBody(sheet,spec,this.resolution);
        if(death&&spec.deathPrepared){
          // These fixed-cell frames already match the measured living body scale.
          let scale=1;if(spec.coherentScale){const half=Math.max(...death.poses.map(({bounds:b})=>Math.max(b.anchorX-b.visibleLeft,b.visibleRight-b.anchorX))),up=Math.max(...death.poses.map(({bounds:b})=>b.anchorY-b.visibleTop));scale=Math.min(sheet.normalization.fit,this.resolution*.46/half,this.resolution*.83/up);const factor=scale/sheet.normalization.fit;for(const pose of sheet.poses){pose.scale*=factor;pose.bodyMetric*=factor;pose.bodyHeight*=factor;pose.visibleWidth*=factor;pose.visibleHeight*=factor;}sheet.normalization.fit=scale;}
          for(const pose of death.poses){pose.scale=scale;pose.bodyMetric=pose.bodyHeight=(pose.bounds.coreBottom-pose.bounds.coreTop)*scale;}death.calibration=1;
        }else if(death){
          // Calibrate the standing death pose once, then fit both sources together.
          const a=sheet.poses[0].bounds,b=death.poses[0].bounds,ratio=spec.grid?1:(a.coreBottom-a.coreTop)/(b.coreBottom-b.coreTop);
          const half=Math.max(...death.poses.map(({bounds:b})=>Math.max(b.anchorX-b.visibleLeft,b.visibleRight-b.anchorX)*ratio)),up=Math.max(...death.poses.map(({bounds:b})=>(b.anchorY-b.visibleTop)*ratio));
          const fit=Math.min(sheet.normalization.fit,this.resolution*.46/half,this.resolution*.83/up),factor=fit/sheet.normalization.fit;
          for(const pose of sheet.poses){pose.scale*=factor;pose.bodyMetric*=factor;pose.bodyHeight*=factor;pose.visibleWidth*=factor;pose.visibleHeight*=factor;}sheet.normalization.fit=fit;
          for(const pose of death.poses){pose.scale=fit*ratio;pose.bodyMetric=pose.bodyHeight=(pose.bounds.coreBottom-pose.bounds.coreTop)*pose.scale;}death.calibration=ratio;
        }
        if(people.includes(type)||type==='archer'||spec.grid&&spec.size===54)spec.size=54*76/sheet.poses.slice(0,4).map(p=>p.bodyHeight).sort((a,b)=>a-b)[2];
        const median=arr=>{const a=[...arr].sort((x,y)=>x-y);return a[Math.floor(a.length/2)];};
        const idlePoses=sheet.poses.slice(0,4),target=UNIT_SIZE_TARGETS[type];
        let displaySize=spec.size;
        if(target){
          const k=this.resolution/1.29,bodyH=median(idlePoses.map(p=>p.bodyHeight||65)),visW=median(idlePoses.map(p=>p.visibleWidth||65)),visH=median(idlePoses.map(p=>p.visibleHeight||65));
          displaySize=target.h?(target.h*k)/Math.max(1,bodyH):(target.w*k)/Math.max(1,visW);
          if(target.maxH)displaySize=Math.min(displaySize,(target.maxH*k)/Math.max(1,visH));
          if(target.maxW)displaySize=Math.min(displaySize,(target.maxW*k)/Math.max(1,visW));
        }
        const idle0=idlePoses[0],topRatio=idle0?Math.max(0,Math.min(.75,.88+(idle0.bounds.visibleTop-idle0.bounds.anchorY)*idle0.scale/this.resolution)):.12;
        this.sheets.set(type,{...sheet,spec,displaySize,topRatio,attack,death});onReady(type);
      }catch(e){this.errors.push(type+': '+e.message);console.error(type+': '+e.message);}
    })();this.pending.set(type,task);return task;
  }
  prepareDeath(type,onReady=()=>{}){
    const spec=PAINTED_UNITS[type];
    if(!spec?.casualtyFile)return spec?.deathPrepared?this.ensure(type,onReady):Promise.resolve();
    if(this.casualties.has(type))return this.casualties.get(type);
    const task=Promise.all([this.ensure(type),loadImage('/assets/'+spec.casualtyFile)]).then(([,image])=>{
      const sheet=this.sheets.get(type),n=this.resolution;
      if(!sheet||image.width!==4*n||image.height!==2*n)throw Error('Invalid prepared casualty grid');
      // Keep just the decoded atlas. Copy individual cells into the existing bounded
      // frame cache as playback needs them; never rescale or replace the living art.
      sheet.death={image,count:8};onReady(type);
    }).catch(error=>{this.errors.push(type+': '+error.message);console.error(type+': '+error.message);});
    this.casualties.set(type,task);return task;
  }
  frame(type,index,action,slots=16){
    const sheet=this.sheets.get(type);if(!sheet)return null;
    const dying=action==='death'&&sheet.death,pose=dying?index<0?7:Math.min(7,Math.floor(Math.max(0,index)/slots*8)):paintedFrameIndex(type,action,index,slots),key=type+':'+(dying?'death:':'')+pose;
    if(!this.frames.has(key)){
      if(sheet.prepared&&(!dying||sheet.death.prepared)){
        const prepared=sheet.prepared.frames[(dying?'D':'L')+pose];
        if(!prepared)throw Error('Missing prepared unit action pose: '+key);
        const {cell,meta}=prepared,n=this.resolution,result=canvas(n),c=result.getContext('2d',{willReadFrequently:true});
        c.drawImage(sheet.prepared.image,cell%4*n,Math.floor(cell/4)*n,n,n,0,0,n,n);
        const pixels=c.getImageData(0,0,n,n).data,alpha=new Uint8Array(n*n);
        for(let i=0;i<alpha.length;i++)alpha[i]=pixels[i*4+3];
        this.frames.set(key,{canvas:result,alpha,...meta});
      }else{
      const {spec}=sheet,source=dying?sheet.death:pose>=12&&sheet.attack?sheet.attack:sheet,n=this.resolution,result=canvas(n),c=result.getContext('2d',{willReadFrequently:true});
      const prepared=dying&&source.image,sourcePose=prepared?{}:source.poses[source===sheet||dying?pose:pose-12];
      if(prepared)c.drawImage(source.image,pose%4*n,Math.floor(pose/4)*n,n,n,0,0,n,n);
      else{const {canvas:crop,bounds:b}=sourcePose,scale=sourcePose.scale??source.scale;
        c.drawImage(crop,n/2+(b.left-b.anchorX)*scale,n*.88+(b.top-b.anchorY)*scale,crop.width*scale,crop.height*scale);}
      const pixels=c.getImageData(0,0,n,n).data,alpha=new Uint8Array(n*n);for(let i=0;i<alpha.length;i++)alpha[i]=pixels[i*4+3];
      let muzzle=spec.muzzle;
      if(muzzle){
        const bodyHeight=sourcePose.bodyHeight??65;
        const center=Math.round(n*.88-bodyHeight*(spec.muzzleHeight??(people.includes(type)||type==='archer'?.63:.50)));
        let right=0,sumY=0,total=0;
        for(let y=Math.max(0,center-6);y<Math.min(n,center+7);y++)for(let x=n/2;x<n;x++)if(alpha[y*n+x]>80){if(x>right){right=x;sumY=y;total=1;}else if(x===right){sumY+=y;total++;}}
        if(total)muzzle=[(right+1)/n,sumY/total/n];
      }
      this.frames.set(key,{canvas:result,alpha,resolution:n,painted:true,paintedIndex:pose,baseSign:spec.baseSign,size:spec.size,displaySize:sheet.displaySize,topRatio:sheet.topRatio,muzzle,bodyMetric:sourcePose.bodyMetric,bodyHeight:sourcePose.bodyHeight,baseline:.88,asset:dying?spec.deathFile||spec.casualtyFile:source===sheet?spec.file:spec.attackFile});
      }
      if(this.frames.size>256)this.frames.delete(this.frames.keys().next().value);
    }
    const cached=this.frames.get(key);this.frames.delete(key);this.frames.set(key,cached);
    return {...cached,index,action};
  }
}

const effectCells={tankShell:0,navalShell:1,stone:2,arrow:3,muzzle:[4,5,6,7],explosion:[8,9,10,11],splash:[12,13,14,15],slash:16,sparks:17,dust:18,smoke:19};
const projectileCells={torpedo:[0,1,2],cannonball:3,bullet:4,missile:5,bomb:6,bolt:7};
export class PaintedCombatAtlas{
  constructor(){this.ready=false;this.projectilesReady=false;this.errors=[];this.used=new Set();}
  async load(onReady=()=>{}){
    await Promise.all([['image','ready','/assets/combat-painted-v1.png'],['projectiles','projectilesReady','/assets/projectiles/projectiles-painted-v1.webp']].map(async([field,flag,url])=>{try{this[field]=await loadImage(url);this[flag]=true;onReady();}catch(e){this.errors.push(e.message);console.error(e.message);}}));
  }
  draw(c,name,p,width,phase=0,angle=0,anchor=[.5,.5]){
    const projectile=projectileCells[name]!==undefined,entry=projectile?projectileCells[name]:effectCells[name],image=projectile?this.projectiles:this.image;if(!image||entry===undefined)return false;
    const frame=Array.isArray(entry)?entry[Math.min(entry.length-1,Math.max(0,Math.floor(phase*entry.length)))]:entry,sw=image.width/4,sh=image.height/(projectile?2:5),height=width*sh/sw;
    c.save();c.translate(p.x,p.y);c.rotate(angle);c.drawImage(image,frame%4*sw,Math.floor(frame/4)*sh,sw,sh,-width*anchor[0],-height*anchor[1],width,height);c.restore();this.used.add(name);return true;
  }
}
