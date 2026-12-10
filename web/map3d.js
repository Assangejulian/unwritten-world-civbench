import {cityOwnerView} from './city-owner-view.js';
import {createRiverContactIndex} from './river-contact.js';
import {cityDams,projectDam} from './dam-placement.js';
import {drawCityDam,drawDamWaterContact} from './climate-weather.js';
import {structureTileKey,cityStructurePopulation,cityBodyCondition,cityWallGeometry,cityOverlayKey,tileInStaticCache,lensInputKey,waterNearCameraTile} from './map-render-cache.js';
import {drawMarchBadges,marchStops} from './march-presentation.js';
import {requestTraderAtlas,traderPose,TRADER_POSES} from './trader-poses.js';
import {unitShadowCalibration} from './unit-shadow-calibration.js';
import {UnitGroundShadows} from './unit-ground-shadow.js';
import {cameraElapsed,cameraEase} from './frame-pacing.js';
import {drawChartFog} from './chart-fog.js';
import {LENS_YIELD_ART,lensYieldGlyph,signedYield} from './lens-yield-icons.js';
import {veteranChoices} from '/rules.mjs';
import {drawEncounterArt,drawCityStateLabel,encounterArtKind} from './encounter-art.js';
import {drawArchaeologyMark} from './archaeology-mark.js';
import {drawRuin} from './ruin-art.js';
import {drawNaturalWonder} from './natural-wonder-art.js';
import {drawWorldWonder,drawUniqueDistrictStructure,drawUniqueCityStructures,uniqueDistrictKey,UNIQUE_STRUCTURE_ART} from './unique-structures.js';
import {cityLabelSize,drawCityLabel,drawCityPressure} from './city-label.js';
import * as THREE from './vendor/three/three.module.js';
import {MapRenderer as BaseRenderer,R,SQ,SY,DEFAULT_ZOOM,UNIT_ATLAS_TYPES,EXTRA_UNIT_TYPES,UNIT_SYMBOLS,unitGlyph,drawUnitBadge} from './map.js';
import {TERRAINS,RESOURCES,UNITS,TECHS,DIRECTIONS,civilizationEra,isWater,unitTransport,cityWallTier,dist} from '/rules.mjs';
import {UNIT_MOTIONS,RESOURCE_MARKS,drawResource} from './visuals.js';
import {ModelLibrary} from './model-library.js';
import {pineGeometry,leafGeometry,groundMaterial,surfaceWeights,surfaceDetail,TERRAIN_MATERIALS,ContactPass,waterways,shoreProfile} from './terrain-art.js';
import {structureDensity} from './structure-layout.js';
import {populateStructures} from './world-buildings.js';
import {drawCityWalls,drawAirport,drawMissileSilo,updateWallRearHealth,ensureWallArt} from './siege-art.js';
import {drawSpaceLaunch} from './space-launch.js';
import {drawNuclearBlast,NUKE_SECONDS} from './nuke-fx.js';
import {drawFortification} from './fortification-art.js';
import {visibleRiverEdges} from '/river-network.mjs';
import {facilityBounds} from './facility-art.js';
import {resourceBounds,populateResources,resourceSceneryVisible} from './resource-art.js';
import {UNIT_RIGS,UnitSpriteLibrary,initialHeading,createJourney,sampleJourney,facingTransform,angleDelta,drawTravelEffects,aircraftAltitude} from './unit-animation.js';
import {sceneryClearance} from './world-clearance.js';
import {worldBounds,wholeWorldZoom,constrainCamera,visibleWorldCopies,canonicalColumn} from './world-camera.js';
import {drawAttack,attackTiming,meleeApproach} from './unit-combat.js';
import {PaintedCombatAtlas,PAINTED_UNITS} from './painted-actions.js';
import {scheduleActions,spectatorActionDuration} from './action-schedule.js';
import {SpectatorMotion,continuousPoints,motionInViewport,pointAtStep} from './spectator-motion.js';
import {spatialMeshes,addSpatialMeshes} from './spatial-meshes.js';
import {WorldSprites} from './world-sprites.js';
import {structureShadowCasterKind,structureShadowCasterKey} from './structure-shadow.js';
import {relitFrame,drawSunShadow,relightStats} from './sprite-relight.js';
import {WORLD_LIGHTING,bakeWorldLighting,bindWorldLighting,smoothGroundNormals,lightingViewport,lightingPointInRegion} from './world-lighting.js';
import {terrainProfile,interiorRelief,RELIEF_SUBDIVISIONS,TERRAIN_TRIANGLES,triangleDepthAt} from './terrain-relief.js';
// Idle poses retain their low cadence; active positions may refresh at the presentation ceiling.
const IDLE_FPS=12,ROUTE_FPS=8,IDLE_MIN_ZOOM=.35;
const HEX_SECTORS=Array.from({length:6},(_,i)=>{const a=(i*60-30)*Math.PI/180,b=(i*60+30)*Math.PI/180,ax=Math.cos(a)*R,az=Math.sin(a)*R,bx=Math.cos(b)*R,bz=Math.sin(b)*R;return [ax,az,bx,bz,ax*bz-bx*az];});
export {UNIT_SYMBOLS,unitGlyph,drawUnitBadge};

const palette={ocean:'#173e58',coast:'#459f9f',grass:'#8eaa56',plains:'#baa45d',desert:'#c8b077',tundra:'#839577',snow:'#dedfd3',mountain:'#8b9271'};
const random=n=>{const a=Math.sin(n*127.1+311.7)*43758.5453;return a-Math.floor(a);};
const COS=Math.sqrt(1-SY*SY);
const temporary=new THREE.Object3D();
const shade=new THREE.Color();
const cullFrustum=new THREE.Frustum(),cullMatrix=new THREE.Matrix4(),cullSphere=new THREE.Sphere();
const key=(x,z)=>`${Math.round(x*100)},${Math.round(z*100)}`;
const pictureHeight=t=>terrainProfile(t).height;
// Units shrink more slowly than the terrain when zooming out (Civ-style readability); unchanged at the default zoom.
const unitScaleAt=zoom=>1.29*Math.pow(Math.max(.01,zoom)/DEFAULT_ZOOM,.5);
// Map visual effects, each 0 (off: previous look) / 1 (medium) / 2 (high). Purely presentational; stored per browser.
export const MAP_FX_KEYS=['water','blend','contact','lighting','panScale'],MAP_FX_STORAGE='hex-civilizations-map-fx';
function loadMapFx(){const fx={water:2,blend:2,contact:2,lighting:1,panScale:1};try{const saved=JSON.parse(localStorage.getItem(MAP_FX_STORAGE)||'null');for(const k of MAP_FX_KEYS)if([0,1,2].includes(saved?.[k]))fx[k]=saved[k];}catch{}return fx;}
const SHORE_WATER_SUBDIVISIONS=2;

function release(group){
  for(const item of [...group.children]){if(item.children?.length)release(item);group.remove(item);item.dispose?.();item.geometry?.dispose();if(Array.isArray(item.material))item.material.forEach(m=>m.dispose());else item.material?.dispose();}
}
function segments(points,color,opacity=1){
  const geometry=new THREE.BufferGeometry();geometry.setAttribute('position',new THREE.Float32BufferAttribute(points,3));
  return new THREE.LineSegments(geometry,new THREE.LineBasicMaterial({color,transparent:opacity<1,opacity}));
}
function instances(geometry,entries,material){
  if(!entries.length){geometry.dispose();material.dispose();return null;}
  const mesh=new THREE.InstancedMesh(geometry,material,entries.length);
  entries.forEach((entry,index)=>{temporary.position.set(...entry.position);temporary.scale.set(...(entry.scale||[1,1,1]));temporary.rotation.set(...(entry.rotation||[0,0,0]));temporary.updateMatrix();mesh.setMatrixAt(index,temporary.matrix);if(entry.color)mesh.setColorAt(index,shade.set(entry.color));});
  mesh.castShadow=true;mesh.receiveShadow=true;mesh.computeBoundingSphere();return mesh;
}

export class MapRenderer extends BaseRenderer{
  constructor(canvas,minimap,onSelect,onHover){
    super(canvas,minimap,onSelect,onHover);
    this.cityTerritory=new Map();this.cityEdges=[];this.unitsById=new Map();this.movingUnits=[];
    this.groundCanvas=document.createElement('canvas');this.groundCanvas.id='terrain-3d';this.groundCanvas.setAttribute('aria-hidden','true');canvas.before(this.groundCanvas);
    this.gpu=new THREE.WebGLRenderer({canvas:this.groundCanvas,antialias:false,powerPreference:'high-performance'});
    this.groundCanvas.addEventListener('webglcontextlost',e=>{e.preventDefault();this.contextLost=true;});
    this.groundCanvas.addEventListener('webglcontextrestored',()=>{this.contextLost=false;this.groundFrameKey=null;this.copyRevision=null;this.lightingBakeKey=null;this.dirty=true;if(this.game){this.buildTerrain();this.buildStructures();this.buildBorders();}});
    this.gpu.setPixelRatio(Math.min(devicePixelRatio,1.75));this.gpu.outputColorSpace=THREE.SRGBColorSpace;this.gpu.shadowMap.enabled=true;this.gpu.shadowMap.type=THREE.PCFSoftShadowMap;this.gpu.shadowMap.autoUpdate=false;
    this.gpu.toneMapping=THREE.ACESFilmicToneMapping;this.gpu.toneMappingExposure=WORLD_LIGHTING.exposure;this.contactPass=new ContactPass(this.gpu);
    this.scene=new THREE.Scene();this.softWaterMemory=true;this.chartCanvas=document.createElement('canvas');this.chartTexture=new THREE.CanvasTexture(this.chartCanvas);this.chartTexture.colorSpace=THREE.SRGBColorSpace;this.scene.background=this.chartTexture;
    this.camera=new THREE.OrthographicCamera(-500,500,300,-300,1,16000);
    this.scene.add(new THREE.HemisphereLight(WORLD_LIGHTING.sky,WORLD_LIGHTING.bounce,WORLD_LIGHTING.skyIntensity));
    this.sun=new THREE.DirectionalLight(WORLD_LIGHTING.sunColor,WORLD_LIGHTING.sunIntensity);this.sun.castShadow=true;this.sun.shadow.mapSize.set(2048,2048);this.sun.shadow.camera.left=-480;this.sun.shadow.camera.right=480;this.sun.shadow.camera.top=480;this.sun.shadow.camera.bottom=-480;this.sun.shadow.camera.far=2500;this.sun.shadow.normalBias=1.5;this.sun.shadow.bias=-.0003;
    this.scene.add(this.sun,this.sun.target);
    this.terrainGroup=new THREE.Group();this.structureGroup=new THREE.Group();this.borderGroup=new THREE.Group();this.resourceGroup=new THREE.Group();this.scene.add(this.terrainGroup,this.structureGroup,this.borderGroup,this.resourceGroup);
    this.worldSprites=new WorldSprites(this);this.unitShadows=new UnitGroundShadows(this,WORLD_LIGHTING.sun);this.groundMarksCanvas=document.createElement('canvas');
    this.terrainTexture=new THREE.TextureLoader().load('/assets/terrain-materials.png',()=>{this.textureReady=true;this.dirty=true;});this.terrainTexture.colorSpace=THREE.SRGBColorSpace;this.terrainTexture.anisotropy=Math.min(8,this.gpu.capabilities.getMaxAnisotropy());
    this.biomeTexture=new THREE.TextureLoader().load('/assets/terrain-biomes-v2.png',()=>{this.biomeReady=true;this.dirty=true;});this.biomeTexture.colorSpace=THREE.SRGBColorSpace;this.biomeTexture.anisotropy=this.terrainTexture.anisotropy;
    this.facilityTexture=new THREE.TextureLoader().load('/assets/facility-atlas.png',()=>{this.facilityBounds=facilityBounds(this.facilityTexture.image);this.facilityReady=true;if(this.game)this.buildStructures();this.dirty=true;});this.facilityTexture.colorSpace=THREE.SRGBColorSpace;this.facilityTexture.anisotropy=Math.min(8,this.gpu.capabilities.getMaxAnisotropy());
    this.waterTexture=new THREE.TextureLoader().load('/assets/water-normal.jpg',()=>{this.waterReady=true;this.dirty=true;});this.waterTexture.wrapS=this.waterTexture.wrapT=THREE.RepeatWrapping;
    this.resourceTexture=new THREE.TextureLoader().load('/assets/resource-atlas.png',()=>{this.resourceBounds=resourceBounds(this.resourceTexture.image);this.resourceReady=true;if(this.game)this.buildResources();this.dirty=true;});this.resourceTexture.colorSpace=THREE.SRGBColorSpace;
    this.models=new ModelLibrary();this.models.load().then(()=>{this.modelsReady=true;if(this.game)this.buildStructures();this.dirty=true;});
    this.unitSprites=new UnitSpriteLibrary(!this.reduced);this.unitSprites.onReady=()=>{this.dirty=true;};this.unitJourneys=new Map();this.unitFacings=new Map();this.unitTurns=new Map();this.spectatorMotion=new SpectatorMotion();
    this.unitSprites.painted.load(type=>{for(const [key,frame]of this.unitSprites.frames)if(key.startsWith(type+':')&&!frame.transport)this.unitSprites.frames.delete(key);this.dirty=true;});this.unitSprites.transports.load(()=>{this.dirty=true;});this.combatSprites=new PaintedCombatAtlas();this.combatSprites.load(()=>{this.dirty=true;});
    this.atlas=new Image();this.atlas.onload=()=>{this.unitSprites.register(this.atlas,UNIT_ATLAS_TYPES,5,4);this.artReady=true;this.dirty=true;};this.atlas.onerror=()=>{this.artError=true;console.error('The generated unit atlas could not be loaded.');};this.atlas.src='/assets/unit-atlas.png';
    this.extraAtlas=new Image();this.extraAtlas.onload=()=>{this.unitSprites.register(this.extraAtlas,EXTRA_UNIT_TYPES,4,2);this.extraArtReady=true;this.dirty=true;};this.extraAtlas.src='/assets/unit-extra-atlas.png';
    this.mapFx=loadMapFx();this.mapLens='none';this.softCoast=localStorage.getItem('hex-civilizations-soft-coast')!=='off';this.unitGroundShadowTrial=this.mapFx.lighting===2;this.mapSurfaceLight=this.mapFx.lighting>0;this.structureLightingTrial=this.mapFx.lighting>0;this.structureShadowTrial=this.mapFx.lighting>0;this.colosseumFacadeTrial=this.mapFx.lighting>0;this.showGrid=false;this.showResources=true;this.setBorderStyle(localStorage.getItem('hex-civilizations-border-style')||'soft');this.effects=[];this.renderedFrames=0;this.resize();
  }
  resize(){super.resize();if(this.gpu){const ratio=Math.min(devicePixelRatio||1,1.75,Math.sqrt(2400000/Math.max(1,this.width*this.height)));this._baseGpuRatio=ratio;this._panGpuScale=1;this.gpu.setPixelRatio(ratio);this.gpu.setSize(this.width,this.height,false);const size=this.gpu.getDrawingBufferSize(new THREE.Vector2());this.contactPass?.resize(size.x,size.y);if(this.chartCanvas){this.chartCanvas.width=Math.min(1400,Math.max(1,this.width));this.chartCanvas.height=Math.max(1,Math.round(this.height*this.chartCanvas.width/Math.max(1,this.width)));this.drawChartBackdrop(this.chartCanvas.getContext('2d'),this.chartCanvas.width,this.chartCanvas.height);this.chartTexture.needsUpdate=true;}this.groundFrameKey=null;this.dirty=true;}}
  setMapLens(lens){const next=['none','loyalty','opinion'].includes(lens)?lens:'none';if(this.mapLens===next)return;this.mapLens=next;this._lensInputKey=this.game?lensInputKey(this.game,next):'';this.groundMarksKey=null;this.markCameraDirty();}
  syncPanResolution(active){
    if(!this.gpu||!this._baseGpuRatio)return;
    const lvl=this.reduced?0:(this.mapFx?.panScale??1);
    const target=active&&lvl>0?(lvl>=2?.65:.80):1;
    if(target===this._panGpuScale)return;
    this._panGpuScale=target;
    this.gpu.setPixelRatio(Math.max(.5,this._baseGpuRatio*target));
    this.gpu.setSize(this.width,this.height,false);
    const size=this.gpu.getDrawingBufferSize(new THREE.Vector2());
    this.contactPass?.resize(size.x,size.y);
    this.groundDepthReady=false;this.groundFrameKey=null;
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
  waterNearCamera(){
    const tiles=this.game.map.tiles,bounds=this.cameraBounds;
    if(!bounds)return true;
    const {x,y}=this.cam,zoom=this.zoom,width=this.width,height=this.height;
    const wrap=this.game.map.wrapX??this.wrapWorld;
    const {period}=bounds,key=[x,y,zoom,width,height,period,wrap].join(':'),cached=this._wetView;
    if(cached?.tiles===tiles&&cached.key===key)return cached.wet;
    const offset=this.renderOffset;
    let wet=false;
    // The water shader extends onto coastal land and the river mesh can
    // cross the screen edge. Use the padded viewport, not just visible centers.
    try{
      const copies=visibleWorldCopies(this.cam,zoom,width+320,bounds,wrap);
      for(const copy of copies){this.renderOffset=copy*period;if(this.viewportTiles(160).some(waterNearCameraTile)){wet=true;break;}}
    }finally{this.renderOffset=offset;}
    this._wetView={tiles,key,wet};return wet;
  }
  setMapFx(key,level){if(!MAP_FX_KEYS.includes(key)||![0,1,2].includes(level))return;const reshape=key==='water'&&(this.mapFx.water>0)!==(level>0);this.mapFx={...this.mapFx,[key]:level};try{localStorage.setItem(MAP_FX_STORAGE,JSON.stringify(this.mapFx));}catch{}if(key==='lighting'){
    this.setMapSurfaceLight(level>0);
    this.setColosseumFacadeTrial(level>0);
    this.setStructureShadowTrial(level>0);
    this.setStructureLightingTrial(level>0);
    this.setUnitGroundShadowTrial(level===2);
    return;
  }if(reshape&&this.game){this.buildTerrain();return;}this.applyMapFx();}
  heightAt(t){return this.heights?.get(t.id)??pictureHeight(t);}
  surfaceHeight(x,z){
    const ck=(Math.round(x*2)|0)+':'+(Math.round(z*2)|0),hit=this._surfaceCache?.get(ck);
    if(hit!==undefined)return hit;
    const r=(z-90)/(R*1.5),q=(x-75)/(R*SQ)-r/2;let rx=Math.round(q),rz=Math.round(r),ry=Math.round(-q-r);const dx=Math.abs(rx-q),dy=Math.abs(ry+q+r),dz=Math.abs(rz-r);if(dx>dy&&dx>dz)rx=-ry-rz;else if(dz>dy)rz=-rx-ry;
    const tile=this.index.get(`${rx},${rz}`);if(!tile)return 0;const p=this.position(tile);if(this.game.map.wrapX){const period=R*SQ*this.game.map.width;x-=Math.round((x-p.x)/period)*period;}const px=x-p.x,pz=z-p.y;
    let res;
    if(px===0&&pz===0)res=this.heightAt(tile);
    else{
      for(let i=0;i<6;i++){const [ax,az,bx,bz,det]=HEX_SECTORS[i],u=(px*bz-bx*pz)/det,v=(ax*pz-px*az)/det;if(u>=-.0001&&v>=-.0001&&u+v<=1.0001){const va=this.cornerVertices.get(key(p.x+ax,p.y+az)),vb=this.cornerVertices.get(key(p.x+bx,p.y+bz));res=this.triangleHeight(tile,p,va,vb,Math.max(0,u),Math.max(0,v));break;}}
      if(res===undefined)res=this.heightAt(tile);
    }
    this._surfaceCache??=new Map();this._surfaceCache.set(ck,res);if(this._surfaceCache.size>8192)this._surfaceCache.delete(this._surfaceCache.keys().next().value);
    return res;
  }
  triangleHeight(tile,p,a,b,u,v){
    const profile=this.reliefProfiles?.get(tile.id),n=profile?.amplitude?RELIEF_SUBDIVISIONS:1;
    const sample=(uu,vv)=>this.groundVertexHeight(tile,p,a,b,uu,vv,profile);
    if(n===1)return sample(u,v);
    const i=Math.min(n-1,Math.floor(u*n)),j=Math.min(n-1-i,Math.floor(v*n)),fu=u*n-i,fv=v*n-j;
    if(fu+fv<=1)return sample(i/n,j/n)*(1-fu-fv)+sample((i+1)/n,j/n)*fu+sample(i/n,(j+1)/n)*fv;
    return sample((i+1)/n,(j+1)/n)*(fu+fv-1)+sample((i+1)/n,j/n)*(1-fv)+sample(i/n,(j+1)/n)*(1-fu);
  }
  groundVertexHeight(tile,p,a,b,u,v,profile=this.reliefProfiles?.get(tile.id)){
    return this.heightAt(tile)*(1-u-v)+a.height*u+b.height*v+interiorRelief(profile,u,v,(a.x-p.x)*u+(b.x-p.x)*v,(a.z-p.y)*u+(b.z-p.y)*v,R);
  }
  screen(t){const p=super.screen(t);p.x+=(this.renderOffset||0)*this.zoom;p.y-=this.heightAt(t)*COS*this.zoom;return p;}
  projectGround(x,z){return {x:(x+(this.renderOffset||0)-this.cam.x)*this.zoom+this.width/2,y:(z-this.cam.y)*this.zoom*SY+this.height/2-this.surfaceHeight(x,z)*COS*this.zoom};}
  screenNear(tile,reference){const p=this.screen(tile);if(this.game.map.wrapX){const period=R*SQ*this.game.map.width*this.zoom;p.x+=Math.round((reference.x-p.x)/period)*period;}return p;}
  resourceAnchor(tile){const p=this.position(tile);return this.projectGround(p.x,p.y+17);}
  applyCameraBounds(){
    this.cameraBounds=this.chartBounds||worldBounds(this.game.map,R);this.wrapWorld=this.game.map.wrapX??(this.game.visuals?.view===-1&&!this.game.map.tiles.some(t=>t.hidden||t.visible===false));
    this.minimumZoom=wholeWorldZoom(this.cameraBounds,this.width,this.height,SY);this.zoom=Math.max(this.minimumZoom,Math.min(2.8,this.zoom));
    this.cam=constrainCamera(this.cam,this.zoom,this.width,this.height,this.cameraBounds,this.wrapWorld,SY,this.chartInsets);
    this.visibleCopies=visibleWorldCopies(this.cam,this.zoom,this.width,this.cameraBounds,this.wrapWorld);
  }
  syncWorldCopies(){
    const revision=[this.terrainRevision,this.structureRevision,this.resourceRevision,this.borderRevision].join(':');
    this.worldCopies??=new Map();
    for(const [cycle,root]of this.worldCopies)if(revision!==this.copyRevision||!this.visibleCopies.includes(cycle)){
      root.traverse(o=>{if(o.isInstancedMesh)o.dispose();});this.scene.remove(root);this.worldCopies.delete(cycle);
    }
    this.copyRevision=revision;
    for(const cycle of this.visibleCopies){
      if(!cycle)continue;
      if(!this.worldCopies.has(cycle)){const root=new THREE.Group();root.position.x=cycle*this.cameraBounds.period;for(const group of [this.terrainGroup,this.structureGroup,this.resourceGroup])root.add(group.clone(true));this.scene.add(root);this.worldCopies.set(cycle,root);this.gpu.shadowMap.needsUpdate=true;}
      const root=this.worldCopies.get(cycle);root.children[2].visible=this.showResources;
      // Replica meshes keep their own frustum result; the original may be off-screen.
      root.children[0].children.forEach((o,i)=>{if(this.terrainGroup.children[i]===this.gridMesh)o.visible=this.showGrid;});
    }
  }
  viewportTiles(padding=0){
    const a=this.world(-120-padding,-150-padding),b=this.world(this.width+120+padding,this.height+150+padding),map=this.game.map,offset=this.renderOffset||0,result=[];
    const lo=Math.max(0,Math.floor((a.y-90)/(R*1.5))-1),hi=Math.min(map.height-1,Math.ceil((b.y-90)/(R*1.5))+1);
    const left=Math.max(0,Math.floor((a.x-offset-75)/(R*SQ))-1),right=Math.min(map.width-1,Math.ceil((b.x-offset-75)/(R*SQ))+1);
    for(let row=lo;row<=hi;row++)for(let col=left;col<=right;col++)result.push(map.tiles[row*map.width+col]);return result;
  }
  inView(tile,padding=100){return super.inView(tile,padding+(this.staticPaintingPad||0));}
  setBorderStyle(style){super.setBorderStyle(style);}
  buildResources(){release(this.resourceGroup);populateResources(this);this.resourceRevision=(this.resourceRevision||0)+1;this.dirty=true;}
  pick(x,y){
    if(!this.game)return null;
    const w=this.world(x,y),r=(w.y-90)/(R*1.5),q=(w.x-75)/(R*SQ)-r/2,map=this.game.map;
    let rx=Math.round(q),rz=Math.round(r),ry=Math.round(-q-r);const dx=Math.abs(rx-q),dy=Math.abs(ry+q+r),dz=Math.abs(rz-r);if(dx>dy&&dx>dz)rx=-ry-rz;else if(dz>dy)rz=-rx-ry;
    const rawCol=rx+Math.floor(rz/2),col=this.wrapWorld?canonicalColumn(rawCol,map.width):rawCol;
    const guess=rz>=0&&rz<map.height&&col>=0&&col<map.width?map.tiles[rz*map.width+col]:null;
    if(!this.cornerVertices)return guess;
    // An elevated silhouette projects north of the flat lookup, including at the map edge.
    // Test only nearby hexes, but use exactly the visible triangles and nearest camera depth.
    const anchorRow=Math.max(0,Math.min(map.height-1,rz)),anchorCol=Math.max(0,Math.min(map.width-1,col)),anchor=guess??map.tiles[anchorRow*map.width+anchorCol];
    const period=this.wrapWorld?R*SQ*map.width:0,projectedX=this.cam.x+(x-this.width/2)/this.zoom,projectedY=this.cam.y*SY+(y-this.height/2)/this.zoom,visited=new Set();
    let best=null,depth=-Infinity;
    for(let dq=-2;dq<=2;dq++)for(let dr=-2;dr<=3;dr++){
      const tile=this.index.get(`${anchor.q+dq},${anchor.r+dr}`);
      if(!tile||tile.hidden||visited.has(tile.id))continue;visited.add(tile.id);
      const p=this.position(tile),offset=period?Math.round((projectedX-p.x)/period)*period:0,xx=p.x+offset;
      if(Math.abs(xx-projectedX)>R+.001)continue;
      const profile=this.reliefProfiles?.get(tile.id),height=this.heightAt(tile),radiusY=R*SY+1;
      const corners=HEX_SECTORS.map(([ax,az])=>this.cornerVertices.get(key(p.x+ax,p.y+az)));
      const lo=Math.min(height,...corners.map(c=>c.height)),hi=Math.max(height,...corners.map(c=>c.height));
      if(projectedY<p.y*SY-radiusY-(hi+(profile?.amplitude??0)*1.2)*COS||
         projectedY>p.y*SY+radiusY-(lo-(profile?.amplitude??0)*.5)*COS)continue;
      const triangles=TERRAIN_TRIANGLES[profile?.amplitude?RELIEF_SUBDIVISIONS:1];
      for(let i=0;i<6;i++){
        const a=corners[i],b=corners[(i+1)%6],samples=new Map();
        const project=uv=>{
          let pt=samples.get(uv[0]*17+uv[1]);if(pt)return pt;
          const [u,v]=uv,z=p.y+(a.z-p.y)*u+(b.z-p.y)*v,h=this.groundVertexHeight(tile,p,a,b,u,v,profile);
          pt=[xx+(a.x-p.x)*u+(b.x-p.x)*v,z*SY-h*COS,z*COS+h*SY];
          samples.set(u*17+v,pt);return pt;
        };
        for(const cell of triangles){
          const candidate=triangleDepthAt(projectedX,projectedY,...cell.map(project));
          if(candidate>depth){depth=candidate;best=tile;}
        }
      }
    }
    return best??guess;
  }
  hitUnit(x,y,duringOrders=false,options=null){
    if(this.orders.length&&!duringOrders)return null;
    let depth;
    const checkDepth=hit=>{
      if(!Number.isFinite(hit.worldDepth))return true;
      if(options?.asyncDepth){
        depth=depth===undefined?this.contactPass.requestDepthAt(x/this.width,1-y/this.height,this.gpuFrames||0,options.onDepthReady):depth;
        return depth===undefined||depth+0.000002>=hit.worldDepth;
      }
      depth??=this.contactPass.depthAt(x/this.width,1-y/this.height);
      return depth+0.000002>=hit.worldDepth;
    };
    for(const hit of [...this.unitHits].reverse()){
      if(x<hit.x||x>hit.x+hit.width||y<hit.y||y>hit.y+hit.height)continue;
      if(hit.kind==='label')return hit.unit;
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
  updateTerrain(changedTiles,oldTiles,oldDepths){
    if(!changedTiles||!this.simulationClock?.autonomous||this.game.visuals?.view!==-1||!this.cornerVertices){
      const deferred=this.pendingTerrainTiles;
      if(changedTiles&&deferred?.size)changedTiles=[...new Set([...changedTiles,...deferred.keys()])];
      deferred?.clear();
      this.buildTerrain(changedTiles);
      return;
    }
    this.pendingTerrainTiles??=new Map();
    for(const id of changedTiles){
      const tile=this.game.map.tiles[id],old=oldTiles[id];
      const surface=tile.hidden!==old.hidden||tile.terrain!==old.terrain||tile.hill!==old.hill||tile.feature!==old.feature||
        tile.variant!==old.variant||tile.naturalWonder!==old.naturalWonder||
        String(tile.riverEdges??'')!==String(old.riverEdges??'')||
        oldDepths?.get(id)!==this.waterDepths.get(id)||
        isWater(tile)&&(tile.resource!==old.resource||tile.visible!==old.visible||resourceSceneryVisible(tile)!==resourceSceneryVisible(old));
      this.pendingTerrainTiles.set(id,surface||this.pendingTerrainTiles.get(id)===true);
    }
    this.flushVisibleTerrain();
  }
  flushVisibleTerrain(){
    const pending=this.pendingTerrainTiles;
    if(!pending?.size)return;
    const period=this.game.map.wrapX?R*SQ*this.game.map.width:0;
    const doAll=!this.simulationClock?.autonomous||this.game.visuals?.view!==-1,changed=[];let surface=false;
    const halfWidth=this.width/(2*this.zoom)+R*5,halfHeight=this.height/(2*this.zoom*SY)+R*6;
    for(const [id,changesSurface] of pending){
      const {x,y}=this.position(this.game.map.tiles[id]),dx=x-this.cam.x;
      const localX=period?dx-Math.round(dx/period)*period:dx;
      if(!doAll&&(Math.abs(localX)>halfWidth||Math.abs(y-this.cam.y)>halfHeight))continue;
      changed.push(id);surface||=changesSurface;pending.delete(id);
    }
    if(changed.length)this.buildTerrain(changed,!surface);
    return surface;
  }
  buildTerrain(changedTiles=null,sceneryOnly=false){
    if(!changedTiles)this.pendingTerrainTiles?.clear();
    if(!sceneryOnly)this._surfaceCache?.clear();
    this.base={width:R*SQ*(this.game.map.width+.8)+150,height:R*1.5*(this.game.map.height+1)+160};
    if(!this.gpu)return;
    const network=sceneryOnly?null:visibleRiverEdges(this.game.map);
    const riverKey=network?.edges.map(e=>`${e.a}/${e.b}:${+network.vertices.get(e.a).water}${+network.vertices.get(e.b).water}`).join('|'),riversChanged=!!network&&riverKey!==this.riverNetworkKey;
    if(network)this.riverNetworkKey=riverKey;
    let chunks=null;
    const tileChunks=(t,padding=R)=>{const p=this.position(t),keys=[];for(let x=Math.floor((p.x-padding)/960);x<=Math.floor((p.x+padding)/960);x++)for(let z=Math.floor((p.y-padding)/720);z<=Math.floor((p.y+padding)/720);z++)keys.push(x+':'+z);return keys;};
    if(changedTiles?.length&&this.cornerVertices){
      chunks=new Set();
      for(const id of changedTiles){const t=this.game.map.tiles[id];for(let dq=-3;dq<=3;dq++)for(let dr=-3;dr<=3;dr++){const near=this.index.get(`${t.q+dq},${t.r+dr}`);if(near)for(const key of tileChunks(near))chunks.add(key);}}
      const removed=[];for(const mesh of [...this.terrainGroup.children])if(sceneryOnly?mesh.isInstancedMesh&&chunks.has(mesh.userData.spatialChunk):mesh.name==='river-channel-and-banks'?riversChanged:chunks.has(mesh.userData.spatialChunk)){this.terrainGroup.remove(mesh);removed.push(mesh);}
      const retainedGeometry=new Set(),retainedMaterial=new Set([this.groundMaterial]);this.terrainGroup.traverse(mesh=>{if(mesh.geometry)retainedGeometry.add(mesh.geometry);if(mesh.material)retainedMaterial.add(mesh.material);});
      for(const mesh of removed){mesh.dispose?.();if(!retainedGeometry.has(mesh.geometry))mesh.geometry?.dispose();if(!retainedMaterial.has(mesh.material))mesh.material?.dispose();}
    }else release(this.terrainGroup);
    const tiles=this.game.map.tiles;
    let vertices,climateDetails,shore;
    if(!sceneryOnly){
      this.heights=new Map();this.reliefProfiles=new Map();
      climateDetails=new Map();
      vertices=new Map();shore=shoreProfile(tiles,this.index,t=>this.position(t),R,this.game.map.wrapX?R*SQ*this.game.map.width:0);const seamGroups=[];this.shoreStats={edges:shore.edges,channels:shore.channelSegments,beaches:true,wetSand:true};this.materialTileCounts=Object.fromEntries(TERRAIN_MATERIALS.map(name=>[name,0]));
      for(const t of tiles){const p=this.position(t),near=DIRECTIONS.map(([dq,dr])=>this.index.get(`${t.q+dq},${t.r+dr}`)),profile=terrainProfile(t,near),detail=surfaceDetail(t,near,this.game.map.height),{height,shoulder}=profile,color=new THREE.Color(t.hidden?'#30484b':palette[t.terrain]);
        const weights=surfaceWeights(t);weights.forEach((weight,i)=>{if(weight>.001)this.materialTileCounts[TERRAIN_MATERIALS[i]]++;});
        this.heights.set(t.id,height);this.reliefProfiles.set(t.id,profile);climateDetails.set(t.id,detail);
        for(let i=0;i<6;i++){const angle=(i*60-30)*Math.PI/180,x=p.x+Math.cos(angle)*R,z=p.y+Math.sin(angle)*R,k=key(x,z);let vertex=vertices.get(k);if(!vertex){vertex={x,z,height:0,color:new THREE.Color(0,0,0),weights:[0,0,0,0,0,0],detail:[0,0,0,0],count:0,water:false,waterDepth:0,waterCount:0};vertices.set(k,vertex);}vertex.height+=shoulder;vertex.color.add(color);for(let j=0;j<6;j++)vertex.weights[j]+=weights[j];detail.forEach((value,j)=>vertex.detail[j]+=value);vertex.count++;vertex.water||=isWater(t);if(!t.hidden&&isWater(t)){vertex.waterDepth+=this.waterDepths.get(t.id)??1;vertex.waterCount++;}}
      }
      if(this.game.map.wrapX){
        const period=R*SQ*this.game.map.width,left=75-R*SQ/2,seams=new Map();
        for(const v of vertices.values()){
          if(v.x>left+R*2&&v.x<left+period-R*2)continue;
          const x=left+((v.x-left)%period+period)%period,k=key(x,v.z);if(!seams.has(k))seams.set(k,[]);seams.get(k).push(v);
        }
        for(const group of seams.values())if(group.length>1){
          seamGroups.push(group);
          const sum={height:0,color:new THREE.Color(0,0,0),weights:[0,0,0,0,0,0],detail:[0,0,0,0],count:0,water:false,waterDepth:0,waterCount:0};
          for(const v of group){sum.height+=v.height;sum.color.add(v.color);sum.count+=v.count;sum.water||=v.water;sum.waterDepth+=v.waterDepth;sum.waterCount+=v.waterCount;v.weights.forEach((n,i)=>sum.weights[i]+=n);v.detail.forEach((n,i)=>sum.detail[i]+=n);}
          for(const v of group)Object.assign(v,{...sum,color:sum.color.clone(),weights:[...sum.weights],detail:[...sum.detail]});
        }
      }
      for(const vertex of vertices.values()){vertex.height=vertex.water?0:vertex.height/vertex.count;vertex.color.multiplyScalar(1/vertex.count);vertex.weights=vertex.weights.map(weight=>weight/vertex.count);vertex.detail=vertex.detail.map(value=>value/vertex.count);}
      // The topology also contains non-river corners; only carve the chosen channels.
      const riverCorners=new Set(network.edges.flatMap(edge=>[edge.a,edge.b]));
      for(const id of riverCorners){const node=network.vertices.get(id),v=vertices.get(key(node.x*R+75,node.z*R+90));if(v&&!v.water)v.height=Math.max(.35,v.height-2.2);}
      for(const group of seamGroups){const height=Math.min(...group.map(v=>v.height));for(const v of group)v.height=height;}
      this.cornerVertices=vertices;
      this.surfaceRevision=(this.surfaceRevision||0)+1;
    }
    if(!chunks||!this.lightingCasters)this.lightingCasters={trees:new Map()};
    const affected=chunks?tiles.filter(t=>tileChunks(t).some(key=>chunks.has(key))):tiles;
    const clearance=sceneryClearance(this,chunks?tiles.filter(t=>tileChunks(t,235).some(key=>chunks.has(key))):tiles);
    this.sceneryStats={treesPlaced:0,treesCleared:0};
    const positions=[],colors=[],surfaceA=[],surfaceB=[],surfaceLight=[],details=[],waterData=[],shoreDistance=[],roundedShoreDistance=[],shorePassage=[],fishData=[],tileIds=[],rivers=[],trunks=[],leaves=[],jungle=[];
    let terrainTileId;
    const addVertex=(x,y,z,color,weights,light,water,fish,hidden,detail)=>{tileIds.push(terrainTileId);positions.push(x,y,z);colors.push(color.r,color.g,color.b);surfaceA.push(...weights.slice(0,3));surfaceB.push(...weights.slice(3));details.push(...detail);surfaceLight.push(light);waterData.push(...water);shoreDistance.push(hidden?-120:shore.distanceAt(x,z,water[0]>.5));roundedShoreDistance.push(hidden?-120:shore.roundedAt(x,z,water[0]>.5));shorePassage.push(!hidden&&water[0]>.5?shore.passageAt(x,z):0);fishData.push(...fish);};
    for(const t of affected){
      this.lightingCasters.trees.set(t.id,[]);
      if(t.hidden)continue;
      const p=this.position(t);
      if(!sceneryOnly){
        terrainTileId=t.id;const profile=this.reliefProfiles.get(t.id),isWaterTile=isWater(t),light=t.visible===false&&!isWaterTile?.62:1,color=new THREE.Color(t.hidden?'#30484b':palette[t.terrain]);if(light<1)color.multiplyScalar(light);
        const weights=surfaceWeights(t),masked=t.hidden||isWaterTile,water=[!t.hidden&&isWaterTile?1:0,this.waterDepths.get(t.id)??1],fish=[p.x,p.y,t.resource==='fish'&&resourceSceneryVisible(t)?1:0];
        // Corner-only shoreline interpolation paints sand across narrow water bridges.
        // Sample shared edge midpoints near known shores; keep distant water inexpensive.
        const fine=(this.mapFx?.water||0)>0,subdivisions=water[0]&&shore.distanceAt(p.x,p.y,true)<R*2?(fine?4:SHORE_WATER_SUBDIVISIONS):profile.amplitude?RELIEF_SUBDIVISIONS:fine&&!masked&&shore.distanceAt(p.x,p.y,false)>-R*1.15?3:1;
        for(let i=0;i<6;i++){
          const angle=(i*60-30)*Math.PI/180,next=(i*60+30)*Math.PI/180,a=vertices.get(key(p.x+Math.cos(angle)*R,p.y+Math.sin(angle)*R)),b=vertices.get(key(p.x+Math.cos(next)*R,p.y+Math.sin(next)*R)),n=subdivisions,centerDetail=climateDetails.get(t.id);
          const point=([u,v])=>{const w=1-u-v,x=p.x*w+a.x*u+b.x*v,z=p.y*w+a.z*u+b.z*v,c=color.clone().multiplyScalar(w).add(a.color.clone().multiplyScalar(u*light)).add(b.color.clone().multiplyScalar(v*light)),ww=weights.map((value,j)=>masked?value:value*w+a.weights[j]*u+b.weights[j]*v),dd=centerDetail.map((value,j)=>masked?value:value*w+a.detail[j]*u+b.detail[j]*v);return [x,this.groundVertexHeight(t,p,a,b,u,v,profile),z,c,ww,light,[water[0],water[1]*w+(a.waterCount?a.waterDepth/a.waterCount:water[1])*u+(b.waterCount?b.waterDepth/b.waterCount:water[1])*v],fish,t.hidden,dd];};
          for(const triangle of TERRAIN_TRIANGLES[n])for(const uv of triangle)addVertex(...point(uv));
        }
      }
      if(t.feature&&!t.cityId&&!t.naturalWonder&&!isWater(t))for(let j=0;j<15;j++){let n=t.id*19+j,angle=j*2.399+(random(n+6)-.5)*.6,radius=['lumbermill','camp'].includes(t.improvement)?24+random(n)*8:Math.sqrt(random(n))*35,jit=(this.mapFx?.contact||0)>0&&!['lumbermill','camp'].includes(t.improvement),x=p.x+Math.cos(angle)*radius+(jit?(random(n+11)-.5)*13:0),z=p.y+Math.sin(angle)*radius+(jit?(random(n+12)-.5)*11:0),grove=jit?.84+.32*random(Math.floor(x/90)*7.13+Math.floor(z/90)*3.71):1,h=(9+random(n+5)*10)*grove;if(jit){const tw=this.tileAtWorld(x,z);if(!tw||tw.hidden||isWater(tw)){x=p.x+Math.cos(angle)*radius;z=p.y+Math.sin(angle)*radius;}}const base=this.surfaceHeight(x,z);if(!clearance.treeAllowed(x,z,base,h)){this.sceneryStats.treesCleared++;continue;}this.sceneryStats.treesPlaced++;this.lightingCasters.trees.get(t.id).push({x,z,height:h,radius:h*.52});trunks.push({position:[x,base+h*.2,z],scale:[.55,h*.4,.55],color:'#655132',distant:j%4===0});const entry={distant:j%4===0,position:[x,base+(t.feature==='jungle'?h*.62:h*.07),z],scale:t.feature==='jungle'?[h*.35,h*.4,h*.35]:[h*.62,h*.92,h*.62],rotation:[0,random(n+2)*6.28,0],color:jit?['#7f9e5c','#8aab66','#9db26b','#b0bb73'][Math.floor(random(n+8)*4)]:random(n+8)>.5?'#8aab66':'#b0bb73'};(t.feature==='jungle'?jungle:leaves).push(entry);}

    }
    if(!sceneryOnly){
      const geometry=new THREE.BufferGeometry();geometry.setAttribute('position',new THREE.Float32BufferAttribute(positions,3));geometry.setAttribute('color',new THREE.Float32BufferAttribute(colors,3));geometry.setAttribute('surfaceA',new THREE.Float32BufferAttribute(surfaceA,3));geometry.setAttribute('surfaceB',new THREE.Float32BufferAttribute(surfaceB,3));geometry.setAttribute('shoreDistance',new THREE.Float32BufferAttribute(shoreDistance,1));geometry.setAttribute('roundedShoreDistance',new THREE.Float32BufferAttribute(roundedShoreDistance,1));geometry.setAttribute('shorePassage',new THREE.Float32BufferAttribute(shorePassage,1));geometry.setAttribute('fishData',new THREE.Float32BufferAttribute(fishData,3));geometry.setAttribute('waterData',new THREE.Float32BufferAttribute(waterData,2));geometry.setAttribute('surfaceLight',new THREE.Float32BufferAttribute(surfaceLight,1));geometry.computeVertexNormals();smoothGroundNormals(geometry);
      geometry.setAttribute('surfaceDetail',new THREE.Float32BufferAttribute(details,4));geometry.setAttribute('tileId',new THREE.Uint16BufferAttribute(tileIds,1));
      const material=chunks?this.groundMaterial:groundMaterial(this.terrainTexture,this.waterTexture,this.biomeTexture,this.mapSurfaceLight);
      const ground=new THREE.Mesh(geometry,material);ground.receiveShadow=true;ground.name='terrain-ground';
      for(const mesh of spatialMeshes(ground)){if(!chunks||chunks.has(mesh.userData.spatialChunk))this.terrainGroup.add(mesh);else mesh.geometry.dispose();}
      this.groundMaterial=material;material.userData.softCoast.value=Number(this.softCoast);material.userData.coastContinuity.value=Number(this.coastContinuity!==false);material.userData.softCoastWrap.value.set(75-R*SQ*.5,this.game.map.wrapX?R*SQ*this.game.map.width:0);this.indexFogRanges();
    }
    const add=(shape,entries,lod=null)=>{if(!entries.length){shape.dispose();lod?.mid?.dispose();return;}const buckets=new Map(),material=new THREE.MeshStandardMaterial({color:'#ffffff',roughness:1,vertexColors:!!shape.attributes.color,flatShading:false});for(const e of entries){const k=Math.floor(e.position[0]/960)+':'+Math.floor(e.position[2]/720);if(chunks&&!chunks.has(k))continue;if(!buckets.has(k))buckets.set(k,[]);buckets.get(k).push(e);}if(!buckets.size){shape.dispose();material.dispose();return;}for(const [key,chunk]of buckets){const mesh=instances(shape,chunk,material);if(mesh){mesh.userData.spatialChunk=key;mesh.userData.minZoom=lod?.near??.65;this.terrainGroup.add(mesh);if(lod?.mid){const mid=instances(lod.mid,chunk,material);if(mid){mid.userData.spatialChunk=key;mid.userData.minZoom=.65;mid.userData.maxZoom=lod.near;this.terrainGroup.add(mid);}}if(lod?.distant!==false){const entries=chunk.filter((e,i)=>e.distant??i%4===0);if(entries.length){const distant=instances(shape,entries,material);distant.castShadow=false;distant.userData.spatialChunk=key;distant.userData.maxZoom=.65;this.terrainGroup.add(distant);}}}}};
    add(new THREE.CylinderGeometry(1,1,1,5),trunks,{near:1.25,distant:false});add(pineGeometry(),leaves,{near:1.25,mid:pineGeometry(6)});add(leafGeometry(),jungle);
    if(!sceneryOnly&&(!chunks||riversChanged)){
      const mouths=new Set();
      for(const edge of network.edges){
        const a=network.vertices.get(edge.a),b=network.vertices.get(edge.b),va=vertices.get(key(a.x*R+75,a.z*R+90)),vb=vertices.get(key(b.x*R+75,b.z*R+90));
        if(!va||!vb)continue;
        rivers.push(va.x,va.height,va.z,vb.x,vb.height,vb.z);
        if(a.water)mouths.add(key(va.x,va.z));
        if(b.water)mouths.add(key(vb.x,vb.z));
      }
      const contact=createRiverContactIndex(this.game.map.wrapX?R*SQ*this.game.map.width:0);
      this.riverContact=contact.query;
      if(riversChanged)this.riverContactRevision=(this.riverContactRevision||0)+1;
      this.riverMesh=waterways(rivers,(x,z)=>this.surfaceHeight(x,z),this.waterTexture,{mouthAt:(x,z)=>mouths.has(key(x,z)),contact});addSpatialMeshes(this.terrainGroup,this.riverMesh);this.riverStats=this.riverMesh.userData;
    }else if(!sceneryOnly)for(const mesh of this.terrainGroup.children)if(mesh.name==='river-channel-and-banks'&&chunks.has(mesh.userData.spatialChunk)){
      const position=mesh.geometry.getAttribute('position'),offset=mesh.geometry.getAttribute('surfaceOffset');
      for(let i=0;i<position.count;i++)position.setY(i,this.surfaceHeight(position.getX(i),position.getZ(i))+offset.getX(i));
      position.needsUpdate=true;mesh.geometry.computeBoundingBox();mesh.geometry.computeBoundingSphere();
    }

    this.terrainBuildStats={partial:!!chunks,sceneryOnly,replacedChunks:chunks?.size??null,tiles:affected.length};
    this.gpu.shadowMap.needsUpdate=true;this.terrainRevision=(this.terrainRevision||0)+1;this.applyMapFx();this.buildResources();
  }
  // Clock and transient animation updates repaint units; authoritative state still invalidates static layers.
  setSimulationState(session){
    const mode=session.mode==='turns',time=session.time??this.game?.realtime?.time??0,rate=session.rate||1,running=!!session.running,prev=this.simulationClock;
    const now=performance.now()/1000,autonomous=mode&&session.autonomous===true,presentationPaused=autonomous&&session.presentationPaused===true;
    const presentationTime=mode&&this.turnPresentation&&prev?prev.presentationTime+(prev.presentationPaused?0:now-prev.received):now;
    const changed=this.turnPresentation!==mode||!prev||prev.time!==time||prev.rate!==rate||prev.running!==running||prev.presentationPaused!==presentationPaused;
    if(prev&&prev.autonomous!==autonomous)this.clearMovementPresentation();
    this.spectatorMotion.setPaused(presentationPaused);
    this.turnPresentation=mode;this.simulationClock={time,rate,running,received:now,autonomous,presentationPaused,presentationTime,world:session.world};
    if(changed||running)this.unitFrame=true;
  }
  indexFogRanges(){
    this.fogRanges=new Map();
    for(const mesh of this.terrainGroup.children){
      const ids=mesh.geometry?.getAttribute('tileId');if(!ids)continue;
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
      const brightness=tile.visible===false?.62:1;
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
    if(this.turnPresentation)return clock?clock.presentationTime+(clock.presentationPaused?0:now-clock.received):now;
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
    if(expectedView!==undefined){this.waitingMovementView=expectedView;this.worldSprites.clear?.('dynamic');}
    this.spectatorMotion.clear();this.unitJourneys.clear();this.unitTurns.clear();this.unitFacings.clear();
    this.effects=[];this.spectatorActionEnd=0;this.visualKey=null;this.visualSequence=0;this._rtClockMax=undefined;
    this.setMovementReplay(null);this.unitFrame=true;
  }
  movementContext(game){
    const period=game.map.wrapX?R*SQ*game.map.width:0,
      camera={...this.cam,width:this.width,height:this.height,zoom:this.zoom,sy:SY,period};
    return {period,point:id=>this.position(game.map.tiles[id]),adjacent:(a,b)=>dist(a,b,game.map)===1,
      isAir:type=>UNITS[type]?.domain==='air',
      visible:points=>motionInViewport(points,camera),heading:id=>this.unitFacings.get(id),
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
      const label='回放 '+(Math.floor(replay.progress)+1)+'/'+replay.path.length;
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
      return Math.abs(localX)*this.zoom<this.width/2+100&&Math.abs(y-this.cam.y)*this.zoom*SY<this.height/2+160;
    });
  }
  setState(game){
    for(const u of [...game.units,...(game.visuals?.events||[]).map(e=>e.actor)])if(UNITS[u.type]?.medical)this.unitSprites.painted.ensure(u.type,()=>{this.dirty=true;});
    const previousGame=this.game,oldTiles=previousGame?.map.tiles;
    const isNew=this.game?.id!==game.id||this.game?.map.wrapX!==game.map.wrapX;
    const tilesChanged=this.game?.id!==game.id||oldTiles!==game.map.tiles;
    const journal=game.visuals;if(journal?.view===this.waitingMovementView)this.waitingMovementView=undefined;
    const journalKey=JSON.stringify([game.id,this.simulationClock?.world,journal?.epoch,journal?.view]);
    const sequence=journal?.sequence||0;
    const reset=this.visualKey!==journalKey||sequence<this.visualSequence||sequence-this.visualSequence>1024;
    const isRealtime=!!(game.realtime&&game.settings?.playMode!=='turns'),spectator=this.simulationClock?.autonomous===true&&!isRealtime;
    // Advance the journal cursor even when the map was not being watched.
    // Offscreen records remain available to explicit historical replay.
    const skipSpectatorPlayback=spectator&&(this.liveSpectatorSuspended||document.hidden);
    const pending=reset||skipSpectatorPlayback?[]:(journal?.events||[]).filter(e=>e.id>this.visualSequence);
    // A newly seen casualty can disappear before the lazy living sheet is loaded.
    for(const event of pending)if(!this.reduced&&event.kind==='death')this.unitSprites.painted.prepareDeath(event.actor.type,()=>{this.dirty=true;});
    const previous=new Map((this.game?.units||[]).map(u=>[u.id,u])),now=game.realtime?this.actionTime:performance.now()/1000,poses=new Map();
    const returned=new Set(game.units.filter(u=>previous.has(u.id)&&(u.returnSequence||0)!==(previous.get(u.id).returnSequence||0)).map(u=>u.id));
    for(const id of returned){this.unitJourneys.delete(id);this.unitTurns.delete(id);}
    for(let i=pending.length-1;i>=0;i--)if(returned.has(pending[i].actor.id)&&pending[i].kind==='move')pending.splice(i,1);
    // Transient journals are absent after load. Resume currently active poses
    // from persisted activity without replaying old completed battles.
    if(game.realtime&&reset)for(const entity of [...game.units,...game.cities]){
      const a=entity.activity;if(!a||['move','rebase'].includes(a.action.type))continue;
      const attacking=['attack','cityAttack'].includes(a.action.type),target=attacking||a.action.type==='heal'?(game.units.find(u=>u.id===a.action.targetUnit)||game.cities.find(c=>c.id===a.action.targetCity)):null;
      if(attacking&&!target)continue;
      pending.push({id:-entity.id,kind:attacking?'attack':'work',actor:{...entity,type:entity.type||'city'},target:target?{...target}:undefined,action:a.action.type,time:a.started,duration:attacking?1.1:a.action.type==='heal'?2:1.25});
    }
    for(const [id,journey]of this.unitJourneys)poses.set(id,sampleJourney(journey,now));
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
    this.visualKey=journalKey;this.visualSequence=sequence;
    if(isNew)this.worldSprites.clear?.('dynamic');
    this.citiesById=new Map(game.cities.map(c=>[c.id,c]));
    super.setState(game);
    this.unitsById=new Map(game.units.map(u=>[u.id,u]));
    if(isNew||reset){this.groundMarksKey=null;this.groundMarksOrigin=null;}
    this.movingUnits=game.units.filter(u=>['move','rebase'].includes(u.activity?.action.type));this.airUnits=game.units.filter(u=>UNITS[u.type].domain==='air');
    if(tilesChanged)this.updateFog(oldTiles);
    this.animations.clear();
    const alive=new Set(game.units.map(u=>u.id));for(const map of [this.unitJourneys,this.unitFacings,this.unitTurns])for(const id of map.keys())if(!alive.has(id))map.delete(id);
    for(const u of game.units){
      if(!this.unitFacings.has(u.id))this.unitFacings.set(u.id,initialHeading(u.type));
      const old=previous.get(u.id);
      if(isRealtime&&['move','rebase'].includes(u.activity?.action.type)){this.unitJourneys.delete(u.id);continue;}
      if(spectator||reset||returned.has(u.id)||!old||old.tile===u.tile)continue;
      if(journal?.view>=0&&u.owner!==journal.view&&!pending.some(e=>e.kind==='move'&&e.actor.id===u.id))continue;
      const events=pending.filter(e=>e.kind==='move'&&e.actor.id===u.id),ids=[old.tile];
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
      if(event.kind==='attack'){lastAttack.set(event.actor.id,event);droppedTargets.delete(event.actor.id);if(event.target){lastAttack.set(event.target.id,event);droppedTargets.delete(event.target.id);}}
      if((event.kind==='attack'||event.kind==='work'&&event.action==='heal'&&event.target)&&UNIT_RIGS[event.actor.type]&&!this.unitJourneys.has(event.actor.id)){
        const from=this.position(game.map.tiles[event.actor.tile]),to=this.position(game.map.tiles[event.target.tile]);if(game.map.wrapX){const period=R*SQ*game.map.width;to.x+=Math.round((from.x-to.x)/period)*period;}const heading=Math.atan2(to.y-from.y,to.x-from.x),startHeading=this.unitFacings.get(event.actor.id)??initialHeading(event.actor.type);
        if(this.reduced)this.unitFacings.set(event.actor.id,heading);else this.unitTurns.set(event.actor.id,{from:startHeading,to:heading,started:start,duration:.18});
      }
      if((!this.reduced||event.kind==='launch'||event.kind==='nuke')&&event.kind!=='move'){const duration=event.kind==='nuke'?NUKE_SECONDS:event.duration??(event.kind==='death'?PAINTED_UNITS[event.actor.type]?.deathDuration??(event.actor.type==='envoy'||UNITS[event.actor.type]?.medical?2.4:1.15):event.kind==='work'?1:event.kind==='attack'?1.1:.7),hit=lastAttack.get(event.actor.id),impact=hit?attackTiming(hit.actor.type,UNIT_MOTIONS[hit.actor.type]?.family).impact*1.1:.78,delay=isRealtime?0:event.kind==='death'?impact+.12:event.kind==='hurt'?impact:0;this.effects.push({...event,started:((!isRealtime)&&hit&&['hurt','death'].includes(event.kind)?starts.get(hit.id)??now:start)+delay,duration});}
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
        const lk=!t.hidden&&(t.district||t.fort||t.improvement||t.resource||t.cityId!=null)?`${t.district?.item}:${t.fort?1:0}:${t.improvement}:${t.resource}:${t.cityId}`:'';
        if(lk!==this._lightTileKeys[i]){this._lightTileKeys[i]=lk;ld=true;}
        const shadowKey=structureShadowCasterKey(t);if(shadowKey!==this._shadowTileKeys[i]){this._shadowTileKeys[i]=shadowKey;shd=true;}
        const bk=t.hidden?'h':[(t.owner??''),(t.cityStateTerritory??''),(t.territoryCity??'')].join(':');
        if(bk!==this._borderTileKeys[i]){this._borderTileKeys[i]=bk;bd=true;}
      }
      if(sd||!this._structTilesRev)this._structTilesRev=(this._structTilesRev||0)+1;
      if(ld||!this._lightTilesRev)this._lightTilesRev=(this._lightTilesRev||0)+1;
      if(shd||!this._shadowTilesRev)this._shadowTilesRev=(this._shadowTilesRev||0)+1;
      if(unitShadowFog){this.unitShadowFogRevision=(this.unitShadowFogRevision||0)+1;if(this.unitGroundShadowTrial)this.dirty=true;}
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
    release(this.structureGroup);populateStructures(this);this.structureRevision=(this.structureRevision||0)+1;this.gpu.shadowMap.needsUpdate=true;
  }
  refreshBorders(){
    const {game}=this;
    const key=[this.surfaceRevision,game.id,this._borderTilesRev,JSON.stringify([game.cities.map(c=>[c.id,c.owner,c.tile]),game.players.map(p=>p.color),game.cityStates?.states?.map(s=>[s.id,s.type])])].join('|');
    if(this.borderKey===key)return false;
    this.borderKey=key;this.buildBorders();
    return true;
  }
  buildBorders(){
    release(this.borderGroup);if(this.gridMesh){this.terrainGroup.remove(this.gridMesh);release(this.gridMesh);}const byOwner=new Map(),grid=[];
    this.cityTerritory=new Map();this.cityEdges=[];const citiesByOwner=new Map();for(const city of this.game.cities){if(!citiesByOwner.has(city.owner))citiesByOwner.set(city.owner,[]);citiesByOwner.get(city.owner).push(city);}
    for(const t of this.game.map.tiles){if(t.hidden||t.owner==null)continue;const cities=citiesByOwner.get(t.owner)||[];let nearest=null,best=Infinity;for(const city of cities){const home=this.game.map.tiles[city.tile],dq=t.q-home.q,dr=t.r-home.r,distance=(Math.abs(dq)+Math.abs(dr)+Math.abs(dq+dr))/2;if(distance<best){best=distance;nearest=city;}}if(nearest)this.cityTerritory.set(t.id,nearest.id);}
    for(const t of this.game.map.tiles){if(t.hidden)continue;const p=this.position(t);for(let i=0;i<6;i++){
      const [dq,dr]=DIRECTIONS[i],n=this.index.get(`${t.q+dq},${t.r+dr}`),a=(-30-i*60)*Math.PI/180,b=(30-i*60)*Math.PI/180,va=this.cornerVertices?.get(key(p.x+Math.cos(a)*R,p.y+Math.sin(a)*R)),vb=this.cornerVertices?.get(key(p.x+Math.cos(b)*R,p.y+Math.sin(b)*R));if(!va||!vb)continue;
      const edge=[va.x,va.height+1.1,va.z,vb.x,vb.height+1.1,vb.z];if(!n||n.id>t.id)grid.push(...edge);
      const city=this.cityTerritory.get(t.id),other=n?this.cityTerritory.get(n.id):undefined,same=!!n&&n.owner===t.owner&&!(t.owner===this.game.freeCityFaction?.id&&city!==other);
      if(city!==undefined&&(!same||other!==city&&n.id>t.id))this.cityEdges.push({edge,owner:t.owner,cities:[city,other],internal:same});
      if(t.owner!==null&&t.owner!==undefined&&!same){if(!byOwner.has(t.owner))byOwner.set(t.owner,[]);byOwner.get(t.owner).push(...edge);}
    }}
    for(const [owner,points]of byOwner)this.borderGroup.add(segments(points,cityOwnerView(this.game,owner)?.color||'#df8875',.88));
    this.countryBorderPaths=this.traceBorderEdges(this.cityEdges.filter(e=>!e.internal));this.selectedBorderKey=null;
    this.gridMesh=new THREE.Group();addSpatialMeshes(this.gridMesh,segments(grid,'#dae3c1',.18));this.gridMesh.visible=this.showGrid;this.terrainGroup.add(this.gridMesh);
    this.borderRevision=(this.borderRevision||0)+1;
  }
  updateLightingBake(){
    if(!this.groundMaterial)return;
    if(!this.reduced&&this.isDragging&&this.lightingBake){
      this._lightingDirtyAfterPan=true;
      bindWorldLighting(this.groundMaterial,this.lightingBake,this.nearShadows);
      return;
    }
    this._lightingDirtyAfterPan=false;
    const region=this.simulationClock?.autonomous&&this.game.visuals?.view===-1?lightingViewport(this,this.lightingRegion):null;
    this.lightingRegion=region;
    const contact=this.mapFx?.contact??0;
    const source=[this.lightingStateKey,this.structureShadowTrial?this.structureShadowStateKey:'',this.terrainRevision,contact,this.structureShadowTrial].join('|');
    let key=source;
    if(region){
      const regionKey=[region.world,region.left,region.right,region.top,region.bottom].join(':');
      const checkKey=regionKey+'|'+source;
      if(this.lightingCheckKey!==checkKey){
        const nearby=tile=>{const {x,y}=this.position(tile);return lightingPointInRegion(region,x,y,235);};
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
      const bake=bakeWorldLighting(this,region);this.lightingBake?.dispose();this.lightingBake=bake;this.lightingBakeKey=key;this.lightingBakeCount=(this.lightingBakeCount||0)+1;
    }
    bindWorldLighting(this.groundMaterial,this.lightingBake,this.nearShadows);
  }
  updateCamera(){
    const halfW=this.width/(2*this.zoom),halfH=this.height/(2*this.zoom);this.camera.left=-halfW;this.camera.right=halfW;this.camera.top=halfH;this.camera.bottom=-halfH;
    this.camera.position.set(this.cam.x,2400*SY,this.cam.y+2400*COS);this.camera.lookAt(this.cam.x,0,this.cam.y);this.camera.updateProjectionMatrix();this.camera.updateMatrixWorld();
    // Stable light cells avoid redrawing the shadow map for every drag pixel.
    const x=Math.round(this.cam.x/96)*96,z=Math.round(this.cam.y/96)*96,lightKey=`${x}:${z}`;if(this.lightKey===lightKey)return;
    if(!this.reduced&&this.isDragging){this._shadowDirtyAfterPan=true;return;}
    this.lightKey=lightKey;
    this.sun.position.set(x+WORLD_LIGHTING.sun[0],WORLD_LIGHTING.sun[1],z+WORLD_LIGHTING.sun[2]);this.sun.target.position.set(x,0,z);this.sun.target.updateMatrixWorld();this.gpu.shadowMap.needsUpdate=true;
  }
  cullScenery(){
    const key=[this.cam.x,this.cam.y,this.zoom,this.width,this.height,this.copyRevision,this.visibleCopies.join(','),this.showGrid,this.showResources].join(':');
    if(key===this.cullKey)return;this.cullKey=key;
    cullFrustum.setFromProjectionMatrix(cullMatrix.multiplyMatrices(this.camera.projectionMatrix,this.camera.matrixWorldInverse));
    // A small apron retains entering objects and nearby shadow casters.
    const apron=80/this.zoom;for(const plane of cullFrustum.planes)plane.constant+=apron;
    const sphere=cullSphere;let total=0,visible=0;
    const matRev=`${this.terrainRevision}:${this.structureRevision}:${this.resourceRevision}:${this.copyRevision}:${this.borderRevision}`;
    if(this._matrixWorldRev!==matRev){this.scene.updateMatrixWorld(true);this._matrixWorldRev=matRev;}
    const userPanning=!this.reduced&&this.isDragging;
    const visit=group=>group.traverse(mesh=>{
      if(!mesh.isMesh&&!mesh.isLineSegments)return;
      total++;const detail=mesh.userData;
      detail.receivesShadow??=mesh.receiveShadow;mesh.receiveShadow=this.zoom>=.65&&detail.receivesShadow;
      const lod=(detail.minZoom===undefined||this.zoom>=detail.minZoom)&&(detail.maxZoom===undefined||this.zoom<detail.maxZoom);
      if(mesh.isInstancedMesh){if(!mesh.boundingSphere)mesh.computeBoundingSphere();sphere.copy(mesh.boundingSphere);}else{if(!mesh.geometry.boundingSphere)mesh.geometry.computeBoundingSphere();sphere.copy(mesh.geometry.boundingSphere);}
      sphere.applyMatrix4(mesh.matrixWorld);
      const next=lod&&cullFrustum.intersectsSphere(sphere);
      if(mesh.visible!==next&&mesh.castShadow&&Math.abs(sphere.center.x-this.sun.target.position.x)<=480+sphere.radius&&Math.abs(sphere.center.z-this.sun.target.position.z)<=480+sphere.radius){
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
  render(){
    if(!this.game||!this.gpu||this.contextLost)return;
    if(this.menuOpen||document.documentElement.classList.contains('b4-codex-open'))return;
    const delta=cameraElapsed(this.renderTime,this.time);this.renderTime=this.time;

    if(this.keys.size&&!document.querySelector('dialog[open]')){const step=16*delta*30/this.zoom;this.cam.x+=((this.keys.has('ArrowRight')||this.keys.has('KeyD')?1:0)-(this.keys.has('ArrowLeft')||this.keys.has('KeyA')?1:0))*step;this.cam.y+=((this.keys.has('ArrowDown')||this.keys.has('KeyS')?1:0)-(this.keys.has('ArrowUp')||this.keys.has('KeyW')?1:0))*step/SY;this.markCameraDirty();}
    const autonomous=this.simulationClock?.autonomous,presentationPaused=this.simulationClock?.presentationPaused;
    const actionTime=this.actionTime;
    for(const [id,journey]of this.unitJourneys){if(this.reduced||actionTime-journey.started>=journey.duration){this.unitFacings.set(id,journey.headings.at(-1));this.unitJourneys.delete(id);this.unitFrame=true;}else if(!autonomous)this.unitFrame=true;}
    for(const [id,turn]of this.unitTurns){if(this.reduced||actionTime-turn.started>=turn.duration){this.unitFacings.set(id,turn.to);this.unitTurns.delete(id);this.unitFrame=true;}else if(!autonomous)this.unitFrame=true;}
    const idleVisible=!this.reduced&&this.game.units.length&&this.zoom>=IDLE_MIN_ZOOM&&(this.unitCullingStats?.candidates??1)>0;
    const animatedUnits=!this.reduced&&(this.movingUnits.length||this.unitJourneys.size||this.unitTurns.size);
    const unitMotion=animatedUnits||this.effects.length,motionInterval=1/(autonomous?30:60)-.0001;
    if(!presentationPaused&&(unitMotion||idleVisible)&&this.time-(this.lastUnitFrame||0)>=(unitMotion?motionInterval:1/IDLE_FPS)){this.lastUnitFrame=this.time;this.unitFrame=true;}
    if(!this.reduced&&this.game.climate?.disasters?.length&&this.time-(this.lastWeatherFrame||0)>=1/8){this.lastWeatherFrame=this.time;this.unitFrame=true;}
    const oldEffects=this.effects.length;this.effects=this.effects.filter(e=>actionTime-e.started<e.duration);if(oldEffects!==this.effects.length||!autonomous&&oldEffects)this.unitFrame=true;
    if(this.targetCam){this.applyCameraBounds();this.targetZoom=Math.max(this.minimumZoom,Math.min(2.8,this.targetZoom));this.targetCam=constrainCamera(this.targetCam,this.targetZoom,this.width,this.height,this.cameraBounds,this.wrapWorld,SY,this.chartInsets);if(this.wrapWorld)this.targetCam.x+=Math.round((this.cam.x-this.targetCam.x)/this.cameraBounds.period)*this.cameraBounds.period;}
    if(this.targetCam){const f=this.reduced?1:cameraEase(delta);this.cam.x+=(this.targetCam.x-this.cam.x)*f;this.cam.y+=(this.targetCam.y-this.cam.y)*f;this.zoom+=(this.targetZoom-this.zoom)*f;if(Math.abs(this.cam.x-this.targetCam.x)+Math.abs(this.cam.y-this.targetCam.y)<.7&&Math.abs(this.zoom-this.targetZoom)<.002){this.cam={...this.targetCam};this.zoom=this.targetZoom;this.targetCam=null;}this.markCameraDirty();}
    if(autonomous&&this.spectatorMotion.size&&(this.dirty||this.unitFrame||this.time-(this.lastSpectatorFrame??-Infinity)>=motionInterval)){
      this.lastSpectatorFrame=this.time;
      if(this.spectatorMotion.tick(this.time,this.movementContext(this.game)))this.unitFrame=true;
    }
    if(!this.reduced&&(this.riverStats?.segments||this.waterReady)&&this.time-(this.lastRiverFrame||0)>=1/this.waterRate()){
      this.lastRiverFrame=this.time;if(!this.dirty&&!this.unitFrame&&this.waterNearCamera())this.waterFrame=true;
    }
    if(this.game.routes.length&&!this.reduced&&this.time-(this.lastRouteFrame||0)>=(this.zoom>=IDLE_MIN_ZOOM?1/ROUTE_FPS:2/ROUTE_FPS)){this.lastRouteFrame=this.time;this.unitFrame=true;}
    if(!this.dirty&&!this.unitFrame&&!this.waterFrame)return;
    if(!this.dirty&&((this._modalEl??=document.getElementById('modal'))?.open&&!this._modalEl.hasAttribute('data-workshop')||(this._clpEl??=document.querySelector('dialog.clp'))?.open)){this.unitFrame=false;this.waterFrame=false;return;}
    this.applyCameraBounds();
    if(this.flushVisibleTerrain()){this.buildStructures();this.refreshBorders();}
    const overlayFrame=this.dirty||this.unitFrame;this.dirty=false;this.unitFrame=false;this.waterFrame=false;
    this.updateCamera();this.syncWorldCopies();ensureWallArt(this);
    if(this.groundMaterial?.userData.resources)this.groundMaterial.userData.resources.value=this.showResources?1:0;
    this.borderGroup.visible=false;this.resourceGroup.visible=this.showResources;if(this.gridMesh)this.gridMesh.visible=this.showGrid;
    this.cullScenery();this.updateLightingBake();
    if(!this.isDragging&&this._shadowDirtyAfterPan){this._shadowDirtyAfterPan=false;this.gpu.shadowMap.needsUpdate=true;}
    // Unit bodies share scene depth. Water-only ticks reuse their cached paint;
    // reduced motion freezes water and all idle animation.
    const waterTick=this.reduced?0:Math.floor(this.time*this.waterRate()),groundKey=[this.cam.x,this.cam.y,this.zoom,this.width,this.height,this.copyRevision,this.visibleCopies.join(','),this.showGrid,this.showResources,this.textureReady,this.biomeReady,this.waterReady,this.terrainTexture.version,this.biomeTexture.version,this.waterTexture.version,waterTick].join(':');
    const renderWorld=(moving=false)=>{if(this.groundMaterial?.userData.time)this.groundMaterial.userData.time.value=this.reduced?0:this.time;if(this.riverMesh)this.riverMesh.material.uniforms.time.value=this.reduced?0:this.time;if(!this.nearShadows||!this.reduced&&this.isDragging)this.gpu.shadowMap.needsUpdate=false;this.contactPass.setMoving(!this.reduced&&moving);this.worldRenderStats=this.contactPass.render(this.scene,this.camera);this.gpuFrames=(this.gpuFrames||0)+1;};
    this.renderedFrames++;
    // Water-only ticks refresh the WebGL terrain; the 2D overlay canvas above it is left untouched.
    if(!overlayFrame){if(groundKey!==this.groundFrameKey){this.groundFrameKey=groundKey;renderWorld(false);}this.waterOnlyFrames=(this.waterOnlyFrames||0)+1;return;}
    const c=this.ctx;c.setTransform(this.dpr,0,0,this.dpr,0,0);c.clearRect(0,0,this.width,this.height);this.labelBlocks=[];this.unitBadges=[];this.unitLabels=[];this.unitHits=[];
    this.effectsByUnit=new Map();for(const effect of this.effects){if(this.actionTime<effect.started)continue;if(!this.effectsByUnit.has(effect.actor.id))this.effectsByUnit.set(effect.actor.id,[]);this.effectsByUnit.get(effect.actor.id).push(effect);}
    drawChartFog(this,c);
    // World paint uses scene depth; information labels stay on the HUD canvas.
    const staticKey=[this.staticRevision,this.mapSurfaceLight?1:0,this.colosseumFacadeTrial?1:0,this.zoom,this.width,this.height,this.dpr,this.visibleCopies.join(','),this.cameraBounds?.period,this.borderStyle,this.showBorders,this.showResources,this.showYields,this.hovered,this.selected?.type,this.selected?.id,this.selected?.tile].join(':');
    this.staticLayers??=new Map();
    // Extra pixels cover short pans, including HiDPI displays (kept < 160 so boundary invalidations stay sharp).
    const pad=this.width*this.dpr<=4400&&this.height*this.dpr<=2600?128:64;
    const beyond=()=>this.visibleCopies.some(cycle=>{const layer=this.staticLayers.get(cycle);return !layer?.ready||layer.pad!==pad||Math.abs((this.cam.x-layer.cam.x)*this.zoom)>pad||Math.abs((this.cam.y-layer.cam.y)*this.zoom*SY)>pad;});
    const rebuildStatic=staticKey!==this.staticKey||beyond();this.staticKey=staticKey;
    const depthCameraKey=[this.cam.x,this.cam.y,this.zoom,this.width,this.height,this.dpr,this.visibleCopies.join(',')].join(':');
    // Ground ink (borders, routes, orders) is re-uploaded whenever the camera moves; while it moves it is drawn at half
    // resolution (a quarter of the upload), and redrawn sharp once the camera has rested.
    const camMoved=!!this.marksCamera&&(this.marksCamera.x!==this.cam.x||this.marksCamera.y!==this.cam.y||this.marksCamera.zoom!==this.zoom);this.marksCamera={x:this.cam.x,y:this.cam.y,zoom:this.zoom};
    if(camMoved){this.marksMovingUntil=performance.now()+135;clearTimeout(this.marksSettle);this.marksSettle=setTimeout(()=>{this.marksMovingUntil=0;this.markCameraDirty();},140);}
    const marksMoving=camMoved||(this.marksMovingUntil||0)>performance.now();
    const ordersKey=this.orders.length?this.orders.map(o=>typeof o==='number'?o:(o.tile+':'+(o.type||''))).join(','):'';
    const inkRoute=this.orderPreview||this.marchOrder,previewKey=inkRoute?`${inkRoute.path?.join(',')||''}|${inkRoute.arrivals?.join(',')||''}|${inkRoute.nuclear?.join(',')||''}`:'';
    const routesKey=this.game.routes.length?this.game.routes.map(r=>`${r.from}>${r.to}`).join(','):'';
    const marksContentKey=[staticKey,this.borderKey,this.zoom,this.width,this.height,this.dpr,this.hoveredUnit?1:0,this.planningLensRevision||0,this.placementLabels?.map(s=>s.tile+':'+(s.blocked?0:1)).join(',')||'',this.mapLens||'none',this._lensInputKey,ordersKey,previewKey,routesKey,this.workshopPreview?.join(',')||''].join('|');
    const origin=this.groundMarksOrigin,mdx=origin?(origin.camX-this.cam.x)*this.zoom:0,mdy=origin?(origin.camY-this.cam.y)*this.zoom*SY:0;
    const canShiftMarks=marksMoving&&!rebuildStatic&&origin&&origin.key===marksContentKey&&Math.abs(mdx)<=128&&Math.abs(mdy)<=128&&this.visibleCopies.every(cycle=>this.staticLayers.get(cycle)?.ready);
    const ms=this.marksScale=marksMoving?.5:1,marks=this.groundMarksCanvas,w=Math.max(1,Math.round(this.width*this.dpr*ms)),h=Math.max(1,Math.round(this.height*this.dpr*ms));
    const groundMarksKey=marksContentKey+'|'+ms+'|'+this.cam.x+'|'+this.cam.y;
    const rebuildMarks=!canShiftMarks&&(rebuildStatic||marks.width!==w||marks.height!==h||this.groundMarksKey!==groundMarksKey||this.visibleCopies.some(cycle=>!this.staticLayers.get(cycle)?.ready));
    const planningCopies=rebuildMarks&&(this.placementLabels?.length||this.settlementLens?.size)?[]:null;
    let gc=null;
    if(rebuildMarks){if(marks.width!==w||marks.height!==h){marks.width=w;marks.height=h;}gc=marks.getContext('2d',{willReadFrequently:true});gc.setTransform(this.dpr*ms,0,0,this.dpr*ms,0,0);gc.clearRect(0,0,this.width,this.height);}
    if(rebuildStatic)this.worldSprites.begin('static');this.worldSprites.begin('dynamic');this.unitShadows.begin();
    for(const cycle of this.visibleCopies){this.renderOffset=cycle*this.cameraBounds.period;
    const viewport=this.viewportTiles();
    let layer=this.staticLayers.get(cycle);if(!layer){layer={canvas:document.createElement('canvas'),ground:document.createElement('canvas'),labels:[],ready:false};this.staticLayers.set(cycle,layer);}
    if(rebuildStatic||!layer.ready){
      const lc=layer.canvas,w=Math.max(1,Math.ceil((this.width+2*pad)*this.dpr)),h=Math.max(1,Math.ceil((this.height+2*pad)*this.dpr));if(lc.width!==w||lc.height!==h){lc.width=w;lc.height=h;}
      const sc=lc.getContext('2d');sc.setTransform(1,0,0,1,0,0);sc.clearRect(0,0,w,h);sc.setTransform(this.dpr,0,0,this.dpr,pad*this.dpr,pad*this.dpr);const start=this.labelBlocks.length;
      const ground=layer.ground;if(ground.width!==w||ground.height!==h){ground.width=w;ground.height=h;}this.groundCtx=ground.getContext('2d',{willReadFrequently:true});this.groundCtx.setTransform(1,0,0,1,0,0);this.groundCtx.clearRect(0,0,w,h);this.groundCtx.setTransform(this.dpr,0,0,this.dpr,pad*this.dpr,pad*this.dpr);
      this.staticPaintingPad=pad;try{this.drawStaticOverlay(sc,this.viewportTiles(pad));}finally{this.staticPaintingPad=0;}layer.labels=this.labelBlocks.splice(start);layer.cam={...this.cam};layer.pad=pad;layer.ready=true;this.staticFrames=(this.staticFrames||0)+1;
    }else{this.unitOnlyFrames=(this.unitOnlyFrames||0)+1;}
    const dx=(layer.cam.x-this.cam.x)*this.zoom,dy=(layer.cam.y-this.cam.y)*this.zoom*SY;
    this.labelBlocks.push(...layer.labels.map(rect=>({...rect,x:rect.x+dx,y:rect.y+dy})));
    c.save();c.setTransform(1,0,0,1,0,0);c.drawImage(layer.canvas,(dx-layer.pad)*this.dpr,(dy-layer.pad)*this.dpr);c.restore();
    if(rebuildMarks){
      gc.save();gc.setTransform(this.marksScale||1,0,0,this.marksScale||1,0,0);gc.drawImage(layer.ground,(dx-layer.pad)*this.dpr,(dy-layer.pad)*this.dpr);gc.restore();
      // Trade routes and nuclear previews form a light animated layer above the cached overlay.
      this.drawRouteOverlay(gc);
    }
    let candidates=0;
    if(this.waitingMovementView===undefined){
    const unitTiles=new Set(viewport.map(t=>t.id));
    // Elevated idle aircraft can be visible above an off-screen ground tile.
    for(const u of this.airUnits||[])unitTiles.add(u.tile);
    for(const u of this.movingUnits)if(UNITS[u.type]?.domain==='air'||unitTiles.has(u.activity.to))unitTiles.add(u.tile);
    for(const e of this.effects)if(e.kind==='attack'&&UNITS[e.actor.type]?.domain==='air')unitTiles.add(e.actor.tile);
    // Legacy multi-tile journeys can cross the viewport while their logical
    // destination lies outside it. Keep these moving groups as candidates.
    for(const id of this.unitJourneys.keys()){const u=this.unitsById.get(id);if(u)unitTiles.add(u.tile);}
    for(const id of this.spectatorMotion.ids()){const u=this.unitsById.get(id);if(u)unitTiles.add(u.tile);}
    for(const tile of unitTiles){const units=this.unitIndex.get(tile);if(units){candidates+=units.length;this.drawUnits(c,tile,units);}}
    for(const effect of this.effects)if((!autonomous||effect.started<=actionTime)&&(effect.kind==='death'||effect.kind==='work'&&effect.retired))this.drawUnits(c,effect.actor.tile,[effect.actor],effect);
    this.drawActionEffects(c);
    }
    this.unitCullingStats={total:this.game.units.length,candidates};
    this.drawRouteDots(c);
    if(rebuildMarks){
      this.drawLensOverlay(gc,viewport);
      if(planningCopies)planningCopies.push({cycle,tiles:viewport});
      this.drawPlanningBorders(gc,viewport);
      // Unit rings are painted at the interpolated sprite position in drawUnits.
      // A tile outline here would jump ahead to the authoritative destination.
      const selected=this.selected?.type==='unit'?null:this.selected?.tile??this.selected;if(typeof selected==='number')this.highlight(gc,selected,'#ffe0a0',2.2);
      if(this.hovered!==null&&this.hovered!==selected&&!this.hoveredUnit)this.highlight(gc,this.hovered,'#f1ecd1',1);
      if(!this.placementLabels?.length)for(const order of this.orders){const id=typeof order==='number'?order:order.tile;if(order.type==='move'){this.drawMarchCell(gc,this.game.map.tiles[id]);continue;}this.highlight(gc,id,order.type==='attack'?'#f49676':'#d8e9af',1.8);}
      // Workshop list hover: the legal plots of the hovered district or wonder.
      if(!this.placementLabels?.length)for(const id of this.workshopPreview||[])this.highlight(gc,id,'#f3c55b',2.6);
    }
    const city=this.selected?.type==='city'?this.citiesById?.get(this.selected.id):null;
    if(city&&this.zoom>.5)for(const id of city.worked||[]){const tile=this.game.map.tiles[id];if(!tile||tile.hidden||!this.inView(tile))continue;const p=this.screen(tile);c.fillStyle='#dbe9b7';c.font='bold 12px sans-serif';c.textAlign='center';c.fillText('●',p.x,p.y-20*this.zoom);}
    if(rebuildMarks)this.drawMarchPath(gc);
    }this.renderOffset=0;
    if(planningCopies)this.drawPlanningBands(gc,planningCopies,{behind:true});
    if(rebuildStatic)this.worldSprites.end('static');this.worldSprites.end('dynamic');this.unitShadows.end();
    this.syncPanResolution(!this.reduced&&this.isDragging);
    const depthSceneKey=`${this.terrainRevision}:${this.copyRevision}:${this.showGrid?1:0}:${this.showResources?1:0}:${this._panGpuScale||1}`;
    if(!this.groundDepthReady||this.depthCameraKey!==depthCameraKey||this.depthSceneKey!==depthSceneKey){
      // The reference depth includes connected relief (including mountain terrain)
      // but excludes trees and structures so raised objects hide the ground ink.
      if(this._groundExcludeKey!==depthSceneKey){
        const scenery=group=>group.children.filter(mesh=>mesh.isInstancedMesh);
        this._groundExclude=[this.structureGroup,this.resourceGroup,this.worldSprites.group,this.unitShadows.mesh,...scenery(this.terrainGroup),...[...this.worldCopies.values()].flatMap(root=>[root.children[1],root.children[2],...scenery(root.children[0])])];
        this._groundExcludeKey=depthSceneKey;
      }
      this.contactPass.captureGround(this.scene,this.camera,this._groundExclude);this.groundDepthReady=true;this.depthCameraKey=depthCameraKey;this.depthSceneKey=depthSceneKey;
    }
    for(const cycle of this.staticLayers.keys())if(!this.visibleCopies.includes(cycle))this.staticLayers.delete(cycle);
    if(rebuildMarks){this.groundMarksKey=groundMarksKey;this.groundMarksOrigin={camX:this.cam.x,camY:this.cam.y,key:marksContentKey};this.contactPass.setGroundMarks(marks);this.contactPass.setGroundMarksTransform(0,0,1,1);}
    else if(canShiftMarks){this.contactPass.setGroundMarksTransform(-mdx/this.width,mdy/this.height,1,1);}
    else if(origin){this.contactPass.setGroundMarksTransform(0,0,1,1);}
    this.groundFrameKey=groundKey;renderWorld(this.isDragging||marksMoving);this.drawTraders(c);this.drawUnitBadges(c);this.drawUnitLabels(c);this.drawPlacementLabels(c);this.drawMarchLabels(c);this.drawMovementReplay(c);this.drawMinimap();
  }
  drawStaticOverlay(c,viewport){
    if(this.showBorders)this.drawCityBorders(this.groundCtx);
    for(const t of viewport)if(!t.hidden&&this.inView(t)){
      const p=this.screen(t),item=t.district?.item,city=t.district&&this.citiesById?.get(t.district.city),painted=t.fort||['barracks','airport','missilesilo'].includes(item)||t.district?.kind==='wonder'||t.construction||uniqueDistrictKey(t,city);
      if(painted)this.worldSprites.draw('static','tile:'+t.id,this.position(t),{x:p.x-80*this.zoom,y:p.y-95*this.zoom,width:160*this.zoom,height:135*this.zoom},sc=>{drawFortification(this,sc,t);if((t.district||t.construction)&&!drawWorldWonder(this,sc,t))drawUniqueDistrictStructure(this,sc,t);drawAirport(this,sc,t);drawMissileSilo(this,sc,t);return {key:[t.id,structureDensity(this.index,t),t.visible===false?0:1,t.fort?.hp,t.fort?.owner,t.pillaged?1:0,t.district?.item,t.district?.stage,t.district?.kind,t.construction?.item,t.construction?.stage,t.owner,city?.buildings?.join(','),city?.hp].join('|')};},{bottom:12,paintShadow:t.visible!==false&&(!this.structureShadowTrial||structureShadowCasterKind(t)!=='colosseum'),surfaceLight:this.mapSurfaceLight&&t.visible!==false&&item!=='colosseum'?.94:0});
      if(encounterArtKind(this,t))this.worldSprites.draw('static','encounter:'+t.id,this.position(t),{x:p.x-33*this.zoom,y:p.y-52*this.zoom,width:66*this.zoom,height:65*this.zoom},sc=>drawEncounterArt(this,sc,t),{bottom:10,paintShadow:t.visible!==false,surfaceLight:this.mapSurfaceLight&&t.visible!==false?.94:0});
      if(t.cityState)drawCityStateLabel(this,c,t);
      if(t.archaeology)this.worldSprites.draw('static','archaeology:'+t.id,this.position(t),{x:p.x-18*this.zoom,y:p.y-12*this.zoom,width:42*this.zoom,height:34*this.zoom},sc=>drawArchaeologyMark(sc,t,p,this.zoom),{bottom:12});
      if(t.ruin)this.worldSprites.draw('static','ruin:'+t.id,this.position(t),{x:p.x-26*this.zoom,y:p.y-42*this.zoom,width:52*this.zoom,height:54*this.zoom},sc=>drawRuin(this,sc,t,p),{bottom:8,surfaceLight:this.mapSurfaceLight&&t.visible!==false?.67:0});
      if(t.naturalWonder)this.worldSprites.draw('static','natural:'+t.id,this.position(t),{x:p.x-45*this.zoom,y:p.y-82*this.zoom,width:90*this.zoom,height:104*this.zoom},sc=>drawNaturalWonder(this,sc,t,p),{bottom:12,surfaceLight:this.mapSurfaceLight&&t.visible!==false?.66:0});
      if(t.pillaged&&t.district?.kind!=='wonder'||t.roadPillaged){c.fillStyle='#dca38b';c.font='12px sans-serif';c.fillText('×',p.x+18*this.zoom,p.y+5);}
      if(this.showResources&&t.resource&&this.zoom>.55)drawResource(c,t,this.resourceAnchor(t),this.zoom,(this.hovered===t.id||this.selected?.tile===t.id)?RESOURCES[t.resource]?.name||t.resource:'');
      if(this.showYields&&this.zoom>.5&&!t.cityId&&!t.district){c.font='10px Georgia';c.textAlign='center';c.fillStyle=t.visible===false?'#b9c2ae':'#f5e9c3';c.fillText(this.yieldLabel(t),p.x,p.y+25*this.zoom);}
      if(t.camp){c.fillStyle='#d5866f';c.font='15px Georgia';c.fillText('⚑',p.x+12,p.y-18*this.zoom);}
    }
    for(const site of cityDams(this)){
      const p=projectDam(this,site),pad=(this.staticPaintingPad||0)+64,z=this.zoom;
      if(p.x<-pad||p.x>this.width+pad||p.y<-pad||p.y>this.height+pad)continue;
      drawDamWaterContact(this,this.groundCtx,site);
      this.worldSprites.draw('static','dam:'+site.city,{x:site.x,y:site.z},{x:p.x-18*z,y:p.y-30*z,width:36*z,height:38*z},
        sc=>drawCityDam(this,sc,site),{bottom:6,surfaceLight:this.mapSurfaceLight?.82:0});
    }
    for(const city of this.game.cities)if(this.inView(this.game.map.tiles[city.tile]))this.drawCityOverlay(c,city);
    for(const city of this.structureCities||[])if(city.remembered&&this.inView(this.game.map.tiles[city.tile]))this.drawCityPhysical(city);
    this.drawRememberedCities(c);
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
    const period=this.game.map.wrapX?this.cameraBounds.period*this.zoom:0,labels=[];
    for(const stop of stops){const t=this.game.map.tiles[stop.tile];if(!t||t.hidden)continue;const p=this.screen(t);
      for(const copy of this.visibleCopies){const x=p.x+copy*period;if(x>=-30&&x<=this.width+30&&p.y>=-20&&p.y<=this.height+20)labels.push({...stop,x,y:p.y});}
    }
    drawMarchBadges(c,labels,this.game.turn,this.zoom<.7);
  }
  drawCityBorders(c){
    const selected=this.selected?.type==='city'?this.selected.id:null;
    this.strokeBorderPaths(c,this.countryBorderPaths||[]);
    if(selected!==null){if(this.selectedBorderKey!==selected){this.selectedBorderKey=selected;this.selectedBorderPaths=this.traceBorderEdges(this.cityEdges.filter(e=>e.cities.includes(selected)));}this.strokeBorderPaths(c,this.selectedBorderPaths,true);}
  }
  projectBorderVertex(p){return {x:(p[0]+(this.renderOffset||0)-this.cam.x)*this.zoom+this.width/2,y:(p[2]-this.cam.y)*this.zoom*SY+this.height/2-p[1]*COS*this.zoom};}
  fillTile(c,id,color){const t=this.game.map.tiles[id],p=this.position(t);c.beginPath();for(let i=0;i<6;i++){const a=(i*60-30)*Math.PI/180,x=p.x+Math.cos(a)*R,z=p.y+Math.sin(a)*R,v=this.cornerVertices.get(key(x,z)),sx=(x+(this.renderOffset||0)-this.cam.x)*this.zoom+this.width/2,sy=(z-this.cam.y)*this.zoom*SY+this.height/2-(v?.height||0)*COS*this.zoom;(i?c.lineTo:c.moveTo).call(c,sx,sy);}c.closePath();c.fillStyle=color;c.fill();}
  highlight(c,id,color,width){const t=this.game.map.tiles[id];if(!t)return;const p=this.position(t);c.beginPath();for(let i=0;i<6;i++){const angle=(i*60-30)*Math.PI/180,x=p.x+Math.cos(angle)*R,z=p.y+Math.sin(angle)*R,v=this.cornerVertices?.get(key(x,z)),sx=(x+(this.renderOffset||0)-this.cam.x)*this.zoom+this.width/2,sy=(z-this.cam.y)*this.zoom*SY+this.height/2-(v?.height||0)*COS*this.zoom;(i?c.lineTo:c.moveTo).call(c,sx,sy);}c.closePath();c.strokeStyle=color;c.lineWidth=width;c.stroke();}
  drawCityOverlay(c,city){
    this.drawCityPhysical(city);const p=this.screen(this.game.map.tiles[city.tile]),owner=cityOwnerView(this.game,city.owner);if(this.zoom<.35){c.beginPath();c.arc(p.x,p.y,3.5,0,Math.PI*2);c.fillStyle=owner.color;c.fill();return;}
    const size=cityLabelSize(c,city),x=p.x-size.width/2,y=p.y-40*this.zoom-size.height+12;this.labelBlocks.push(drawCityLabel(c,city,owner,x,y,()=>{this.dirty=true;}));
    const pressure=drawCityPressure(c,city,p.x,p.y+30*this.zoom);if(pressure)this.labelBlocks.push(pressure);
  }
  drawCityPhysical(city){
    const tile=this.game.map.tiles[city.tile];if(!tile||tile.hidden)return;const p=this.screen(tile);
    if((this.zoom<.35||!cityWallTier(city))&&!city.buildings.some(key=>UNIQUE_STRUCTURE_ART[key]))return;
    const worldWallShadow=this.structureShadowTrial&&this.zoom>=.35&&structureShadowCasterKind(tile,city)==='wall';
    const shadowPaint=worldWallShadow&&city.buildings.some(key=>UNIQUE_STRUCTURE_ART[key])?(sc=>drawUniqueCityStructures(this,sc,city)):null;
    this.worldSprites.draw('static','city:'+city.id,this.position(tile),{x:p.x-80*this.zoom,y:p.y-95*this.zoom,width:160*this.zoom,height:140*this.zoom},sc=>{sc.save();if(city.remembered)sc.globalAlpha=.65;drawUniqueCityStructures(this,sc,city);drawCityWalls(this,sc,city);sc.restore();return {key:[city.id,city.owner,city.tile,structureDensity(this.index,tile),city.remembered?1:0,city.population,city.hp,city.walls,city.wallLevel,city.wallMax,city.visualEra,city.buildings?.join(',')].join('|')};},{bottom:28,lift:1,paintShadow:!worldWallShadow,shadowPaint,surfaceLight:this.mapSurfaceLight&&!city.remembered&&tile.visible!==false?.88:0});
  }
  merchantImage(){
    if(!this._traderImage){
      this._traderImage=new Image();
      this._traderImage.onload=()=>{this.unitSprites.register(this._traderImage,['trader'],2,1);for(const [key]of this.unitSprites.frames)if(key.startsWith('trader:'))this.unitSprites.frames.delete(key);this.unitFrame=true;};
      this._traderImage.src='/assets/civ6-districts/trader.png';
    }
    return this._traderImage;
  }
  drawTraders(c){
    const routes=[...(this.game?.routes||[]),...(this.game?.tradeRoutes||[]).filter(r=>r.foreign&&r.currentTile!=null)];if(!routes.length||this.zoom<.42)return;
    const img=this.merchantImage();if(!img.complete||!img.naturalWidth)return;
    if(!this.reduced&&!this._traderAtlasRequested){
      this._traderAtlasRequested=true;requestTraderAtlas(img).then(atlas=>{if(atlas){this._traderAtlas=atlas;this.unitFrame=true;}});
    }
    const atlas=!this.reduced&&this._traderAtlas,cell=atlas?atlas.width/TRADER_POSES:0;
    const clock=this.simulationClock?.autonomous?this.actionTime:this.time;
    const hw=img.naturalWidth/2,hh=img.naturalHeight,period=this.game.map.wrapX?R*SQ*this.game.map.width:0;
    const size=Math.max(18,Math.min(44,32*this.zoom));
    c.save();
    for(const r of routes){
      const fromC=this.citiesById?.get(r.from),toC=this.citiesById?.get(r.to);if(r.currentTile==null&&!(r.path?.length>1)&&(!fromC||!toC))continue;
      const path=r.currentTile!=null?[r.currentTile,r.currentTile]:Array.isArray(r.path)&&r.path.length>1?r.path:[fromC.tile,toC.tile];
      const len=path.length-1,speed=.24,targetStep=r.step||0;
      let step=this.reduced?targetStep:((clock*speed+(r.id*0.17))%(len*2));
      if(r.trader||r.currentTile!=null){
        this._merchantProgress??=new Map();
        if(this._merchantProgress.size>128)this._merchantProgress.clear();
        let previous=this._merchantProgress.get(r.id);
        if(!previous||previous.len!==len)previous={step:targetStep,from:targetStep,start:clock,len};
        else if(previous.step!==targetStep){previous={step:targetStep,from:(targetStep-previous.step+2*len)%(2*len)===1?previous.step:targetStep,start:clock,len};}
        this._merchantProgress.set(r.id,previous);
        const advance=previous.step===previous.from?0:1;
        step=this.reduced?targetStep:(previous.from+advance*Math.max(0,Math.min(1,(clock-previous.start)*2.5)))%(len*2);
      }
      const phase=step/len;
      const tPos=phase<=1?phase*len:(2-phase)*len,idx=Math.min(len-1,Math.max(0,Math.floor(tPos))),frac=tPos-idx;
      const tA=this.game.map.tiles[path[idx]],tB=this.game.map.tiles[path[idx+1]];
      if(!tA||!tB||tA.hidden||tB.hidden)continue;
      const pA=this.position(tA),pB=this.position(tB);
      if(period)pB.x+=Math.round((pA.x-pB.x)/period)*period;
      const wx=pA.x+(pB.x-pA.x)*frac,wy=pA.y+(pB.y-pA.y)*frac;
      const pose=traderPose(clock,r.id,this.reduced);
      for(const cycle of this.visibleCopies){
        const sx=(wx+cycle*(this.cameraBounds?.period||0)-this.cam.x)*this.zoom+this.width/2,sy=(wy-this.cam.y)*this.zoom*SY+this.height/2;
        if(sx<-48||sx>this.width+48||sy<-48||sy>this.height+48)continue;
        const naval=isWater(tA)||isWater(tB),flip=(pB.x-pA.x)*(phase<=1?1:-1)<0;
        c.fillStyle='rgba(16,14,10,.30)';c.beginPath();c.ellipse(sx,sy+size*.22,size*.36,size*.14,0,0,Math.PI*2);c.fill();
        c.save();c.translate(sx,sy);if(flip)c.scale(-1,1);
        if(atlas)c.drawImage(atlas,pose*cell,naval?cell:0,cell,cell,-size/2,-size*.62,size,size);
        else c.drawImage(img,naval?hw:0,0,hw,hh,-size/2,-size*.62,size,size);
        c.restore();
      }
    }
    c.restore();
  }
  // District / wonder placement lens: the adjacency yield on every legal plot (best plots gilded) and a muted mark on
  // plots in reach that cannot take it. Labels sit on the HUD canvas so they never write into terrain caches.
  drawPlacementLabels(c){
    const labels=this.placementLabels;if(!labels?.length||!this.game)return;
    const z=Math.max(.7,Math.min(1.25,this.zoom));
    c.save();c.textAlign='center';c.textBaseline='middle';
    const savedOffset=this.renderOffset;try{for(const cycle of this.visibleCopies||[0]){
    this.renderOffset=cycle*(this.cameraBounds?.period||0);
    for(const label of labels){const t=this.game.map.tiles[label.tile];if(!t||t.hidden||t.visible===false||!this.inView(t))continue;const p=this.screen(t);
      if(label.blocked){c.globalAlpha=.75;c.fillStyle='rgba(20,16,14,.55)';c.beginPath();c.arc(p.x,p.y,7*z,0,Math.PI*2);c.fill();c.strokeStyle='#d9806b';c.lineWidth=1.6;c.beginPath();c.moveTo(p.x-3.5*z,p.y-3.5*z);c.lineTo(p.x+3.5*z,p.y+3.5*z);c.moveTo(p.x+3.5*z,p.y-3.5*z);c.lineTo(p.x-3.5*z,p.y+3.5*z);c.stroke();c.globalAlpha=1;continue;}
      const art=Number.isFinite(label.adjacency)&&Object.hasOwn(LENS_YIELD_ART,label.yieldKey)?LENS_YIELD_ART[label.yieldKey]:null;
      const glyph=art&&lensYieldGlyph(label.yieldKey),value=art?signedYield(label.adjacency):null;
      const text=art?(glyph?value:art.short+' '+value):label.text||'✓',iconSize=glyph?14*z:0,iconGap=glyph?4*z:0;
      c.font=`700 ${Math.round(12*z)}px "Microsoft YaHei",sans-serif`;
      const content=c.measureText(text).width+iconSize+iconGap,w=content+14*z,h=22*z,x=p.x-w/2,y=p.y-h/2;
      c.fillStyle=label.best?'rgba(66,46,12,.92)':'rgba(14,22,30,.86)';c.strokeStyle=label.best?'#f3cf6b':art?.ink||'#d8e9af';c.lineWidth=label.best?2:1.2;
      c.beginPath();c.roundRect?c.roundRect(x,y,w,h,h/2):c.rect(x,y,w,h);c.fill();c.stroke();
      if(glyph){
        const scale=iconSize/24;
        c.save();c.translate(p.x-content/2,p.y-iconSize/2);c.scale(scale,scale);c.lineCap='round';c.lineJoin='round';c.lineWidth=2.1;c.strokeStyle=art.ink;c.stroke(glyph);c.restore();
      }
      c.fillStyle=label.best?'#ffe8a6':art?.ink||'#eef3dc';c.fillText(text,p.x+(iconSize+iconGap)/2,p.y+.5);}
    }}finally{this.renderOffset=savedOffset;c.restore();}
  }
  drawUnitBadges(c){
    for(const {unit,x,y,scale,color,active,ready,promotion} of this.unitBadges){
      const badgeScale=Math.max(.72,Math.min(1.18,scale));
      const badge=drawUnitBadge(c,unit.type,x,y,color,{scale:badgeScale,active,ready,secondary:this.game.players[unit.owner]?.secondaryColor});
      if(unit.formation==='corps'||unit.formation==='army'){
        const stars=unit.formation==='army'?'★★★':'★★';
        c.save();c.font=`700 ${Math.round(9*badgeScale)}px Georgia,serif`;c.textAlign='center';
        c.fillStyle='#14181c';c.fillText(stars,x+1,y-14*badgeScale+1);
        c.fillStyle='#f5d98a';c.fillText(stars,x,y-14*badgeScale);c.restore();
      }
      const hit={...badge,unit,kind:'badge'};
      this.unitHits.push(hit);this.labelBlocks.push(hit);
      if(!promotion)continue;
      const bx=x+23*badgeScale;
      c.save();c.fillStyle='#173135';c.strokeStyle='#f3d38e';c.lineWidth=1.3*scale;
      c.beginPath();c.arc(bx,y,7*scale,0,Math.PI*2);c.fill();c.stroke();
      c.beginPath();c.moveTo(bx-4*scale,y+1*scale);c.lineTo(bx,y-3*scale);c.lineTo(bx+4*scale,y+1*scale);c.moveTo(bx,y-3*scale);c.lineTo(bx,y+4*scale);c.stroke();c.restore();
      this.unitHits.push({unit,kind:'promotion',x:bx-8*scale,y:y-8*scale,width:16*scale,height:16*scale});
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
    const journey=this.unitJourneys.get(unit.id);if(journey)return sampleJourney(journey,time);
    const turn=this.unitTurns.get(unit.id),f=turn?Math.max(0,Math.min(1,(time-turn.started)/turn.duration)):1;
    return {position:this.position(this.game.map.tiles[unit.tile]),heading:turn?turn.from+angleDelta(turn.from,turn.to)*f*f*(3-2*f):this.unitFacings.get(unit.id)??initialHeading(unit.type),stage:turn&&f<1?'turn':'idle',weight:0,phase:0,settle:0,done:!turn||f===1};
  }
  tileAtWorld(x,z){
    const r=(z-90)/(R*1.5),q=(x-75)/(R*SQ)-r/2;let rx=Math.round(q),rz=Math.round(r),ry=Math.round(-q-r);const dx=Math.abs(rx-q),dy=Math.abs(ry+q+r),dz=Math.abs(rz-r);if(dx>dy&&dx>dz)rx=-ry-rz;else if(dz>dy)rz=-rx-ry;return this.index.get(`${rx},${rz}`);
  }
  drawUnits(c,tile,units,ghost=null,onlyIndex=null){
    const t=this.game.map.tiles[tile];if(!t||t.hidden)return;
    const names=!ghost&&this.showUnitNames&&this.zoom>.5,baseScale=Math.max(.12,unitScaleAt(this.zoom)),spread=56*unitScaleAt(this.zoom)/1.15;
    for(let index=0;index<units.length;index++){
      if(onlyIndex!==null&&onlyIndex!==index)continue;
      const u=units[index],spec=UNITS[u.type],profile=u.type==='giantdeathrobot'&&!u.ranged?UNIT_MOTIONS.warrior:UNIT_MOTIONS[u.type],color=this.game.players[u.owner]?.color||(u.cityState?'#adbdc1':'#de806c'),effects=this.effectsByUnit?.get(u.id)||this.effects.filter(e=>e.actor.id===u.id&&this.actionTime>=e.started),attack=effects.findLast(e=>e.kind==='attack'),hurt=effects.findLast(e=>e.kind==='hurt'),work=effects.findLast(e=>e.kind==='work'),pose=this.unitPose(u),ground=pose.position;
      if(u.type==='trader')this.merchantImage();
      const deckHost=!ghost&&u.carrierId!==undefined?this.unitsById?.get(u.carrierId):null,scale=baseScale*(deckHost&&!attack?.42:1);
      if(u.type==='drone'&&attack){const target=this.position(this.game.map.tiles[attack.target.tile]);if(this.game.map.wrapX)target.x+=Math.round((ground.x-target.x)/(R*SQ*this.game.map.width))*R*SQ*this.game.map.width;pose.heading=Math.atan2(target.y-ground.y,target.x-ground.x);}
      let flightGround=ground;if(['bomber','stealthbomber','fighter','jetfighter','stealthfighter'].includes(u.type)&&attack&&!this.reduced){const f=Math.max(0,Math.min(1,(this.actionTime-attack.started)/1.1)),dest=this.position(this.game.map.tiles[attack.target.tile]);if(this.game.map.wrapX)dest.x+=Math.round((ground.x-dest.x)/(R*SQ*this.game.map.width))*R*SQ*this.game.map.width;pose.heading=Math.atan2(dest.y-ground.y,dest.x-ground.x)+(f>.70?Math.PI:0);const reach=f<.375?f/.375:f<.70?1:(1-f)/.30;flightGround={x:ground.x+(dest.x-ground.x)*reach,y:ground.y+(dest.y-ground.y)*reach};}if(spec.domain==='air'&&this.tileAtWorld(flightGround.x,flightGround.y)?.hidden)continue;
      const p=this.projectGround(flightGround.x,flightGround.y),flightHeight=aircraftAltitude(u.type,{time:this.actionTime,stage:pose.stage,attack,ghost,reduced:this.reduced}),altitude=flightHeight*scale;const companion=this.unitById?.get(u.linkedUnit),moving=u.activity?.action.type==='move'?u.activity:null,otherMove=companion?.activity?.action.type==='move'?companion.activity:null,progress=a=>Math.max(0,Math.min(1,(this.actionTime-a.started)/Math.max(.001,a.ends-a.started)));let pairing=companion?.tile===u.tile?1:0;if(moving?.action.detach&&pairing)pairing=1-progress(moving);else if(otherMove?.action.detach&&pairing)pairing=1-progress(otherMove);else if(moving&&companion?.tile===moving.to)pairing=progress(moving);else if(otherMove&&otherMove.to===u.tile)pairing=progress(otherMove);p.x+=companion?(u.id<companion.id?-1:1)*spread*.5*pairing:(index-(units.length-1)/2)*spread;const clearance=id=>{const n=this.game.map.tiles[id];return n&&(this.cityIndex.has(id)||n.district||n.improvement||n.fort)?22*scale:0;};const clearancePx=spec.domain!=='air'?(moving?clearance(moving.from)*(1-progress(moving))+clearance(moving.to)*progress(moving):clearance(tile)):0;if(clearancePx)p.y+=clearancePx;
      if(deckHost&&!attack){const host=this.projectGround(ground.x,ground.y),hostIndex=units.findIndex(v=>v.id===deckHost.id),slot=units.filter(v=>v.carrierId===deckHost.id).findIndex(v=>v.id===u.id);p.x=host.x+(hostIndex-(units.length-1)/2)*spread+(slot?12:-8)*baseScale;p.y=host.y-15*baseScale;}
      if(p.x<-160||p.x>this.width+160||p.y<-160||p.y-altitude>this.height+160)continue;
      if(PAINTED_UNITS[u.type]?.lazy&&!this.unitSprites.painted.sheets.has(u.type)&&!this.unitSprites.painted.pending.has(u.type))this.unitSprites.painted.ensure(u.type,()=>{this.dirty=true;});
      const transport=unitTransport(u,this.tileAtWorld(ground.x,ground.y)||t),active=!ghost&&this.selected?.type==='unit'&&this.selected.id===u.id,ready=u.moves>0&&!u.acted,rig=UNIT_RIGS[u.type],naval=spec.domain==='sea'||!!transport;
      const hasPainted=this.unitSprites.painted.sheets.has(u.type);let dx=0,dy=0,rotation=0,alpha=1;
      if(!this.reduced&&!ghost){
        const step=pose.phase;dy=-Math.abs(Math.sin(step))*profile.bob*scale*pose.weight;rotation=Math.sin(step)*Math.min(profile.swing,.08)*.3*pose.weight;
        if(pose.stage==='idle'&&this.zoom>=IDLE_MIN_ZOOM){const qIdle=Math.floor((((this.actionTime*(naval?1.8:2.3)+u.id)%(Math.PI*2))+Math.PI*2)%(Math.PI*2)/(Math.PI*.5))*(Math.PI*.5);dy+=Math.sin(qIdle)*scale*(naval?.65:.28);if(naval)rotation+=Math.sin(qIdle)*.015;}
        if(pose.stage==='stop')rotation+=(pose.settle||0)*(rig.kind==='tracked'?.035:.018);dy+=(pose.settle||0)*scale*.55;
      }
      if(hasPainted){dy=0;rotation=0;}
      if(attack){const attackF=Math.max(0,Math.min(1,(this.actionTime-attack.started)/attack.duration)),target=this.screenNear(this.game.map.tiles[attack.target.tile],p),direction=Math.sign(target.x-p.x)||1,pulse=Math.sin(attackF*Math.PI);if(['melee','cavalry','naval'].includes(profile.family)){const reach=meleeApproach(attackF)*.52;dx=(target.x-p.x)*reach;dy+=(target.y-p.y)*reach;rotation=hasPainted?0:direction*pulse*profile.swing*.35;}else {dx=-direction*pulse*(hasPainted?1.5:4)*scale;rotation=hasPainted?0:-direction*pulse*profile.swing;}}
      const jump=this.unitJourneys.get(u.id),jumpProgress=pose.jumpProgress??(jump?.jump?(this.actionTime-jump.started)/jump.duration:null);if(jumpProgress!==null&&!this.reduced)dy-=Math.sin(Math.max(0,Math.min(1,jumpProgress))*Math.PI)*48*scale;
      if(work&&!hasPainted){const workF=Math.max(0,(this.actionTime-work.started)/work.duration);dy-=Math.abs(Math.sin(workF*Math.PI*4))*2*scale;rotation+=Math.sin(workF*Math.PI*4)*.08;}
      if(hurt){const hurtF=Math.max(0,(this.actionTime-hurt.started)/hurt.duration);dx+=Math.sin(hurtF*32)*3*(1-hurtF);}
      const paintedDeath=ghost?.kind==='death'&&!!this.unitSprites.painted.sheets.get(u.type)?.death;
      if(ghost){const fade=Math.max(0,Math.min(1,(this.actionTime-ghost.started)/ghost.duration));alpha=paintedDeath?Math.min(1,(1-fade)/.28):(1-fade)**1.5;if(!hasPainted){dy+=fade*12;rotation+=ghost.kind==='death'?fade*.85:0;}}
      // Arrived envoys periodically present their document while awaiting negotiations.
      const envoyPhase=u.type==='envoy'&&u.envoy?.state==='arrived'&&pose.stage==='idle'?Math.max(0,this.actionTime-(u.envoy.arrivedAt||0))%16/4.8:null;
      const action=paintedDeath&&!transport?'death':attack&&!transport?'attack':!transport&&(work||envoyPhase!==null&&envoyPhase<1)?'work':pose.stage==='move'&&pose.weight>.12?'move':'idle';
      const phase=action==='death'?Math.max(0,Math.min(.999,(this.actionTime-ghost.started)/ghost.duration)):action==='attack'?Math.max(0,Math.min(.999,(this.actionTime-attack.started)/attack.duration)):action==='work'?work?Math.max(0,Math.min(.999,(this.actionTime-work.started)/work.duration)):envoyPhase:action==='move'?pose.phase/(Math.PI*2):((this.actionTime*.24+u.id*.173)%1);
      const fc=this.unitSprites.frameCount,rawIndex=Math.floor(phase*fc)%fc,idleStride=Math.max(1,Math.floor(fc/4));
      const frameIndex=this.reduced||pose.cheap&&!attack&&!work||ghost&&!paintedDeath?-1:action==='idle'?Math.floor(rawIndex/idleStride)*idleStride:rawIndex;
      const promoAvailable=!ghost&&this.game.players[u.owner]?.manual&&this.game.visuals?.view===u.owner&&(u.upgradeOptions?.some(o=>o.available)||veteranChoices(u).length)?1:0;
      const hurtStep=hurt&&this.actionTime-hurt.started<.35?Math.round((this.actionTime-hurt.started)*20):0;
      // Project from the same interpolated pose/formation as the painted unit.
      // Planes parked aboard a carrier keep their local deck contact instead
      // of adding another shadow onto the water beneath their host.
      const shadowKind=spec.domain==='air'?(u.type==='drone'?'drone':'air'):transport?'transport':naval?'sea':'land';
      const unitProjection=this.unitGroundShadowTrial&&!window.__noRelight&&this.zoom>.44&&!ghost&&!(deckHost&&!attack);
      if(onlyIndex===null){
        if(unitProjection){
          const g=this.projectGround(flightGround.x,flightGround.y);
          const anchor=transport?1:hasPainted?this.unitSprites.painted.sheets.get(u.type)?.spec.baseSign:rig.baseSign;
          const sign=(Math.cos(pose.heading)<0?-1:1)*(anchor??1);
          const calibration=this.shadowCalibration===false||flightHeight>0?null:unitShadowCalibration(u.type,transport,sign);
          const x=flightGround.x+(p.x+dx-g.x)/this.zoom+(calibration?.x||0);
          const z=flightGround.y+Math.max(-16,Math.min(22,(p.y+Math.max(0,dy)-g.y)/(this.zoom*SY)))+(calibration?.z||0);
          const large=shadowKind==='land'?rig.kind==='tracked'||rig.kind==='wheeled'||profile.family==='cavalry'
            :transport==='cargo'||['aircraftcarrier','battleship','bomber','stealthbomber','assaultship'].includes(u.type);
          const alternate=shadowKind==='land'?null:{kind:shadowKind,height:flightHeight*.86,heading:pose.heading,hull:calibration?.hull||0};
          this.unitShadows.add(u.id,x,z,large,this.renderOffset||0,rig.kind==='tracked'&&shadowKind==='land',alternate,calibration?.contact||0);
        }
        const motionKey=pose.stage==='idle'||pose.cheap&&!attack&&!work?0:`${frameIndex}:${action}:${pose.stage==='move'?Math.floor(((pose.phase||0)/(Math.PI*2)%1)*8):0}`;
        const facingKey=hasPainted?(Math.cos(pose.heading)<0?-1:1):pose.heading.toFixed(2);
        const preKey=[u.type,u.owner,this.game.players[u.owner]?.secondaryColor||'',u.greatPersonClass||'',scale.toFixed(4),color,ready?1:0,active?1:0,u.hp,u.maxHp,transport||'',Math.round(altitude),Math.round(dx*2)/2,Math.round(dy*2)/2,rotation.toFixed(3),alpha.toFixed(2),hurtStep,u.envoy?.protected?1:0,frameIndex,action,facingKey,hasPainted?1:0,paintedDeath?1:0,this.artReady?1:0,this.extraArtReady?1:0,this.unitSprites.transports.ready?1:0,window.__noRelight?1:0,this.mapSurfaceLight?1:0,unitProjection?1:0,motionKey].join(',');
        const left=Math.min(p.x,p.x+dx)-110*scale,top=Math.min(p.y,p.y+dy-altitude)-135*scale;
        const onHit=(meta,clipDepth)=>{
          if(!meta||ghost)return;
          const hit={unit:u,kind:'sprite',x:p.x+meta.bx,y:p.y+meta.by,width:meta.bw,height:meta.bh,art:meta.art?{...meta.art,anchor:{x:p.x+meta.art.adx,y:p.y+meta.art.ady}}:null,ground:{x:p.x,y:p.y},altitude,pose:meta.pose,worldDepth:clipDepth};
          this.unitHits.push(hit);
          if(meta.shadow)this.unitHits.push({unit:u,kind:'shadow',x:p.x+meta.shadow.x,y:p.y+meta.shadow.y,width:meta.shadow.w,height:meta.shadow.h,worldDepth:clipDepth});
          this.unitBadges.push({unit:u,x:p.x,y:p.y+meta.badgeOffset,scale,color,active,ready,promotion:promoAvailable});
          this.labelBlocks.push(hit);
          if((names||this.zoom>.5&&this.hoveredUnit===u.id)&&!deckHost)this.unitLabels.push({unit:u,screen:p,color,active,ready,transport});
        };
        const tileRelDepth=id=>{
          const n=this.game.map.tiles[id];if(!n||n.hidden)return 0;
          const tp=this.position(n),base=this.heightAt(n)*SY+tp.y*COS,off=this.renderOffset||0;let maxD=-Infinity;
          for(const k of [n.cityId!==null&&n.cityId!==undefined?`static:${off}:city:${n.cityId}`:null,`static:${off}:tile:${id}`,`static:${off}:encounter:${id}`,`static:${off}:ruin:${id}`,`static:${off}:archaeology:${id}`,`static:${off}:natural:${id}`]){
            const e=k&&this.worldSprites.entries.get(k);if(e?.mesh.visible&&Number.isFinite(e.worldDepth))maxD=Math.max(maxD,e.worldDepth);
          }
          for(const map of [this.tileStructureDepths,this.tileResourceDepths]){const d=map?.get(id);if(Number.isFinite(d))maxD=Math.max(maxD,d);}
          return Number.isFinite(maxD)?Math.max(0,maxD-base+2.5):0;
        };
        const relDepth=moving?tileRelDepth(moving.from)*(1-progress(moving))+tileRelDepth(moving.to)*progress(moving):tileRelDepth(tile);
        const minDepth=relDepth>0?this.surfaceHeight(flightGround.x,flightGround.y)*SY+flightGround.y*COS+relDepth:-Infinity;
        const unitBottom=Math.min(26,Math.max(15,(20*scale+clearancePx)/this.zoom));
        const unitLift=altitude/this.zoom*SY+2+(deckHost&&!attack?2:0);
        this.worldSprites.draw('dynamic',(ghost?'ghost:'+ghost.kind+':':'unit:')+u.id,flightGround,{x:left,y:top,width:220*scale+Math.abs(dx),height:185*scale+Math.abs(dy)+altitude},sc=>this.drawUnits(sc,tile,units,ghost,index),{bottom:unitBottom,lift:unitLift,minDepth,preKey,onHit});
        continue;
      }
      c.save();c.globalAlpha=alpha;if(!ghost&&!pose.cheap)drawTravelEffects(c,p,u.type,pose,scale,naval||isWater(t),this.combatSprites);if(u.type==='drone'&&!unitProjection){c.fillStyle='#142f3575';c.beginPath();c.save();c.translate(p.x,p.y+4*scale);c.transform(Math.cos(pose.heading)*scale,Math.sin(pose.heading)*SY*scale,-Math.sin(pose.heading)*scale,Math.cos(pose.heading)*SY*scale,0,0);for(const [x,y]of [[-9,-9],[9,-9],[-9,9],[9,9]]){c.moveTo(x+5,y);c.arc(x,y,5,0,Math.PI*2);}c.rect(-4,-4,8,8);c.fill();c.restore();}else if(!unitProjection){c.save();c.translate(p.x,p.y+4*scale);c.scale(14*scale,4.6*scale);const g=c.createRadialGradient(0,0,0,0,0,1);g.addColorStop(0,'rgba(14,24,26,0.34)');g.addColorStop(0.55,'rgba(14,24,26,0.16)');g.addColorStop(1,'rgba(14,24,26,0)');c.fillStyle=g;c.beginPath();c.arc(0,0,1,0,Math.PI*2);c.fill();c.restore();}if(active){c.strokeStyle='#ffe4a3';c.lineWidth=2;c.beginPath();c.ellipse(p.x,p.y+4*scale,20*scale,7*scale,0,0,Math.PI*2);c.stroke();}
      let art=null;
      const frame=this.unitSprites.frame(u.type,frameIndex,u.type==='giantdeathrobot'&&!u.ranged&&action==='attack'?'move':action,transport,u);
      if(frame&&this.zoom>.25){const size=(transport==='cargo'?70:transport?57:frame.displaySize||frame.size||(naval?57:48))*scale,facing=frame.painted?{scaleX:(Math.cos(pose.heading)<0?-1:1)*frame.baseSign,shear:0}:facingTransform(u.type,pose.heading,transport?1:frame.baseSign??rig.baseSign),{scaleX,shear}=facing;art={frame,size,rotation,scaleX,shear,left:-size/2,top:frame.baseline?-size*frame.baseline:-size+11*scale,anchor:{x:p.x+dx,y:p.y+dy-altitude}};if(!unitProjection&&!window.__noRelight&&!altitude&&u.type!=='drone')drawSunShadow(c,frame.canvas,art,scale);c.save();c.translate(art.anchor.x,art.anchor.y);c.rotate(rotation);c.transform(scaleX,0,shear,1,0,0);if(hurt&&this.actionTime-hurt.started<.35)c.filter='brightness(1.7)';if(u.type==='envoy'&&u.envoy?.protected){c.shadowColor='#ffd35e';c.shadowBlur=20*scale;c.filter='brightness(1.25) sepia(.2)';}c.drawImage(window.__noRelight?frame.canvas:relitFrame(frame.canvas,scaleX<0,this.mapSurfaceLight),art.left,art.top,size,size);c.restore();}

      const badgeOffset=Math.min(-68*scale,art&&!altitude?art.top+(art.frame.topRatio??.12)*art.size-20*scale:0);
      if(u.hp<(u.maxHp||spec.maxHp||100)){c.fillStyle='#593d33';c.fillRect(p.x-15*scale,p.y+9*scale,30*scale,3);c.fillStyle='#bcdb91';c.fillRect(p.x-15*scale,p.y+9*scale,30*scale*Math.max(0,u.hp)/(u.maxHp||spec.maxHp||100),3);}c.restore();
      let bounds={x:p.x-34*scale,y:p.y-55*scale,width:68*scale,height:69*scale};
      if(!ghost){
        if(art){const corners=[];for(const x of [art.left,art.left+art.size])for(const y of [art.top,art.top+art.size]){const xx=art.scaleX*x+art.shear*y;corners.push({x:art.anchor.x+xx*Math.cos(rotation)-y*Math.sin(rotation),y:art.anchor.y+xx*Math.sin(rotation)+y*Math.cos(rotation)});}const xs=corners.map(v=>v.x),ys=corners.map(v=>v.y),left=Math.min(...xs)-1,top=Math.min(...ys)-1;bounds={x:left,y:top,width:Math.max(...xs)-left+1,height:Math.max(...ys)-top+1};}
      }
      if(onlyIndex!==null){
        const motionKey=pose.stage==='idle'||pose.cheap&&!attack&&!work?0:`${frameIndex}:${action}:${pose.stage==='move'?Math.floor(((pose.phase||0)/(Math.PI*2)%1)*8):0}`;
        const cropMotion=pose.stage==='idle'||pose.cheap&&!attack&&!work?0:`${frameIndex}:${action}`;
        const meta=ghost?null:{bx:bounds.x-p.x,by:bounds.y-p.y,bw:bounds.width,bh:bounds.height,art:art?{frame:art.frame,size:art.size,rotation:art.rotation,scaleX:art.scaleX,shear:art.shear,left:art.left,top:art.top,adx:art.anchor.x-p.x,ady:art.anchor.y-p.y}:null,pose:{stage:pose.stage,heading:pose.heading,frame:frameIndex,action,transport},shadow:u.type==='drone'?{x:-18*scale,y:-3*scale,w:36*scale,h:14*scale}:null,badgeOffset};
        return {source:frame?.canvas,key:[scale,color,ready,active,u.hp,u.maxHp,transport,altitude,art?.scaleX,art?.shear,rotation,dx,dy,alpha,hurt?this.actionTime:0,u.envoy?.protected,this.mapSurfaceLight?1:0,unitProjection?1:0,motionKey].join(','),cropKey:[ready,active,u.hp<(u.maxHp||100),transport,Math.round(altitude/scale),art?.scaleX?.toFixed(2),art?.shear?.toFixed(2),rotation.toFixed(2),Math.round(dx/scale),Math.round(dy/scale),hurt?this.actionTime:0,u.envoy?.protected,cropMotion].join(','),meta};
      }
    }
  }
  drawActionEffects(c){
    for(const e of this.effects){const elapsed=this.actionTime-e.started;if(elapsed<0)continue;const f=Math.min(1,elapsed/e.duration),a=this.screen(this.game.map.tiles[e.actor.tile]),profile=e.actor.type==='giantdeathrobot'&&e.actor.ranged===false?UNIT_MOTIONS.warrior:UNIT_MOTIONS[e.actor.type]||{family:'shell'};
      c.save();c.globalAlpha=Math.sin(f*Math.PI);c.lineCap='round';
      if(e.kind==='launch'){drawSpaceLaunch(this,c,e,f);c.restore();continue;}
      if(e.kind==='nuke'){c.globalAlpha=1;drawNuclearBlast(this,c,e,f);c.restore();continue;}
      if(e.kind==='attack'){
        const b=this.screenNear(this.game.map.tiles[e.target.tile],a),scale=Math.max(.4,unitScaleAt(this.zoom)),art=this.unitHits.find(h=>h.kind==='sprite'&&h.unit.id===e.actor.id)?.art;let painted=false;a.y-=23*scale;b.y-=16*scale;
        if(art?.frame.painted&&art.frame.muzzle){const [mx,my]=art.frame.muzzle,lx=art.left+art.size*mx,ly=art.top+art.size*my,xx=art.scaleX*lx+art.shear*ly;a.x=art.anchor.x+xx*Math.cos(art.rotation)-ly*Math.sin(art.rotation);a.y=art.anchor.y+xx*Math.sin(art.rotation)+ly*Math.cos(art.rotation);painted=true;}
        drawAttack(c,{a,b,f,family:profile.family,type:e.actor.type,scale,water:isWater(this.game.map.tiles[e.target.tile]),vfx:this.combatSprites,painted});
      }else if(e.kind==='hurt'){c.font='bold 13px Georgia';c.textAlign='center';c.fillStyle='#ffe1c3';c.shadowColor='#421e15';c.shadowBlur=4;c.fillText('-'+Math.round(e.damage),a.x,a.y-46-f*20);}
      else if(e.kind==='work'){const p=e.action==='heal'&&e.target?this.screenNear(this.game.map.tiles[e.target.tile],a):a;c.strokeStyle=e.action==='heal'?'#a4d5a9':e.actor.type==='missionary'?'#dab3ef':'#ffe3aa';c.lineWidth=2;c.beginPath();c.ellipse(p.x,p.y,8+f*24,3+f*9,0,0,Math.PI*2);c.stroke();}
      c.restore();
    }
  }
  drawRouteOverlay(c){
    for(const id of this.orderPreview?.nuclear||[]){const p=this.screen(this.game.map.tiles[id]);c.fillStyle='#df764950';c.strokeStyle='#ffd0a2';c.beginPath();c.ellipse(p.x,p.y,25*this.zoom,14*this.zoom,0,0,Math.PI*2);c.fill();c.stroke();}
    const cityById=this.citiesById||new Map(this.game.cities.map(city=>[city.id,city]));for(const route of this.game.routes){const from=cityById.get(route.from),to=cityById.get(route.to);if(!from||!to)continue;const a=this.screen(this.game.map.tiles[from.tile]),b=this.screenNear(this.game.map.tiles[to.tile],a);c.beginPath();c.moveTo(a.x,a.y);c.lineTo(b.x,b.y);c.strokeStyle='#e9d2a57a';c.lineWidth=1;c.setLineDash([4,6]);c.stroke();c.setLineDash([]);}
  }
  drawRouteDots(c){
    if(!this.game.routes.length)return;
    const cityById=this.citiesById||new Map(this.game.cities.map(city=>[city.id,city]));c.fillStyle='#ffe0a3';
    for(const route of this.game.routes){const from=cityById.get(route.from),to=cityById.get(route.to);if(!from||!to)continue;const a=this.screen(this.game.map.tiles[from.tile]),b=this.screenNear(this.game.map.tiles[to.tile],a);const f=this.reduced?.5:(this.actionTime*.07+route.id*.13)%1,x=a.x+(b.x-a.x)*f,y=a.y+(b.y-a.y)*f;if(x<-10||x>this.width+10||y<-10||y>this.height+10)continue;c.beginPath();c.arc(x,y,2.5,0,Math.PI*2);c.fill();}
  }
  get diagnostics(){return {engine:'Three.js',relight:relightStats,lighting:{baked:true,bakes:this.lightingBakeCount,...this.lightingBake?.stats},culling:{...this.cullingStats,units:this.unitCullingStats},terrainBuild:this.terrainBuildStats,shore:this.shoreStats,fishStyle:'submerged-shadows',borderStyle:this.borderStyle,resourceReady:!!this.resourceReady,resourceFrames:this.resourceFrameCounts,waterReady:!!this.waterReady,extraArtReady:!!this.extraArtReady,version:THREE.REVISION,tiles:this.game?.map.tiles.length,artReady:!!this.artReady,renderedFrames:this.renderedFrames,drawCalls:(this.worldRenderStats?.calls||0)+1,triangles:this.worldRenderStats?.triangles||0,geometries:this.gpu.info.memory.geometries,tilePixels:{width:R*SQ*this.zoom,height:R*2*SY*this.zoom},motionTypes:Object.keys(UNIT_MOTIONS).length,scenery:this.sceneryStats,camera:{wrap:this.wrapWorld,copies:this.visibleCopies,bounds:this.cameraBounds,minimumZoom:this.minimumZoom},unitAnimation:{rigs:Object.keys(UNIT_RIGS).length,framesPerCycle:this.unitSprites.frameCount,cachedFrames:this.unitSprites.frames.size,paintedTypes:[...this.unitSprites.painted.sheets.keys()],paintedFrames:this.unitSprites.painted.frames.size,paintedErrors:this.unitSprites.painted.errors,combatAtlasReady:this.combatSprites.ready,activeJourneys:this.unitJourneys.size,activeTurns:this.unitTurns.size},resourceTypes:Object.keys(RESOURCE_MARKS).length,activeEffects:[...this.effects.map(e=>({kind:e.kind,type:e.actor.type,id:e.actor.id})),...[...this.unitJourneys].map(([id,j])=>({kind:'move',type:j.type,id}))],cityEdges:this.cityEdges?.length,modelsReady:!!this.modelsReady,modelsLoaded:this.models.models.size,modelErrors:this.models.errors,buildingInstances:this.models.instanceCount,facilityReady:!!this.facilityReady,facilityFrames:this.facilityFrameCounts,modernizationReady:!!this.modernizationReady,modernizationFrames:this.modernizationFrameCounts,expansionFacilityReady:!!this.expansionFacilityReady,expansionFacilityFrames:this.expansionFacilityFrameCounts,rivers:this.riverStats,unitScale:unitScaleAt(this.zoom),borderWidths:this.borderMetrics,textureReady:!!this.textureReady,terrainMaterials:this.materialTileCounts,mountainMaterials:['rock','snow'],roadSegments:this.roadSegments,contactShadows:true};}
}
