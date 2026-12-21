import * as THREE from './vendor/three/three.module.js';
import {GLTFLoader} from './vendor/three/addons/loaders/GLTFLoader.js';

// A small orthographic pass keeps the mesh in the same coordinates as the
// trajectory. It shares the map context and does no work on ordinary frames.
function makeLayer(){
  const scene=new THREE.Scene(),camera=new THREE.OrthographicCamera(0,1,0,-1,.1,2000);
  camera.position.z=800;
  const key=new THREE.DirectionalLight(0xfff0d6,4.1),rim=new THREE.DirectionalLight(0xc4e5ff,3);
  key.position.set(-3,4,3);rim.position.set(2,3,-2);
  scene.add(new THREE.HemisphereLight(0xf0f6ff,0x9195b0,1.45),key,rim);
  return {scene,camera,sources:new Map(),pool:[],count:0};
}
export function resetStrikeModels(r){
  const layer=r.strikeModels;
  if(!layer)return;
  for(let i=0;i<layer.count;i++)layer.pool[i].visible=false;
  layer.count=0;
}
export function disposeStrikeModels(r){
  const layer=r.strikeModels;
  if(!layer)return;
  for(const source of layer.sources.values())if(source.mesh){
    source.mesh.geometry.dispose();source.mesh.material.dispose();
  }
  for(const mesh of layer.pool)mesh.material.dispose();
  r.strikeModels=null;
}
export function strikeBody(r,c,item,x,y,length,angle,roll,rimY){
  if(x<-length||y<-length||x>r.width+length||y>r.height+length)return;
  const layer=r.strikeModels??=makeLayer(),id=item==='hydrogenbomb'?item:'atomicbomb';
  let source=layer.sources.get(id);
  if(!source){
    const path='/assets/air-warfare/'+id;
    source={profile:new Image()};source.profile.src=path+'-profile.webp';
    layer.sources.set(id,source);
    if(r.mode!=='2d')new GLTFLoader().loadAsync(path+'.glb').then(({scene})=>{
      const mesh=scene.children[0];
      if(layer!==r.strikeModels){mesh.geometry.dispose();mesh.material.dispose();return;}
      source.mesh=mesh;r.unitFrame=true;
    }).catch(error=>console.warn('Strike model unavailable',error));
  }
  if(!source.mesh){
    if(!source.profile.naturalWidth)return;
    c.save();
    if(rimY!=null){c.beginPath();c.rect(0,0,r.width,rimY);c.clip();}
    c.translate(x,y);c.rotate(angle+Math.PI/2);
    const h=length*1.06,w=h*112/256;
    c.drawImage(source.profile,-w/2,-h/2,w,h);c.restore();
    return;
  }
  let mesh=layer.pool[layer.count++];
  if(!mesh){
    mesh=source.mesh.clone();
    mesh.material=source.mesh.material.clone();
    mesh.material.clippingPlanes=[new THREE.Plane(new THREE.Vector3(0,1,0),0)];
    layer.pool.push(mesh);layer.scene.add(mesh);
  }
  mesh.visible=true;mesh.geometry=source.mesh.geometry;
  mesh.position.set(x,-y,0);mesh.scale.setScalar(length);
  mesh.rotation.set(.08,roll,-angle-Math.PI/2,'ZXY');
  mesh.material.clippingPlanes[0].constant=rimY??r.height+length;
}
export function renderStrikeModels(r){
  const layer=r.strikeModels;
  if(!layer?.count)return;
  const {camera,scene}=layer,gpu=r.gpu,clear=gpu.autoClear,clip=gpu.localClippingEnabled;
  camera.right=r.width;camera.bottom=-r.height;camera.updateProjectionMatrix();
  try{
    gpu.autoClear=false;gpu.localClippingEnabled=true;gpu.clearDepth();gpu.render(scene,camera);
  }finally{gpu.autoClear=clear;gpu.localClippingEnabled=clip;}
}
