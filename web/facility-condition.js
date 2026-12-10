import {CITY_MAX_HP} from '/rules.mjs';

// State of the painted body, not the city's walls or the road under a facility.
// The public city feed uses 200 HP. Never infer a live HP value from fog memory.
export const cityBodyCondition=city=>city?.remembered||!Number.isFinite(city?.hp)?0:city.hp<CITY_MAX_HP*.4?2:city.hp<CITY_MAX_HP*.8?1:0;
export const tileBodyCondition=tile=>tile?.pillaged&&tile.district?.kind!=='wonder'?2:0;
export const conditionFilter=level=>level===2?'saturate(.32) sepia(.17) brightness(.60)':level===1?'saturate(.67) brightness(.82)':'none';

// Installed only on damaged batches, not on healthy facilities or terrain.
// Paint two irregular burn scars across the existing roofs/furrows, leaving
// clean areas of the original art for recognition. All masks are image-space:
// no screen-space shimmer, extra texture, repeated clock tick or changed alpha.
export function bindFacilityCondition(material,level,ground){
  const previous=material.onBeforeCompile,priorKey=material.customProgramCacheKey();
  material.customProgramCacheKey=()=>priorKey+'|facility-wear-1:'+level+':'+(+ground);
  material.onBeforeCompile=shader=>{
    previous.call(material,shader);
    const varying='varying vec2 vFacilityArt;\n';
    shader.vertexShader='attribute vec2 conditionUV;\n'+varying+shader.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\nvFacilityArt=conditionUV;');
    shader.fragmentShader=varying+shader.fragmentShader.replace('#include <alphatest_fragment>',`
#include <alphatest_fragment>
{
  vec2 art=vFacilityArt;
  // Cheap fixed triangular noise (no texture sampling). The broad shapes
  // survive a distant camera; the smaller striations read at inspection zoom.
  vec2 grain=abs(fract(art*vec2(9.,13.)+art.yx*vec2(2.,3.))-.5);
  vec2 center=art-vec2(.37,.47);
  float wear=1.-smoothstep(.08,.68,length(center*vec2(1.72,1.12))+.21*grain.x+.13*grain.y);
  vec2 near=art-vec2(.68,.33);
  wear=max(wear,.84*(1.-smoothstep(.04,.42,length(near*vec2(1.27,1.74))+.12*grain.y)));
  float luma=dot(diffuseColor.rgb,vec3(.2126,.7152,.0722));
  float amount=${level===2?'1.':'.56'};
  vec3 old=diffuseColor.rgb;
  vec3 faded=mix(old,vec3(luma)*vec3(1.08,1.0,.90),amount*.43)*(1.-amount*.16);
  float vein=abs(fract(${ground?'art.y*8.+.62*art.x':'art.x*5.3+art.y*1.6'}+.33*grain.x)-.5);
  float broken=smoothstep(.28,.44,vein);
  vec3 charcoal=mix(vec3(.018,.015,.012),vec3(.19,.15,.12),luma);
  vec3 exposed=mix(charcoal,vec3(.27,.215,.153)*( .52+.48*luma ),broken*.55);
  diffuseColor.rgb=mix(faded,exposed,clamp(wear*amount*1.32,0.,.94));
}`);
  };
}
