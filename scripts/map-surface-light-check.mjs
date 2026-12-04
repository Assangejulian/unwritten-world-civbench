import assert from 'node:assert/strict';
import {bindPaintedSurface,MAP_SUN,selectUnitSun} from '../web/map-surface-light.js';
const a=selectUnitSun(false),b=selectUnitSun(true);
assert.equal(a[0],-b[0]);assert.deepEqual(a.slice(1),b.slice(1));
assert(a[0]<0&&a[1]<0&&a[2]>0);assert(Math.abs(Math.hypot(...a)-1)<1e-12);
const original='\n#include <begin_vertex>\n',originalFrag='\n#include <alphatest_fragment>\n';
for(const attribute of [null,'surfaceUV']){
  const m={userData:{},customProgramCacheKey:()=> 'old-shader',onBeforeCompile(shader){shader.fragmentShader+='\n// preserved previous modifier';}};
  const strength=bindPaintedSurface(m,attribute);
  const shader={uniforms:{},vertexShader:original,fragmentShader:originalFrag};
  m.onBeforeCompile(shader);
  assert.equal(shader.uniforms.mapSurfaceStrength,strength);
  assert.deepEqual(shader.uniforms.mapSurfaceSun.value,MAP_SUN.map(v=>v/Math.hypot(...MAP_SUN)));
  assert.match(shader.fragmentShader,/preserved previous modifier/);
  assert.match(shader.fragmentShader,/include <alphatest_fragment>/);
  assert.match(shader.fragmentShader,attribute?/vMapPaintedUV,mapSurfaceSun/:/vMapUv,mapSurfaceSun/);
  assert.match(m.customProgramCacheKey(),/^old-shader\|painted-surface/);
  assert.equal(shader.vertexShader!==original,!!attribute);
}
console.log('Map surface light: mirrored units, shared sun, shader composition and uniform-only switching passed');
