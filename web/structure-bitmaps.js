import {cityWallTier,districtStage} from '/rules.mjs';
import {airfield,airfieldWidth,cityWallWidth,deckSpriteScale,structureDensity} from './structure-layout.js';
import {structureLightingFrame,structureLightingProfile} from './structure-lighting.js';
export const images=new Map();
export const WALL_SPLIT=.55;
function asset(renderer,key){let image=images.get(key);if(image===undefined){image=new Image();images.set(key,image);image.onload=()=>{image.onload=image.onerror=null;if(renderer.inputController?.signal.aborted)return;if(key==='missilesilo'&&renderer.buildStructures)renderer.buildStructures();renderer.dirty=true;};image.onerror=()=>{image.onload=image.onerror=null;images.set(key,null);};image.src='/assets/'+(key==='missilesilo'?'air-warfare':'siege-aviation')+'/'+key+'.webp';}return image?.complete&&image.naturalWidth?image:null;}
// Shared cached bitmaps are requested only when a structure enters the viewport.
// The WebGL world draws the rear wall as a mesh. In Canvas, layer it behind the city body.
export function drawCityWalls(renderer,c,city,rear=false){
  const tier=cityWallTier(city);
  if(!tier||renderer.zoom<.35)return;
  const image=asset(renderer,tier.key);
  if(!image)return;
  const tile=renderer.game.map.tiles[city.tile],p=renderer.screen(tile);
  const width=cityWallWidth(structureDensity(renderer.index,tile))*renderer.zoom;
  const height=width*image.naturalHeight/image.naturalWidth;
  const profile=structureLightingProfile(renderer,tile);
  const source=profile?structureLightingFrame(image,'wall',profile):image;
  const top=rear?0:WALL_SPLIT,part=rear?WALL_SPLIT:1-WALL_SPLIT;
  c.save();c.globalAlpha*=city.walls>0?1:.32;
  if(city.walls<=0)c.filter='grayscale(1)';
  c.drawImage(source,0,image.naturalHeight*top,image.naturalWidth,image.naturalHeight*part,
    p.x-width/2,p.y+height*(top-.54),width,height*part);
  c.restore();
}
export function drawAirport(renderer,c,t){
  if(t.hidden||t.district?.item!=='airport'||renderer.zoom<.35)return;
  const frame=t.district.stage||districtStage('airport',t.visible===false?null:renderer.citiesById?.get(t.district.city));
  const variant=frame==='hangar'||frame==='terminal'?'airfield-'+frame:null;
  const plate=variant&&asset(renderer,variant)||asset(renderer,'airfield-plate');
  const image=plate||(images.get('airfield-plate')===null&&asset(renderer,'airport'));
  if(!image)return;
  const p=renderer.screen(t),width=airfieldWidth(structureDensity(renderer.index,t))*renderer.zoom;
  c.save();
  if(t.pillaged)c.filter='grayscale(1) brightness(.55)';
  c.globalAlpha=t.visible===false?.65:1;
  c.imageSmoothingQuality='high';
  if(plate){
    // Project the empty apron with the camera bounds in build-airfield-art.mjs.
    const unit=width/44;
    c.drawImage(plate,p.x-25*unit,p.y-29*unit,50*unit,48*unit);
  }else{
    const height=width*image.naturalHeight/image.naturalWidth;
    c.drawImage(image,p.x-width/2,p.y-height*.70,width,height);
  }
  c.restore();
}

const parkedFrames=new Map();
export function parkedAircraft(renderer,type,deck=false){
  const hull=type==='aircraftcarrier',key=(deck?'deck:':'land:')+type;
  if(parkedFrames.has(key))return parkedFrames.get(key);
  const slot=hull?0:airfield.types.indexOf(type);
  if(slot<0)return;
  const image=asset(renderer,hull?'carrier-hull':deck?'carrier-parked':'airfield-parked');
  if(!image||!asset(renderer,deck?'carrier-hull':'airfield-plate'))return;
  const resolution=image.naturalHeight;
  if(image.naturalWidth!==resolution*(hull?1:airfield.types.length))return;
  const canvas=document.createElement('canvas');
  canvas.width=canvas.height=resolution;
  const c=canvas.getContext('2d',{willReadFrequently:true});
  c.drawImage(image,slot*resolution,0,resolution,resolution,0,0,resolution,resolution);
  const rgba=c.getImageData(0,0,resolution,resolution).data;
  const alpha=new Uint8Array(resolution*resolution);
  for(let i=0;i<alpha.length;i++)alpha[i]=hull&&rgba[4*i+3]<110?0:rgba[4*i+3];
  const frame={canvas,alpha,resolution,painted:true,baseSign:1,baseline:.5,displaySize:hull?30*deckSpriteScale:airfield.crop*3};
  parkedFrames.set(key,frame);
  return frame;
}
export function missileSiloArtReady(){const image=images.get('missilesilo');return !!image?.complete&&!!image.naturalWidth;}
export function drawMissileSilo(renderer,c,t){if(t.hidden||t.district?.item!=='missilesilo'||renderer.zoom<.35)return false;const image=asset(renderer,'missilesilo');if(!image)return false;const p=renderer.screen(t),width=49*renderer.zoom,height=width*image.naturalHeight/image.naturalWidth;c.save();if(t.pillaged)c.filter='grayscale(1) brightness(.55)';c.globalAlpha=t.visible===false?.65:1;c.drawImage(image,p.x-width/2,p.y-height*.80,width,height);c.restore();return true;}
export function siegeArtStatus(){return Object.fromEntries([...images].map(([key,image])=>[key,!!image?.complete&&!!image.naturalWidth]));}
