import {cityWallTier} from '/rules.mjs';
import * as THREE from './vendor/three/three.module.js';
import {cityCoreWidth,cityWallWidth,structureDensity} from './structure-layout.js';
import {structureLightingFrame,structureLightingProfile} from './structure-lighting.js';
import {images,WALL_SPLIT} from './structure-bitmaps.js';
export {WALL_SPLIT,drawCityWalls,drawAirport,drawMissileSilo,missileSiloArtReady,siegeArtStatus} from './structure-bitmaps.js';
const textures=new WeakMap(),relitTextures=new WeakMap();
export function wallRearTexture(texture,profile){
  if(!profile)return texture;
  let bank=relitTextures.get(texture);if(!bank){bank=new Map();relitTextures.set(texture,bank);}
  if(bank.has(profile))return bank.get(profile);
  const frame=structureLightingFrame(texture.image,'wall',profile);if(!frame||frame===texture.image)return texture;
  const variant=new THREE.CanvasTexture(frame);variant.colorSpace=texture.colorSpace;bank.set(profile,variant);return variant;
}
export function cityCorePlacement(city,density=0){const walled=!!cityWallTier(city);return {width:cityCoreWidth(walled,density),anchorY:walled?.74:.80};}
export function ensureWallArt(renderer){
  let owned=textures.get(renderer);if(!owned){owned=new Map();textures.set(renderer,owned);}
  for(const city of (renderer.structureCities||renderer.game.cities)){const tile=renderer.game.map.tiles[city.tile],key=cityWallTier(city)?.key;if(!key||owned.has(key)||tile.hidden||!renderer.inView(tile))continue;const texture=new THREE.TextureLoader().load('/assets/siege-aviation/'+key+'.webp',()=>{images.set(key,texture.image);if(renderer.game)renderer.buildStructures();renderer.dirty=true;});texture.colorSpace=THREE.SRGBColorSpace;owned.set(key,texture);}
  return owned;
}
export function wallRearMeshes(renderer){
  for(const [tierKey,texture]of ensureWallArt(renderer)){
    if(!texture.image?.width)continue;const buckets=new Map();
    for(const city of (renderer.structureCities||renderer.game.cities)){
      const tile=renderer.game.map.tiles[city.tile];if(tile.hidden||cityWallTier(city)?.key!==tierKey)continue;
      const p=renderer.position(tile),profile=structureLightingProfile(renderer,tile),key=Math.floor(p.x/960)+':'+Math.floor(p.y/720)+':'+(profile||'original'),width=cityWallWidth(structureDensity(renderer.index,tile)),height=width*texture.image.height/texture.image.width;
      if(!buckets.has(key))buckets.set(key,{vertices:[],cities:[],profile});
      const {vertices,cities}=buckets.get(key);cities.push(city.id);
      for(const [u,v]of [[0,WALL_SPLIT],[1,WALL_SPLIT],[0,0],[0,0],[1,WALL_SPLIT],[1,0]]){
        const rise=height*(.54-v);vertices.push(p.x+(u-.5)*width,renderer.heightAt(tile)+rise*.8+4.8,p.y-rise*.6+6.4,u,1-v);
      }
    }
    for(const {vertices,cities,profile} of buckets.values()){
      const positions=[],uvs=[];
      for(let i=0;i<vertices.length;i+=5){positions.push(...vertices.slice(i,i+3));uvs.push(...vertices.slice(i+3,i+5));}
      const geometry=new THREE.BufferGeometry();geometry.setAttribute('position',new THREE.Float32BufferAttribute(positions,3));geometry.setAttribute('uv',new THREE.Float32BufferAttribute(uvs,2));geometry.setAttribute('color',new THREE.Float32BufferAttribute(new Float32Array(positions.length/3*4).fill(1),4));geometry.computeBoundingSphere();const material=new THREE.MeshBasicMaterial({map:wallRearTexture(texture,profile),transparent:true,alphaTest:.12,side:THREE.DoubleSide,forceSinglePass:true,toneMapped:false,vertexColors:true});material.onBeforeCompile=shader=>{shader.fragmentShader=shader.fragmentShader.replace('#include <map_fragment>','#include <map_fragment>\n#ifdef USE_COLOR_ALPHA\nif(vColor.a<.5)diffuseColor.rgb=vec3(dot(diffuseColor.rgb,vec3(.299,.587,.114)));\n#endif');};const mesh=new THREE.Mesh(geometry,material);mesh.name='city-wall-rear';mesh.renderOrder=24;mesh.userData.wallCities=cities;renderer.structureGroup.add(mesh);
    }
  }
  updateWallRearHealth(renderer);
}
export function updateWallRearHealth(renderer){
  const cities=new Map((renderer.structureCities||renderer.game.cities).map(city=>[city.id,city]));
  const ramparts=renderer.riverlands?.streets?.ramparts;
  for(const mesh of renderer.structureGroup.children){
    if(mesh.name!=='city-wall-rear')continue;
    const flags=mesh.userData.wallCities.map(id=>ramparts?.has(id)?0:cities.get(id)?.walls>0?1:.32);
    const key=flags.join(':');
    if(mesh.userData.wallHealth===key)continue;
    mesh.userData.wallHealth=key;
    const color=mesh.geometry.attributes.color;
    flags.forEach((alpha,index)=>{for(let vertex=0;vertex<6;vertex++)color.setW(index*6+vertex,alpha);});
    color.needsUpdate=true;
  }
}
