import {createGame,snapshot,addUnit,foundCity} from '../../../src/engine.mjs';

// Stage a single illustrative view on the same generated valley used for 016.
// Only the throwaway spectator projection gets the display plots and roads.
export function sampleWorld(){
  const g=createGame({players:2,size:'small',seed:'GOLDEN-REED',barbarians:false});
  const center=g.map.tiles.find(t=>t.village&&t.terrain==='grass'&&t.river&&!t.hill);
  const tile=(dx,dy)=>center.id+dx+dy*g.map.width;
  foundCity(g,g.players[0],addUnit(g,0,'settler',tile(-2,1)));
  const world=snapshot(g,-1,{manualOptionsOnly:true});
  const plots=[
    [-1,0,'farm','wheat'],[-1,1,'farm',null],[0,1,'pasture','cattle'],
    [0,-1,'mine',null],[2,-1,'fishery','fish'],[-2,2,'horse-ranch','horses'],
    [0,2,'plantation','spices'],[1,2,'quarry','stone'],[2,0,'lumbermill',null]
  ];
  for(const [dx,dy,kind,resource] of plots){
    Object.assign(world.map.tiles[tile(dx,dy)],{
      improvement:kind==='horse-ranch'?'pasture':kind,resource,
      hill:kind==='mine',feature:kind==='lumbermill'?'forest':null
    });
  }
  for(const [dx,dy] of [[-2,1],[-1,1],[0,1],[0,2],[1,2],[-1,0],[0,-1]]){
    world.map.tiles[tile(dx,dy)].road=true;
  }
  return world;
}
