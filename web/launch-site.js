// Serialize only the projected neighbourhood at the milestone. A queued film
// must never re-query a later turn, the host or another seat.
export function captureLaunchSite(game,view,stage){
  const map=game?.map;
  if(stage!=='satellite'||!map?.tiles||!Number.isInteger(view)||view< -1||game.visuals?.view!==view)return null;
  const event=game.visuals.events?.findLast(e=>e.kind==='launch'&&e.project===stage&&(view===-1||e.actor?.owner===view));
  const actor=event?.actor;
  const cities=game.cities||[];
  let center=map.tiles[actor?.tile];
  if(!actor){
    // Old journals can rotate out. Never guess among multiple pads.
    const ports=cities.filter(c=>view===-1||c.owner===view)
      .flatMap(c=>c.districts?.filter(d=>d.item==='spaceport').map(d=>map.tiles[d.tile])||[])
      .filter(t=>t&&!t.hidden&&t.visible!==false&&!t.pillaged&&(view===-1||t.owner===view));
    if(ports.length!==1)return null;
    center=ports[0];
  }
  if(!center||center.hidden||center.visible===false||center.district?.item!=='spaceport'||
    (view!==-1&&center.owner!==view)||!Number.isInteger(center.q)||!Number.isInteger(center.r))return null;
  const tiles=[],seen=new Map();
  for(let r=-8;r<=8;r++)for(let q=Math.max(-8,-r-8);q<=Math.min(8,8-r);q++){
    const row=center.r+r;
    let col=center.q+q+Math.floor(row/2);
    if(map.wrapX)col=(col%map.width+map.width)%map.width;
    if(row<0||row>=map.height||col<0||col>=map.width)continue;
    const t=map.tiles[row*map.width+col];
    if(!t||t.hidden||!t.terrain)continue;
    const cell={id:t.id,q,r,terrain:t.terrain,hill:!!t.hill,feature:t.feature,
      riverEdges:[...(t.riverEdges||[])],naturalWonder:t.naturalWonder};
    if(t.visible===true||view===-1){
      cell.road=t.road&&!t.roadPillaged?(t.railroad?2:1):0;
      cell.model=t.cityState?'cityState':t.fort?'fort':t.depot?'depot':t.district?.stage||t.district?.item||t.improvement||
        (t.village?'village':t.camp?'outpost':t.ruin?'ruin':null);
      if(t.fort)cell.fortStyle=t.fort.style;
      cell.district=t.district?.item;
      cell.pillaged=!!t.pillaged;
      seen.set(t.id,cell);
    }
    tiles.push(cell);
  }
  for(const city of cities){
    const cell=seen.get(city.tile);
    if(!cell||city.remembered)continue;
    cell.city={id:city.id,population:city.population,era:city.visualEra??game.players?.[city.owner]?.era??0};
  }
  const units=[];
  for(const u of game.units||[]){
    if(!seen.has(u.tile)||u.hidden||u.visible===false||u.carrier!=null||u.hp<=0)continue;
    units.push({tile:u.tile,type:u.type,transport:u.transport});
  }
  return {tile:center.id,city:actor?.id??center.district?.city,tiles,units};
}
