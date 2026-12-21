import {PARK_FRAMES,parkPlacement,parkBounds,PARK_SHEET,EXPANSION_FACILITY_PATH,EXPANSION_FACILITY_METADATA,EXPANSION_FACILITY_FRAMES,isExpansionFacility,expansionFacilityPlacement,checkedExpansionBounds} from './facility-expansion.js';
import {bindFacilityCondition} from './facility-condition.js';
import {bindPaintedSurface} from './map-surface-light.js';
import * as THREE from './vendor/three/three.module.js';
import {structureDensity,facilityFootprintWidth} from './structure-layout.js';
import {districtStage} from '/rules.mjs';

import {FACILITY_FRAMES,MODERNIZATION_FRAMES} from './facility-expansion.js';
export {FACILITY_FRAMES,MODERNIZATION_FRAMES};
export function ensureModernization(renderer){
  if(renderer.modernizationLoading||renderer.modernizationReady||(renderer.modernizationRetryAt&&performance.now()<renderer.modernizationRetryAt))return;
  if(!renderer.game?.cities.some(c=>!renderer.game.map.tiles[c.tile].hidden)&&!renderer.game?.map.tiles.some(t=>!t.hidden&&MODERNIZATION_FRAMES.includes(facilityFrame(t))))return;
  renderer.modernizationLoading=true;
  const art=new Promise((resolve,reject)=>{renderer.modernizationTexture=new THREE.TextureLoader().load('/assets/modernization/atlas-v2.webp',resolve,undefined,reject);}),texture=renderer.modernizationTexture;texture.colorSpace=THREE.SRGBColorSpace;texture.anisotropy=Math.min(8,renderer.gpu.capabilities.getMaxAnisotropy());
  Promise.all([art,fetch('/assets/modernization/frames-v2.json').then(r=>{if(!r.ok)throw Error('Modernization frame metadata failed');return r.json();})]).then(([,bounds])=>{if(bounds.length!==MODERNIZATION_FRAMES.length)throw Error('Invalid modernization frames');renderer.modernizationBounds=bounds;renderer.modernizationReady=true;renderer.modernizationLoading=false;if(renderer.game)renderer.buildStructures();renderer.dirty=true;}).catch(error=>{renderer.modernizationLoading=false;renderer.modernizationRetryAt=performance.now()+5000;renderer.modernizationError=true;console.error(error);});
}
export function ensureExpansionFacilityArt(renderer){
  if(renderer.expansionFacilityLoading||renderer.expansionFacilityReady||performance.now()<(renderer.expansionFacilityRetryAt||0))return;
  if(!renderer.game?.map.tiles.some(tile=>!tile.hidden&&tile.district&&isExpansionFacility(facilityFrame(tile,renderer.citiesById?.get(tile.district.city)))))return;
  renderer.expansionFacilityLoading=true;
  const art=new Promise((resolve,reject)=>{
    renderer.expansionFacilityTexture=new THREE.TextureLoader().load(EXPANSION_FACILITY_PATH,resolve,undefined,reject);
  }),texture=renderer.expansionFacilityTexture;
  texture.colorSpace=THREE.SRGBColorSpace;
  texture.anisotropy=Math.min(8,renderer.gpu.capabilities.getMaxAnisotropy());
  Promise.all([art,fetch(EXPANSION_FACILITY_METADATA).then(r=>{if(!r.ok)throw Error('Painted facility metadata failed');return r.json();})]).then(([,metadata])=>{
    renderer.expansionFacilityBounds=checkedExpansionBounds(metadata,texture.image);
    renderer.expansionFacilityReady=true;renderer.expansionFacilityLoading=false;
    if(renderer.game)renderer.buildStructures();
    renderer.dirty=true;
  }).catch(error=>{
    texture.dispose();renderer.expansionFacilityLoading=false;renderer.expansionFacilityRetryAt=performance.now()+5000;
    console.error('Could not load painted facility atlas',error);
  });
}
const groundCover=new Set(['farm','pasture','camp','plantation','quarry','fishery','horse-ranch','sericulture']);
export function submitParkSprites(renderer,entries){
  if(!entries.length||renderer.streetClearance)return;
  if(renderer.parkSheet?.image)return facilityMeshes(renderer,entries,'park');
  if(renderer.parkSheet||performance.now()<(renderer.parkRetry||0))return;
  const tex=new THREE.TextureLoader().load(PARK_SHEET,()=>{
    if(renderer.game)renderer.buildStructures();
    renderer.dirty=true;
  },undefined,()=>{
    tex.dispose();renderer.parkSheet=null;renderer.parkRetry=performance.now()+5000;
  });
  tex.colorSpace=THREE.SRGBColorSpace;
  tex.anisotropy=Math.min(8,renderer.gpu.capabilities.getMaxAnisotropy());
  renderer.parkSheet=tex;
}
export function facilityPlacement(frame,density=0){if(PARK_FRAMES.includes(frame))return parkPlacement(frame,density);if(isExpansionFacility(frame))return expansionFacilityPlacement(frame,density);const width=frame?.startsWith('city-')?55:frame==='spaceport'?43:groundCover.has(frame)?38:39;return {width:groundCover.has(frame)&&frame!=='quarry'?width:facilityFootprintWidth(frame,width,density),anchorY:groundCover.has(frame)?.59:.80};}
export function billboardDepthLift(renderer,x,y,z,width,groundOffset){
  let depthLift=8;
  for(let sample=0;sample<2;sample++){const bottomZ=z+groundOffset*.6+depthLift*.8,surface=Math.max(...[-.45,0,.45].map(f=>renderer.surfaceHeight(x+width*f,bottomZ)));depthLift=Math.max(depthLift,(surface-y+groundOffset*.8+.45)/.6);}
  return depthLift;
}
export function facilityBounds(image){
  const canvas=document.createElement('canvas');canvas.width=image.width;canvas.height=image.height;
  const context=canvas.getContext('2d',{willReadFrequently:true});context.drawImage(image,0,0);
  const pixels=context.getImageData(0,0,canvas.width,canvas.height).data,w=canvas.width,h=canvas.height,visited=new Uint8Array(w*h),queue=new Int32Array(w*h),bounds=[];
  for(let start=0;start<w*h;start++){
    if(visited[start]||pixels[start*4+3]<28)continue;
    let count=1,sumX=0,sumY=0,left=w,right=0,top=h,bottom=0;queue[0]=start;visited[start]=1;
    for(let j=0;j<count;j++){const id=queue[j],x=id%w,y=Math.floor(id/w);sumX+=x;sumY+=y;left=Math.min(left,x);right=Math.max(right,x);top=Math.min(top,y);bottom=Math.max(bottom,y);
      for(const next of [x? id-1:-1,x<w-1?id+1:-1,y?id-w:-1,y<h-1?id+w:-1])if(next>=0&&!visited[next]&&pixels[next*4+3]>=28){visited[next]=1;queue[count++]=next;}
    }
    if(count<120)continue;const col=Math.min(5,Math.floor(sumX/count/(w/6))),row=Math.min(3,Math.floor(sumY/count/(h/4))),cell=row*6+col;
    if(!bounds[cell]||bounds[cell].count<count)bounds[cell]={left:Math.max(0,left-2),right:Math.min(w,right+3),top:Math.max(0,top-2),bottom:Math.min(h,bottom+3),count};
  }
  return FACILITY_FRAMES.map((_,i)=>bounds[i]||{left:i%6*w/6,right:(i%6+1)*w/6,top:Math.floor(i/6)*h/4,bottom:(Math.floor(i/6)+1)*h/4});
}
export function facilityFrame(tile,city){
  if(tile.improvement==='pasture'&&tile.resource==='horses')return 'horse-ranch';
  if(tile.improvement==='plantation'&&tile.resource==='silk')return 'sericulture';
  const item=tile.district?.item||tile.improvement,stage=tile.district?.stage||districtStage(item,tile.visible===false?null:city);
  if(item==='theater'&&stage==='archaeological_museum')return 'museum';
  const supported=k=>PARK_FRAMES.includes(k)||FACILITY_FRAMES.includes(k)||MODERNIZATION_FRAMES.includes(k)||isExpansionFacility(k);
  if(supported(stage))return stage;
  const fallback={datacenter:'lab',mediahub:'broadcast',cybercommand:'barracks'}[stage]||item;
  return supported(fallback)?fallback:null;
}

const mineLightingModes=['none','moss','sand','snow'];
export function mineLightingBiome(tile){
  if(!tile||tile.hidden)return 0;
  if(tile.terrain==='snow'||tile.terrain==='tundra')return 3;
  if(tile.terrain==='desert')return 2;
  if(tile.terrain==='grass'||tile.terrain==='plains'||tile.feature==='forest'||tile.feature==='jungle')return 1;
  return 0;
}
const mineLighting=`
  // Keep the arch, cart and tracks. Modulate the outer contact apron and
  // neutral rock faces, retaining the atlas lighting and original alpha.
  if(vMineLighting.z>.5){
    vec2 art=vMineLighting.xy;
    vec3 original=diffuseColor.rgb;
    float lit=dot(original,vec3(.2126,.7152,.0722));
    float neutral=smoothstep(.44,.77,original.b/(original.r+.035))*smoothstep(.095,.28,lit);
    float lane=mix(.75,.51,smoothstep(0.0,.59,art.y));
    float side=smoothstep(.11,.244,abs(art.x-lane));
    float apron=side*(1.0-smoothstep(.23,.52,art.y));
    float shoulders=smoothstep(.23,.405,abs(art.x-.50))*smoothstep(.24,.36,art.y)*(1.0-smoothstep(.70,.84,art.y))*neutral;
    float grain=.75+.25*sin(art.x*114.0+sin(art.y*73.0)*1.7)*cos(art.y*97.0+art.x*25.0);
    if(vMineLighting.z<1.5){
      vec3 olive=original*mix(vec3(.73,1.19,.47),vec3(.92,1.20,.66),lit)+vec3(.008,.025,.001);
      diffuseColor.rgb=mix(original,olive,(apron*.52+shoulders*.42)*grain);
    }else if(vMineLighting.z<2.5){
      vec3 ochre=original*vec3(1.24,1.055,.79)+vec3(.036,.018,.0);
      diffuseColor.rgb=mix(original,ochre,(apron*.68+shoulders*.36)*grain);
    }else{
      float shelf=smoothstep(.42,.74,lit)*(1.0-smoothstep(.85,1.0,art.y));
      vec3 frost=mix(vec3(.39,.48,.61),vec3(.83,.89,.97),lit);
      float coverage=apron*.62+shoulders*(.37+shelf*.29);
      diffuseColor.rgb=mix(original,frost,coverage*grain);
    }
  }
`;
// Atlas quads are authored in the original .6/.8 basis. Rotate their
// local axes into the live camera plane without rebuilding scenery on a drag.
// Drape meshes keep their existing world-space positions.
export function faceAtlas(geometry,material,anchors){
  if(!anchors?.length)return;
  geometry.setAttribute('boardAnchor',new THREE.Float32BufferAttribute(anchors,3));
  const previous=material.onBeforeCompile,key=material.customProgramCacheKey();
  material.customProgramCacheKey=()=>key+'-board-anchor';
  material.onBeforeCompile=function(shader,gpu){
    previous.call(this,shader,gpu);
    shader.vertexShader='attribute vec3 boardAnchor;\n'+shader.vertexShader.replace('#include <begin_vertex>',[
      '#include <begin_vertex>',
      'vec3 localOffset=position-boardAnchor;',
      'vec3 localFace=vec3(localOffset.x,dot(localOffset.yz,vec2(.8,-.6)),dot(localOffset.yz,vec2(.6,.8)));',
      'transformed=boardAnchor+transpose(mat3(modelViewMatrix))*localFace;'
    ].join('\n'));
  };
}

// Shared atlas billboards sit in the 3D world and retain terrain depth and shadows.
export function facilityMeshes(renderer,entries,atlas='base'){
  const park=atlas==='park',expansion=park||atlas==='expansion',modern=atlas===true||atlas==='modern';
  const frames=park?PARK_FRAMES:expansion?EXPANSION_FACILITY_FRAMES:modern?MODERNIZATION_FRAMES:FACILITY_FRAMES;
  const atlasBounds=park?parkBounds:expansion?renderer.expansionFacilityBounds:modern?renderer.modernizationBounds:renderer.facilityBounds;
  const cos=Math.sqrt(1-.6*.6),texture=park?renderer.parkSheet:expansion?renderer.expansionFacilityTexture:modern?renderer.modernizationTexture:renderer.facilityTexture;
  renderer.tileStructureDepths??=new Map();
  const uv=texture.image?{x:.5/texture.image.width,y:.5/texture.image.height}:{x:0,y:0};
  const counts=Object.fromEntries(frames.map(name=>[name,0]));if(park)renderer.parkFrameCounts=counts;else if(expansion)renderer.expansionFacilityFrameCounts=counts;else if(modern)renderer.modernizationFrameCounts=counts;else renderer.facilityFrameCounts=counts;
  const buckets=new Map();
  const mineTrial=!modern&&!expansion&&renderer.structureLightingTrial===true,mineCounts={moss:0,sand:0,snow:0};
  if(!modern)renderer.facilityMineLightingCounts=mineCounts;
  const mineMode=e=>mineTrial&&e.frame==='mine'&&!e.remembered?mineLightingBiome(renderer.game?.map.tiles[e.tile]):0;
  const emit=(data,remembered,castShadow,order,condition)=>{
    if(!data.positions.length)return;
    if(renderer.streetClearance){
      for(const run of data.runs)renderer.riverlands.structures.set(run.tile,run);
      return;
    }
    const geometry=new THREE.BufferGeometry();geometry.setAttribute('position',new THREE.Float32BufferAttribute(data.positions,3));geometry.setAttribute('normal',new THREE.Float32BufferAttribute(data.normals,3));geometry.setAttribute('uv',new THREE.Float32BufferAttribute(data.uvs,2));geometry.computeBoundingSphere();
    if(renderer.riverlands)for(const run of data.runs)renderer.riverlands.structures.set(run.tile,{...run,geometry});
    const tinted=data.mineLighting?.length>0;
    if(tinted)geometry.setAttribute('mineLighting',new THREE.Float32BufferAttribute(data.mineLighting,3));
    const material=new THREE.MeshBasicMaterial({map:texture,transparent:true,alphaTest:.12,side:THREE.DoubleSide,forceSinglePass:true,toneMapped:false});
    if(remembered)material.opacity=.65;
    if(tinted||remembered){
      material.customProgramCacheKey=()=>tinted?'facility-atlas-mine-biome-trial-v1':'facility-atlas-remembered';
      material.onBeforeCompile=shader=>{
        if(tinted){
          const vary='varying vec3 vMineLighting;\n';
          shader.vertexShader='attribute vec3 mineLighting;\n'+vary+shader.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\nvMineLighting=mineLighting;');
          shader.fragmentShader=vary+shader.fragmentShader.replace('#include <map_fragment>','#include <map_fragment>\n'+mineLighting);
        }
        if(remembered)shader.fragmentShader=shader.fragmentShader.replace('#include <alphahash_fragment>','#include <alphahash_fragment>\ndiffuseColor.rgb=vec3(dot(diffuseColor.rgb,vec3(.299,.587,.114)));');
      };
    }
    const surfaceUV=data.surfaceUV?.length&&(!remembered||condition)?new THREE.Float32BufferAttribute(data.surfaceUV,2):null;
    if(condition){
      geometry.setAttribute('conditionUV',surfaceUV||new THREE.Float32BufferAttribute(data.conditionUV,2));
      bindFacilityCondition(material,condition,!castShadow);
    }
    if(surfaceUV&&!remembered){
      geometry.setAttribute('surfaceUV',surfaceUV);
      material.userData.mapSurfaceBase=(modern||expansion) ? .88 : .93;
      bindPaintedSurface(material,'surfaceUV').value=renderer.mapSurfaceLight?material.userData.mapSurfaceBase:0;
    }
    if(renderer.viewAngle)faceAtlas(geometry,material,data.anchors);
    const mesh=new THREE.Mesh(geometry,material);mesh.name=park?'waterpark-atlas':expansion?'facility-expansion-atlas':modern?'modernization-atlas':'facility-atlas';mesh.castShadow=castShadow&&!remembered;mesh.renderOrder=order;renderer.structureGroup.add(mesh);
    mesh.userData.remembered=!!remembered;mesh.userData.facilityCondition=condition;mesh.userData.mineLightingTrial=tinted;
    if(expansion)mesh.userData.facilityTiles=data.tiles;
  };
  for(const entry of entries){const key=Math.floor(entry.x/960)+':'+Math.floor(entry.z/720)+':'+!!entry.remembered+':'+(entry.condition||0);if(!buckets.has(key))buckets.set(key,[]);buckets.get(key).push(entry);counts[entry.frame]++;}
  for(const bucket of buckets.values()){
    const condition=bucket[0].condition||0;
    const up={runs:[],positions:[],uvs:[],normals:[],surfaceUV:[],tiles:[],mineLighting:bucket.some(mineMode)?[]:null},gnd={runs:[],conditionUV:condition?[]:null,positions:[],uvs:[],normals:[],tiles:[]};
    for(const e of bucket){
      const cell=frames.indexOf(e.frame),bounds=atlasBounds[cell],left=bounds.left/texture.image.width+uv.x,right=bounds.right/texture.image.width-uv.x,top=1-bounds.top/texture.image.height-uv.y,bottom=1-bounds.bottom/texture.image.height+uv.y;
      const placement=facilityPlacement(e.frame,structureDensity(renderer.index,renderer.game?.map?.tiles[e.tile])),width=e.width??placement.width,anchorY=e.anchorY??placement.anchorY,height=width*(bounds.bottom-bounds.top)/(bounds.right-bounds.left),groundOffset=height*(1-anchorY);
      const data=groundCover.has(e.frame)?gnd:up,start=data.positions.length/3;
      // Move along the viewing axis: projected scale/anchor stay identical while
      // the complete painted ground footprint clears the actual terrain depth.
      if(groundCover.has(e.frame)){
        // Ground-hugging improvements (farms, pastures, quarries, etc.) drape onto terrain
        // instead of floating forward toward the camera, so units on the tile are never occluded.
        const sub=4,pts=[];let maxD=-Infinity;
        for(let iy=0;iy<=sub;iy++){const ty=iy/sub,rise=height*ty-groundOffset,v=bottom+(top-bottom)*ty,pz=e.z-rise/.6;for(let ix=0;ix<=sub;ix++){const tx=ix/sub,px=e.x-width/2+width*tx,u=left+(right-left)*tx,py=renderer.surfaceHeight(px,pz)+.55;pts.push([px,py,pz,u,v]);maxD=Math.max(maxD,py*.6+pz*cos);}}
        const w=sub+1;for(let iy=0;iy<sub;iy++)for(let ix=0;ix<sub;ix++)for(const idx of [iy*w+ix,iy*w+ix+1,(iy+1)*w+ix,(iy+1)*w+ix,iy*w+ix+1,(iy+1)*w+ix+1]){const [px,py,pz,u,v]=pts[idx];gnd.positions.push(px,py,pz);gnd.normals.push(0,1,0);gnd.uvs.push(u,v);gnd.conditionUV?.push((idx%w)/sub,Math.floor(idx/w)/sub);}
        if(e.tile!==undefined)renderer.tileStructureDepths.set(e.tile,Math.max(renderer.tileStructureDepths.get(e.tile)??-Infinity,maxD));
        if(renderer.riverlands)gnd.runs.push({key:e.frame,tile:e.tile,width,start,end:gnd.positions.length/3,condition,remembered:e.remembered});
        continue;
      }
      if(expansion)up.tiles.push(e.tile);
      const mode=mineMode(e);if(mode)mineCounts[mineLightingModes[mode]]++;
      const depthLift=billboardDepthLift(renderer,e.x,e.y,e.z,width,groundOffset);
      if(e.tile!==undefined)renderer.tileStructureDepths.set(e.tile,Math.max(renderer.tileStructureDepths.get(e.tile)??-Infinity,e.y*.6+e.z*cos+depthLift));
      const corners=[[-width/2,0,left,bottom],[width/2,0,right,bottom],[-width/2,height,left,top],[width/2,height,right,top]];
      for(const i of [0,1,2,2,1,3]){const [x,h,u,v]=corners[i],rise=h-groundOffset;(up.anchors??=[]).push(e.x,e.y,e.z);up.positions.push(e.x+x,e.y+rise*cos+depthLift*.6,e.z-rise*.6+depthLift*cos);up.normals.push(0,.6,cos);up.uvs.push(u,v);up.surfaceUV.push(x/width+.5,h/height);up.mineLighting?.push(x/width+.5,h/height,mode);}
      if(renderer.riverlands)up.runs.push({key:e.frame,tile:e.tile,width,start,end:up.positions.length/3,condition,remembered:e.remembered});
    }
    emit(gnd,bucket[0].remembered,false,10,condition);emit(up,bucket[0].remembered,true,25,condition);

  }
}
