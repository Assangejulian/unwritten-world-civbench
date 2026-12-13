import {roundCoastEdges,narrowPassageField} from './coast-shaping.js';
import {MAP_SUN} from './map-surface-light.js';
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
export function pineGeometry(segments=10){
  const positions=[],colors=[],indices=[];
  const color=new THREE.Color();
  for(let tier=0;tier<4;tier++){
    const base=tier*.18+.08,radius=.47-tier*.09,height=.48-tier*.045,offset=positions.length/3;
    for(let ring=0;ring<2;ring++)for(let i=0;i<segments;i++){const angle=i*Math.PI*2/segments,r=ring?radius*.025:radius*(.82+rand(i+tier*11)*.25);positions.push(Math.cos(angle)*r,base+(ring?height:rand(i*19+tier)*.08),Math.sin(angle)*r);color.set(ring?'#8eaa52':'#477d34').multiplyScalar(.7+rand(i*17+tier)*.5);colors.push(color.r,color.g,color.b);}
    for(let i=0;i<segments;i++){const j=(i+1)%segments;indices.push(offset+i,offset+segments+i,offset+j,offset+j,offset+segments+i,offset+segments+j);}
  }
  const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(positions,3));g.setAttribute('color',new THREE.Float32BufferAttribute(colors,3));g.setIndex(indices);g.computeVertexNormals();return g;
}
export function leafGeometry(){
  const g=new THREE.IcosahedronGeometry(1,1),p=g.attributes.position,colors=[],color=new THREE.Color();
  for(let i=0;i<p.count;i++){const n=rand(i*31),scale=.88+n*.18;p.setXYZ(i,p.getX(i)*scale,p.getY(i)*scale,p.getZ(i)*scale);color.set(p.getY(i)>.1?'#86a444':'#426c32').multiplyScalar(.75+n*.3);colors.push(color.r,color.g,color.b);}g.setAttribute('color',new THREE.Float32BufferAttribute(colors,3));g.computeVertexNormals();return g;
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
  function indexEdges(chain){
    const bins=new Map();
    for(const edge of chain){
      const middle=(edge.ax+edge.bx)*.5,shift=period?canonical(middle)-middle:0;
      const nearSeam=period&&(Math.min(edge.ax,edge.bx)+shift<left+cellSize||Math.max(edge.ax,edge.bx)+shift>left+period-cellSize);
      const padding=nearSeam?cellSize:40;
      for(const delta of nearSeam?[-period,0,period]:[0]){
        const offset=shift+delta;
        // Preserve every candidate inside the field's full search radius at
        // the wrap. Interior bins retain their former small candidate apron.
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
  const hardBins=indexEdges(edges),softBins=indexEdges(roundCoastEdges(edges,period)),cache=new Map();
  function nearest(bins,x,z){
    let best=120*120,side=1;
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

const fishShader=`
  float fishShadow(vec2 point,vec2 center,float angle){
    float c=cos(angle),s=sin(angle);vec2 p=mat2(c,-s,s,c)*(point-center);
    float body=1.0-smoothstep(.85,1.12,length(p/vec2(3.5,1.1)));
    float tail=1.0-smoothstep(-.05,.3,max(abs(p.x+4.3)-1.4,abs(p.y)+.55*p.x+1.7));
    return max(body,tail*.85);
  }
`;
const biomeShader=`
  uniform sampler2D biomeAtlas;
  float terrainNoise(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}
  float terrainBlend(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.0-2.0*f);return mix(mix(terrainNoise(i),terrainNoise(i+vec2(1.,0.)),f.x),mix(terrainNoise(i+vec2(0.,1.)),terrainNoise(i+vec2(1.)),f.x),f.y);}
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
    p+=vec2(sin(vGround.z*.019+sin(vGround.x*.013)),cos(vGround.x*.017+sin(vGround.z*.011)))*.28;
    float patches=smoothstep(.20,.80,terrainBlend(vGround.xz/93.0+biome*7.0));
    vec3 flatSurface=mix(biomeCell(biome,0.0,p),biomeCell(biome,1.0,p+vec2(.37,.61)),patches);
    if(hill<.005)return flatSurface;
    vec3 slope=mix(biomeCell(biome,2.0,p),biomeCell(biome,3.0,p+vec2(.61,.29)),patches);
    return mix(flatSurface,slope,clamp(hill,0.0,1.0));
  }
`;
export function groundMaterial(texture,waterTexture,biomeTexture=null,surfaceLight=false){
  const material=new THREE.MeshStandardMaterial({vertexColors:true,roughness:.94});
  material.userData.mapSurfaceStrength={value:Number(surfaceLight)};
  material.userData.softCoast={value:0};
  material.userData.coastContinuity={value:1};
  material.userData.softCoastWrap={value:new THREE.Vector2(0,0)};
  material.customProgramCacheKey=()=> 'biome-hills-cached-ground-lighting-v15-periodic-water';
  material.onBeforeCompile=shader=>{
    shader.uniforms.terrainAtlas={value:texture};shader.uniforms.biomeAtlas={value:biomeTexture||texture};shader.uniforms.useBiomeAtlas={value:biomeTexture?1:0};shader.uniforms.waterNormal={value:waterTexture};shader.uniforms.waterTime={value:0};shader.uniforms.showResourceScenery={value:1};shader.uniforms.waterFx={value:material.userData.fxWater??2};shader.uniforms.blendFx={value:material.userData.fxBlend??2};material.userData.waterFx=shader.uniforms.waterFx;material.userData.blendFx=shader.uniforms.blendFx;material.userData.time=shader.uniforms.waterTime;material.userData.resources=shader.uniforms.showResourceScenery;
    shader.uniforms.mapSurfaceSun={value:new THREE.Vector3(...MAP_SUN).normalize()};
    shader.uniforms.mapSurfaceStrength=material.userData.mapSurfaceStrength;shader.uniforms.softCoast=material.userData.softCoast;shader.uniforms.coastContinuity=material.userData.coastContinuity;shader.uniforms.softCoastWrap=material.userData.softCoastWrap;
    const bake=material.userData.bakedLighting;
    if(bake){shader.uniforms.bakedLightMap=bake.map;shader.uniforms.bakedLightBounds=bake.bounds;shader.uniforms.bakedShadowStrength=bake.shadow;shader.uniforms.bakedLightPeriod=bake.period;shader.uniforms.projectedShadowMap=bake.projectedMap;shader.uniforms.projectedShadowEnabled=bake.projectedEnabled;}
    const varyings='varying vec4 vSurfaceDetail;varying vec2 vWaterData;varying vec3 vGround;varying vec3 vSurfaceA;varying vec3 vSurfaceB;varying float vSurfaceLight;varying vec3 vShoreDistances;varying vec3 vFishData;varying vec3 vMapSurfaceNormal;\n';
    shader.vertexShader='attribute vec4 surfaceDetail;attribute float shoreDistance;attribute float roundedShoreDistance;attribute float shorePassage;attribute vec3 fishData;attribute vec2 waterData;attribute vec3 surfaceA;attribute vec3 surfaceB;attribute float surfaceLight;\n'+varyings+shader.vertexShader;
    shader.vertexShader=shader.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\nvSurfaceDetail=surfaceDetail;vShoreDistances=vec3(shoreDistance,roundedShoreDistance,shorePassage);vFishData=fishData;vWaterData=waterData;vGround=position;vSurfaceA=surfaceA;vSurfaceB=surfaceB;vSurfaceLight=surfaceLight;vMapSurfaceNormal=normal;');
    shader.fragmentShader='float bhash(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}float bnoise(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.0-2.0*f);return mix(mix(bhash(i),bhash(i+vec2(1,0)),f.x),mix(bhash(i+vec2(0,1)),bhash(i+1.0),f.x),f.y);}\n'+'uniform float useBiomeAtlas;uniform sampler2D waterNormal;uniform float waterTime;uniform float showResourceScenery;uniform float waterFx;uniform float blendFx;uniform vec3 mapSurfaceSun;uniform float mapSurfaceStrength;uniform float softCoast;uniform float coastContinuity;\n'+atlasShader+varyings+biomeShader+fishShader+shader.fragmentShader;
    shader.fragmentShader=`uniform vec2 softCoastWrap;float bnoise(vec2 p);float bhash(vec2 p);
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
        if(period<=0.0)return bnoise(q*scale+phase);
        float cells=max(1.0,floor(period*scale+.5));
        vec2 p=vec2((q.x-softCoastWrap.x)*(cells/period)+softCoastWrap.x*scale,q.y*scale)+phase;
        vec2 i=floor(p),f=fract(p);f=f*f*(3.0-2.0*f);
        float x0=mod(i.x,cells),x1=mod(i.x+1.0,cells);
        return mix(mix(bhash(vec2(x0,i.y)),bhash(vec2(x1,i.y)),f.x),mix(bhash(vec2(x0,i.y+1.0)),bhash(vec2(x1,i.y+1.0)),f.x),f.y);
      }
      float coastJitter(vec2 q){
        return (bnoise(q*.023+3.7)-.5)*12.0+(bnoise(q*.056+29.1)-.5)*4.2+(bnoise(q*.23+6.1)-.5)*1.4;
      }
      float wrappedCoastJitter(vec2 q){
        float period=softCoastWrap.y;
        if(period<=0.0)return coastJitter(q);
        float x=mod(q.x-softCoastWrap.x,period);
        vec2 canonical=vec2(softCoastWrap.x+x,q.y);
        float shift=smoothstep(period-54.0,period,x);
        if(shift<=0.0)return coastJitter(canonical);
        return mix(coastJitter(canonical),coastJitter(canonical-vec2(period,0.0)),shift);
      }
      `+shader.fragmentShader;
    shader.fragmentShader=shader.fragmentShader.replace('#include <color_fragment>',`#include <color_fragment>
      vec2 coordinates=vGround.xz/68.0;
      float wMask=0.0;vec2 wRipple=vec2(0.0);
      // Round 2: perturb blend weights with ALU value noise (no texture fetch); only acts where weights are mixed.
      vec3 sA=vSurfaceA,sB=vSurfaceB;{
        float total=dot(sA+sB,vec3(1.0));
        if(total>.001){vec2 q=vGround.xz*.045;if(blendFx>.5){vec2 warp=vec2(bnoise(vGround.xz*.011+3.7),bnoise(vGround.xz*.011+19.1))-.5;q=vGround.xz*mix(.045,.028,step(1.5,blendFx))+warp*2.2;}
          float n1=bnoise(q)*.65+bnoise(q*2.7+17.3)*.35,n2=bnoise(q+41.7)*.65+bnoise(q*2.7+5.1)*.35;
          vec3 pa=vec3(n1,n2,1.0-n1)-.5,pb=vec3(1.0-n2,.5*(n1+n2),n1*.6+n2*.4)-.5;
          vec3 a=sA/total,b=sB/total;
          float amp=blendFx>1.5?4.6:blendFx>.5?3.9:3.2;a=max(a+pa*a*(1.0-a)*amp,0.0);b=max(b+pb*b*(1.0-b)*amp,0.0);
          // fix-specks: no cubing - it pushed forest floor (slot 4) from .8 to ~.98 and exposed its green speckle.
          float t2=dot(a+b,vec3(1.0));sA=a/max(t2,1e-4)*total;sB=b/max(t2,1e-4)*total;}
      }
      vec3 t0=vec3(0.0),t1=vec3(0.0),t2=vec3(0.0),t3=vec3(0.0),t4=vec3(0.0),t5=vec3(0.0);
      if(sA.x>.001)t0=terrainSample(0.0,coordinates);if(sA.y>.001)t1=terrainSample(1.0,coordinates);if(sA.z>.001)t2=terrainSample(2.0,coordinates);
      if(sB.x>.001)t3=terrainSample(3.0,coordinates);if(sB.y>.001)t4=terrainSample(4.0,coordinates*2.35);if(sB.z>.001)t5=terrainSample(5.0,coordinates);
      float coverage=dot(sA+sB,vec3(1.0));
      vec3 wA=sA,wB=sB;
      if(blendFx>.5&&coverage>.001){
        // height blend: the brighter, raised texels of a neighbour push through first (grass tufts into sand, rock through snow)
        const vec3 L=vec3(.299,.587,.114);float k=blendFx>1.5?.42:.30,soft=blendFx>1.5?.30:.40;
        vec3 pA=step(.001,sA),pB=step(.001,sB);
        vec3 eA=sA/coverage+vec3(dot(t0,L),dot(t1,L),dot(t2,L))*k,eB=sB/coverage+vec3(dot(t3,L),dot(t4,L),dot(t5,L))*k;
        float top=max(max(max(eA.x*pA.x,eA.y*pA.y),max(eA.z*pA.z,eB.x*pB.x)),max(eB.y*pB.y,eB.z*pB.z));
        wA=max(eA-top+soft,0.0)*pA;wB=max(eB-top+soft,0.0)*pB;
        float tw=dot(wA+wB,vec3(1.0));wA=wA/max(tw,1e-4)*coverage;wB=wB/max(tw,1e-4)*coverage;
      }
      vec3 surface=t0*wA.x+t1*wA.y+t2*wA.z+t3*wB.x+t4*wB.y+t5*wB.z;
      surface/=max(coverage,.001);
      if(useBiomeAtlas>.5&&coverage>.001){
        float hill=clamp(vSurfaceDetail.x,0.0,1.0),tundra=clamp(vSurfaceDetail.y,0.0,1.0);
        vec3 detail=vec3(0.0);
        if(wA.x>.001)detail+=biomeSurface(0.0,coordinates,hill)*wA.x;
        if(wA.y>.001)detail+=biomeSurface(1.0,coordinates,hill)*wA.y;
        if(wA.z>.001)detail+=t2*wA.z;
        if(wB.x>.001)detail+=biomeSurface(2.0,coordinates,hill)*wB.x;
        if(wB.y>.001)detail+=t4*wB.y;
        if(wB.z>.001)detail+=biomeSurface(4.0,coordinates,hill)*wB.z;
        surface=mix(detail/max(coverage,.001),biomeSurface(3.0,coordinates,hill),tundra*(1.0-sB.y));
      }
      if(blendFx>.5){
        // anti-tiling without extra fetches: slow world-space value and warmth drift breaks the texture repeat
        float m1=bnoise(vGround.xz*.0065+5.1),m2=bnoise(vGround.xz*.021+1.3);
        surface*=.93+m1*.10+(m2-.5)*.05;surface=mix(surface,surface*vec3(1.035,1.0,.95),(m1-.5)*.6);
      }
      // Keep the dark rock atlas as texture rather than multiplying it into an
      // already dark vertex color. Rock color varies at range and stratum scales.
      float rocky=smoothstep(.30,.84,vSurfaceA.z)*step(.5,coverage)*(1.0-step(.5,vWaterData.x));
      if(rocky>.001){
        float region=bnoise(vec2(vGround.z*.034+12.6,vGround.y*.075));
        float wet=clamp(vSurfaceDetail.z,0.0,1.0),cold=clamp(vSurfaceDetail.w,0.0,1.0);
        float bands=.5+.5*sin(vGround.y*.52-vGround.z*.074+region*4.7);
        vec3 stone=mix(vec3(.24,.272,.284),vec3(.43,.365,.277),region);
        stone*=.87+.21*bands;
        vec3 grit=mix(stone,clamp(t2*1.65,.07,1.0),.29);
        vec3 facet=normalize(cross(dFdx(vGround),dFdy(vGround))+vec3(0.0,.00001,0.0));
        float gentle=smoothstep(.38,.82,abs(facet.y));
        float moss=smoothstep(.18,.72,wet)*(1.0-smoothstep(27.0,52.0,vGround.y+(region-.5)*9.0));
        moss*=mix(.42,1.0,gentle)*(1.0-cold*.72);
        vec3 meadow=mix(vec3(.13,.28,.058),vec3(.31,.40,.105),region);
        grit=mix(grit,meadow,moss*.94);
        float snowline=mix(58.0,24.0,cold);
        float snow=smoothstep(snowline,snowline+10.0,vGround.y+(region-.5)*10.0);
        stone=mix(grit,vec3(.82,.87,.91)*(0.91+bands*.12),snow*.94);
        surface=mix(surface,stone,rocky*.86);
      }
      float broad=sin(vGround.x*.023+sin(vGround.z*.017))*cos(vGround.z*.021);
      diffuseColor.rgb=mix(diffuseColor.rgb,surface*vSurfaceLight*(.86+broad*.025)+diffuseColor.rgb*.14,clamp(coverage,0.0,1.0));
      // Compare the smooth slope normal against flat land, before the usual
      // shadow/weather passes. Grass hills get more separation; snow keeps detail.
      if(mapSurfaceStrength>.5&&vWaterData.x<.5){
        float slope=dot(normalize(vMapSurfaceNormal),mapSurfaceSun)-mapSurfaceSun.y;
        float reliefMask=max(smoothstep(.03,.62,vSurfaceDetail.x),rocky*.84);
        float dark=smoothstep(.009,.48,-slope)*reliefMask;
        float light=smoothstep(.005,.19,slope)*reliefMask;
        diffuseColor.rgb*=1.0-dark*vec3(.47,.42,.32)+light*vec3(.31,.23,.105);
      }
      // Map FX (water): 0 = legacy flat water, 1 = medium, 2 = high. World-anchored noise only, so the coast never jumps.
      float fxW=waterFx,fxOn=step(.5,fxW),fxHi=step(1.5,fxW);
      float hardShore=vShoreDistances.x;
      vec2 waterWorld=vGround.xz;
      float shore=hardShore;
      if(vWaterData.x>.5||hardShore>-48.0){
        shore+=sin(waterCoordinates(waterWorld,.23,6.2831853).x+sin(vGround.z*.14))*1.7+sin(vGround.z*.37+waterCoordinates(waterWorld,.17,6.2831853).x)*.6;
        if(fxOn>.5)shore+=(waterNoise(waterWorld,.017,vec2(0.0))+waterNoise(waterWorld,.0442,vec2(7.1))*.5-.75)*6.0+(waterNoise(waterWorld,.105,vec2(3.3))-.5)*1.7;
      }
      float sculpt=softCoast*fxOn;
      if(sculpt>.5&&abs(hardShore)<44.0){
        vec2 q=vGround.xz;
        float slope=1.0-smoothstep(.48,.90,normalize(vMapSurfaceNormal).y);
        float shapedShore=vShoreDistances.y+wrappedCoastJitter(q)*(1.0-.70*slope);
        shore=mix(shore,shapedShore,1.0-smoothstep(34.0,44.0,abs(hardShore)));
        // Keep a continuous ribbon of water along narrow passages between
        // islands; the actual rule grid remains completely independent.
        float channel=coastContinuity*vShoreDistances.z*smoothstep(.7,5.8,hardShore);
        float openWater=clamp(hardShore*.72,0.0,10.0);
        shore=mix(shore,max(shore,openWater),channel);

      }
      float coastalLandMask=1.0-step(.5,vWaterData.x);
      if(sculpt>.5)coastalLandMask=1.0-smoothstep(-1.5,6.0,shore);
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
          if(sculpt>.5)d*=smoothstep(4.0,46.0,shore);
          vec3 sh=vec3(.08,.33,.30),sf=vec3(.03,.17,.205),dp=vec3(.010,.048,.098);
          vec3 fine=fxHi>.5?texture2D(waterNormal,waterCoordinates(waterWorld,4.3/110.0,1.0)+vec2(-waterTime*.006,waterTime*.004)).rgb:vec3(.5);
          wRipple=(waves.rg+crossing.gr-1.0)*.9+(fine.rg-.5)*.6;
          float caustic=(1.0-smoothstep(.0,.35,d))*smoothstep(.55,.95,waves.b*.55+crossing.r*.45);
          sea=mix(mix(sh,sf,smoothstep(.04,.50,d)),dp,smoothstep(.44,.96,d));
          sea*=1.0+(waves.b+crossing.b-1.0)*.035;
          sea+=vec3(.10,.15,.13)*caustic*.22+vec3(.03,.05,.06)*(wRipple.y*.5+.5)*.08*(.4+d);
        }
        if(vWaterData.x>.5&&vFishData.z>.5&&showResourceScenery>.5){
          float phase=fract(sin(dot(vFishData.xy,vec2(.13,.17)))*43758.5)*6.283;
          vec2 local=vGround.xz-vFishData.xy-vec2(sin(waterTime*.30+phase)*1.2,cos(waterTime*.23+phase)*.8);
          float fish=max(fishShadow(local,vec2(-7.0,-3.0),phase*.15+.3),max(fishShadow(local,vec2(1.0,4.0),phase*.15+.1),fishShadow(local,vec2(8.0,-1.0),phase*.15+.5)));
          sea=mix(sea,mix(vec3(.025,.15,.15),vec3(.028,.075,.10),depth),fish*.28);
          float ripple=sin(length(local*vec2(.8,1.2))*.9-waterTime*.65+phase);
          float wake=smoothstep(.94,1.0,ripple)*exp(-length(local)*.13)*.012;
          sea+=vec3(.5,.65,.65)*wake;
        }
        vec2 coastalUV=waterCoordinates(waterWorld,1.0/68.0,1.0);
        vec3 drySand=terrainSample(3.0,coastalUV)*.86;
        drySand=mix(drySand,terrainSample(2.0,coastalUV)*.8,clamp(vSurfaceB.z,0.0,.75));
        vec3 wetSand=mix(drySand*.60,shallow,.28);
        vec3 beach=mix(drySand,wetSand,smoothstep(-2.5,2.5,shore));
        if(sculpt>.5){
          float foamSearch=smoothstep(-1.5,3.7,shore);
          float grain=waterNoise(waterWorld,.16,vec2(3.1))*.6+waterNoise(waterWorld,.34,vec2(-1.3))*.4;
          float sharedBank=mix(hardShore,shore,coastContinuity*.33);
          float upland=smoothstep(-24.0-coastContinuity*3.0,-6.0-coastContinuity*1.0,sharedBank+(grain-.50)*5.0);
          float steep=1.0-smoothstep(.58,.90,normalize(vMapSurfaceNormal).y);
          vec3 sand=terrainSample(3.0,coastalUV)*(.73+.16*grain);
          vec3 pebbles=mix(vec3(.26,.26,.21),vec3(.47,.41,.31),grain);
          sand=mix(sand,pebbles,steep*.65);
          sand=mix(sand,sand*vec3(.60,.71,.68),smoothstep(-9.3,-.55,shore));
          diffuseColor.rgb=mix(mix(diffuseColor.rgb,sand*vSurfaceLight,upland),sea*vSurfaceLight,foamSearch);
        }else if(vWaterData.x>.5)diffuseColor.rgb=mix(beach,sea,smoothstep(1.2,7.5,shore))*vSurfaceLight;
        else{
          diffuseColor.rgb=mix(diffuseColor.rgb,beach*vSurfaceLight,smoothstep(-14.0,-4.0,shore));
          // the perturbed waterline may reach a little inland, so the coast is not a hex outline
          if(fxOn>.5)diffuseColor.rgb=mix(diffuseColor.rgb,mix(beach,sea,smoothstep(1.2,7.5,shore))*vSurfaceLight,smoothstep(.4,2.2,shore));
        }
        wMask=fxOn*smoothstep(1.5,6.0,shore)*(vWaterData.x>.5?1.0:smoothstep(.4,2.2,shore));
        if(sculpt>.5)wMask=1.0-coastalLandMask;
        if(fxOn>.5){
          // Surf: each stretch of coast has its own phase and strength (world noise), so waves never arrive in unison.
          float ph=waterNoise(waterWorld,.011,vec2(3.1))*6.2832+waterNoise(waterWorld,.037,vec2(0.0))*1.6,strength=.55+.45*waterNoise(waterWorld,.019,vec2(8.3));
          float cyc=fract(waterTime/7.5+ph/6.2832),reach=mix(2.4,4.0,fxHi)*strength,run=pow(sin(cyc*3.14159),.85)*reach;
          float edge=shore+run,advancing=step(cyc,.5),land=sculpt>.5?coastalLandMask:(vWaterData.x>.5?0.0:1.0);
          // a thin film of water runs up the sand and slides back
          float filmA=land*smoothstep(-.2,1.4,edge)*(1.0-smoothstep(1.2,6.0,shore))*.5;
          diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.13,.33,.30)*vSurfaceLight,filmA);
          // backwash leaves darker wet sand that dries through the cycle
          float wet=land*smoothstep(-reach-1.2,-reach*.35,shore)*(1.0-smoothstep(-.2,1.0,edge))*(.30-.18*cyc);
          diffuseColor.rgb*=1.0-wet;
          // breaking lip at the moving waterline: full while running up, thinner on the way back, broken by noise
          float fN=waterNoise(waterWorld,.32,vec2(waterTime*.18,-waterTime*.11))*.6+waterNoise(waterWorld,.85,vec2(-waterTime*.07))*.4;
          float lip=exp(-pow(edge*mix(1.8,1.1,advancing),2.0))*mix(.5,1.0,advancing)*smoothstep(.28,.60,fN);
          // foam lace lingering in the shallows after each break
          float lace=(1.0-land)*smoothstep(.2,1.2,shore)*(1.0-smoothstep(1.5,6.5,shore))*smoothstep(.52,.80,fN)*(.35+.65*(1.0-cyc));
          // incoming swell lines travel shoreward (high quality only)
          float swell=fxHi*(1.0-land)*pow(.5+.5*sin(6.2832*(shore/12.0+waterTime*.115)+ph),8.0)*smoothstep(3.0,6.0,shore)*(1.0-smoothstep(10.0,30.0,shore))*smoothstep(.35,.7,waves.r*.6+crossing.g*.4);
          diffuseColor.rgb+=vec3(.80,.83,.78)*(lip*.30+lace*.14+swell*.08)*strength*vSurfaceLight;
        }else{
          float foam=exp(-pow((shore-5.5-sin(waterTime*.6)*.35)*1.3,2.0))*smoothstep(.35,.75,waves.r)*.025;
          diffuseColor.rgb+=vec3(.6,.65,.60)*foam*vSurfaceLight;
        }
      }

    `);
    shader.fragmentShader=shader.fragmentShader.replace('#include <roughnessmap_fragment>','#include <roughnessmap_fragment>\n roughnessFactor=mix(roughnessFactor,mix(.84,.72,step(1.5,waterFx)),wMask);').replace('#include <normal_fragment_maps>','#include <normal_fragment_maps>\n if(wMask>0.0){normal=normalize(normal+(viewMatrix*vec4(wRipple.x*.13,0.0,wRipple.y*.13,0.0)).xyz*wMask);}');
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
        reflectedLight.indirectDiffuse*=(1.0-groundShade.r*.78*landMask)*(1.0+macro*.16*landMask)*(1.0+min(relief,0.0)*mix(.55,.25,rocky)*landMask);
        reflectedLight.directDiffuse*=(1.0+macro*.12*landMask)*clamp(1.0+relief*(relief>0.0?.35:.85)*landMask,.12,1.4);
        reflectedLight.directDiffuse*=1.0-groundShade.g*bakedShadowStrength*landMask;
        if(projectedShadowEnabled>.5){
          float structureShade=texture2D(projectedShadowMap,clamp(lightUV,0.0,1.0)).r*landMask;
          reflectedLight.directDiffuse*=1.0-structureShade*.98;
          reflectedLight.indirectDiffuse*=1.0-structureShade*.73;
        }
      `);
    }
  };return material;
}

export function waterways(segments,heightAt,waterTexture,{mouthAt=()=>false,contact=null}={}){
  const points=new Map(),edges=[],neighbors=new Map(),seen=new Set(),positions=[],uvs=[],offsets=[],styles=[];
  const key=(x,z)=>Math.round(x*100)+','+Math.round(z*100);
  for(let i=0;i<segments.length;i+=6){
    const a=key(segments[i],segments[i+2]),b=key(segments[i+3],segments[i+5]),pair=[a,b].sort().join('|');if(a===b||seen.has(pair))continue;seen.add(pair);
    points.set(a,new THREE.Vector3(segments[i],segments[i+1],segments[i+2]));points.set(b,new THREE.Vector3(segments[i+3],segments[i+4],segments[i+5]));
    const id=edges.length;edges.push([a,b]);for(const p of [a,b]){if(!neighbors.has(p))neighbors.set(p,[]);neighbors.get(p).push(id);}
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
  const used=new Set();let chains=0,headwaters=0;
  const clamp=(v,lo,hi)=>Math.max(lo,Math.min(hi,v));
  const ease=(a,b,v)=>{const t=clamp((v-a)/(b-a),0,1);return t*t*(3-2*t);};
  const vertex=(x,z,u,v,mouth,terminal=1,offset=.28,pool=0)=>{positions.push(x,heightAt(x,z)+offset,z);uvs.push(u,v);styles.push(mouth,terminal,pool);offsets.push(offset);};
  for(let edge=0;edge<edges.length;edge++){
    if(used.has(edge))continue;let [a,b]=edges[edge];const chain=[a,b];used.add(edge);
    for(const front of [true,false]){let end=front?a:b;while(neighbors.get(end)?.length===2){const next=neighbors.get(end).find(i=>!used.has(i));if(next===undefined)break;used.add(next);end=edges[next].find(p=>p!==end);if(front)chain.unshift(end);else chain.push(end);}}
    const score=id=>downstream.get(id)??points.get(id).y;
    if(score(chain[0])<score(chain.at(-1)))chain.reverse();
    const start=chain[0],end=chain.at(-1),startWet=mouths.has(start),endWet=mouths.has(end);
    const startTip=!startWet&&neighbors.get(start).length===1,endTip=!endWet&&neighbors.get(end).length===1;
    headwaters+=Number(startTip)+Number(endTip);
    chains++;
    const curve=new THREE.CatmullRomCurve3(chain.map(k=>points.get(k)),false,'centripetal'),samples=curve.getPoints(Math.max(8,chain.length*10));
    let distance=0;const lengths=samples.map((p,i)=>{if(i)distance+=Math.hypot(p.x-samples[i-1].x,p.z-samples[i-1].z);return distance;});
    const sections=samples.map((p,i)=>{
      const d=lengths[i],back=distance-d,previous=samples[Math.max(0,i-1)],next=samples[Math.min(samples.length-1,i+1)];
      const dx=next.x-previous.x,dz=next.z-previous.z,length=Math.hypot(dx,dz)||1;
      const mouth=Math.max(startWet?1-ease(0,21,d):0,endWet?1-ease(0,21,back):0);
      const tip=Math.min(startTip?ease(0,15,d):1,endTip?ease(0,15,back):1);
      const width=4.75+Math.sin(p.x*.047+p.z*.028)*.65+Math.sin(p.z*.092-p.x*.011)*.36;
      const halfWidth=Math.min(6.1,(width+mouth*1.2)*(.19+.81*tip));
      return {x:p.x,z:p.z,nx:-dz/length*halfWidth,nz:dx/length*halfWidth,d,mouth,terminal:(.10+.90*tip)*(1-.82*mouth)};
    });
    for(let i=1;i<sections.length;i++){const p=sections[i-1],q=sections[i];contact?.add(p,q);for(const [s,side]of [[p,1],[p,-1],[q,1],[q,1],[p,-1],[q,-1]])vertex(s.x+s.nx*side,s.z+s.nz*side,side,s.d,s.mouth,s.terminal);}
  }
  // A feathered confluence pool closes the fan without separate caps at headwaters.
  for(const [id,near]of neighbors){
    if(near.length<3)continue;
    const p=points.get(id),radius=3.65,mouth=mouths.has(id)?1:0,alpha=mouth?.18:1;
    for(let j=0;j<20;j++){const a=j*Math.PI/10,b=(j+1)*Math.PI/10;vertex(p.x,p.z,0,0,mouth,alpha,.30,1);vertex(p.x+Math.cos(a)*radius,p.z+Math.sin(a)*radius,1,0,mouth,alpha,.30,1);vertex(p.x+Math.cos(b)*radius,p.z+Math.sin(b)*radius,1,0,mouth,alpha,.30,1);}
  }
  const geometry=new THREE.BufferGeometry();geometry.setAttribute('position',new THREE.Float32BufferAttribute(positions,3));geometry.setAttribute('uv',new THREE.Float32BufferAttribute(uvs,2));geometry.setAttribute('surfaceOffset',new THREE.Float32BufferAttribute(offsets,1));geometry.setAttribute('riverStyle',new THREE.Float32BufferAttribute(styles,3));
  const material=new THREE.ShaderMaterial({transparent:true,side:THREE.DoubleSide,forceSinglePass:true,depthWrite:false,uniforms:{time:{value:0},waterNormal:{value:waterTexture},waterFx:{value:2}},vertexShader:`
    attribute vec3 riverStyle;varying vec2 vRiver;varying vec2 vWorld;varying vec3 vStyle;
    void main(){vRiver=uv;vWorld=position.xz;vStyle=riverStyle;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.0);}`,fragmentShader:`
    uniform float time;uniform sampler2D waterNormal;uniform float waterFx;varying vec2 vRiver;varying vec2 vWorld;varying vec3 vStyle;
    void main(){
      // Broken gravel/silt banks, dark wet lip and shallow shelf. Keep edge
      // detail locked to terrain, while only the inner water moves downstream.
      float bankGrain=sin(vWorld.x*1.36+sin(vWorld.y*.87))*sin(vWorld.y*1.52+vWorld.x*.58);
      float bankWave=sin(vWorld.x*.41+vWorld.y*.27)*sin(vWorld.y*.39-vWorld.x*.17);
      float edge=abs(vRiver.x+bankWave*.082)+bankWave*.043+bankGrain*.052;
      float bed=mix(1.0-smoothstep(.57,.77,edge),1.0,vStyle.z);
      float deep=mix(1.0-smoothstep(.14,.71,abs(vRiver.x-.18*bankWave)),.86,vStyle.z);
      float wet=smoothstep(.64,.74,edge)*(1.0-smoothstep(.76,.95,edge));
      vec3 gravel=mix(vec3(.127,.108,.061),vec3(.257,.206,.114),.50+.33*bankGrain+.12*bankWave);
      vec3 bank=mix(gravel,vec3(.075,.087,.049),wet*.61);
      vec3 shelf=mix(vec3(.082,.151,.120),vec3(.062,.169,.156),vStyle.x);
      vec3 channel=mix(vec3(.024,.083,.085),vec3(.022,.110,.118),vStyle.x);
      vec3 water=mix(shelf,channel,deep);
      if(waterFx>.5){
        vec3 flow=texture2D(waterNormal,vec2(vRiver.x*.78,(vRiver.y-time*4.3)/94.0)+vWorld*.002).rgb;
        float streak=flow.g-.5,laciness=flow.b;
        if(waterFx>1.5){
          vec3 ripple=texture2D(waterNormal,vec2(vRiver.x*1.35,(vRiver.y-time*2.1)/49.0)-vWorld*.003).rgb;
          streak=.64*streak+.36*(ripple.r-.5);laciness=.63*laciness+.37*ripple.g;
        }
        water+=vec3(.057,.092,.091)*streak*(1.0-vStyle.z);
        float glint=smoothstep(.57,.84,laciness)*smoothstep(.55,.82,flow.g)*(1.0-vStyle.z);
        water+=vec3(.088,.113,.101)*glint*(.36+.64*deep);
      }
      float outline=mix(1.0-smoothstep(.82,1.0,edge),1.0-smoothstep(.36,1.0,vRiver.x),vStyle.z);
      gl_FragColor=vec4(mix(bank,water,bed),outline*mix(.63,1.0,bed)*vStyle.y);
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
    this.material=new THREE.ShaderMaterial({depthTest:false,depthWrite:false,uniforms:{colorMap:{value:this.target.texture},depthMap:{value:this.target.depthTexture},groundDepth:{value:this.groundTarget.depthTexture},groundMarks:{value:this.groundTexture},pixel:{value:new THREE.Vector2(1,1)},marksUvOrigin:{value:new THREE.Vector2(0,0)},marksUvScale:{value:new THREE.Vector2(1,1)},moving:{value:0}},vertexShader:'varying vec2 vUv;void main(){vUv=uv;gl_Position=vec4(position.xy,0.,1.);}',fragmentShader:`
      uniform sampler2D colorMap;uniform sampler2D depthMap;uniform sampler2D groundDepth;uniform sampler2D groundMarks;uniform vec2 pixel;uniform vec2 marksUvOrigin;uniform vec2 marksUvScale;uniform float moving;varying vec2 vUv;
      void main(){vec4 color=texture2D(colorMap,vUv);float depth=texture2D(depthMap,vUv).x,occlusion=0.0;
        vec3 nC=texture2D(colorMap,vUv+vec2(0.0,pixel.y)).rgb;
        vec3 sC=texture2D(colorMap,vUv-vec2(0.0,pixel.y)).rgb;
        vec3 eC=texture2D(colorMap,vUv+vec2(pixel.x,0.0)).rgb;
        vec3 wC=texture2D(colorMap,vUv-vec2(pixel.x,0.0)).rgb;
        vec3 sharpDelta=clamp(color.rgb-(nC+sC+eC+wC)*.25,vec3(-.075),vec3(.075));
        color.rgb=max(vec3(0.0),color.rgb+sharpDelta*.42);
        int taps=moving>.5?4:12;float ocScale=moving>.5?.054:.018;
        for(int i=0;i<12;i++){if(i>=taps)break;float angle=float(i)*2.399963;vec2 offset=vec2(cos(angle),sin(angle))*pixel*(2.0+float(i)*.55);float sampleDepth=texture2D(depthMap,vUv+offset).x;float delta=depth-sampleDepth;occlusion+=step(.00003,delta)*(1.0-smoothstep(.0003,.003,delta));}
        color.rgb*=1.0-occlusion*ocScale;
        vec2 mUv=marksUvOrigin+vUv*marksUvScale;
        vec4 marks=(mUv.x>=0.0&&mUv.x<=1.0&&mUv.y>=0.0&&mUv.y<=1.0)?texture2D(groundMarks,mUv):vec4(0.0);
        float ground=texture2D(groundDepth,vUv).x;
        // Ground ink cannot paint over a structure closer than the terrain.
        color.rgb=mix(color.rgb,marks.rgb,marks.a*step(ground-.000005,depth));gl_FragColor=color;
        #include <tonemapping_fragment>
        // Crisp colour grade (display space) - preserve clarity, clean midtone warmth, subtle vignette.
        vec3 g=gl_FragColor.rgb;float luma=dot(g,vec3(.2126,.7152,.0722));
        g=mix(vec3(luma),g,1.03);
        g*=mix(vec3(.96,.98,1.02),vec3(1.02,1.0,.97),smoothstep(.12,.62,luma));
        g=g*1.04-.02*smoothstep(.0,.25,luma);
        vec2 vc=vUv-.5;vc.x*=pixel.y/pixel.x;float vig=1.0-smoothstep(.38,.98,length(vc));
        g*=mix(.92,1.0,vig);
        gl_FragColor.rgb=clamp(g,0.0,1.0);
        #include <colorspace_fragment>
      }`});this.material.toneMapped=true;this.scene.add(new THREE.Mesh(new THREE.PlaneGeometry(2,2),this.material));
  }
  resize(width,height){this.target.setSize(width,height);this.groundTarget.setSize(width,height);this.material.uniforms.pixel.value.set(1/width,1/height);}
  setGroundMarks(canvas){const size=canvas.width+':'+canvas.height;if(this.groundSize!==size){this.groundTexture.dispose();this.groundSize=size;}this.groundTexture.image=canvas;this.groundTexture.needsUpdate=true;}
  setGroundMarksTransform(ox,oy,sx,sy){this.material.uniforms.marksUvOrigin.value.set(ox,oy);this.material.uniforms.marksUvScale.value.set(sx,sy);}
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
  captureGround(scene,camera,groups){const visible=this._vis||(this._vis=[]);visible.length=groups.length;for(let i=0;i<groups.length;i++)visible[i]=groups[i].visible;const shadow=this.renderer.shadowMap.needsUpdate,override=scene.overrideMaterial;try{this.renderer.shadowMap.needsUpdate=false;for(let i=0;i<groups.length;i++)groups[i].visible=false;scene.overrideMaterial=this.groundDepthMaterial;this.renderer.setRenderTarget(this.groundTarget);this.renderer.render(scene,camera);}finally{for(let i=0;i<groups.length;i++)groups[i].visible=visible[i];scene.overrideMaterial=override;this.renderer.shadowMap.needsUpdate=shadow;this.renderer.setRenderTarget(null);}}
  present(){this.renderer.setRenderTarget(null);this.renderer.render(this.scene,this.camera);}
  render(scene,camera){this.renderer.setRenderTarget(this.target);this.renderer.render(scene,camera);const info={calls:this.renderer.info.render.calls,triangles:this.renderer.info.render.triangles};this.present();return info;}
}
