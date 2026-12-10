// Draw a sited dam on its authorised river edge. Historic city-only dams
// retain their cosmetic placement on a nearby visible river.
import {DIRECTIONS,isWater} from '/rules.mjs';

const visible=t=>!!t&&!t.hidden&&t.visible!==false;
const obstruction=t=>t.cityId!=null||t.cityState!=null?4:t.district||t.construction||t.fort||t.naturalWonder?3:t.camp||t.ruin||t.village?2:t.feature||t.improvement?1:0;
const road=t=>t.road&&!t.roadPillaged;
const mouthBlocked=t=>t.terrain==='mountain'||t.naturalWonder;
const EMPTY=Object.freeze([]);

export function cityDams(renderer) {
  const game=renderer.game;if(!game?.climate?.enabled)return EMPTY;
  const {tiles}=game.map, cached=renderer.cityDamLayout;
  if(cached?.tiles===tiles&&cached.cities===game.cities&&cached.riverContact===renderer.riverContact)return cached.placements;
  const reserved=new Set(),placements=[];
  // Stable city/edge tie breaking prevents camera motion from choosing another site.
  const cities=game.cities.filter(c=>c.buildings?.includes('dam')).sort((a,b)=>a.id-b.id);
  for(const city of cities){
    const fixed=city.districts?.find(d=>d.item==='dam'),home=tiles[city.tile];
    if(!home||(fixed?!visible(tiles[fixed.tile]):!visible(home)))continue;
    let best=null;
    for(let dq=-3;dq<=3;dq++)for(let dr=-3;dr<=3;dr++){
      const range=Math.max(Math.abs(dq),Math.abs(dr),Math.abs(dq+dr));
      if(range>3)continue;
      const t=renderer.index?.get(`${home.q+dq},${home.r+dr}`);
      if(!visible(t)||t.owner!==city.owner||fixed&&t.id!==fixed.tile||isWater(t)||mouthBlocked(t))continue;
      for(const dir of (fixed?t.district?.damEdges:t.riverEdges)||[]){
        const step=DIRECTIONS[dir];if(!step)continue;const [qx,rz]=step;
        const neighbor=renderer.index.get(`${t.q+qx},${t.r+rz}`);
        if(!visible(neighbor)||neighbor.id===t.id||mouthBlocked(neighbor))continue;
        const edge=t.id<neighbor.id?`${t.id}:${neighbor.id}`:`${neighbor.id}:${t.id}`;
        if(reserved.has(edge))continue;
        const coast=isWater(neighbor),a=obstruction(t),b=coast?0:obstruction(neighbor),crossing=road(t)&&road(neighbor);
        const score=(coast?24:0)+3*(a+b)+(crossing?6:0)+range*1.3+(t.territoryCity!=null&&t.territoryCity!==city.id?2:0);
        if(best&&(score>best.score||score===best.score&&(t.id>best.tile||t.id===best.tile&&dir>=best.dir)))continue;
        const from=renderer.position(t),to=renderer.position(neighbor);
        if(game.map.wrapX){
          const period=35*Math.sqrt(3)*game.map.width;
          to.x+=Math.round((from.x-to.x)/period)*period;
        }
        // The river runs along the common hex side. At an estuary settle
        // slightly inland, or use the open bank rather than the city wall.
        const dx=to.x-from.x,dz=to.y-from.y,ratio=coast?.36:.5+(a>b?.06:b>a?-.06:0);
        // If there is no quieter river edge, sit to one side of the
        // centre-line crossing instead of stamping over the road.
        const along=crossing?8*(dx<0||dx===0&&dz>0?-1:1)/Math.hypot(dx,dz):0;
        const edgeX=from.x+dx*.5-dz*along,edgeZ=from.y+dz*.5+dx*along,length=Math.hypot(dx,dz);
        const reach=renderer.riverContact?.(edgeX,edgeZ,-dz/length,dx/length,11);
        const wet=reach&&reach.halfWidth>1.3&&visible(renderer.tileAtWorld?.(reach.x,reach.z));
        const width=coast||a+b>=4||crossing?22:28;
        // Paint in the chosen reach, rather than across a theoretical
        // tile edge the curved channel may no longer touch.
        best={city:city.id,tile:t.id,neighbor:neighbor.id,dir,edge,score,pillaged:!!fixed&&!!t.pillaged,x:wet?reach.x:from.x+dx*ratio-dz*along,z:wet?reach.z:from.y+dz*ratio+dx*along,
          width,flip:wet?reach.tx*reach.tz<0:dx*dz<0,contact:wet?reach:null};
      }
    }
    if(best){reserved.add(best.edge);placements.push(best);}
  }
  renderer.cityDamLayout={tiles,cities:game.cities,riverContact:renderer.riverContact,placements};
  return placements;
}

export function projectDam(renderer,site){
  if(renderer.projectGround)return renderer.projectGround(site.x,site.z);
  return {x:(site.x-renderer.cam.x)*renderer.zoom+renderer.width/2,y:(site.z-renderer.cam.y)*renderer.zoom*.6+renderer.height/2};
}
