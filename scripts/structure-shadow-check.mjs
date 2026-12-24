import assert from 'node:assert/strict';
import {register} from 'node:module';
import {pathToFileURL} from 'node:url';
const root=pathToFileURL(process.cwd()+'/').href;
register('data:text/javascript,'+encodeURIComponent(`export async function resolve(s,c,n){if(s==='/rules.mjs')return n(${JSON.stringify(root)}+'src/rules.mjs',c);return n(s,c);}`));
const {structureShadowCasterKind,structureShadowCasterKey,groundShadowRay,projectStructureShadow}=await import('../web/structure-shadow.js');
const {WORLD_LIGHTING,bakeWorldLighting,bindWorldLighting,worldLightingSteps}=await import('../web/world-lighting.js');
const {groundMaterial}=await import('../web/terrain-art.js');
const THREE=await import('../web/vendor/three/three.module.js');
const sun=WORLD_LIGHTING.sun,ray={x:-sun[0]/sun[1],z:-sun[2]/sun[1]},near=(actual,expected)=>assert.ok(Math.abs(actual-expected)<.24,[actual,expected]);
const flat=groundShadowRay(0,0,20,ray,()=>0),up=groundShadowRay(0,0,40,ray,x=>20+x*.5),down=groundShadowRay(0,0,40,ray,x=>20-x*.5);
near(flat.drop,20);near(up.drop,20/(1+ray.x*.5));near(down.drop,20/(1-ray.x*.5));
assert(flat.x>0&&flat.z>0&&up.drop<flat.drop&&down.drop>flat.drop);
const clipped=groundShadowRay(0,0,20,ray,x=>x>7?null:0);
assert(clipped.clipped&&clipped.x<=7&&clipped.x>6.7);
assert.equal(groundShadowRay(0,0,20,ray,()=>null),null,'missing receiver must stop a sample');
const mine={id:0,terrain:'grass',improvement:'mine'},wonder={id:1,terrain:'plains',district:{kind:'wonder',item:'colosseum'}},wall={id:2,terrain:'plains',cityId:8},city={id:8,tile:2,wallLevel:3,walls:60};
assert.equal(structureShadowCasterKind(mine),'mine');
assert.equal(structureShadowCasterKind(wonder),'colosseum');
assert.equal(structureShadowCasterKind(wall,city),'wall');
for(const hidden of [{...mine,hidden:true},{...mine,visible:false},{...mine,terrain:'coast'},null])assert.equal(structureShadowCasterKind(hidden),null);
assert.equal(structureShadowCasterKind(wall,{...city,remembered:true}),null);
assert.notEqual(structureShadowCasterKey(wall,city),structureShadowCasterKey({...wall,id:3},city));
assert.notEqual(structureShadowCasterKey(wall,city),structureShadowCasterKey(wall,{...city,walls:0}));
assert.notEqual(structureShadowCasterKey(mine),structureShadowCasterKey({...mine,pillaged:true}));
assert.equal(structureShadowCasterKind({terrain:'grass',construction:{kind:'wonder',item:'colosseum'}}),null);
const width=8,height=5,step=Math.sqrt(3)*35,period=width*step,tiles=[mine,wonder,wall];
const surface=(x,z)=>4+3*Math.sin(x/period*Math.PI*2)+z*.014;
const cam={x:90,y:60};
const makeRenderer=(shift=0,opts={})=>({
  game:{map:{wrapX:true,width,height,tiles},cities:[city]},structureCities:[city],
  position:t=>({x:75+t.id*step+shift,y:90}),cam:{...cam},zoom:1,structureShadowTrial:true,
  tileAtWorld:()=>({terrain:'grass'}),surfaceHeight:surface,heightAt:()=>4,...opts
});
const r=makeRenderer(),m=projectStructureShadow(r,mine,null,sun);
assert(m?.patches.length===2&&m.samples.rays===16&&m.samples.reach>12);
assert(m.patches[0].polygon.length>=7);
const wrapped=projectStructureShadow(makeRenderer(period),mine,null,sun);
assert.equal(wrapped.patches[0].polygon.length,m.patches[0].polygon.length);
for(let i=0;i<m.patches[0].polygon.length;i++){
  near(wrapped.patches[0].polygon[i].x-m.patches[0].polygon[i].x,period);
  near(wrapped.patches[0].polygon[i].z,m.patches[0].polygon[i].z);
}
const fog=projectStructureShadow(makeRenderer(0,{tileAtWorld:()=>({hidden:true,terrain:'mountain'}),surfaceHeight:()=>99}),mine,null,sun);
assert.equal(fog.patches.length,0);assert.equal(fog.samples.rays,0);
const destroyed=projectStructureShadow(r,wall,{...city,walls:0},sun),full=projectStructureShadow(r,wall,city,sun);
assert(destroyed.samples.reach<full.samples.reach*.55&&full.patches.length===6);
const changed=r=>{r.cam.x+=99;r.cam.y-=59;r.zoom=2;};
const before=projectStructureShadow(r,mine,null,sun);changed(r);assert.deepEqual(projectStructureShadow(r,mine,null,sun),before,'projection cannot depend on camera');

let canvases=0,polygons=0;
globalThis.document={createElement(){
  let painted=false;const canvas={width:0,height:0,getContext(){return {
    save(){},restore(){},translate(){},rotate(){},scale(){},beginPath(){},moveTo(){},lineTo(){},closePath(){},fill(){polygons++;painted=true;},fillRect(){},
    createRadialGradient(){return {addColorStop(){}};},createLinearGradient(){return {addColorStop(){}};},
    getImageData(_x,_y,w,h){const data=new Uint8ClampedArray(w*h*4);if(painted)data[3]=200;return {data};}
  };}};canvases++;return canvas;
}};
const old=bakeWorldLighting(makeRenderer(0,{structureShadowTrial:false}));
// Ordinary AO and cast shadows write directly to the packed channels.
const channel=(image,i)=>image.data.some((v,k)=>k%4===i&&v>0);
assert(channel(old.texture.image,0)&&channel(old.texture.image,1));
assert.equal(canvases,0);assert.equal(polygons,0);assert.equal(old.stats.projectedStructures,0);assert.equal(old.stats.projectedBytes,0);assert.equal(old.projectedTexture,null);
const trial=bakeWorldLighting(r);assert.equal(canvases,1);assert(polygons>=10,'projection must paint only the dedicated mask');
assert(channel(trial.texture.image,0),'projected structures must keep contact occlusion');
assert(!channel(trial.texture.image,1),'projected structures must not also cast a second ground shadow');
assert.equal(trial.stats.projectedStructures,3);
assert.deepEqual(trial.stats.shadowTrial.counts,{mine:1,wall:1,colosseum:1});
assert(Object.values(trial.stats.shadowTrial.samples).every(s=>s.dx>0&&s.dz>0&&s.patches>0));
assert.equal(trial.stats.bytes,old.stats.bytes,'legacy atlas must remain the same size');
assert.equal(trial.stats.projectedBytes,trial.stats.width*trial.stats.height,'opt-in mask must use one byte per texel');
assert.equal(trial.projectedTexture.format,THREE.RedFormat);
assert.equal(trial.projectedTexture.image.data[0],200,'projected mask must retain the canvas alpha');
assert.equal(trial.texture.image.data[1],0,'projected silhouettes must not darken the legacy G channel');
const material=groundMaterial(new THREE.Texture(),new THREE.Texture());
bindWorldLighting(material,old);
const shader={uniforms:{},vertexShader:'#include <begin_vertex>',fragmentShader:'#include <lights_fragment_end>'};
material.onBeforeCompile(shader);
assert.equal(shader.uniforms.projectedShadowEnabled.value,0);
assert.match(shader.fragmentShader,/indirectDiffuse\*=1\.0-structureShade\*\.73/);
bindWorldLighting(material,trial);
assert.equal(shader.uniforms.projectedShadowEnabled.value,1);
assert.equal(shader.uniforms.projectedShadowMap.value,trial.projectedTexture);
bindWorldLighting(material,old);
assert.equal(shader.uniforms.projectedShadowEnabled.value,0);
assert.equal(shader.uniforms.projectedShadowMap.value,null);
// A zoom may be interrupted or resumed between any two slices. Both
// paths must leave the same channels as an uninterrupted first load.
const paused=worldLightingSteps(r);
assert.equal(paused.next().done,false);
paused.return();
const steps=worldLightingSteps(r);
let part=steps.next(),slices=1;
while(!part.done){part=steps.next();slices++;}
assert(slices>1);
assert.deepEqual(part.value.texture.image.data,trial.texture.image.data);
assert.deepEqual(part.value.projectedTexture.image.data,trial.projectedTexture.image.data);
part.value.dispose();
material.dispose();
trial.dispose();old.dispose();
console.log(JSON.stringify({flat:flat.drop,uphill:up.drop,downhill:down.drop,counts:trial.stats.shadowTrial.counts,polygons,bakedBytes:trial.stats.bytes,projectedBytes:trial.stats.projectedBytes}));
