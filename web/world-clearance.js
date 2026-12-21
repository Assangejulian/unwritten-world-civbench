import {EXPANSION_FACILITY_FRAMES,isExpansionFacility} from './facility-expansion.js';
import {cityWallTier,isWater} from '/rules.mjs';
import {facilityFrame,facilityPlacement,FACILITY_FRAMES,MODERNIZATION_FRAMES} from './facility-art.js';
import {resourceSceneryVisible} from './resource-art.js';
import {cityCoreWidth,cityWallWidth,fortificationWidth,structureDensity,largeDistrictModel,metropolisWidth,miniatureWidth,paintedStructureSize,worksiteWidth} from './structure-layout.js';
import {uniqueDistrictKey} from './unique-structures.js';
import {worldBounds} from './world-camera.js';

// Clearance only affects scenery. Tile features, yields and movement remain untouched.
export function sceneryClearance(renderer,tiles=renderer.game.map.tiles){
  const buckets=new Map(),entries=[],cell=100;
  const wrap=renderer.game.map.wrapX?worldBounds(renderer.game.map):null;
  const insert=e=>{
    const k=Math.floor(e.x/cell)+':'+Math.floor(e.z/cell);
    if(!buckets.has(k))buckets.set(k,[]);
    buckets.get(k).push(e);
  };
  for(const tile of tiles){
    if(tile.hidden)continue;
    const cityId=tile.cityId??tile.district?.city,city=cityId==null?null:(renderer.citiesById?.get(cityId)??renderer.game.cities.find(c=>c.id===cityId));
    const frame=facilityFrame(tile,city),isCity=tile.cityId!=null;
    // A dedicated model need not have an entry in the generic facility atlas.
    const special=tile.district?.kind==='wonder'?tile.district.item:uniqueDistrictKey(tile,city);
    const site=tile.visible!==false&&!tile.district&&tile.construction;
    const landmark=tile.naturalWonder?56:tile.village?42:tile.ruin?37:tile.cityState?47:tile.archaeology?26:
      site?38:tile.camp?33:0;
    const districtKey=frame??tile.district?.item;
    // These meshes bypass the generic facility atlas.
    const apron=tile.district?.item==='airport'?62:tile.district?.item==='missilesilo'?46:0;
    const largeDistrict=renderer.riverlands&&tile.district&&largeDistrictModel(districtKey);
    if(!apron&&!frame&&!isCity&&!landmark&&!special&&!tile.fort&&!tile.depot&&!largeDistrict&&tile.district?.item!=='barracks'&&!resourceSceneryVisible(tile)||isWater(tile))continue;
    const p=renderer.position(tile),density=structureDensity(renderer.index,tile);
    const placement=isCity?{width:city&&cityWallTier(city)?cityWallWidth(density):cityCoreWidth(false,density),anchorY:.82}:frame?facilityPlacement(frame,density):{width:tile.depot||tile.fort||tile.district?.item==='barracks'?fortificationWidth(density):30,anchorY:.82};
    const width=landmark&&!frame&&!isCity?landmark:placement.width;
    const bounds=isExpansionFacility(frame)?renderer.expansionFacilityBounds?.[EXPANSION_FACILITY_FRAMES.indexOf(frame)]:MODERNIZATION_FRAMES.includes(frame)?renderer.modernizationBounds?.[MODERNIZATION_FRAMES.indexOf(frame)]:renderer.facilityBounds?.[FACILITY_FRAMES.indexOf(frame)],height=bounds?width*(bounds.bottom-bounds.top)/(bounds.right-bounds.left):30;
    const y=renderer.heightAt(tile),bottom=p.y*.6-y*.8+height*(1-placement.anchorY);
    // Reserve the model's verge for trees before it loads, without cutting
    // longer gaps into the road network or changing painted placement.
    let treeWidth=width;
    if(renderer.riverlands&&isCity)treeWidth=Math.max(width,metropolisWidth(width));
    else if(renderer.riverlands&&site)treeWidth=Math.max(width,miniatureWidth(site.item,worksiteWidth(site,density),density));
    else if(special){
      const painted=paintedStructureSize(tile.district.kind,special,density).width;
      treeWidth=Math.max(width,painted,miniatureWidth(special,painted,density));
    }
    else if(largeDistrict)treeWidth=miniatureWidth(districtKey,width,density);
    const roadRadius=tile.depot?8:isCity||!frame&&(landmark||largeDistrict||special&&tile.district.item!=='barracks')?0:width*.43+2;
    treeWidth=Math.max(treeWidth,apron);
    const e={x:p.x,z:p.y,y,width:treeWidth,top:bottom-height,bottom,roadRadius};entries.push(e);
    insert(e);
    if(wrap&&p.x<wrap.left+cell)insert({...e,x:p.x+wrap.period});
    if(wrap&&p.x>wrap.right-cell)insert({...e,x:p.x-wrap.period});
  }
  const near=(x,z)=>{const out=[],cx=Math.floor(x/cell),cz=Math.floor(z/cell);for(let dx=-1;dx<=1;dx++)for(let dz=-1;dz<=1;dz++)out.push(...(buckets.get((cx+dx)+':'+(cz+dz))||[]));return out;};
  return {entries,treeAllowed(x,z,y,height,spread=.4){
    const bottom=z*.6-y*.8,top=bottom-height*.8,canopy=height*spread;
    return !near(x,z).some(e=>Math.hypot(x-e.x,z-e.z)<e.width*.48+canopy*.74||
      (z*.8+y*.6>e.z*.8+e.y*.6+3&&Math.abs(x-e.x)<e.width*.44+canopy&&top<e.bottom+2&&bottom>e.top+3));
  },roadAllowed(x,z){return !near(x,z).some(e=>e.roadRadius&&Math.hypot(x-e.x,(z-e.z)*1.3)<e.roadRadius);}};
}
