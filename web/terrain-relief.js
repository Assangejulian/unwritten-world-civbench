import {fieldCrop} from './structure-layout.js';

// Rendering-only height profiles. Heights are in map units (the hex radius is 35).
export const RELIEF_SUBDIVISIONS=4;
export const RELIEF_HEIGHTS=Object.freeze({plain:3,hill:11,hillVariation:6,mountain:36,mountainVariation:23});
const hash=n=>{const k=Math.sin(n*127.1+311.7)*43758.5453;return k-Math.floor(k);};
const water=t=>t.terrain==='coast'||t.terrain==='ocean';
const high=t=>!t.hidden&&!water(t)&&!t.naturalWonder&&(t.hill||t.terrain==='mountain');
const jitter=t=>hash((t.variant??0)*37+t.id*11.1);

// Explicit map features take precedence, including a drained plot (null).
// Terrain previews without a feature field retain their procedural ponds.
export function wetlandSite(t,neighbors){
  if(t.hidden||t.hill||!['grass','plains'].includes(t.terrain)||t.naturalWonder||t.feature&&t.feature!=='marsh'||
    hasFoundation(t)||t.district||t.road||t.fort||t.resource||t.village)return false;
  if(t.feature!==undefined)return t.feature==='marsh';
  const shores=neighbors.filter(n=>n&&!n.hidden&&water(n)).length;
  const river=t.riverEdges?.length||0;
  if(river&&shores)return true;
  if(!river&&!shores)return false;
  return jitter(t)<(river>1?.24:shores>1?.18:.065);
}

export const floodplain=t=>!t.hidden&&!!t.riverEdges?.length&&['grass','plains','desert'].includes(t.terrain)&&
  !t.improvement&&!t.district&&t.cityId==null;

export const monumentSite=t=>!t.hidden&&(t.district??(t.visible!==false&&t.construction))?.kind==='wonder';

// Only solid land foundations need a shelf. Leave water crossings, crops
// without improvements, and landmarks that model their own relief alone.
export function hasFoundation(t){
  return !t.hidden&&!water(t)&&t.terrain!=='mountain'&&!t.naturalWonder&&
    !!(t.ruin||t.depot||t.archaeology||t.cityId!=null||t.cityState||t.improvement||t.camp||t.visible!==false&&t.construction||
      t.district&&!['canal','aqueduct','dam','harbor'].includes(t.district.item));
}

export function terrainProfile(tile,neighbors=[],wrapWidth=0){
  if(tile.hidden||water(tile))return {height:0,shoulder:0,amplitude:0};
  const {plain,hill,hillVariation,mountain,mountainVariation}=RELIEF_HEIGHTS,variation=jitter(tile);
  // Large monuments reach beyond the third ring of a four-ring shelf. Keep
  // the cut on the same rings through survey, construction and completion.
  const monument=monumentSite(tile);
  // Natural wonders supply their own art and keep their previous elevation as a contact anchor.
  if(!high(tile)){
    const height=plain+(tile.naturalWonder?(tile.hill?9:0)+(tile.terrain==='mountain'?10:0):0);
    const sloped=neighbors.some(t=>t&&high(t));
    const dune=tile.terrain==='desert'&&!tile.naturalWonder&&!hasFoundation(tile)&&!tile.riverEdges?.length;
    const flow=wrapWidth?Math.round(wrapWidth*.67)/wrapWidth:.67;
    const phase=dune?((tile.q??0)+(tile.r??0)*.5)*flow*2*Math.PI+(tile.r??0)*7.245:0;
    return {height,shoulder:height,amplitude:dune?2.3:0,sloped:sloped||dune,dune,phase,footing:sloped&&hasFoundation(tile),monument};
  }
  const rock=tile.terrain==='mountain',near=neighbors.filter(Boolean),linked=near.filter(high);
  const mountains=linked.filter(t=>t.terrain==='mountain').length;
  const height=rock?mountain+variation*mountainVariation:hill+variation*hillVariation;
  // A doubled-angle average chooses a coherent ridge axis even when both sides are high.
  // Bridge heights are determined by shared corner samples, not by these interior offsets.
  let cx=0,cz=0;
  for(let i=0;i<neighbors.length;i++){
    const t=neighbors[i];if(!t||!high(t))continue;
    const a=-i*Math.PI/3,w=t.terrain==='mountain'?1.35:1;
    cx+=Math.cos(2*a)*w;cz+=Math.sin(2*a)*w;
  }
  const angle=(Math.hypot(cx,cz)>.3?Math.atan2(cz,cx)*.5:variation*Math.PI)+(hash((tile.id??0)*11.1+33.3)-.5)*.48;
  const cliff=near.some(n=>!n.hidden&&water(n))&&!hasFoundation(tile)&&!tile.riverEdges?.length&&!tile.tunnel;
  const terrace=tile.hill&&fieldCrop(tile)===1?surveySlope(tile,neighbors,variation):null;
  return {height,shoulder:rock?height*(.75+variation*.13)+Math.min(4,mountains)*1.8:height+(mountains?4:Math.min(3,linked.length)*1.4),amplitude:rock?6+variation*5:3.6+variation*3+(mountains?1:0),axisX:Math.cos(angle),axisZ:Math.sin(angle),bias:variation,rock,cliff,sloped:true,footing:hasFoundation(tile),terrace,monument};
}
export function reliefSteps(profile){
  if(profile?.volcano||profile?.terrace)return 12;
  if(profile?.rock||profile?.monument&&profile.footing)return 8;
  return profile?.cliff?6:profile?.dune?3:profile?.amplitude||profile?.footing?RELIEF_SUBDIVISIONS:profile?.sloped?2:1;
}
const ease=t=>t*t*(3-2*t);

// Downhill points away from the ridge and towards the local water supply.
function surveySlope(tile,neighbors,seed){
  let x=0,z=0;
  for(let i=0;i<6;i++){
    const n=neighbors[i];
    if(!n||n.hidden)continue;
    const pull=(tile.riverEdges?.includes(i)?1.7:0)+(water(n)?2:high(n)?n.terrain==='mountain'?-2.6:0:1);
    x+=Math.cos(i*Math.PI/3)*pull;z-=Math.sin(i*Math.PI/3)*pull;
  }
  const a=(Math.hypot(x,z)<.1?seed*6.28:Math.atan2(z,x))+.68*(hash(tile.id+11)-.5);
  return {x:Math.cos(a),z:Math.sin(a),phase:seed*6.28,span:8.5+3.8*hash(tile.id+27)};
}

// Store the survey coordinates in the mesh. Both the earthen risers and the
// flooded shelves then use exactly the same contours, even at strategic zoom.
export function benchSurvey(s,x,z){
  const u=x*s.z-z*s.x,v=x*s.x+z*s.z,p=s.phase;
  const bow=u*u*.018+3.4*(Math.sin(u*.151+p)-Math.sin(p));
  const run=v+bow+1.76*(Math.sin(v*.189-u*.082+p)-Math.sin(p));
  const level=run/s.span+.5;
  const radius=Math.hypot(u*.95,v+.37*bow)+1.84*Math.sin(u*.16-v*.087+p)+1.13*Math.cos(v*.36+p);
  return [u,level,-101-ease(Math.max(0,Math.min(1,(28-radius)/5.8)))];
}

export function benchHeight(profile,x,z,d,edge){
  const [,level,mask]=benchSurvey(profile.terrace,x,z);
  const step=Math.floor(level),rise=ease(Math.min(1,(level-step)*3.6));
  const y=profile.height-(step+rise-1)*1.58;
  const base=profile.height*(1-d*d)+edge*d;
  return base+(y-base)*(-101-mask)*ease(Math.min(1,(1-d)*4));
}

// Shape the basin in radial distance, not the ring number of the hex fan.
// Blend back to the actual shared grade only on the outer apron of the cone.
export function calderaHeight(profile,x,z,d,edge){
  const {height,bias}=profile;
  if(!d)return height;
  const a=Math.atan2(z,x)+bias*6.28,r=Math.hypot(x,z);
  const lip=9.25+.83*Math.sin(3*a)+.46*Math.sin(5*a+.6);
  const rim=height+8.45+1.14*Math.cos(4*a+.4)+.58*Math.sin(7*a);
  if(r<=lip)return height+(rim-height)*ease(Math.max(0,(r-2.4)/(lip-2.4)));
  const f=(r-lip)/(32.5-lip),fan=ease(Math.max(0,(d-.46)/.54));
  const apron=height*.46*(1-fan)+edge/d*fan;
  const gully=Math.cos(a*9+r*.11)+.5*Math.cos(15*a-r*.21);
  const t=Math.min(1,f+(1-d)*.17*f);
  const cone=rim+(apron-rim)*(t+.91*t*t*(1-t));
  const runoff=2.1*gully*Math.sin(t*Math.PI);
  return (cone+runoff)*(1-fan)+fan*(edge/d+(rim-edge/d)*(1-d)*.84);
}

// Soften the last ledge into a boulder skirt, leaving the water plane at
// zero. Cut farther into convex headlands than into recessed coves.
export function headlandHeight(profile,x,z,d,coast,edge,y){
  if(!coast)return y;
  const phase=profile.bias*6.28;
  const cove=Math.sin(x*.19+z*.12+phase)+.52*Math.cos(z*.33-x*.11);
  const r=Math.hypot(x,z),inset=1.55+1.35*cove;
  const sea=Math.max(0,Math.min(1,(30.31-r-inset)/12.5));
  const wall=ease(sea);
  const bluff=profile.height*(.45+.08*cove)*wall;
  const beach=profile.height*(1-d)*.16;
  const w=ease(Math.max(0,(coast-.39)/.61));
  return y*(1-w)+(edge+bluff+beach)*w;
}

// The inner three rings lie under the paved area and its buried skirt.
// Keep the original centre, shared edges and river cuts exactly in place.
export function foundationHeight(height,center,d){
  if(d<=0||d>=1)return height;
  const limit=height>center?.82:2.25;
  return center+limit*Math.tanh((height-center)/limit);
}
export function interiorRelief(profile,u,v,x,z,radius){
  const d=u+v;if(!(d>0&&d<1)||!profile?.amplitude)return 0;
  if(profile.dune){
    const ripple=x*.069+z*.138+profile.phase;
    return profile.amplitude*4*d*(1-d)*(.32+.64*Math.sin(ripple));
  }
  const cross=(-x*profile.axisZ+z*profile.axisX)/radius;
  const along=(x*profile.axisX+z*profile.axisZ)/radius;
  // The crest follows the axis, biased toward one side; the taper is exactly zero
  // along shared edges and at the contact anchor, with no visible hex seams.
  const ridge=Math.exp(-(((cross-(profile.bias-.5)*.25)*3.1)**2));
  const folds=.65+.35*Math.cos(along*4.5+profile.bias*2.6);
  const envelope=16*d*d*(1-d)*(1-d);
  if(!profile.rock)return profile.amplitude*envelope*(ridge*folds-.19)*.74;
  // Two offset aretes with saddles between them. All terms vanish at the
  // six shared edges and the anchor, including in the CPU picking surface.
  const side=profile.bias<.5?-1:1,phase=profile.bias*8;
  const spine=Math.abs(cross+.095*Math.sin(along*8+phase));
  const outcrop=Math.abs(cross-side*(.31-.52*along));
  const teeth=.78+.22*Math.cos(along*10+phase);
  const summit=Math.exp(-spine*spine*21)*teeth;
  const spur=Math.exp(-outcrop*outcrop*26)*(.63-.32*Math.sin(9*along));
  const gully=Math.sin(cross*10+along*4+phase);
  const saddle=.5*(summit+spur+Math.hypot(summit-spur,.19));
  return profile.amplitude*envelope*(1.03*saddle+.34*ridge-.38-.24*gully*gully);
}

export function terrainTriangleIndices(n){
  const cells=[];
  for(let u=0;u<n;u++)for(let v=0;v<n-u;v++){
    cells.push([[u/n,v/n],[u/n,(v+1)/n],[(u+1)/n,v/n]]);
    if(u+v<n-1)cells.push([[(u+1)/n,v/n],[u/n,(v+1)/n],[(u+1)/n,(v+1)/n]]);
  }
  return cells;
}
export const TERRAIN_TRIANGLES=Object.freeze(Array.from({length:13},(_,n)=>terrainTriangleIndices(n)));

// Both sides of an edge must interpolate the *same* normal. Averaging only
// coincident vertices leaves a hard stripe where a fine slope meets a coarse
// field. Precompute the hanging vertices and their two shared endpoints.
const edgeStencils=new Map();
export function edgeStencil(n,other){
  const key=16*n+other;
  if(edgeStencils.has(key))return edgeStencils.get(key);
  const line=[],weights=[];
  let a=n,b=other;
  while(b)[a,b]=[b,a%b];
  const step=n/a;
  if(step>1){
    const vertices=TERRAIN_TRIANGLES[n].flat();
    for(const [i,[u,v]] of vertices.entries())if(u+v===1)line[Math.round(v*n)]=i;
    for(const [i,[u,v]] of vertices.entries()){
      const j=Math.round(v*n),offset=j%step;
      if(u+v===1&&offset)weights.push([i,line[j-offset],line[j-offset+step],offset/step]);
    }
  }
  edgeStencils.set(key,weights);
  return weights;
}
export function triangleDepthAt(x,y,a,b,c){
  const abx=b[0]-a[0],aby=b[1]-a[1],acx=c[0]-a[0],acy=c[1]-a[1],dx=x-a[0],dy=y-a[1];
  const determinant=abx*acy-aby*acx;if(Math.abs(determinant)<1e-8)return -Infinity;
  const v=(dx*acy-dy*acx)/determinant,w=(abx*dy-aby*dx)/determinant,u=1-v-w;
  return Math.min(u,v,w)>=-1e-7?a[2]*u+b[2]*v+c[2]*w:-Infinity;
}
