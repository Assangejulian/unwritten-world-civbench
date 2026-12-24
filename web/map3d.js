import {t as localizedText} from './i18n.js';
import {nuclearOrigin} from '/rules.mjs';
import {paintAttackArrow} from './unit-orders.js';
import {cityOwnerView} from './city-owner-view.js';
import {SkyCycle} from './sky-cycle.js';
import {updateStormGround} from './storm-ground.js';
import {soilReliefTexture} from './soil-relief.js';
import {loadMapFx,MAP_FX_KEYS,MAP_FX_STORAGE,validEffect} from './map-effects.js';
import {createRiverContactIndex} from './river-contact.js';
import {cityDams,projectDam} from './dam-placement.js';
import {drawDamWaterContact,drawClimateWeather} from './climate-weather.js';
import {floodedSites,floodSurface} from './coastal-flood.js';
import {structureTileKey,cityStructurePopulation,cityBodyCondition,cityWallGeometry,cityOverlayKey,tileInStaticCache,lensInputKey,waterNearCameraTile} from './map-render-cache.js';
import {drawMarchBadges,marchStops} from './march-presentation.js';
import {StreetClearance,streetOffset} from './street-clearance.js';
import {simpleSite} from './distant-plots.js';

import {UnitGroundShadows} from './unit-ground-shadow.js';
import {companies} from './company-catalog.js';
import {figures} from './figure-profiles.js';
import {CivilianLayer,civilianDepth,hasMiniature,matchesCivilianEdge} from './civilian-layer.js';
import {cameraElapsed,cameraEase,motionBudget} from './frame-pacing.js';
import {drawStrikeLens} from './strike-lens.js';
import {drawChartFog} from './chart-fog.js';
import {LENS_YIELD_ART,lensYieldGlyph,signedYield} from './lens-yield-icons.js';
import {veteranChoices} from '/rules.mjs';
import {drawCityStateLabel} from './encounter-art.js';
import {placeVillage} from './village-art.js';
import {Riverlands,TREE_ZOOM,FRINGE_ZOOM,MODEL_ZOOM} from './riverlands.js';
import {landformPieces,showLandform} from './landforms.js';
import {reliefFacets} from './landform-relief.js';
import {plantWoodland,crownPivot} from './woodland.js';

import {uniqueDistrictKey} from './unique-structures.js';
import {cityLabelSize,drawCityLabel,drawCityPressure} from './city-label.js';
import * as THREE from './vendor/three/three.module.js';
import {MapRenderer as BaseRenderer,R,SQ,SY,DEFAULT_ZOOM,UNIT_SYMBOLS,unitGlyph,drawUnitBadge} from './map.js';
import {RESOURCES,resourceImprovement,UNITS,DIRECTIONS,civilizationEra,isWater,unitTransport,dist,inNuclearCore} from '/rules.mjs';
import {UNIT_MOTIONS,RESOURCE_MARKS,RESOURCE_NAME_ZOOM,drawResourceLabel} from './visuals.js';
import {ModelLibrary} from './model-library.js';
import {pineGeometry,leafGeometry,vergeGeometry,meadowWind,screeGeometry,groundMaterial,surfaceWeights,surfaceDetail,TERRAIN_MATERIALS,ContactPass,waterways,drapeRiver,shoreProfile} from './terrain-art.js';
import {activeFarm,adjoiningFarm,fieldCrop} from './structure-layout.js';
import {populateStructures} from './world-buildings.js';
import {updateWallRearHealth} from './siege-art.js';
import {drawSpaceLaunch} from './space-launch.js';
import {TURN_LAUNCH_SECONDS} from './unit-sounds.js';
import {renderStrikeModels,resetStrikeModels,disposeStrikeModels} from './strike-models.js';
import {stageStrike,drawNuclearBlast,drawIgnition,NUKE_SECONDS} from './nuke-fx.js';

import {visibleRiverEdges} from '/river-network.mjs';
import {drawGeography} from './geography.js';
import {facilityBounds} from './facility-art.js';
import {resourceBounds,populateResources,resourceSceneryVisible} from './resource-art.js';
import {UNIT_RIGS,initialHeading,createJourney,sampleJourney,angleDelta,aircraftAltitude,hoverHeight} from './unit-animation.js';
import {sceneryClearance} from './world-clearance.js';
import {worldBounds,wholeWorldZoom,constrainCamera,boardView,boardPoint,boardCopies,boardExtents,boardCorners,projectBoard,cameraPan,canonicalColumn} from './world-camera.js';
import {drawAttack,attackTiming} from './unit-combat.js';
import {attackEvents,motorVehicle} from './company-models.js';
import {PaintedCombatAtlas,PAINTED_UNITS} from './painted-actions.js';
import {scheduleActions,spectatorActionDuration} from './action-schedule.js';
import {SpectatorMotion,continuousPoints,motionInViewport,pointAtStep} from './spectator-motion.js';
import {spatialMeshes,addSpatialMeshes} from './spatial-meshes.js';
import {WorldSprites} from './world-sprites.js';
import {structureShadowCasterKey} from './structure-shadow.js';
import {relightStats} from './sprite-relight.js';
import {WORLD_LIGHTING,bakeWorldLighting,worldLightingSteps,bindWorldLighting,smoothGroundNormals,lightingViewport,lightingPointInRegion} from './world-lighting.js';
import {terrainProfile,interiorRelief,foundationHeight,hasFoundation,monumentSite,reliefSteps,TERRAIN_TRIANGLES,TERRAIN_FANS,triangleDepthAt,wetlandSite,floodplain,calderaHeight,sanctuaryHeight,headlandHeight,edgeStencil,benchSurvey,benchHeight} from './terrain-relief.js';
// Idle poses retain their low cadence; active positions may refresh at the presentation ceiling.
const IDLE_FPS=12,ROUTE_FPS=8,IDLE_MIN_ZOOM=.35;
const HEX_SECTORS=Array.from({length:6},(_,i)=>{const a=(i*60-30)*Math.PI/180,b=(i*60+30)*Math.PI/180,ax=Math.cos(a)*R,az=Math.sin(a)*R,bx=Math.cos(b)*R,bz=Math.sin(b)*R;return [ax,az,bx,bz,ax*bz-bx*az];});
export {UNIT_SYMBOLS,unitGlyph,drawUnitBadge};

const palette={ocean:'#173e58',coast:'#459f9f',grass:'#8eaa56',plains:'#baa45d',desert:'#c8b077',tundra:'#839577',snow:'#dedfd3',mountain:'#8b9271'};
const random=n=>{const a=Math.sin(n*127.1+311.7)*43758.5453;return a-Math.floor(a);};
const COS=Math.sqrt(1-SY*SY);
const temporary=new THREE.Object3D();
const shade=new THREE.Color();
const cullFrustum=new THREE.Frustum(),cullMatrix=new THREE.Matrix4(),cullSphere=new THREE.Sphere(),cullBox=new THREE.Box3();
const key=(x,z)=>`${Math.round(x*100)},${Math.round(z*100)}`;
const pictureHeight=t=>terrainProfile(t).height;

// Direct-mapped samples bound both memory and eviction time during a march.
// The hash only picks a slot. Exact coordinates decide hits, even at seams.
const SURFACE_SLOTS=8192;
class SurfaceSamples{
  constructor(){
    this.coords=new Float64Array(3*SURFACE_SLOTS);
    this.clear();
  }
  clear(){
    this.coords.fill(NaN);
    this.fans=[];
  }
}
// Units shrink more slowly than the terrain when zooming out (Civ-style readability); unchanged at the default zoom.
// Sample the visible skyline on approach, so crossing a hex edge cannot
// teleport a rotorcraft from street level to the top of a building.
function rotorAltitude(r,t,ground,scale,hover){
  const base=Math.max(hover*scale,hover*.66*r.zoom),roofs=r.riverlands?.roofHeights;
  if(!roofs?.size||!t)return base;
  const period=r.wrapWorld?r.cameraBounds?.period:0;
  const surface=r.surfaceHeight(ground.x,ground.y);
  let lift=base;
  for(let i=-1;i<DIRECTIONS.length;i++){
    const d=DIRECTIONS[i],near=i<0?t:r.index.get(`${t.q+d[0]},${t.r+d[1]}`);
    const roof=near&&roofs.get(near.id);
    if(roof==null)continue;
    const target=(roof+5-surface)*.8*r.zoom;
    if(target<=lift)continue;
    const p=r.position(near);
    let dx=ground.x-p.x;
    if(period)dx-=Math.round(dx/period)*period;
    const dist=Math.hypot(dx,ground.y-p.y);
    const fade=THREE.MathUtils.smoothstep(dist,.65*R,1.45*R);
    lift=Math.max(lift,THREE.MathUtils.lerp(target,base,fade));
  }
  return lift;
}
const unitScaleAt=zoom=>1.29*Math.pow(Math.max(.01,zoom)/DEFAULT_ZOOM,.5);
export {MAP_FX_KEYS,MAP_FX_STORAGE};
const SHORE_WATER_SUBDIVISIONS=2;

// Keep the three flight-deck targets together. If the camera puts an
// escort's marker on one of them, move that marker, not the ship's hit mesh.
function clearDeckBadges(badges){
  for(let i=0;i<badges.length;i++){
    const anchor=badges[i];
    if(!anchor.onDeck)continue;
    for(let j=0;j<badges.length;j++){
      const entry=badges[j];
      if(entry.onDeck&&j<=i)continue;
      const dx=entry.x-anchor.x,dy=entry.y-anchor.y;
      if(dx*dx+dy*dy>=34*34)continue;
      const angle=Math.atan2(dy,dx);
      for(const turn of [0,1,-1,2,-2,3,-3,4]){
        const a=angle+turn*Math.PI/4,x=anchor.x+36*Math.cos(a),y=anchor.y+36*Math.sin(a);
        if(badges.some(b=>b!==entry&&(b.x-x)**2+(b.y-y)**2<34*34))continue;
        entry.x=x;entry.y=y;
        break;
      }
    }
  }
}

function release(group,renderer){
  for(const item of [...group.children]){
    if(item.children?.length)release(item,renderer);
    group.remove(item);item.dispose?.();item.geometry?.dispose();
    if(item.material)renderer.retireMaterial(item.material);
  }
}
function segments(points,color,opacity=1){
  const geometry=new THREE.BufferGeometry();geometry.setAttribute('position',new THREE.Float32BufferAttribute(points,3));
  return new THREE.LineSegments(geometry,new THREE.LineBasicMaterial({color,transparent:opacity<1,opacity}));
}
function instances(geometry,entries,material){
  if(!entries.length){geometry.dispose();material.dispose();return null;}
  const mesh=new THREE.InstancedMesh(geometry,material,entries.length);
  entries.forEach((entry,index)=>{temporary.position.set(...entry.position);temporary.scale.set(...(entry.scale||[1,1,1]));temporary.rotation.set(...(entry.rotation||[0,0,0]));temporary.updateMatrix();mesh.setMatrixAt(index,temporary.matrix);if(entry.color)mesh.setColorAt(index,shade.set(entry.color));});
  // These batches contain only movable instance records without picking
  // indices. Keep the full bounds even when rendering a visible prefix.
  mesh.userData.trimScenery=!!mesh.instanceColor;
  mesh.castShadow=true;mesh.receiveShadow=true;mesh.computeBoundingSphere();return mesh;
}

// Keep the chunk's full bounding sphere and all transforms, including on
// wrapped copies. Only upload if an instance enters the visible prefix.
function trimScenery(mesh,cam,halfWidth,halfHeight,r){
  const matrices=mesh.instanceMatrix,colors=mesh.instanceColor;
  const x=cam.x-mesh.matrixWorld.elements[12],a=matrices.array;
  let count=0,swapped=false;
  for(let i=0;i<matrices.count;i++){
    const j=i*16+12;
    const dx=a[j]-x,dz=a[j+2]-cam.y;
    const {c,s,rise,run}=r.viewAngle;
    const forward=s*dx+c*dz,scale=1-(forward*run+a[j+1]*rise)*r.zoom/r.focal;
    if(Math.abs(dx*c-dz*s)>halfWidth*scale||Math.abs(forward*rise-a[j+1]*run)>halfHeight*scale)continue;
    if(i!==count){
      for(const attr of [matrices,colors]){
        const data=attr.array,size=attr.itemSize;
        for(let k=0;k<size;k++){
          const from=i*size+k,to=count*size+k,temp=data[to];
          data[to]=data[from];data[from]=temp;
        }
      }
      swapped=true;
    }
    count++;
  }
  if(swapped)matrices.needsUpdate=colors.needsUpdate=true;
  const changed=swapped||mesh.count!==count;
  mesh.count=count;
  return changed;
}

function drawCitizen(r,c,label,p,z){
  const locked=label.worker==='unlock',swap=label.worker==='swap',active=locked||label.working;
  const radius=12*z,ink=locked?'#ffdb83':swap?'#e1cfad':active?'#9debd5':'#f1e4ca';
  r.landHits.push({x:p.x,y:p.y,hw:radius,hh:radius,tile:label.tile});
  c.save();c.translate(p.x,p.y);c.scale(z,z);
  c.fillStyle=locked?'#684523':active?'#145247':'rgba(26,31,33,.87)';
  c.strokeStyle=r.hovered===label.tile?'white':ink;c.lineWidth=1.4;
  c.beginPath();c.arc(0,0,12,0,Math.PI*2);c.fill();c.stroke();
  c.fillStyle=ink;c.strokeStyle=ink;c.lineWidth=1.7;
  if(locked){
    c.beginPath();c.arc(0,-2,3.4,Math.PI,2*Math.PI);c.lineTo(3.4,0);c.stroke();
    c.fillRect(-5,-1,10,7);c.fillRect(-4,-2,8,1);
  }else if(swap){
    for(let i=0;i<2;i++){
      c.beginPath();c.moveTo(-6,-2);c.lineTo(6,-2);c.lineTo(2,-6);c.stroke();c.rotate(Math.PI);
    }
  }else{
    c.beginPath();c.arc(0,-3.7,2.8,0,2*Math.PI);active?c.fill():c.stroke();
    c.beginPath();c.arc(0,6,5,Math.PI,2*Math.PI);active?c.fill():c.stroke();
  }
  if(!r.showYields&&r.zoom>=.95){
    const yields=r.yieldLabel(r.game.map.tiles[label.tile]);
    if(yields){
      c.font='bold 10px Georgia';c.lineJoin='round';c.lineWidth=3;c.strokeStyle='rgba(18,27,27,.91)';
      c.fillStyle='#fff0c2';c.strokeText(yields,0,20);c.fillText(yields,0,20);
    }
  }
  c.restore();
}
function drawLandPrice(r,c,label,p,z){
  if(label.worker)return drawCitizen(r,c,label,p,z);
  if(!r.landArt){
    const load=name=>{
      const image=new Image();
      image.onload=()=>{r.dirty=true;};
      image.src='/assets/ui/annals/'+name+'.webp';
      return image;
    };
    r.landArt={coin:load('ic-gold'),culture:load('orb-culture')};
  }
  const active=label.chosen||label.bridge||r.hovered===label.tile,route=label.via!==undefined;
  const badge=(value,dy,culture)=>{
    const icon=culture?r.landArt.culture:r.landArt.coin;
    const size=culture?15:17,ink=culture?'#e7b8ff':label.unaffordable?'#c7c2b6':active?'#fff4af':'#f3cd77';
    const h=culture?17:21;
    c.save();
    c.font=(culture?'600 11':'bold 13')+'px "Segoe UI",sans-serif';
    const w=c.measureText(value).width+size+12;
    const hw=w*z/2,hh=h*z/2,ay=p.y+dy*z;
    // A tall ridge can project centres of two separate rows onto one line.
    // Keep displaced price chips clickable and tied to their original plot.
    const offsets=culture&&dy?[0,-2*dy*z]:[0,-hh,hh,-2*hh-2,2*hh+2];
    const shift=offsets.find(d=>!r.landHits.some(b=>Math.abs(b.x-p.x)<hw+b.hw+1&&Math.abs(b.y-ay-d)<hh+b.hh+1))??0;
    const y=ay+shift;
    if(!culture&&Math.abs(shift)>hh){
      c.beginPath();c.moveTo(p.x,p.y);c.lineTo(p.x,y);c.strokeStyle=ink;c.lineWidth=1;c.stroke();
    }
    r.landHits.push({x:p.x,y,hw,hh,tile:label.tile,culture});
    c.translate(p.x,y);c.scale(z,z);
    // Prices stay readable and clickable. Frame the focused purchase, not every plot.
    if(culture||active){
      c.fillStyle=culture?'#402d50':'#553907';
      c.beginPath();c.roundRect(-w/2,-h/2,w,h,h/2);
      c.shadowColor='#20190780';c.shadowBlur=3;c.shadowOffsetY=1;c.fill();c.shadowColor='transparent';
      c.strokeStyle=ink;c.lineWidth=active?1.8:1;c.stroke();
    }else{
      c.lineJoin='round';c.strokeStyle='#201911';c.lineWidth=3.4;
      c.strokeText(value,size/2,.25);
    }
    if(route&&!culture&&!label.chosen){
      c.beginPath();c.moveTo(-w/2+4,h/2);c.lineTo(w/2-4,h/2);
      c.setLineDash([3,3]);c.strokeStyle=ink;c.lineWidth=1.5;c.stroke();
    }
    if(icon.naturalWidth)c.drawImage(icon,-w/2+4,-size/2,size,size);
    else{
      c.fillStyle=ink;c.beginPath();c.arc(-w/2+4+size/2,0,5,0,Math.PI*2);c.fill();
    }
    c.fillStyle=ink;c.fillText(value,size/2,.25);c.restore();
  };
  if(!label.growthOnly)badge(label.chosen?'Σ '+label.text:label.text,0,false);
  if(label.turns)badge(String(label.turns),label.growthOnly?0:20,true);
}

export class MapRenderer extends BaseRenderer{
  constructor(canvas,minimap,onSelect,onHover,{painted=false}={}){
    super(canvas,minimap,onSelect,onHover);
    this.painted=painted;
    this.treeClock={value:0};
    this.zoomLimit=5.2;
    this.cityTerritory=new Map();this.cityEdges=[];this.unitsById=new Map();this.movingUnits=[];
    this.groundCanvas=document.createElement('canvas');this.groundCanvas.id='terrain-3d';this.groundCanvas.setAttribute('aria-hidden','true');canvas.before(this.groundCanvas);
    try{
      this.gpu=new THREE.WebGLRenderer({canvas:this.groundCanvas,antialias:false,powerPreference:'high-performance'});
    }catch(error){
      super.dispose();this.groundCanvas.remove();throw error;
    }
    this.groundCanvas.addEventListener('webglcontextlost',e=>{e.preventDefault();this.contextLost=true;});
    this.groundCanvas.addEventListener('webglcontextrestored',()=>{this.contextLost=false;this.groundFrameKey=null;this.copyRevision=null;this.lightingBakeKey=null;this.dirty=true;if(this.game){this.buildTerrain();this.buildStructures();this.buildBorders();}});
    this.gpu.setPixelRatio(Math.min(devicePixelRatio||1,2));this.gpu.outputColorSpace=THREE.SRGBColorSpace;this.gpu.shadowMap.enabled=true;this.gpu.shadowMap.type=THREE.PCFSoftShadowMap;this.gpu.shadowMap.autoUpdate=false;
    this.gpu.toneMapping=THREE.ACESFilmicToneMapping;this.gpu.toneMappingExposure=WORLD_LIGHTING.exposure;this.contactPass=new ContactPass(this.gpu);
    this.scene=new THREE.Scene();this.softWaterMemory=true;this.chartCanvas=document.createElement('canvas');this.chartTexture=new THREE.CanvasTexture(this.chartCanvas);this.chartTexture.colorSpace=THREE.SRGBColorSpace;this.scene.background=this.chartTexture;
    this.camera=new THREE.PerspectiveCamera();
    this.setViewAngle();
    this.sky=new SkyCycle();
    this.skylight=new THREE.HemisphereLight(WORLD_LIGHTING.sky,WORLD_LIGHTING.bounce,WORLD_LIGHTING.skyIntensity);
    this.scene.add(this.skylight);
    this.sun=new THREE.DirectionalLight(WORLD_LIGHTING.sunColor,WORLD_LIGHTING.sunIntensity);this.sun.castShadow=true;this.sun.shadow.mapSize.set(2048,2048);
    this.scene.add(this.sun,this.sun.target);
    this.terrainGroup=new THREE.Group();this.structureGroup=new THREE.Group();this.borderGroup=new THREE.Group();this.resourceGroup=new THREE.Group();this.scene.add(this.terrainGroup,this.structureGroup,this.borderGroup,this.resourceGroup);
    this.worldSprites=new WorldSprites(this);this.unitShadows=new UnitGroundShadows(this,WORLD_LIGHTING.sun);this.groundMarksCanvas=document.createElement('canvas');
    this.riverlands=painted?null:new Riverlands(this);
    this.streetClearance=painted?null:new StreetClearance(this);
    this.civilians=new CivilianLayer(this);
    this.terrainTexture=new THREE.TextureLoader().load('/assets/terrain-materials.png',()=>{this.textureReady=true;this.dirty=true;});this.terrainTexture.colorSpace=THREE.SRGBColorSpace;this.terrainTexture.anisotropy=Math.min(8,this.gpu.capabilities.getMaxAnisotropy());
    this.biomeTexture=new THREE.TextureLoader().load('/assets/terrain-biomes-v2.png',()=>{this.biomeReady=true;this.dirty=true;});this.biomeTexture.colorSpace=THREE.SRGBColorSpace;this.biomeTexture.anisotropy=this.terrainTexture.anisotropy;
    this.facilityTexture=new THREE.TextureLoader().load('/assets/facility-atlas.png',()=>{this.facilityBounds=facilityBounds(this.facilityTexture.image);this.facilityReady=true;if(this.game)this.buildStructures();this.dirty=true;});this.facilityTexture.colorSpace=THREE.SRGBColorSpace;this.facilityTexture.anisotropy=Math.min(8,this.gpu.capabilities.getMaxAnisotropy());
    this.waterTexture=new THREE.TextureLoader().load('/assets/water-normal.jpg',()=>{this.waterReady=true;this.dirty=true;});this.waterTexture.wrapS=this.waterTexture.wrapT=THREE.RepeatWrapping;
    this.resourceTexture=new THREE.TextureLoader().load('/assets/resource-atlas.png',()=>{this.resourceBounds=resourceBounds(this.resourceTexture.image);this.resourceReady=true;if(this.game)this.buildResources();this.dirty=true;});this.resourceTexture.colorSpace=THREE.SRGBColorSpace;
    this.models=new ModelLibrary();
    if(painted)this.modelsReady=true;
    else this.models.load().then(()=>{this.modelsReady=true;if(this.game)this.buildStructures();this.dirty=true;});
    this.unitJourneys=new Map();this.unitFacings=new Map();this.unitTurns=new Map();this.spectatorMotion=new SpectatorMotion();
    this.combatSprites=new PaintedCombatAtlas();this.combatSprites.load(()=>{this.dirty=true;});
    this.mapFx=loadMapFx();this.mapLens='none';this.softCoast=localStorage.getItem('hex-civilizations-soft-coast')!=='off';this.unitGroundShadowTrial=this.mapFx.lighting===2;this.mapSurfaceLight=this.mapFx.lighting>0;this.structureLightingTrial=this.mapFx.lighting>0;this.structureShadowTrial=this.mapFx.lighting>0;this.colosseumFacadeTrial=this.mapFx.lighting>0;this.showGrid=false;this.showResources=true;this.setBorderStyle(localStorage.getItem('hex-civilizations-border-style')||'soft');this.effects=[];this.renderedFrames=0;this.resize();
  }
  dispose(){
    if(this.disposed)return;
    this.disposed=true;this.menuOpen=true;this.game=null;
    this.flushRetiredMaterials();
    super.dispose();
    clearTimeout(this.marksSettle);clearTimeout(this.wheelSettle);
    this.zoomLightingJob=null;this.lightingBake?.dispose();
    const disposed=new Set(),free=obj=>{
      if(!obj||disposed.has(obj))return;
      disposed.add(obj);obj.dispose?.();
    };
    const pass=this.contactPass;
    for(const scene of [this.scene,pass.scene,pass.pickScene])scene?.traverse(node=>{
      free(node.geometry);free(node.skeleton);
      if(node.isInstancedMesh)free(node);
      for(const m of Array.isArray(node.material)?node.material:[node.material]){
        if(m){free(m.map);free(m);}
      }
    });
    for(const target of [pass.target,pass.groundTarget,pass.groundColor,pass.groundCopy,pass.pickTarget,pass.groundTexture,pass.groundDepthMaterial,this.sun.shadow])free(target);
    for(const item of Object.values(this))if(item?.isTexture)free(item);
    this.staticLayers?.clear();this.worldCopies?.clear();
    for(const mat of this.civilians?.companies?.fadePrograms?.values()||[])mat.dispose();
    disposeStrikeModels(this);
    this.gpu.dispose();this.gpu.forceContextLoss();this.groundCanvas.remove();
  }
  resize(){
    super.resize();
    if(!this.gpu)return;
    const ratio=Math.min(this.dpr,Math.sqrt(8300000/Math.max(1,this.width*this.height)));
    this.gpu.setPixelRatio(ratio);this.gpu.setSize(this.width,this.height,false);
    const size=this.gpu.getDrawingBufferSize(new THREE.Vector2());
    this.contactPass?.resize(size.x,size.y);
    if(this.chartCanvas){
      const w=Math.min(2048,Math.max(1,this.width)),h=Math.max(1,Math.round(this.height*w/Math.max(1,this.width)));
      // WebGL2 canvas uploads reuse immutable storage. Reallocate it before
      // changing either dimension, including landscape-to-portrait resizes.
      if(this.chartCanvas.width!==w||this.chartCanvas.height!==h)this.chartTexture.dispose();
      this.chartCanvas.width=w;this.chartCanvas.height=h;
      this.drawChartBackdrop(this.chartCanvas.getContext('2d'),w,h);
      this.chartTexture.needsUpdate=true;
    }
    this.groundFrameKey=null;this.dirty=true;
  }
  setMapLens(lens){const next=['none','loyalty','opinion'].includes(lens)?lens:'none';if(this.mapLens===next)return;this.mapLens=next;this._lensInputKey=this.game?lensInputKey(this.game,next):'';this.groundMarksKey=null;this.markCameraDirty();}
  zoomAt(x,y,factor){
    const previous=this.zoom;
    super.zoomAt(x,y,factor);
    if(this.zoom===previous||!this.game)return;
    // Defer relighting, streaming and full-resolution ink until the wheel
    // rests. Measure from the last painted step, not a delayed DOM event.
    this.wheelZooming=true;
    this.zoomLightingPending=true;
    this.wheelPaintPending=true;
    this.scheduleWheelSettle();
  }
  scheduleWheelSettle(){
    clearTimeout(this.wheelSettle);
    this.wheelSettle=setTimeout(()=>{
      this.wheelZooming=false;this.wheelPaintPending=false;
      this.marksMovingUntil=0;
      this.markCameraDirty();
    },175);
  }
  applyMapFx(){const fx=this.mapFx;const set=m=>{if(!m?.userData)return;m.userData.fxWater=fx.water;m.userData.fxBlend=fx.blend;if(m.userData.waterFx)m.userData.waterFx.value=fx.water;if(m.userData.blendFx)m.userData.blendFx.value=fx.blend;};set(this.groundMaterial);this.terrainGroup.traverse(o=>{if(o.isMesh)set(o.material);});if(this.riverMesh?.material.uniforms.waterFx)this.riverMesh.material.uniforms.waterFx.value=fx.water;if(this._fxContact!==fx.contact){const replant=this._fxContact!==undefined&&this.game;this._fxContact=fx.contact;this.lightingBakeKey=null;if(replant){this.buildTerrain();return;}}this.dirty=true;}
  setCoastContinuity(enabled){
    this.coastContinuity=enabled===true;
    if(this.groundMaterial?.userData.coastContinuity)this.groundMaterial.userData.coastContinuity.value=Number(this.coastContinuity);
    this.dirty=true;
  }
  setSoftCoast(enabled){
    this.softCoast=enabled===true;
    if(this.groundMaterial?.userData.softCoast)this.groundMaterial.userData.softCoast.value=Number(this.softCoast);
    this.dirty=true;
  }
  setUnitGroundShadowTrial(enabled){this.unitGroundShadowTrial=enabled===true;this.dirty=true;}
  setMapSurfaceLight(enabled){
    if((enabled===true)===this.mapSurfaceLight)return;
    this.mapSurfaceLight=enabled===true;this.dirty=true;
    this.syncMapSurfaceLight();
  }
  syncMapSurfaceLight(){
    if(this.groundMaterial?.userData.mapSurfaceStrength)this.groundMaterial.userData.mapSurfaceStrength.value=Number(this.mapSurfaceLight);
    this.structureGroup?.traverse(object=>{const u=object.material?.userData;if(u?.mapSurfaceStrength)u.mapSurfaceStrength.value=this.mapSurfaceLight?u.mapSurfaceBase:0;});
  }
  setStructureLightingTrial(enabled){const next=enabled===true;if(next===this.structureLightingTrial)return;this.structureLightingTrial=next;if(this.game&&this.gpu)this.buildStructures();this.dirty=true;}
  setColosseumFacadeTrial(enabled){const next=enabled===true;if(next===!!this.colosseumFacadeTrial)return;this.colosseumFacadeTrial=next;this.dirty=true;}
  setStructureShadowTrial(enabled){const next=enabled===true;if(next===this.structureShadowTrial)return;this.structureShadowTrial=next;this.dirty=true;}
  waterRate(){return (this.mapFx?.water||0)>1&&this.zoom>=.9?24:12;}
  waterNearCamera(includeMeadow=false){
    const tiles=this.game.map.tiles,bounds=this.cameraBounds;
    if(!bounds)return true;
    const {x,y}=this.cam,zoom=this.zoom,width=this.width,height=this.height;
    const wrap=this.game.map.wrapX??this.wrapWorld;
    const {period}=bounds,key=[x,y,zoom,width,height,period,wrap,this.viewAngle?.key].join(':'),cached=this._wetView;
    if(cached?.tiles===tiles&&cached.key===key)return cached.wet||includeMeadow&&cached.meadow;
    const offset=this.renderOffset;
    let wet=false,meadow=false;
    // The water shader extends onto coastal land and the river mesh can
    // cross the screen edge. Use the padded viewport, not just visible centers.
    try{
      const copies=boardCopies(this,160);
      for(const copy of copies){
        this.renderOffset=copy*period;
        const view=this.viewportTiles(160);
        if(view.some(waterNearCameraTile)){wet=true;break;}
        meadow||=view.some(t=>!t.hidden&&(t.terrain==='grass'||t.terrain==='plains'||t.feature==='forest'||t.feature==='jungle'));
      }
    }finally{this.renderOffset=offset;}
    this._wetView={tiles,key,wet,meadow};return wet||includeMeadow&&meadow;
  }
  setMapFx(key,level,persist=true){
    if(!validEffect(key,level))return;
    const reshape=key==='water'&&(this.mapFx.water>0)!==(level>0);
    this.mapFx={...this.mapFx,[key]:level};
    if(persist)try{localStorage.setItem(MAP_FX_STORAGE,JSON.stringify(this.mapFx));}catch{}
    if(key==='detail'){this.unitFrame=true;return;}
    if(key==='daylight'||key==='weather'){
      // Setting dirty=true would invalidate every cached static HUD layer.
      this.groundFrameKey=null;this.waterFrame=true;
      return;
    }
    if(key==='lighting'){
      this.setMapSurfaceLight(level>0);
      this.setColosseumFacadeTrial(level>0);
      this.setStructureShadowTrial(level>0);
      this.setStructureLightingTrial(level>0);
      this.setUnitGroundShadowTrial(level===2);
      return;
    }
    if(reshape&&this.game){this.buildTerrain();return;}
    this.applyMapFx();
  }
  heightAt(t){return this.heights?.get(t.id)??pictureHeight(t);}
  surfaceHeight(x,z,knownTile){
    if(!this._surfaceCache?.coords)this._surfaceCache=new SurfaceSamples();
    const cache=this._surfaceCache,data=cache.coords;
    const hash=Math.imul(x*256,73856093)^Math.imul(z*256,19349663);
    const i=3*((hash^(hash>>>16))&(SURFACE_SLOTS-1));
    if(data[i]===x&&data[i+1]===z)return data[i+2];
    const tile=knownTile||this.tileAtWorld(x,z);if(!tile)return 0;
    const res=this.surfaceHeightOn(tile,x,z,cache.fans);
    data[i]=x;data[i+1]=z;data[i+2]=res;
    return res;
  }
  surfaceHeightOn(tile,x,z,fans){
    const p=this.position(tile);if(this.game.map.wrapX){const period=R*SQ*this.game.map.width;x-=Math.round((x-p.x)/period)*period;}const px=x-p.x,pz=z-p.y;
    let res;
    if(px===0&&pz===0)res=this.heightAt(tile);
    else{
      for(let i=0;i<6;i++){
        const [ax,az,bx,bz,det]=HEX_SECTORS[i],u=(px*bz-bx*pz)/det,v=(ax*pz-px*az)/det;
        if(u<-.0001||v<-.0001||u+v>1.0001)continue;
        // Memoize only probes from actors and shadows. Bulk terrain construction
        // samples the original surface directly, without populating the fan cache.
        const slot=tile.id*6+i;
        let fan=fans?.[slot];
        if(!fan){
          const a=this.cornerVertices.get(key(p.x+ax,p.y+az)),b=this.cornerVertices.get(key(p.x+bx,p.y+bz));
          if(!fans){res=this.triangleHeight(tile,p,a,b,Math.max(0,u),Math.max(0,v));break;}
          const n=reliefSteps(this.reliefProfiles?.get(tile.id));
          fan=fans[slot]={a,b,heights:n===1?null:new Float64Array((n+1)*(n+1)).fill(NaN)};
        }
        res=this.triangleHeight(tile,p,fan.a,fan.b,Math.max(0,u),Math.max(0,v),fan.heights);
        break;
      }
      if(res===undefined)res=this.heightAt(tile);
    }
    return res;
  }
  triangleHeight(tile,p,a,b,u,v,heights){
    const profile=this.reliefProfiles?.get(tile.id),n=reliefSteps(profile);
    if(n===1)return this.groundVertexHeight(tile,p,a,b,u,v,profile);
    const sample=(ii,jj)=>{
      const at=ii*(n+1)+jj;
      if(heights&&Number.isFinite(heights[at]))return heights[at];
      const y=this.groundVertexHeight(tile,p,a,b,ii/n,jj/n,profile);
      if(heights)heights[at]=y;
      return y;
    };
    const i=Math.min(n-1,Math.floor(u*n)),j=Math.min(n-1-i,Math.floor(v*n)),fu=u*n-i,fv=v*n-j;
    if(fu+fv<=1)return sample(i,j)*(1-fu-fv)+sample(i+1,j)*fu+sample(i,j+1)*fv;
    return sample(i+1,j+1)*(fu+fv-1)+sample(i+1,j)*(1-fv)+sample(i,j+1)*(1-fu);
  }
  groundVertexHeight(tile,p,a,b,u,v,profile=this.reliefProfiles?.get(tile.id)){
    const center=this.heightAt(tile);
    const d=u+v,edge=a.height*u+b.height*v,grade=edge-center*d;
    if(d>=1)return edge;
    if(!d)return center;
    const x=(a.x-p.x)*u+(b.x-p.x)*v,z=(a.z-p.y)*u+(b.z-p.y)*v;
    if(profile?.sanctuary)return sanctuaryHeight(profile,x,z,d,edge);
    if(profile?.volcano)return calderaHeight(profile,x,z,d,edge);
    if(profile?.terrace)return benchHeight(profile,x,z,d,edge);
    let y=center+grade+interiorRelief(profile,u,v,x,z,R);
    if(profile?.footing){
      const base=foundationHeight(y,center,d);
      // Farms lost their solid plinth. A small bench under the house
      // replaces it, with an untouched outer ring for the terraced verge.
      if(tile.improvement==='farm'&&d<.75)return center+(base-center)*.11;
      if(profile.monument&&d>.75)return base+(y-base)*.24;
      return base;
    }
    if(profile?.strand)y=headlandHeight(profile,x,z,d,(a.water?u:0)+(b.water?v:0),edge,y);
    if(profile?.sloped){
      // Round the top and the foot without flattening the saddle.
      y-=grade*(1-d)*(profile.rock?.49-.83*d:.69-.61*d);
      if(profile.cliff){
        const coast=(a.water?u:0)+(b.water?v:0);
        y=headlandHeight(profile,x,z,d,coast,edge,y);
      }
    }
    return y;
  }
  setViewAngle(yaw=0,pitch){
    const view=boardView(yaw,pitch);
    if(view.key===this.viewAngle?.key)return;
    this.viewAngle=view;
    this.targetCam=null;
    this.miniDrawKey=null;
    this.markCameraDirty();
    const needle=document.getElementById('north-needle');
    if(needle)needle.closest('.map-tools')?.style.setProperty('--north-bearing',Math.atan2(view.s,view.c*view.rise)+'rad');
  }
  project(x,z,h=0){return projectBoard(this,x,z,h);}
  screen(t){const p=this.position(t);return this.project(p.x+(this.renderOffset||0),p.y,this.heightAt(t));}
  projectGround(x,z){return this.project(x+(this.renderOffset||0),z,this.surfaceHeight(x,z));}
  world(x,y,h=0){return boardPoint(this,x,y,h);}
  viewCorners(){return boardCorners(this);}
  screenNear(tile,reference){
    if(!this.game.map.wrapX)return this.screen(tile);
    const p=this.position(tile),period=R*SQ*this.game.map.width;
    const near=this.world(reference.x,reference.y??this.height/2).x;
    return this.project(p.x+Math.round((near-p.x)/period)*period,p.y,this.heightAt(tile));
  }
  applyCameraBounds(){
    if(this.viewAngle)this.focal=Math.max(this.height*5.3,this.width*2.5,1150);
    this.cameraBounds=this.chartBounds||worldBounds(this.game.map,R);this.wrapWorld=this.game.map.wrapX??(this.game.visuals?.view===-1&&!this.game.map.tiles.some(t=>t.hidden||t.visible===false));
    this.minimumZoom=wholeWorldZoom(this.cameraBounds,this.width,this.height,SY);this.zoom=Math.max(this.minimumZoom,Math.min(this.zoomLimit??2.8,this.zoom));
    this.cam=constrainCamera(this.cam,this.zoom,this.width,this.height,this.cameraBounds,this.wrapWorld,SY,this.chartInsets);
    this.visibleCopies=boardCopies(this,2);
    this.extents=boardExtents(this);
  }
  syncFloodSurface(){
    if(this.floodTerrain===this.surfaceRevision&&(!this.floodMesh||this.floodMesh.parent===this.terrainGroup))return;
    this.floodTerrain=this.surfaceRevision;
    const old=this.floodMesh;
    if(!old&&!this.floodSites?.size)return;
    this.floodMesh=null;
    if(old?.parent===this.terrainGroup){
      this.terrainGroup.remove(old);
      old.geometry.dispose();
      this.retireMaterial(old.material);
    }
    if(this.floodSites?.size){
      this.floodMesh=floodSurface(this,this.floodSites,R);
      this.terrainGroup.add(this.floodMesh);
    }
    this.floodRevision=(this.floodRevision||0)+1;
  }
  syncWorldCopies(){
    const revision=[this.terrainRevision,this.structureRevision,this.resourceRevision,this.borderRevision,this.floodRevision].join(':');
    this.worldCopies??=new Map();
    for(const [cycle,root]of this.worldCopies)if(revision!==this.copyRevision||!this.visibleCopies.includes(cycle)){
      root.traverse(o=>{if(o.isInstancedMesh)o.dispose();});this.scene.remove(root);this.worldCopies.delete(cycle);
    }
    this.copyRevision=revision;
    for(const cycle of this.visibleCopies){
      if(!cycle)continue;
      if(!this.worldCopies.has(cycle)){
        this.streetClearance?.resetTrees();
        const root=new THREE.Group();
        root.position.x=cycle*this.cameraBounds.period;
        for(const group of [this.terrainGroup,this.structureGroup,this.resourceGroup])root.add(group.clone(true));
        this.scene.add(root);
        // Entering a seam doesn't bump the terrain revision. Culling needs
        // the translated world matrices before Three's first draw of the copy.
        root.updateMatrixWorld(true);
        this.worldCopies.set(cycle,root);this.gpu.shadowMap.needsUpdate=true;
      }
      const root=this.worldCopies.get(cycle);root.children[2].visible=this.showResources;
      // Replica meshes keep their own frustum result; the original may be off-screen.
      root.children[0].children.forEach((o,i)=>{if(this.terrainGroup.children[i]===this.gridMesh)o.visible=this.showGrid;});
    }
  }
  viewportTiles(padding=0){
    const bounds=boardExtents(this,150+padding),map=this.game.map,offset=this.renderOffset||0,result=[];
    const a={x:bounds.left,y:bounds.top},b={x:bounds.right,y:bounds.bottom};
    const lo=Math.max(0,Math.floor((a.y-90)/(R*1.5))-1),hi=Math.min(map.height-1,Math.ceil((b.y-90)/(R*1.5))+1);
    const left=Math.max(0,Math.floor((a.x-offset-75)/(R*SQ))-1),right=Math.min(map.width-1,Math.ceil((b.x-offset-75)/(R*SQ))+1);
    for(let row=lo;row<=hi;row++)for(let col=left;col<=right;col++)result.push(map.tiles[row*map.width+col]);return result;
  }
  inView(tile,padding=100){return super.inView(tile,padding+(this.staticPaintingPad||0));}
  setBorderStyle(style){super.setBorderStyle(style);}
  // Three releases a linked program when its last material is disposed.
  // Let replacement meshes acquire it on their first draw. Only retain
  // materials already used by the GPU, even across many hidden updates.
  retireMaterial(material){
    if(Array.isArray(material)){for(const m of material)this.retireMaterial(m);return;}
    if(!this.gpu.properties?.has(material)){material.dispose();return;}
    (this.retiredMaterials??=new Set()).add(material);
  }
  flushRetiredMaterials(){
    const retired=this.retiredMaterials;
    if(!retired?.size)return;
    this.scene.traverse(({material})=>{
      if(Array.isArray(material)){for(const m of material)retired.delete(m);}
      else if(material)retired.delete(material);
    });
    for(const m of retired)m.dispose();
    retired.clear();
  }
  buildResources(){this.riverlands?.resources.clear();release(this.resourceGroup,this);populateResources(this);this.resourceRevision=(this.resourceRevision||0)+1;this.dirty=true;}
  pick(x,y){
    if(!this.game)return null;
    // The landing emblem straddles the near edge of its destination hex.
    if(this.targetZone?.orders===this.orders&&['rebase','air'].includes(this.targetZone?.kind)){
      const radius=10*Math.max(.7,Math.min(1.35,this.zoom));
      for(const o of this.orders){
        if(o.type!=='rebase'||this.targetZone.kind==='air'&&o.tile!==this.hovered)continue;
        const t=this.game.map.tiles[o.tile],saved=this.renderOffset;
        try{
          const period=R*SQ*this.game.map.width;
          this.renderOffset=this.wrapWorld?Math.round((this.world(x,y).x-this.position(t).x)/period)*period:0;
          const front=this.airBaseAnchor(this.rangeCorners(t));
          if(Math.hypot(front.x-x,front.y-y)<=radius)return t;
        }finally{this.renderOffset=saved;}
      }
    }
    if(this.placementLabels?.[0]?.buyTile&&this.landLabels===this.placementLabels){
      const hit=this.landHits.find(b=>Math.abs(b.x-x)<=b.hw&&Math.abs(b.y-y)<=b.hh);
      if(hit)return hit.culture?null:this.game.map.tiles[hit.tile];
    }
    const w=this.world(x,y),r=(w.y-90)/(R*1.5),q=(w.x-75)/(R*SQ)-r/2,map=this.game.map;
    let rx=Math.round(q),rz=Math.round(r),ry=Math.round(-q-r);const dx=Math.abs(rx-q),dy=Math.abs(ry+q+r),dz=Math.abs(rz-r);if(dx>dy&&dx>dz)rx=-ry-rz;else if(dz>dy)rz=-rx-ry;
    const rawCol=rx+Math.floor(rz/2),col=this.wrapWorld?canonicalColumn(rawCol,map.width):rawCol;
    const guess=rz>=0&&rz<map.height&&col>=0&&col<map.width?map.tiles[rz*map.width+col]:null;
    if(!this.cornerVertices)return guess;
    // An elevated silhouette projects north of the flat lookup, including at the map edge.
    // Test only nearby hexes, but use exactly the visible triangles and nearest camera depth.
    const anchorRow=Math.max(0,Math.min(map.height-1,rz)),anchorCol=Math.max(0,Math.min(map.width-1,col)),anchor=guess??map.tiles[anchorRow*map.width+anchorCol];
    // Shear every candidate onto the horizontal plane along this exact ray.
    // Barycentric tests stay linear even for a perspective view. The highest
    // intersection is nearest to the camera, including across the world seam.
    const one=this.world(x,y,1),sx=one.x-w.x,sz=one.y-w.y;
    const period=this.wrapWorld?R*SQ*map.width:0,visited=new Set();
    let best=null,depth=-Infinity;
    const span=Math.ceil(80*Math.hypot(sx,sz)/(R*1.5))+2;
    for(let dq=-span;dq<=span;dq++)for(let dr=-span;dr<=span;dr++){
      const tile=this.index.get(`${anchor.q+dq},${anchor.r+dr}`);
      if(!tile||tile.hidden||visited.has(tile.id))continue;
      visited.add(tile.id);
      const p=this.position(tile),offset=period?Math.round((w.x-p.x)/period)*period:0,xx=p.x+offset;
      if(Math.abs(xx-w.x)>R+90*Math.abs(sx)||Math.abs(p.y-w.y)>R+90*Math.abs(sz))continue;
      const profile=this.reliefProfiles?.get(tile.id),height=this.heightAt(tile);
      const corners=HEX_SECTORS.map(([ax,az])=>this.cornerVertices.get(key(p.x+ax,p.y+az)));
      const pad=(profile?.amplitude??0)*1.3;
      const lo=Math.min(height,...corners.map(c=>c.height))-pad,hi=Math.max(height,...corners.map(c=>c.height),profile?.cliff?21:0)+pad;
      if(hi<depth||xx<w.x+Math.min(sx*lo,sx*hi)-R||xx>w.x+Math.max(sx*lo,sx*hi)+R||
         p.y<w.y+Math.min(sz*lo,sz*hi)-R||p.y>w.y+Math.max(sz*lo,sz*hi)+R)continue;
      const triangles=TERRAIN_TRIANGLES[reliefSteps(profile)];
      for(let i=0;i<6;i++){
        const a=corners[i],b=corners[(i+1)%6],samples=new Map();
        const project=([u,v])=>{
          const id=u*17+v;
          let pt=samples.get(id);if(pt)return pt;
          const h=this.groundVertexHeight(tile,p,a,b,u,v,profile);
          pt=[xx+(a.x-p.x)*u+(b.x-p.x)*v-h*sx,p.y+(a.z-p.y)*u+(b.z-p.y)*v-h*sz,h];
          samples.set(id,pt);return pt;
        };
        for(const cell of triangles){
          const candidate=triangleDepthAt(w.x,w.y,project(cell[0]),project(cell[1]),project(cell[2]));
          if(candidate>depth){depth=candidate;best=tile;}
        }
      }
    }
    return best??guess;
  }
  hitUnit(x,y,duringOrders=false,options=null){
    if(this.orders.length&&!duringOrders)return null;
    const tolerance=.000002;
    let depth;
    const checkDepth=hit=>{
      if(!Number.isFinite(hit.worldDepth))return true;
      if(options?.asyncDepth){
        depth=depth===undefined?this.contactPass.requestDepthAt(x/this.width,1-y/this.height,this.gpuFrames||0,options.onDepthReady):depth;
        return depth===undefined||depth+tolerance>=hit.worldDepth;
      }
      depth??=this.contactPass.depthAt(x/this.width,1-y/this.height);
      return depth+tolerance>=hit.worldDepth;
    };
    for(const hit of [...this.unitHits].reverse()){
      if(x<hit.x||x>hit.x+hit.width||y<hit.y||y>hit.y+hit.height)continue;
      if(hit.kind==='label')return hit.unit;
      if(hit.model){
        const worldDepth=civilianDepth(this,hit.model,x,y);
        if(!Number.isFinite(worldDepth))continue;
        if(checkDepth({worldDepth})||matchesCivilianEdge(this,hit.model,x,y,depth,tolerance,worldDepth))return hit.unit;
        continue;
      }
      if(hit.kind==='badge'||hit.kind==='promotion'||hit.kind==='shadow'){
        const dx=(x-hit.x-hit.width/2)/(hit.width/2),dy=(y-hit.y-hit.height/2)/(hit.height/2);
        if(dx*dx+dy*dy<=1&&checkDepth(hit))return hit.unit;
        continue;
      }
      if(!hit.art)continue;
      const art=hit.art,angle=-art.rotation,dx=x-art.anchor.x,dy=y-art.anchor.y,ry=dx*Math.sin(angle)+dy*Math.cos(angle),rx=(dx*Math.cos(angle)-dy*Math.sin(angle)-art.shear*ry)/art.scaleX;
      const fx=(rx-art.left)/art.size,fy=(ry-art.top)/art.size;if(fx<0||fx>=1||fy<0||fy>=1)continue;
      const n=art.frame.resolution;if(art.frame.alpha[Math.floor(fy*n)*n+Math.floor(fx*n)]>35&&checkDepth(hit))return hit.unit;
    }
    return null;
  }
  // Both native turns and realtime observers see the whole world. Defer
  // off-camera changes until the padded viewport actually needs them.
  get observerView(){
    const clock=this.simulationClock;
    return !!(clock?.autonomous||clock?.realtime)&&this.game?.visuals?.view===-1;
  }
  updateTerrain(changedTiles,oldTiles,oldDepths){
    // Classify local changes for player views too. Only observers may defer
    // offscreen work. Flush their backlog before changing perspectives.
    if(!changedTiles||!oldTiles||!this.cornerVertices||(!this.observerView&&this.pendingTerrainTiles?.size)){
      const deferred=this.pendingTerrainTiles;
      if(changedTiles&&deferred?.size)changedTiles=[...new Set([...changedTiles,...deferred.keys()])];
      deferred?.clear();
      this.buildTerrain(changedTiles);
      return;
    }
    this.pendingTerrainTiles??=new Map();
    for(const id of changedTiles){
      const tile=this.game.map.tiles[id],old=oldTiles[id];
      // A foundation changes the interior of its hex. Coasts, relief, and
      // monument aprons can also change the corners shared by other tiles.
      const shared=tile.hidden!==old.hidden||tile.terrain!==old.terrain||tile.hill!==old.hill||tile.feature!==old.feature||
        tile.river!==old.river||(tile.district?.item==='harbor')!==(old.district?.item==='harbor')||
        tile.variant!==old.variant||tile.naturalWonder!==old.naturalWonder||monumentSite(tile)||monumentSite(old)||
        !!this.reliefProfiles.get(id)?.volcano!==this.volcanoes.has(id)||
        String(tile.riverEdges??'')!==String(old.riverEdges??'')||
        oldDepths?.get(id)!==this.waterDepths.get(id);
      const surface=activeFarm(tile)!==activeFarm(old)||fieldCrop(tile)!==fieldCrop(old)||tile.tunnel!==old.tunnel||!!tile.district!==!!old.district||floodplain(tile)!==floodplain(old)||
        (tile.terrain==='grass'||tile.terrain==='plains')&&
          !!this.reliefProfiles.get(id)?.marsh!==wetlandSite(tile,DIRECTIONS.map(([q,s])=>this.index.get(`${tile.q+q},${tile.r+s}`)))||
        (tile.terrain==='desert'||this.reliefProfiles.get(id)?.sloped)&&hasFoundation(tile)!==hasFoundation(old)||
        isWater(tile)&&(tile.resource!==old.resource||tile.visible!==old.visible||resourceSceneryVisible(tile)!==resourceSceneryVisible(old));
      this.pendingTerrainTiles.set(id,Math.max(shared?2:surface?1:0,this.pendingTerrainTiles.get(id)||0));
    }
    this.flushVisibleTerrain();
  }
  flushVisibleTerrain(){
    const pending=this.pendingTerrainTiles;
    if(!pending?.size)return;
    const period=this.game.map.wrapX?R*SQ*this.game.map.width:0;
    const doAll=!this.observerView,changed=[],surfaceScopes=new Map();let scope=0;
    const bounds=boardExtents(this,150);
    const halfWidth=Math.max(this.cam.x-bounds.left,bounds.right-this.cam.x)+R*5;
    const halfHeight=Math.max(this.cam.y-bounds.top,bounds.bottom-this.cam.y)+R*6;
    for(const [id,changesSurface] of pending){
      const {x,y}=this.position(this.game.map.tiles[id]),dx=x-this.cam.x;
      const localX=period?dx-Math.round(dx/period)*period:dx;
      if(!doAll&&(Math.abs(localX)>halfWidth||Math.abs(y-this.cam.y)>halfHeight))continue;
      changed.push(id);surfaceScopes.set(id,changesSurface);
      scope=Math.max(scope,changesSurface);pending.delete(id);
    }
    if(changed.length)this.buildTerrain(changed,scope===0,scope===1,surfaceScopes);
    return scope>0;
  }
  buildTerrain(changedTiles=null,sceneryOnly=false,localSurface=false,surfaceScopes=null){
    if(!changedTiles)this.pendingTerrainTiles?.clear();
    if(!sceneryOnly)this._surfaceCache?.clear();
    this.base={width:R*SQ*(this.game.map.width+.8)+150,height:R*1.5*(this.game.map.height+1)+160};
    if(!this.gpu)return;
    const network=sceneryOnly||localSurface?null:visibleRiverEdges(this.game.map);
    const riverKey=network?.edges.map(e=>`${e.a}/${e.b}:${+network.vertices.get(e.a).water}${+network.vertices.get(e.b).water}`).join('|'),riversChanged=!!network&&riverKey!==this.riverNetworkKey;
    if(network)this.riverNetworkKey=riverKey;
    let chunks=null,groundChunks=null;
    const tileChunks=(t,padding=R,width=960,depth=720,offset=0)=>{
      const p=this.position(t),keys=[],cx=p.x+offset;
      for(let x=Math.floor((cx-padding)/width);x<=Math.floor((cx+padding)/width);x++)
        for(let z=Math.floor((p.y-padding)/depth);z<=Math.floor((p.y+padding)/depth);z++)keys.push(x+':'+z);
      return keys;
    };
    // Use smaller batches for the ground alone. Keep woodland and river
    // instancing coarse so an overview does not multiply their draw calls.
    const groundKeys=(t,padding=R,offset=0)=>tileChunks(t,padding,480,360,offset);
    if(changedTiles?.length&&this.cornerVertices){
      chunks=new Set();
      for(const id of changedTiles){const t=this.game.map.tiles[id];for(let dq=-3;dq<=3;dq++)for(let dr=-3;dr<=3;dr++){const near=this.index.get(`${t.q+dq},${t.r+dr}`);if(near)for(const key of tileChunks(near))chunks.add(key);}}
      groundChunks=new Set();
      if(!sceneryOnly)for(const id of changedTiles){
        // A single change to shared corners should not enlarge the ground
        // rebuild around unrelated roads, buildings or decorations.
        const scope=surfaceScopes?.get(id)??(localSurface?1:2);
        if(!scope)continue;
        const t=this.game.map.tiles[id],radius=scope===1?1:3;
        for(let dq=-radius;dq<=radius;dq++)for(let dr=-radius;dr<=radius;dr++){
          const near=this.index.get(`${t.q+dq},${t.r+dr}`);
          if(near)for(const key of groundKeys(near))groundChunks.add(key);
        }
      }
      const removed=[];
      for(const mesh of [...this.terrainGroup.children]){
        const key=mesh.userData.spatialChunk;
        const replace=mesh.name==='terrain-ground'?groundChunks.has(key):
          mesh.name==='river-channel-and-banks'?riversChanged:chunks.has(key)&&(!sceneryOnly||mesh.isInstancedMesh||mesh.userData.landform);
        if(replace){this.terrainGroup.remove(mesh);removed.push(mesh);}
      }
      const retainedGeometry=new Set(),retainedMaterial=new Set([this.groundMaterial]);this.terrainGroup.traverse(mesh=>{if(mesh.geometry)retainedGeometry.add(mesh.geometry);if(mesh.material)retainedMaterial.add(mesh.material);});
      for(const mesh of removed){mesh.dispose?.();if(!retainedGeometry.has(mesh.geometry))mesh.geometry?.dispose();if(mesh.material&&!retainedMaterial.has(mesh.material))this.retireMaterial(mesh.material);}
    }else release(this.terrainGroup,this);
    const tiles=this.game.map.tiles;
    let vertices,climateDetails,shore;
    const completeProfile=(t,p,near,profile)=>{
      const {height}=profile;
      if(this.volcanoes?.has(t.id)&&profile.rock){
        profile.volcano=true;
        profile.shoulder=height*.52;
      }
      if(!t.hidden&&reliefSteps(profile)===1){
        const wet=isWater(t),fine=this.mapFx?.water>0;
        if(wet&&shore.distanceAt(p.x,p.y,true)<R*2)profile.shoreSteps=fine?4:SHORE_WATER_SUBDIVISIONS;
        else if(!wet&&fine&&shore.distanceAt(p.x,p.y,false)>-R*1.15)profile.shoreSteps=3;
      }
      if(wetlandSite(t,near)){
        const angle=random(t.id*53+8)*Math.PI;
        profile.marsh={angle,x:p.x+5*Math.sin(angle*4),z:p.y+4*Math.cos(angle*3)};
      }
    };
    if(localSurface){
      vertices=this.cornerVertices;climateDetails=this.climateDetails;shore=this.shore;
      for(const id of changedTiles){
        const t=tiles[id],p=this.position(t),near=DIRECTIONS.map(([dq,dr])=>this.index.get(`${t.q+dq},${t.r+dr}`));
        const profile=terrainProfile(t,near,this.game.map.wrapX?this.game.map.width:0);
        completeProfile(t,p,near,profile);
        this.reliefProfiles.set(id,profile);
      }
      this.surfaceRevision=(this.surfaceRevision||0)+1;
    }else if(!sceneryOnly){
      this.heights=new Map();this.reliefProfiles=new Map();
      climateDetails=new Map();
      vertices=new Map();shore=shoreProfile(tiles,this.index,t=>this.position(t),R,this.game.map.wrapX?R*SQ*this.game.map.width:0);const seamGroups=[],aprons=[];this.shoreStats={edges:shore.edges,channels:shore.channelSegments,beaches:true,wetSand:true};this.materialTileCounts=Object.fromEntries(TERRAIN_MATERIALS.map(name=>[name,0]));
      for(const t of tiles){const p=this.position(t),near=DIRECTIONS.map(([dq,dr])=>this.index.get(`${t.q+dq},${t.r+dr}`)),profile=terrainProfile(t,near,this.game.map.wrapX?this.game.map.width:0),detail=surfaceDetail(t,near,this.game.map.height),{height}=profile,color=new THREE.Color(t.hidden?'#30484b':palette[t.terrain]);
        completeProfile(t,p,near,profile);
        const weights=surfaceWeights(t);weights.forEach((weight,i)=>{if(weight>.001)this.materialTileCounts[TERRAIN_MATERIALS[i]]++;});
        this.heights.set(t.id,height);this.reliefProfiles.set(t.id,profile);climateDetails.set(t.id,detail);
        if(profile.monument&&profile.footing)aprons.push({p,height});
        for(let i=0;i<6;i++){const angle=(i*60-30)*Math.PI/180,x=p.x+Math.cos(angle)*R,z=p.y+Math.sin(angle)*R,k=key(x,z);let vertex=vertices.get(k);if(!vertex){vertex={x,z,height:0,color:new THREE.Color(0,0,0),weights:[0,0,0,0,0,0],detail:[0,0,0,0],count:0,water:false,waterDepth:0,waterCount:0,bank:0,landCount:0};vertices.set(k,vertex);}vertex.height+=profile.shoulder;vertex.color.add(color);for(let j=0;j<6;j++)vertex.weights[j]+=weights[j];detail.forEach((value,j)=>vertex.detail[j]+=value);vertex.count++;vertex.water||=isWater(t);if(!t.hidden&&!isWater(t)){vertex.bank+=profile.bank;vertex.landCount++;}if(!t.hidden&&isWater(t)){vertex.waterDepth+=this.waterDepths.get(t.id)??1;vertex.waterCount++;}}
      }
      if(this.game.map.wrapX){
        const period=R*SQ*this.game.map.width,left=75-R*SQ/2,seams=new Map();
        for(const v of vertices.values()){
          if(v.x>left+R*2&&v.x<left+period-R*2)continue;
          const x=left+((v.x-left)%period+period)%period,k=key(x,v.z);if(!seams.has(k))seams.set(k,[]);seams.get(k).push(v);
        }
        for(const group of seams.values())if(group.length>1){
          seamGroups.push(group);
          const sum={height:0,color:new THREE.Color(0,0,0),weights:[0,0,0,0,0,0],detail:[0,0,0,0],count:0,water:false,waterDepth:0,waterCount:0,bank:0,landCount:0};
          for(const v of group){sum.height+=v.height;sum.color.add(v.color);sum.count+=v.count;sum.water||=v.water;sum.waterDepth+=v.waterDepth;sum.waterCount+=v.waterCount;sum.bank+=v.bank;sum.landCount+=v.landCount;v.weights.forEach((n,i)=>sum.weights[i]+=n);v.detail.forEach((n,i)=>sum.detail[i]+=n);}
          for(const v of group)Object.assign(v,{...sum,color:sum.color.clone(),weights:[...sum.weights],detail:[...sum.detail]});
        }
      }
      for(const vertex of vertices.values()){vertex.bank=vertex.landCount?vertex.bank/vertex.landCount:0;vertex.height=vertex.water?0:vertex.height/vertex.count;vertex.color.multiplyScalar(1/vertex.count);vertex.weights=vertex.weights.map(weight=>weight/vertex.count);vertex.detail=vertex.detail.map(value=>value/vertex.count);}
      // Let the uphill neighbour share the cut. Otherwise the final ring
      // behind a wide foundation folds up into a sheer hexagonal wall.
      for(const {p,height} of aprons)for(const [x,z] of HEX_SECTORS){
        const v=vertices.get(key(p.x+x,p.y+z));
        v.height=Math.min(v.height,height+1.93);
      }
      // The topology also contains non-river corners; only carve the chosen channels.
      const riverCorners=new Set(network.edges.flatMap(edge=>[edge.a,edge.b]));
      for(const id of riverCorners){const node=network.vertices.get(id),v=vertices.get(key(node.x*R+75,node.z*R+90));if(v&&!v.water)v.height=Math.max(.35,v.height-2.2);}
      for(const group of seamGroups){const height=Math.min(...group.map(v=>v.height));for(const v of group)v.height=height;}
      this.cornerVertices=vertices;this.shore=shore;this.climateDetails=climateDetails;
      this.cornerRevision=(this.cornerRevision||0)+1;
      this.surfaceRevision=(this.surfaceRevision||0)+1;
    }
    if(!chunks||!this.lightingCasters)this.lightingCasters={trees:new Map()};
    const affected=chunks?tiles.filter(t=>tileChunks(t).some(key=>chunks.has(key))):tiles;
    // Include both ends of the chart in partial seam rebuilds. Otherwise a
    // wrapped neighbour could lose its clearance until the next full rebuild.
    const clearance=sceneryClearance(this,chunks&&!this.game.map.wrapX?
      tiles.filter(t=>tileChunks(t,235).some(key=>chunks.has(key))):tiles);
    const rivers=[];
    if(!sceneryOnly){
      // Shared normals need the opposite edge of a wrapping map even when
      // only one side is replaced. Generate those neighbors in world space.
      const period=this.game.map.wrapX?R*SQ*this.game.map.width:0;
      const touches=(t,offset)=>groundKeys(t,2*R,offset).some(k=>groundChunks.has(k));
      const groundTiles=groundChunks?tiles.filter(t=>touches(t,0)||
        period&&(t.col<2&&touches(t,period)||t.col>=this.game.map.width-2&&touches(t,-period))):tiles;
      // Allocate the final attributes once. A twelve-ring vent would otherwise
      // duplicate its triangle soup into a second set of growable JS arrays.
      const steps=profile=>profile.shoreSteps??reliefSteps(profile);
      let count=0,indexCount=0;
      for(const t of groundTiles)if(!t.hidden){
        const n=steps(this.reliefProfiles.get(t.id));
        count+=TERRAIN_FANS[n].count;
        indexCount+=18*n*n;
      }
      const geometry=new THREE.BufferGeometry(),joins=[];
      const indices=new Uint32Array(indexCount);
      geometry.setIndex(new THREE.BufferAttribute(indices,1));
      let writeIndex=0;
      const attribute=(name,size,ArrayType=Float32Array)=>{
        const array=new ArrayType(size*count);
        geometry.setAttribute(name,new THREE.BufferAttribute(array,size));
        return array;
      };
      const positions=attribute('position',3),colors=attribute('color',3);
      const surfaceA=attribute('surfaceA',3),surfaceB=attribute('surfaceB',3);
      const surfaceLight=attribute('surfaceLight',1),details=attribute('surfaceDetail',4);
      const waterData=attribute('waterData',3),fishData=attribute('fishData',3);
      const shoreDistance=attribute('shoreDistance',1),rounded=attribute('roundedShoreDistance',1);
      const passage=attribute('shorePassage',1),tileIds=attribute('tileId',1,Uint16Array);
      let cursor=0;
      const addVertex=(x,y,z,color,weights,light,water,fish,id,detail,coast,soft,channel)=>{
        const i=cursor++,k=i*3;
        positions[k]=x;positions[k+1]=y;positions[k+2]=z;
        color.toArray(colors,k);
        for(let j=0;j<3;j++){surfaceA[k+j]=weights[j];surfaceB[k+j]=weights[j+3];}
        tileIds[i]=id;surfaceLight[i]=light;
        details.set(detail,i*4);waterData.set(water,k);fishData.set(fish,k);
        shoreDistance[i]=coast;rounded[i]=soft;passage[i]=channel;
      };
      for(const t of groundTiles){
        if(t.hidden)continue;
        const p=this.position(t),profile=this.reliefProfiles.get(t.id),isWaterTile=isWater(t);
        const light=t.visible===false&&!isWaterTile?.88:1,color=new THREE.Color(palette[t.terrain]).multiplyScalar(light);
        const weights=surfaceWeights(t),water=[isWaterTile?1:0,this.waterDepths.get(t.id)??1];
        const fish=[p.x,p.y,resourceImprovement(t)==='fishery'&&resourceSceneryVisible(t)?1:0];
        // Land shares the water-only scenery channel: negative encodes which
        // edges open onto another known field. Never inspect hidden crops.
        if(profile.volcano)fish[2]=80;
        else if(profile.marsh){fish[0]=profile.marsh.x;fish[1]=profile.marsh.z;fish[2]=2+profile.marsh.angle;}
        else if(floodplain(t)){
          fish[2]=8+t.riverEdges.reduce((bits,i)=>bits|(1<<i),0);
        }
        if(activeFarm(t)){
          fish[2]=-1-fieldCrop(t)*.1;
          for(let i=0;i<6;i++){
            const n=adjoiningFarm(this.index,t,i);
            if(n&&fieldCrop(n)===fieldCrop(t))fish[2]-=1<<i;
          }
        }
        // Corner-only shoreline interpolation paints sand across narrow water bridges.
        // Sample shared edge midpoints near known shores; keep distant water inexpensive.
        const n=steps(profile),fan=TERRAIN_FANS[n],base=cursor,centerDetail=climateDetails.get(t.id);
        for(let i=0;i<6;i++){
          const [ax,az,bx,bz]=HEX_SECTORS[i];
          const a=vertices.get(key(p.x+ax,p.y+az)),b=vertices.get(key(p.x+bx,p.y+bz));
          const point=([u,v])=>{
            const w=1-u-v,x=p.x*w+a.x*u+b.x*v,z=p.y*w+a.z*u+b.z*v;
            const c=color.clone().multiplyScalar(w).add(a.color.clone().multiplyScalar(u*light)).add(b.color.clone().multiplyScalar(v*light));
            const ww=isWaterTile?weights:weights.map((value,j)=>value*w+a.weights[j]*u+b.weights[j]*v);
            const dd=isWaterTile?centerDetail:centerDetail.map((value,j)=>value*w+a.detail[j]*u+b.detail[j]*v);
            const depth=water[1]*w+(a.waterCount?a.waterDepth/a.waterCount:water[1])*u+(b.waterCount?b.waterDepth/b.waterCount:water[1])*v;
            const landUse=profile.terrace?benchSurvey(profile.terrace,x-p.x,z-p.y):fish;
            // Triangles share each stencil point. Sample its coastline once.
            // Interpolate the same bank on both sides of a shared waterline.
            const bank=(profile.bank||0)*w+a.bank*u+b.bank*v;
            return [x,this.groundVertexHeight(t,p,a,b,u,v,profile),z,c,ww,light,[water[0],depth,bank],landUse,t.id,dd,
              shore.distanceAt(x,z,isWaterTile),shore.roundedAt(x,z,isWaterTile),isWaterTile?shore.passageAt(x,z):0];
          };
          if(n>1&&!isWaterTile){
            const [dq,dr]=DIRECTIONS[(6-i)%6],near=this.index.get(`${t.q+dq},${t.r+dr}`);
            if(near&&!near.hidden&&!isWater(near)){
              const other=this.reliefProfiles.get(near.id);
              const stencil=edgeStencil(n,steps(other));
              if(stencil.length)joins.push([writeIndex,stencil]);
            }
          }
          if(!i)addVertex(...point([0,0]));
          for(const uv of fan.samples)addVertex(...point(uv));
          for(const index of fan.indices[i])indices[writeIndex++]=base+index;
        }
      }
      smoothGroundNormals(geometry,this.game.map.wrapX?this.game.map.width:0,joins);
      const material=chunks?this.groundMaterial:groundMaterial(this.terrainTexture,this.waterTexture,this.biomeTexture,this.mapSurfaceLight,this.soilTexture??=soilReliefTexture());
      const ground=new THREE.Mesh(geometry,material);ground.receiveShadow=true;ground.name='terrain-ground';
      for(const mesh of spatialMeshes(ground,480,360)){if(!groundChunks||groundChunks.has(mesh.userData.spatialChunk))this.terrainGroup.add(mesh);else mesh.geometry.dispose();}
      this.groundMaterial=material;material.userData.softCoast.value=Number(this.softCoast);material.userData.coastContinuity.value=Number(this.coastContinuity!==false);material.userData.softCoastWrap.value.set(75-R*SQ*.5,this.game.map.wrapX?R*SQ*this.game.map.width:0);this.indexFogRanges();
    }
    const add=(shape,entries,lod)=>{
      if(!entries.length){shape.dispose();lod.mid?.dispose();return;}
      const buckets=new Map(),material=new THREE.MeshStandardMaterial({color:'#ffffff',roughness:1,vertexColors:!!shape.attributes.color,flatShading:false});
      if(lod.herbs||shape.userData.canopy){
        material.customProgramCacheKey=()=>lod.bloom?'meadow-flowers':lod.herbs?'river-verge':'woodland-canopy';
        if(lod.herbs)material.side=THREE.DoubleSide;
        material.onBeforeCompile=shader=>{
          shader.uniforms.gustTime=this.treeClock;
          shader.uniforms.meadowFx=this.groundMaterial.userData.meadowFx;
          shader.uniforms.windPeriod={value:this.game.map.wrapX?R*SQ*this.game.map.width:0};
          shader.vertexShader=meadowWind+'uniform float gustTime,windPeriod;uniform vec2 meadowFx;\n'+shader.vertexShader.replace('#include <begin_vertex>',`
            #include <begin_vertex>
            vec3 root=instanceMatrix[3].xyz;
            float wave=meadowFx.x*meadowWind(root.xz,gustTime,windPeriod);
            float flutter=meadowFx.x*sin(root.y*2.+root.z*.53+gustTime*3.74)*smoothstep(0.,.75,gustTime);
            // Rotate the common breeze back into each plant's local axes.
            vec2 breeze=vec2(.93,.36);
            vec2 lean=vec2(dot(normalize(instanceMatrix[0].xz),breeze),dot(normalize(instanceMatrix[2].xz),breeze));
            ${lod.herbs?`
              float tip=max(0.,position.y);
              transformed.xz+=lean*tip*(.32*wave+.076*flutter);
              transformed.y-=.067*tip*wave*wave;
            `:`
              float tip=smoothstep(.01,1.,position.y);
              transformed.xz+=lean*tip*(.072*wave+.012*flutter);
              vColor.rgb*=1.+tip*(vec3(.14,.19,.07)+.13*wave);
            `}
          `);
          if(lod.bloom)shader.vertexShader=shader.vertexShader.replace('#include <color_vertex>',
            '#include <color_vertex>\n if(color.b<1.)vColor.rgb=color.rgb;');
          if(lod.herbs)shader.fragmentShader=shader.fragmentShader.replace('#include <normal_fragment_begin>',
            '#include <normal_fragment_begin>\n normal*=faceDirection;');
        };
      }
      for(const e of entries){
        const k=Math.floor(e.position[0]/960)+':'+Math.floor(e.position[2]/720);
        if(chunks&&!chunks.has(k))continue;
        if(!buckets.has(k))buckets.set(k,[]);buckets.get(k).push(e);
      }
      if(!buckets.size){shape.dispose();lod.mid?.dispose();material.dispose();return;}
      for(const [key,chunk]of buckets){
        const mesh=instances(shape,chunk,material);
        if(lod.herbs)mesh.castShadow=false;
        if(lod.treePivot!==undefined)mesh.userData.treePivot=lod.treePivot;
        if(lod.trunks)mesh.userData.stems=[...new Set(chunk.map(e=>e.species))];
        mesh.userData.spatialChunk=key;mesh.userData.minZoom=lod.near;this.terrainGroup.add(mesh);
        if(!lod.mid)continue;
        const mid=instances(lod.mid,chunk,material);
        if(lod.treePivot!==undefined)mid.userData.treePivot=lod.treePivot;
        mid.userData.spatialChunk=key;mid.userData.minZoom=.65;mid.userData.maxZoom=lod.near;this.terrainGroup.add(mid);
        const subset=chunk.filter((e,i)=>e.distant??i%4===0);
        if(subset.length){
          const distant=instances(lod.mid,subset,material);
          distant.castShadow=false;distant.userData.spatialChunk=key;distant.userData.maxZoom=.65;this.terrainGroup.add(distant);
        }
      }
    };
    if(!sceneryOnly&&(!chunks||riversChanged)){
      const mouths=new Set(),sources=[];
      this.namedReaches=[];
      for(const edge of network.edges){
        const a=network.vertices.get(edge.a),b=network.vertices.get(edge.b),va=vertices.get(key(a.x*R+75,a.z*R+90)),vb=vertices.get(key(b.x*R+75,b.z*R+90));
        if(!va||!vb)continue;
        rivers.push(va.x,va.height,va.z,vb.x,vb.height,vb.z);
        sources.push(edge.tiles.map(({tile,dir})=>tile.id*6+dir));
        if(a.water)mouths.add(key(va.x,va.z));
        if(b.water)mouths.add(key(vb.x,vb.z));
      }
      const contact=createRiverContactIndex(this.game.map.wrapX?R*SQ*this.game.map.width:0);
      this.riverContact=contact.query;
      if(riversChanged)this.riverContactRevision=(this.riverContactRevision||0)+1;
      this.riverMesh=waterways(rivers,()=>0,this.waterTexture,{mouthAt:(x,z)=>mouths.has(key(x,z)),contact,sky:this.sky?.state,
        onReach:(edge,samples)=>this.namedReaches.push({edges:sources[edge],samples:samples.filter((_,i)=>i%2===0)}),
        outlet:(x,z)=>{
          // The softened coastline may recede past the nominal hex corner.
          // Only extend towards the known water cell touching that corner.
          for(let i=0;i<6;i++){
            const a=(i+.5)*Math.PI/3,dx=Math.cos(a),dz=Math.sin(a);
            const t=this.tileAtWorld(x+dx*R,z+dz*R);
            if(!t||t.hidden||!isWater(t))continue;
            const p=this.position(t),period=this.game.map.width*R*SQ;
            let u=p.x-x;
            if(this.game.map.wrapX)u-=Math.round(u/period)*period;
            if(Math.abs(Math.hypot(u,p.y-z)-R)<.01)return {x:x+u*.64,z:z+(p.y-z)*.64};
          }
        }});
      this.riverStats=this.riverMesh.userData;
      for(const mesh of spatialMeshes(this.riverMesh)){
        drapeRiver(mesh,this,R);
        this.terrainGroup.add(mesh);
      }
    }else if(!sceneryOnly)for(const mesh of this.terrainGroup.children)if(mesh.name==='river-channel-and-banks'&&chunks.has(mesh.userData.spatialChunk)){
      drapeRiver(mesh,this,R);
    }

    const landmarks=[],relief=new Map(),tints=new Map();
    for(const t of affected){
      if(!showLandform(t))continue;
      const p=this.position(t);
      if(t.feature!=='oasis'){
        const key=Math.floor(p.x/960)+':'+Math.floor(p.y/720);
        if(chunks&&!chunks.has(key))continue;
        const heights=new Map(),water=isWater(t);
        // Keep opaque shelves and translucent steam in separate chunk batches.
        reliefFacets(t,(a,b,c)=>{
          const translucent=a[4]<1||b[4]<1||c[4]<1,id=key+(translucent?(water?'w':'v'):'s');
          if(!relief.has(id))relief.set(id,{key,translucent,water,xyz:[],rgb:[]});
          const {xyz,rgb}=relief.get(id);
          for(const point of [a,b,c]){
            const [dx,h,dz,col,alpha]=point,x=p.x+dx,z=p.y+dz;
            if(!water&&!heights.has(point))heights.set(point,this.surfaceHeightOn(t,x,z));
            xyz.push(x,(water?0:heights.get(point))+h,z);
            if(!tints.has(col))tints.set(col,new THREE.Color(col));
            const tint=tints.get(col);rgb.push(tint.r,tint.g,tint.b);
            if(translucent)rgb.push(alpha);
          }
        });
        continue;
      }
      landformPieces(t,(dx,dz,h,w,d,v,color,yaw=0,tilt=0)=>{
        const x=p.x+dx,z=p.y+dz,y=isWater(t)?0:this.surfaceHeightOn(t,x,z);
        landmarks.push({position:[x,y+h,z],scale:[w,v,d],rotation:[0,yaw,tilt],color});
      });
    }
    for(const {key,translucent,water,xyz,rgb} of relief.values()){
      const geo=new THREE.BufferGeometry();
      geo.setAttribute('position',new THREE.Float32BufferAttribute(xyz,3));
      geo.setAttribute('color',new THREE.Float32BufferAttribute(rgb,translucent?4:3));
      const mat=new THREE.MeshBasicMaterial({vertexColors:true,side:THREE.DoubleSide,transparent:translucent,depthWrite:!translucent});
      mat.forceSinglePass=true;
      const mesh=new THREE.Mesh(geo,mat);mesh.name=translucent?(water?'reef-shelf':'thermal-steam'):'coastal-and-thermal-relief';
      mesh.userData={spatialChunk:key,minZoom:translucent&&!water?.95:.52,landform:true};
      this.terrainGroup.add(mesh);
    }
    if(landmarks.length)add(new THREE.DodecahedronGeometry(1),landmarks,{near:.65});
    const {trunks,leaves,jungle}=plantWoodland(this,affected,clearance,random);
    add(new THREE.CylinderGeometry(.59,1,1,5),trunks,{near:1.25,trunks:true,treePivot:.18/.45});
    add(this.riverlands?.canopy('forest',pineGeometry)??pineGeometry(),leaves,{treePivot:crownPivot.forest,near:TREE_ZOOM,mid:pineGeometry(6)});
    add(this.riverlands?.canopy('jungle',leafGeometry)??leafGeometry(),jungle,{treePivot:crownPivot.jungle,near:TREE_ZOOM,mid:leafGeometry()});

    // Position reeds against the final curved channel, not the nominal hex
    // boundary. Stay within the host plot so no clump crosses a fog seam.
    const herbs=[],flowers=[],scree=[];
    if(this.mapFx?.contact>0)for(const t of affected){
      if(t.hidden||t.cityId!=null||t.cityState!=null||t.district||t.construction||t.village||t.improvement||t.naturalWonder||
        t.resource||t.fort||t.depot||t.camp||t.ruin||t.archaeology)continue;
      const p=this.position(t),seed=t.id*89,profile=this.reliefProfiles.get(t.id);
      if(!t.road&&!t.tunnel&&(profile.bank>.36||profile.strand&&random(seed)>.55||profile.volcano||profile.rock&&random(seed)>.74)){
        // Talus fans break the edge of the bluff in small groups. Set the
        // centre below the sampled face, including the smallest pebbles.
        for(let j=0;j<6;j++){
          const [q,s]=DIRECTIONS[j],near=this.index.get(`${t.q+q},${t.r+s}`);
          const k=seed+31*j;
          if(!near||near.hidden||near.terrain==='mountain'||random(k+81)<.31)continue;
          const shore=isWater(near);
          if(profile.strand&&!shore)continue;
          if(profile.bank>.36&&!shore&&!profile.volcano)continue;
          const a=-j*Math.PI/3,dx=Math.cos(a),dz=Math.sin(a),scatter=17*random(k)-8.5;
          const size=(shore?2.1+1.6*profile.bank:1.71)+random(k+1);
          for(let i=0;i<4;i++){
            const r=size*(i===0?1:.24+.46*random(k+i+2));
            const radial=(shore?29.7:23.5)+(random(k+i+8)-.5)*(shore?4:6);
            const offset=scatter+i*2.33*(i%2?1:-1);
            const x=p.x+dx*radial-dz*offset,z=p.y+dz*radial+dx*offset;
            const ground=this.surfaceHeightOn(t,x,z);
            if((!shore&&ground<.6)||this.riverContact?.(x,z,0,0,7)||!clearance.treeAllowed(x,z,ground,r,.82))continue;
            if(shore){
              // Anchor the boulder below sea level even on a steep sampled
              // triangle. A wide, low foot avoids stones stuck to mid-air.
              const h=r*(.55+.48*random(k+23+i));
              const palette=['#817568','#756e65','#ad9981','#958573'];
              scree.push({position:[x,Math.min(h*.26,ground*.2),z],scale:[r*.88,h,r*1.26],
                rotation:[.12,-a+random(k+i+15)*.44,.11],color:palette[(j+i)%4]});
              continue;
            }
            const color=profile.volcano?['#827069','#625650']:['#91877c','#ada28d'];
            scree.push({position:[x,ground-r*.39,z],scale:[r*1.24,r*.87,r],rotation:[.27,k+i,.18],color:color[i%2]});
          }
        }
      }
      // A few weathered ledges at the shoulders of bare hills. They share
      // the shoreline scree batches and never reach a road or a tile centre.
      if(t.hill&&!t.feature&&!t.road&&!t.tunnel&&!t.riverEdges?.length&&
        ['grass','plains','desert','tundra'].includes(t.terrain)&&random(seed+84)<.62){
        const a=(Math.floor(random(seed+71)*6)+.5)*Math.PI/3;
        const dx=Math.cos(a),dz=Math.sin(a),radius=13+random(seed+70)*8;
        const ochre=t.terrain==='desert'||t.terrain==='plains';
        for(let i=0;i<5;i++){
          const shift=(i-2)*2.31,reach=radius+random(seed+31+i)*2.3;
          const x=p.x+dx*reach-dz*shift,z=p.y+dz*reach+dx*shift;
          const y=this.surfaceHeightOn(t,x,z);
          if(y<3.4)continue;
          const size=(2.8-.76*Math.abs(i-2))*(.59+.61*random(seed+23+i));
          scree.push({position:[x,y-.25*size,z],scale:[size*.74,size*.72,size*1.27],
            rotation:[.12,-a+random(seed+61+i)*.42,.22],
            color:ochre?(i%2?'#b48c5d':'#c2aa7e'):(i%2?'#918776':'#888671')});
        }
      }
      if(!['grass','plains','desert'].includes(t.terrain))continue;
      const fen=profile.marsh;
      const tuft=(x,z,size,h,yaw,color,bloom=false)=>{
        if(Math.hypot(x-p.x,z-p.y)>28)return;
        const y=this.surfaceHeightOn(t,x,z);
        if(y<1.48)return;
        if(profile.sloped&&Math.abs(y-this.surfaceHeightOn(t,x+size,z+size))>.65)return;
        const cluster=bloom?flowers:herbs;
        cluster.push({position:[x,y-.09,z],scale:[size,h,size],rotation:[0,yaw,0],color});
      };
      if(profile.strand&&!t.road&&t.terrain!=='desert'){
        for(let j=0;j<6;j++){
          const [q,s]=DIRECTIONS[j],near=this.index.get(`${t.q+q},${t.r+s}`);
          if(!near||near.hidden||!isWater(near))continue;
          const k=seed+61*j,a=-j*Math.PI/3,dx=Math.cos(a),dz=Math.sin(a);
          const band=16*random(k+22)-8;
          for(let i=0;i<6;i++){
            const reach=17+5*random(k+31+i),shift=band+(i-2)*1.65;
            tuft(p.x+dx*reach-dz*shift,p.y+dz*reach+dx*shift,1.1+random(k+53+i),1.3+random(k+i)*1.7,
              a+random(k+i),['#b4a458','#879246','#a49a54'][i%3]);
          }
        }
      }
      if(fen){
        const dx=Math.cos(fen.angle),dz=Math.sin(fen.angle);
        for(let i=0;i<15;i++){
          const a=fen.angle+Math.floor(i/4)*2.4+random(seed+i)*1.08,band=.82+random(seed+i+66)*.45;
          const u=Math.cos(a)*16.8*band,v=Math.sin(a)*8.5*band+Math.sin(u*.23+fen.angle)*3.2;
          const x=fen.x+dx*u-dz*v,z=fen.z+dz*u+dx*v;
          if(this.riverContact?.(x,z,0,0,6))continue;
          const size=.98+random(seed+i+91)*.62;
          tuft(x,z,size,size*(.92+random(seed+41+i)*.91),a,['#83a862','#99b563','#87b673','#b7be68','#dabe72'][i%5]);
        }
      }
      if(!fen&&!t.feature&&t.terrain!=='desert'){
        // Offset a short windrow from the road spokes. One large tussock
        // shelters several small shoots rather than evenly spaced rosettes.
        const green=t.terrain==='grass',lush=this.mapFx.contact>1&&!t.road&&!t.tunnel;
        const clumps=Math.floor((lush?3.65:2.7)*random(seed+74));
        for(let i=0;i<clumps;i++){
          const k=seed+37*i,a=lush?random(k)*Math.PI*2:(Math.floor(random(k)*6)+.5)*Math.PI/3;
          const radius=lush?10+random(k+10)*13:15+random(k+10)*7,dx=Math.cos(a),dz=Math.sin(a);
          const count=(lush?3:2)+Math.floor((lush?6:4)*random(k+14));
          const flowering=lush&&i===0&&random(k+63)<(green?.48:.3);
          const species=random(k+65);
          const petals=green?(species<.48?'#fff5d2':species<.78?'#ffcc36':'#aba2ff'):(species<.63?'#ff5c33':'#fff5cc');
          for(let j=0;j<count;j++){
            const spread=(j-(count-1)*.5)*(lush?2.95:2.4),reach=radius+(lush?
              (random(k+23+j)-.5)*7+.045*spread*spread:random(k+23+j)*3);
            const x=p.x+dx*reach-dz*spread,z=p.y+dz*reach+dx*spread;
            if(lush&&t.riverEdges?.length&&this.riverContact?.(x,z,0,0,6))continue;
            const size=((lush?1.52:1.2)-.21*Math.abs(spread/2.4))*((lush?.59:.8)+(lush?.79:.49)*random(k+33+j));
            const dry=random(k+18+j);
            const bloom=flowering&&dry<.73;
            const leaf=green?(dry<.28?'#d2db68':dry<.7?'#96c852':'#649944'):(dry<.45?'#caa855':'#ebc669');
            tuft(x,z,size,size*(1.08+dry*.85),a+dry*2.7,bloom?petals:leaf,bloom);
          }
        }
      }
      for(const dir of t.riverEdges||[]){
        const a=-dir*Math.PI/3,dx=Math.cos(a),dz=Math.sin(a);
        for(const i of [-1,0,1]){
          const side=i*7+5*(random(seed+dir*21+i)-.5);
          const x=p.x+dx*29-dz*side,z=p.y+dz*29+dx*side;
          const reach=this.riverContact?.(x,z,-dz,dx,9);
          if(!reach)continue;
          // A few low cobbles at the wetted edge. Use the tangent of the
          // finished channel and keep the approaches of bridges unobstructed.
          if(i&&!t.road&&random(seed+dir*17+i)>.78&&reach.halfWidth>3){
            const sign=Math.sign(dx*reach.tz-dz*reach.tx);
            for(let k=0;k<4;k++){
              const shift=1.53*k-2.3,radius=.49+.91*random(seed+i*21+k);
              const inset=sign*reach.halfWidth*(.64+.22*random(seed+31+k));
              const u=reach.x+reach.tx*shift-reach.tz*inset,v=reach.z+reach.tz*shift+reach.tx*inset;
              if(this.tileAtWorld(u,v)?.id!==t.id)continue;
              const y=this.surfaceHeightOn(t,u,v);
              scree.push({position:[u,y+.04,v],scale:[radius*1.27,radius*.69,radius],
                rotation:[.19,seed+k,.08],color:k%2?'#907c5f':'#ae9f7f'});
            }
          }
          const setback=reach.halfWidth+1.9+random(seed+side)*1.64;
          const u=reach.x-dx*setback,v=reach.z-dz*setback;
          if(this.tileAtWorld(u,v)?.id!==t.id)continue;
          tuft(u,v,.95+.35*random(seed+side),1.12+random(seed-side)*.8,-a+side,'#94b374');
        }
      }
    }
    if(herbs.length)add(vergeGeometry(),herbs,{near:1.14,herbs:true});
    if(flowers.length)add(vergeGeometry(true),flowers,{near:1.14,herbs:true,bloom:true});
    if(scree.length)add(screeGeometry(),scree,{near:1.39});
    this.terrainBuildStats={partial:!!chunks,sceneryOnly,replacedChunks:chunks?.size??null,tiles:affected.length};
    this.gpu.shadowMap.needsUpdate=true;this.terrainRevision=(this.terrainRevision||0)+1;this.applyMapFx();this.buildResources();
  }
  // Clock and transient animation updates repaint units; authoritative state still invalidates static layers.
  setSimulationState(session){
    const mode=session.mode==='turns',time=session.time??this.game?.realtime?.time??0,rate=session.rate||1,running=!!session.running,prev=this.simulationClock;
    const now=performance.now()/1000,autonomous=mode&&session.autonomous===true,presentationPaused=autonomous&&session.presentationPaused===true;
    const presentationTime=mode&&this.turnPresentation&&prev?prev.presentationTime+(prev.presentationPaused?0:(now-prev.received)*(prev.autonomous?prev.rate:1)):now;
    const changed=this.turnPresentation!==mode||!prev||prev.time!==time||prev.rate!==rate||prev.running!==running||prev.presentationPaused!==presentationPaused;
    if(prev&&prev.autonomous!==autonomous)this.clearMovementPresentation();
    this.spectatorMotion.setPaused(presentationPaused);
    this.roundInterrupted=!!session.roundInterrupted;
    this.turnPresentation=mode;this.simulationClock={time,rate,running,received:now,realtime:session.mode==='realtime',autonomous,presentationPaused,presentationTime,world:session.world};
    if(changed||running)this.unitFrame=true;
  }
  indexFogRanges(){
    this.fogRanges=new Map();
    for(const mesh of this.terrainGroup.children){
      const ids=mesh.geometry?.getAttribute('tileId');if(!ids)continue;
      if(!mesh.geometry.hasAttribute('storm'))mesh.geometry.setAttribute('storm',new THREE.Int8BufferAttribute(ids.count*4,4));
      for(let start=0;start<ids.count;){const id=ids.getX(start);let end=start+1;while(end<ids.count&&ids.getX(end)===id)end++;
        if(!this.fogRanges.has(id))this.fogRanges.set(id,[]);this.fogRanges.get(id).push({mesh,start,end});start=end;
      }
    }
  }
  updateFog(previous){
    if(!previous)return;let changed=false;
    for(const tile of this.game.map.tiles){
      if((tile.visible===false)===(previous[tile.id]?.visible===false))continue;
      changed=true;
      // Water memory is a smooth chart overlay, not a tile-wide material tint.
      if(isWater(tile))continue;
      const brightness=tile.visible===false?.88:1;
      for(const {mesh,start,end}of this.fogRanges.get(tile.id)||[]){
        const color=mesh.geometry.getAttribute('color'),light=mesh.geometry.getAttribute('surfaceLight');
        for(let i=start;i<end;i++){const ratio=brightness/light.getX(i);color.setXYZ(i,color.getX(i)*ratio,color.getY(i)*ratio,color.getZ(i)*ratio);light.setX(i,brightness);}
        color.addUpdateRange(start*3,(end-start)*3);light.addUpdateRange(start,end-start);color.needsUpdate=light.needsUpdate=true;
      }
    }
    if(changed){this.fogRevision=(this.fogRevision||0)+1;this.groundFrameKey=null;this.dirty=true;}
  }
  get actionTime(){
    const clock=this.simulationClock,now=performance.now()/1000;
    if(this.turnPresentation)return clock?clock.presentationTime+(clock.presentationPaused?0:(now-clock.received)*(clock.autonomous?clock.rate:1)):now;
    if(!this.game?.realtime)return this.time;
    if(!clock)return this.game.realtime.time;
    const raw=clock.time+(clock.running?Math.max(0,Math.min(.3,now-clock.received))*clock.rate:0);
    if(!clock.running){this._rtClockMax=raw;return raw;}
    if(this._rtClockMax===undefined||raw<this._rtClockMax-1.5||raw>this._rtClockMax+2)this._rtClockMax=raw;
    else if(raw>this._rtClockMax)this._rtClockMax=raw;
    return this._rtClockMax;
  }
  setLiveSpectatorSuspended(value){
    if(!!this.liveSpectatorSuspended===value)return;
    this.liveSpectatorSuspended=value;
    if(value&&this.simulationClock?.autonomous){
      this.spectatorMotion.clear();this.lastSpectatorFrame=undefined;
      this.effects=[];this.unitTurns.clear();this.spectatorActionEnd=0;this.unitFrame=true;
    }
  }
  clearMovementPresentation(expectedView){
    if(expectedView!==undefined){this.waitingMovementView=expectedView;this.worldSprites.clear?.('dynamic');this.civilians.begin();}
    this.spectatorMotion.clear();this.unitJourneys.clear();this.unitTurns.clear();this.unitFacings.clear();
    this.effects=[];this.villageNotices=[];this.spectatorActionEnd=0;this.visualKey=null;this.visualSequence=0;this._rtClockMax=undefined;
    this.setMovementReplay(null);this.unitFrame=true;
  }
  movementContext(game){
    const period=game.map.wrapX?R*SQ*game.map.width:0,
      camera={...this.cam,width:this.width,height:this.height,zoom:this.zoom,sy:SY,period};
    return {period,rate:this.simulationClock?.rate||1,point:id=>this.position(game.map.tiles[id]),adjacent:(a,b)=>dist(a,b,game.map)===1,
      isAir:type=>UNITS[type]?.domain==='air',
      visible:points=>motionInViewport(points,camera)||points.some(point=>{
        const x=point.x+(period?Math.round((this.cam.x-point.x)/period)*period:0),p=this.project(x,point.y);
        return p.x>=-36&&p.x<=this.width+36&&p.y>=-36&&p.y<=this.height+36;
      }),heading:id=>this.unitFacings.get(id),
      finish:(id,heading)=>this.unitFacings.set(id,heading),paused:!!this.simulationClock?.presentationPaused,
      priority:(id,p)=>{
        if(this.selected?.type==='unit'&&this.selected.id===id)return -20;
        let dx=p.x-camera.x;if(period)dx-=Math.round(dx/period)*period;
        return Math.hypot(dx*camera.zoom/Math.max(1,camera.width/2),
          (p.y-camera.y)*camera.zoom*SY/Math.max(1,camera.height/2));
      }};
  }
  setMovementReplay(replay){
    if(!replay&&!this.movementReplay)return;
    this.movementReplay=replay;this.unitFrame=true;
  }
  drawMovementReplay(c){
    const replay=this.movementReplay,map=this.game.map;
    if(!replay||replay.path.length<2||replay.path.some(id=>!map.tiles[id]||map.tiles[id].hidden))return;
    const period=map.wrapX?R*SQ*map.width:0,points=continuousPoints(replay.path,id=>this.position(map.tiles[id]),period);
    const pose=pointAtStep(points,replay.progress),offset=period?Math.round((this.cam.x-pose.x)/period)*period:0;
    const marker=this.projectGround(pose.x+offset,pose.y),xy=points.map(p=>this.projectGround(p.x+offset,p.y));
    c.save();c.strokeStyle='#f5d88e';c.fillStyle='#18302de6';c.lineWidth=2;c.setLineDash([5,5]);c.beginPath();
    for(const [i,p]of xy.entries())(i?c.lineTo:c.moveTo).call(c,p.x,p.y);
    c.stroke();c.setLineDash([]);
    for(const p of xy){c.beginPath();c.arc(p.x,p.y,4,0,Math.PI*2);c.fill();c.stroke();}
    if(marker.x>=-40&&marker.x<=this.width+40&&marker.y>=-40&&marker.y<=this.height+40){
      if(UNIT_SYMBOLS[replay.type])drawUnitBadge(c,replay.type,marker.x,marker.y-12,replay.color||'#c0a65d',{scale:.75,active:true,ready:true});
      c.font='600 12px sans-serif';c.textAlign='center';c.lineWidth=3;c.strokeStyle='#192e29';c.fillStyle='#ffdf94';
      const label=localizedText('回放')+' '+(Math.floor(replay.progress)+1)+'/'+replay.path.length;
      c.strokeText(label,marker.x,marker.y+25);c.fillText(label,marker.x,marker.y+25);
    }
    c.restore();
  }
  actionInViewport(game,event){
    const ids=[event.actor.tile,event.from,event.target?.tile,...(event.path||[])];
    const period=game.map.wrapX?R*SQ*game.map.width:0;
    return ids.some(id=>{
      const tile=game.map.tiles[id];
      if(!tile||tile.hidden)return false;
      const {x,y}=this.position(tile),dx=x-this.cam.x;
      const localX=period?dx-Math.round(dx/period)*period:dx;
      const q=this.project(this.cam.x+localX,y);
      return q.x>-100&&q.x<this.width+100&&q.y>-160&&q.y<this.height+160;
    });
  }
  setState(game){

    const previousGame=this.game,oldTiles=previousGame?.map.tiles;
    const isNew=this.game?.id!==game.id||this.game?.map.wrapX!==game.map.wrapX;
    let tilesChanged=this.game?.id!==game.id||oldTiles!==game.map.tiles;
    const journal=game.visuals;if(journal?.view===this.waitingMovementView)this.waitingMovementView=undefined;
    const journalKey=JSON.stringify([game.id,this.simulationClock?.world,journal?.epoch,journal?.view]);
    const sequence=journal?.sequence||0;
    const reset=this.visualKey!==journalKey||sequence<this.visualSequence||sequence-this.visualSequence>1024;
    const isRealtime=!!(game.realtime&&game.settings?.playMode!=='turns'),spectator=this.simulationClock?.autonomous===true&&!isRealtime;
    // Advance the journal cursor even when the map was not being watched.
    // Offscreen records remain available to explicit historical replay.
    const skipSpectatorPlayback=spectator&&(this.liveSpectatorSuspended||document.hidden);
    const pending=reset||skipSpectatorPlayback?[]:(journal?.events||[]).filter(e=>e.id>this.visualSequence&&e.kind!=='site');
    // Keep reward notices on the UI clock, outside the combat/movement queue.
    for(let i=pending.length-1;i>=0;i--)if(pending[i].kind==='village'){
      const [e]=pending.splice(i,1);
      if(!document.hidden&&!this.menuOpen&&journal.view===e.actor.owner){
        this.villageNotices.unshift({...e,started:performance.now()});
        this.villageNotices.length=Math.min(6,this.villageNotices.length);
      }
    }
    // A newly seen casualty can disappear before the lazy living sheet is loaded.

    const previous=new Map((this.game?.units||[]).map(u=>[u.id,u])),now=game.realtime||this.turnPresentation?this.actionTime:performance.now()/1000,poses=new Map();
    const returned=new Set(game.units.filter(u=>previous.has(u.id)&&(u.returnSequence||0)!==(previous.get(u.id).returnSequence||0)).map(u=>u.id));
    for(const id of returned){this.unitJourneys.delete(id);this.unitTurns.delete(id);}
    for(let i=pending.length-1;i>=0;i--)if(returned.has(pending[i].actor.id)&&pending[i].kind==='move')pending.splice(i,1);
    // Transient journals are absent after load. Resume currently active poses
    // from persisted activity without replaying old completed battles.
    if(game.realtime&&reset)for(const entity of [...game.units,...game.cities]){
      const a=entity.activity;if(!a||['move','rebase'].includes(a.action.type))continue;
      const attacking=['attack','cityAttack'].includes(a.action.type),target=attacking||a.action.type==='heal'?(game.units.find(u=>u.id===a.action.targetUnit)||game.cities.find(c=>c.id===a.action.targetCity)):null;
      if(attacking&&!target)continue;
      if(a.action.type==='nuke'){
        const tile=nuclearOrigin(game,entity),dest=game.map.tiles[a.action.tile];
        if(tile!=null&&dest&&!dest.hidden&&dest.visible!==false)pending.push({id:-entity.id,kind:'work',
          actor:{id:entity.id,tile,owner:entity.owner,type:entity.type||'city'},action:'nuke',
          target:{tile:dest.id},time:a.started,duration:a.ends-a.started});
        continue;
      }
      pending.push({id:-entity.id,kind:attacking?'attack':'work',actor:{...entity,type:entity.type||'city'},target:target?{...target}:undefined,action:a.action.type,time:a.started,duration:attacking?1.1:a.action.type==='heal'?2:1.25});
    }
    for(const [id,journey]of this.unitJourneys){
      if(journey.occupation!==undefined&&(reset||skipSpectatorPlayback||!spectator||!game.units.some(u=>u.id===id&&u.tile===journey.occupation&&u.type===journey.type))){
        this.unitJourneys.delete(id);
        continue;
      }
      poses.set(id,sampleJourney(journey,now));
    }
    for(const u of previous.values())if(this.unitTurns.has(u.id)&&!poses.has(u.id))poses.set(u.id,this.unitPose(u,now));
    if(reset)this.clearMovementPresentation();
    if(spectator&&!this.reduced&&!skipSpectatorPlayback)this.spectatorMotion.sync(game,previous,pending,this.movementContext(game));else this.spectatorMotion.clear();
    const occupied=[...[...this.unitJourneys.values()].map(j=>j.started+j.duration),...this.effects.filter(e=>['attack','work'].includes(e.kind)).map(e=>e.started+(spectator?spectatorActionDuration(e):e.kind==='attack'?1.95:1.25))];
    if(spectator&&!occupied.length)occupied.push(this.spectatorActionEnd||0);
    const explicit=new Set(pending.filter(e=>e.kind==='move'||e.kind==='attack').map(e=>e.actor.id));
    const inferred=reset||spectator?[]:game.units.filter(u=>!returned.has(u.id)&&UNITS[u.type].domain!=='air'&&previous.has(u.id)&&previous.get(u.id).tile!==u.tile&&!explicit.has(u.id)&&(journal?.view<0||journal?.view===undefined||u.owner===journal.view)).map(u=>({id:-u.id,kind:'move',actor:u,from:previous.get(u.id).tile}));
    // Full/cheap movement share a separate bounded renderer queue. Existing
    // combat/work effects and manual/realtime presentation retain their clock.
    const actions=spectator?pending.filter(e=>e.kind!=='move'&&this.actionInViewport(game,e)):[...pending,...inferred];
    const pacing=spectator?{limit:5,gap:.06,rest:.04,latest:now+2.4,duration:spectatorActionDuration}:undefined;
    const starts=isRealtime?new Map(pending.map(e=>[e.id,e.time??now])):this.reduced?new Map():scheduleActions(actions,now,occupied,pacing);
    if(spectator&&starts.size){
      const last=actions.findLast(event=>starts.has(event.id));
      this.spectatorActionEnd=starts.get(last.id)+spectatorActionDuration(last);
    }
    if(reset||this.strikeState||pending.some(e=>e.kind==='nuke')){
      game=stageStrike(this,game,previousGame,pending,starts,now,isRealtime?0:TURN_LAUNCH_SECONDS,reset||skipSpectatorPlayback);
      tilesChanged=tilesChanged||oldTiles!==game.map.tiles;
    }
    this.visualKey=journalKey;this.visualSequence=sequence;
    if(isNew)this.worldSprites.clear?.('dynamic');
    this.citiesById=new Map(game.cities.map(c=>[c.id,c]));
    super.setState(game);
    this.floodSites=floodedSites(game);
    const inundationKey=[...this.floodSites].join(',');
    if(inundationKey!==this.inundationKey){
      this.inundationKey=inundationKey;
      this.floodTerrain=null;
      this.markCameraDirty();
    }
    this.unitsById=new Map(game.units.map(u=>[u.id,u]));
    if(isNew||reset){this.groundMarksKey=null;this.groundMarksOrigin=null;}
    this.movingUnits=game.units.filter(u=>['move','rebase'].includes(u.activity?.action.type));this.airUnits=game.units.filter(u=>UNITS[u.type].domain==='air');
    if(tilesChanged)this.updateFog(oldTiles);
    this.animations.clear();
    const deathFacings=new Map(pending.filter(e=>e.kind==='death').map(e=>[e.actor.id,this.unitFacings.get(e.actor.id)]));
    const alive=new Set(game.units.map(u=>u.id));for(const map of [this.unitJourneys,this.unitFacings,this.unitTurns])for(const id of map.keys())if(!alive.has(id))map.delete(id);
    for(const u of game.units){
      if(!this.unitFacings.has(u.id)){
        // Start three-quarter to camera so ranks read separately. Travel and contact own later headings.
        const family=(figures[u.type]||companies[u.type])?.family,base=initialHeading(u.type);
        const angle=family==='foot'?1.24:family==='ride'?.84:family==='elephant'||family==='chariot'?.76:
          !this.painted&&motorVehicle(u.type)?.49:!this.painted&&family==='fleet'?.26:0;
        this.unitFacings.set(u.id,base+Math.cos(base)*angle);
      }
      const old=previous.get(u.id);
      if(isRealtime&&['move','rebase'].includes(u.activity?.action.type)){this.unitJourneys.delete(u.id);continue;}
      if(spectator||reset||returned.has(u.id)||!old||old.tile===u.tile)continue;
      // Realtime already presented the active leg. Only interpolate legs
      // crossed entirely between snapshots, never travel from the origin again.
      const live=isRealtime&&old.activity;
      const arrived=live&&['move','rebase'].includes(live.action.type)&&live.from===old.tile&&
        (live.to===u.tile||live.path?.includes(u.tile,live.index+1));
      if(arrived&&live.to===u.tile)continue;
      if(journal?.view>=0&&u.owner!==journal.view&&!pending.some(e=>e.kind==='move'&&e.actor.id===u.id))continue;
      const events=pending.filter(e=>e.kind==='move'&&e.actor.id===u.id),ids=arrived?live.path.slice(live.index,live.path.indexOf(u.tile,live.index+1)+1):[old.tile];
      for(const event of events){const path=event.path||[event.from,event.actor.tile];if(ids.at(-1)===path[0])ids.push(...path.slice(1));}
      if(ids.at(-1)!==u.tile){ids.length=1;ids.push(u.tile);}
      let points=ids.map(id=>this.position(game.map.tiles[id]));if(poses.has(u.id)){const pose=poses.get(u.id),oldJourney=this.unitJourneys.get(u.id);points=[pose.position,...(oldJourney&&['turn','move'].includes(pose.stage)?oldJourney.points.slice(pose.segment+1):[]),...points.slice(1)];}
      if(game.map.wrapX){const period=R*SQ*game.map.width;for(let i=1;i<points.length;i++)points[i].x+=Math.round((points[i-1].x-points[i].x)/period)*period;}
      const heading=poses.get(u.id)?.heading??this.unitFacings.get(u.id),attackEvent=pending.find(e=>e.kind==='attack'&&e.actor.id===u.id);
      const start=isRealtime?now:starts.get(events[0]?.id??attackEvent?.id??-u.id);
      const journey=createJourney(u.type,points,heading,start??now);
      if(!journey)continue;journey.jump=events.some(e=>e.jump);this.unitTurns.delete(u.id);
      if(this.reduced){
        this.unitFacings.set(u.id,journey.headings.at(-1));this.unitJourneys.delete(u.id);
      }else if(isRealtime){
        // Smooth out fast realtime single-step completions between polls, GDR jumps, city-state moves and emergency rebases.
        const targetDuration=journey.jump?.55:Math.min(.36,Math.max(.18,journey.duration*.45));
        const speed=Math.min(1,targetDuration/journey.duration);
        journey.turn*=speed;journey.travel*=speed;journey.stop*=speed;journey.duration*=speed;
        this.unitJourneys.set(u.id,journey);
      }else this.unitJourneys.set(u.id,journey);
    }
    const lastAttack=new Map(),droppedTargets=new Set();for(const event of pending){
      const scheduled=starts.get(event.id);
      if(spectator&&event.kind!=='launch'&&event.kind!=='nuke'){
        if(!this.actionInViewport(game,event))continue;
        if((event.kind==='attack'||event.kind==='work')&&scheduled===undefined&&!this.reduced){if(event.kind==='attack'){droppedTargets.add(event.actor.id);if(event.target)droppedTargets.add(event.target.id);}continue;}
        if(event.kind==='hurt'&&droppedTargets.has(event.actor.id)&&!lastAttack.has(event.actor.id))continue;
      }
      const start=scheduled??now;
      const facing=this.unitJourneys.get(event.actor.id)?.heading??this.unitFacings.get(event.actor.id);
      if(event.kind==='attack'){lastAttack.set(event.actor.id,event);droppedTargets.delete(event.actor.id);if(event.target){lastAttack.set(event.target.id,event);droppedTargets.delete(event.target.id);}}
      if((event.kind==='attack'||event.kind==='work'&&event.action==='heal'&&event.target)&&UNIT_RIGS[event.actor.type]&&!this.unitJourneys.has(event.actor.id)){
        const from=this.position(game.map.tiles[event.actor.tile]),to=this.position(game.map.tiles[event.target.tile]);if(game.map.wrapX){const period=R*SQ*game.map.width;to.x+=Math.round((from.x-to.x)/period)*period;}const heading=Math.atan2(to.y-from.y,to.x-from.x),startHeading=this.unitFacings.get(event.actor.id)??initialHeading(event.actor.type);
        if(this.reduced)this.unitFacings.set(event.actor.id,heading);else this.unitTurns.set(event.actor.id,{from:startHeading,to:heading,started:start,duration:.18});
      }
      if((!this.reduced||event.kind==='launch'||event.kind==='nuke')&&event.kind!=='move'){
        const duration=event.kind==='nuke'?NUKE_SECONDS+(event.item==='hydrogenbomb'?1.25:0):event.duration??(event.kind==='death'?PAINTED_UNITS[event.actor.type]?.deathDuration??(event.actor.type==='envoy'||UNITS[event.actor.type]?.medical?2.4:1.15):event.kind==='work'?1:event.kind==='attack'?1.1:.7);
        const hit=lastAttack.get(event.actor.id);
        const family=hit?.actor.type==='giantdeathrobot'&&hit.actor.ranged===false?'melee':UNIT_MOTIONS[hit?.actor.type]?.family;
        const impact=hit?attackTiming(hit.actor.type,family,this.painted?undefined:attackEvents(hit.actor.type)).impact*hit.duration:.78;
        const delay=isRealtime?0:event.kind==='death'?impact+.12:event.kind==='hurt'?impact:0;
        // Turn-based launches and detonations arrive in one snapshot. Realtime
        // already has a separate launch activity before the blast.
        const ignition=event.kind==='nuke'&&!isRealtime ? TURN_LAUNCH_SECONDS : 0;
        const started=((!isRealtime)&&hit&&['hurt','death'].includes(event.kind)?starts.get(hit.id)??now:start)+delay+ignition;
        const effect={...event,started,duration,ignition};
        if(event.kind==='attack'){
          const timing=attackTiming(event.actor.type,family,this.painted?undefined:attackEvents(event.actor.type));
          effect.releaseAt=started+timing.release*duration;
          effect.contactAt=started+timing.impact*duration;
          effect.facing=facing??deathFacings.get(event.actor.id);
          // A firearm kill can occupy the defeated unit's tile in the same batch.
          // Keep the volley at its recorded origin until the casualty starts to fall.
          const actor=event.actor,unit=this.unitsById.get(actor.id);
          if(spectator&&unit&&unit.type===actor.type&&UNIT_MOTIONS[actor.type]?.family==='bullet'&&
             unit.tile===event.target?.tile&&unit.tile!==actor.tile&&previous.get(unit.id)?.tile===actor.tile&&
             !returned.has(unit.id)&&!this.unitJourneys.has(unit.id)&&UNIT_RIGS[unit.type]){
            const src=game.map.tiles[actor.tile],dest=game.map.tiles[unit.tile];
            if(src&&dest&&!src.hidden&&!dest.hidden&&src.visible!==false&&dest.visible!==false){
              const a=this.position(src),b=this.position(dest);
              if(game.map.wrapX){const width=R*SQ*game.map.width;b.x+=Math.round((a.x-b.x)/width)*width;}
              const heading=Math.atan2(b.y-a.y,b.x-a.x);
              const advance=createJourney(unit.type,[a,b],heading,started+duration);
              if(advance){advance.occupation=unit.tile;this.unitJourneys.set(unit.id,advance);}
            }
          }
          lastAttack.set(event.actor.id,effect);
          if(event.target)lastAttack.set(event.target.id,effect);
        }
        if(event.kind==='death'){
          // The authoritative unit is gone before its queued hit plays.
          // Keep only a previously visible casualty, never a future spawn.
          effect.holdUntilHit=spectator&&!!hit&&previous.has(event.actor.id)&&!alive.has(event.actor.id);
          effect.facing=deathFacings.get(event.actor.id);
          if(hit?.actor.id===event.actor.id)effect.charge=hit;
          if(hit?.target?.id===event.actor.id&&hasMiniature(event.actor.type))effect.received=hit;
          // Wait for the actual death clip, including long infantry falls.
          // Keep half a hex clear until the casualty is gone.
          const advance=hit?.target?.id===event.actor.id&&this.unitJourneys.get(hit.actor.id);
          if(advance&&advance.occupation===event.actor.tile&&advance.occupation!==undefined){
            advance.started=Math.max(advance.started,started+duration-advance.turn-.42*advance.travel);
          }
          if(hit?.actor.type==='galley'&&hit.target.id===event.actor.id)effect.pursuit=hit;
        }
        this.effects.push(effect);
      }
    }
    if(tilesChanged){
      const tiles=game.map.tiles,fresh=reset||!oldTiles||oldTiles.length!==tiles.length;
      if(fresh||!this._structTileKeys||this._structTileKeys.length!==tiles.length||!this._shadowTileKeys){
        this._structTileKeys=new Array(tiles.length);this._lightTileKeys=new Array(tiles.length);this._shadowTileKeys=new Array(tiles.length);this._borderTileKeys=new Array(tiles.length);
      }
      let sd=fresh,ld=fresh,shd=fresh,bd=fresh,unitShadowFog=fresh;
      for(let i=0;i<tiles.length;i++){
        const t=tiles[i];
        if(!fresh&&t===oldTiles[i])continue;
        if(!fresh&&(t.hidden!==oldTiles[i]?.hidden||t.visible!==oldTiles[i]?.visible))unitShadowFog=true;
        const sk=structureTileKey(t);
        if(sk!==this._structTileKeys[i]){this._structTileKeys[i]=sk;sd=true;}
        const lk=!t.hidden&&(t.district||t.depot||t.fort||t.improvement||t.resource||t.cityId!=null)?`${t.district?.item}:${t.depot?2:t.fort?1:0}:${t.improvement}:${t.resource}:${t.cityId}`:'';
        if(lk!==this._lightTileKeys[i]){this._lightTileKeys[i]=lk;ld=true;}
        const shadowKey=structureShadowCasterKey(t);if(shadowKey!==this._shadowTileKeys[i]){this._shadowTileKeys[i]=shadowKey;shd=true;}
        const bk=t.hidden?'h':[(t.owner??''),(t.cityStateTerritory??''),(t.territoryCity??'')].join(':');
        if(bk!==this._borderTileKeys[i]){this._borderTileKeys[i]=bk;bd=true;}
      }
      if(sd||!this._structTilesRev)this._structTilesRev=(this._structTilesRev||0)+1;
      if(ld||!this._lightTilesRev)this._lightTilesRev=(this._lightTilesRev||0)+1;
      if(shd||!this._shadowTilesRev)this._shadowTilesRev=(this._shadowTilesRev||0)+1;
      if(unitShadowFog){this.unitShadowFogRevision=(this.unitShadowFogRevision||0)+1;if(this.unitGroundShadowTrial||this.mapSurfaceLight)this.dirty=true;}
      if(bd||!this._borderTilesRev)this._borderTilesRev=(this._borderTilesRev||0)+1;
    }
    const routesSig=game.routes.length?game.routes.map(r=>`${r.from}>${r.to}`).join(','):'';
    const routesChanged=this._routesSig!==routesSig;this._routesSig=routesSig;
    const structureKey=this.structureCacheKey(routesSig);
    const structRebuilt=this.structureKey!==structureKey;
    if(structRebuilt){this.structureKey=structureKey;this.buildStructures();}
    updateWallRearHealth(this);
    const borderRebuilt=this.refreshBorders();
    const nextLightState=[game.id,this.terrainRevision,this._lightTilesRev,JSON.stringify(this.structureCities.map(c=>[c.tile,game.map.tiles[c.tile]?.hidden]))].join(':');
    const lightChanged=this.lightingStateKey!==nextLightState;
    this.lightingStateKey=nextLightState;
    const nextShadowState=[this._shadowTilesRev,this.structureCities.map(c=>structureShadowCasterKey(game.map.tiles[c.tile],c)||'').join(':')].join('|');
    const shadowChanged=this.structureShadowTrial&&this.structureShadowStateKey!==nextShadowState;
    this.structureShadowStateKey=nextShadowState;
    // Physical district art can depend on its parent city even when that
    // city itself is off-camera. Keep these changes globally conservative.
    const cityPhysicalKey=JSON.stringify(game.cities.map(c=>[c.id,c.hp,c.walls,c.wallLevel,c.wallMax,c.buildings]));
    let cityStaticChanged=this._cityPhysicalKey!==cityPhysicalKey;this._cityPhysicalKey=cityPhysicalKey;
    const cityKeys=new Map(),priorCityKeys=this._cityOverlayKeys;
    for(const city of game.cities){
      const previous=priorCityKeys?.get(city.id),owner=cityOwnerView(game,city.owner);
      const color=owner?.color,secondaryColor=owner?.secondaryColor;
      const key=previous?.city===city&&previous.color===color&&previous.secondaryColor===secondaryColor?previous.key:cityOverlayKey(city,owner);
      cityKeys.set(city.id,{city,key,color,secondaryColor});
      if(!cityStaticChanged&&previous?.key!==key)cityStaticChanged=tileInStaticCache(this,game.map.tiles[city.tile],SY,COS)||
        (previous&&tileInStaticCache(this,previousGame?.map.tiles[previous.city.tile],SY,COS));
    }
    if(!cityStaticChanged&&priorCityKeys)for(const [id,city]of priorCityKeys)if(!cityKeys.has(id)&&tileInStaticCache(this,previousGame?.map.tiles[city.city.tile],SY,COS)){cityStaticChanged=true;break;}
    this._cityOverlayKeys=cityKeys;
    this._lensInputKey=lensInputKey(game,this.mapLens);
    if(isNew||structRebuilt||borderRebuilt||lightChanged||shadowChanged||cityStaticChanged)this.dirty=true;
    else if(routesChanged)this.markCameraDirty();
    else this.unitFrame=true;
  }
  structureCacheKey(routesSig=this._routesSig){
    const {game}=this;
    return game.id+'|'+this.structureCities.map(c=>`${c.id}:${c.owner}:${c.tile}:${cityStructurePopulation(c,this.modernizationReady)}:${this.modernizationReady?cityBodyCondition(c):0}:${!!c.remembered}:${cityWallGeometry(c)}:${c.visualEra??civilizationEra(game.players[c.owner])}:${game.map.tiles[c.tile]?.hidden}:${game.map.tiles[c.tile]?.terrain}:${game.map.tiles[c.tile]?.hill}:${c.buildings.join(',')}`).join('|')+'|'+game.players.map(p=>`${p.id}:${p.color}:${civilizationEra(p)}`).join('|')+'|'+this._structTilesRev+'|'+(this.riverContactRevision||0)+'|'+(game.map.roadRules?'':routesSig);
  }
  buildStructures(){
    // The modernization loader calls this directly. Record its new cache
    // signature now instead of rebuilding identical meshes on the next poll.
    const painted=!!this.modernizationReady;
    if(painted!==this._builtPaintedCities){this._builtPaintedCities=painted;if(this.structureKey)this.structureKey=this.structureCacheKey();}
    this.riverlands?.structures.clear();
    release(this.structureGroup,this);populateStructures(this);this.structureRevision=(this.structureRevision||0)+1;this.gpu.shadowMap.needsUpdate=true;
  }
  refreshBorders(){
    const {game}=this;
    const key=[this.surfaceRevision,game.id,this._borderTilesRev,JSON.stringify([game.cities.map(c=>[c.id,c.owner,c.tile]),game.players.map(p=>p.color),game.cityStates?.states?.map(s=>[s.id,s.type])])].join('|');
    if(this.borderKey===key)return false;
    this.borderKey=key;this.buildBorders();
    return true;
  }
  buildBorders(){
    // Territory can change without moving a single hex corner.
    const rebuildGrid=!this.gridMesh||this.gridSurface!==this.surfaceRevision;
    release(this.borderGroup,this);if(rebuildGrid&&this.gridMesh){this.terrainGroup.remove(this.gridMesh);release(this.gridMesh,this);}const byOwner=new Map(),grid=[];
    this.cityTerritory=new Map();this.cityEdges=[];const citiesByOwner=new Map();for(const city of this.game.cities){if(!citiesByOwner.has(city.owner))citiesByOwner.set(city.owner,[]);citiesByOwner.get(city.owner).push(city);}
    for(const t of this.game.map.tiles){if(t.hidden||t.owner==null)continue;const cities=citiesByOwner.get(t.owner)||[];
      const assigned=cities.find(city=>city.id===t.territoryCity);
      if(assigned){this.cityTerritory.set(t.id,assigned.id);continue;}
      let nearest=null,best=Infinity;for(const city of cities){const home=this.game.map.tiles[city.tile],distance=dist(t,home,this.game.map);if(distance<best){best=distance;nearest=city;}}if(nearest)this.cityTerritory.set(t.id,nearest.id);}
    for(const t of this.game.map.tiles){if(t.hidden||(!rebuildGrid&&t.owner==null))continue;const p=this.position(t);for(let i=0;i<6;i++){
      const [dq,dr]=DIRECTIONS[i],n=this.index.get(`${t.q+dq},${t.r+dr}`),a=(-30-i*60)*Math.PI/180,b=(30-i*60)*Math.PI/180,va=this.cornerVertices?.get(key(p.x+Math.cos(a)*R,p.y+Math.sin(a)*R)),vb=this.cornerVertices?.get(key(p.x+Math.cos(b)*R,p.y+Math.sin(b)*R));if(!va||!vb)continue;
      const edge=[va.x,va.height+1.1,va.z,vb.x,vb.height+1.1,vb.z];if(rebuildGrid&&(!n||n.id>t.id))grid.push(...edge);
      const city=this.cityTerritory.get(t.id),other=n?this.cityTerritory.get(n.id):undefined,same=!!n&&n.owner===t.owner&&!(t.owner===this.game.freeCityFaction?.id&&city!==other);
      if(city!==undefined&&(!same||other!==city&&n.id>t.id))this.cityEdges.push({edge,owner:t.owner,cities:[city,other],internal:same});
      if(t.owner!==null&&t.owner!==undefined&&!same){if(!byOwner.has(t.owner))byOwner.set(t.owner,[]);byOwner.get(t.owner).push(...edge);}
    }}
    for(const [owner,points]of byOwner)this.borderGroup.add(segments(points,cityOwnerView(this.game,owner)?.color||'#df8875',.88));
    this.countryBorderPaths=this.traceBorderEdges(this.cityEdges.filter(e=>!e.internal));this.selectedBorderKey=null;
    if(rebuildGrid){
      this.gridSurface=this.surfaceRevision;
      this.gridMesh=new THREE.Group();addSpatialMeshes(this.gridMesh,segments(grid,'#c8d4b1',.125));
      this.gridMesh.visible=this.showGrid;this.terrainGroup.add(this.gridMesh);
    }
    this.borderRevision=(this.borderRevision||0)+1;
  }
  async prepareTerrain(){
    const {gpu,camera,scene,groundMaterial:material}=this;
    if(!material||this.contextLost||this.disposed||!gpu.extensions.has('KHR_parallel_shader_compile'))return;
    if(gpu.properties.get(material).currentProgram?.isReady?.())return;
    const mesh=this.terrainGroup.children.find(o=>o.isMesh&&o.material===material);
    if(!mesh)return;
    // Link the actual ground variant while the loading screen can still paint.
    // The contact pass uses a different output color space from the canvas.
    this.updateLightingBake();
    const target=gpu.getRenderTarget();
    try{
      gpu.setRenderTarget(this.contactPass.target);
      gpu.compile(mesh,camera,scene);
    }finally{gpu.setRenderTarget(target);}
    const program=gpu.properties.get(material).currentProgram;
    if(!program?.isReady)return;
    const deadline=performance.now()+12000;
    while(!this.disposed&&!this.contextLost&&material===this.groundMaterial&&performance.now()<deadline){
      if(program.isReady())return;
      await new Promise(resolve=>setTimeout(resolve,25));
    }
  }
  updateLightingBake(){
    if(!this.groundMaterial)return;
    if((this.wheelZooming||!this.reduced&&this.isDragging)&&this.lightingBake&&this.bakedGround===this.groundMaterial){
      this.zoomLightingPending=true;
      bindWorldLighting(this.groundMaterial,this.lightingBake,this.nearShadows);
      return;
    }
    // A tiny player action on a large world should not rebake a 2K light map.
    // Small maps keep one shared bake across camera movement.
    const contact=this.mapFx?.contact??0;
    const source=[this.lightingStateKey,this.structureShadowTrial?this.structureShadowStateKey:'',this.terrainRevision,contact,this.structureShadowTrial].join('|');
    // A full atlas already covers every narrower viewport at the same texel density.
    const covered=this.lightingBake&&this.lightingBakeKey===source&&!this.lightingRegion;
    const region=!covered&&(this.observerView||this.game.map.tiles.length>3000)?lightingViewport(this,this.lightingRegion):null;
    this.lightingRegion=region;
    let key=source;
    if(region){
      const regionKey=[region.world,region.left,region.right,region.top,region.bottom].join(':');
      const checkKey=regionKey+'|'+source;
      if(this.lightingCheckKey!==checkKey){
        const nearby=tile=>{const {x,y}=this.position(tile);return lightingPointInRegion(region,x,y,165);};
        const tiles=this.game.map.tiles.filter(nearby);
        const tileKeys=tiles.map(t=>t.hidden?`${t.id}:h`:
          [t.id,t.terrain,t.hill,t.feature,t.visible,t.variant,t.naturalWonder,t.riverEdges,this._lightTileKeys?.[t.id],this._structTileKeys?.[t.id],this._shadowTileKeys?.[t.id],(this.lightingCasters?.trees.get(t.id)||[]).map(p=>[p.x,p.z,p.height]).join(',')].join(':'));
        const cities=this.structureCities.filter(c=>nearby(this.game.map.tiles[c.tile])).map(c=>
          [c.tile,this.structureShadowTrial?structureShadowCasterKey(this.game.map.tiles[c.tile],c):''].join(':'));
        this.lightingRegionKey=[regionKey,contact,this.structureShadowTrial,this.surfaceRevision,tileKeys.join('|'),cities.join('|')].join(';');
        this.lightingCheckKey=checkKey;
      }
      key=this.lightingRegionKey;
    }
    if(this.lightingBakeKey!==key){
      let bake;
      if(this.zoomLightingPending&&this.lightingBake&&this.bakedGround===this.groundMaterial){
        // Keep the last complete texture bound. Only publish a finished bake
        // for the current region; a new fog/terrain revision cancels the job.
        let job=this.zoomLightingJob;
        if(!job||job.key!==key||job.source!==source){
          job=this.zoomLightingJob={key,source,steps:worldLightingSteps(this,region)};
        }
        const start=performance.now();
        let part;
        do{part=job.steps.next();}while(!part.done&&performance.now()-start<4);
        if(!part.done){
          this.waterFrame=true;
          bindWorldLighting(this.groundMaterial,this.lightingBake,this.nearShadows);
          return;
        }
        bake=part.value;
      }else bake=bakeWorldLighting(this,region);
      this.lightingBake?.dispose();
      this.lightingBake=bake;
      this.lightingBakeKey=key;
      this.lightingBakeCount=(this.lightingBakeCount||0)+1;
      this.groundFrameKey=null;
    }
    this.bakedGround=this.groundMaterial;
    this.zoomLightingJob=null;
    this.zoomLightingPending=false;
    bindWorldLighting(this.groundMaterial,this.lightingBake,this.nearShadows);
  }
  updateCamera(){
    const {c,s,rise,run:horizontal}=this.viewAngle,dist=this.focal/this.zoom,eye=this.camera;
    eye.fov=2*Math.atan(this.height/(2*this.focal))*180/Math.PI;
    eye.aspect=this.width/this.height;
    eye.near=dist*.32;eye.far=dist*1.95;
    eye.position.set(this.cam.x+s*horizontal*dist,dist*rise,this.cam.y+c*horizontal*dist);
    eye.lookAt(this.cam.x,0,this.cam.y);
    eye.updateProjectionMatrix();eye.updateMatrixWorld();
    const bounds=this.extents||boardExtents(this);
    const halfW=Math.max(this.cam.x-bounds.left,bounds.right-this.cam.x);
    const depth=Math.max(this.cam.y-bounds.top,bounds.bottom-this.cam.y);
    // Fit the orthographic shadow camera to the visible ground in light
    // space. Quantize its extent and move in whole texel groups so that
    // foliage stays registered while panning. Keep the same 2048² budget.
    const altitude=this.sky?.altitudeStep??16;
    const [sx,sy,sz]=WORLD_LIGHTING.sun,up=sy*altitude/16;
    const run=Math.hypot(sx,sz),len=Math.hypot(run,up),tilt=up/len;
    const a=-sz/run,b=-sx/run;
    const extent=v=>Math.max(160,Math.ceil(v/32)*32);
    const w=extent(halfW*a+depth*b+48),h=extent((halfW*b+depth*a)*tilt+76);
    const cellX=w/16,cellZ=h/(16*tilt);
    const u=Math.round((this.cam.x*a-this.cam.y*b)/cellX)*cellX;
    const v=Math.round((this.cam.x*b+this.cam.y*a)/cellZ)*cellZ;
    const x=u*a+v*b,z=v*a-u*b,lightKey=`${u}:${v}:${altitude}:${w}:${h}`;
    if(this.lightKey===lightKey)return;
    if(this.wheelZooming||!this.reduced&&this.isDragging){this._shadowDirtyAfterPan=true;return;}
    this.lightKey=lightKey;
    const shadow=this.sun.shadow,cam=shadow.camera,range=Math.max(400,(h/tilt)*run/len+160);
    cam.left=-w;cam.right=w;cam.top=h;cam.bottom=-h;cam.far=range*2;
    cam.updateProjectionMatrix();
    this.shadowReach=Math.max(halfW,depth)+110;
    const texel=Math.max(w,h)*2/shadow.mapSize.x;
    shadow.normalBias=Math.min(1.3,texel*1.08);
    shadow.bias=-texel*.44/cam.far;
    this.sun.position.set(x+sx*range/len,up*range/len,z+sz*range/len);
    this.sun.target.position.set(x,0,z);this.sun.target.updateMatrixWorld();this.gpu.shadowMap.needsUpdate=true;
  }
  // A short-lived offscreen camera never moves the player's view or paints through fog.
  pressPhoto(tile){
    if(!tile||tile.hidden||tile.visible===false||!this.gpu||!this.camera||this.gpu.getContext().isContextLost())return null;
    const gpu=this.gpu,target=new THREE.WebGLRenderTarget(560,280),prior=gpu.getRenderTarget(),shadow=gpu.shadowMap.needsUpdate;
    const cam=new THREE.OrthographicCamera(-100,100,50,-50,1,16000),pos=this.position(tile),undo=[];
    target.texture.colorSpace=THREE.SRGBColorSpace;
    try{
      const y=this.heightAt(tile)+4;
      cam.position.set(pos.x,2400*SY+y,pos.y+2400*COS);cam.lookAt(pos.x,y,pos.y);
      cam.left=-100;cam.right=100;cam.top=50;cam.bottom=-50;cam.updateProjectionMatrix();cam.updateMatrixWorld();
      for(const group of [this.terrainGroup,this.structureGroup,this.resourceGroup])group.traverse(o=>{
        if((!o.isMesh&&!o.isLineSegments)||o.visible||o.userData.fallback)return;
        if(o.userData.minZoom>2||o.userData.maxZoom<=2)return;
        undo.push(o);o.visible=true;
      });
      gpu.shadowMap.needsUpdate=false;gpu.setRenderTarget(target);gpu.clear();gpu.render(this.scene,cam);
      const data=new Uint8Array(560*280*4),canvas=document.createElement('canvas');
      canvas.width=560;canvas.height=280;
      gpu.readRenderTargetPixels(target,0,0,560,280,data);
      const ctx=canvas.getContext('2d'),image=ctx.createImageData(560,280);
      for(let row=0;row<280;row++)image.data.set(data.subarray(row*2240,(row+1)*2240),(279-row)*2240);
      ctx.putImageData(image,0,0);return canvas.toDataURL('image/jpeg',.84);
    }catch{return null;}
    finally{
      for(const o of undo)o.visible=false;
      gpu.shadowMap.needsUpdate=shadow;gpu.setRenderTarget(prior);target.dispose();
    }
  }
  cullScenery(){
    const key=[this.viewAngle?.key,this.cam.x,this.cam.y,this.zoom,this.width,this.height,this.copyRevision,this.visibleCopies.join(','),this.showGrid,this.showResources].join(':');
    if(key===this.cullKey)return;this.cullKey=key;
    this.streetClearance?.resetTrees();
    cullFrustum.setFromProjectionMatrix(cullMatrix.multiplyMatrices(this.camera.projectionMatrix,this.camera.matrixWorldInverse));
    // A small apron retains entering objects and nearby shadow casters.
    const apron=80/this.zoom;for(const plane of cullFrustum.planes)plane.constant+=apron;
    const sphere=cullSphere;let total=0,visible=0;
    const matRev=`${this.terrainRevision}:${this.structureRevision}:${this.resourceRevision}:${this.copyRevision}:${this.borderRevision}`;
    if(this._matrixWorldRev!==matRev){this.scene.updateMatrixWorld(true);this._matrixWorldRev=matRev;}
    const userPanning=this.wheelZooming||!this.reduced&&this.isDragging;
    const visit=group=>group.traverse(mesh=>{
      if(!mesh.isMesh&&!mesh.isLineSegments)return;
      total++;const detail=mesh.userData;
      detail.receivesShadow??=mesh.receiveShadow;mesh.receiveShadow=this.zoom>=.65&&detail.receivesShadow;
      const lod=(detail.minZoom===undefined||this.zoom>=detail.minZoom)&&(detail.maxZoom===undefined||this.zoom<detail.maxZoom);
      if(mesh.isInstancedMesh){if(!mesh.boundingSphere)mesh.computeBoundingSphere();sphere.copy(mesh.boundingSphere);}else{if(!mesh.geometry.boundingSphere)mesh.geometry.computeBoundingSphere();sphere.copy(mesh.geometry.boundingSphere);}
      sphere.applyMatrix4(mesh.matrixWorld);
      let next=lod&&cullFrustum.intersectsSphere(sphere),changed=false;
      // Thin terrain chunks have loose bounding spheres. A second, exact
      // box test rejects off-screen ridges and their wrapped world copies.
      if(next&&mesh.name==='terrain-ground'&&mesh.geometry.boundingBox){
        cullBox.copy(mesh.geometry.boundingBox).applyMatrix4(mesh.matrixWorld);
        next=cullFrustum.intersectsBox(cullBox);
      }
      if(next&&detail.fallback&&this.zoom>=1.6&&this.riverlands?.models.has(detail.fallback))next=false;
      if(next&&detail.stems&&this.zoom>=TREE_ZOOM&&detail.stems.every(key=>this.riverlands?.trees.has(key)))next=false;
      if(next&&detail.trimScenery){
        // Include the tallest crown and its shadow, even for distant trees.
        changed=trimScenery(mesh,this.cam,this.width/(2*this.zoom)+38,this.height/(2*this.zoom)+38,this);
        next=mesh.count>0;
      }
      if(next&&detail.treePivot!==undefined)this.streetClearance?.indexTrees(mesh);
      if(next&&mesh.geometry.userData.canopy){
        const g=mesh.geometry;
        const count=this.zoom<FRINGE_ZOOM&&g.userData.coreCount||Infinity;
        if(g.drawRange.count!==count){g.setDrawRange(0,count);changed=true;}
      }
      if((changed||mesh.visible!==next)&&mesh.castShadow&&Math.abs(sphere.center.x-this.sun.target.position.x)<=this.shadowReach+sphere.radius&&Math.abs(sphere.center.z-this.sun.target.position.z)<=this.shadowReach+sphere.radius){
        if(userPanning)this._shadowDirtyAfterPan=true;else this.gpu.shadowMap.needsUpdate=true;
      }
      mesh.visible=next;if(next)visible++;
    });
    for(const group of [this.terrainGroup,this.structureGroup,this.resourceGroup,...this.worldCopies.values()])visit(group);
    // Keep the light/shader layout stable when zooming. Changing castShadow
    // would compile a second set of terrain shaders and stall the first overview.
    const shadows=this.zoom>=.65;if(shadows!==this.nearShadows){this.nearShadows=shadows;if(userPanning)this._shadowDirtyAfterPan=true;else this.gpu.shadowMap.needsUpdate=true;}this.sun.shadow.intensity=shadows?1:0;
    this.cullingStats={totalChunks:total,visibleChunks:visible,culledChunks:total-visible,apronPixels:80,detail:this.zoom<.65?'distant':'near',shadows};
  }
  // Track high-refresh displays during camera input and movement. Keep idle
  // scheduling and reduced-motion budgets independent from the simulation.
  frameInterval(){
    if(this.reduced)return;
    if(this.isDragging||this.keys.size||this.targetCam||this.movingCamera||this.marksMovingUntil>performance.now())return 1000/144;
    if(!this.simulationClock?.presentationPaused&&(this.movingUnits?.length||this.unitJourneys?.size||this.unitTurns?.size||this.spectatorMotion?.size||this.effects.length))return 1000/90;
    // Batch ambient water, foliage and idle poses. Input and state updates
    // bypass this budget even when the compositor recently fell behind.
    if(!this.dirty&&!this.strikeState&&!this.villageNotices?.length){
      return 1000/(performance.now()<this.ambientRecoveryUntil?12:30);
    }
  }
  render(){
    if(!this.game||!this.gpu||this.contextLost)return;
    if(this.menuOpen||document.documentElement.classList.contains('b4-codex-open'))return;
    // The archive covers the map. Keep invalidations queued for the first
    // visible frame, including new borders when an envoy wins suzerainty.
    const modal=this._modalEl??=document.getElementById('modal');
    if(modal?.open&&modal.dataset?.page==='worldsystems'){this.renderTime=null;return;}
    const delta=cameraElapsed(this.renderTime,this.time);this.renderTime=this.time;

    if(this.keys.size&&!document.querySelector('dialog[open]')){
      const has=key=>this.keys.has(key),step=16*delta*30/this.zoom;
      const turn=Number(has('KeyE'))-Number(has('KeyQ'));
      if(turn)this.setViewAngle(this.viewAngle.yaw+turn*delta*1.25,this.viewAngle.pitch);
      const {c,s,rise}=this.viewAngle;
      const x=(Number(has('ArrowRight')||has('KeyD'))-Number(has('ArrowLeft')||has('KeyA')))*step;
      const z=(Number(has('ArrowDown')||has('KeyS'))-Number(has('ArrowUp')||has('KeyW')))*step/rise;
      this.cam.x+=c*x+s*z;this.cam.y+=c*z-s*x;this.markCameraDirty();
    }
    const autonomous=this.simulationClock?.autonomous,presentationPaused=this.simulationClock?.presentationPaused;
    this.sky?.tick(this,presentationPaused);
    const actionTime=this.actionTime;
    if(this.strikeState&&actionTime>=this.strikeState.next)this.setState(this.strikeState.game);
    for(const [id,journey]of this.unitJourneys){if(this.reduced||actionTime-journey.started>=journey.duration){this.unitFacings.set(id,journey.headings.at(-1));this.unitJourneys.delete(id);this.unitFrame=true;}else if(!autonomous)this.unitFrame=true;}
    for(const [id,turn]of this.unitTurns){if(this.reduced||actionTime-turn.started>=turn.duration){this.unitFacings.set(id,turn.to);this.unitTurns.delete(id);this.unitFrame=true;}else if(!autonomous)this.unitFrame=true;}
    const idleVisible=!this.reduced&&this.game.units.length&&this.zoom>=IDLE_MIN_ZOOM&&(this.unitCullingStats?.candidates??1)>0;
    const animatedUnits=!this.reduced&&(this.movingUnits.length||this.unitJourneys.size||this.unitTurns.size);
    const unitMotion=animatedUnits||this.effects.length,motionInterval=1/144-.00015;
    if(!presentationPaused&&(unitMotion||idleVisible)&&this.time-(this.lastUnitFrame||0)>=(unitMotion?motionInterval:1/IDLE_FPS)){this.lastUnitFrame=this.time;this.unitFrame=true;}
    if(!this.reduced&&!presentationPaused&&this.game.climate?.disasters?.length&&this.time-(this.lastWeatherFrame||0)>=1/15){this.lastWeatherFrame=this.time;this.unitFrame=true;}
    const oldEffects=this.effects.length;this.effects=this.effects.filter(e=>actionTime-e.started<e.duration);if(oldEffects!==this.effects.length||!autonomous&&oldEffects)this.unitFrame=true;
    if(this.villageNotices?.length){
      const now=performance.now();this.villageNotices=this.villageNotices.filter(e=>now-e.started<2800);this.unitFrame=true;
    }
    if(this.targetCam){this.applyCameraBounds();this.targetZoom=Math.max(this.minimumZoom,Math.min(this.zoomLimit??2.8,this.targetZoom));this.targetCam=constrainCamera(this.targetCam,this.targetZoom,this.width,this.height,this.cameraBounds,this.wrapWorld,SY,this.chartInsets);if(this.wrapWorld)this.targetCam.x+=Math.round((this.cam.x-this.targetCam.x)/this.cameraBounds.period)*this.cameraBounds.period;}
    if(this.targetCam){const f=this.reduced?1:cameraEase(delta);this.cam.x+=(this.targetCam.x-this.cam.x)*f;this.cam.y+=(this.targetCam.y-this.cam.y)*f;this.zoom+=(this.targetZoom-this.zoom)*f;if(Math.abs(this.cam.x-this.targetCam.x)+Math.abs(this.cam.y-this.targetCam.y)<.7&&Math.abs(this.zoom-this.targetZoom)<.002){this.cam={...this.targetCam};this.zoom=this.targetZoom;this.targetCam=null;}this.markCameraDirty();}
    if(autonomous&&this.spectatorMotion.size&&(this.dirty||this.unitFrame||this.time-(this.lastSpectatorFrame??-Infinity)>=motionInterval)){
      this.lastSpectatorFrame=this.time;
      if(this.spectatorMotion.tick(this.time,this.movementContext(this.game)))this.unitFrame=true;
    }
    const meadow=!presentationPaused&&this.zoom>1.05&&this.mapFx?.blend>0&&this.mapFx.detail>0;
    if(!this.reduced&&(meadow||this.riverStats?.segments||this.waterReady)&&this.time-(this.lastRiverFrame||0)>=1/this.waterRate()){
      this.lastRiverFrame=this.time;if(!this.dirty&&!this.unitFrame&&this.waterNearCamera(meadow))this.waterFrame=true;
    }
    if(!this.reduced&&!presentationPaused&&(this.villageModel?.hearths?.count||this.riverlands?.animated)&&this.time-(this.lastHearthFrame||0)>=1/IDLE_FPS){
      this.lastHearthFrame=this.time;
      if(!this.dirty&&!this.unitFrame&&!this.waterFrame&&(this.riverlands?.animated||this.villageModel?.inView(this)))this.waterFrame=true;
    }
    if(this.game.routes.length&&!this.reduced&&this.time-(this.lastRouteFrame||0)>=(this.zoom>=IDLE_MIN_ZOOM?1/ROUTE_FPS:2/ROUTE_FPS)){this.lastRouteFrame=this.time;this.unitFrame=true;}
    const auto=!this.reduced&&this.mapFx?.panScale===3;
    const motion=this.wheelZooming||this.isDragging||this.keys.size||this.targetCam||performance.now()<(this.panUntil||0)||
      (!presentationPaused&&(unitMotion||this.spectatorMotion.size));
    const level=auto?motionBudget(this.motionBudget??={},this.time,motion):0;
    if(level!==(this.motionLevel||0)){this.motionLevel=level;this.unitFrame=true;}
    if(!this.dirty&&!this.unitFrame&&!this.waterFrame)return;
    if(!this.dirty&&((this._modalEl??=document.getElementById('modal'))?.open&&!this._modalEl.hasAttribute('data-workshop')||(this._clpEl??=document.querySelector('dialog.clp'))?.open)){this.unitFrame=false;this.waterFrame=false;return;}
    this.applyCameraBounds();
    if(this.flushVisibleTerrain()){this.buildStructures();this.refreshBorders();}
    const overlayFrame=this.dirty||this.unitFrame;this.dirty=false;this.unitFrame=false;this.waterFrame=false;
    this.sky?.update(this);
    updateStormGround(this);
    this.updateCamera();this.syncFloodSurface();this.syncWorldCopies();
    if(this.groundMaterial?.userData.resources)this.groundMaterial.userData.resources.value=this.showResources?1:0;
    this.borderGroup.visible=false;this.resourceGroup.visible=this.showResources;if(this.gridMesh)this.gridMesh.visible=this.showGrid;
    this.cullScenery();this.updateLightingBake();
    if(this.villageModel&&!presentationPaused)this.villageModel.fire.uniforms.clock.value=this.reduced?0:this.time;
    if(!presentationPaused&&this.riverlands)this.riverlands.clock.value=this.reduced?0:this.time;
    if(this.treeClock)this.treeClock.value=this.reduced?0:this.sky.elapsed;
    if(!this.wheelZooming&&!this.isDragging&&this._shadowDirtyAfterPan){this._shadowDirtyAfterPan=false;this.gpu.shadowMap.needsUpdate=true;}
    // Unit bodies share scene depth. Water-only ticks reuse their cached paint;
    // reduced motion freezes water and all idle animation.
    const waterTick=this.reduced?0:Math.floor(this.time*this.waterRate()),groundKey=[this.viewAngle?.key,this.cam.x,this.cam.y,this.zoom,this.width,this.height,this.copyRevision,this.visibleCopies.join(','),this.showGrid,this.showResources,this.textureReady,this.biomeReady,this.waterReady,this.terrainTexture.version,this.biomeTexture.version,this.waterTexture.version,waterTick,this.sky?.lastFrame].join(':');
    const renderWorld=(moving=false)=>{
      this.sky?.portLights(this);
      if(this.groundMaterial?.userData.time)this.groundMaterial.userData.time.value=this.reduced?0:this.time;
      if(this.marineClock)this.marineClock.value=this.reduced?0:this.time;
      if(this.floodMesh)this.floodMesh.material.uniforms.clock.value=this.reduced||!this.mapFx.water?0:this.time;
      if(this.riverMesh)this.riverMesh.material.uniforms.time.value=this.reduced?0:this.time;
      if(!this.nearShadows||this.wheelZooming||!this.reduced&&this.isDragging)this.gpu.shadowMap.needsUpdate=false;
      this.contactPass.setMoving(!this.reduced&&(moving||!!this.motionLevel));
      const pass=this.contactPass;
      // Avoid resizing the swap chain and both depth targets during a
      // gesture. Scale only the costly ground shader, never the 3D actors.
      const panning=!this.reduced&&(this.wheelZooming||this.isDragging);
      const budget=panning?(auto?(this.wheelZooming?2:level):this.mapFx?.panScale):0;
      const separate=this.groundMaterial&&pass.renderWithTerrain&&!this.strikeState&&!this.gpu.shadowMap.needsUpdate;
      this.terrainScale=separate&&budget?(budget>=2?.65:.80):1;
      if(this.terrainScale<1){
        this.worldRenderStats=pass.renderWithTerrain(this,null,0,this.terrainScale);
      }else if(separate&&auto&&this.slowDisplay&&!motion&&!moving&&!this.movingCamera){
        const key=[this.game.id,this.game.visuals?.view,this.cullKey,this.terrainRevision,this.copyRevision,
          this.fogRevision,this.lightingBakeKey,this.sky?.altitudeStep,this.staticRevision,this.mapFx.water,
          this.mapFx.blend,this.mapFx.weather,this.mapFx.daylight,this.textureReady,this.biomeReady,this.waterReady,
          this.terrainTexture.version,this.biomeTexture.version,this.waterTexture.version].join('|');
        this.worldRenderStats=pass.renderWithTerrain(this,key,1/10);
      }else{
        pass.groundColorKey=null;
        this.worldRenderStats=pass.render(this.scene,this.camera);
      }
      this.flushRetiredMaterials();
      renderStrikeModels(this);
      this.gpuFrames=(this.gpuFrames||0)+1;
    };
    this.renderedFrames++;
    // Water-only ticks refresh the WebGL terrain; the 2D overlay canvas above it is left untouched.
    if(!overlayFrame){if(groundKey!==this.groundFrameKey){this.groundFrameKey=groundKey;renderWorld(false);}this.waterOnlyFrames=(this.waterOnlyFrames||0)+1;return;}
    resetStrikeModels(this);
    const c=this.ctx;c.setTransform(this.dpr,0,0,this.dpr,0,0);c.clearRect(0,0,this.width,this.height);this.labelBlocks=[];this.unitBadges=[];this.unitLabels=[];this.unitHits=[];
    this.effectsByUnit=new Map();for(const effect of this.effects){if(this.actionTime<effect.started)continue;if(!this.effectsByUnit.has(effect.actor.id))this.effectsByUnit.set(effect.actor.id,[]);this.effectsByUnit.get(effect.actor.id).push(effect);}
    drawClimateWeather(this,c);
    drawChartFog(this,c);
    if(this.strikeLens){
      const previous=this.renderOffset;
      for(const cycle of this.visibleCopies){
        this.renderOffset=cycle*this.cameraBounds.period;
        drawStrikeLens(this,c,(id,i)=>{
          const p=this.position(this.game.map.tiles[id]),[dx,dz]=HEX_SECTORS[i],x=p.x+dx,z=p.y+dz;
          return this.projectBorderVertex([x,this.cornerVertices?.get(key(x,z))?.height||0,z]);
        });
      }
      this.renderOffset=previous;
    }
    // World paint uses scene depth; information labels stay on the HUD canvas.
    const landMode=!!this.placementLabels?.[0]?.buyTile;
    const staticKey=[this.viewAngle?.key,this.staticRevision,landMode,this.mapSurfaceLight?1:0,this.colosseumFacadeTrial?1:0,this.width,this.height,this.dpr,this.visibleCopies.join(','),this.cameraBounds?.period,this.borderStyle,this.showBorders,this.showResources,this.showYields,this.selected?.type,this.selected?.id,this.selected?.tile].join(':');
    this.staticLayers??=new Map();
    // Extra pixels cover a drag before more world content has to be painted.
    const padded=this.width*this.dpr<=4400&&this.height*this.dpr<=2600;
    // The raster margin belongs to the pan setting. Pausing motion must not
    // discard static layers or rebatch every structure on the map.
    const pad=padded?(this.mapFx?.panScale===3?192:128):64;
    const depthCameraKey=[this.viewAngle?.key,this.cam.x,this.cam.y,this.zoom,this.width,this.height,this.dpr,this.visibleCopies.join(',')].join(':');
    // Reproject only the cached ink and HUD during a gesture. The models,
    // terrain, depth and picking still use the exact camera every frame.
    const prevCamera=this.marksCamera;
    const camMoved=!!prevCamera&&(this.viewAngle?.key!==prevCamera.angle||prevCamera.x!==this.cam.x||prevCamera.y!==this.cam.y||prevCamera.zoom!==this.zoom);
    if(camMoved&&prevCamera.zoom===this.zoom)this.panUntil=performance.now()+135;
    this.movingCamera=this.wheelZooming||this.isDragging||performance.now()<(this.panUntil||0);
    this.marksCamera={angle:this.viewAngle?.key,x:this.cam.x,y:this.cam.y,zoom:this.zoom};
    if(camMoved){
      clearTimeout(this.marksSettle);
      if(!this.wheelZooming){this.marksMovingUntil=performance.now()+135;this.marksSettle=setTimeout(()=>{this.marksMovingUntil=0;this.markCameraDirty();},140);}
    }
    const marksMoving=this.wheelZooming||camMoved||(this.marksMovingUntil||0)>performance.now();
    // Reuse an original raster for a small change in projected size, never
    // resampling a prior resample. Always repaint at rest and at LOD boundaries.
    const flex=marksMoving&&(this.wheelZooming||this.zoom>=2.4&&this.visibleCopies.length===1)&&this.mapLens==='none'&&
      !this.placementLabels?.length&&!this.settlementLens?.size&&!this.orders.length&&!this.workshopPreview?.length;
    const outside=(cam,zoom,margin)=>{
      const s=this.zoom/zoom;
      if(this.viewAngle&&(this.cam.x!==cam.x||this.cam.y!==cam.y)){
        // Depth reprojection keeps the ink registered over a longer pan.
        // Leave a margin around the sheet for the near edge of the frustum.
        const travel=(this.wheelZooming||auto&&this.zoom===zoom)?margin*.78:Math.min(60,margin);
        if(!marksMoving||Math.hypot(this.cam.x-cam.x,this.cam.y-cam.y)*this.zoom>travel)return true;
      }
      return (s!==1&&(!flex||(this.wheelZooming?s<.82||s>1.32:zoom<2.4||Math.abs(s-1)>.065)))||
        Math.abs((this.cam.x-cam.x)*this.zoom)>margin*s+(s-1)*this.width/2||
        Math.abs((this.cam.y-cam.y)*this.zoom*SY)>margin*s+(s-1)*this.height/2;
    };
    const rebuildStatic=staticKey!==this.staticKey||this.visibleCopies.some(cycle=>{
      const layer=this.staticLayers.get(cycle);
      return !layer?.ready||layer.pad!==pad||outside(layer.cam,layer.zoom,pad);
    });
    this.staticKey=staticKey;
    const zone=this.targetZone?.orders===this.orders?this.targetZone:null;
    if(zone!==this.paintedZone){this.paintedZone=zone;this.zoneRevision=(this.zoneRevision||0)+1;}
    const ordersKey=this.orders.length?this.orders.map(o=>typeof o==='number'?o:(o.tile+':'+(o.type||''))).join(','):'';
    const inkRoute=this.orderPreview||this.marchOrder,previewKey=inkRoute?`${inkRoute.path?.join(',')||''}|${inkRoute.arrivals?.join(',')||''}|${inkRoute.arrow?.to??''}|${inkRoute.nuclear?.join(',')||''}`:'';
    const routesKey=this.game.routes.length?this.game.routes.map(r=>r.trader?r.id:`${r.from}>${r.to}`).join(','):'';
    const marksContentKey=[staticKey,this.borderKey,this.width,this.height,this.dpr,this.hovered,this.hoveredUnit?1:0,this.planningLensRevision||0,this.placementLabels?.map(s=>s.tile+':'+(s.blocked?0:1)).join(',')||'',this.mapLens||'none',this._lensInputKey,this.zoneRevision,ordersKey,previewKey,routesKey,this.workshopPreview?.join(',')||''].join('|');
    const origin=this.groundMarksOrigin,margin=marksMoving?pad:0;
    const canShiftMarks=marksMoving&&!rebuildStatic&&origin?.key===marksContentKey&&!outside(origin.cam,origin.zoom,origin.margin);
    // Only shrink the projected ink on wide sweeps. Labels and portraits
    // live on a separate canvas and keep their original pixel density.
    const movingInk=!this.reduced&&this.mapFx?.panScale&&marksMoving;
    const travel=camMoved?Math.hypot(this.cam.x-prevCamera.x,this.cam.y-prevCamera.y)*this.zoom:0;
    const wideSweep=this.isDragging&&this.zoom<2.1&&(!auto||level||travel>7)&&
      !this.placementLabels?.length&&!this.settlementLens?.size;
    const ms=this.marksScale=!movingInk ? 1 : this.wheelZooming ? .5 : wideSweep ? .7 : 1;
    const marks=this.groundMarksCanvas,w=Math.max(1,Math.round((this.width+2*margin)*this.dpr*ms)),h=Math.max(1,Math.round((this.height+2*margin)*this.dpr*ms));
    const groundMarksKey=marksContentKey+'|'+this.zoom+'|'+ms+'|'+this.cam.x+'|'+this.cam.y;
    const rebuildMarks=!canShiftMarks&&(rebuildStatic||marks.width!==w||marks.height!==h||this.groundMarksKey!==groundMarksKey||this.visibleCopies.some(cycle=>!this.staticLayers.get(cycle)?.ready));
    const planningCopies=rebuildMarks&&(this.placementLabels?.length||this.settlementLens?.size)?[]:null;
    let gc=null;
    if(rebuildMarks){if(marks.width!==w||marks.height!==h){marks.width=w;marks.height=h;}gc=marks.getContext('2d');gc.resetTransform();gc.clearRect(0,0,w,h);const pixel=this.dpr*ms;gc.setTransform(pixel,0,0,pixel,margin*pixel,margin*pixel);}
    const villageSites=rebuildStatic?[]:null;
    if(rebuildStatic){this.riverlands?.begin();this.paintedLights?.clear();}
    if(rebuildStatic)this.worldSprites.begin('static');this.worldSprites.begin('dynamic');this.unitShadows.begin();if(!this.painted)this.civilians.begin();
    for(const cycle of this.visibleCopies){this.renderOffset=cycle*this.cameraBounds.period;
    const viewport=this.viewportTiles();
    let layer=this.staticLayers.get(cycle);if(!layer){layer={canvas:document.createElement('canvas'),ground:document.createElement('canvas'),labels:[],ready:false};this.staticLayers.set(cycle,layer);}
    if(rebuildStatic||!layer.ready){
      const lc=layer.canvas,w=Math.max(1,Math.ceil((this.width+2*pad)*this.dpr)),h=Math.max(1,Math.ceil((this.height+2*pad)*this.dpr));if(lc.width!==w||lc.height!==h){lc.width=w;lc.height=h;}
      const sc=lc.getContext('2d');sc.setTransform(1,0,0,1,0,0);sc.clearRect(0,0,w,h);sc.setTransform(this.dpr,0,0,this.dpr,pad*this.dpr,pad*this.dpr);const start=this.labelBlocks.length;
      const ground=layer.ground;
      if(ground.width!==w||ground.height!==h){ground.width=w;ground.height=h;}
      const ink=this.groundCtx=ground.getContext('2d');
      // Chromium can reuse the last bitmap after a full clear with no
      // further draws (e.g. all streets lost to fog). Force a partial clear.
      ink.resetTransform();
      ink.clearRect(0,0,w,h-1);
      ink.clearRect(0,h-1,w,1);
      ink.setTransform(this.dpr,0,0,this.dpr,pad*this.dpr,pad*this.dpr);
      this.staticPaintingPad=pad;try{this.drawStaticOverlay(sc,this.viewportTiles(pad),villageSites);}finally{this.staticPaintingPad=0;}layer.labels=this.labelBlocks.splice(start);layer.cam={...this.cam};layer.zoom=this.zoom;layer.pad=pad;layer.ready=true;this.staticFrames=(this.staticFrames||0)+1;
    }else{this.unitOnlyFrames=(this.unitOnlyFrames||0)+1;}
    const scale=this.zoom/layer.zoom;
    const shift=this.project(layer.cam.x,layer.cam.y);
    const dx=shift.x-scale*this.width/2,dy=shift.y-scale*this.height/2;
    let sx=scale,sy=scale,skew=0,x0=dx,y0=dy;
    if(auto&&this.viewAngle&&scale===1&&(dx||dy)){
      // First-order expansion of the perspective transform around the centre.
      // Restore the exact raster on release; never resample a previous frame.
      const t=cameraPan(this,layer.cam);
      sx=1/(1-t.depth);sy=sx*sx;
      skew=t.x*this.viewAngle.run/(this.focal*this.viewAngle.rise)*sy;
      x0=dx+(1-sx)*this.width/2-skew*this.height/2;
      y0=dy+(1-sy)*this.height/2;
    }
    for(const rect of layer.labels)this.labelBlocks.push({...rect,x:rect.x*sx+rect.y*skew+x0,y:rect.y*sy+y0,width:rect.width*sx,height:rect.height*sy,scale});
    const left=x0-layer.pad*(sx+skew),top=y0-layer.pad*sy;
    c.save();c.setTransform(sx,0,skew,sy,Math.round(left*this.dpr),Math.round(top*this.dpr));c.drawImage(layer.canvas,0,0);c.restore();
    // Hover changes only the highlight and name. Keep the settlement and
    // street batches intact when the pointer crosses an otherwise static map.
    const hover=this.game.map.tiles[this.hovered];
    if(this.showResources&&this.zoom>RESOURCE_NAME_ZOOM&&hover?.resource&&!hover.hidden&&this.selected?.tile!==hover.id&&this.inView(hover)){
      drawResourceLabel(c,hover,this.resourceAnchor(hover),RESOURCES[hover.resource]?.name||hover.resource);
    }
    if(rebuildMarks){
      gc.save();gc.transform(sx,0,skew,sy,left,top);
      gc.drawImage(layer.ground,0,0,layer.ground.width/this.dpr,layer.ground.height/this.dpr);gc.restore();
      // Trade routes form a light animated layer above the cached overlay.
      this.drawRouteOverlay(gc);
    }
    let candidates=0;
    if(this.waitingMovementView===undefined){
    const unitTiles=new Set(viewport.map(t=>t.id));
    // Elevated idle aircraft can be visible above an off-screen ground tile.
    for(const u of this.airUnits||[])unitTiles.add(u.tile);
    for(const u of this.movingUnits)if(UNITS[u.type]?.domain==='air'||unitTiles.has(u.activity.to))unitTiles.add(u.tile);
    for(const e of this.effects)if(e.kind==='attack'&&(UNITS[e.actor.type]?.domain==='air'||unitTiles.has(e.target?.tile))){
      unitTiles.add(this.unitsById.get(e.actor.id)?.tile??e.actor.tile);
    }
    // Legacy multi-tile journeys can cross the viewport while their logical
    // destination lies outside it. Keep these moving groups as candidates.
    for(const id of this.unitJourneys.keys()){const u=this.unitsById.get(id);if(u)unitTiles.add(u.tile);}
    for(const id of this.spectatorMotion.ids()){const u=this.unitsById.get(id);if(u)unitTiles.add(u.tile);}
    this.parkedCounts??=new Map();this.parkedCounts.clear();
    for(const tile of unitTiles){
      let units=this.unitIndex.get(tile);
      if(!units)continue;
      const airport=this.game.map.tiles[tile].district?.item==='airport';
      if(units.length>1&&(airport||units.some(u=>u.carrierId!==undefined))){
        const parked=units.filter(u=>(airport||u.carrierId!==undefined)&&UNITS[u.type].domain==='air'&&!u.activity&&!this.unitJourneys.has(u.id)&&!this.effectsByUnit.has(u.id)&&!this.spectatorMotion.tracks.has(u.id));
        if(parked.length>(airport?1:2)){
          const lead=parked.find(u=>this.selected?.type==='unit'&&u.id===this.selected.id)||parked.find(u=>!u.acted&&u.moves>0)||parked[0];
          this.parkedCounts.set(lead.id,parked.length);
          units=units.filter(u=>u===lead||!parked.includes(u));
        }
      }
      candidates+=units.length;this.drawUnits(c,tile,units);
    }
    for(const effect of this.effects){
      if(autonomous&&effect.started>actionTime&&!effect.holdUntilHit)continue;
      if(effect.kind==='death'||effect.kind==='work'&&effect.retired)
        this.drawUnits(c,effect.actor.tile,[effect.actor],effect);
    }
    this.drawActionEffects(c);
    }
    if(this.strikeState){
      this.unitHits=this.unitHits.filter(h=>!h.unit?.strikeEcho);
      this.unitBadges=this.unitBadges.filter(h=>!h.unit?.strikeEcho);
    }
    this.unitCullingStats={total:this.game.units.length,candidates};
    this.drawRouteDots(c);
    if(this.supplyUnit!=null&&this.selected?.type==='unit'&&this.selected.id===this.supplyUnit)
      this.drawSupplyLine(c,this.unitsById.get(this.supplyUnit)?.supply);
    if(rebuildMarks){
      this.drawLensOverlay(gc,viewport);
      if(planningCopies)planningCopies.push({cycle,tiles:viewport});
      this.drawPlanningBorders(gc,viewport);
      // Unit rings are painted at the interpolated sprite position in drawUnits.
      // A tile outline here would jump ahead to the authoritative destination.
      const selected=this.selected?.type==='unit'?null:this.selected?.tile??this.selected;if(typeof selected==='number')this.highlight(gc,selected,'#ffe0a0',2.2);
      if(!this.strikeLens&&!this.placementLabels?.[0]?.buyTile&&this.hovered!==null&&this.hovered!==selected&&!this.hoveredUnit)this.highlight(gc,this.hovered,'#f1ecd1',this.placementLabels?.length?2.4:1);
      if(zone&&!this.placementLabels?.length)this.drawTargetZone(gc,zone);
      else if(!this.placementLabels?.length)this.drawMarchRange(gc);
      if(!zone&&!this.placementLabels?.length)for(const order of this.orders){const id=typeof order==='number'?order:order.tile;if(order.type==='move'||order.type==='nuke'||order.declareAgainst!==undefined)continue;this.highlight(gc,id,['attack','attackCityState','cityAttack'].includes(order.type)?'#f49676':'#d8e9af',1.8);}
      // Workshop list hover: the legal plots of the hovered district or wonder.
      if(!this.placementLabels?.length)for(const id of this.workshopPreview||[])this.highlight(gc,id,'#f3c55b',2.6);
    }
    const city=this.selected?.type==='city'?this.citiesById?.get(this.selected.id):null;
    if(city&&!this.placementLabels?.length&&this.zoom>.5)for(const id of city.worked||[]){const tile=this.game.map.tiles[id];if(!tile||tile.hidden||!this.inView(tile))continue;const p=this.screen(tile);c.fillStyle='#dbe9b7';c.font='bold 12px sans-serif';c.textAlign='center';c.fillText('●',p.x,p.y-20*this.zoom);}
    if(rebuildMarks)this.drawMarchPath(gc);
    }this.renderOffset=0;
    if(planningCopies)this.drawPlanningBands(gc,planningCopies,{behind:true});
    this.riverlands?.beginRoutes();
    this.drawTraders(c);
    this.riverlands?.endRoutes();
    if(rebuildStatic){this.worldSprites.end('static');this.villageModel?.sync(this,villageSites);this.riverlands?.finish();}
    this.streetClearance?.end(rebuildStatic);
    this.worldSprites.end('dynamic');this.unitShadows.end();if(!this.painted)this.civilians.end();
    const depthSceneKey=`${this.terrainRevision}:${this.copyRevision}:${this.showGrid?1:0}:${this.showResources?1:0}`;
    if(!this.groundDepthReady||this.depthCameraKey!==depthCameraKey||this.depthSceneKey!==depthSceneKey){
      // The reference depth includes connected relief (including mountain terrain)
      // but excludes trees and structures so raised objects hide the ground ink.
      if(this._groundExcludeKey!==depthSceneKey){
        const scenery=group=>group.children.filter(mesh=>mesh.isInstancedMesh||mesh.userData.inundation);
        this._groundExclude=[this.structureGroup,this.resourceGroup,this.worldSprites.group,this.unitShadows.mesh,...scenery(this.terrainGroup),...[...this.worldCopies.values()].flatMap(root=>[root.children[1],root.children[2],...scenery(root.children[0])])];
        this._groundExcludeKey=depthSceneKey;
      }
      this.contactPass.captureGround(this.scene,this.camera,this._groundExclude);this.groundDepthReady=true;this.depthCameraKey=depthCameraKey;this.depthSceneKey=depthSceneKey;
    }
    for(const cycle of this.staticLayers.keys())if(!this.visibleCopies.includes(cycle))this.staticLayers.delete(cycle);
    if(rebuildMarks){
      this.groundMarksKey=groundMarksKey;
      this.groundMarksOrigin={cam:{...this.cam},zoom:this.zoom,margin,key:marksContentKey};
      this.contactPass.setGroundMarks(marks);
    }
    const source=this.groundMarksOrigin;
    if(source){
      // The texture's V axis runs in the opposite direction to canvas Y.
      const w=this.width+2*source.margin,h=this.height+2*source.margin,s=source.zoom/this.zoom;
      const u=this.width*s/w,v=this.height*s/h;
      if(this.viewAngle&&(this.wheelZooming||auto&&s===1)){
        // Convert the focal distance change into the same depth shift as a
        // camera dolly. The shader divides by the true depth of each pixel.
        const t=cameraPan(this,source.cam),du=this.width/w,dv=this.height/h;
        this.contactPass.setGroundMarksTransform((1-du)/2,(1-dv)/2,du,dv,t.x/this.width,-t.y/this.height,t.depth+1/s-1);
      }else{
        const offset=this.project(source.cam.x,source.cam.y);
        this.contactPass.setGroundMarksTransform((1-u)/2-(offset.x-this.width/2)*s/w,
          (1-v)/2+(offset.y-this.height/2)*s/h,u,v);
      }
    }
    this.groundFrameKey=groundKey;renderWorld(this.isDragging||marksMoving);
    if(!landMode){
      const aim=this.combatAim||this.orderPreview?.arrow;
      if(aim){
        const {tiles}=this.game.map;
        const to=this.screenNear(tiles[aim.to],aim);
        const layer=this.combatLayer??=document.getElementById('combat-arrow');
        paintAttackArrow(layer,this.screenNear(tiles[aim.from],to),to,aim,this.dpr,SY);
      }else if(this.combatLayer)this.combatLayer.hidden=true;
      this.drawUnitBadges(c);this.drawUnitLabels(c);
    }
    this.drawPlacementLabels(c);this.drawMarchLabels(c);this.drawMovementReplay(c);this.drawMinimap();
    if(this.villageNotices?.length)this.drawVillageNotices(c);
    if(this.wheelPaintPending){this.wheelPaintPending=false;this.scheduleWheelSettle();}
  }
  drawVillageNotices(c){
    const now=performance.now(),placed=[];
    c.save();c.font='bold 15px "Microsoft YaHei", sans-serif';c.textAlign='center';c.textBaseline='middle';
    for(const e of this.villageNotices){
      const tile=this.game.map.tiles[e.actor.tile];if(!tile||tile.hidden)continue;
      const loc=this.position(tile),f=Math.min(1,(now-e.started)/2800);
      const text=localizedText(e.detail)+'  ·  '+localizedText('时代分')+' +'+e.points;
      const w=Math.min(this.width-20,Math.ceil(c.measureText(text).width)+26);
      for(const copy of this.visibleCopies){
        const p=this.project(loc.x+copy*this.cameraBounds.period,loc.y,this.heightAt(tile)),x0=p.x;if(x0<0||x0>this.width||p.y<0||p.y>this.height)continue;
        const x=Math.max(w/2+8,Math.min(this.width-w/2-8,x0));
        let y=Math.max(42,p.y-Math.max(51,39*this.zoom)-(this.reduced?0:44*f));
        while(placed.some(b=>Math.abs(x-b.x)<(w+b.w)/2&&Math.abs(y-b.y)<33))y-=34;
        placed.push({x,y,w});
        c.globalAlpha=Math.min(1,f*18,(1-f)*6);
        c.fillStyle='rgba(20,29,34,.94)';c.strokeStyle='#d9b972';c.lineWidth=1.2;
        c.beginPath();c.roundRect(x-w/2,y-15,w,30,8);c.fill();c.stroke();
        c.fillStyle='#ffe7a9';c.fillText(text,x,y+1,w-20);
      }
    }
    c.restore();
  }
  drawStaticOverlay(c,viewport,villageSites){
    for(const t of viewport)if(!t.hidden&&this.inView(t)){
      const p=this.screen(t),city=t.district&&this.citiesById?.get(t.district.city),unique=uniqueDistrictKey(t,city);
      const model=this.riverlands?.place(t,unique,city);
      this.riverlands?.wayside.dress(t,model,city);
      if(t.village&&!model)placeVillage(this,t,villageSites);
      if(t.cityState)drawCityStateLabel(this,c,t);
      if(t.fort&&this.zoom>.55){
        const w=22*this.zoom,y=p.y+7*this.zoom;
        c.fillStyle='#142a31';c.fillRect(p.x-w/2,y,w,3);
        c.fillStyle='#cdb47e';c.fillRect(p.x-w/2,y,w*Math.min(1,t.fort.hp/160),3);
      }
      if(t.pillaged&&t.district?.kind!=='wonder'||t.roadPillaged){c.fillStyle='#dca38b';c.font='12px sans-serif';c.fillText('×',p.x+18*this.zoom,p.y+5);}
      if(this.showResources&&t.resource&&this.zoom>.55)this.drawResource(c,t,p);
      if(this.showYields&&this.zoom>.5&&!t.surveyed&&!t.cityId&&!t.district){c.font='10px Georgia';c.textAlign='center';c.fillStyle=t.visible===false?'#b9c2ae':'#f5e9c3';c.fillText(this.yieldLabel(t),p.x,p.y+25*this.zoom);}
      if(t.camp){c.fillStyle='#d5866f';c.font='15px Georgia';c.fillText('⚑',p.x+12,p.y-18*this.zoom);}
    }
    // A city core stays readable below district LOD. Its individual lots,
    // cabs and trees should leave with the surrounding district detail.
    if(this.zoom>=MODEL_ZOOM)this.riverlands?.streets.paint(this,viewport);
    if(this.showBorders)this.drawCityBorders(this.groundCtx);
    for(const site of cityDams(this)){
      const p=projectDam(this,site),pad=(this.staticPaintingPad||0)+64,z=this.zoom;
      if(p.x<-pad||p.x>this.width+pad||p.y<-pad||p.y>this.height+pad)continue;
      drawDamWaterContact(this,this.groundCtx,site);
      if(this.riverlands?.wayside.dam(site))continue;
      simpleSite(this.riverlands,'dam',null,site.x,site.z,this.surfaceHeight(site.x,site.z));
    }
    for(const city of this.game.cities)if(this.inView(this.game.map.tiles[city.tile]))this.drawCityOverlay(c,city);

    this.drawRememberedCities(c);
    drawGeography(this,c,viewport);
  }
  drawLensOverlay(c,viewport){
    if(!this.mapLens||this.mapLens==='none'||!this.cornerVertices)return;
    const opinionByCity=this.mapLens==='opinion'?new Map((this.game.opinion||[]).map(o=>[o.city,o])):null;
    c.save();
    for(const t of viewport){
      if(t.hidden||t.owner==null)continue;
      const cid=t.territoryCity??t.cityId,city=cid!=null?this.citiesById?.get(cid):null;
      if(!city)continue;
      let fill=null;
      if(this.mapLens==='loyalty'){
        const l=city.loyalty??100;
        fill=l>=85?'rgba(78,168,108,.28)':l>=55?'rgba(218,176,72,.32)':'rgba(214,76,68,.38)';
      }else if(this.mapLens==='opinion'){
        const op=opinionByCity?.get(city.id);if(!op)continue;
        fill=op.foreign>op.own?'rgba(214,72,78,.38)':op.net>=6?'rgba(74,174,196,.30)':'rgba(196,174,110,.20)';
      }
      if(fill)this.fillTile(c,t.id,fill);
    }
    c.restore();
  }
  drawMarchLabels(c){
    const stops=marchStops(this.orderPreview||this.marchOrder);if(!stops.length)return;
    const period=this.game.map.wrapX?this.cameraBounds.period:0,labels=[];
    for(const stop of stops){const t=this.game.map.tiles[stop.tile];if(!t||t.hidden)continue;const loc=this.position(t);
      for(const copy of this.visibleCopies){const p=this.project(loc.x+copy*period,loc.y,this.heightAt(t)),x=p.x;if(x>=-30&&x<=this.width+30&&p.y>=-20&&p.y<=this.height+20)labels.push({...stop,x,y:p.y});}
    }
    drawMarchBadges(c,labels,this.game.turn,this.zoom<.7);
  }
  drawCityBorders(c){
    const selected=this.selected?.type==='city'?this.selected.id:null;
    // The ground pass tone-maps the pale keyline as well as the country ink.
    c.save();c.globalAlpha*=.84;
    this.strokeBorderPaths(c,this.countryBorderPaths||[]);
    c.restore();
    if(selected!==null){if(this.selectedBorderKey!==selected){this.selectedBorderKey=selected;this.selectedBorderPaths=this.traceBorderEdges(this.cityEdges.filter(e=>e.cities.includes(selected)));}this.strokeBorderPaths(c,this.selectedBorderPaths,true);}
  }
  projectBorderVertex([x,h,z]){return this.project(x+(this.renderOffset||0),z,h);}
  fillTile(c,id,color){
    const p=this.position(this.game.map.tiles[id]);
    c.beginPath();
    for(const [dx,dz] of HEX_SECTORS){
      const x=p.x+dx,z=p.y+dz,v=this.cornerVertices.get(key(x,z));
      const q=this.projectBorderVertex([x,v?.height||0,z]);
      c.lineTo(q.x,q.y);
    }
    c.closePath();c.fillStyle=color;c.fill();
  }
  highlight(c,id,color,width){
    const t=this.game.map.tiles[id];if(!t||t.hidden)return;
    const p=this.position(t),hover=color==='#f1ecd1',gold=hover||color==='#ffe0a0';
    c.save();c.beginPath();
    for(let i=0;i<6;i++){
      const angle=(i*60-30)*Math.PI/180,x=p.x+Math.cos(angle)*R,z=p.y+Math.sin(angle)*R;
      const v=this.cornerVertices?.get(key(x,z)),pt=this.projectBorderVertex([x,v?.height||0,z]);
      if(i)c.lineTo(pt.x,pt.y);else c.moveTo(pt.x,pt.y);
    }
    c.closePath();c.lineJoin='round';c.clip();
    c.fillStyle=gold?(this.floodSites?.has(id)?'#ffe7a509':hover?'#ffe7a527':'#ffc75636'):color+'22';c.fill();
    const size=Math.max(.72,Math.min(2.6,this.zoom));
    for(const w of [14,8,4]){
      c.lineWidth=w*size;c.strokeStyle=gold?'#ffca611f':color+'18';c.stroke();
    }
    c.lineWidth=width*1.7;c.strokeStyle=gold?(hover?'#ffde87a0':'#ffe192'):color+'aa';c.stroke();
    c.restore();
  }
  drawCityOverlay(c,city){
    if(this.placementLabels?.[0]?.buyTile&&this.selected?.id===city.id)return;
    const p=this.screen(this.game.map.tiles[city.tile]),owner=cityOwnerView(this.game,city.owner);if(this.zoom<.35){c.beginPath();c.arc(p.x,p.y,3.5,0,Math.PI*2);c.fillStyle=owner.color;c.fill();return;}
    const roof=this.riverlands?.cityRises?.get(city.tile);
    const gap=roof?Math.max(40*this.zoom-12,roof*this.zoom+4):40*this.zoom-12;
    const size=cityLabelSize(c,city),x=p.x-size.width/2,y=p.y-gap-size.height;
    this.labelBlocks.push(drawCityLabel(c,city,owner,x,y,()=>{this.dirty=true;}));
    const pressure=drawCityPressure(c,city,p.x,p.y+30*this.zoom);if(pressure)this.labelBlocks.push(pressure);
  }
  drawTraders(c){
    // Assigned merchants are route decoration, not selectable parties.
    if(this.zoom<.48)return;
    const routes=[...(this.game?.routes||[]),...(this.game?.tradeRoutes||[]).filter(r=>r.foreign&&r.currentTile!=null)];if(!routes.length)return;
    const clock=this.simulationClock?.autonomous?this.actionTime:this.time;
    const period=this.game.map.wrapX?R*SQ*this.game.map.width:0;

    c.save();
    for(const r of routes){
      const fromC=this.citiesById?.get(r.from),toC=this.citiesById?.get(r.to);if(r.currentTile==null&&!(r.path?.length>1)&&(!fromC||!toC))continue;
      const path=r.currentTile!=null?[r.currentTile,r.currentTile]:Array.isArray(r.path)&&r.path.length>1?r.path:[fromC.tile,toC.tile];
      const len=path.length-1,speed=.24,targetStep=r.step||0;
      let step=this.reduced?targetStep:((clock*speed+(r.id*0.17))%(len*2)),moving=!this.reduced;
      if(r.trader||r.currentTile!=null){
        this._merchantProgress??=new Map();
        if(this._merchantProgress.size>128)this._merchantProgress.clear();
        let previous=this._merchantProgress.get(r.id);
        if(!previous||previous.len!==len)previous={step:targetStep,from:targetStep,start:clock,len};
        else if(previous.step!==targetStep){previous={step:targetStep,from:(targetStep-previous.step+2*len)%(2*len)===1?previous.step:targetStep,start:clock,len};}
        this._merchantProgress.set(r.id,previous);
        const advance=previous.step===previous.from?0:1;
        moving=moving&&advance===1&&clock-previous.start<.4;
        step=this.reduced?targetStep:(previous.from+advance*Math.max(0,Math.min(1,(clock-previous.start)*2.5)))%(len*2);
      }
      const phase=step/len;
      const tPos=phase<=1?phase*len:(2-phase)*len,idx=Math.min(len-1,Math.max(0,Math.floor(tPos))),frac=tPos-idx;
      const tA=this.game.map.tiles[path[idx]],tB=this.game.map.tiles[path[idx+1]];
      if(!tA||!tB||tA.hidden||tB.hidden)continue;
      const pA=this.position(tA),pB=this.position(tB);
      if(period)pB.x+=Math.round((pA.x-pB.x)/period)*period;
      const wx=pA.x+(pB.x-pA.x)*frac,wy=pA.y+(pB.y-pA.y)*frac;
      const current=this.tileAtWorld(wx,wy);
      if(!current||current.hidden||current.visible===false)continue;

      for(const cycle of this.visibleCopies){
        const {x:sx,y:sy}=this.project(wx+cycle*(this.cameraBounds?.period||0),wy);
        if(sx<-48||sx>this.width+48||sy<-48||sy>this.height+48)continue;
        const naval=isWater(tA)||isWater(tB);
        // An assigned merchant is scenery, never a second selectable unit.
        if(!naval||isWater(current)){
          const position={x:wx,y:wy},heading=Math.atan2(pB.y-pA.y,pB.x-pA.x)+(phase>1?Math.PI:0);
          if(tA.id!==tB.id&&tA.visible!==false&&tB.visible!==false&&tA.road&&tB.road&&tA.railroad&&tB.railroad&&
            !tA.roadPillaged&&!tB.roadPillaged&&dist(tA,tB,this.game.map)===1&&
            this.riverlands?.freight(r.id,cycle,wx,wy,heading))continue;
          const journey={position,heading,stage:moving?'move':'idle',weight:moving?1:0,phase:step*1.7*Math.PI*2};
          const merchant={type:'trader',id:`route:${r.id}`,hp:100};
          // Foreign routes only expose the owner's public era. Never use the viewer's techs.
          const owner=this.game.players[r.owner];
          const transport=naval?((owner?.era??civilizationEra(owner))>=4?'cargo':'wood'):null;
          const saved=this.renderOffset;
          this.renderOffset=cycle*(this.cameraBounds?.period||0);
          try{
            const p=this.projectGround(wx,wy);
            const lane=streetOffset(this,wx,wy);
            Object.assign(p,this.project(wx+this.renderOffset+lane.x,wy+lane.z,this.surfaceHeight(wx,wy)));
            if(this.civilians.place(merchant,journey,p,journey.stage,moving?step*1.7:clock*.24,
              null,null,false,unitScaleAt(this.zoom),this.unitGroundShadowTrial&&!window.__noRelight,
              null,null,{ground:position,transport,lane}))continue;
          }finally{this.renderOffset=saved;}
        }
      }
    }
    c.restore();
  }
  // Ground bands show availability. Only comparable yields and interactive land controls need map ink.
  drawPlacementLabels(c){
    const labels=this.placementLabels;if(!labels?.length||!this.game)return;
    if(!labels[0].buyTile&&!labels[0].yieldKey)return;
    const z=Math.max(.7,Math.min(1.25,this.zoom));
    const selectedRoute=labels[0]?.buyTile&&!labels[0]?.worker&&labels.find(l=>l.chosen);
    if(labels[0]?.buyTile){this.landLabels=labels;this.landHits=[];}
    c.save();c.textAlign='center';c.textBaseline='middle';
    const savedOffset=this.renderOffset;try{for(const cycle of this.visibleCopies||[0]){
    this.renderOffset=cycle*(this.cameraBounds?.period||0);
    for(const label of labels){const t=this.game.map.tiles[label.tile];if(!t||t.hidden||t.visible===false||!this.inView(t))continue;const p=this.screen(t);
      if(label.buyTile){
        const selected=label.chosen||label.bridge,hovered=this.hovered===label.tile;
        c.globalAlpha=selectedRoute&&!selected&&!hovered?.40:1;
        drawLandPrice(this,c,label,p,z*(label.via!==undefined?.90:1));continue;
      }
      if(label.blocked||!label.adjacency||!Number.isFinite(label.adjacency)||!Object.hasOwn(LENS_YIELD_ART,label.yieldKey))continue;
      const art=LENS_YIELD_ART[label.yieldKey],glyph=lensYieldGlyph(label.yieldKey);
      const value=signedYield(label.adjacency);
      const text=glyph?(label.symbolOnly?'':value):localizedText(art.short)+' '+value;
      const iconSize=glyph?(text?15:18)*z:0,gap=glyph&&text?2*z:0;
      c.font=`bold ${Math.round(13*z)}px "Segoe UI",sans-serif`;
      const content=c.measureText(text).width+iconSize+gap,ink=label.best?'#ffdf8b':art.ink;
      const x=p.x+(iconSize+gap)/2,y=p.y+.5;
      c.lineJoin='round';c.lineCap='round';
      if(glyph){
        c.save();c.translate(p.x-content/2,p.y-iconSize/2);c.scale(iconSize/24,iconSize/24);
        c.lineWidth=5.6;c.strokeStyle='#102127';c.stroke(glyph);
        c.lineWidth=2.6;c.strokeStyle=art.ink;c.stroke(glyph);c.restore();
      }
      if(!text)continue;
      c.strokeStyle='#102127';c.lineWidth=3*z;c.strokeText(text,x,y);
      c.fillStyle=ink;c.fillText(text,x,y);
    }
    }}finally{this.renderOffset=savedOffset;c.restore();}
  }
  drawUnitBadges(c){
    if(!this.painted)clearDeckBadges(this.unitBadges);
    // At shallow pitches a badge can cover a city two rows behind it.
    // Move both the glyph and its hit rectangle off the attackable centre.
    const cities=this.orders.filter(o=>o.targetCity!=null&&o.tile!=null).map(o=>this.game.map.tiles[o.tile]);
    for(const entry of this.unitBadges){
      const {unit,y,scale,color,active,ready,promotion}=entry;
      let x=entry.x;
      for(const city of cities){
        if(!city||unit.tile===city.id)continue;
        const p=this.screenNear(city,entry);
        if(Math.abs(p.y-y)<26&&Math.abs(p.x-x)<28)x=p.x+(x<p.x?-36:36);
      }
      const badgeScale=Math.max(.53-.1*(entry.compact||0),Math.min(active ? .84:.74,scale*.79))*(this.strikeLens ? .86:1);
      const badge=drawUnitBadge(c,unit.type,x,y,color,{scale:badgeScale,active,ready,secondary:this.game.players[unit.owner]?.secondaryColor});
      if(unit.formation==='corps'||unit.formation==='army'){
        const stars=unit.formation==='army'?'★★★':'★★';
        c.save();c.font=`700 ${Math.round(9*badgeScale)}px Georgia,serif`;c.textAlign='center';
        c.fillStyle='#14181c';c.fillText(stars,x+1,y-14*badgeScale+1);
        c.fillStyle='#f5d98a';c.fillText(stars,x,y-14*badgeScale);c.restore();
      }
      const count=this.parkedCounts?.get(unit.id);
      if(count){
        c.save();c.translate(x-12*badgeScale,y+12*badgeScale);c.scale(badgeScale,badgeScale);
        c.fillStyle='#123052';c.strokeStyle='#ecd49c';c.lineWidth=1.2;
        c.beginPath();c.arc(0,0,9,0,2*Math.PI);c.fill();c.stroke();
        c.fillStyle='#ffedbf';c.font='bold 13px Georgia,serif';c.textAlign='center';c.textBaseline='middle';c.fillText(String(count),0,1);c.restore();
      }
      // Keep the original click target while reducing the painted area.
      const pad=Math.max(0,Math.min(20,Math.max(14,scale*21.6))-badge.width/2);
      const hit={x:badge.x-pad,y:badge.y-pad,width:badge.width+2*pad,height:badge.height+2*pad,unit,kind:'badge'};
      this.unitHits.push(hit);this.labelBlocks.push(badge);
      if(!promotion)continue;
      const bx=x+23*badgeScale,size=Math.max(.76,badgeScale);
      c.save();c.fillStyle='#173135';c.strokeStyle='#f3d38e';c.lineWidth=1.3*size;
      c.beginPath();c.arc(bx,y,7*size,0,Math.PI*2);c.fill();c.stroke();
      c.beginPath();c.moveTo(bx-4*size,y+1*size);c.lineTo(bx,y-3*size);c.lineTo(bx+4*size,y+1*size);c.moveTo(bx,y-3*size);c.lineTo(bx,y+4*size);c.stroke();c.restore();
      this.unitHits.push({unit,kind:'promotion',x:bx-10,y:y-10,width:20,height:20});
    }
  }
  unitPose(unit,time=this.actionTime){
    const carrier=unit.carrierId===undefined?null:this.unitsById?.get(unit.carrierId);
    if(carrier&&!unit.activity)return {...this.unitPose(carrier,time),stage:'idle',weight:0};
    if(this.game.realtime&&['move','rebase'].includes(unit.activity?.action.type)){
      const a=unit.activity,from=this.position(this.game.map.tiles[a.from]),to=this.position(this.game.map.tiles[a.to]),f=Math.max(0,Math.min(1,(time-a.started)/Math.max(.001,a.ends-a.started))),heading=Math.atan2(to.y-from.y,this.game.map.wrapX?to.x-from.x-Math.round((to.x-from.x)/(R*SQ*this.game.map.width))*R*SQ*this.game.map.width:to.x-from.x);
      if(this.game.map.wrapX)to.x+=Math.round((from.x-to.x)/(R*SQ*this.game.map.width))*R*SQ*this.game.map.width;
      this.unitFacings.set(unit.id,heading);return {position:{x:from.x+(to.x-from.x)*f,y:from.y+(to.y-from.y)*f},heading,stage:f<1?'move':'idle',weight:f<1?1:0,phase:Math.max(0,time-a.started)*Math.PI*3.4,settle:0,done:f===1};
    }
    const spectatorPose=this.spectatorMotion.sample(unit.id,id=>this.position(this.game.map.tiles[id]));if(spectatorPose)return spectatorPose;
    const journey=this.unitJourneys.get(unit.id);
    if(journey&&(journey.occupation===undefined||time>=journey.started))return sampleJourney(journey,time);
    const turn=this.unitTurns.get(unit.id),f=turn?Math.max(0,Math.min(1,(time-turn.started)/turn.duration)):1;
    return {position:journey?.points[0]??this.position(this.game.map.tiles[unit.tile]),heading:turn?turn.from+angleDelta(turn.from,turn.to)*f*f*(3-2*f):this.unitFacings.get(unit.id)??initialHeading(unit.type),stage:turn&&f<1?'turn':'idle',weight:0,phase:0,settle:0,done:!turn||f===1};
  }
  tileAtWorld(x,z){
    const r=(z-90)/(R*1.5),q=(x-75)/(R*SQ)-r/2;let rx=Math.round(q),rz=Math.round(r),ry=Math.round(-q-r);const dx=Math.abs(rx-q),dy=Math.abs(ry+q+r),dz=Math.abs(rz-r);if(dx>dy&&dx>dz)rx=-ry-rz;else if(dz>dy)rz=-rx-ry;
    const map=this.game.map,col=rx+Math.floor(rz/2);
    if(col>=0&&col<map.width&&rz>=0&&rz<map.height){
      const tile=map.tiles[rz*map.width+col];
      if(tile?.q===rx&&tile.r===rz)return tile;
    }
    return this.index.get(`${rx},${rz}`);
  }
  drawUnits(c,tile,units,ghost=null){
    const t=this.game.map.tiles[tile];if(!t||t.hidden)return;
    const names=!ghost&&this.showUnitNames&&this.zoom>.5,baseScale=Math.max(.12,unitScaleAt(this.zoom)),spread=56*unitScaleAt(this.zoom)/1.15;
    // The carrier owns the tile centre. Draw it first, even when the older
    // unit in a save is its aircraft. Never mutate the cached per-tile list.
    const carrier=units.length>1&&!ghost&&units.find(v=>UNITS[v.type].airCapacity);
    if(carrier)units=[carrier,...units.filter(v=>v!==carrier).sort((a,b)=>a.id-b.id)];
    let ship;
    for(let index=0;index<units.length;index++){
      const civilian=hasMiniature(units[index].type);
      if(t.visible===false)continue;
      const u=units[index],spec=UNITS[u.type],color=this.game.players[u.owner]?.color||(u.cityState?'#adbdc1':'#de806c'),effects=this.effectsByUnit?.get(u.id)||this.effects.filter(e=>e.actor.id===u.id&&this.actionTime>=e.started),attack=effects.findLast(e=>e.kind==='attack'),hurt=effects.findLast(e=>e.kind==='hurt'),work=effects.findLast(e=>e.kind==='work'),pose=this.unitPose(u),ground=pose.position;

      const deckHost=carrier&&u.carrierId===carrier.id&&!attack&&pose.stage!=='move'?carrier:null;
      const scale=baseScale*(deckHost?.64:1);
      if(u.type==='drone'&&attack){const target=this.position(this.game.map.tiles[attack.target.tile]);if(this.game.map.wrapX)target.x+=Math.round((ground.x-target.x)/(R*SQ*this.game.map.width))*R*SQ*this.game.map.width;pose.heading=Math.atan2(target.y-ground.y,target.x-ground.x);}
      let flightGround=ground;if(['bomber','stealthbomber','fighter','jetfighter','stealthfighter'].includes(u.type)&&attack&&!this.reduced){const f=Math.max(0,Math.min(1,(this.actionTime-attack.started)/1.1)),dest=this.position(this.game.map.tiles[attack.target.tile]);if(this.game.map.wrapX)dest.x+=Math.round((ground.x-dest.x)/(R*SQ*this.game.map.width))*R*SQ*this.game.map.width;pose.heading=Math.atan2(dest.y-ground.y,dest.x-ground.x)+(f>.70?Math.PI:0);const reach=f<.375?f/.375:f<.70?1:(1-f)/.30;flightGround={x:ground.x+(dest.x-ground.x)*reach,y:ground.y+(dest.y-ground.y)*reach};}if(spec.domain==='air'&&this.tileAtWorld(flightGround.x,flightGround.y)?.hidden)continue;
      const p=this.projectGround(flightGround.x,flightGround.y),plot=this.tileAtWorld(ground.x,ground.y)||t,transport=unitTransport(u,plot);
      const flightHeight=transport?0:aircraftAltitude(u.type,{time:this.actionTime,stage:pose.stage,attack,ghost,reduced:this.reduced});
      const hover=flightHeight&&hoverHeight[u.type];
      const altitude=hover?rotorAltitude(this,plot,ground,scale,hover)*(flightHeight/hover):flightHeight*scale;
      const companion=this.unitById?.get(u.linkedUnit),moving=u.activity?.action.type==='move'?u.activity:null,otherMove=companion?.activity?.action.type==='move'?companion.activity:null,progress=a=>Math.max(0,Math.min(1,(this.actionTime-a.started)/Math.max(.001,a.ends-a.started)));let pairing=companion?.tile===u.tile?1:0;if(moving?.action.detach&&pairing)pairing=1-progress(moving);else if(otherMove?.action.detach&&pairing)pairing=1-progress(otherMove);else if(moving&&companion?.tile===moving.to)pairing=progress(moving);else if(otherMove&&otherMove.to===u.tile)pairing=progress(otherMove);
      const slot=carrier?0:companion?(u.id<companion.id?-1:1)*.5*pairing:index-(units.length-1)/2;
      const side=slot*Math.min(32,spread/this.zoom,48/Math.max(1,units.length-1));
      const lane=spec.domain==='air'||flightHeight||deckHost?{x:side,z:0}:streetOffset(this,ground.x,ground.y,side);
      if(lane.x||lane.z)Object.assign(p,this.project(flightGround.x+this.renderOffset+lane.x,flightGround.y+lane.z,this.surfaceHeight(flightGround.x,flightGround.y)));
      const deck=deckHost&&ship?{ship,stern:index===2}:null;
      // The mounted mesh advances after projection. Its source tile can be
      // outside the camera while the rider is still fighting on screen.
      const reach=attack?.target&&this.civilians.incoming.get(attack.target.id)===attack;
      // Stationary land formations fit inside a tile plus their badge.
      // Retain the long apron for launches, fleets and combat lunges.
      const compactBounds=!ghost&&!attack&&!hurt&&!work&&!transport&&!flightHeight&&
        (spec.domain??'land')==='land'&&pose.stage==='idle'&&this.hoveredUnit!==u.id;
      const pad=reach?160+R*SQ*this.zoom:compactBounds?Math.min(160,48+R*1.6*this.zoom):160;
      // A city patrol can clear the skyline even with its home tile offscreen.
      const lift=spec.domain==='air'?Math.max(altitude,54*this.zoom):altitude;
      if(p.x<-pad||p.x>this.width+pad||p.y<-pad||p.y-lift>this.height+pad)continue;

      const active=!ghost&&this.selected?.type==='unit'&&this.selected.id===u.id,ready=u.moves>0&&!u.acted;
      const jump=this.unitJourneys.get(u.id),jumpProgress=pose.jumpProgress??(jump?.jump?(this.actionTime-jump.started)/jump.duration:null);
      const leap=jumpProgress!==null&&!this.reduced?Math.sin(Math.max(0,Math.min(1,jumpProgress))*Math.PI)*48*scale:0;
      const dying=ghost?.kind==='death';
      // Arrived envoys periodically present their document while awaiting negotiations.
      const envoyPhase=u.type==='envoy'&&u.envoy?.state==='arrived'&&pose.stage==='idle'?Math.max(0,this.actionTime-(u.envoy.arrivedAt||0))%16/4.8:null;
      const action=dying&&!transport?'death':attack&&!transport?'attack':!transport&&(work||envoyPhase!==null&&envoyPhase<1)?'work':pose.stage==='move'&&pose.weight>.12?'move':'idle';
      const phase=action==='death'?Math.max(0,Math.min(.999,(this.actionTime-ghost.started)/ghost.duration)):action==='attack'?Math.max(0,Math.min(.999,(this.actionTime-attack.started)/attack.duration)):action==='work'?work?Math.max(0,Math.min(.999,(this.actionTime-work.started)/work.duration)):envoyPhase:action==='move'?pose.phase/(Math.PI*2):((this.actionTime*.24+u.id*.173)%1);
      const fc=16,rawIndex=Math.floor(phase*fc)%fc,idleStride=Math.max(1,Math.floor(fc/4));
      const frameIndex=this.reduced||pose.cheap&&!attack&&!work||ghost&&!dying?-1:action==='idle'?Math.floor(rawIndex/idleStride)*idleStride:rawIndex;
      const promoAvailable=!ghost&&this.game.players[u.owner]?.manual&&this.game.visuals?.view===u.owner&&(u.upgradeOptions?.some(o=>o.available)||veteranChoices(u).length)?1:0;
      const unitProjection=this.unitGroundShadowTrial&&!window.__noRelight&&this.zoom>.44&&!ghost&&!(deckHost&&!attack);
      if(civilian){
        const current=this.tileAtWorld(ground.x,ground.y);
        if(!current||current.hidden||current.visible===false)continue;
        // Without a hull there is no deck transform. Keep the plane's
        // selection target below, but never draw it floating on the sea.
        // Reserve badge-only rendering for crowded overviews. A handful
        // of idle formations can keep their field meshes at any zoom.
        const atlas=this.zoom<.48&&this.game.units.length>64&&!active&&this.hoveredUnit!==u.id&&!ghost&&!attack&&!hurt&&!work&&
          pose.stage==='idle'&&!u.activity&&!this.civilians.incoming.has(u.id);
        const figure=atlas||(deckHost&&!ship)?null:this.civilians.place(u,pose,p,action,phase,work,ghost,active,scale,unitProjection,attack,hurt,
          {ground:flightGround,altitude:altitude+leap,transport,deck,frontage:lane.frontage,formation:!spec.civilian&&!u.linkedUnit,lane});
        if(figure){
          if(ghost)continue;
          const {mesh,foot,px,top}=figure;
          if(u===carrier)ship=mesh;
          if(!transport&&!flightHeight&&spec.domain!=='air'&&spec.domain!=='sea'){
            const x=mesh.position.x-(this.renderOffset||0),z=mesh.position.z;
            this.streetClearance.protect(x,z,mesh.formation?.length||mesh.party?.length>1?12:motorVehicle(u.type)?11:7);
          }
          const hit={unit:u,kind:'sprite',model:mesh,ground:foot,altitude:0,
            x:foot.x-15*px,y:top-6*px,width:30*px,height:foot.y-top+19*px,
            pose:{stage:figure.pose.stage,heading:figure.pose.heading,frame:frameIndex,action:figure.action,transport}};
          this.unitHits.push(hit);
          this.labelBlocks.push({x:foot.x-8.3*px,y:top,width:16.6*px,height:foot.y-top+2*px});
          // Give each aircraft a separate clickable pennant beyond the deck.
          let badgeX=foot.x,badgeY=(figure.badgeTop??top)-18*Math.min(1.18,scale)-4;
          // At overview zoom the normal crest gap can put a cavalry badge
          // directly over the head of a unit two rows behind it. Bring land
          // badges toward their own figures without moving the pick target away.
          let compact=0;
          if(this.zoom<1.25&&!transport&&!flightHeight&&spec.domain!=='air'&&spec.domain!=='sea'&&!deck){
            compact=Math.min(1,(1.25-this.zoom)/.55);
            const gap=Math.max(20,(foot.y-top)*.62+10);
            badgeY+=Math.max(0,foot.y-gap-badgeY)*compact;
          }
          if(deck||mesh.company?.family==='fleet'&&!transport){
            // The aircraft's saved facing is not its host's heading. Place
            // pennants across the projected deck, even in a bow-on view.
            const hull=deck?ship:mesh,bearing=Math.PI*.5-hull.rotation.y+this.viewAngle.yaw;
            const c=Math.cos(bearing),s=Math.sin(bearing),deckPixel=hull.scale.y*this.zoom;
            const {rise,run}=this.viewAngle;
            if(Math.abs(c)>.72){
              if(deck){
                badgeX+=(deck.stern?-1:1)*Math.sign(c)*Math.max(15,1.6*deckPixel);
                badgeY=foot.y+6.7*rise*deckPixel+16;
              }else if(spec.airCapacity)badgeY=foot.y-(11.3*run+2.7*rise)*deckPixel-19;
            }else{
              const beam=deck||spec.airCapacity?6.9:4.1;
              badgeX+=(deck?1:-1)*Math.sign(s)*(beam*deckPixel+18);
              badgeY=foot.y-3.6*run*deckPixel;
              if(deck)badgeY+=(deck.stern?-1:1)*Math.sign(s)*Math.max(0,21-5.8*rise*Math.abs(s)*deckPixel);
            }
          }
          this.unitBadges.push({unit:u,x:badgeX,y:badgeY,scale:scale*(1-.24*compact),compact,color,active,ready,promotion:promoAvailable,
            onDeck:!!deck||u===carrier});
          if(names||this.hoveredUnit===u.id)this.unitLabels.push({unit:u,screen:foot,color,active,ready,transport});
          continue;
        }
      }
      // The badge stays selectable while a GLB is streaming. Do not switch
      // to sprite sheets for a pending download or a failed detail level.
      if(!ghost)this.unitBadges.push({unit:u,x:p.x+(deckHost?(index===2?-36:36):0),y:deckHost?p.y+22:p.y-16*this.zoom,
        scale,color,active,ready,promotion:promoAvailable,onDeck:!!deckHost||u===carrier});
    }
  }
  drawActionEffects(c){
    for(const e of this.effects){
      if(this.roundInterrupted&&e.kind==='launch')continue;
      const elapsed=this.actionTime-e.started;
      if(e.kind==='nuke'&&elapsed<0&&e.ignition)drawIgnition(this,c,e,1+elapsed/e.ignition);
      if(elapsed<0)continue;
      if(e.kind==='work'&&e.action==='nuke'){drawIgnition(this,c,e,elapsed/e.duration);continue;}
      const f=Math.min(1,elapsed/e.duration),a=this.screen(this.game.map.tiles[e.actor.tile]),profile=e.actor.type==='giantdeathrobot'&&e.actor.ranged===false?UNIT_MOTIONS.warrior:UNIT_MOTIONS[e.actor.type]||{family:'shell'};
      if(e.kind==='work'&&hasMiniature(e.actor.type)){
        const tile=this.game.map.tiles[e.actor.tile];
        if(this.civilians.working.has(e)||tile.hidden||tile.visible===false)continue;
      }
      c.save();c.globalAlpha=Math.sin(f*Math.PI);c.lineCap='round';
      if(e.kind==='launch'){drawSpaceLaunch(this,c,e,f);c.restore();continue;}
      if(e.kind==='nuke'){c.globalAlpha=1;drawNuclearBlast(this,c,e,f);c.restore();continue;}
      if(e.kind==='attack'){
        if(e.actor.type==='giantdeathrobot'&&e.actor.ranged!==false){
          const dest=this.game.map.tiles[e.target.tile],origin=this.game.map.tiles[e.actor.tile];
          const live=this.civilians.companies.live.get((this.renderOffset||0)+':'+e.actor.id+':giantdeathrobot:false');
          if(this.reduced||!dest||dest.hidden||dest.visible===false||origin.hidden||origin.visible===false||live?.visible&&live.joints.radiance){
            c.restore();continue;
          }
        }
        const b=this.screenNear(this.game.map.tiles[e.target.tile],a),scale=Math.max(.4,unitScaleAt(this.zoom));a.y-=23*scale;b.y-=16*scale;

        drawAttack(c,{a,b,f,family:profile.family,type:e.actor.type,scale,water:isWater(this.game.map.tiles[e.target.tile]),vfx:this.combatSprites,painted:!!this.unitSprites?.painted.sheets.has(e.actor.type),contact:this.civilians.contacts.get(e),event:e,zoom:this.zoom});
      }else if(e.kind==='hurt'){c.font='bold 13px Georgia';c.textAlign='center';c.fillStyle='#ffe1c3';c.shadowColor='#421e15';c.shadowBlur=4;c.fillText('-'+Math.round(e.damage),a.x,a.y-46-f*20);}
      else if(e.kind==='work'){const p=e.action==='heal'&&e.target?this.screenNear(this.game.map.tiles[e.target.tile],a):a;c.strokeStyle=e.action==='heal'?'#a4d5a9':e.actor.type==='missionary'?'#dab3ef':'#ffe3aa';c.lineWidth=2;c.beginPath();c.ellipse(p.x,p.y,8+f*24,3+f*9,0,0,Math.PI*2);c.stroke();}
      c.restore();
    }
  }
  airBaseAnchor(vertices){
    // The nearest corner changes with the bearing. Picking uses the same point as drawing.
    return vertices.reduce((front,v)=>v.y>front.y?v:front);
  }
  drawAirBase(c,id){
    const t=this.game.map.tiles[id];
    if(!t||t.hidden||!this.inView(t))return;
    const active=id===this.hovered,vertices=this.rangeCorners(t);
    const path=new Path2D();
    vertices.forEach(({x,y},i)=>i?path.lineTo(x,y):path.moveTo(x,y));path.closePath();
    const p=this.screen(t),size=Math.max(.7,Math.min(1.35,this.zoom));
    const front=this.airBaseAnchor(vertices);
    c.save();
    const blue=c.createLinearGradient(p.x,p.y-R*this.zoom*SY,p.x,front.y);
    blue.addColorStop(0,'#2b77ed73');blue.addColorStop(1,active?'#059ff7dc':'#197cf1aa');
    c.fillStyle=blue;c.fill(path);
    c.shadowColor=active?'#5be5ff':'#1388ff';c.shadowBlur=active?13:7;
    c.strokeStyle='#102c62';c.lineWidth=4*size;c.stroke(path);
    c.shadowBlur=0;c.strokeStyle=active?'#e3fdff':'#79dcff';c.lineWidth=2*size;c.stroke(path);
    // A small landing emblem stays on the near edge, clear of the model and city banner.
    c.translate(front.x,front.y);c.scale(size,size);
    c.beginPath();c.arc(0,0,9,0,Math.PI*2);
    c.fillStyle=active?'#1185ce':'#113f79';c.fill();
    c.strokeStyle=active?'#fff0bd':'#a8e7ff';c.lineWidth=1.2;c.stroke();
    c.fillStyle='#fff4cf';c.fill(this.airBaseGlyph??=new Path2D('M0 -6 Q1 -6 1 -4 L1 -2 L6 1 L6 2 L1 1 L1 4 L3 5 L3 6 L0 5.5 L-3 6 L-3 5 L-1 4 L-1 1 L-6 2 L-6 1 L-1 -2 L-1 -4 Q-1 -6 0 -6Z'));
    c.restore();
  }
  drawTargetZone(c,zone){
    const {kind,tiles,orders}=zone,drop=kind==='drop',launch=kind==='nuke';
    if(kind==='rebase'){
      for(const id of tiles)this.drawAirBase(c,id);
      return;
    }
    const preview=this.orderPreview;
    const blast=preview?.nuclear?new Set(preview.nuclear):null;
    const center=blast&&this.game.map.tiles[preview.arrow.to];
    const edge=new Path2D(),grid=new Path2D(),danger=new Path2D();
    const size=Math.max(.75,Math.min(this.zoom,1.6));
    c.save();c.lineJoin='round';c.lineCap='round';
    const cell=(id,area,border)=>{
      const tile=this.game.map.tiles[id];
      if(!tile||!this.inView(tile))return;
      const points=this.rangeCorners(tile);
      const path=new Path2D();
      points.forEach(({x,y},i)=>i?path.lineTo(x,y):path.moveTo(x,y));path.closePath();
      this.rangeEdges(border,tile,points,area);
      return path;
    };
    for(const id of tiles){
      const path=cell(id,tiles,edge);if(!path)continue;
      grid.addPath(path);
    }
    c.fillStyle=drop?'#0fd6bb38':launch?'#e7864710':'#ea614523';c.fill(grid);
    c.lineWidth=.85*size;c.strokeStyle=drop?'#bbfff894':launch?'#ffd4a339':'#ffe5b459';c.stroke(grid);
    c.lineWidth=4*size;c.strokeStyle=drop?'#103b43bb':'#591e1fc4';c.stroke(edge);
    c.lineWidth=2*size;c.strokeStyle=drop?'#88fff0':'#ff8964';c.stroke(edge);
    if(blast){
      for(const id of blast){
        const path=cell(id,blast,danger);if(!path)continue;
        const heavy=inNuclearCore(this.game.map,center,this.game.map.tiles[id]);
        c.fillStyle=heavy?'#d8180a98':'#ff7a1682';c.fill(path);
        c.lineWidth=1.2*size;c.strokeStyle=heavy?'#ffc47c':'#ffe7b79c';c.stroke(path);
      }
      c.strokeStyle='#631504';c.lineWidth=4*size;c.stroke(danger);
      c.strokeStyle='#ffdb86';c.lineWidth=2.1*size;c.stroke(danger);
    }
    const marked=new Set();
    for(const order of orders){
      const id=order.tile;
      if(order.type==='rebase'){
        if(id===this.hovered)this.drawAirBase(c,id);
        continue;
      }
      if(marked.has(id)||drop&&id!==this.hovered)continue;
      const t=this.game.map.tiles[id];if(!t||t.hidden||!this.inView(t))continue;
      marked.add(id);
      const active=id===this.hovered;
      const ink=drop?'#8bfff1':order.declareAgainst!==undefined?'#ffd771':'#ff7457';
      this.highlight(c,id,ink,active?3:1.7);
      const p=this.screen(t);
      c.save();c.translate(p.x,p.y);c.scale(this.zoom,this.zoom*SY);
      // Four short inward marks keep the unit or landing tile readable.
      for(let i=0;i<4;i++){
        c.rotate(Math.PI/2);c.beginPath();
        c.moveTo(27,-5);c.lineTo(20,0);c.lineTo(27,5);c.closePath();
        c.strokeStyle=drop?'#0c4855':'#6d2718';c.lineWidth=2; c.stroke();
        c.fillStyle=active?'#fff7db':ink;c.fill();
      }
      c.restore();
    }
    c.restore();
  }
  drawRouteOverlay(c){
    const cityById=this.citiesById||new Map(this.game.cities.map(city=>[city.id,city]));
    for(const route of this.game.routes){
      const path=route.trader?route.path:[cityById.get(route.from)?.tile,cityById.get(route.to)?.tile];
      let last=null;c.beginPath();
      for(const id of path){
        const tile=this.game.map.tiles[id];
        if(!tile||tile.hidden){last=null;continue;}
        const at=last?this.screenNear(tile,last):this.screen(tile);
        if(last)c.lineTo(at.x,at.y);else c.moveTo(at.x,at.y);
        last=at;
      }
      c.strokeStyle='#e9d2a57a';c.lineWidth=1;c.setLineDash([4,6]);c.stroke();c.setLineDash([]);
    }
  }
  drawSupplyLine(c,line){
    if(!line?.path?.length)return;
    const {map}=this.game,period=map.wrapX?R*SQ*map.width:0;
    const control=[];
    for(const id of line.path){
      const t=map.tiles[id];if(!t||t.hidden)return;
      const p=this.position(t),last=control.at(-1);
      if(last&&period)p.x+=Math.round((last.x-p.x)/period)*period;
      control.push({...p,id});
    }
    const path=new Path2D(),pins=[],scale=Math.max(.78,Math.min(1.18,Math.sqrt(this.zoom)*.77));
    // Curve through the actual tile centers in world space, then drape each sample
    // over the triangulated ground. Keep a single dash phase across tile boundaries.
    for(let i=0;i<control.length;i++){
      const b=control[i],a=control[i-1]||b,d=control[i+1]||b,e=control[i+2]||d;
      const pin=this.projectGround(b.x,b.y);pins.push({...pin,id:b.id});
      if(!i)path.moveTo(pin.x,pin.y);
      if(i===control.length-1)break;
      const dx=d.x-b.x,dz=d.y-b.y,span=Math.hypot(dx,dz)||1;
      const bend=((i&1)?1:-1)*Math.min(span*.06,3.4);
      for(let j=1;j<=14;j++){
        const u=j/14,w=1-u,t=u*u*(3-2*u),bow=Math.sin(Math.PI*u)*bend;
        const x=b.x+dx*t+.44*u*w*(w*(d.x-a.x)-u*(e.x-b.x))-dz/span*bow;
        const z=b.y+dz*t+.44*u*w*(w*(d.y-a.y)-u*(e.y-b.y))+dx/span*bow;
        const p=this.projectGround(x,z);
        if(i===0&&j<=2)path.moveTo(p.x,p.y);
        else if(i!==control.length-2||j<=11)path.lineTo(p.x,p.y);
      }
    }
    const ink={linked:'#293e36',strained:'#894612',cut:'#a3241d'}[line.state]||'#403a29';
    c.save();c.lineCap='round';c.lineJoin='round';
    c.setLineDash([6.2*scale,6.3*scale]);c.lineWidth=3.35*scale;
    c.strokeStyle='#fff0c2a8';c.stroke(path);
    c.lineWidth=1.85*scale;c.strokeStyle=ink;c.stroke(path);c.setLineDash([]);
    for(const p of pins){
      const gap=p.id===line.blockedAt||line.hub==null&&p===pins[0];
      if(!gap&&p.id!==line.via)continue;
      c.save();c.translate(p.x,p.y);c.scale(scale,scale);
      if(gap){
        c.beginPath();c.moveTo(-4,-4);c.lineTo(4,4);c.moveTo(-4,4);c.lineTo(4,-4);
        c.strokeStyle='#fce8c9';c.lineWidth=4;c.stroke();c.strokeStyle='#a3241d';c.lineWidth=2.3;c.stroke();
      }else{
        c.rotate(Math.PI/4);c.fillStyle='#f3cd7e';c.strokeStyle='#402a16';c.lineWidth=1.4;
        c.fillRect(-4,-4,8,8);c.strokeRect(-4,-4,8,8);c.fillStyle=ink;c.fillRect(-1.6,-1.6,3.2,3.2);
      }
      c.restore();
    }
    c.restore();
  }
  drawRouteDots(c){
    if(!this.game.routes.length)return;
    const cityById=this.citiesById||new Map(this.game.cities.map(city=>[city.id,city]));c.fillStyle='#ffe0a3';
    for(const route of this.game.routes){if(route.trader)continue;const from=cityById.get(route.from),to=cityById.get(route.to);if(!from||!to)continue;const a=this.screen(this.game.map.tiles[from.tile]),b=this.screenNear(this.game.map.tiles[to.tile],a);const f=this.reduced?.5:(this.actionTime*.07+route.id*.13)%1,x=a.x+(b.x-a.x)*f,y=a.y+(b.y-a.y)*f;if(x<-10||x>this.width+10||y<-10||y>this.height+10)continue;c.beginPath();c.arc(x,y,2.5,0,Math.PI*2);c.fill();}
  }
  get diagnostics(){return {engine:'Three.js',relight:relightStats,lighting:{baked:true,bakes:this.lightingBakeCount,...this.lightingBake?.stats},culling:{...this.cullingStats,units:this.unitCullingStats},terrainBuild:this.terrainBuildStats,shore:this.shoreStats,fishStyle:'submerged-shadows',borderStyle:this.borderStyle,resourceReady:!!this.resourceReady,resourceFrames:this.resourceFrameCounts,waterReady:!!this.waterReady,version:THREE.REVISION,tiles:this.game?.map.tiles.length,renderedFrames:this.renderedFrames,drawCalls:(this.worldRenderStats?.calls||0)+1,triangles:this.worldRenderStats?.triangles||0,geometries:this.gpu.info.memory.geometries,tilePixels:{width:R*SQ*this.zoom,height:R*2*SY*this.zoom},motionTypes:Object.keys(UNIT_MOTIONS).length,scenery:this.sceneryStats,camera:{wrap:this.wrapWorld,copies:this.visibleCopies,bounds:this.cameraBounds,minimumZoom:this.minimumZoom},unitAnimation:{rigs:Object.keys(UNIT_RIGS).length,framesPerCycle:16,activeMeshes:this.civilians.companies.live.size,modelErrors:[...this.civilians.companies.failed],combatAtlasReady:this.combatSprites.ready,activeJourneys:this.unitJourneys.size,activeTurns:this.unitTurns.size},resourceTypes:Object.keys(RESOURCE_MARKS).length,activeEffects:[...this.effects.map(e=>({kind:e.kind,type:e.actor.type,id:e.actor.id})),...[...this.unitJourneys].map(([id,j])=>({kind:'move',type:j.type,id}))],cityEdges:this.cityEdges?.length,modelsReady:!!this.modelsReady,modelsLoaded:this.models.models.size,modelErrors:this.models.errors,buildingInstances:this.models.instanceCount,facilityReady:!!this.facilityReady,facilityFrames:this.facilityFrameCounts,modernizationReady:!!this.modernizationReady,modernizationFrames:this.modernizationFrameCounts,expansionFacilityReady:!!this.expansionFacilityReady,expansionFacilityFrames:this.expansionFacilityFrameCounts,rivers:this.riverStats,unitScale:unitScaleAt(this.zoom),borderWidths:this.borderMetrics,textureReady:!!this.textureReady,terrainMaterials:this.materialTileCounts,mountainMaterials:['rock','snow'],roadSegments:this.roadSegments,contactShadows:true};}
}
