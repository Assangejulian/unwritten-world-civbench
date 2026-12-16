import * as THREE from './vendor/three/three.module.js';
import {GLTFLoader} from './vendor/three/addons/loaders/GLTFLoader.js';

export async function loadMiniature(path){
  // Decode the packed atlas directly: the desktop host only allows same-origin fetches.
  const loader=new GLTFLoader().register(parser=>({
    name:'MiniatureAtlas',
    async loadTexture(index){
      const image=parser.json.images[parser.json.textures[index].source];
      const bytes=await parser.getDependency('bufferView',image.bufferView);
      const bitmap=await createImageBitmap(new Blob([bytes],{type:image.mimeType}),{colorSpaceConversion:'none'});
      const texture=new THREE.Texture(bitmap);
      texture.flipY=false;
      texture.wrapS=texture.wrapT=THREE.RepeatWrapping;
      texture.anisotropy=4;
      texture.needsUpdate=true;
      return texture;
    }
  }));
  const {scene}=await loader.loadAsync(path),mesh=scene.children[0];
  if(scene.children.length!==1||!mesh?.isMesh||!mesh.material.map||!mesh.geometry.hasAttribute('color')){
    throw Error('Incomplete miniature: '+path);
  }
  mesh.geometry.computeBoundingBox();
  return mesh;
}
