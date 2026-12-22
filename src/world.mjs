import {DIRECTIONS,dist,tileKey,isWater,waterDepths,SHALLOW_WATER_LIMIT,tileYield,canonicalTileKey,WORLD_RAINFALL,RESOURCE_ABUNDANCE,RESOURCES} from './rules.mjs';
import {generateRivers} from './river-network.mjs';
export {tileYield} from './rules.mjs';

export function seedNumber(seed) {
  let h=2166136261;
  for(const c of String(seed)) h=Math.imul(h^c.charCodeAt(0),16777619);
  return h>>>0;
}
export function random(seed) {
  let a=seedNumber(seed);
  const next=()=>{a+=0x6D2B79F5;let t=a;t=Math.imul(t^t>>>15,t|1);t^=t+Math.imul(t^t>>>7,t|61);return ((t^t>>>14)>>>0)/4294967296;};
  return next;
}
export function gameRandom(game) {
  let t=game.rngState+=0x6D2B79F5;
  t=Math.imul(t^t>>>15,t|1);t^=t+Math.imul(t^t>>>7,t|61);
  game.rngState>>>=0;
  return ((t^t>>>14)>>>0)/4294967296;
}
const mapGeoCache = new WeakMap();
function geoFor(map) {
  let geo = mapGeoCache.get(map);
  if (!geo || geo.count !== map.tiles.length || geo.index !== map.index) {
    geo = { count: map.tiles.length, index: map.index, neighbors: new Array(map.tiles.length), rings: [null, new Array(map.tiles.length), new Array(map.tiles.length), new Array(map.tiles.length)] };
    mapGeoCache.set(map, geo);
  }
  return geo;
}
// Planning and fog-of-war projections often copy a tile. Cache only geometry
// from the supplied map, and never trust an id after a position has changed.
function samePosition(map, t) {
  if (!map.index || !Number.isInteger(t?.id)) return false;
  const source = map.tiles[t.id];
  return source === t || !!source && source.q === t.q && source.r === t.r;
}
export function neighbors(map, t) {
  if (samePosition(map, t)) {
    const geo = geoFor(map);
    let list = geo.neighbors[t.id];
    if (!list) {
      list = [];
      for (const [dq, dr] of DIRECTIONS) { const n = map.index[canonicalTileKey(t.q + dq, t.r + dr, map)]; if (n) list.push(n); }
      geo.neighbors[t.id] = list;
    }
    return list.slice();
  }
  const list = [];
  for (const [dq, dr] of DIRECTIONS) { const n = map.index[canonicalTileKey(t.q + dq, t.r + dr, map)]; if (n) list.push(n); }
  return list;
}
export function indexMap(map) { map.index = Object.fromEntries(map.tiles.map(t => [tileKey(t.q, t.r), t])); mapGeoCache.delete(map); return map; }
export function tilesInRange(map, center, radius) {
  if (Number.isInteger(radius) && radius >= 1 && radius <= 3 && samePosition(map, center)) {
    const geo = geoFor(map);
    let cached = geo.rings[radius][center.id];
    if (!cached) {
      const result = [], seen = new Set();
      for (let dq = -radius; dq <= radius; dq++) for (let dr = Math.max(-radius, -dq - radius); dr <= Math.min(radius, -dq + radius); dr++) {
        const tile = map.index[canonicalTileKey(center.q + dq, center.r + dr, map)]; if (tile && !seen.has(tile.id)) { seen.add(tile.id); result.push(tile); }
      }
      cached = result.sort((a, b) => a.id - b.id);
      geo.rings[radius][center.id] = cached;
    }
    return cached.slice();
  }
  const result = [], seen = new Set();
  for (let dq = -radius; dq <= radius; dq++) for (let dr = Math.max(-radius, -dq - radius); dr <= Math.min(radius, -dq + radius); dr++) {
    const tile = map.index[canonicalTileKey(center.q + dq, center.r + dr, map)]; if (tile && !seen.has(tile.id)) { seen.add(tile.id); result.push(tile); }
  }
  return result.sort((a, b) => a.id - b.id);
}

// Smooth, periodic fields keep coastlines and biomes coherent across the cylinder seam.
function noiseField(rng,width,height,wrapX,columns,rows){
  const grid=Array.from({length:(columns+1)*(rows+1)},()=>rng()),smooth=v=>v*v*(3-2*v);
  const sample=(x,y)=>grid[Math.max(0,Math.min(rows,y))*(columns+1)+(wrapX?(x%columns+columns)%columns:Math.max(0,Math.min(columns,x)))];
  return (x,y)=>{const gx=x/width*columns,gy=y/height*rows,ix=Math.floor(gx),iy=Math.floor(gy),fx=smooth(gx-ix),fy=smooth(gy-iy),a=sample(ix,iy)*(1-fx)+sample(ix+1,iy)*fx,b=sample(ix,iy+1)*(1-fx)+sample(ix+1,iy+1)*fx;return a*(1-fy)+b*fy;};
}

// Route a single rainfall pass over the continuous height field before
// classifying hills. Runoff is transient: never serialize hidden topography.
function catchments(map,heights,ridges,rain){
  const {tiles}=map,level=new Float32Array(tiles.length),flow=new Float32Array(tiles.length);
  const land=[];
  for(const t of tiles){
    if(isWater(t)){level[t.id]=-Infinity;continue;}
    land.push(t);
    level[t.id]=heights[t.id]+.31*ridges[t.id];
    flow[t.id]=.35+rain(t.col,t.row);
  }
  land.sort((a,b)=>level[b.id]-level[a.id]||a.id-b.id);
  for(const t of land){
    let lowest=t.id;
    for(const n of neighbors(map,t))if(level[n.id]<level[lowest])lowest=n.id;
    if(lowest!==t.id&&level[lowest]!==-Infinity)flow[lowest]+=flow[t.id];
  }
  for(const t of land)flow[t.id]=Math.min(1,Math.log2(Math.max(1,flow[t.id]))*.28);
  return flow;
}

// Open the wettest saddles by moving their relief to a drier adjacent
// shoulder. Do not touch deposits, guaranteed opening rings or lone peaks.
function inciseValleys(map,flow,ridges,opening){
  const available=t=>!isWater(t)&&t.terrain!=='mountain'&&!t.resource&&!t.ruin&&!opening.has(t.id);
  for(const t of map.tiles){
    if(!t.hill||flow[t.id]<.5||!available(t))continue;
    const ring=neighbors(map,t);
    if(!ring.some(n=>n.hill||n.terrain==='mountain'))continue;
    let best=null,score=-Infinity;
    for(const n of ring){
      if(n.hill||flow[n.id]>.23||!available(n))continue;
      const side=neighbors(map,n).filter(s=>s!==t&&(s.terrain==='mountain'||s.hill)).length;
      if(!side)continue;
      const value=.15*side+ridges[n.id]-flow[n.id];
      if(value>score){score=value;best=n;}
    }
    if(best){t.hill=false;best.hill=true;}
  }
}

// Redistribute existing canopy within each habitat. The wind loses moisture
// behind ridgelines, rivers and sea breezes restore it. Read the original
// vegetation everywhere before moving a single stand.
function shapeWoodlands(map,rain,protectedTiles){
  const {tiles,width,height,wrapX}=map,habitats=new Map();
  for(const t of tiles){
    if(t.resource||t.camp||t.ruin||protectedTiles.has(t.id)||
      !['grass','plains','tundra'].includes(t.terrain))continue;
    const latitude=Math.abs(t.row/(height-1)*2-1),wind=latitude<.37||latitude>.79?1:-1;
    let exposure=0;
    for(let i=1;i<=5;i++){
      let col=t.col+i*wind;
      if(wrapX)col=(col+width)%width;
      if(col<0||col>=width)break;
      const n=tiles[t.row*width+col],w=(6-i)/5;
      if(isWater(n)){exposure+=.19*w;break;}
      if(n.terrain==='mountain'){exposure-=.34*w;break;}
      if(n.hill)exposure-=.043*w;
    }
    const ns=neighbors(map,t);
    const canopy=ns.reduce((sum,n)=>sum+Number(n.feature==='jungle'||n.feature==='forest'),0);
    const wet=rain(t.col,t.row);
    const score=.54*wet+.09*canopy+exposure+(t.river?.31:0)+
      (t.feature?.18:0)+(t.variant/1000-.5)*.36;
    const key=t.terrain+':'+Math.floor(t.row/8);
    let patch=habitats.get(key);
    if(!patch){patch={sites:[],forest:0,jungle:0};habitats.set(key,patch);}
    if(t.feature)patch[t.feature]++;
    patch.sites.push({t,score,tropical:t.feature==='jungle'||latitude<.38&&wet>.52&&t.terrain!=='tundra'});
  }
  for(const {sites,forest,jungle} of habitats.values()){
    sites.sort((a,b)=>b.score-a.score||a.t.id-b.t.id);
    let humid=jungle,temperate=forest;
    for(const site of sites){
      if(humid&&site.tropical){site.t.feature='jungle';humid--;}
      else site.t.feature=null;
    }
    for(const {t} of sites)if(temperate&&!t.feature){t.feature='forest';temperate--;}
  }
}

// Random charts group walkable high ground into regional uplands and irregular
// foothills. Distances follow land hexes, so a range cannot create hills on the
// far side of a strait, and the cylinder seam is treated like any other edge.
function shapeRandomHills(map,seed,ridges,rough,detail){
  const {width,height,wrapX,tiles}=map, reliefRng=random(seed+':regional-relief:v1');
  const uplands=noiseField(reliefRng,width,height,wrapX,Math.max(4,Math.round(width/12)),Math.max(3,Math.round(height/13)));
  const mountainDistance=new Uint8Array(tiles.length).fill(255),queue=[];
  for(const t of tiles)if(t.terrain==='mountain'){mountainDistance[t.id]=0;queue.push(t);}
  for(let i=0;i<queue.length;i++){
    const tile=queue[i],distance=mountainDistance[tile.id]+1;
    if(distance>3)continue;
    for(const near of neighbors(map,tile)){
      if(isWater(near)||distance>=mountainDistance[near.id])continue;
      mountainDistance[near.id]=distance;queue.push(near);
    }
  }
  const foothillBonus=[0,.215,.105,.035],originalHills=new Uint8Array(tiles.length),candidates=[];
  let quota=0;
  for(const tile of tiles){
    if(tile.terrain==='mountain'||isWater(tile))continue;
    const {col,row,id}=tile;
    // The broad field creates room for lowland basins. Fine noise and the
    // original ridge field break up regular bands around peaks.
    const score=uplands(col,row)*.66+rough(col,row)*.22+detail(col,row)*.12
      +ridges[id]*.38+(foothillBonus[mountainDistance[id]]??0);
    originalHills[id]=Number(tile.hill);
    quota+=originalHills[id];
    candidates.push({tile,score});
    tile.hill=false;
  }
  // Reallocate this seed's existing hill budget instead of turning low-relief
  // regions into extra hills or removing uplands from a naturally rugged map.
  candidates.sort((a,b)=>b.score-a.score||a.tile.id-b.tile.id);
  for(let i=0;i<quota;i++)candidates[i].tile.hill=true;
  return originalHills;
}

// Bias the opening district, not the terrain generator. Spacing remains the
// dominant constraint and no profile can admit a mountain or isolated island.
export const START_PREFERENCES=Object.freeze({
  qin:'basin','han-wudi':'steppe',taizong:'basin','wu-zetian':'basin',
  sejong:'highlands',tokugawa:'islands',alexander:'highlands',
  caesar:'foothills',augustus:'foothills',pericles:'islands',
  cyrus:'plateau',darius:'plateau',cleopatra:'oasis',hatshepsut:'oasis',ramesses:'oasis',
  ashoka:'wetlands',chandragupta:'wetlands',saladin:'oasis',suleiman:'strait',
  genghis:'steppe','mansa-musa':'desert',shaka:'savanna',elizabeth:'coast',
  peter:'tundra',pachacuti:'andes'
});

export function terrainAffinity(profile,t,ns,height,flow){
  let cold=0,dry=0,wet=0,sea=0,mountains=0,hills=0,trees=0,open=0,fields=0;
  for(const n of ns){
    if(isWater(n))sea++;
    else if(n.terrain==='mountain')mountains++;
    else{
      if(n.hill)hills++;
      if(n.feature)trees++;
      if(n.terrain==='snow'||n.terrain==='tundra')cold++;
      if(n.terrain==='desert')dry++;
      if(n.terrain==='plains'||n.terrain==='grass')fields++;
      if(n.terrain==='plains'&&!n.hill&&!n.feature)open++;
      if(n.feature==='jungle')wet++;
    }
  }
  // The river network is laid out later. Catchment and lowland are available
  // here, so no extra watercourse or resource needs to be invented.
  const lowland=(t.hill?0:6)+Math.min(9,9*(flow?.[t.id]||0));
  switch(profile){
    case 'tundra':return (t.terrain==='tundra'?28:0)+7*Math.min(cold,3)+8*Math.abs(2*t.row/(height-1)-1)+2*trees;
    case 'desert':return (t.terrain==='desert'?31:0)+8*Math.min(dry,3)+Math.min(3,fields)*2;
    case 'oasis':return Math.min(dry,3)*7+(t.terrain==='desert'?7:0)+lowland+fields*2.5;
    case 'coast':return sea?22+sea*4+trees*2:0;
    case 'islands':return (sea?22:0)+sea*4+5*(hills+mountains);
    case 'strait':return (sea?17:0)+sea*7+lowland;
    case 'highlands':return 5*(hills+mountains)+5*Number(t.hill)+3*trees;
    case 'andes':return 12*mountains+5*hills+6*Number(t.hill);
    case 'plateau':return Math.min(3,dry)*5+6*hills+3*mountains+4*Number(t.hill);
    case 'basin':return fields*3+lowland+Math.min(hills,2)*4;
    case 'foothills':return Math.min(3,hills)*6+fields*2+lowland;
    case 'wetlands':return Math.min(3,wet)*7+trees*2+fields+lowland;
    case 'steppe':return open*6+fields*2+(t.terrain==='plains'?5:0);
    case 'savanna':return open*4+fields*2+Math.min(2,hills)*4+Math.min(2,trees)*3;
    default:return 0;
  }
}

export function generateMap(seed,width=106,height=66,count=8,type='random',wrapX=true,options={}) {
  const rainfall=options.rainfall===undefined?'standard':options.rainfall,abundance=options.resourceAbundance===undefined?'standard':options.resourceAbundance;
  if(typeof rainfall!=='string'||!Object.hasOwn(WORLD_RAINFALL,rainfall)||typeof abundance!=='string'||!Object.hasOwn(RESOURCE_ABUNDANCE,abundance))throw Error('Invalid world generation settings.');
  const rng=random(seed),tiles=[],centers=[],ranges=[],basins=[],topology={width,wrapX},distance=(a,b)=>dist(a,b,topology);
  const clamp=(v,a,b)=>Math.max(a,Math.min(b,v)),dx=(x,c)=>wrapX?(x-c+width*1.5)%width-width*.5:x-c;
  // Random worlds sample continuous geography controls, never one of the preset profiles.
  const shapeRng=type==='random'?random(seed+'world-shape'):null;
  const shape=shapeRng?{landFraction:.27+shapeRng()*.37,connectivity:shapeRng(),massCount:2+Math.floor(shapeRng()*11),massSize:.6+shapeRng()*.75,dominance:shapeRng()**2,coastStrength:.5+shapeRng()*.9,warpStrength:.02+shapeRng()*.07,riftStrength:shapeRng()**2*.45,mountainWidth:.7+shapeRng()*.8,mountainThreshold:.32+shapeRng()*.14,temperatureShift:(shapeRng()-.5)*.14,rainShift:(shapeRng()-.5)*.2}:null;
  const coast=noiseField(rng,width,height,wrapX,8,6),detail=noiseField(rng,width,height,wrapX,24,16),warp=noiseField(rng,width,height,wrapX,4,4),rain=noiseField(rng,width,height,wrapX,7,5),heat=noiseField(rng,width,height,wrapX,5,4),rough=noiseField(rng,width,height,wrapX,18,12);
  const phase=wrapX?rng()*width:0;
  const broad=shape?noiseField(rng,width,height,wrapX,2+Math.floor(shape.connectivity*5),2+Math.floor(shape.massCount/4)):null;
  if(shape){
    for(let i=0;i<shape.massCount;i++){
      let best=null,score=-Infinity;
      for(let j=0;j<20;j++){const candidate={x:rng()*width,y:height*(.1+rng()*.8)},nearest=centers.length?Math.min(...centers.map(c=>Math.hypot(dx(candidate.x,c.x),candidate.y-c.y))):0,value=nearest+rng()*Math.min(width,height)*.12;if(value>score){score=value;best=candidate;}}
      const radius=Math.min(width,height)/Math.sqrt(shape.massCount)*shape.massSize*(i===0?1+shape.dominance*2.4:.7+rng()*.6);
      centers.push({...best,rx:radius*(.75+rng()*.8),ry:radius*(.65+rng()*.8),angle:rng()*Math.PI});
    }
  }else if(type==='pangaea'){
    const n=3+Math.floor(rng()*3),angle=rng()*Math.PI,span=.24+rng()*.13,cx=wrapX?phase:width*.5,cy=height*(.43+rng()*.14);
    for(let i=0;i<n;i++){const along=(i/(n-1)-.5)*2;centers.push({x:cx+Math.cos(angle)*width*span*along,y:clamp(cy+Math.sin(angle)*height*span*along,height*.18,height*.82),rx:width*(.23+rng()*.06),ry:height*(.27+rng()*.07),angle:(rng()-.5)*.6});}
  }else if(type==='islands'){
    const n=Math.max(10,Math.ceil(count*.8))+Math.floor(rng()*6);
    // Farthest-point sampling scatters unequal islands without a visible rectangular grid.
    for(let i=0;i<n;i++){let best=null,score=-Infinity;for(let j=0;j<20;j++){const candidate={x:rng()*width,y:height*(.12+rng()*.76)},nearest=centers.length?Math.min(...centers.map(c=>Math.hypot(dx(candidate.x,c.x),candidate.y-c.y))):0,value=nearest+rng()*Math.min(width,height)*.09;if(value>score){score=value;best=candidate;}}centers.push(best);}
    for(const c of centers){const nearest=Math.min(...centers.filter(o=>o!==c).map(o=>Math.hypot(dx(c.x,o.x),c.y-o.y))),radius=nearest*(.36+rng()*.2);Object.assign(c,{rx:radius*(.85+rng()*.35),ry:radius*(.75+rng()*.4),angle:(rng()-.5)*Math.PI});}
  }else{
    const n=2+Math.floor(rng()*3);
    const columns=n===2?(rng()<.5?2:1):n===3?3:2,rows=Math.ceil(n/columns);
    const cells=Array.from({length:columns*rows},(_,i)=>i);for(let i=cells.length-1;i>0;i--){const j=Math.floor(rng()*(i+1));[cells[i],cells[j]]=[cells[j],cells[i]];}
    for(const cell of cells.slice(0,n)){
      const scale=.39+rng()*.1;
      centers.push({x:phase+width*((cell%columns+.5+(rng()-.5)*.4)/columns),y:height*((Math.floor(cell/columns)+.5+(rng()-.5)*.4)/rows),rx:width/columns*scale,ry:height/rows*(scale*(.85+rng()*.3)),angle:(rng()-.5)*1.1});
    }
  }
  for(const c of centers){
    c.x=wrapX?(c.x%width+width)%width:clamp(c.x,width*.12,width*.88);
    c.lobes=Array.from({length:1+Math.floor(rng()*3)},()=>{const a=rng()*Math.PI*2;return {x:c.x+Math.cos(a)*c.rx*.65,y:c.y+Math.sin(a)*c.ry*.65,rx:c.rx*(.35+rng()*.3),ry:c.ry*(.35+rng()*.3)};});
    for(let i=0;i<(type==='islands'?1:2+Math.floor(rng()*2));i++)ranges.push({x:c.x+(rng()-.5)*c.rx,y:c.y+(height*.5-c.y)*(.2+rng()*.45)+(rng()-.5)*c.ry,angle:rng()*Math.PI,length:Math.min(c.rx,c.ry)*(1+rng()*.65),width:Math.max(.8,Math.min(width,height)*(.018+rng()*.02))*(shape?.mountainWidth??1),phase:rng()*Math.PI*2,pass:.4+rng()*.45});
    if(rng()<.55)basins.push({x:c.x+(rng()-.5)*c.rx,y:c.y+(rng()-.5)*c.ry,rx:Math.max(1.5,c.rx*(.13+rng()*.12)),ry:Math.max(1.5,c.ry*(.15+rng()*.12))});
    if(rng()<.7){const a=rng()*Math.PI*2;basins.push({x:c.x+Math.cos(a)*c.rx*.85,y:c.y+Math.sin(a)*c.ry*.85,rx:Math.max(1,c.rx*(.25+rng()*.18)),ry:Math.max(1,c.ry*(.25+rng()*.18))});}
  }
  const separation=type==='islands'?Math.max(1.1,Math.min(width,height)*.025):Math.max(1.5,Math.min(width,height)*.04);
  const elevationAt=(col,row)=>{
    const bend=warp(col,row)-.5,xx=col+bend*width*(shape?.warpStrength??.045),yy=row+(coast(col,row)-.5)*height*.07;
    let elevation=-1,nearest=Infinity,second=Infinity;
    for(const c of centers){const x=dx(xx,c.x),y=yy-c.y,ca=Math.cos(c.angle),sa=Math.sin(c.angle),d=Math.hypot(dx(col,c.x),row-c.y);elevation=Math.max(elevation,1-Math.hypot((x*ca+y*sa)/c.rx,(-x*sa+y*ca)/c.ry));for(const lobe of c.lobes)elevation=Math.max(elevation,.75*(1-Math.hypot(dx(xx,lobe.x)/lobe.rx,(yy-lobe.y)/lobe.ry)));if(d<nearest){second=nearest;nearest=d;}else second=Math.min(second,d);}
    if(shape)elevation=elevation*(.45+shape.connectivity*.5)+(broad(col,row)-.5)*(.5+shape.coastStrength);
    elevation+=(coast(col,row)-.5)*.37+(detail(col,row)-.5)*.13;
    // Explicit profiles protect straits; unrestricted worlds vary the strength of separation.
    if(shape)elevation-=shape.riftStrength*Math.max(0,1-(second-nearest)/separation);
    else if(type!=='pangaea'&&second-nearest<separation)elevation=Math.min(elevation,-.1);
    for(const b of basins)if(Math.hypot(dx(col,b.x)/b.rx,(row-b.y)/b.ry)<.8+(detail(col,row)-.5)*.2)elevation=shape?elevation-.3:Math.min(elevation,-.1);
    if(row===0||row===height-1||!wrapX&&(col===0||col===width-1))elevation-=.18;
    return elevation;
  };
  // A seeded sea level varies water coverage while retaining enough land for expansion.
  const heights=shape?Array.from({length:width*height},(_,id)=>elevationAt(id%width,Math.floor(id/width))):null;
  const seaLevel=shape?[...heights].sort((a,b)=>a-b)[Math.floor(heights.length*(1-shape.landFraction))]:.03;
  const randomRidges=shape?new Float32Array(width*height):null;
  for(let row=0;row<height;row++)for(let col=0;col<width;col++){
    const q=col-Math.floor(row/2),r=row,elevation=heights?heights[row*width+col]:elevationAt(col,row);
    let ridge=0;
    for(const chain of ranges){const x=dx(col,chain.x),y=row-chain.y,along=x*Math.cos(chain.angle)+y*Math.sin(chain.angle),across=-x*Math.sin(chain.angle)+y*Math.cos(chain.angle),bend=Math.sin(along/Math.max(2,chain.length)*3+chain.phase)*chain.width*.8,pass=Math.sin(along/Math.max(2,chain.length)*8+chain.phase);const strength=Math.max(0,1-Math.abs(across-bend)/chain.width)*Math.max(0,1-Math.abs(along)/chain.length);ridge=Math.max(ridge,strength*(pass>chain.pass?.35:1));}
    const latitude=clamp(Math.abs(row/(height-1)*2-1)+(heat(col,row)-.5)*.2+(shape?.temperatureShift??0),0,1),moisture=rain(col,row)*.85+detail(col,row)*.15+(shape?.rainShift??0)+WORLD_RAINFALL[rainfall].moistureShift;
    let terrain=elevation<seaLevel?'ocean':ridge>(shape?.mountainThreshold??.38)&&rough(col,row)>.25?'mountain':latitude>.91?'snow':latitude>.73?'tundra':moisture<.32?'desert':moisture<.56?'plains':'grass';
    if(randomRidges)randomRidges[tiles.length]=ridge;
    const hill=!['ocean','mountain'].includes(terrain)&&(ridge>.16||rough(col,row)>.66);
    const feature=!['ocean','mountain','snow','desert'].includes(terrain)&&moisture>.48&&rng()<.62?(latitude<.4&&moisture>.67?'jungle':'forest'):null;
    tiles.push({id:tiles.length,q,r,col,row,terrain,hill,feature,resource:null,river:false,riverEdges:[],owner:null,cityId:null,district:null,improvement:null,ruin:false,camp:false,variant:Math.floor(rng()*1000)});
  }
  const map=indexMap({width,height,tiles,seed:String(seed),type,wrapX});
  const flow=randomRidges?catchments(map,heights,randomRidges,rain):null;
  const originalHillAtStart=randomRidges?shapeRandomHills(map,seed,randomRidges,rough,detail):null;
  // Classify all water from an immutable land mask; coast must not propagate into ocean.
  const markCoasts=()=>{const depths=waterDepths(map);for(const t of tiles)if(isWater(t))t.terrain=depths.get(t.id)<=SHALLOW_WATER_LIMIT?'coast':'ocean';};
  markCoasts();
  for(const t of tiles){
    if(t.terrain==='mountain')continue;
    if(isWater(t)){if(t.terrain==='coast'&&rng()<.23)t.resource='fish';continue;}
    if(rng()<.28){
      const pool=t.terrain==='snow'?['uranium','oil','aluminum']:t.terrain==='tundra'?['deer','iron','uranium','aluminum']:t.terrain==='desert'?['gold','oil','stone','niter','aluminum']:t.hill?['iron','coal','stone','gems','gold','aluminum']:t.feature?['deer','spices','silk','coal']:['wheat','cattle','horses','niter'];
      t.resource=pool[Math.floor(rng()*pool.length)];
    }
    if(rng()<.014&&!['snow','desert'].includes(t.terrain))t.ruin=true;
  }
  const fertile=t=>!isWater(t)&&!['mountain','snow','desert'].includes(t.terrain)&&t.col>2&&t.col<width-3&&t.row>2&&t.row<height-3;
  const walkable=t=>!isWater(t)&&t.terrain!=='mountain',componentArea=new Map();
  for(const t of tiles){if(!walkable(t)||componentArea.has(t.id))continue;const group=[t];componentArea.set(t.id,0);for(let i=0;i<group.length;i++)for(const n of neighbors(map,group[i]))if(walkable(n)&&!componentArea.has(n.id)){componentArea.set(n.id,0);group.push(n);}for(const n of group)componentArea.set(n.id,group.length);}
  const adjacentLand=t=>neighbors(map,t).filter(n=>!isWater(n)&&n.terrain!=='mountain').length;
  const roomy=tiles.filter(t=>walkable(t)&&componentArea.get(t.id)>=Math.min(48,Math.max(8,Math.floor(width*height/count*.14)))&&adjacentLand(t)>=3);
  const viable=roomy.length>=count?roomy:tiles.filter(t=>walkable(t)&&adjacentLand(t)>=3),warm=viable.filter(fertile);
  const candidates=warm.length>=count?warm:viable;
  const starts=[],guaranteedResources=new Set();
  const startPools=[candidates,viable,tiles.filter(t=>!isWater(t))];
  const drySites=viable.filter(t=>fertile(t)||t.terrain==='desert'&&t.row>2&&t.row<height-3&&t.col>2&&t.col<width-3);
  const spacing=Math.max(13,Math.min(28,Math.round(Math.sqrt(width*height/count)*.9)));
  for(let i=0;i<count;i++){
    let best=null,bestScore=-Infinity;
    const profile=START_PREFERENCES[options.leaders?.[i]];
    const pools=profile==='desert'||profile==='oasis'?[drySites,...startPools]:startPools;
    for(const pool of pools){
      for(const t of pool){
        if(starts.includes(t.id))continue;
        const nearest=starts.length?Math.min(...starts.map(id=>distance(t,tiles[id]))):spacing;
        if(nearest<4)continue;
        const ns=neighbors(map,t);
        const bias=profile?terrainAffinity(profile,t,ns,height,flow):0;
        const score=Math.min(nearest,spacing)*10+ns.filter(fertile).length*1.7+rng()*2+
          Math.min(bias,Math.max(0,nearest-5)*5);
        if(score>bestScore){bestScore=score;best=t;}
      }
      if(best)break;
    }
    if(!best)throw new RangeError('Not enough separated starting land for this map size.');
    // Improve starting land without filling the straits that define an island world.
    const native=profile==='tundra'&&best.terrain==='tundra'||
      (profile==='desert'||profile==='oasis')&&best.terrain==='desert';
    if(!native)best.terrain='grass';
    best.feature=null;best.camp=false;best.ruin=false;
    if(originalHillAtStart)best.hill=!!originalHillAtStart[best.id];
    const ns=neighbors(map,best);
    for(const t of ns.filter(t=>!isWater(t)).slice(0,4)){if(t.terrain==='mountain'||t.terrain==='snow')t.terrain='plains';t.camp=false;}
    const food=ns.find(t=>!isWater(t)&&t.terrain!=='mountain');if(food){food.resource='wheat';guaranteedResources.add(food.id);}
    if(native&&food&&!['grass','plains'].includes(food.terrain))food.terrain='plains';
    const strategic=ns.find(t=>t!==food&&!isWater(t)&&t.terrain!=='mountain');if(strategic){strategic.resource=i%2?'iron':'horses';guaranteedResources.add(strategic.id);}
    starts.push(best.id);
  }
  // Starting neighborhoods can create land and therefore change nearby water depth.
  markCoasts();
  for(const t of tiles)if(t.resource==='fish'&&!isWater(t))t.resource=null;
  const opening=new Set(starts.flatMap(id=>tilesInRange(map,tiles[id],3).map(n=>n.id)));
  if(flow)inciseValleys(map,flow,randomRidges,opening);
  generateRivers(map,rng,WORLD_RAINFALL[rainfall].riverDensity,flow);
  for(const t of tiles){if(!isWater(t)&&!['mountain','snow'].includes(t.terrain)&&starts.every(id=>distance(t,tiles[id])>5)&&rng()<.015){t.camp=true;t.ruin=false;}}
  shapeWoodlands(map,rain,opening);
  // Copper uses an independent deterministic channel so the existing terrain,
  // other deposits and their abundance rolls do not move for the same seed.
  for(const t of tiles)if(!t.resource&&!starts.includes(t.id)&&t.hill&&!t.feature&&!isWater(t)&&t.terrain!=='mountain'&&random(seed+':copper:v2:'+t.id)()<.115)t.resource='copper';
  // Roll before abundance thinning so resource settings cannot move wetlands.
  for(const t of tiles){
    if(t.terrain!=='grass'||t.hill||t.feature||t.resource||t.camp||t.ruin||starts.includes(t.id))continue;
    const wet=t.river||neighbors(map,t).some(isWater);
    const chance=wet?.27+.13*(flow?.[t.id]??.38):.04+.08*(flow?.[t.id]??.31);
    if(random(seed+':marsh:v2:'+t.id)()<chance*WORLD_RAINFALL[rainfall].riverDensity)t.feature='marsh';
  }
  // Keep the resource and start streams intact. Live games defer this pass until landmarks are placed.
  map.starts=starts;
  if(!options.deferLandforms)populateLandforms(map);
  // Thin the combined deposits independently after all geography/start RNG is consumed.
  const retention=RESOURCE_ABUNDANCE[abundance].retention;
  for(const t of tiles)if(t.resource&&!guaranteedResources.has(t.id)&&seedNumber(seed+':resource-abundance:v1:'+t.id)/4294967296>=retention)t.resource=null;
  diversifyDeposits(map,guaranteedResources);
  return map;
}

// Reuse the original deposit slots so the terrain, start guarantees, strategic
// budget and subset relationship between abundance settings stay unchanged.
function diversifyDeposits(map,protectedIds){
  // Only open seas support whaling. An isolated shallow lake keeps its fish.
  const sea=new Set(map.tiles.filter(t=>t.terrain==='ocean').map(t=>t.id));
  for(const id of sea)for(const n of neighbors(map,map.tiles[id]))if(n.terrain==='coast')sea.add(n.id);
  for(const t of map.tiles){
    if(!t.resource||protectedIds.has(t.id)||RESOURCES[t.resource].category==='strategic')continue;
    const lat=Math.abs(2*t.row/(map.height-1)-1);
    if(isWater(t)){
      if(!sea.has(t.id))continue;
      const roll=random(map.seed+':marine:'+t.id)();
      if(roll<.21)t.resource='crabs';
      else if(roll<.33)t.resource=lat<.66?'turtles':'whales';
      else if(roll<.44)t.resource=lat<.52?'pearls':'whales';
      else if(roll<.49)t.resource='amber';
      continue;
    }
    const rng=random(map.seed+':goods:v1:'+t.id),roll=rng();
    // Nearby plots sometimes draw the same regional speciality, creating
    // spare copies for trade without forcing identical crops on every plot.
    const pick=pool=>{
      const choice=rng()<.35?random(map.seed+':region:'+Math.floor(t.col/12)+':'+Math.floor(t.row/10))():rng();
      return pool[Math.floor(choice*pool.length)];
    };
    if(t.terrain==='snow')continue;
    if(t.terrain==='tundra'){
      if(roll<.27)t.resource='furs';
      else if(t.hill&&!t.feature&&roll<.55)t.resource=pick(['sheep','silver']);
    }else if(t.terrain==='desert'){
      if(roll<.7)t.resource=pick(['salt','gypsum','incense','silver','gold']);
    }else if(t.feature==='jungle'){
      if(roll<.3)t.resource='bananas';
      else if(roll<.9)t.resource=pick(['cocoa','coffee','dyes','spices','ivory','citrus','sugar']);
    }else if(t.feature==='forest'){
      if(roll<.65)t.resource=pick(lat<.45?
        ['tea','cocoa','coffee','dyes','silk','sugar','honey','truffles','citrus','bananas']:
        ['furs','truffles','amber','honey','silk','deer']);
    }else if(t.hill){
      if(roll<.22)t.resource='sheep';
      else if(roll<.49)t.resource=pick(['jade','marble','mercury','silver','gems']);
      else if(roll<.64)t.resource=pick(['tea','olives','wine',lat<.5?'coffee':'marble']);
    }else if(t.terrain==='grass'||t.terrain==='plains'){
      if(roll<.32)t.resource=t.river?'rice':pick(t.terrain==='grass'?['rice','maize']:['maize','cattle']);
      else if(roll<.62)t.resource=pick(t.river?
        ['cotton','sugar','citrus','tobacco']:
        ['wine','olives',lat<.55?'sugar':'honey','cotton','tobacco',lat<.55?'ivory':'salt']);
    }
  }
}

// One keyed roll per plot, independent of the order in which the world was generated.
export function populateLandforms(map){
  const blocked=new Set(map.starts.flatMap(id=>[id,...tilesInRange(map,map.tiles[id],3).map(t=>t.id)]));
  for(const t of map.tiles){
    if(blocked.has(t.id)||t.feature||t.resource||t.naturalWonder||t.cityStateTerritory||t.cityState||t.camp||t.village||t.ruin||t.hill)continue;
    const lat=Math.abs(t.row/(map.height-1)*2-1),ns=neighbors(map,t);
    // Adjacent decimal IDs can differ only in the last digit. Draw from
    // the keyed generator so whole rows do not get the same feature.
    const roll=random(map.seed+':landforms:v2:'+t.id)();
    if(t.terrain==='coast'&&lat<.68&&roll<.115*(1-lat)&&ns.some(isWater)&&!ns.some(n=>n.terrain==='snow'))t.feature='reef';
    else if(t.terrain==='desert'&&!t.river&&lat<.73&&roll<.135&&!ns.some(n=>isWater(n)||n.feature==='oasis'))t.feature='oasis';
    else if(['grass','plains','tundra'].includes(t.terrain)&&!t.river&&roll<.088&&
      ns.some(n=>n.terrain==='mountain'||n.naturalWonder&&/volcano|vesuvius|kilimanjaro|eyjafjallajokull/.test(n.naturalWonder)))t.feature='geothermal';
  }
}
