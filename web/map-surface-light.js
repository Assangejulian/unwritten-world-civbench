// World-space sun shared by real meshes, painted proxy surfaces and shadow bakes.
export const MAP_SUN=Object.freeze([-420,680,-530]);
export const MAP_CAMERA_TILT=.6;

// Billboard UVs are x-right, y-up. The rear-facing scene sun still catches
// the roofs and left-facing surfaces, with skylight on the unlit face.
export const paintedSurfaceGLSL=`
vec3 mapPaintedSurface(vec3 rgb, vec2 uv, vec3 sun, float strength){
  float x=uv.x*2.0-1.0;
  vec3 proxy=normalize(vec3(x*1.29,smoothstep(.24,.98,uv.y)*1.6-.08,
    sqrt(max(.07,1.0-x*x))*.86));
  float ndl=dot(proxy,sun);
  float luma=dot(rgb,vec3(.2126,.7152,.0722));
  float saturation=max(rgb.r,max(rgb.g,rgb.b))-min(rgb.r,min(rgb.g,rgb.b));
  float preserve=smoothstep(.025,.22,luma)*(1.0-.52*smoothstep(.18,.53,saturation));
  float shadow=smoothstep(.06,.89,-ndl)*preserve*strength;
  float light=smoothstep(.02,.62,ndl)*strength;
  return rgb*(1.0-shadow*vec3(.61,.55,.43)+light*vec3(.25,.17,.08));
}
`;

export function bindPaintedSurface(material,attribute=null){
  const pass=material.onBeforeCompile, priorKey=material.customProgramCacheKey();
  const strength={value:0};
  material.userData.mapSurfaceStrength=strength;
  material.customProgramCacheKey=()=>priorKey+'|painted-surface-v1:'+Boolean(attribute);
  material.onBeforeCompile=shader=>{
    pass.call(material,shader);
    const varying=attribute?'varying vec2 vMapPaintedUV;\n':'';
    if(attribute)shader.vertexShader='attribute vec2 '+attribute+';\n'+varying+
      shader.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\nvMapPaintedUV='+attribute+';');
    const len=Math.hypot(...MAP_SUN);
    shader.uniforms.mapSurfaceSun={value:MAP_SUN.map(v=>v/len)};
    shader.uniforms.mapSurfaceStrength=strength;
    shader.fragmentShader=varying+'uniform vec3 mapSurfaceSun;uniform float mapSurfaceStrength;\n'+paintedSurfaceGLSL+
      shader.fragmentShader.replace('#include <alphatest_fragment>',`#include <alphatest_fragment>
#ifdef USE_MAP
if(mapSurfaceStrength>0.0) diffuseColor.rgb=mapPaintedSurface(diffuseColor.rgb,${attribute?'vMapPaintedUV':'vMapUv'},mapSurfaceSun,mapSurfaceStrength);
#endif
`);
  };
  return strength;
}

export function selectUnitSun(mirrored){
  const s=MAP_CAMERA_TILT,c=Math.sqrt(1-s*s);
  const ray=[MAP_SUN[0]*(mirrored?-1:1),MAP_SUN[2]*s-MAP_SUN[1]*c,Math.hypot(MAP_SUN[0],MAP_SUN[1])*.72];
  const len=Math.hypot(...ray);
  return ray.map(v=>v/len);
}
