import {DIRECTIONS, canonicalTileKey, isWater} from './rules.mjs';
import {neighbors} from './world.mjs';

export const WATERWORKS_RULES=1;
export const waterworksEnabled=g=>g.settings?.waterworksRules===WATERWORKS_RULES;
export const waterworkItem=item=>['aqueduct','canal','dam'].includes(item);
export function edgeNeighbor(map,tile,direction){
  const step=DIRECTIONS[direction];
  return step&&map.index?.[canonicalTileKey(tile.q+step[0],tile.r+step[1],map)];
}
export function edgeDirection(map,tile,neighbor){
  if(!tile||!neighbor)return -1;
  return DIRECTIONS.findIndex((_,i)=>edgeNeighbor(map,tile,i)?.id===neighbor.id);
}
const linesOf=t=>t?.riverEdges||[];
const lakesByMap=new WeakMap();

// Small enclosed water bodies are fresh; open sea remains salt water. Use
// the same tile topology on both sides of the world seam.
export function smallFreshLake(map,tile){
  if(!isWater(tile))return false;
  let cached=lakesByMap.get(map);
  if(!cached){cached=new Map();lakesByMap.set(map,cached);}
  if(cached.has(tile.id))return cached.get(tile.id);
  const pending=[tile],seen=new Set([tile.id]);
  let open=false;
  for(let i=0;i<pending.length;i++){
    const t=pending[i];
    if(t.row===0||t.row===map.height-1||!map.wrapX&&(t.col===0||t.col===map.width-1))open=true;
    for(const n of neighbors(map,t))if(isWater(n)&&!seen.has(n.id)){seen.add(n.id);pending.push(n);}
  }
  const fresh=!open&&pending.length<=10;
  for(const id of seen)cached.set(id,fresh);
  return fresh;
}
export function aqueductSite(map,center,tile,observed=t=>t){
  const citySide=edgeDirection(map,tile,center);
  if(citySide<0)return false;
  for(let dir=0;dir<6;dir++){
    if(dir===citySide)continue; // The intake must not be the city-facing edge.
    const bank=edgeNeighbor(map,tile,dir),view=bank&&observed(bank);
    if(!view)continue;
    if(linesOf(tile).includes(dir)||linesOf(view).includes((dir+3)%6)||
       view.terrain==='mountain'||view.feature==='oasis'||smallFreshLake(map,bank))return true;
  }
  return false;
}

export function validCanalPorts(ports){
  if(!Array.isArray(ports)||ports.length!==2||ports.some(d=>!Number.isInteger(d)||d<0||d>5))return false;
  const gap=Math.abs(ports[0]-ports[1]);
  return gap>=2&&gap<=4;
}
// Two mouths and dry banks: a straight channel or a gentle bend, not a
// dead-end, acute turn, or three-way fork. The water bodies may be connected
// elsewhere; a canal shortcut across a peninsula remains useful.
export function canalPorts(map,tile,observed=t=>t){
  if(tile.hill||isWater(tile)||tile.terrain==='mountain')return null;
  const ports=[];
  let hasWater=false;
  for(let dir=0;dir<6;dir++){
    const next=edgeNeighbor(map,tile,dir);
    if(!next)continue;
    const t=observed(next);
    if(!t)return null;
    if(isWater(t)||t.cityId!=null){ports.push(dir);hasWater||=isWater(t);}
  }
  return hasWater&&validCanalPorts(ports)?ports:null;
}
const canalPlot=t=>!!t&&t.district?.item==='canal';
function navalPortAllows(map,canal,adjacent){
  const ports=canal.district?.canalPorts;
  return !ports||ports.includes(edgeDirection(map,canal,adjacent));
}
export function navalTile(g,t,observed=tile=>tile){
  const map=g.map;
  return !!t&&(isWater(t)||!t.pillaged&&['panama_canal','canal'].includes(t.district?.item)||
    t.cityId!=null&&neighbors(map,t).some(tile=>{
      const next=observed(tile);
      return isWater(next)||canalPlot(next)&&!next.pillaged&&navalPortAllows(map,next,t);
    }));
}
export function navalStepAllowed(g,from,to,observed){
  if(!navalTile(g,to,observed))return false;
  if(canalPlot(from)&&!navalPortAllows(g.map,from,to))return false;
  if(canalPlot(to)&&!navalPortAllows(g.map,to,from))return false;
  return true;
}

const riverIndex=new WeakMap();
const CORNER_X=[1,1,0,-1,-1,0],CORNER_Y=[-1,1,2,1,-1,-2];
function channelIndex(map){
  const cached=riverIndex.get(map);if(cached)return cached;
  const parents=new Map(),rawByTile=new Map(),period=map.width*2;
  function find(vertex){
    const prev=parents.get(vertex);
    if(!prev){parents.set(vertex,vertex);return vertex;}
    if(prev===vertex)return vertex;
    const root=find(prev);parents.set(vertex,root);return root;
  }
  const vertex=(tile,i)=>{
    const x=2*tile.q+tile.r+CORNER_X[i],y=3*tile.r+CORNER_Y[i];
    return (map.wrapX?(x%period+period)%period:x)+','+y;
  };
  for(const tile of map.tiles){
    if(isWater(tile))continue;
    for(const dir of linesOf(tile)){
      if(!DIRECTIONS[dir])continue;
      const i=(6-dir)%6,a=vertex(tile,i),b=vertex(tile,(i+1)%6),u=find(a),v=find(b);
      if(u!==v){if(u<v)parents.set(v,u);else parents.set(u,v);}
      if(!rawByTile.has(tile.id))rawByTile.set(tile.id,new Map());
      rawByTile.get(tile.id).set(dir,a);
      const across=edgeNeighbor(map,tile,dir);
      if(across&&!isWater(across)){
        if(!rawByTile.has(across.id))rawByTile.set(across.id,new Map());
        rawByTile.get(across.id).set((dir+3)%6,a);
      }
    }
  }
  const result=new Map();
  for(const [id,edges] of rawByTile){
    const systems=new Map();
    for(const [dir,v] of edges){const key=find(v),dirs=systems.get(key)||[];dirs.push(dir);systems.set(key,dirs);}
    result.set(id,systems);
  }
  riverIndex.set(map,result);
  return result;
}
export function riverSystems(map,tile){
  return channelIndex(map).get(tile.id)||new Map();
}
export function damSite(map,tile){
  if(!tile?.river||tile.hill||isWater(tile)||tile.terrain==='mountain')return null;
  const matching=[...riverSystems(map,tile)].filter(([,dirs])=>dirs.length>=2);
  matching.sort(([a,aa],[b,bb])=>bb.length-aa.length||a.localeCompare(b));
  return matching.length?{system:matching[0][0],edges:[...matching[0][1]].sort((a,b)=>a-b)}:null;
}
export function validDamEdges(value){
  return Array.isArray(value)&&value.length>=2&&value.length<=6&&value.every((v,i)=>Number.isInteger(v)&&v>=0&&v<6&&(!i||v>value[i-1]));
}
