// Rendering-only height profiles. Heights are in map units (the hex radius is 35).
export const RELIEF_SUBDIVISIONS=4;
export const RELIEF_HEIGHTS=Object.freeze({plain:3,hill:11,hillVariation:6,mountain:36,mountainVariation:23});
const hash=n=>{const k=Math.sin(n*127.1+311.7)*43758.5453;return k-Math.floor(k);};
const water=t=>t.terrain==='coast'||t.terrain==='ocean';
const high=t=>!t.hidden&&!water(t)&&!t.naturalWonder&&(t.hill||t.terrain==='mountain');
const jitter=t=>hash((t.variant??0)*37+t.id*11.1);
export function terrainProfile(tile,neighbors=[]){
  if(tile.hidden||water(tile))return {height:0,shoulder:0,amplitude:0};
  const {plain,hill,hillVariation,mountain,mountainVariation}=RELIEF_HEIGHTS,variation=jitter(tile);
  // Natural wonders supply their own art and keep their previous elevation as a contact anchor.
  if(!high(tile)){
    const height=plain+(tile.naturalWonder?(tile.hill?9:0)+(tile.terrain==='mountain'?10:0):0);
    return {height,shoulder:height,amplitude:0};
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
  return {height,shoulder:rock?height*(.75+variation*.13)+Math.min(4,mountains)*1.8:height+(mountains?4:Math.min(3,linked.length)*1.4),amplitude:rock?6+variation*5:5.5+variation*4+(mountains?2:0),axisX:Math.cos(angle),axisZ:Math.sin(angle),bias:variation,rock};
}
export function interiorRelief(profile,u,v,x,z,radius){
  const d=u+v;if(!(d>0&&d<1)||!profile?.amplitude)return 0;
  const cross=(-x*profile.axisZ+z*profile.axisX)/radius;
  const along=(x*profile.axisX+z*profile.axisZ)/radius;
  // The crest follows the axis, biased toward one side; the taper is exactly zero
  // along shared edges and at the contact anchor, with no visible hex seams.
  const ridge=Math.exp(-(((cross-(profile.bias-.5)*.25)*3.1)**2));
  const folds=.65+.35*Math.cos(along*4.5+profile.bias*2.6);
  const envelope=6.75*d*(1-d)*(1-d);
  return profile.amplitude*envelope*(ridge*folds+(profile.rock?.18*Math.cos(cross*18+along*11)-.21:-.15));
}

export function terrainTriangleIndices(n){
  const cells=[];
  for(let u=0;u<n;u++)for(let v=0;v<n-u;v++){
    cells.push([[u/n,v/n],[u/n,(v+1)/n],[(u+1)/n,v/n]]);
    if(u+v<n-1)cells.push([[(u+1)/n,v/n],[u/n,(v+1)/n],[(u+1)/n,(v+1)/n]]);
  }
  return cells;
}
export const TERRAIN_TRIANGLES=Object.freeze([null,...[1,2,3,4].map(terrainTriangleIndices)]);
export function triangleDepthAt(x,y,a,b,c){
  const abx=b[0]-a[0],aby=b[1]-a[1],acx=c[0]-a[0],acy=c[1]-a[1],dx=x-a[0],dy=y-a[1];
  const determinant=abx*acy-aby*acx;if(Math.abs(determinant)<1e-8)return -Infinity;
  const v=(dx*acy-dy*acx)/determinant,w=(abx*dy-aby*dx)/determinant,u=1-v-w;
  return Math.min(u,v,w)>=-1e-7?a[2]*u+b[2]*v+c[2]*w:-Infinity;
}
