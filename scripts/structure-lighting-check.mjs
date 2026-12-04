import assert from 'node:assert/strict';
import {registerHooks} from 'node:module';
import * as THREE from '../web/vendor/three/three.module.js';
import {applyStructureLighting,structureLightingFrame,structureLightingProfile} from '../web/structure-lighting.js';

const hooks=registerHooks({resolve(specifier,context,next){
  return next(specifier==='/rules.mjs'?new URL('../src/rules.mjs',import.meta.url).href:specifier,context);
}});
const [{drawCityWalls,wallRearTexture},{drawWorldWonder}]=await Promise.all([
  import('../web/siege-art.js'),import('../web/unique-structures.js')
]);
hooks.deregister();

const w=60,h=60,base=new Uint8ClampedArray(w*h*4),idx=(x,y)=>(y*w+x)*4;
for(let y=0;y<h;y++)for(let x=0;x<w;x++){
  const opaque=x>=6&&x<=53&&y>=7&&y<=52;
  const color=y===43&&x===30?[22,22,23]:y===39&&x===29?[30,73,113]:[154+(x%8),130+(x%8),97+(x%8)];
  base.set([...color,opaque?255:0],idx(x,y));
}
function sample(data,x,y){const i=idx(x,y);return Array.from(data.slice(i,i+4));}
for(const kind of ['wall','colosseum']){
  const results=Object.fromEntries(['grass','desert','snow'].map(profile=>{
    const rgba=base.slice();applyStructureLighting(rgba,w,h,kind,profile);return [profile,rgba];
  }));
  const baseline=sample(base,24,50);
  for(const rgba of Object.values(results)){
    for(let i=3;i<base.length;i+=4){
      assert.equal(rgba[i],base[i],'alpha is not changed');
      if(!base[i])assert.deepEqual(rgba.slice(i-3,i+1),base.slice(i-3,i+1));
    }
    assert.deepEqual(sample(rgba,22,8),sample(base,22,8),'preserve the top rim and crest');
    assert.deepEqual(sample(rgba,30,43),sample(base,30,43),'door/arch voids remain dark');
    assert.notDeepEqual(sample(rgba,24,50),baseline,'stone base receives the selected bounce');
  }
  const grass=sample(results.grass,24,50),desert=sample(results.desert,24,50),snow=sample(results.snow,24,50);
  assert(grass[0]<baseline[0]&&grass[1]>baseline[1]);
  assert(desert[0]>baseline[0]&&desert[2]<baseline[2]);
  assert(snow[2]>baseline[2]+8);
}
console.log('PASS alpha and high crests preserved; three localized biome outcomes on stone and footing');

class FakeImage {
  complete=true;
  src='';
  get naturalWidth(){return this.src.includes('/wonders/')?180:60;}
  get naturalHeight(){return 60;}
}
globalThis.Image=FakeImage;
let canvases=0;
globalThis.document={createElement(name){
  assert.equal(name,'canvas');canvases++;
  return {getContext:()=>({drawImage(){},getImageData(_x,_y,width,height){
    return {data:new Uint8ClampedArray(width*height*4).fill(155)};
  },putImageData(){}})};
}};
const draws=[];
const c={globalAlpha:1,save(){},restore(){},drawImage(...args){draws.push(args);}};
const city={tile:0,buildings:['walls'],walls:100},tile={terrain:'grass',visible:true};
const fixture={gpu:{},zoom:2,screen:()=>({x:120,y:100}),game:{map:{tiles:[tile]}},structureLightingTrial:false};
drawCityWalls(fixture,c,city);
const wall=draws.at(-1);assert(wall[0] instanceof FakeImage);
drawWorldWonder(fixture,c,{...tile,district:{kind:'wonder',item:'colosseum'}});
const colosseum=draws.at(-1);assert(colosseum[0] instanceof FakeImage);
fixture.structureLightingTrial=true;
drawCityWalls(fixture,c,city);
const tintedWall=draws.at(-1);assert.notEqual(tintedWall[0],wall[0]);assert.deepEqual(tintedWall.slice(1),wall.slice(1));
const originalTexture=new THREE.Texture(wall[0]);originalTexture.colorSpace=THREE.SRGBColorSpace;
const tintedTexture=wallRearTexture(originalTexture,'grass');
assert.notEqual(tintedTexture,originalTexture);
assert.equal(tintedTexture.image,tintedWall[0],'front and rear consume the same relit bitmap');
assert.equal(originalTexture.image,wall[0],'A/B must never replace the baseline texture source');
assert.equal(tintedTexture.colorSpace,originalTexture.colorSpace);
assert.equal(wallRearTexture(originalTexture,'grass'),tintedTexture);
assert.equal(wallRearTexture(originalTexture,null),originalTexture);
drawWorldWonder(fixture,c,{...tile,district:{kind:'wonder',item:'colosseum'}});
const tintedColosseum=draws.at(-1);assert.notEqual(tintedColosseum[0],colosseum[0]);
assert.equal(tintedColosseum[0].width,colosseum[0].naturalWidth/3);
assert.deepEqual(tintedColosseum.slice(1),colosseum.slice(1));
assert.equal(structureLightingFrame(colosseum[0],'colosseum','grass'),tintedColosseum[0]);
drawWorldWonder(fixture,c,{...tile,district:{kind:'wonder',item:'pyramids'}});
assert(draws.at(-1)[0] instanceof FakeImage,'other wonders remain original');
drawCityWalls({...fixture,gpu:null},c,city);
assert.equal(draws.at(-1)[0],wall[0],'2D fallback remains original');
assert.equal(structureLightingProfile(fixture,{...tile,hidden:true}),null);
assert.equal(structureLightingProfile(fixture,{terrain:'coast'}),null);
assert(canvases<10,'same requests reuse the canvas frames');
fixture.structureLightingTrial=false;
drawCityWalls(fixture,c,city);assert.equal(draws.at(-1)[0],wall[0]);
console.log('PASS front/rear texture parity, untouched source/2D, and fixed Colosseum atlas crop and placement');
