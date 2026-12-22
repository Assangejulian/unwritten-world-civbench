import {projectBoard} from './world-camera.js';
import {cityWallTier,isWater} from '/rules.mjs';
import {cityBannerGrowth,cityBannerProduction} from './city-label.js';
import {cityBodyCondition} from './facility-condition.js';
import {hasFoundation} from './terrain-relief.js';
export {cityBodyCondition};

export function structureTileKey(t) {
  if(t.hidden||!(t.district||t.construction||t.improvement||t.camp||t.road||t.fort||t.tunnel))return '';
  // A change of ownership or sight can turn an existing city approach
  // back into an unpaved road without changing its network links.
  const approach=t.road&&!t.roadPillaged&&t.owner!=null;
  const visibilityAffectsMeshes=!!(t.district||t.improvement||t.tunnel||t.camp||approach);
  return JSON.stringify([t.district?.item,t.district?.stage,t.district?.variant,t.district?.kind,t.district?.city,t.district||approach?t.owner:null,
    visibilityAffectsMeshes?t.visible!==false:null,t.construction?.item,t.construction?.stage,t.construction?.variant,t.improvement,
    t.improvement==='pasture'&&t.resource==='horses',t.improvement==='plantation'&&t.resource==='silk',
    t.camp,t.terrain,t.hill,t.road,t.roadPillaged,t.road&&hasFoundation(t),t.road&&!t.roadPillaged&&!!t.railroad,
    t.terrain==='mountain'&&!!t.tunnel,(t.road&&!t.roadPillaged||t.tunnel)?t.riverEdges:null,t.pillaged,t.depot?.owner,t.fort?.hp]);
}

// The city's painted core does not read population. The fallback builds a
// house per slot (capped at 22), so keep invalidating if that count changes.
export const cityStructurePopulation=(city,painted)=>painted?0:Math.min(22,city.population*2+5);
export const cityWallGeometry=city=>cityWallTier(city)?.key;

export function cityOverlayKey(city,owner) {
  const growth=cityBannerGrowth(city),work=cityBannerProduction(city);
  return JSON.stringify([city.id,city.tile,city.name,!!city.isCapital,city.population,city.food,growth,city.growthStatus?.capacity,
    city.hp,city.walls,city.wallLevel,city.wallMax,city.loyalty,city.loyaltyStatus?.change<0,city.loyaltyStatus?.source?.name,
    work,owner?.color,owner?.secondaryColor]);
}

// Test cache origins rather than the landing camera: a shifted cache can
// contain a banner that is not on screen yet. Include each wrapped copy.
export function tileInStaticCache(renderer,tile,sy,cos) {
  if(!tile||tile.hidden)return false;
  if(!renderer.staticLayers?.size)return true;
  const p=renderer.position(tile),height=renderer.heightAt(tile),{width,height:h,zoom}=renderer;
  const period=renderer.cameraBounds?.period||0;
  for(const [copy,layer] of renderer.staticLayers)if(layer.ready){
    const pad=100+layer.pad,s=layer.zoom??zoom;
    if(renderer.viewAngle){
      const point=projectBoard({width,height:h,zoom:s,cam:layer.cam,focal:renderer.focal,viewAngle:renderer.viewAngle},p.x+copy*period,p.y,height);
      if(point.x>-pad&&point.x<width+pad&&point.y>-pad&&point.y<h+pad)return true;
      continue;
    }
    if(Math.abs((p.x+copy*period-layer.cam.x)*s)<width/2+pad&&
       Math.abs(((p.y-layer.cam.y)*sy-height*cos)*s)<h/2+pad)return true;
  }
  return false;
}

export function lensInputKey(game,lens){
  if(lens==='loyalty')return JSON.stringify(game.cities.map(c=>[c.id,c.loyalty]));
  if(lens==='opinion')return JSON.stringify(game.opinion?.map(o=>[o.city,o.net,o.foreign>o.own]));
  return '';
}

export const waterNearCameraTile=t=>t&&!t.hidden&&(isWater(t)||!!t.riverEdges?.length);
