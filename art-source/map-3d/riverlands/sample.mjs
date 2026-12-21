import {createGame,snapshot,addUnit,foundCity} from '../../../src/engine.mjs';

// Keep the original hillside ruin in this exhibit. Stage the village and
// surrounding plots only on the disposable projection, following the river
// even when a new watershed moves it away from the original village.
export function sampleWorld(){
  const g=createGame({players:2,size:'small',seed:'GOLDEN-REED',barbarians:false});
  const {tiles,width,height}=g.map;
  const valley=t=>['grass','plains'].includes(t.terrain)&&t.river&&!t.hill&&t.col>2&&t.col<width-3&&
    t.row>1&&t.row<height-3&&!t.resource&&!t.cityState&&!t.ruin&&!t.naturalWonder&&
    // The two grain plots need a shared dry bank and the town needs land.
    !tiles[t.id-1+width].river&&['grass','plains'].includes(tiles[t.id-2+width].terrain);
  const center=g.map.tiles.find(t=>t.village&&valley(t))??g.map.tiles.find(valley);
  if(!center)throw new Error('No river valley available for the scenery exhibit');
  const tile=(dx,dy)=>center.id+dx+dy*g.map.width;
  foundCity(g,g.players[0],addUnit(g,0,'settler',tile(-2,1)));
  const world=snapshot(g,-1,{manualOptionsOnly:true});
  Object.assign(world.map.tiles[center.id],{village:true,terrain:'grass',feature:null});
  const plots=[
    [-1,0,'farm','wheat'],[-1,1,'farm','wheat'],[0,1,'pasture','cattle'],
    [0,-1,'mine',null],[2,-1,'fishery','fish'],[-2,2,'horse-ranch','horses'],
    [0,2,'plantation','spices'],[1,2,'quarry','stone'],[2,0,'lumbermill',null]
  ];
  for(const [dx,dy,kind,resource] of plots){
    Object.assign(world.map.tiles[tile(dx,dy)],{
      improvement:kind==='horse-ranch'?'pasture':kind,resource,
      terrain:kind==='fishery'?'coast':'grass',hill:kind==='mine',feature:kind==='lumbermill'?'forest':null,
      village:false,camp:false,ruin:false
    });
  }
  for(const [dx,dy] of [[-2,1],[-1,1],[0,1],[0,2],[1,2],[-1,0],[0,-1]]){
    world.map.tiles[tile(dx,dy)].road=true;
  }
  return world;
}
