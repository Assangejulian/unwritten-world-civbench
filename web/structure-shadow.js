import {cityWallTier,isWater} from '/rules.mjs';

const precinctProfiles={
  lavra:[[0,-3,13,11,31,.64],[6,6,15,11,16,.32]],
  seowon:[[0,-5,16,10,17,.52],[0,5,18,10,11,.35]],
  acropolis:[[0,-4,18,12,24,.64],[2,7,16,10,10,.31]],
  jokamachi:[[-2,-3,14,13,22,.56],[4,4,19,13,10,.36]],
  chidao:[[0,-4,18,13,19,.59],[10,4,7,7,20,.44]],
  westmarket:[[0,-2,16,13,22,.6],[0,4,20,14,11,.32]]
};

export function structureShadowCasterKind(tile,city=null){
  if(!tile||tile.hidden||tile.visible===false||isWater(tile)||city?.remembered)return null;
  if(city)return cityWallTier(city)?'wall':null;
  if(tile.district?.kind==='district'&&Object.hasOwn(precinctProfiles,tile.district.variant))return tile.district.variant;
  if(tile.district?.kind==='wonder'&&tile.district.item==='colosseum')return 'colosseum';
  if(tile.district?.kind==='district'&&['govplaza','diplomatic_quarter','preserve','canal'].includes(tile.district.item))return tile.district.item;
  return tile.improvement==='mine'?'mine':null;
}
export function structureShadowCasterKey(tile,city=null){
  const kind=structureShadowCasterKind(tile,city);
  if(kind==='wall')return 'wall:'+tile.id+':'+cityWallTier(city).key+':'+(city.walls>0?1:0);
  return kind?kind+':'+tile.id+(tile.pillaged?':ruin':''):'';
}

const TAU=Math.PI*2,wallHeight={ancient:17,medieval:23,renaissance:27,concrete:22};
const mine=[[-1,-4,13,10,27,.78],[3,4,10,11,13,.32]];
const colosseum=[[1,0,23,16,29,.68],[-3,-3,17,12,36,.35]];
const govplaza=[[0,-3,19,14,28,.64],[0,5,16,10,14,.30]];
const diplomatic_quarter=[[0,-2,18,14,26,.62],[0,5,15,10,12,.28]];
const preserve=[[-3,-2,14,12,20,.50],[6,2,11,9,16,.38]];
const canal=[[0,0,17,8,10,.36]];
function profiles(kind,city){
  if(Object.hasOwn(precinctProfiles,kind))return precinctProfiles[kind];
  if(kind==='mine')return mine;
  if(kind==='colosseum')return colosseum;
  if(kind==='govplaza')return govplaza;
  if(kind==='diplomatic_quarter')return diplomatic_quarter;
  if(kind==='preserve')return preserve;
  if(kind==='canal')return canal;
  const height=wallHeight[cityWallTier(city)?.key]??12;
  return Array.from({length:6},(_,i)=>{
    const a=i*TAU/6;
    return [22*Math.cos(a),17*Math.sin(a),12,2.8,height+(i%2===0?5:0),.63,a+Math.PI/2];
  });
}
const CACHE_STEP=3.5,BISECTION_STEPS=4;
export function groundShadowRay(x,z,y,ray,heightAt){
  // Ray time here is vertical drop, not a screen-space offset. The first
  // intersection with the heightfield stops the shadow at an uphill slope.
  const delta=t=>{
    const h=heightAt(x+ray.x*t,z+ray.z*t);
    return Number.isFinite(h)?y-t-h:null;
  };
  const d0=delta(0);
  if(d0===null)return null;
  if(d0<=0)return {x,z,clipped:false,drop:0};
  let lo=0,hi=0,clipped=false;
  const max=Math.min(105,Math.max(8,y+1));
  for(let t=CACHE_STEP;;t+=CACHE_STEP){
    hi=Math.min(t,max);const d=delta(hi);
    if(d===null||d<=0){
      clipped=d===null;
      for(let j=0;j<BISECTION_STEPS;j++){
        const mid=(lo+hi)/2,md=delta(mid);
        if(md===null||md<=0)hi=mid;else lo=mid;
      }
      break;
    }
    if(hi===max)break;
    lo=hi;
  }
  const drop=clipped?lo:hi;
  return {x:x+ray.x*drop,z:z+ray.z*drop,clipped,drop};
}
function hull(points){
  const pts=[...points].sort((a,b)=>a.x-b.x||a.z-b.z),cross=(a,b,c)=>(b.x-a.x)*(c.z-a.z)-(b.z-a.z)*(c.x-a.x);
  const build=sequence=>{const stack=[];for(const p of sequence){while(stack.length>1&&cross(stack[stack.length-2],stack.at(-1),p)<=1e-6)stack.pop();stack.push(p);}stack.pop();return stack;};
  return [...build(pts),...build(pts.reverse())];
}

export function projectStructureShadow(renderer,tile,city,sun){
  const kind=structureShadowCasterKind(tile,city);
  if(!kind)return null;
  const p=renderer.position(tile),base=renderer.surfaceHeight(p.x,p.y);
  if(!Number.isFinite(base)||sun[1]<=0)return null;
  const ray={x:-sun[0]/sun[1],z:-sun[2]/sun[1]},norm=Math.hypot(ray.x,ray.z);
  if(!norm)return null;
  const ruined=kind==='wall'?!(city.walls>0):!!tile.pillaged,strength=ruined?.55:1,scale=ruined?.30:1,patches=[];
  const samples={rays:0,clipped:0,reach:0};
  const receiver=(x,z)=>{
    const t=renderer.tileAtWorld(x,z);
    if(!t||t.hidden)return null;
    return isWater(t)?0:renderer.surfaceHeight(x,z);
  };
  for(const [px,pz,rx,rz,height,opacity,angle=0] of profiles(kind,city)){
    const points=[],x=p.x+px,z=p.y+pz,ca=Math.cos(angle),sa=Math.sin(angle);let reach=0;
    // Short octagonal proxies retain asymmetric silhouettes at the shadow atlas resolution.
    for(let i=0;i<8;i++){
      const a=i*TAU/8,dx=Math.cos(a)*rx,dz=Math.sin(a)*rz,bx=x+ca*dx-sa*dz,bz=z+sa*dx+ca*dz;
      const hit=groundShadowRay(bx,bz,base+height*scale,ray,receiver);
      if(!hit)continue;
      points.push({x:bx,z:bz},hit);
      samples.rays++;samples.clipped+=Number(hit.clipped);
      reach=Math.max(reach,hit.drop*norm);samples.reach=Math.max(samples.reach,reach);
    }
    if(points.length>2){const polygon=hull(points);if(polygon.length>2)patches.push({polygon,opacity:opacity*strength,x,z,reach});}
  }
  return {kind,ray,patches,samples,contact:kind==='wall'?[24,19]:kind==='colosseum'?[24,16]:[12,9]};
}
