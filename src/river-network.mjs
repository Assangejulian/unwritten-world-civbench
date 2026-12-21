import {isWater} from './rules.mjs';

const vertexKey=(x,z)=>`${Math.round(x*100000)},${Math.round(z*100000)}`;
export function riverTopology(tiles){
  const vertices=new Map(),edges=new Map(),tileEdges=new Map();
  for(const tile of tiles){
    if(tile.hidden)continue;
    const x=Math.sqrt(3)*(tile.q+tile.r/2),z=1.5*tile.r,corners=[];
    for(let i=0;i<6;i++){const angle=(i*60-30)*Math.PI/180,vx=x+Math.cos(angle),vz=z+Math.sin(angle),key=vertexKey(vx,vz);if(!vertices.has(key))vertices.set(key,{key,x:vx,z:vz,water:false,edges:[],tiles:[]});const v=vertices.get(key);v.water||=isWater(tile);v.tiles.push(tile);corners.push(key);}
    const local=[];
    for(let dir=0;dir<6;dir++){const i=(6-dir)%6,a=corners[i],b=corners[(i+1)%6],key=[a,b].sort().join('|');if(!edges.has(key)){edges.set(key,{key,a,b,tiles:[],selected:false});vertices.get(a).edges.push(key);vertices.get(b).edges.push(key);}const edge=edges.get(key);edge.tiles.push({tile,dir});edge.selected||=!!tile.riverEdges?.includes(dir);local.push(key);}
    tileEdges.set(tile.id,local);
  }
  return {vertices,edges,tileEdges};
}

// Route along shared hex corners, rather than treating a cell walk as an edge path.
export function generateRivers(map,rng,density=1,flow=null){
  const {vertices,edges}=riverTopology(map.tiles),buckets=[[]];
  // A multi-source least-cost drainage tree. Ascending integer buckets keep
  // the search local and give every reachable spring a strict descent to sea.
  for(const v of vertices.values()){
    v.cost=v.water?0:Infinity;
    v.hops=0;
    if(v.water)buckets[0].push(v);
  }
  for(const edge of edges.values()){
    if(edge.tiles.length!==2||edge.tiles.some(({tile:t})=>isWater(t)||t.terrain==='mountain'))continue;
    let cost=10;
    for(const {tile:t} of edge.tiles){
      cost+=(t.hill?7:0)+(t.terrain==='desert'?2:0)-Math.round(3*(flow?.[t.id]??0));
    }
    edge.cost=cost+(edge.tiles[0].tile.variant%3||0);
  }
  for(let k=0;k<buckets.length;k++){
    if(!buckets[k])continue;
    for(const v of buckets[k]){
      if(v.cost!==k)continue;
      for(const id of v.edges){
        const edge=edges.get(id);
        if(!edge.cost)continue;
        const next=vertices.get(edge.a===v.key?edge.b:edge.a),cost=k+edge.cost;
        if(cost>=next.cost)continue;
        next.cost=cost;next.hops=v.hops+1;next.outlet=edge;
        (buckets[cost]??=[]).push(next);
      }
    }
  }
  const sources=[...vertices.values()].filter(v=>v.hops>=6&&v.hops<100&&v.tiles.some(t=>t.hill||t.terrain==='mountain'));
  for(let i=sources.length-1;i>0;i--){
    const j=Math.floor(rng()*(i+1));[sources[i],sources[j]]=[sources[j],sources[i]];
  }
  const quota=Math.floor(map.tiles.length/160*density);
  let rivers=0;
  for(const spring of sources){
    if(rivers>=quota)break;
    if(spring.used||spring.tiles.some(t=>t.river))continue;
    let v=spring;
    // Skip one-edge stubs that would run straight into an existing bank.
    const first=spring.outlet;
    if(vertices.get(first.a===v.key?first.b:first.a).used)continue;
    while(!v.water&&!v.used){
      v.used=true;
      const edge=v.outlet;
      for(const {tile,dir} of edge.tiles){tile.river=true;tile.riverEdges.push(dir);}
      v=vertices.get(edge.a===v.key?edge.b:edge.a);
    }
    rivers++;
  }
  map.riverVersion=2;
}

// Older saves contain separated edge bars. Bridge gaps on the hex perimeter in the view.
export function visibleRiverEdges(map){
  const graph=riverTopology(map.tiles);
  if(map.riverVersion!==2)for(const tile of map.tiles){
    if(tile.hidden||isWater(tile)||!tile.riverEdges||tile.riverEdges.length<2)continue;
    const selected=[...new Set(tile.riverEdges)].sort((a,b)=>a-b);let gap=-1,start=0;
    for(let i=0;i<selected.length;i++){const next=selected[(i+1)%selected.length]+(i===selected.length-1?6:0),length=next-selected[i];if(length>gap){gap=length;start=next%6;}}
    const span=6-gap;for(let i=0;i<=span;i++){const edge=graph.edges.get(graph.tileEdges.get(tile.id)[(start+i)%6]);edge.selected=true;}
  }
  return {vertices:graph.vertices,edges:[...graph.edges.values()].filter(edge=>edge.selected)};
}
