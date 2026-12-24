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
    hasFoundation(t)||t.district||t.road||t.resource||t.village)return false;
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
    !!(t.ruin||t.depot||t.fort||t.archaeology||t.cityId!=null||t.cityState||t.improvement||t.camp||t.visible!==false&&t.construction||
      t.district&&!['canal','aqueduct','dam','harbor'].includes(t.district.item));
}

// Two scales of periodic bedrock keep a cape continuous across several
// plots without making the entire coastline of a continent the same.
function bedrock(x,z,span,period,seed){
  const cells=period?Math.max(1,Math.round(period/span)):0;
  x*=cells?cells/period:1/span;z/=span;
  const i=Math.floor(x),j=Math.floor(z),u=ease(x-i),v=ease(z-j);
  const sample=(a,b)=>hash((cells?((a%cells)+cells)%cells:a)*71+b*317+seed);
  return (sample(i,j)*(1-u)+sample(i+1,j)*u)*(1-v)+(sample(i,j+1)*(1-u)+sample(i+1,j+1)*u)*v;
}

function coastalRock(tile,neighbors,period,variation){
  if(tile.river||tile.riverEdges?.length||tile.naturalWonder||tile.feature==='marsh'||tile.feature==='floodplain')return 0;
  let exposure=0,upland=0;
  for(const n of neighbors){
    if(!n||n.hidden)continue;
    if(water(n)){
      if(n.district?.item==='harbor')return 0;
      exposure++;
    }else if(high(n))upland+=n.hill?1:2;
  }
  if(!exposure)return 0;
  if(tile.terrain==='mountain')return 1;
  const x=(tile.q??0)+(tile.r??0)*.5,z=(tile.r??0)*.866;
  const geology=.54*bedrock(x,z,3.35,period,129)+.29*bedrock(x,z,1.55,period,467)+.17*variation;
  const headland=exposure===1?-.13:Math.min(.11,(exposure-2)*.052);
  const relief=(tile.hill?.175:0)+.032*Math.min(3,upland);
  const climate=tile.terrain==='desert'?-.09:tile.terrain==='tundra'?.06:0;
  return ease(Math.max(0,Math.min(1,(geology+headland+relief+climate-.34)/.44)));
}

export function terrainProfile(tile,neighbors=[],wrapWidth=0){
  if(tile.hidden||water(tile))return {height:0,shoulder:0,amplitude:0};
  const {plain,hill,hillVariation,mountain,mountainVariation}=RELIEF_HEIGHTS,variation=jitter(tile);
  // Large monuments reach beyond the third ring of a four-ring shelf. Keep
  // the cut on the same rings through survey, construction and completion.
  const monument=monumentSite(tile);
  const bank=coastalRock(tile,neighbors,wrapWidth,variation);
  const cliff=bank>.58&&!hasFoundation(tile)&&!tile.district&&!tile.tunnel;
  const strand=!cliff&&!hasFoundation(tile)&&!tile.naturalWonder&&!tile.district&&!tile.tunnel&&
    !tile.river&&!tile.riverEdges?.length&&tile.feature!=='marsh'&&tile.feature!=='floodplain'&&
    neighbors.some(n=>n&&!n.hidden&&water(n))&&!neighbors.some(n=>n&&!n.hidden&&n.district?.item==='harbor');
  // Natural wonders supply their own art and keep their previous elevation as a contact anchor.
  if(!high(tile)){
    const height=plain+(tile.naturalWonder?(tile.hill?9:0)+(tile.terrain==='mountain'?10:0):0);
    const sloped=bank>.58||neighbors.some(t=>t&&high(t));
    const dune=tile.terrain==='desert'&&!tile.naturalWonder&&!hasFoundation(tile)&&!tile.riverEdges?.length;
    const flow=wrapWidth?Math.max(1,Math.round(wrapWidth*.54))/wrapWidth:.54;
    const phase=dune?((tile.q??0)+(tile.r??0)*.5)*flow*2*Math.PI+(tile.r??0)*5.88:0;
    // Low folds use a single inner ring. Their height vanishes at shared
    // edges and at the centre where units and resources are anchored.
    const lowland=!dune&&!tile.hill&&!tile.naturalWonder&&!tile.riverEdges?.length&&
      tile.feature!=='marsh'&&['plains','grass','tundra'].includes(tile.terrain)&&
      neighbors.length===6&&neighbors.every(t=>t&&!t.hidden&&!water(t))&&variation>.17;
    const built=(sloped||lowland)&&hasFoundation(tile),footing=sloped&&built;
    const fold=lowland&&!built;
    const angle=fold?(.55*Math.sin((tile.r??0)*.79)+variation*1.28):0;
    return {height,shoulder:height,bank,cliff,strand,bias:variation,amplitude:dune?2.6:fold?.85+variation*.95:0,
      sloped:sloped||dune||fold,dune,phase,footing,monument,fold,axisX:fold?Math.cos(angle):1,axisZ:fold?Math.sin(angle):0};
  }
  const rock=tile.terrain==='mountain',near=neighbors.filter(Boolean),linked=near.filter(high);
  const mountains=linked.filter(t=>t.terrain==='mountain').length;
  const summit=mountain+variation*mountainVariation;
  // Cut a saddle into the existing rock, retaining the original shared ridgeline.
  const sanctuary=rock&&monument&&(tile.district??tile.construction).item==='machu_picchu';
  const height=rock?(sanctuary?12+summit*.22:summit):hill+variation*hillVariation;
  // A doubled-angle average chooses a coherent ridge axis even when both sides are high.
  // Bridge heights are determined by shared corner samples, not by these interior offsets.
  let cx=0,cz=0;
  for(let i=0;i<neighbors.length;i++){
    const t=neighbors[i];if(!t||!high(t))continue;
    const a=-i*Math.PI/3,w=t.terrain==='mountain'?1.35:1;
    cx+=Math.cos(2*a)*w;cz+=Math.sin(2*a)*w;
  }
  const angle=(Math.hypot(cx,cz)>.3?Math.atan2(cz,cx)*.5:variation*Math.PI)+(hash((tile.id??0)*11.1+33.3)-.5)*.48;
  const cut=hash(tile.id*7.01+(tile.variant??0)*.027+9);
  const terrace=tile.hill&&fieldCrop(tile)===1?surveySlope(tile,neighbors,variation):null;
  return {height,sanctuary,shoulder:rock?summit*(.75+variation*.13)+Math.min(4,mountains)*1.8:height+(mountains?4:Math.min(3,linked.length)*1.4),amplitude:rock?6+variation*5:3.6+variation*3+(mountains?1:0),axisX:Math.cos(angle),axisZ:Math.sin(angle),bias:variation,cut,rock,cliff,bank,sloped:true,footing:hasFoundation(tile),terrace,monument};
}
export function reliefSteps(profile){
  // Spend the indexed vertex savings on silhouettes. The 12-ring fan
  // shares its coordinates with calderas, terraces and CPU hit tests.
  if(profile?.volcano||profile?.terrace||profile?.rock||profile?.cliff)return 12;
  if(profile?.strand)return 6;
  if(profile?.monument&&profile.footing)return 8;
  if(profile?.fold)return 2;
  return profile?.dune?3:profile?.amplitude||profile?.footing?RELIEF_SUBDIVISIONS:profile?.sloped?2:1;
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
  const cut=profile.cut??.5;
  const lip=8.65+1.25*cut+1.16*Math.sin(3*a)+.67*Math.sin(5*a+.6);
  const breach=Math.max(0,Math.cos(a+cut*5.6));
  const rim=height+8.95+1.58*Math.cos(4*a+.4)+.96*Math.sin(7*a)-3.58*breach**6;
  if(r<=lip)return height+(rim-height)*ease(Math.max(0,(r-2.4)/(lip-2.4)));
  const f=(r-lip)/(32.5-lip),fan=ease(Math.max(0,(d-.46)/.54));
  const apron=height*.46*(1-fan)+edge/d*fan;
  const gully=Math.cos(a*9+r*.11)+.5*Math.cos(15*a-r*.21);
  const t=Math.min(1,f+(1-d)*.17*f);
  const cone=rim+(apron-rim)*(t+.91*t*t*(1-t));
  const runoff=(2.76*gully-2.37*breach**5)*Math.sin(t*Math.PI);
  return (cone+runoff)*(1-fan)+fan*(edge/d+(rim-edge/d)*(1-d)*.84);
}

// Raise the outer shoulder only. The dry center, sector joins and sea-level
// perimeter remain exact. Picking and unit placement sample the same fan.
export function headlandHeight(profile,x,z,d,coast,edge,y){
  if(coast<=.27||d>=1)return y;
  if(profile.strand){
    // A broad dune backs a long foreshore. Fade the underlying planar
    // grade into sea level as well, without moving either shared endpoint.
    const ridge=.72+.16*Math.sin(x*.15+z*.08+profile.bias*5)+.12*Math.cos(z*.21-x*.07);
    const shoulder=ease(Math.min(1,(coast-.27)*2.53));
    const foot=ease(Math.min(1,(1-d)*2.52));
    const height=(3.45+3.55*profile.bank)*ridge;
    return y+shoulder*(height*foot-.68*(1-foot)*(y-edge));
  }
  const phase=profile.bias*6.28;
  const strength=ease(Math.min(1,(profile.bank-.58)/.32));
  if(profile.height===RELIEF_HEIGHTS.plain){
    // A low bank follows the plain. Taper the shoulder towards the two
    // corners of each face so the fan cannot raise a row of pointed capes.
    const corner=Math.max(0,(Math.hypot(x,z)-30.31*d)/4.69);
    const shoulder=ease(Math.min(1,(coast-.27)*2.45));
    const fall=ease(Math.min(1,(1-d)*3.3));
    const roll=.18*Math.sin(x*.12+z*.09+phase);
    const top=profile.height+.58+1.2*strength+roll-2.25*corner;
    return y+shoulder*(edge+(top-edge)*fall-y);
  }
  // Keep the long strata continuous across several fan samples. Deep
  // cuts belong in the face, not in the silhouette of the grassy rim.
  const shelf=Math.sin(x*.16+z*.105+phase)+.45*Math.cos(z*.23-x*.113-phase);
  const notch=Math.sin(x*.328-z*.221+phase);
  // Only a single corner faces the sea on an inland-facing sector.
  // Pull its lip back smoothly instead of raising a tooth at each join.
  const rise=ease(Math.max(0,Math.min(1,(coast-.27-.31*(d-coast))*2.06)));
  const rim=profile.rock?profile.height*.63:profile.height*.89+4.45*profile.bank;
  // More erosion at the projecting corners, and recesses of varying depth
  // between buttresses. Let a low wave-cut shelf run out to the water.
  const corner=Math.max(0,Math.hypot(x,z)-d*30.31);
  const inset=Math.max(.3,1.53+corner*.84+1.21*shelf+.61*notch);
  const back=(1-d)*30.31;
  const width=profile.rock?6.5:10.6-1.9*strength;
  const lip=ease(Math.max(0,Math.min(1,(back-inset*.84)/width)));
  const bench=edge+ease(Math.min(1,back*.26))*1.05+lip*(rim+.83*shelf+(.36+1.13*(1-lip))*notch-1);
  return y+(bench-y)*rise*(.48+.52*strength);
}

// The inner three rings lie under the paved area and its buried skirt.
// Keep the original centre, shared edges and river cuts exactly in place.
export function foundationHeight(height,center,d){
  if(d<=0||d>=1)return height;
  const limit=height>center?.82:2.25;
  return center+limit*Math.tanh((height-center)/limit);
}
// A planted south slope, a shelf under the citadel and a rocky northern spur.
// Blend to the same six shared edges as the uncut mountain, including at sea.
export function sanctuaryHeight(profile,x,z,d,edge){
  if(d>=1)return edge;
  if(d<=0)return profile.height;
  const rim=Math.max(0,(d-.56)/.44);
  const blend=rim*rim*(3-2*rim);
  const spur=(u,v,w,h)=>{
    const r=Math.min(1,Math.hypot((x-u)/w,(z-v)/h));
    return 1-r*r*(3-2*r);
  };
  const crags=Math.max((16+profile.bias*4)*spur(6,-17,14,12),
    14*spur(-2,-18,10,12),11*spur(-13,-15,12,12),10*spur(14,-12,11,10));
  const strata=Math.sin(x*.49+z*.12)+.57*Math.sin(z*.82-x*.32);
  const cut=profile.height-.23*z-.007*x*x+crags+strata*d*(1.52+crags*.073);
  return cut+(edge/d-cut)*blend;
}

export function interiorRelief(profile,u,v,x,z,radius){
  const d=u+v;if(!(d>0&&d<1)||!profile?.amplitude)return 0;
  if(profile.dune){
    const wing=(x-.5*z)/radius;
    const wind=x*.056+z*.112+profile.phase+wing*(wing*1.7+profile.bias-.5);
    const slip=Math.sin(wind-.48*Math.cos(wind));
    return profile.amplitude*4*d*(1-d)*(.22+.74*slip)*(.97-.39*wing*wing);
  }
  const cross=(-x*profile.axisZ+z*profile.axisX)/radius;
  const along=(x*profile.axisX+z*profile.axisZ)/radius;
  if(profile.fold){
    const shoulder=Math.sin(4.6*cross+1.8*along*along+profile.bias*3.2);
    return 4*d*(1-d)*profile.amplitude*(.24+.64*shoulder+.18*Math.cos(along*7.));
  }
  const cut=profile.cut??.5;
  if(!profile.rock){
    const ridge=Math.exp(-(((cross-(profile.bias-.5)*.25)*3.1)**2));
    const folds=.65+.35*Math.cos(along*4.5+profile.bias*2.6);
    const spur=Math.abs(cross+(cut-.5)*along*.92)-.43;
    return profile.amplitude*16*d*d*(1-d)*(1-d)*(.78*ridge*folds+.31*Math.max(0,1-spur*spur*13)-.19);
  }
  // A tilted backbone with a steep scarp on one side, and ribs that
  // diverge downhill on the other. The ravines widen below the saddle.
  const side=profile.bias<.5?-1:1;
  const run=along*(cut<.5?-1:1);
  const offset=side*cross+.083*Math.sin(run*6+profile.bias*7)+.11*run;
  const flank=Math.abs(offset),peak=.18+cut*.31;
  const crest=1.15-Math.abs(run-peak)*.88-.32*Math.max(0,1-Math.abs(run+.21)*5);
  const spine=crest-flank*(offset<0?5.8:3.5);
  const fork=run-peak+flank*(offset<0?.52:1.13);
  const rib=Math.min(Math.abs(fork),Math.abs(fork+.36+flank*.48));
  const buttress=.8-flank*.83-rib*(4.6-cut);
  const chute=Math.max(0,1-Math.abs(fork+.18+flank*.24)*7);
  const rock=Math.max(spine,buttress)-.13-.47*chute;
  // A broader envelope keeps the spur running to the foot without
  // disturbing the exact centre or the shared, linearly sampled edge.
  const taper=Math.min(1,d*4.5)*ease(Math.min(1,(1-d)*2.65));
  return profile.amplitude*taper*Math.max(-.75,rock);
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

// One center and six half-open sectors per tile. Adjacent tiles keep their
// own fog, weather and land-use attributes even at coincident positions.
export const TERRAIN_FANS=TERRAIN_TRIANGLES.map((triangles,n)=>{
  const samples=[],lookup=[],indices=[];
  for(let v=1;v<=n;v++)for(let u=0;u<=n-v;u++){
    samples.push([u/n,v/n]);
    lookup[u*16+v]=samples.length;
  }
  const size=samples.length;
  for(let side=0;side<6;side++){
    const sector=[];
    for(const triangle of triangles)for(const [a,b] of triangle){
      const u=Math.round(a*n),v=Math.round(b*n);
      sector.push(v?side*size+lookup[u*16+v]:u?((side+5)%6)*size+lookup[u]:0);
    }
    indices.push(sector);
  }
  return {samples,indices,count:1+size*6};
});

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
