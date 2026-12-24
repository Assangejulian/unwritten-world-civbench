import {roundCoastEdges,narrowPassageField} from './coast-shaping.js';
import {MAP_SUN} from './map-surface-light.js';
import {reliefSteps} from './terrain-relief.js';
import {stormSurface} from './storm-ground.js';
import {FIELD_PITCH,FIELD_ROWS,FIELD_LENGTH} from './structure-layout.js';
import * as THREE from './vendor/three/three.module.js';
import {DIRECTIONS,isWater} from '/rules.mjs';
const rand=n=>{const x=Math.sin(n*127.1+311.7)*43758.5453;return x-Math.floor(x);};
export const TERRAIN_MATERIALS=['grass','meadow','rock','sand','forest','snow'];
export const BIOME_VARIANTS=['grass','plains','desert','tundra','snow'];
// Measured boundaries of the selected ImageGen atlas, not an assumed even grid.
export const BIOME_ATLAS_GRID={width:1122,height:1402,columns:[0,273,561,848,1122],rows:[0,263,524,797,1073,1402],padding:5};
const biomeClimate=tile=>{
  if(!tile||tile.hidden||isWater(tile)||tile.terrain==='mountain')return null;
  if(tile.terrain==='snow')return [0,1];
  if(tile.terrain==='tundra')return [.14,.78];
  if(tile.feature==='forest'||tile.feature==='jungle')return [1,0];
  return [tile.terrain==='grass'?.85:tile.terrain==='plains'?.5:.02,0];
};
export function surfaceDetail(tile,neighbors=[],mapHeight=1){
  if(tile.hidden||isWater(tile))return [0,0,0,0];
  const hill=tile.hill&&tile.terrain!=='mountain'?1:0,tundra=tile.terrain==='tundra'?1:0;
  if(tile.terrain!=='mountain')return [hill,tundra,...(biomeClimate(tile)??[0,0])];
  const latitude=Math.abs((tile.row??tile.r??0)/Math.max(1,mapHeight-1)*2-1);
  const polar=Math.max(0,Math.min(1,(latitude-.61)/.35));
  let wet=0,cold=0,count=0;
  for(const neighbor of neighbors){
    const climate=biomeClimate(neighbor);if(!climate)continue;
    wet+=climate[0];cold+=climate[1];count++;
  }
  // Vegetation follows exposed foothills. Latitude gives remote summits a fallback;
  // the types of hidden neighboring tiles never contribute.
  return [0,0,count?wet/count:.27,Math.max(polar*.86,count?cold/count*.96:0)];
}
export function surfaceWeights(tile){
  const weights=[0,0,0,0,0,0];
  if(tile.hidden||tile.terrain==='ocean'||tile.terrain==='coast')return weights;
  if(tile.terrain==='tundra'){weights[1]=.45;weights[2]=.25;weights[5]=.3;}
  else weights[({grass:0,plains:1,mountain:2,desert:3,snow:5})[tile.terrain]??0]=1;
  if(tile.feature==='forest'||tile.feature==='jungle'){for(let i=0;i<6;i++)weights[i]*=.2;weights[4]+=.8;}
  return weights;
}
const atlasShader=`
  uniform sampler2D terrainAtlas;
  vec3 terrainSample(float materialId,vec2 coordinates){
    vec2 cell=vec2(mod(materialId,3.0),1.0-floor(materialId/3.0));
    vec2 uv=cell*vec2(1.0/3.0,.5)+vec2(.002,.003)+(1.0-abs(fract(coordinates*.5)*2.0-1.0))*vec2(1.0/3.0-.004,.494);
    vec2 scale=vec2(1.0/3.0-.004,.494);
    return textureGrad(terrainAtlas,uv,dFdx(coordinates)*scale,dFdy(coordinates)*scale).rgb;
  }
`;
// Reuse the old triangle allowance for twice as many branch tips. The
// upper ring of each pair was almost a point, so one apex is enough.
export function pineGeometry(segments=10){
  const positions=[],colors=[],indices=[],count=segments*2;
  const color=new THREE.Color();
  for(let tier=0;tier<4;tier++){
    const base=tier*.18+.08,radius=.47-tier*.09,height=.48-tier*.045,offset=positions.length/3;
    for(let i=0;i<count;i++){
      const a=i*Math.PI*2/count+tier*2.4,w=rand(i+tier*31);
      const r=radius*(i%2?.64+.2*w:.87+.25*w);
      const y=base+.054*rand(3*i+tier)+(i%2?.067:0);
      positions.push(Math.cos(a)*r,y,Math.sin(a)*r);
      color.set(i%2?'#377352':'#659f46').multiplyScalar(.76+.38*w+.066*tier);
      colors.push(color.r,color.g,color.b);
      indices.push(offset+i,offset+count,offset+(i+1)%count);
    }
    positions.push(.027*Math.sin(tier),base+height,-.021*tier);
    colors.push(.227,.369,.088);
  }
  const g=new THREE.BufferGeometry();
  g.setAttribute('position',new THREE.Float32BufferAttribute(positions,3));
  g.setAttribute('color',new THREE.Float32BufferAttribute(colors,3));
  g.setIndex(indices);g.computeVertexNormals();return g;
}
export function leafGeometry(){
  const g=new THREE.IcosahedronGeometry(1,1),p=g.attributes.position,colors=[],color=new THREE.Color();
  // Deform by position, never by triangle index. Shared corners on a broad
  // crown must land together or the middle LOD shows holes against water.
  for(let i=0;i<p.count;i++){
    const x=p.getX(i),y=p.getY(i),z=p.getZ(i),n=rand(Math.round(97*x+67*y+139*z));
    const flank=Math.cos(x*6+.7)*Math.sin(z*4.8+1.3*y);
    const scale=.91+.19*n+.104*flank;
    p.setXYZ(i,x*scale,y*scale*.9+.112*flank,z*scale);
    color.set(y>.1?'#b9d753':'#4b873f').multiplyScalar(.82+n*.36+.21*flank);
    colors.push(color.r,color.g,color.b);
  }
  g.setAttribute('color',new THREE.Float32BufferAttribute(colors,3));g.computeVertexNormals();return g;
}

// Three fractured rings, a sloping crown and a buried foot. Thirty-six
// triangles per boulder, the same as the former regular dodecahedron.
export function screeGeometry(){
  const pos=[],colors=[],tri=[];
  for(let ring=0;ring<3;ring++)for(let i=0;i<6;i++){
    const a=i*Math.PI/3+.24*rand(27+i)+ring*.119;
    const r=[.86,1.01,.71][ring]*(.81+.29*rand(i+ring*5));
    const x=Math.cos(a)*r,z=Math.sin(a)*r;
    const y=[-.61,.21,.76][ring]+.32*(rand(17+i+ring*11)-.5)+.19*x;
    pos.push(x+.15*ring-.12,y,z);
    const l=.8+.42*y+.21*rand(i+ring*4);
    colors.push(l*1.03,l,l*.97);
    const j=i+6*ring,k=(i+1)%6+ring*6;
    if(ring<2)tri.push(j,j+6,k,k,j+6,k+6);
    if(!ring)tri.push(j,k,18);
    if(ring===2)tri.push(j,19,k);
  }
  pos.push(-.09,-.89,.02,.27,.91,.04);
  colors.push(.44,.43,.41,1.29,1.25,1.19);
  const g=new THREE.BufferGeometry();
  g.setAttribute('position',new THREE.Float32BufferAttribute(pos,3));
  g.setAttribute('color',new THREE.Float32BufferAttribute(colors,3));
  g.setIndex(tri);
  const facets=g.toNonIndexed();facets.computeVertexNormals();return facets;
}

// A low rosette reads as one brush stroke even at two pixels per leaf.
// The bent tips catch sky light on both faces instead of flashing black.
// Phase is evaluated in map space so fronds, crowns and grass highlights
// move together, including across the seam of a cylindrical world.
export const meadowWind=`
  float meadowWind(vec2 p,float time,float period){
    vec2 k=vec2(.053,.019);
    if(period>0.)k=max(vec2(1.),floor(period*k/6.2831853+.5))*6.2831853/period;
    vec2 phase=k*p.x;
    float eddy=sin(phase.y-.041*p.y-.38*time)+.48*sin(phase.x+.063*p.y-.76*time);
    float surge=sin(phase.x+.022*p.y+1.26*eddy-1.62*time);
    return smoothstep(0.,.75,time)*(.64*surge+.36*eddy);
  }
`;

export function vergeGeometry(bloom=false){
  const p=[],colors=[],indices=[],normals=[];
  for(let j=0;j<8;j++){
    const a=j*2.4,x=Math.cos(a),z=Math.sin(a),i=p.length/3;
    const reach=.86+1.07*rand(j+5),h=1.73-.39*reach+.53*rand(j+3);
    const point=(r,w,y,c)=>{
      p.push(r*x-w*z,y,r*z+w*x);
      colors.push(...c);
      normals.push(.36*x,.933,.36*z);
    };
    for(const s of [-1,1])point(.23,s*.65,-.44,[.16,.21,.11]);
    for(const s of [-1,1])point(.48*reach,s*.35,h*.68,[.48,.63,.34]);
    point(reach,.23,h,[.98,1,.61]);
    indices.push(i,i+1,i+2,i+2,i+1,i+3,i+2,i+3,i+4);
    if(!bloom&&(j===1||j===4)){
      point(.57*reach,-.33,h*.83,[.88,.68,.29]);
      point(.57*reach,.33,h*.83,[1,.85,.51]);
      point(.71*reach,.12,h+.59,[1.42,1.12,.69]);
      indices.push(i+5,i+6,i+7);
    }
    if(bloom&&j%2===0){
      // A tilted cup with a warm heart on a stem. Petals inherit the
      // local flower colour, leaves keep their independent green pigment.
      const stalk=h+.38+.5*rand(j+37),r=reach*.82,w=.4+.32*rand(j+75);
      point(.35,-.086,.1,[.08,.24,.03]);point(.35,.086,.1,[.08,.24,.03]);
      point(r,0,stalk,[.32,.52,.08]);indices.push(i+5,i+6,i+7);
      point(r,0,stalk+.04,[1.5,.63,.05]);
      for(let n=0;n<6;n++){
        const u=Math.cos(n*Math.PI/3),v=Math.sin(n*Math.PI/3);
        point(r+w*u,w*v,stalk+w*(.33-.42*u),[1.35,1.35,1.35]);
        indices.push(i+8,i+9+(n+1)%6,i+9+n);
      }
    }
  }
  const g=new THREE.BufferGeometry();
  g.setAttribute('position',new THREE.Float32BufferAttribute(p,3));
  g.setAttribute('color',new THREE.Float32BufferAttribute(colors,3));
  g.setAttribute('normal',new THREE.Float32BufferAttribute(normals,3));
  g.setIndex(indices);
  return g;
}
// A spatial index keeps distance sampling local on huge maps and ignores hidden shores.
export function shoreProfile(tiles,index,position,radius,period=0){
  const edges=[],cellSize=120,left=75-radius*Math.sqrt(3)*.5;
  const canonical=x=>period?left+((x-left)%period+period)%period:x;
  for(const tile of tiles){
    if(tile.hidden||isWater(tile))continue;const p=position(tile);
    for(let i=0;i<6;i++){
      const [dq,dr]=DIRECTIONS[i],neighbor=index.get(`${tile.q+dq},${tile.r+dr}`);
      if(!neighbor||neighbor.hidden||!isWater(neighbor))continue;
      const a=(-30-i*60)*Math.PI/180,b=(30-i*60)*Math.PI/180;
      edges.push({ax:p.x+Math.cos(a)*radius,az:p.y+Math.sin(a)*radius,bx:p.x+Math.cos(b)*radius,bz:p.y+Math.sin(b)*radius});
    }
  }
  function indexEdges(chain,padding){
    const bins=new Map();
    for(const edge of chain){
      const middle=(edge.ax+edge.bx)*.5,shift=period?canonical(middle)-middle:0;
      const nearSeam=period&&(Math.min(edge.ax,edge.bx)+shift<left+cellSize||Math.max(edge.ax,edge.bx)+shift>left+period-cellSize);
      for(const delta of nearSeam?[-period,0,period]:[0]){
        const offset=shift+delta;
        if(period&&(Math.min(edge.ax,edge.bx)+offset>left+period+padding||Math.max(edge.ax,edge.bx)+offset<left-padding))continue;
        const copy=offset?{ax:edge.ax+offset,az:edge.az,bx:edge.bx+offset,bz:edge.bz}:edge;
        for(let x=Math.floor((Math.min(copy.ax,copy.bx)-padding)/cellSize);x<=Math.floor((Math.max(copy.ax,copy.bx)+padding)/cellSize);x++)for(let z=Math.floor((Math.min(copy.az,copy.bz)-padding)/cellSize);z<=Math.floor((Math.max(copy.az,copy.bz)+padding)/cellSize);z++){
          const key=x+':'+z;if(!bins.has(key))bins.set(key,[]);bins.get(key).push(copy);
        }
      }
    }
    return bins;
  }
  const channel=narrowPassageField(tiles,
    t=>DIRECTIONS.map(([dq,dr])=>index.get(`${t.q+dq},${t.r+dr}`)),position,{period,isWet:isWater});
  // All bins need the full depth range. A short apron loses the nearest
  // coast across bin boundaries and draws a sawtooth in the shallows.
  // The rounded field is only consulted inside 44 units of a hard edge.
  const hardBins=indexEdges(edges,cellSize),softBins=indexEdges(roundCoastEdges(edges,period),64),cache=new Map();
  function nearest(bins,x,z){
    let best=cellSize*cellSize,side=1;
    for(const e of bins.get(Math.floor(x/cellSize)+':'+Math.floor(z/cellSize))||[]){
      const dx=e.bx-e.ax,dz=e.bz-e.az,ox=x-e.ax,oz=z-e.az,t=Math.max(0,Math.min(1,(ox*dx+oz*dz)/(dx*dx+dz*dz)));
      const d=(ox-t*dx)**2+(oz-t*dz)**2;
      if(d<best){best=d;side=ox*dz-oz*dx>=0?1:-1;}
    }
    return [Math.sqrt(best),side];
  }
  function sample(x,z){
    x=canonical(x);
    const key=Math.round(x*100)+':'+Math.round(z*100);
    if(!cache.has(key)){const [hard]=nearest(hardBins,x,z),[soft,side]=hard<44?nearest(softBins,x,z):[hard,1];cache.set(key,[hard,soft,side]);}
    return cache.get(key);
  }
  return {edges:edges.length,channelSegments:channel.channelSegments,passageAt(x,z){return channel.sample(x,z);},distanceAt(x,z,water){return sample(x,z)[0]*(water?1:-1);},
    roundedAt(x,z,water){
      const [hard,soft,side]=sample(x,z);
      // Only let the visual coastline cross a hex boundary within the coarse
      // corner blend, never flip a distant headland, lake or fogged tile.
      return soft*(hard<10?side:water?1:-1);
    }};
}

const biomeShader=`
  uniform sampler2D biomeAtlas;
  vec3 biomeCell(float biome,float variant,vec2 p){
    float left=variant<.5?0.0:variant<1.5?273.0:variant<2.5?561.0:848.0;
    float right=variant<.5?273.0:variant<1.5?561.0:variant<2.5?848.0:1122.0;
    float top=biome<.5?0.0:biome<1.5?263.0:biome<2.5?524.0:biome<3.5?797.0:1073.0;
    float bottom=biome<.5?263.0:biome<1.5?524.0:biome<2.5?797.0:biome<3.5?1073.0:1402.0;
    vec2 origin=vec2(left+10.0,1402.0-bottom+10.0)/vec2(1122.0,1402.0);
    vec2 scale=vec2(right-left-20.0,bottom-top-20.0)/vec2(1122.0,1402.0);
    // Mirrored sampling meets continuously even when generated tile edges differ.
    vec2 mirrored=1.0-abs(fract(p*.5)*2.0-1.0);
    vec2 uv=origin+mirrored*scale;
    return textureGrad(biomeAtlas,uv,dFdx(p)*scale,dFdy(p)*scale).rgb;
  }
  vec3 biomeSurface(float biome,vec2 p,float hill){
    vec2 curl=waterCoordinates(vGround.xz,.015,6.2831853);
    // Limit the warp gradient so a valley cannot stretch into parallel streaks.
    p+=vec2(sin(vGround.z*.019+sin(curl.x)),cos(curl.x+sin(vGround.z*.011)))*.116;
    float patches=smoothstep(.20,.80,waterNoise(vGround.xz,1./93.,vec2(biome*7.)));
    if(hill>.995)return mix(biomeCell(biome,2.0,p),biomeCell(biome,3.0,p+vec2(.61,.29)),patches);
    vec3 flatSurface=mix(biomeCell(biome,0.0,p),biomeCell(biome,1.0,p+vec2(.37,.61)),patches);
    if(hill<.005)return flatSurface;
    vec3 slope=mix(biomeCell(biome,2.0,p),biomeCell(biome,3.0,p+vec2(.61,.29)),patches);
    return mix(flatSurface,slope,clamp(hill,0.0,1.0));
  }
`;
export function groundMaterial(texture,waterTexture,biomeTexture=null,surfaceLight=false,soilTexture=null){
  const material=new THREE.MeshStandardMaterial({vertexColors:true,roughness:.94});
  material.userData.mapSurfaceStrength={value:Number(surfaceLight)};
  material.userData.softCoast={value:0};
  material.userData.coastContinuity={value:1};
  material.userData.softCoastWrap={value:new THREE.Vector2(0,0)};
  material.userData.skyState={value:new THREE.Vector4(0,0,0,0)};
  material.userData.skyTime={value:0};
  material.userData.meadowFx={value:new THREE.Vector2()};
  material.userData.portCount={value:0};
  material.userData.portLights={value:Array.from({length:8},()=>new THREE.Vector3())};
  material.userData.ventCount={value:0};
  material.userData.vents={value:Array.from({length:6},()=>new THREE.Vector2())};
  // Switching flat water on/off already rebuilds the terrain mesh. Allow
  // the driver to eliminate wave and foam code entirely in the flat pass.
  material.customProgramCacheKey=()=> material.userData.fxWater===0?'biome-hills-v27-flat':'biome-hills-cached-ground-lighting-v27-coast';
  material.onBeforeCompile=shader=>{
    shader.uniforms.soilRelief={value:soilTexture};
    shader.uniforms.soilStrength={value:Number(!!soilTexture)};
    shader.uniforms.terrainAtlas={value:texture};shader.uniforms.biomeAtlas={value:biomeTexture||texture};shader.uniforms.useBiomeAtlas={value:biomeTexture?1:0};shader.uniforms.waterNormal={value:waterTexture};shader.uniforms.waterTime={value:0};shader.uniforms.showResourceScenery={value:1};shader.uniforms.waterFx={value:material.userData.fxWater??2};shader.uniforms.blendFx={value:material.userData.fxBlend??2};material.userData.waterFx=shader.uniforms.waterFx;material.userData.blendFx=shader.uniforms.blendFx;material.userData.time=shader.uniforms.waterTime;material.userData.resources=shader.uniforms.showResourceScenery;
    shader.uniforms.mapSurfaceSun={value:new THREE.Vector3(...MAP_SUN).normalize()};
    for(const name of ['skyState','skyTime','meadowFx','portCount','portLights','vents','ventCount'])shader.uniforms[name]=material.userData[name];
    shader.uniforms.mapSurfaceStrength=material.userData.mapSurfaceStrength;shader.uniforms.softCoast=material.userData.softCoast;shader.uniforms.coastContinuity=material.userData.coastContinuity;shader.uniforms.softCoastWrap=material.userData.softCoastWrap;
    const bake=material.userData.bakedLighting;
    if(bake){shader.uniforms.bakedLightMap=bake.map;shader.uniforms.bakedLightBounds=bake.bounds;shader.uniforms.bakedShadowStrength=bake.shadow;shader.uniforms.bakedLightPeriod=bake.period;shader.uniforms.projectedShadowMap=bake.projectedMap;shader.uniforms.projectedShadowEnabled=bake.projectedEnabled;}
    const varyings='varying vec4 vStorm;varying vec4 vSurfaceDetail;varying vec3 vWaterData;varying vec3 vGround;varying vec3 vSurfaceA;varying vec3 vSurfaceB;varying float vSurfaceLight;varying vec3 vShoreDistances;varying vec3 vFishData;varying vec3 vMapSurfaceNormal;\n';
    shader.vertexShader='attribute vec4 surfaceDetail;attribute float shoreDistance;attribute float roundedShoreDistance;attribute float shorePassage;attribute vec3 fishData;attribute vec3 waterData;attribute vec3 surfaceA;attribute vec3 surfaceB;attribute float surfaceLight;\n'+varyings+shader.vertexShader;
    shader.vertexShader='attribute vec4 storm;\n'+shader.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\nvStorm=storm;vSurfaceDetail=surfaceDetail;vShoreDistances=vec3(shoreDistance,roundedShoreDistance,shorePassage);vFishData=fishData;vWaterData=waterData;vGround=position;vSurfaceA=surfaceA;vSurfaceB=surfaceB;vSurfaceLight=surfaceLight;vMapSurfaceNormal=normal;');
    shader.fragmentShader='float bhash(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}float bnoise(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.0-2.0*f);return mix(mix(bhash(i),bhash(i+vec2(1,0)),f.x),mix(bhash(i+vec2(0,1)),bhash(i+1.0),f.x),f.y);}\n'+'uniform float useBiomeAtlas;uniform sampler2D waterNormal;uniform float waterTime;uniform float showResourceScenery;uniform float waterFx;uniform float blendFx;uniform vec3 mapSurfaceSun;uniform float mapSurfaceStrength;uniform float softCoast;uniform float coastContinuity;\n'+atlasShader+varyings+biomeShader+shader.fragmentShader;
    shader.fragmentShader=meadowWind+`uniform vec4 skyState;uniform float skyTime;uniform vec2 meadowFx;
      uniform sampler2D soilRelief;uniform float soilStrength;
      uniform vec3 portLights[8];uniform int portCount;
      uniform vec2 vents[6];uniform int ventCount;
      uniform vec2 softCoastWrap;float bnoise(vec2 p);float bhash(vec2 p);
      ${stormSurface}
      // Each cylindrical copy has different local x, so repeating patterns
      // must fit an integer number of repeats around the circumference.
      vec2 waterCoordinates(vec2 q,float scale,float repeatSize){
        float period=softCoastWrap.y;
        if(period<=0.0)return q*scale;
        float repeatCount=max(1.0,floor(period*scale/repeatSize+.5));
        return vec2((q.x-softCoastWrap.x)*(repeatCount*repeatSize/period)+softCoastWrap.x*scale,q.y*scale);
      }
      float waterNoise(vec2 q,float scale,vec2 phase){
        float period=softCoastWrap.y;
        // Share the four hash samples between flat and wrapping worlds.
        // ANGLE otherwise inlines the entire unwrapped branch at every use.
        vec2 p=q*scale+phase;
        float cells=max(1.,floor(period*scale+.5));
        if(period>0.)p.x=(q.x-softCoastWrap.x)*(cells/period)+softCoastWrap.x*scale+phase.x;
        vec2 i=floor(p),f=fract(p);
        f=f*f*(3.0-2.0*f);
        vec2 corners=i.xx+vec2(0.,1.);
        if(period>0.)corners=mod(corners,cells);
        return mix(mix(bhash(vec2(corners.x,i.y)),bhash(vec2(corners.y,i.y)),f.x),
                   mix(bhash(vec2(corners.x,i.y+1.)),bhash(vec2(corners.y,i.y+1.)),f.x),f.y);
      }
      float coastJitter(vec2 q){
        return (bnoise(q*.019+3.7)-.5)*10.5+(bnoise(q*.049+29.1)-.5)*3.1+(bnoise(q*.19+6.1)-.5)*.78;
      }
      float wrappedCoastJitter(vec2 q){
        float period=softCoastWrap.y;
        float x=q.x-softCoastWrap.x;
        if(period>0.)x=mod(x,period);
        vec2 canonical=vec2(softCoastWrap.x+x,q.y);
        float offset=coastJitter(canonical);
        if(period<=0.||x<=period-54.)return offset;
        return mix(offset,coastJitter(canonical-vec2(period,0.)),smoothstep(period-54.,period,x));
      }
      `+shader.fragmentShader;
    shader.fragmentShader=shader.fragmentShader.replace('#include <color_fragment>',`#include <color_fragment>
      vec2 coordinates=waterCoordinates(vGround.xz,1./68.,2.);
      vec3 terrainNormal=normalize(vMapSurfaceNormal);
      float inclination=1.-smoothstep(.53,.975,terrainNormal.y);
      float drift=waterNoise(vGround.xz,.018,vec2(4.9));
      float tussock=waterNoise(vGround.xz,.107,vec2(8.53));
      float wMask=0.0;vec2 wRipple=vec2(0.0);
      // Round 2: perturb blend weights with ALU value noise (no texture fetch); only acts where weights are mixed.
      vec3 sA=vSurfaceA,sB=vSurfaceB;
      // Pure slopes and open ocean cannot be changed by inter-biome noise
      // or height mixing. Skip both without changing the atlas resolution.
      vec3 dominant=max(sA,sB);
      float total=dot(sA+sB,vec3(1.0));
      bool transition=total-max(max(dominant.x,dominant.y),dominant.z)>.00001;
      {
        if(transition){
          vec2 q=vGround.xz;
          if(blendFx>.5)q+=(vec2(drift,waterNoise(q,.014,vec2(19.1)))-.5)*43.;
          float n1=waterNoise(q,.028,vec2(0.))*.72+tussock*.28;
          float n2=waterNoise(q,.032,vec2(41.7))*.68+waterNoise(q,.091,vec2(5.1))*.32;
          vec3 pa=vec3(n1,n2,1.0-n1)-.5,pb=vec3(1.0-n2,.5*(n1+n2),n1*.6+n2*.4)-.5;
          vec3 a=sA/total,b=sB/total;
          float amp=blendFx>1.5?2.68:blendFx>.5?2.95:3.2;a=max(a+pa*a*(1.0-a)*amp,0.0);b=max(b+pb*b*(1.0-b)*amp,0.0);
          // fix-specks: no cubing - it pushed forest floor (slot 4) from .8 to ~.98 and exposed its green speckle.
          float t2=dot(a+b,vec3(1.0));sA=a/max(t2,1e-4)*total;sB=b/max(t2,1e-4)*total;}
      }
      vec3 t0=vec3(0.0),t1=vec3(0.0),t2=vec3(0.0),t3=vec3(0.0),t4=vec3(0.0),t5=vec3(0.0);
      // Interior atlas cells use only the biome layer. Keep the underlying
      // samples on mixed edges for height blending, rocks and forest litter.
      if(useBiomeAtlas<.5||transition){
        if(sA.x>.001)t0=terrainSample(0.0,coordinates);
        if(sA.y>.001)t1=terrainSample(1.0,coordinates);
        if(sB.x>.001)t3=terrainSample(3.0,coordinates);
        if(sB.z>.001)t5=terrainSample(5.0,coordinates);
      }
      // Shear the rock atlas up the face rather than stretching one texel
      // from the valley to the crest. X still repeats around the cylinder.
      if(sA.z>.001)t2=terrainSample(2.0,blendFx>1.5?coordinates+vec2(.008,-.016)*vGround.y:coordinates);
      if(sB.y>.001)t4=terrainSample(4.0,waterCoordinates(vGround.xz,2.35/68.,2.));
      float coverage=dot(sA+sB,vec3(1.0));
      vec3 wA=sA,wB=sB;
      if(blendFx>.5&&transition){
        // height blend: the brighter, raised texels of a neighbour push through first (grass tufts into sand, rock through snow)
        const vec3 L=vec3(.299,.587,.114);float k=blendFx>1.5?.31:.25,soft=blendFx>1.5?.58:.51;
        vec3 pA=step(.001,sA),pB=step(.001,sB);
        vec3 eA=sA/coverage+vec3(dot(t0,L),dot(t1,L),dot(t2,L))*k,eB=sB/coverage+vec3(dot(t3,L),dot(t4,L),dot(t5,L))*k;
        float top=max(max(max(eA.x*pA.x,eA.y*pA.y),max(eA.z*pA.z,eB.x*pB.x)),max(eB.y*pB.y,eB.z*pB.z));
        // A tiny contribution must fade away, not win the whole fragment
        // just because the neighbour happens to have a bright snow texel.
        wA=smoothstep(vec3(-soft),vec3(.14),eA-top)*sqrt(sA);
        wB=smoothstep(vec3(-soft),vec3(.14),eB-top)*sqrt(sB);
        float tw=dot(wA+wB,vec3(1.0));wA=wA/max(tw,1e-4)*coverage;wB=wB/max(tw,1e-4)*coverage;
      }
      vec3 surface=t0*wA.x+t1*wA.y+t2*wA.z+t3*wB.x+t4*wB.y+t5*wB.z;
      surface/=max(coverage,.001);
      bool painted=blendFx>1.5&&useBiomeAtlas>.5;
      if(useBiomeAtlas>.5&&coverage>.001){
        // Let the atlas brushwork read from the normal camera. Shear along Z
        // only: X still repeats exactly on the cylindrical join.
        if(painted){
          coordinates=waterCoordinates(vGround.xz,1./104.,2.);
          coordinates.x+=.28*coordinates.y;
          coordinates+=vec2(.092,-.064)*(drift-.5)+vec2(-.018,.024)*(tussock-.5);
        }
        float hill=clamp(vSurfaceDetail.x,0.0,1.0),tundra=clamp(vSurfaceDetail.y,0.0,1.0);
        vec3 detail=vec3(0.0);
        if(wA.x>.001)detail+=biomeSurface(0.0,coordinates,hill)*wA.x;
        if(wA.y>.001)detail+=biomeSurface(1.0,coordinates,hill)*wA.y;
        if(wA.z>.001)detail+=t2*wA.z;
        if(wB.x>.001)detail+=biomeSurface(2.0,coordinates,hill)*wB.x;
        if(wB.y>.001)detail+=t4*wB.y;
        if(wB.z>.001)detail+=biomeSurface(4.0,coordinates,hill)*wB.z;
        surface=detail/max(coverage,.001);
        if(tundra>.001)surface=mix(surface,biomeSurface(3.0,coordinates,hill),tundra*(1.0-sB.y));
      }
      if(blendFx>.5&&coverage>.001){
        // anti-tiling without extra fetches: slow world-space value and warmth drift breaks the texture repeat
        float m1=waterNoise(vGround.xz,.0065,vec2(5.1)),m2=drift;
        surface*=.93+m1*.10+(m2-.5)*.05;surface=mix(surface,surface*vec3(1.035,1.0,.95),(m1-.5)*.6);
        if(wB.x>.04||wB.z>.04||vSurfaceDetail.y>.04){
          float wind=vGround.z*.117+waterCoordinates(vGround.xz,.063,6.2831853).x+6.7*m2+3.2*sin(m1*7.);
          float dune=sin(wind+.68*sin(wind)+.19*sin(wind*3.));
          if(painted&&wB.x>.001){
            // Staggered crescents end in two horns. Break the lee face
            // into separate pockets and leave the atlas visible between them.
            float across=waterCoordinates(vGround.xz,.068,6.2831853).x-vGround.z*.041+4.6*m1;
            float bow=cos(across+2.9*m2);
            float run=wind+1.08*bow+1.36*m2+.25*(tussock-.5);
            float sand=smoothstep(.14,.76,.47+.34*bow+.56*(m1-.5)+.28*(m2-.5));
            float face=sin(run);
            float lee=smoothstep(-.08,.28,face)*(1.-smoothstep(.28,.94,face))*smoothstep(.0,.62,cos(run));
            float rim=1.-smoothstep(.08,.45,abs(face+.1));
            float fine=16.*wind+4.1*bow+7.3*tussock;
            float ripple=sin(fine)*(1.-smoothstep(.65,2.35,fwidth(fine)))*smoothstep(.31,.65,tussock);
            vec3 ochre=mix(vec3(.51,.249,.115),vec3(.95,.73,.39),.49-.34*face+.09*ripple);
            surface=mix(surface,ochre,wB.x*(.09+.26*sand));
            surface*=1.+wB.x*sand*(vec3(.16,.139,.087)*rim*max(0.,cos(run))-vec3(.17,.262,.304)*lee+.026*ripple);
          }else if(!painted){
            float ripple=sin(11.*wind+2.7*tussock)*(1.-smoothstep(.72,2.6,11.*fwidth(wind)));
            vec3 ochre=mix(vec3(.51,.248,.089),vec3(.94,.718,.392),.54+.36*dune+.10*ripple);
            surface=mix(surface,ochre,wB.x*(.24+.25*m1));
            surface*=1.+.052*wB.x*dune;
          }
          surface*=1.+.038*wB.z*dune;
          float moss=smoothstep(.39,.69,m2*.6+tussock*.4);
          vec3 frost=mix(vec3(.315,.228,.148),vec3(.234,.282,.149),moss);
          float thaw=smoothstep(.39,.69,.46*m1+.27*m2+.27*(1.-tussock));
          surface=mix(surface,mix(frost,vec3(.75,.832,.91),thaw),vSurfaceDetail.y*.62);
          surface=mix(surface,vec3(.60,.761,.898),wB.z*(.13+.25*inclination));
          if(painted)surface*=1.-vec3(.23,.12,.026)*(1.-thaw)*wB.z;
        }
        if(wA.x+wA.y+wB.y>.01){
          float swath=smoothstep(.28,.77,m2*.74+m1*.26);
          vec3 lawn=mix(vec3(.074,.248,.105),vec3(.329,.472,.116),swath);
          vec3 prairie=mix(vec3(.29,.277,.089),vec3(.637,.475,.177),swath);
          vec3 undergrowth=mix(vec3(.055,.15,.052),vec3(.143,.259,.082),m2);
          // Tint the brushwork rather than painting over the slope lighting.
          float temperate=1.-vSurfaceDetail.y;
          if(painted){
            // The atlas already paints bare soil and stony shoulders in
            // ochre. Let them through the green glaze, not through the straw.
            float earthen=smoothstep(.025,.118,surface.r-surface.g-.21*wA.y+.075*(.5-tussock));
            float sward=smoothstep(.22,.81,.63*m2+.22*tussock+.15*m1);
            lawn=mix(vec3(.032,.254,.099),vec3(.405,.658,.106),sward);
            lawn=mix(lawn,vec3(.365,.242,.104),.59*earthen*temperate);
            prairie=mix(vec3(.222,.306,.077),vec3(.797,.547,.127),sward);
            float litter=smoothstep(.32,.76,.46*tussock+.34*m2+.2*m1);
            undergrowth=mix(vec3(.026,.147,.089),vec3(.236,.361,.072),litter);
            undergrowth=mix(undergrowth,vec3(.218,.134,.056),.58*earthen);
          }
          surface=mix(surface,lawn,.62*wA.x);
          surface=mix(surface,prairie,(painted?.51:.55)*wA.y*temperate);
          surface=mix(surface,undergrowth,.49*wB.y);
          float clumps=smoothstep(.34,.72,tussock*.77+drift*.23);
          surface*=1.+(wA.x+wA.y)*temperate*(.125*(clumps-.5)+.06*vSurfaceDetail.x);
          if(vFishData.z>1.5&&vFishData.z<6.&&vWaterData.x<.5){
            float angle=vFishData.z-2.;
            vec2 axis=vec2(cos(angle),sin(angle)),delta=vGround.xz-vFishData.xy;
            vec2 local=vec2(dot(delta,axis),dot(delta,vec2(-axis.y,axis.x)));
            local.y-=3.2*sin(local.x*.23+angle);
            float fleck=waterNoise(vGround.xz,.38,vec2(8.3));
            float hollow=length(local/vec2(20.,10.))+.54*(tussock-.5)+.13*sin(local.x*.43+angle)+.18*(fleck-.5);
            hollow=max(hollow,smoothstep(16.,23.,length(delta))*1.57);
            float edge=hollow+.25*(.51-drift);
            float bank=1.-smoothstep(.88,1.42,hollow);
            float pool=1.-smoothstep(.72,1.,edge);
            float deep=1.-smoothstep(.22,.86,edge);
            vec3 sedge=mix(vec3(.07,.164,.047),vec3(.37,.442,.097),clumps*.68+.32*fleck);
            vec3 still=mix(vec3(.17,.38,.256),vec3(.026,.149,.176),deep);
            float ripple=vGround.z*1.46+waterTime*1.24+2.*tussock+sin(delta.x*.37);
            float glint=smoothstep(.68,.98,sin(ripple))*(1.-smoothstep(.6,2.6,fwidth(ripple)));
            still+=vec3(.16,.30,.32)*glint*smoothstep(.41,.83,fleck);
            still+=vec3(.032,.11,.108)*smoothstep(.31,.73,tussock);
            float pads=smoothstep(.69,.84,fleck)*smoothstep(.33,.78,edge);
            still=mix(still,vec3(.38,.53,.124),pads);
            surface=mix(surface,sedge,bank*.85);
            surface=mix(surface,still,pool);
          }
        }
      }
      // Keep the dark rock atlas as texture rather than multiplying it into an
      // already dark vertex color. Rock color varies at range and stratum scales.
      float outcrop=vSurfaceA.z+.1*(tussock-.5);
      if(painted)outcrop+=vSurfaceA.z*(1.-vSurfaceA.z)*(.86*inclination+.51*(drift-.5)+.93*(tussock-.5)-.18);
      float rocky=smoothstep(.195,.8,outcrop)*smoothstep(.2,.76,coverage)*(1.0-step(.5,vWaterData.x));
      if(rocky>.001){
        float region=bnoise(vec2(vGround.z*.034+12.6,vGround.y*.075));
        float wet=clamp(vSurfaceDetail.z,0.0,1.0),cold=clamp(vSurfaceDetail.w,0.0,1.0);
        float fault=waterNoise(vGround.xz,.083,vec2(6.91));
        float fracture=waterNoise(vGround.xz,.165,vec2(vGround.z*.047,vGround.y*.22)+fault*1.48);
        float strata=vGround.y*.59-vGround.z*.12+region*5.4+fault*4.8+fracture*1.87;
        float bands=.5+.5*sin(strata)*(1.-smoothstep(.72,3.4,fwidth(strata)));
        vec3 stone=mix(vec3(.182,.247,.307),vec3(.45,.381,.29),region);
        stone*=.78+.13*bands+.31*fracture;
        vec3 grit=mix(stone,clamp(t2*1.65,.07,1.0),.29);
        // Snow follows smoothed exposure, never the flat triangle normal.
        float gentle=smoothstep(.34,.9,terrainNormal.y+.28*(tussock-.5));
        float moss=smoothstep(.18,.72,wet)*(1.0-smoothstep(27.0,52.0,vGround.y+(region-.5)*9.0));
        moss*=mix(.42,1.0,gentle)*(1.0-cold*.72);
        vec3 meadow=mix(vec3(.13,.28,.058),vec3(.31,.40,.105),region);
        grit=mix(grit,meadow,moss*.78);
        // Fold strata along the exposed face. Keep high frequencies out of
        // distant pixels; reuse the existing rock texture as broken scree.
        float closeRock=1.-smoothstep(.68,1.65,fwidth(vGround.z));
        float fissure=waterNoise(vGround.xz,.43,vec2(vGround.y*.21,24.8)+fracture*.48);
        float flake=clamp(dot(t2,vec3(.74,1.47,.55)),0.,1.);
        float channel=abs(fracture-.44+.12*(fissure-.5));
        float cut=1.-smoothstep(.012,.112,channel);
        float lip=smoothstep(.06,.16,channel)*(1.-smoothstep(.16,.23,channel));
        float faceLight=dot(terrainNormal.xz,vec2(.76,.47));
        grit*=1.+closeRock*((lip*.23-cut*.34)*(.98-.44*gentle)+.33*(fissure-.5)+.24*(flake-.42));
        grit*=1.+.16*faceLight;
        float face=abs(dot(terrainNormal.xz,vec2(.88,.475)));
        float seam=1.-smoothstep(.01,.13,abs(fracture+.21*(fissure-.5)-.39));
        grit*=1.03+.24*(fissure-.5)-.23*seam*(1.-gentle)+.11*face;
        grit=mix(grit,grit*vec3(1.34,.9,.69),.76*(1.-smoothstep(.08,.45,wet))*(1.-cold));
        float snowline=mix(46.,24.,cold);
        // Loose snow settles in gullies and below downwind lips. Wind
        // strips exposed crests, so the snow line breaks into narrow fingers.
        float deposit=vGround.y+(fault-.5)*12.+(gentle-.6)*16.+(fissure-.5)*7.;
        deposit+=(cut*5.-lip*3.1+(flake-.47)*5.6)*closeRock-3.6*faceLight;
        float snow=smoothstep(snowline-3.,snowline+3.5,deposit);
        // Small ledges read as bands of fractured stone, fading before they alias.
        float shelf=fract(strata*.38+.157*fissure);
        float shelfWeight=(1.-smoothstep(.24,1.05,fwidth(strata)))*(1.-gentle);
        grit*=1.+shelfWeight*(.176*smoothstep(.79,.98,shelf)-.205*(1.-smoothstep(.015,.21,shelf)));
        grit+=vec3(.044,.061,.084)*(1.-gentle);
        snow*=mix(.08,1.,smoothstep(.35,.82,terrainNormal.y+fissure*.12+cut*.18));
        float lichen=smoothstep(.62,.86,tussock)*smoothstep(.5,.74,fissure)*wet*(1.-cold);
        grit=mix(grit,vec3(.33,.39,.112),lichen*.38);
        vec3 powder=mix(vec3(.31,.48,.7),vec3(.976,.988,1.),gentle);
        powder*=.944+.08*bands+closeRock*(.15*(fissure-.45)-.16*cut+.1*lip);
        if(painted){
          // Snow collects in chutes but sheds from rock ribs. Coarse
          // faults remain legible after the fine fracture mask fades out.
          float rib=.47*fault+.26*fracture+.17*bands+.10*tussock;
          float ledge=smoothstep(.32,.69,rib+closeRock*(.13*(flake-.5)+.14*(fissure-.5)));
          float pitch=1.-terrainNormal.y;
          float scour=smoothstep(.08,.48,pitch+.31*(ledge-.45)-.12*cut);
          float catchment=(.53-rib)*15.+(cut-.36)*closeRock*2.6;
          float level=deposit+catchment-4.5*scour;
          float talus=smoothstep(snowline-21.,snowline+2.,level);
          grit=mix(grit,stone*(.68+.51*ledge),talus*(.69-.5*gentle));
          grit*=mix(vec3(.64,.73,.83),vec3(1.32,1.19,1.03),ledge);
          float hold=1.-scour*(.8+.19*ledge);
          snow=smoothstep(-2.6,2.3,level-snowline)*hold;
          float glaze=smoothstep(.4,.86,snow+.21*(1.-ledge));
          powder*=mix(vec3(.52,.696,.88),vec3(.99,1.,1.),glaze);
          powder+=vec3(.063,.058,.04)*lip*glaze*closeRock;
        }
        stone=mix(grit,powder,snow);
        surface=mix(surface,stone,rocky*.96);
      }
      float broad=sin(waterCoordinates(vGround.xz,.023,6.2831853).x+sin(vGround.z*.017))*cos(vGround.z*.021);
      vec3 magma=vec3(0.);
      if(vFishData.z>79.){
        vec2 crater=vGround.xz-vFishData.xy;
        float radius=length(crater)+1.25*(tussock-.5);
        float angle=atan(crater.y,crater.x+.0001);
        float grain=waterNoise(vGround.xz,.34,vec2(11.));
        float rib=sin(angle*13.+3.6*drift+radius*.23+2.8*tussock+.6*grain);
        vec3 basalt=mix(vec3(.066,.054,.057),vec3(.32,.214,.155),.12+.23*drift+.18*rib+.49*grain);
        basalt*=.29+.9*smoothstep(2.,8.,radius);
        float lip=radius-.83*sin(angle*3.+vFishData.y*.09)-.5*(grain-.5);
        basalt+=vec3(.28,.205,.145)*exp(-abs(lip-9.)*.66)*(.41+.9*tussock);
        surface=mix(surface,basalt,1.-smoothstep(10.,28.,radius+6.*(tussock-.5)+2.*rib));
        // Trace incandescent channels in ground space, so front ridges,
        // trees and buildings occlude lava as they do any other surface.
        for(int i=0;i<6;i++){
          if(i>=ventCount)break;
          if(distance(vFishData.xy,vents[i])>1.)continue;
          float grit=waterNoise(vGround.xz,.52,vec2(31.));
          float fault=angle*9.+3.9*drift+1.36*tussock+.43*sin(radius*.92)+.71*grit;
          float lengthMask=1.-smoothstep(14.,26.,radius+4.*sin(angle*2.)+4.*drift);
          float vein=abs(sin(fault*.5));
          float branch=abs(sin(fault*.5+1.95*sin(3.*angle+drift*2.)+.48*radius));
          vein=min(vein,branch*1.7+.11);
          float heat=lengthMask*(1.-smoothstep(.02,.47,vein))*(.53+.58*grit);
          heat=max(heat,(1.-smoothstep(3.5,7.,radius))*(.72+.29*grit));
          float stream=.82+.18*sin(radius*1.12-2.1*skyTime+grit*5.);
          magma=vec3(1.36,.068,.006)*heat*stream+vec3(1.1,.54,.055)*pow(heat,3.)*stream;
          magma+=vec3(.36,.045,.001)*lengthMask*exp(-vein*vein*3.);
        }
      }else if(vFishData.z>=8.&&vWaterData.x<.5&&blendFx>.5){
        // The damp floodplain is wider and more irregular than the channel.
        // Fade near the ends so the tint never traces six complete sides.
        vec2 local=vGround.xz-vFishData.xy;
        vec2 axis=vec2(1.,0.);
        float mask=floor(vFishData.z-7.5),bank=40.;
        for(int i=0;i<6;i++){
          vec2 edge=vec2(30.31089-dot(local,axis),max(0.,abs(dot(local,vec2(-axis.y,axis.x)))-12.));
          if(mod(mask,2.)>.5)bank=min(bank,length(edge));
          mask=floor(mask*.5);
          axis=mat2(.5,-.8660254,.8660254,.5)*axis;
        }
        float moisture=(1.-smoothstep(3.,16.,bank+9.*(drift-.5)+6.*(tussock-.5)))*(1.-inclination);
        vec3 reeds=mix(vec3(.168,.235,.087),vec3(.334,.395,.101),tussock);
        surface=mix(surface,reeds,moisture*(.39+.36*wB.x));
      }
      if(vFishData.z< -100.&&coverage>.5){
        float u=vFishData.x,h=vFishData.y;
        float silt=waterNoise(vGround.xz,.32,vec2(21.6,3.));
        float foot=fract(h+.044*(silt-.5)),aa=min(.25,fwidth(h)*.57);
        float ledge=smoothstep(.02-aa,.08+aa,foot)*(1.-smoothstep(.21-aa,.29+aa,foot));
        float lip=1.-smoothstep(.02,.085+aa,min(foot,1.-foot));
        float turn=u+2.4*sin(1.82*h)+drift*4.;
        float path=1.-smoothstep(.28,1.47,abs(turn-10.));
        float harvest=.5+.5*sin(4.6*floor(h)+vGround.x*.012+3.6*drift);
        vec3 jade=mix(vec3(.066,.211,.131),vec3(.264,.473,.333),.65*drift+.35*silt);
        float reflection=smoothstep(.81,1.,sin(vGround.z*1.58+4.*tussock+waterTime*.64));
        jade+=vec3(.108,.147,.132)*reflection*smoothstep(.39,.74,silt);
        vec3 leaf=mix(vec3(.121,.281,.046),vec3(.369,.413,.077),harvest)*(.62+.56*tussock+.29*silt);
        vec3 pool=mix(jade,leaf,smoothstep(.31,1.06,harvest+.5*(silt-.5)));
        vec3 earth=mix(vec3(.092,.071,.027),vec3(.306,.248,.089),silt);
        vec3 crest=mix(vec3(.22,.33,.075),vec3(.476,.374,.16),drift);
        vec3 stepColor=mix(mix(pool,earth,ledge),crest,max(lip,path*.84));
        surface=mix(surface,stepColor,clamp(-101.-vFishData.z,0.,1.)*.97);
      }else if(vFishData.z<-.5&&coverage>.5){
        vec2 local=vGround.xz-vFishData.xy;
        float mask=floor(-vFishData.z-.5),margin=40.;
        vec2 axis=vec2(1.,0.);
        for(int i=0;i<6;i++){
          float openSide=mod(mask,2.);
          vec2 side=vec2(dot(local,axis),dot(local,vec2(-axis.y,axis.x)));
          float distanceToEdge=length(vec2(30.31089-side.x,max(0.,abs(side.y)-17.5)));
          margin=min(margin,distanceToEdge+openSide*40.);
          mask=floor(mask*.5);
          axis=mat2(.5,-.8660254,.8660254,.5)*axis;
        }
        // Row direction and headlands match Streetscape.crops. Broad masses
        // of colour and stubble survive zoom-out after the near ears retire.
        float z=vGround.z,bend=4.6*sin(.057*z)+1.1*sin(.106*z-.41)-.135*z;
        float columns=round(softCoastWrap.y/${FIELD_PITCH});
        float freq=columns>0.?6.2831853*max(1.,floor(columns*.25+.5))/columns:1.5707963;
        // Invert the small lateral displacement used by the planter.
        float start=(vGround.x-bend)/${FIELD_PITCH},u=start;
        for(int stepIndex=0;stepIndex<2;stepIndex++)u=start-5.1*sin(.047*z+freq*u)/${FIELD_PITCH};
        float v=(z+2.8*sin(6.2831853*u+.02*z)+8.3*cos(freq*u+.023*z))/${FIELD_LENGTH}.;
        float variety=floor(fract(.01-vFishData.z)*10.+.5);
        float rows=variety<.5?${FIELD_ROWS[0]}.:variety<1.5?${FIELD_ROWS[1]}.:variety<2.5?${FIELD_ROWS[2]}.:variety<3.5?${FIELD_ROWS[3]}.:${FIELD_ROWS[4]}.;
        float fleck=waterNoise(vGround.xz,.41,vec2(9.7));
        float inside=smoothstep(.85,12.7,margin+8.*(drift-.5)+8.*(tussock-.5)+3.*(fleck-.5));
        inside*=1.-.73*inclination;
        vec2 parcel=vec2(u,v);
        vec2 banks=(.5-abs(fract(parcel)-.5))*vec2(${FIELD_PITCH},${FIELD_LENGTH}.);
        float lane=min(banks.x,banks.y+.48)+.92*(fleck-.5);
        float filterWidth=max(.56,.65*fwidth(z));
        float field=smoothstep(.7-filterWidth,1.97+filterWidth,lane);
        vec2 block=floor(parcel);
        if(columns>0.)block.x=mod(block.x,columns);
        float age=bhash(block);
        float swath=waterNoise(vGround.xz,.16,vec2(6.2,31.6));
        float stalks=waterNoise(vec2(u*${FIELD_PITCH},z*.46),.68,vec2(5.7,9.5));
        float wave=waterCoordinates(vGround.xz,.21,6.2831853).x+z*.12+waterTime*2.;
        float ripe=smoothstep(.13,.88,.48*age+.26*drift+.16*tussock+.1*(.5+.5*broad));
        float ridge=6.2831853*rows*u+1.43*(swath-.5)+.29*sin(wave);
        float line=.5-.5*cos(ridge)*(1.-smoothstep(1.1,3.7,fwidth(ridge)));
        float chaff=.42*(stalks-.5)+.24*(fleck-.5)+.21*(swath-.5);
        vec3 crop=mix(vec3(.293,.351,.066),vec3(.729,.425,.078),ripe);
        crop*=.81+.23*line+chaff+.14*(tussock-.5)+.046*sin(wave);
        crop+=vec3(.14,.092,.029)*smoothstep(.64,.88,stalks);
        if(variety>.5&&variety<1.5){
          float glint=smoothstep(.81,.99,sin(z*1.44+waterTime+3.*tussock))*smoothstep(.34,.84,fleck);
          vec3 paddy=mix(vec3(.071,.196,.142),vec3(.26,.474,.369),drift)+vec3(.12,.2,.24)*glint;
          paddy=mix(paddy,vec3(.179,.268,.076),smoothstep(.15,.51,vSurfaceDetail.x));
          crop=mix(paddy,vec3(.29,.457,.096)*(.74+.44*fleck),line*(.56+.35*age));
          crop*=.92+.51*chaff;
        }else if(variety>1.5){
          vec3 grass=mix(vec3(.159,.26,.061),vec3(.391,.376,.115),.54*tussock+.46*age);
          crop=grass*(.985+.86*chaff)-vec3(.133,.118,.027)*line;
        }
        vec3 verge=mix(vec3(.248,.247,.066),vec3(.443,.334,.145),tussock);
        vec3 path=mix(verge,vec3(.52,.369,.168),1.-smoothstep(.24,1.21,lane))*(.97+.72*chaff);
        surface=mix(surface,mix(path,crop,field),inside*.93);
      }
      // Both scales repeat exactly around the cylindrical map. Sample before
      // branching so mip selection stays continuous across water and fog.
      vec2 soilSlope=vec2(0.);
      float soilRoughness=0.;
      if(blendFx>.5&&soilStrength>.5){
        vec2 p=waterCoordinates(vGround.xz,1./113.,1.);
        vec2 q=waterCoordinates(vGround.xz,1./49.,1.).yx;
        p.x+=p.y*.31;
        q.y-=q.x*.47;
        vec4 clod=texture2D(soilRelief,p)-.5;
        vec4 grain=texture2D(soilRelief,q)-.5;
        float detail=1.-smoothstep(.82,3.6,max(length(dFdx(vGround.xz)),length(dFdy(vGround.xz))));
        float land=smoothstep(.16,.86,coverage)*(1.-step(.5,vWaterData.x));
        float grass=clamp(wA.x+wA.y+wB.y,0.,1.)*(1.-vSurfaceDetail.y);
        float sand=wB.x;
        float field=(vFishData.z<-.5||(vFishData.z>1.5&&vFishData.z<6.)) ? .34 : 1.;
        float relief=land*detail*field*(painted?1.:.52);
        float root=clod.z+.54*grain.z;
        float exposed=smoothstep(.38,.79,.31*drift+.43*tussock+.26*(.5-root)+.32*inclination);
        float soil=exposed*grass*field;
        // Dark pockets and dry, exposed shoulders interrupt the broad wash.
        vec3 earth=mix(vec3(.155,.096,.047),vec3(.445,.302,.153),tussock);
        surface=mix(surface,earth,soil*(.24+.38*inclination));
        surface*=1.+grass*field*vec3(-.11,.016,.12);
        surface*=1.+land*(.19*grass+.18*rocky+.10*sand+.045)*field*root;
        surface*=1.+relief*(.19+.18*rocky+.11*grass)*(clod.w+grain.w*.52);
        vec2 a=vec2(clod.x,clod.y+.31*clod.x);
        vec2 b=vec2(grain.y,grain.x-.47*grain.y);
        // Soft pockets hold moisture and cool the shadows. Raised soil
        // catches warmer light; both use the same mip-filtered height field.
        float pocket=clamp(-root-.46*clod.w,0.,.78);
        float bankLight=dot(terrainNormal,mapSurfaceSun)-mapSurfaceSun.y;
        float bed=land*field*clamp(grass+.45*sand+.28*vSurfaceDetail.y,0.,1.);
        surface*=1.+bed*(vec3(.47,.31,.14)*bankLight+vec3(.15,.08,-.065)*root
                  -vec3(.33,.25,.14)*pocket*(.55+.45*detail));
        soilSlope=relief*(a+b*.56)*(.14+.29*grass+.36*rocky+.105*sand+.13*vSurfaceDetail.y);
        soilRoughness=relief*(.078*grass-.073*rocky+.07*root+.034*sand);
        // Low sun on wind-bent tips. The blades catch light in patches,
        // while the soil, rocks, field rows and paths stay registered.
        if(land*grass>.01){
          float wind=meadowFx.x*meadowWind(vGround.xz,skyTime,softCoastWrap.y);
          float pasture=grass*land*field*(1.-.84*exposed)*(.37+.63*detail);
          float flecks=smoothstep(.28,.79,tussock+.46*root);
          float flash=smoothstep(.14,.89,wind+.24*(flecks-.5));
          float daylight=(1.-skyState.y)*(1.-.69*skyState.z);
          float facing=dot(terrainNormal,mapSurfaceSun)-mapSurfaceSun.y;
          float sunny=smoothstep(-.17,.23,facing+.44*(drift-.5)+.25*root);
          surface*=1.+pasture*mix(vec3(-.22,.01,.17),vec3(.24,.13,-.17),sunny);
          surface*=1.+pasture*daylight*(vec3(.53,.33,.08)*flash*(.46+.86*flecks)+.115*wind);
          soilSlope+=pasture*detail*wind*(.036+.12*flecks)*vec2(.93,.36);
        }
      }
      diffuseColor.rgb=mix(diffuseColor.rgb,surface*vSurfaceLight*(.86+broad*.025)+diffuseColor.rgb*.14,clamp(coverage,0.0,1.0));
      // Compare the smooth slope normal against flat land, before the usual
      // shadow/weather passes. Grass hills get more separation; snow keeps detail.
      if(mapSurfaceStrength>.5&&vWaterData.x<.5){
        float slope=dot(normalize(vMapSurfaceNormal),mapSurfaceSun)-mapSurfaceSun.y;
        float reliefMask=max(smoothstep(.03,.62,vSurfaceDetail.x),rocky*.84);
        float dark=smoothstep(.009,.48,-slope)*reliefMask;
        float light=smoothstep(.005,.19,slope)*reliefMask;
        diffuseColor.rgb*=1.0-dark*vec3(.27,.24,.19)+light*vec3(.21,.17,.095);
      }
      // Map FX (water): 0 = legacy flat water, 1 = medium, 2 = high. World-anchored noise only, so the coast never jumps.
      float fxW=waterFx,fxOn=step(.5,fxW),fxHi=step(1.5,fxW);
      float hardShore=vShoreDistances.x;
      // A shared rock fraction reaches across the waterline, including the
      // seaward half of a rounded cape. Keep shallow passages navigable.
      float stoneBank=smoothstep(.27,.84,vWaterData.z);
      float crag=stoneBank*(1.-smoothstep(9.,25.,abs(hardShore)));
      vec2 waterWorld=vGround.xz;
      float shore=hardShore;
      if(fxOn<.5&&softCoast>.5)shore=mix(vShoreDistances.y,hardShore,smoothstep(10.,26.,abs(hardShore)));
      if(vWaterData.x>.5||hardShore>-48.0){
        shore+=sin(waterCoordinates(waterWorld,.23,6.2831853).x+sin(vGround.z*.14))*1.7+sin(vGround.z*.37+waterCoordinates(waterWorld,.17,6.2831853).x)*.6;
        if(fxOn>.5)shore+=(waterNoise(waterWorld,.017,vec2(0.0))+waterNoise(waterWorld,.0442,vec2(7.1))*.5-.75)*6.0+(waterNoise(waterWorld,.105,vec2(3.3))-.5)*1.7;
      }
      float sculpt=softCoast*fxOn;
      if(sculpt>.5&&abs(hardShore)<44.0){
        vec2 q=vGround.xz;
        // Water has a flat normal at a shared edge. Fade the wall normal
        // into that same value as the stone shelf meets the surf.
        float slope=(1.-smoothstep(.48,.90,terrainNormal.y))*smoothstep(.0,1.7,vGround.y);
        float shapedShore=vShoreDistances.y+wrappedCoastJitter(q)*(1.0-.70*slope);
        float abrasion=(drift-.5)*5.8+(tussock-.5)*2.25;
        shapedShore+=((1.-stoneBank)*abrasion+crag*(1.15+3.8*(tussock-.5)))
          *(1.-smoothstep(3.,14.,abs(hardShore)))*(1.-slope);
        shore=mix(shore,shapedShore,1.0-smoothstep(34.0,44.0,abs(hardShore)));
        // Keep a continuous ribbon of water along narrow passages between
        // islands; the actual rule grid remains completely independent.
        float channel=coastContinuity*vShoreDistances.z*smoothstep(.7,5.8,hardShore);
        float openWater=clamp(hardShore*.72,0.0,10.0);
        shore=mix(shore,max(shore,openWater),channel);
        // Jitter shifts a tidal waterline, not the sea level up a wall.
        float wall=max(slope*smoothstep(.8,4.,vGround.y),crag*smoothstep(1.4,4.8,vGround.y));
        shore=mix(shore,min(shore,-min(4.,.82*vGround.y)),wall);
      }
      float coastalLandMask=1.0-step(.5,vWaterData.x);
      if(fxOn<.5&&softCoast>.5)coastalLandMask=1.-smoothstep(-2.5,7.5,shore);
      // Colour, ambient shadow and normal blending all follow the same tide.
      if(sculpt>.5)coastalLandMask=1.-smoothstep(mix(-3.9,-1.65,crag),mix(7.4,4.5,crag),shore);
      if(vWaterData.x>.5||shore>(sculpt>.5?-29.0:-16.0)){

        vec2 uv=waterCoordinates(waterWorld,1.0/110.0,1.0);
        vec3 waves=texture2D(waterNormal,uv+vec2(waterTime*.003,waterTime*.0015)).rgb;
        vec3 crossing=texture2D(waterNormal,waterCoordinates(waterWorld,1.73/110.0,1.0)-vec2(waterTime*.0017,waterTime*.002)).rgb;
        float depth=clamp(vWaterData.y,0.0,1.0);
        vec3 shallow=vec3(.075,.36,.32),shelf=vec3(.025,.17,.23),deep=vec3(.006,.027,.075);
        float glint=pow(max(0.0,(waves.r+crossing.g)*.5-.42),3.0)*.32;
        vec3 sea=mix(mix(shallow,shelf,smoothstep(.05,.58,depth)),deep,smoothstep(.58,1.0,depth))+vec3(.06,.09,.10)*glint+vec3(.008,.011,.014)*(waves.b-.7);
        if(fxOn>.5){
          // Civ V-like shelf: calm turquoise shallows -> slate-teal shelf -> ink-blue deep, also fading with distance from shore
          float d=clamp(max(depth,smoothstep(6.0,95.0,shore)*.55)+(waterNoise(waterWorld,.016,vec2(11.3))-.5)*.30+(waterNoise(waterWorld,.055,vec2(2.9))-.5)*.10,0.0,1.0);
          if(sculpt>.5){
            // Fade the stepped navigational depths into a continuous shelf.
            // Both sides use the same world field, including wrapped copies.
            float fall=smoothstep(4.,120.,shore+19.*(drift-.5));
            d=mix(d,.61*fall+.39*depth,.48)*smoothstep(3.,47.,shore);
          }
          vec3 sh=vec3(.083,.383,.359),sf=vec3(.029,.183,.257),dp=vec3(.012,.053,.128);
          vec3 fine=fxHi>.5?texture2D(waterNormal,waterCoordinates(waterWorld,4.3/110.0,1.0)+vec2(-waterTime*.006,waterTime*.004)).rgb:vec3(.5);
          wRipple=(waves.rg+crossing.gr-1.0)*.9+(fine.rg-.5)*.6;
          float caustic=(1.0-smoothstep(.0,.35,d))*smoothstep(.55,.95,waves.b*.55+crossing.r*.45);
          d=clamp(d+.105*(drift-.5)*smoothstep(7.,48.,shore),0.,1.);
          sea=mix(mix(sh,sf,smoothstep(.02,.58,d)),dp,smoothstep(.35,.985,d));
          if(fxHi>.5){
            // Broken ribbons of sky between darker ocean swells. The same
            // frozen water clock drives refraction and the moving glints.
            float swell=sin(waterCoordinates(waterWorld,.041,6.2831853).x+waterWorld.y*.19+drift*4.-waterTime*.48);
            float glitter=smoothstep(.21,.53,wRipple.y-.37*wRipple.x+.13*swell);
            float sky=waterNoise(waterWorld,.008,vec2(waterTime*.009,1.6));
            sea+=vec3(.012,.032,.054)*d*(.22+.78*sky+.18*swell);
            sea+=vec3(.26,.36,.41)*glitter*(.12+.52*sky)*smoothstep(1.,16.,shore);
            sea+=vec3(.059,.092,.073)*caustic*(.55+.45*swell);
            // Sky reflected by long swells and short, crossing capillary waves.
            vec3 waveNormal=normalize(vec3(wRipple.x*.46+.05*swell,1.,wRipple.y*.38));
            vec3 mirrorRay=reflect(vec3(0.,-.6,-.8),waveNormal);
            float gleam=max(0.,dot(mirrorRay,normalize(vec3(-.19,.51,-.84))));
            float grazing=pow(clamp(1.-mirrorRay.y,0.,1.),2.);
            vec3 light=mix(vec3(.92,.97,1.),vec3(1.,.47,.15),skyState.x);
            light=mix(light,vec3(.44,.76,1.),skyState.y);
            sea+=light*(.03*grazing+.049*pow(gleam,32.)+.235*pow(gleam,216.))
              *(.22+.78*sky)*smoothstep(.2,7.,shore)*(1.-.81*skyState.z);
            sea+=vec3(.06,.12,.15)*skyState.z*(.36+grazing);
          }
          if(fxHi>.5&&shore<34.){
            float shelfNoise=waterNoise(waterWorld,.059,vec2(5.3));
            float reef=waterNoise(waterWorld,.21,vec2(37.2));
            // Underwater sand fans follow the strand; stone banks drop to
            // cooler pools. Only tint the bed, never displace the waterline.
            float reach=smoothstep(1.,7.,shore)*(1.-smoothstep(19.,34.,shore));
            float bed=.64*shelfNoise+.24*reef+.12*tussock;
            float pool=smoothstep(.45,.77,bed+.14*stoneBank);
            float bar=1.-smoothstep(2.,8.,abs(shore-9.+13.*(bed-.5)));
            sea=mix(sea,vec3(.028,.175,.211),reach*pool*.59);
            sea+=vec3(.124,.101,.044)*reach*(1.-pool)*(.66*bar+.39*(1.-bed));
          }
          sea*=1.0+(waves.b+crossing.b-1.0)*.035;
          sea+=vec3(.10,.15,.13)*caustic*.22+vec3(.03,.05,.06)*(wRipple.y*.5+.5)*.08*(.4+d);
        }
        if(vWaterData.x>.5&&vFishData.z>.5&&showResourceScenery>.5){
          float phase=fract(sin(dot(vFishData.xy,vec2(.13,.17)))*43758.5)*6.283;
          vec2 local=vGround.xz-vFishData.xy-vec2(sin(waterTime*.30+phase)*1.2,cos(waterTime*.23+phase)*.8);
          float ripple=sin(length(local*vec2(.8,1.2))*.79-waterTime*.85+phase);
          float wake=smoothstep(.91,1.0,ripple)*exp(-length(local)*.058)*.14;
          sea+=vec3(.5,.65,.65)*wake;
        }
        // Beyond the last coastal tint the sea completely covers the bed.
        if(shore>12.){
          diffuseColor.rgb=sea*vSurfaceLight;
        }else{
          vec2 coastalUV=waterCoordinates(waterWorld,1.0/68.0,2.0);
          vec3 shoreSand=terrainSample(3.0,coastalUV);
          vec3 drySand=shoreSand*.86;
          drySand=mix(drySand,terrainSample(2.0,coastalUV)*.8,clamp(vSurfaceB.z,0.0,.75));
          vec3 wetSand=mix(drySand*.60,shallow,.28);
          vec3 beach=mix(drySand,wetSand,smoothstep(-2.5,2.5,shore));
          if(fxHi>.5&&abs(shore)<10.){
            float rockBank=smoothstep(.48,.78,waterNoise(waterWorld,.026,vec2(7.))+vSurfaceA.z*.67);
            float pebbles=waterNoise(waterWorld,.46,vec2(12.3));
            beach=mix(beach,vec3(.285,.254,.193)*(.68+.69*pebbles),rockBank*.76);
            sea+=vec3(.21,.27,.23)*rockBank*smoothstep(.51,.76,pebbles)*(1.-smoothstep(2.,8.,abs(shore)));
          }
          vec3 shingle=mix(vec3(.123,.128,.119),vec3(.39,.337,.255),tussock);
          shingle*=.78+.37*drift+.26*smoothstep(-1.,5.,vGround.y);
          beach=mix(beach,shingle,crag);
          sea=mix(sea,sea*vec3(.54,.72,.78),crag*(1.-smoothstep(1.,12.,shore)));
          if(sculpt>.5){
            float grain=waterNoise(waterWorld,.16,vec2(3.1))*.6+waterNoise(waterWorld,.34,vec2(-1.3))*.4;
            float sharedBank=mix(hardShore,shore,coastContinuity*.69);
            float upland=smoothstep(-24.0-coastContinuity*3.0,-4.0,sharedBank+(grain-.50)*3.4);
            // Sand spreads out on sheltered strands, while the grassy lip of a
            // cliff runs almost to the break. Dark shingle meets the surf.
            float tundraCoast=smoothstep(.48,.96,vSurfaceDetail.w);
            float strand=mix(23.,10.,max(stoneBank,.65*tundraCoast))+(drift-.5)*7.;
            upland=mix(upland,smoothstep(-strand,-1.,sharedBank+(grain-.5)*2.),.46+.42*stoneBank);
            // The terrain weights underneath are different on opposite
            // banks of a mesh seam. Let the continuous sediment cover it.
            upland=max(upland,1.-smoothstep(0.,7.,-hardShore));
            float steep=1.0-smoothstep(.54,.93,terrainNormal.y);
            vec3 sand=shoreSand*(.84+.14*grain);
            sand=mix(sand,vec3(.81,.675,.395),.24);
            vec3 pebbles=mix(vec3(.26,.26,.21),vec3(.47,.41,.31),grain);
            sand=mix(sand,pebbles,steep*.65);
            sand=mix(sand,sand*vec3(.68,.76,.75),smoothstep(-10.8,.9,shore));
            sand=mix(sand,shingle*(.64+.71*grain),crag);
            sand=mix(sand,mix(vec3(.157,.147,.127),vec3(.57,.62,.645),grain),.88*tundraCoast);
            if(fxHi>.5){
              float strandSand=(1.-steep)*(1.-crag)*(1.-tundraCoast);
              float tide=shore+2.3*(grain-.5)+1.7*(tussock-.5);
              float damp=smoothstep(-6.8,-3.6,tide);
              float crest=1.-smoothstep(.4,3.6,abs(tide+7.2));
              sand*=1.+strandSand*(vec3(.19,.16,.105)*crest-vec3(.094,.11,.09)*damp);
            }
            float cliff=smoothstep(.15,.82,inclination+.29*(tussock-.5))*smoothstep(.5,5.5,vGround.y);
            // A low saddle between two coastal plots is not a tongue of wet stone.
            float shingleBand=crag*(1.-smoothstep(1.,10.,-sharedBank))*(1.-smoothstep(.4,4.,vGround.y));
            upland=max(upland,max(cliff*stoneBank,shingleBand));
            if(fxHi>.5&&(cliff>.0||steep>.0)){
              // Project the stone onto the wall too. A plan-view texture
              // stretches into horizontal ribbons on a nearly vertical face.
              float relief=waterNoise(waterWorld,.13,vec2(vGround.y*.16,51.));
              float notch=waterNoise(waterWorld,.253,vec2(51.,vGround.y*.24));
              vec2 wall=waterCoordinates(waterWorld,.027,2.);
              wall.x+=wall.y*.76;
              wall.y=.028*vGround.y+.12*relief+.24*drift;
              vec3 chips=terrainSample(2.,wall);
              float strata=1.-smoothstep(.015,.125,abs(.61*relief+.39*notch-.43));
              vec3 limestone=mix(vec3(.246,.206,.169),vec3(.89,.813,.616),grain*.61+drift*.39);
              limestone*=.76+.33*notch+.29*relief-.19*strata-.22*smoothstep(.65,.85,tussock);
              // Irregular bedding, vertical joints and a dark tide mark at the foot.
              float beds=vGround.y*.43+1.36*relief+.71*notch+.6*drift+grain*.45;
              float split=smoothstep(.31,.49,abs(fract(beds)-.5));
              float crack=smoothstep(.38,.50,abs(fract(wall.x*15.+notch*.49+relief*.28+grain*.36)-.5));
              vec3 basalt=mix(vec3(.195,.176,.157),vec3(.61,.545,.45),.32+.68*grain);
              basalt*=.7+.51*notch+.25*relief-.32*split*notch-.46*crack*grain;
              basalt+=vec3(.09,.074,.051)*smoothstep(.75,.96,fract(beds))*(1.-crack);
              vec3 rockFace=mix(limestone,basalt,.78*stoneBank+.15*drift);
              float salt=smoothstep(.6,4.6,vGround.y+1.6*relief+notch-.9);
              rockFace*=mix(vec3(.40,.46,.48),vec3(.98,.95,.89),salt);
              rockFace=mix(rockFace,rockFace*vec3(.74,.9,1.09),.68*tundraCoast);
              float seam=1.-smoothstep(.03,.21,abs(.6*relief+.4*grain-.47));
              sand=mix(sand,rockFace*(.61+1.36*chips)*(1.08-.27*seam),cliff);
              upland=max(upland,cliff*(1.-smoothstep(14.,28.,-shore)));
              sea+=vec3(.13,.19,.18)*smoothstep(.6,.85,notch)*steep*(1.-smoothstep(1.,8.,shore));
            }
            sand+=fxHi*vec3(.11,.076,.036)*(1.-steep)*smoothstep(.35,.81,grain);
            // Contact at the foot of the bank, warm upper lip and broken
            // shallow-water rock beds. Reuse the world-locked beach noise.
            float shelfEdge=shore+(grain-.5)*3.2+(tussock-.5)*2.3;
            float skirt=(1.-smoothstep(.5,5.6,abs(shelfEdge+1.4)))*(.55+.45*crag);
            float rimLight=smoothstep(1.7,4.,vGround.y)*(1.-smoothstep(5.,13.,vGround.y));
            float rubble=smoothstep(.48,.69,grain*.66+tussock*.34)*(.26+.74*stoneBank);
            sand*=1.-skirt*vec3(.22,.18,.14)+rimLight*vec3(.12,.09,.049);
            // Carry submerged grains past the surf. Rock drops off faster
            // than a sandbar, but both meet open water before the fast path.
            float shoal=1.-smoothstep(-1.,mix(12.,7.,crag),shore);
            vec3 bottom=mix(sand*vec3(.53,.71,.69),vec3(.098,.272,.234),.55);
            sea=mix(sea,bottom,shoal*(.5+.15*rubble));
            sea*=1.-shoal*(vec3(.16,.12,.09)*rubble+vec3(.12,.09,.06)*skirt);
            diffuseColor.rgb=mix(mix(diffuseColor.rgb,sand*vSurfaceLight,upland),sea*vSurfaceLight,1.-coastalLandMask);
          }else if(fxOn<.5&&softCoast>.5){
            // Flat mode reuses the same rounded edge without the surf pass.
            float beachCover=smoothstep(-16.,-2.,shore);
            vec3 bank=mix(diffuseColor.rgb,beach*vSurfaceLight,beachCover);
            diffuseColor.rgb=mix(bank,sea*vSurfaceLight,1.-coastalLandMask);
          }else if(vWaterData.x>.5)diffuseColor.rgb=mix(beach,sea,smoothstep(1.2,7.5,shore))*vSurfaceLight;
          else{
            diffuseColor.rgb=mix(diffuseColor.rgb,beach*vSurfaceLight,smoothstep(-14.0,-4.0,shore));
            // the perturbed waterline may reach a little inland, so the coast is not a hex outline
            if(fxOn>.5)diffuseColor.rgb=mix(diffuseColor.rgb,mix(beach,sea,smoothstep(1.2,7.5,shore))*vSurfaceLight,smoothstep(.4,2.2,shore));
          }
        }
        wMask=fxOn*smoothstep(1.5,6.0,shore)*(vWaterData.x>.5?1.0:smoothstep(.4,2.2,shore));
        if(sculpt>.5)wMask=1.0-coastalLandMask;
        if(fxOn>.5&&shore<31.&&shore>-10.){
          // Surf: each stretch of coast has its own phase and strength (world noise), so waves never arrive in unison.
          float ph=waterNoise(waterWorld,.011,vec2(3.1))*6.2832+waterNoise(waterWorld,.037,vec2(0.0))*1.6,strength=.55+.45*waterNoise(waterWorld,.019,vec2(8.3));
          float cyc=fract(waterTime/7.5+ph/6.2832),reach=mix(2.4,4.0,fxHi)*strength,run=pow(sin(cyc*3.14159),.85)*reach;
          float edge=shore+run*(1.-.84*crag)-crag*.72,advancing=.5+.5*sin(cyc*6.2831853),land=coastalLandMask;
          // a thin film of water runs up the sand and slides back
          float filmA=land*(1.-crag)*smoothstep(-.2,1.4,edge)*(1.0-smoothstep(1.2,6.0,shore))*.5;
          diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.13,.33,.30)*vSurfaceLight,filmA);
          // backwash leaves darker wet sand that dries through the cycle
          float wet=land*(1.-crag)*smoothstep(-reach-1.2,-reach*.35,shore)*(1.0-smoothstep(-.2,1.0,edge))*(.13+.08*advancing);
          diffuseColor.rgb*=1.0-wet;
          // breaking lip at the moving waterline: full while running up, thinner on the way back, broken by noise
          float fN=waterNoise(waterWorld,.32,vec2(waterTime*.18,-waterTime*.11))*.6+waterNoise(waterWorld,.85,vec2(-waterTime*.07))*.4;
          float rim=edge*mix(.86,.62,advancing)*(1.-.19*crag);
          float lip=exp(-rim*rim)*mix(.5,1.0,advancing)*smoothstep(.24,.65,fN);
          // foam lace lingering in the shallows after each break
          float lace=(1.0-land)*smoothstep(.2,1.2,shore)*(1.0-smoothstep(1.5,6.5,shore))*smoothstep(.52,.80,fN)*(.42+.58*advancing);
          // incoming swell lines travel shoreward (high quality only)
          float swell=fxHi*(1.0-land)*pow(.5+.5*sin(6.2832*(shore/12.0+waterTime*.115)+ph),8.0)*smoothstep(3.0,6.0,shore)*(1.0-smoothstep(10.0,30.0,shore))*smoothstep(.35,.7,waves.r*.6+crossing.g*.4);
          float breaker=smoothstep(.48,.86,fN)*exp(-abs(shore-5.6+run+tussock*2.1)*.67);
          diffuseColor.rgb+=vec3(.71,.82,.77)*(lip*(.43+.21*crag)+lace*(.27+.24*crag)+swell*.14+fxHi*breaker*(.28+.16*crag))*strength*vSurfaceLight;
        }else if(fxOn<.5){
          float foam=exp(-pow((shore-5.5-sin(waterTime*.6)*.35)*1.3,2.0))*smoothstep(.35,.75,waves.r)*.025;
          diffuseColor.rgb+=vec3(.6,.65,.60)*foam*vSurfaceLight;
        }
      }

      if(vStorm.z>.5&&vWaterData.x<.5&&wMask<.1){
        diffuseColor.rgb=stormSoil(diffuseColor.rgb,vGround.xz,vStorm,tussock,smoothstep(.54,.98,terrainNormal.y));
      }
      if(skyState.z>.005||meadowFx.y>.005){
        // Broken fair-weather shade travels more slowly than the grass.
        float shade=waterNoise(vGround.xz,.006,vec2(-skyTime*.052,-skyTime*.019));
        float cloud=smoothstep(.38,.82,shade+.17*(drift-.5)+.05*(tussock-.5));
        diffuseColor.rgb*=1.-meadowFx.y*cloud*vec3(.25,.16,.045);
        diffuseColor.rgb*=1.-.33*skyState.z*smoothstep(.24,.74,shade+.17*tussock);
        diffuseColor.rgb*=1.-max(skyState.w,0.)*.098;
        diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.63,.73,.84)*vSurfaceLight,
          max(-skyState.w,0.)*.23*(1.-wMask)*smoothstep(.52,.94,terrainNormal.y)*tussock);
      }
    `);
    shader.fragmentShader=shader.fragmentShader.replace('#include <roughnessmap_fragment>',`#include <roughnessmap_fragment>
      roughnessFactor=mix(min(1.,roughnessFactor+soilRoughness-.17*max(skyState.w,0.)),mix(.84,.72,step(1.5,waterFx)),wMask);
    `).replace('#include <normal_fragment_maps>',`#include <normal_fragment_maps>
      vec3 soilDelta=mat3(viewMatrix)*vec3(soilSlope.x,0.,soilSlope.y);
      normal=normalize(normal+(soilDelta-normal*dot(normal,soilDelta))*(1.-wMask));
      if(wMask>0.0){normal=mix(normal,viewMatrix[1].xyz,crag*wMask);normal=normalize(normal+(viewMatrix*vec4(wRipple.x*.13,0.0,wRipple.y*.13,0.0)).xyz*wMask);}
    `);
    shader.fragmentShader=shader.fragmentShader.replace('#include <opaque_fragment>',`
      float bounce=max(rocky,crag*1.65)*(1.-smoothstep(.3,.91,terrainNormal.y))*(1.-wMask);
      // Reflected skylight keeps the seaward face readable in deep shadow.
      outgoingLight+=crag*inclination*(1.-wMask)*vSurfaceLight*vec3(.047,.052,.057)
        *(.59+.76*tussock)*(1.-skyState.y*.75);
      outgoingLight+=magma+diffuseColor.rgb*bounce*vec3(.16,.19,.245)*(1.-skyState.y*.78);
      if(wMask>.01&&waterFx>1.5&&skyState.x>.001){
        float trail=sin(waterCoordinates(vGround.xz,.014,6.2831853).x+.003*vGround.z+1.6);
        float flash=smoothstep(.06,.47,wRipple.x+.46*wRipple.y);
        outgoingLight+=vec3(1.,.35,.085)*skyState.x*wMask*flash*(.06+.53*pow(.5+.5*trail,6.))*(1.-.8*skyState.z);
      }
      if(wMask>.01&&portCount>0){
        float gleam=0.;
        for(int i=0;i<8;i++){
          if(i>=portCount)break;
          vec2 delta=vGround.xz-portLights[i].xy;
          if(softCoastWrap.y>0.)delta.x-=round(delta.x/softCoastWrap.y)*softCoastWrap.y;
          if(delta.y<0.||delta.y>117.||abs(delta.x)>38.)continue;
          float ray=(delta.x+19.*wRipple.x+3.8*sin(delta.y*2.3+waterTime))/(4.8+.115*delta.y);
          gleam+=portLights[i].z*exp(-ray*ray)*(1.-smoothstep(26.,117.,delta.y));
        }
        outgoingLight+=vec3(1.,.49,.11)*wMask*gleam*(skyState.x*.34+skyState.y)
          *(.076+.86*smoothstep(.04,.38,wRipple.y+.46*wRipple.x));
      }
      #include <opaque_fragment>`);
    if(bake){
      shader.fragmentShader='uniform sampler2D bakedLightMap;uniform vec4 bakedLightBounds;uniform float bakedShadowStrength;uniform float bakedLightPeriod;uniform sampler2D projectedShadowMap;uniform float projectedShadowEnabled;\n'+shader.fragmentShader;
      shader.fragmentShader=shader.fragmentShader.replace('#include <lights_fragment_end>',`#include <lights_fragment_end>
        vec2 lightPosition=vGround.xz;
        if(bakedLightPeriod>0.0){
          float center=bakedLightBounds.x+bakedLightBounds.z*.5;
          lightPosition.x+=floor((center-lightPosition.x)/bakedLightPeriod+.5)*bakedLightPeriod;
        }
        vec2 lightUV=(lightPosition-bakedLightBounds.xy)/bakedLightBounds.zw;

        float landMask=coastalLandMask;
        vec4 bakedFull=texture2D(bakedLightMap,clamp(lightUV,0.0,1.0));vec2 groundShade=bakedFull.rg;
        float macro=(bakedFull.b-.5)*2.0,relief=(bakedFull.a-.5)*2.0;
        reflectedLight.indirectDiffuse*=(1.0-groundShade.r*.68*landMask)*(1.0+macro*.14*landMask)*(1.0+min(relief,0.0)*mix(.43,.21,rocky)*landMask);
        reflectedLight.directDiffuse*=(1.0+macro*.1*landMask)*clamp(1.0+relief*(relief>0.0?.30:.71)*landMask,.19,1.35);
        reflectedLight.directDiffuse*=1.0-groundShade.g*bakedShadowStrength*landMask;
        if(projectedShadowEnabled>.5){
          float structureShade=texture2D(projectedShadowMap,clamp(lightUV,0.0,1.0)).r*landMask;
          reflectedLight.directDiffuse*=1.0-structureShade*.98;
          reflectedLight.indirectDiffuse*=1.0-structureShade*.73;
        }
      `);
    }
    if(material.userData.fxWater===0)shader.fragmentShader=shader.fragmentShader.replace('uniform float waterFx;','const float waterFx=0.;');
  };return material;
}

// The terrain triangles have three families of parallel edges. Cut only
// where one crosses the ribbon, carrying the flow and bank fade through
// the cut. Sampling just the two banks can bury the middle under a ridge.
function splitRibbon(poly,steps,emit,axis=0){
  for(;axis<3;axis++){
    let lo=Infinity,hi=-Infinity;
    for(const p of poly){lo=Math.min(lo,p[axis]);hi=Math.max(hi,p[axis]);}
    const cut=(Math.floor(lo*steps+.00001)+1)/steps;
    if(cut>=hi-.00001)continue;
    const left=[],right=[];
    let prev=poly.at(-1);
    for(const p of poly){
      const a=prev[axis]-cut,b=p[axis]-cut;
      if(a*b<0){
        const t=a/(a-b),hit=prev.map((v,j)=>v+(p[j]-v)*t);
        left.push(hit);right.push(hit);
      }
      if(b<=0)left.push(p);
      if(b>=0)right.push(p);
      prev=p;
    }
    splitRibbon(left,steps,emit,axis+1);
    splitRibbon(right,steps,emit,axis);
    return;
  }
  emit(poly);
}

export function drapeRiver(mesh,renderer,radius){
  // Retain the unfitted strip on the source chunk, never on wrapped copies.
  // A new foundation can change the subdivision count without moving a river.
  const source=mesh.riverStrip??=mesh.geometry;
  const {position,uv,surfaceOffset,riverStyle}=source.attributes;
  const out=[],flow=[],offsets=[],style=[];
  const point=i=>{
    const x=position.getX(i),z=position.getZ(i);
    const u=(x-75)/(radius*Math.sqrt(3)*.5),v=(z-90)/radius+u*.5;
    return [u,v,v-u,x,z,uv.getX(i),uv.getY(i),surfaceOffset.getX(i),
      riverStyle.getX(i),riverStyle.getY(i),riverStyle.getZ(i),riverStyle.getW(i)];
  };
  const sector=poly=>{
    let x=0,z=0;
    for(const p of poly){x+=p[3];z+=p[4];}
    const tile=renderer.tileAtWorld(x/poly.length,z/poly.length);
    if(!tile||tile.hidden)return;
    const emit=face=>{
      for(const p of face)p[12]=renderer.surfaceHeightOn(tile,p[3],p[4])+p[7];
      for(let i=2;i<face.length;i++)for(const p of [face[0],face[i-1],face[i]]){
        out.push(p[3],p[12],p[4]);flow.push(p[5],p[6]);offsets.push(p[7]);style.push(p[8],p[9],p[10],p[11]);
      }
    };
    const steps=reliefSteps(renderer.reliefProfiles.get(tile.id));
    if(steps===1)emit(poly);else splitRibbon(poly,steps,emit);
  };
  for(let i=0;i<position.count;i+=3)splitRibbon([point(i),point(i+1),point(i+2)],1,sector);
  if(mesh.geometry!==source)mesh.geometry.dispose();
  const g=mesh.geometry=new THREE.BufferGeometry();
  g.setAttribute('position',new THREE.Float32BufferAttribute(out,3));
  g.setAttribute('uv',new THREE.Float32BufferAttribute(flow,2));
  g.setAttribute('riverStyle',new THREE.Float32BufferAttribute(style,4));
  g.setAttribute('surfaceOffset',new THREE.Float32BufferAttribute(offsets,1));
  g.computeBoundingBox();g.computeBoundingSphere();
}

export function waterways(segments,heightAt,waterTexture,{mouthAt=()=>false,contact=null,outlet=null,sky,onReach}={}){
  const points=new Map(),edges=[],sourceIndices=[],neighbors=new Map(),seen=new Set(),positions=[],uvs=[],offsets=[],styles=[];
  const key=(x,z)=>Math.round(x*100)+','+Math.round(z*100);
  for(let i=0;i<segments.length;i+=6){
    const a=key(segments[i],segments[i+2]),b=key(segments[i+3],segments[i+5]),pair=[a,b].sort().join('|');if(a===b||seen.has(pair))continue;seen.add(pair);
    points.set(a,new THREE.Vector3(segments[i],segments[i+1],segments[i+2]));points.set(b,new THREE.Vector3(segments[i+3],segments[i+4],segments[i+5]));
    const id=edges.length;edges.push([a,b]);sourceIndices.push(i/6);for(const p of [a,b]){if(!neighbors.has(p))neighbors.set(p,[]);neighbors.get(p).push(id);}
  }
  // Artwork-only downstream distance. Visible topology remains authoritative;
  // isolated/fog-clipped reaches choose their lower end without revealing unseen tiles.
  const mouths=new Set([...points].filter(([,p])=>mouthAt(p.x,p.z)).map(([id])=>id));
  const queue=[...mouths],downstream=new Map(queue.map(id=>[id,0]));
  for(let i=0;i<queue.length;i++){
    const at=queue[i];
    for(const edge of neighbors.get(at)){
      const next=edges[edge].find(id=>id!==at);
      if(!downstream.has(next)){downstream.set(next,downstream.get(at)+1);queue.push(next);}
    }
  }
  // Accumulate only visible tributaries. Each edge drains into a strictly
  // lower distance, so loops and two outlets cannot feed one another.
  const volume=new Map();
  for(let j=queue.length-1;j>=0;j--){
    const id=queue[j],lower=neighbors.get(id).map(e=>edges[e].find(k=>k!==id))
      .filter(k=>downstream.get(k)<downstream.get(id));
    for(const k of lower)volume.set(k,(volume.get(k)||0)+(1+(volume.get(id)||0))/lower.length);
  }
  const used=new Set();let chains=0,headwaters=0;
  const clamp=(v,lo,hi)=>Math.max(lo,Math.min(hi,v));
  const ease=(a,b,v)=>{const t=clamp((v-a)/(b-a),0,1);return t*t*(3-2*t);};
  const vertex=(x,z,u,v,mouth,terminal=1,offset=.28,pool=0,turn=0)=>{positions.push(x,heightAt(x,z)+offset,z);uvs.push(u,v);styles.push(mouth,terminal,pool,turn);offsets.push(offset);};
  for(let edge=0;edge<edges.length;edge++){
    if(used.has(edge))continue;let [a,b]=edges[edge];const chain=[a,b];used.add(edge);
    for(const front of [true,false]){let end=front?a:b;while(neighbors.get(end)?.length===2){const next=neighbors.get(end).find(i=>!used.has(i));if(next===undefined)break;used.add(next);end=edges[next].find(p=>p!==end);if(front)chain.unshift(end);else chain.push(end);}}
    const score=id=>downstream.get(id)??points.get(id).y;
    if(score(chain[0])<score(chain.at(-1)))chain.reverse();
    const start=chain[0],end=chain.at(-1),startWet=mouths.has(start),endWet=mouths.has(end);
    const startTip=!startWet&&neighbors.get(start).length===1,endTip=!endWet&&neighbors.get(end).length===1;
    const feed=id=>Math.min(1,Math.max(0,neighbors.get(id).length-2));
    headwaters+=Number(startTip)+Number(endTip);
    chains++;
    const controls=chain.map((k,i)=>{
      const p=points.get(k);
      if(!i||i===chain.length-1)return p;
      // Relax consecutive sixty-degree bends without moving a confluence,
      // mouth or source. The bridge and reed index samples this very curve.
      const prev=points.get(chain[i-1]),next=points.get(chain[i+1]);
      const bend=.218+.089*Math.sin(p.z*.034+p.x*.045)+.049*Math.sin(p.x*.077-p.z*.018);
      const radius=Math.hypot(next.x-prev.x,next.z-prev.z)||1;
      const drift=Math.min(1,Math.hypot(prev.x+next.x-2*p.x,prev.z+next.z-2*p.z)/24)*
        (1.86*Math.sin(p.x*.037+p.z*.028)+.95*Math.cos(p.z*.073-p.x*.051));
      return new THREE.Vector3(p.x+(prev.x+next.x-2*p.x)*bend-(next.z-prev.z)*drift/radius,p.y,
        p.z+(prev.z+next.z-2*p.z)*bend+(next.x-prev.x)*drift/radius);
    });
    if(outlet)for(const id of [start,end]){
      if(!mouths.has(id)||neighbors.get(id).length!==1)continue;
      const p=points.get(id),tip=outlet(p.x,p.z);
      if(tip)controls[id===start?'unshift':'push'](new THREE.Vector3(tip.x,0,tip.z));
    }
    const curve=new THREE.CatmullRomCurve3(controls,false,'centripetal'),samples=curve.getPoints(Math.max(8,controls.length*10));
    onReach?.(sourceIndices[edge],samples);
    let distance=0;const lengths=samples.map((p,i)=>{if(i)distance+=Math.hypot(p.x-samples[i-1].x,p.z-samples[i-1].z);return distance;});
    const sections=samples.map((p,i)=>{
      const d=lengths[i],back=distance-d,previous=samples[Math.max(0,i-1)],next=samples[Math.min(samples.length-1,i+1)];
      const dx=next.x-previous.x,dz=next.z-previous.z,length=Math.hypot(dx,dz)||1;
      const mouth=Math.max(startWet?1-ease(0,30,d):0,endWet?1-ease(0,30,back):0);
      const tip=Math.min(startTip?ease(0,15,d):1,endTip?ease(0,15,back):1);
      const confluence=Math.max(feed(start)*(1-ease(0,42,d)),feed(end)*(1-ease(0,42,back)));
      const a=samples[Math.max(0,i-4)],b=samples[Math.min(samples.length-1,i+4)];
      const turn=clamp(((p.x-a.x)*(b.z-p.z)-(p.z-a.z)*(b.x-p.x))/58,-1,1);
      const basin=Math.min(1,Math.sqrt(((volume.get(start)||0)+d/35)/17));
      const width=3.79+2.43*basin+.69*Math.sin(p.x*.047+p.z*.028)+.42*Math.sin(p.z*.095-p.x*.011);
      const halfWidth=Math.min(10.6,(width+.64*Math.abs(turn)+mouth*5.6+confluence*1.16)*(.16+.84*tip));
      const join=Math.max(feed(start)*(1-ease(4,13,d)),feed(end)*(1-ease(4,13,back)));
      return {x:p.x,z:p.z,nx:-dz/length*halfWidth,nz:dx/length*halfWidth,d,mouth,turn,join,terminal:(.10+.90*tip)*(1-mouth)};
    });
    for(let i=1;i<sections.length;i++){
      const p=sections[i-1],q=sections[i];contact?.add(p,q);
      for(const [s,side]of [[p,1],[p,-1],[q,1],[q,1],[p,-1],[q,-1]])
        vertex(s.x+s.nx*side,s.z+s.nz*side,side,s.d,s.mouth,s.terminal,.28,-s.join,s.turn);
    }
  }
  // A feathered confluence pool closes the fan without separate caps at headwaters.
  for(const [id,near]of neighbors){
    if(near.length<3)continue;
    const p=points.get(id),radius=5.65,mouth=mouths.has(id)?1:0,alpha=mouth?.18:1;
    for(let j=0;j<20;j++){const a=j*Math.PI/10,b=(j+1)*Math.PI/10;vertex(p.x,p.z,0,0,mouth,alpha,.30,1);vertex(p.x+Math.cos(a)*radius,p.z+Math.sin(a)*radius,1,0,mouth,alpha,.30,1);vertex(p.x+Math.cos(b)*radius,p.z+Math.sin(b)*radius,1,0,mouth,alpha,.30,1);}
  }
  const geometry=new THREE.BufferGeometry();geometry.setAttribute('position',new THREE.Float32BufferAttribute(positions,3));geometry.setAttribute('uv',new THREE.Float32BufferAttribute(uvs,2));geometry.setAttribute('surfaceOffset',new THREE.Float32BufferAttribute(offsets,1));geometry.setAttribute('riverStyle',new THREE.Float32BufferAttribute(styles,4));
  const material=new THREE.ShaderMaterial({transparent:true,side:THREE.DoubleSide,forceSinglePass:true,depthWrite:false,uniforms:{time:{value:0},waterNormal:{value:waterTexture},waterFx:{value:2},skyState:sky??{value:new THREE.Vector4()}},vertexShader:`
    attribute vec4 riverStyle;varying vec2 vRiver;varying vec2 vWorld;varying vec4 vStyle;
    void main(){vRiver=uv;vWorld=position.xz;vStyle=riverStyle;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.0);}`,fragmentShader:`
    uniform float time;uniform sampler2D waterNormal;uniform float waterFx;uniform vec4 skyState;varying vec2 vRiver;varying vec2 vWorld;varying vec4 vStyle;
    void main(){
      // Broken gravel/silt banks, dark wet lip and shallow shelf. Keep edge
      // detail locked to terrain, while only the inner water moves downstream.
      float bankGrain=sin(vWorld.x*1.36+sin(vWorld.y*.87))*sin(vWorld.y*1.52+vWorld.x*.58);
      float bankWave=sin(vWorld.x*.41+vWorld.y*.27)*sin(vWorld.y*.39-vWorld.x*.17);
      // The inside of a bend silts up. On the outer bank the deep current
      // cuts tight against the earth. Negative Z fades the seams at forks.
      float pool=max(0.,vStyle.z),join=max(0.,-vStyle.z);
      float bar=smoothstep(.03,.57,vRiver.x*vStyle.w+.08*bankWave);
      float edge=abs(vRiver.x+bankWave*.071)+bankWave*.049+bankGrain*.039;
      float bed=mix(1.-smoothstep(.60,.74,edge+.18*bar),1.,max(pool,join));
      float lane=vRiver.x+vStyle.w*.263-.104*bankWave;
      float deep=mix(1.-smoothstep(.07,.68,abs(lane)),.87,max(pool,join));
      float wet=smoothstep(.64,.74,edge)*(1.0-smoothstep(.76,.95,edge));
      vec3 gravel=mix(vec3(.127,.108,.061),vec3(.257,.206,.114),.50+.33*bankGrain+.12*bankWave);
      vec3 bank=mix(gravel*1.32,vec3(.098,.132,.052),wet*.56);
      bank=mix(bank,vec3(.47,.401,.26),smoothstep(.69,.92,bankGrain)*wet);
      bank=mix(bank,vec3(.461,.372,.197)*(.94+.29*bankGrain+.09*bankWave),bar*.94);
      float shade=sin(vWorld.x*.073+vWorld.y*.047)*cos(vWorld.y*.092-.06*vWorld.x);
      vec3 shelf=mix(vec3(.137,.301,.195),vec3(.108,.346,.296),vStyle.x);
      vec3 channel=mix(vec3(.019,.093,.082),vec3(.031,.207,.197),.49+.38*shade+.13*vStyle.x);
      vec3 water=mix(shelf,channel,deep)+vec3(.089,.074,.024)*bar;
      water=mix(water,vec3(.129,.311,.251),vStyle.x*(.37+.44*bankWave));
      if(waterFx>.5){
        vec3 flow=texture2D(waterNormal,vec2(vRiver.x*.78,(vRiver.y-time*4.3)/94.0)+vWorld*.002).rgb;
        float streak=flow.g-.5,laciness=flow.b;
        if(waterFx>1.5){
          vec3 ripple=texture2D(waterNormal,vec2(vRiver.x*1.35,(vRiver.y-time*2.1)/49.0)-vWorld*.003).rgb;
          streak=.64*streak+.36*(ripple.r-.5);laciness=.63*laciness+.37*ripple.g;
        }
        water+=vec3(.065,.108,.096)*streak*(1.0-pool);
        float glint=smoothstep(.57,.84,laciness)*smoothstep(.55,.82,flow.g)*(1.0-pool);
        float stream=sin(32.*lane+sin(vRiver.y*.32-time*1.6)+.13*vRiver.y);
        float flecks=smoothstep(.39,.79,sin(vRiver.y*.52-time*2.55+lane*3.)*.51+flow.g*.48);
        glint+=.81*smoothstep(.76,1.,stream)*flecks*deep*(1.-max(pool,join));
        water+=mix(vec3(.18,.221,.203),vec3(.47,.206,.065),skyState.x)*glint*(.36+.64*deep);
        float curl=smoothstep(.44,.73,edge)*(1.-smoothstep(.65,.77,edge));
        float gravelBar=smoothstep(.26,.88,bankWave+.26*bankGrain);
        water+=vec3(.19,.24,.19)*curl*(.34+gravelBar)*smoothstep(.43,.69,laciness)*(1.-max(pool,join));
        bank=mix(bank,vec3(.43,.36,.22),gravelBar*.43);
      }
      float outline=mix(1.-smoothstep(.71,1.,edge),1.-smoothstep(.47,1.,vRiver.x),pool);
      // Leave a translucent tongue of fresh water across the wet sand.
      float fan=clamp(vStyle.x,0.,1.);
      float plume=1.-smoothstep(.04,.99,fan+.22*edge*fan+.07*bankWave*fan);
      float opacity=mix(vStyle.y,plume,fan)*mix(1.-smoothstep(.02,.55,fan),1.,bed);
      water=mix(water,vec3(.096,.297,.28),smoothstep(.04,.86,fan)*.91);
      vec3 color=mix(bank,water,bed)*mix(vec3(1.),vec3(.84,.63,.54),skyState.x);
      color*=mix(vec3(1.),vec3(.21,.33,.57),skyState.y)*(1.-.21*skyState.z);
      gl_FragColor=vec4(color,outline*mix(.62+bar*.35,1.,bed)*opacity);
      #include <tonemapping_fragment>
      #include <colorspace_fragment>
    }`});
  const mesh=new THREE.Mesh(geometry,material);mesh.name='river-channel-and-banks';mesh.userData={segments:edges.length,chains,junctions:[...neighbors.values()].filter(a=>a.length>2).length,mouths:mouths.size,headwaters,width:6.8,widthRange:[3.8,8.3],banks:true,carved:true,normalTexture:true,animated:true};return mesh;
}

export class ContactPass{
  constructor(renderer){
    this.renderer=renderer;this.target=new THREE.WebGLRenderTarget(1,1,{depthBuffer:true});this.target.depthTexture=new THREE.DepthTexture(1,1,THREE.UnsignedIntType);
    this.scene=new THREE.Scene();this.camera=new THREE.OrthographicCamera(-1,1,1,-1,0,1);
    this.groundTarget=new THREE.WebGLRenderTarget(1,1,{depthBuffer:true});this.groundTarget.depthTexture=new THREE.DepthTexture(1,1,THREE.UnsignedIntType);
    this.groundDepthMaterial=new THREE.MeshBasicMaterial({colorWrite:false});
    this.groundCanvas=document.createElement('canvas');this.groundCanvas.width=this.groundCanvas.height=1;this.groundTexture=new THREE.CanvasTexture(this.groundCanvas);this.groundTexture.colorSpace=THREE.SRGBColorSpace;
    this.groundTexture.generateMipmaps=false;this.groundTexture.minFilter=THREE.LinearFilter;this.groundTexture.magFilter=THREE.LinearFilter;
    this.material=new THREE.ShaderMaterial({depthTest:false,depthWrite:false,uniforms:{colorMap:{value:this.target.texture},depthMap:{value:this.target.depthTexture},groundDepth:{value:this.groundTarget.depthTexture},groundMarks:{value:this.groundTexture},pixel:{value:new THREE.Vector2(1,1)},marksUvOrigin:{value:new THREE.Vector2(0,0)},marksUvScale:{value:new THREE.Vector2(1,1)},marksPan:{value:new THREE.Vector3()},moving:{value:0}},vertexShader:'varying vec2 vUv;void main(){vUv=uv;gl_Position=vec4(position.xy,0.,1.);}',fragmentShader:`
      uniform sampler2D colorMap;uniform sampler2D depthMap;uniform sampler2D groundDepth;uniform sampler2D groundMarks;uniform vec2 pixel;uniform vec2 marksUvOrigin;uniform vec2 marksUvScale;uniform vec3 marksPan;uniform float moving;varying vec2 vUv;
      uniform vec4 skyState;
      uniform float skyTime;
      float precipitation(vec2 point,float size,float speed,float snow){
        vec2 p=point/size;
        p.x+=p.y*mix(.31,.18,snow)+sin(skyTime*1.36+p.y*.73)*snow*.35;
        p.y+=skyTime*speed;
        vec2 cell=floor(p);
        vec3 h=fract(vec3(cell.xyx)*vec3(.1031,.103,.0973));
        h+=dot(h,h.yzx+33.33);
        vec2 uv=fract(p)-.24-.52*fract((h.xx+h.yz)*h.zy);
        float d=length(uv*mix(vec2(39.,4.2),vec2(18.),snow));
        return 1.-smoothstep(.18,1.,d);
      }
      void main(){vec4 color=texture2D(colorMap,vUv);float depth=texture2D(depthMap,vUv).x,occlusion=0.0;
        // Resolve fine geometry in approximate perceptual space. Linear
        // averaging makes bright roof trim grow into the darker windows.
        vec3 center=sqrt(color.rgb);
        vec3 nC=sqrt(texture2D(colorMap,vUv+vec2(0.0,pixel.y)).rgb);
        vec3 sC=sqrt(texture2D(colorMap,vUv-vec2(0.0,pixel.y)).rgb);
        vec3 eC=sqrt(texture2D(colorMap,vUv+vec2(pixel.x,0.0)).rgb);
        vec3 wC=sqrt(texture2D(colorMap,vUv-vec2(pixel.x,0.0)).rgb);
        const vec3 weights=vec3(.2126,.7152,.0722);
        vec4 contrast=abs(vec4(dot(nC,weights),dot(sC,weights),dot(eC,weights),dot(wC,weights))-dot(center,weights));
        vec2 axes=max(contrast.xz,contrast.yw);
        // Resolve jagged corners and isolated specks, never blur a whole
        // straight cornice. Sharpen mid-contrast luminance, not chroma.
        float peak=max(axes.x,axes.y);
        float corner=smoothstep(.043,.22,min(axes.x,axes.y));
        float speck=smoothstep(.056,.27,min(min(contrast.x,contrast.y),min(contrast.z,contrast.w)));
        // Small raised details already have material contrast. Ease the
        // second edge boost there, without softening the ground ink or HUD.
        float ground=texture2D(groundDepth,vUv).x;
        float relief=smoothstep(.000022,.000146,ground-depth);
        float resolve=smoothstep(.09,.29,peak)*(.054+.28*corner+.15*speck+
          relief*(.092+.117*corner+.069*speck));
        float sharpen=mix(.16,.09,relief)*smoothstep(.022,.068,peak)*(1.-smoothstep(.13,.32,peak))*(1.-corner);
        vec3 delta=(nC+sC+eC+wC)*.25-center;
        float fine=clamp(dot(delta,weights),-.038,.038);
        vec3 filtered=max(vec3(0.),center+resolve*delta-sharpen*fine);
        color.rgb=filtered*filtered;
        int taps=moving>.5?4:12;float ocScale=moving>.5?.042:.014;
        for(int i=0;i<12;i++){if(i>=taps)break;float angle=float(i)*2.399963;vec2 offset=vec2(cos(angle),sin(angle))*pixel*(2.0+float(i)*.55);float sampleDepth=texture2D(depthMap,vUv+offset).x;float delta=depth-sampleDepth;occlusion+=step(.00003,delta)*(1.0-smoothstep(.0003,.003,delta));}
        color.rgb*=1.0-occlusion*ocScale;
        // Reproject the ground ink at the actual terrain depth, including hills.
        // Near and far are 0.32 and 1.95 times the focal distance (updateCamera).
        float invZ=mix(1./.32,1./1.95,ground);
        vec2 originalUV=.5+(vUv-.5-marksPan.xy*invZ)/(1.+marksPan.z*invZ);
        vec2 mUv=marksUvOrigin+originalUV*marksUvScale;
        vec4 marks=(mUv.x>=0.0&&mUv.x<=1.0&&mUv.y>=0.0&&mUv.y<=1.0)?texture2D(groundMarks,mUv):vec4(0.0);
        // Ground ink cannot paint over a structure closer than the terrain.
        float lit=smoothstep(.45,1.,max(color.r,max(color.g,color.b)));
        color.rgb*=mix(vec3(1.),vec3(.72,.83,1.),skyState.y*(1.-lit));
        color.rgb+=vec3(.014,.026,.059)*skyState.y*(1.-lit);
        color.rgb+=vec3(.058,.072,.088)*skyState.z*.43;
        if(abs(skyState.w)>.001&&depth<1.){
          float snow=step(skyState.w,0.);
          vec2 pos=vUv*vec2(pixel.y/pixel.x,1.)*850.;
          float flakes=precipitation(pos,32.,mix(13.,1.45,snow),snow);
          flakes+=.57*precipitation(pos+173.,21.,mix(15.,1.67,snow),snow);
          color.rgb+=vec3(.69,.83,.94)*abs(skyState.w)*flakes*(.23+.35*snow);
        }
        float paving=1.-smoothstep(.11,.3,max(marks.r,marks.g)-marks.b);
        marks.rgb*=mix(vec3(1.),vec3(.46,.49,.62),skyState.y*paving);
        float ink=marks.a*step(ground-.000005,depth);
        color.rgb=mix(color.rgb,marks.rgb,ink);gl_FragColor=color;
        #include <tonemapping_fragment>
        // Grade the world in perceptual space. Keep tactical ink legible
        // and spare raised pieces most of the landscape chroma compression.
        vec3 g=sqrt(max(gl_FragColor.rgb,vec3(0.)));
        float luma=dot(g,weights);
        float vivid=smoothstep(.16,.61,max(g.r,max(g.g,g.b))-min(g.r,min(g.g,g.b)));
        g=mix(vec3(luma),g,1.-(.028+.124*vivid)*(1.-.46*relief));
        float day=1.-.83*skyState.y;
        g+=vec3(.026,.033,.046)*(1.-smoothstep(.03,.52,luma))*day;
        g-=vec3(.030,.032,.035)*smoothstep(.64,1.,luma);
        vec2 vc=vUv-.5;vc.x*=pixel.y/pixel.x;float vig=1.0-smoothstep(.38,.98,length(vc));
        g*=mix(.983,1.0,vig);
        gl_FragColor.rgb=clamp(mix(g*g,gl_FragColor.rgb,ink),0.0,1.0);
        #include <colorspace_fragment>
      }`});this.material.toneMapped=true;this.scene.add(new THREE.Mesh(new THREE.PlaneGeometry(2,2),this.material));
    this.material.uniforms.skyState={value:new THREE.Vector4(0,0,0,0)};
    this.material.uniforms.skyTime={value:0};
  }
  resize(width,height){this.target.setSize(width,height);this.groundTarget.setSize(width,height);this.material.uniforms.pixel.value.set(1/width,1/height);}
  // At a fixed camera the lit ground is independent of troop animation.
  // Reuse only its linear colour. The real relief still draws depth on every
  // frame, so moving actors, bridges, labels and pointer tests keep occluding.
  // Only the ground colour may be sampled at reduced resolution. Draw
  // terrain depth and all foreground silhouettes at the display resolution.
  renderWithTerrain(r,key,period,scale=1){
    const {camera,scene,gpu}=r;
    if(!this.groundColor){
      const tex=this.groundColor=new THREE.WebGLRenderTarget(1,1,{minFilter:THREE.LinearFilter,magFilter:THREE.LinearFilter});
      this.groundCopy=new THREE.ShaderMaterial({
        uniforms:{surface:{value:tex.texture},invViewport:{value:new THREE.Vector2()}},toneMapped:false,
        vertexShader:'void main(){gl_Position=projectionMatrix*(modelViewMatrix*vec4(position,1.));}',
        fragmentShader:`
          uniform sampler2D surface;
          uniform vec2 invViewport;
          void main(){
            gl_FragColor=texture2D(surface,gl_FragCoord.xy*invViewport);
          }`
      });
    }
    const meshes=this.groundMeshes??=[];
    meshes.length=0;
    const collect=group=>{
      if(group.visible)for(const mesh of group.children){
        if(mesh.visible&&mesh.material===r.groundMaterial)meshes.push(mesh);
      }
    };
    collect(r.terrainGroup);
    for(const group of r.worldCopies.values())if(group.visible)collect(group.children[0]);
    if(!meshes.length)return this.render(scene,camera);
    const target=this.groundColor,now=r.time;
    const w=Math.max(1,Math.round(this.target.width*scale)),h=Math.max(1,Math.round(this.target.height*scale));
    this.groundCopy.uniforms.invViewport.value.set(1/this.target.width,1/this.target.height);
    if(!period||key!==this.groundColorKey||now-this.groundColorTime>=period||now<this.groundColorTime||
       target.width!==w||target.height!==h){
      target.setSize(w,h);
      // Use a reserved camera layer for this pass only. Never cache buildings,
      // hidden contacts or silhouettes from the previous player's perspective.
      const mask=camera.layers.mask,shadow=gpu.shadowMap.needsUpdate;
      const auto=scene.matrixWorldAutoUpdate,sprites=r.worldSprites.group;
      const visible=sprites.visible,layer=30,sun=r.sun.layers.mask,sky=r.skylight.layers.mask;
      try{
        sprites.visible=false;scene.matrixWorldAutoUpdate=false;
        camera.layers.set(layer);r.sun.layers.enable(layer);r.skylight.layers.enable(layer);
        for(const mesh of meshes)mesh.layers.enable(layer);
        gpu.shadowMap.needsUpdate=false;
        gpu.setRenderTarget(target);gpu.render(scene,camera);
        this.groundColorKey=key;this.groundColorTime=now;
        this.groundPaints=(this.groundPaints||0)+1;
      }finally{
        for(const mesh of meshes)mesh.layers.disable(layer);
        camera.layers.mask=mask;r.sun.layers.mask=sun;r.skylight.layers.mask=sky;
        scene.matrixWorldAutoUpdate=auto;sprites.visible=visible;
        gpu.shadowMap.needsUpdate=shadow;gpu.setRenderTarget(null);
      }
    }else this.groundReuses=(this.groundReuses||0)+1;
    try{
      for(const mesh of meshes)mesh.material=this.groundCopy;
      return this.render(scene,camera);
    }finally{
      for(const mesh of meshes)mesh.material=r.groundMaterial;
      meshes.length=0;
    }
  }
  setGroundMarks(canvas){const size=canvas.width+':'+canvas.height;if(this.groundSize!==size){this.groundTexture.dispose();this.groundSize=size;}this.groundTexture.image=canvas;this.groundTexture.needsUpdate=true;}
  setGroundMarksTransform(ox,oy,sx,sy,x=0,y=0,depth=0){
    const u=this.material.uniforms;
    u.marksUvOrigin.value.set(ox,oy);u.marksUvScale.value.set(sx,sy);
    u.marksPan.value.set(x,y,depth);
  }
  setMoving(active){this.material.uniforms.moving.value=active?1:0;}
  ensurePickPipeline(){
    // Read one encoded pixel only when pointer picking reaches a world sprite.
    if(this.pickTarget)return;
    this.pickTarget=new THREE.WebGLRenderTarget(1,1,{depthBuffer:false});this.pickScene=new THREE.Scene();
    this.pickMaterial=new THREE.ShaderMaterial({depthTest:false,depthWrite:false,uniforms:{depth:{value:this.target.depthTexture},point:{value:new THREE.Vector2()}},vertexShader:'void main(){gl_Position=vec4(position.xy,0.,1.);}',fragmentShader:'uniform sampler2D depth;uniform vec2 point;void main(){float d=min(texture2D(depth,point).x,.9999999);vec3 v=fract(d*vec3(1.,255.,65025.));v-=v.yzz*vec3(1./255.,1./255.,0.);gl_FragColor=vec4(v,1.);}'});
    this.pickScene.add(new THREE.Mesh(new THREE.PlaneGeometry(2,2),this.pickMaterial));this.pickBytes=new Uint8Array(4);
  }
  decodePickBytes(b){return b[0]/255+b[1]/65025+b[2]/16581375;}
  depthAt(x,y){
    this.ensurePickPipeline();
    this.pickMaterial.uniforms.point.value.set(x,y);const target=this.renderer.getRenderTarget();
    try{this.renderer.setRenderTarget(this.pickTarget);this.renderer.render(this.pickScene,this.camera);this.renderer.readRenderTargetPixels(this.pickTarget,0,0,1,1,this.pickBytes);}finally{this.renderer.setRenderTarget(target);}
    return this.decodePickBytes(this.pickBytes);
  }
  requestDepthAt(x,y,frame,onReady){
    const qx=Math.round(x*4096),qy=Math.round(y*4096);
    if(this.asyncDepth&&this.asyncDepth.frame===frame&&this.asyncDepth.qx===qx&&this.asyncDepth.qy===qy)return this.asyncDepth.depth;
    if(typeof this.renderer.readRenderTargetPixelsAsync!=='function'){const d=this.depthAt(x,y);this.asyncDepth={frame,qx,qy,depth:d};return d;}
    if(!this.pickInFlight){
      this.ensurePickPipeline();
      this.pickAsyncBytes??=new Uint8Array(4);
      this.pickMaterial.uniforms.point.value.set(x,y);const target=this.renderer.getRenderTarget();
      try{
        this.renderer.setRenderTarget(this.pickTarget);this.renderer.render(this.pickScene,this.camera);
        this.pickInFlight=true;this.pickWaiter=onReady||null;
        this.renderer.readRenderTargetPixelsAsync(this.pickTarget,0,0,1,1,this.pickAsyncBytes).then(buf=>{
          this.pickInFlight=false;this.asyncDepth={frame,qx,qy,depth:this.decodePickBytes(buf)};
          const w=this.pickWaiter;this.pickWaiter=null;w?.();
        },()=>{this.pickInFlight=false;this.pickWaiter=null;});
      }finally{this.renderer.setRenderTarget(target);}
    }else if(onReady)this.pickWaiter=onReady;
    return undefined;
  }
  captureGround(scene,camera,groups){
    const visible=this._vis||(this._vis=[]);
    visible.length=groups.length;
    for(let i=0;i<groups.length;i++)visible[i]=groups[i].visible;
    const shadow=this.renderer.shadowMap.needsUpdate,override=scene.overrideMaterial,auto=scene.matrixWorldAutoUpdate;
    try{
      // Reuse the already updated terrain transforms. Traversing every
      // excluded actor and its skeleton again costs a full scene walk.
      scene.matrixWorldAutoUpdate=false;
      this.renderer.shadowMap.needsUpdate=false;
      for(const group of groups)group.visible=false;
      scene.overrideMaterial=this.groundDepthMaterial;
      this.renderer.setRenderTarget(this.groundTarget);
      this.renderer.render(scene,camera);
    }finally{
      for(let i=0;i<groups.length;i++)groups[i].visible=visible[i];
      scene.overrideMaterial=override;
      scene.matrixWorldAutoUpdate=auto;
      this.renderer.shadowMap.needsUpdate=shadow;
      this.renderer.setRenderTarget(null);
    }
  }
  present(){this.renderer.setRenderTarget(null);this.renderer.render(this.scene,this.camera);}
  render(scene,camera){this.renderer.setRenderTarget(this.target);this.renderer.render(scene,camera);const info={calls:this.renderer.info.render.calls,triangles:this.renderer.info.render.triangles};this.present();return info;}
}
