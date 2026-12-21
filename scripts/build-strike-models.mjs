// Rebuild both map GLBs and their transparent UI/2D renders from one source.
import {readFile,writeFile} from 'node:fs/promises';
import * as T from '../web/vendor/three/three.module.js';
import runtime from './browser-runtime.cjs';
const root=new URL('../web/',import.meta.url);
const folder=new URL('assets/air-warfare/',root);
const tau=Math.PI*2;
function model(fusion){
  const attributes=[[],[],[]],indices=[];
  const steel=0xa8b6bd,charcoal=0x222b36,brass=0xfeb748;
  function mesh(geo,paint){
    const c=new T.Color(paint),offset=attributes[0].length/3;
    const {position,normal}=geo.attributes;
    attributes[0].push(...position.array);attributes[1].push(...normal.array);
    for(let i=0;i<position.count;i++)attributes[2].push(c.r,c.g,c.b);
    if(geo.index)for(const i of geo.index.array)indices.push(offset+i);
    else for(let i=0;i<position.count;i++)indices.push(offset+i);
  }
  const lathe=(paint,...points)=>mesh(new T.LatheGeometry(points.map(([y,r])=>new T.Vector2(r,y)),36),paint);
  function band(y,r,h,paint){
    lathe(paint,[y-h*.5,r*.94],[y-h*.4,r],[y+h*.4,r],[y+h*.5,r*.94]);
  }
  function rail(angle,r,y,w,h,d,paint){
    mesh(new T.BoxGeometry(w,h,d).translate(0,y,r).rotateY(angle),paint);
  }
  // Local +Y is the nose. Distinct silhouettes must survive at map scale.
  const R=fusion?.102:.089,base=fusion?0xe3e8e7:0x65734e;
  lathe(charcoal,[-.5,0],[-.5,.064],[-.49,.066],[-.45,.056],[-.427,.065],[-.427,0]);
  band(-.477,.067,.009,steel);
  lathe(base,[-.446,0],[-.446,.075],[-.39,R],[-.04,R],[.175,R],[.189,.96*R],[.19,0]);
  band(-.425,.087,.031,charcoal);
  for(const y of [-.382,-.366,-.092,.145,.173])band(y,R+.004,.008,steel);
  if(fusion){
    lathe(charcoal,[.18,.098],[.254,.078],[.29,.077],[.31,.069]);
    band(.203,.097,.019,0x35dfef);
    lathe(0xf6f0dc,[.287,.078],[.345,.07],[.39,.057],[.443,.033],[.5,0]);
    band(.314,.078,.021,0xde3924);
    band(-.208,.105,.118,charcoal);
    for(const y of [-.27,-.154,.061])band(y,.107,.016,0x31c9dc);
    for(let i=0;i<12;i++)rail(i*tau/12,.105,-.208,.014,.078,.004,steel);
  }else{
    lathe(0xf5c059,[.179,R],[.235,.082],[.25,.078]);
    lathe(0x9b2723,[.24,.081],[.295,.075],[.367,.06],[.446,.032],[.5,0]);
    band(.274,.08,.025,0xfff0c8);
    band(-.234,.093,.074,charcoal);
    for(const y of [-.273,-.192,.088])band(y,.094,.018,brass);
  }
  for(let i=0;i<4;i++){
    const a=i*tau/4+Math.PI/4;
    rail(a,R,-.006,.017,.244,.014,steel);
    rail(a,R+.005,-.006,.009,.202,.013,charcoal);
    const fin=new T.Shape();
    fin.moveTo(R-.014,-.441);fin.lineTo(fusion?.182:.166,-.469);
    fin.lineTo(fusion?.182:.156,fusion?-.36:-.402);
    fin.lineTo(R-.01,fusion?-.211:-.277);
    const geometry=new T.ExtrudeGeometry(fin,{depth:.012,bevelSize:.003,bevelThickness:.003,bevelSegments:1});
    mesh(geometry.translate(0,0,-.006).rotateY(a),fusion?0xcb4322:brass);
    rail(i*tau/4,R+.001,-.316,.031,.061,.009,charcoal);
    for(let j=0;j<3;j++)rail(i*tau/4,R+.007,-.332+j*.016,.026,.004,.003,steel);
  }
  return {attributes,indices};
}
// One indexed, vertex-colored primitive. Geometry can also be edited in Blender.
async function save(name){
  const {attributes,indices}=model(name==='hydrogenbomb');
  const buffers=[],bufferViews=[],accessors=[];
  let offset=0;
  for(const [i,values] of [...attributes,indices].entries()){
    const floats=i<3,arr=floats?new Float32Array(values):new Uint16Array(values);
    buffers.push(Buffer.from(arr.buffer));
    bufferViews.push({buffer:0,byteOffset:offset,byteLength:arr.byteLength,target:floats?34962:34963});
    offset+=arr.byteLength;
    const view={bufferView:i,componentType:floats?5126:5123,count:arr.length/(floats?3:1),type:floats?'VEC3':'SCALAR'};
    if(!i){
      const b=new T.Box3().setFromArray(arr);view.min=b.min.toArray();view.max=b.max.toArray();
    }
    accessors.push(view);
  }
  const json={asset:{version:'2.0',generator:'CivBench'},scene:0,scenes:[{nodes:[0]}],nodes:[{mesh:0,name}],
    meshes:[{primitives:[{attributes:{POSITION:0,NORMAL:1,COLOR_0:2},indices:3,material:0}]}],
    materials:[{pbrMetallicRoughness:{metallicFactor:.24,roughnessFactor:.43}}],
    accessors,bufferViews,buffers:[{byteLength:offset}]};
  const bytes=Buffer.from(JSON.stringify(json)),meta=Buffer.concat([bytes,Buffer.alloc((-bytes.length)&3,32)]);
  const ints=(...values)=>Buffer.from(new Uint32Array(values).buffer);
  const binary=Buffer.concat([...buffers,Buffer.alloc((-offset)&3)]);
  const glb=Buffer.concat([ints(0x46546c67,2,28+meta.length+binary.length,meta.length,0x4e4f534a),meta,ints(binary.length,0x004e4942),binary]);
  await writeFile(new URL(name+'.glb',folder),glb);
  console.log(name,indices.length/3,'triangles',glb.length,'bytes');
}
const names=['atomicbomb','hydrogenbomb'];
for(const name of names)await save(name);
const browser=await runtime.load('playwright').chromium.launch({executablePath:runtime.chromiumExecutable(),args:['--use-angle=swiftshader','--enable-unsafe-swiftshader']});
try{
  const page=await browser.newPage();
  await page.route('**/*',async route=>{
    const url=new URL(route.request().url());
    if(url.host!=='models.test')return route.abort();
    if(url.pathname==='/')return route.fulfill({contentType:'text/html',body:'<!doctype html>'});
    const file=new URL(url.pathname.slice(1),root);
    if(!file.href.startsWith(root.href))return route.abort();
    await route.fulfill({body:await readFile(file),contentType:url.pathname.endsWith('.glb')?'model/gltf-binary':'application/javascript'});
  });
  await page.goto('http://models.test/');
  const output=await page.evaluate(async names=>{
    const T=await import('/vendor/three/three.module.js');
    const {GLTFLoader}=await import('/vendor/three/addons/loaders/GLTFLoader.js');
    const renderer=new T.WebGLRenderer({antialias:true,alpha:true,preserveDrawingBuffer:true});
    const scene=new T.Scene(),camera=new T.OrthographicCamera(-.53,.53,.53,-.53,.01,8);
    camera.position.z=3;
    const sun=new T.DirectionalLight(0xfff0d6,3.9),rim=new T.DirectionalLight(0xc4e5ff,3);
    sun.position.set(-3,4,3);rim.position.set(2,3,-2);
    scene.add(new T.HemisphereLight(0xf0f6ff,0x9195b0,1.41),sun,rim);
    const files={};
    for(const name of names){
      const {scene:m}=await new GLTFLoader().loadAsync('/assets/air-warfare/'+name+'.glb');
      scene.add(m);
      for(const icon of [false,true]){
        const w=icon?256:112,h=256,s=icon?.46:.53;
        camera.left=-s*w/h;camera.right=-camera.left;camera.top=s;camera.bottom=-s;camera.updateProjectionMatrix();
        renderer.setSize(w,h);m.rotation.set(icon?.19:0,.52,icon?-.75:0,'ZXY');
        renderer.render(scene,camera);
        files[name+(icon?'-medal':'-profile')+'.webp']=renderer.domElement.toDataURL('image/webp',.97).split(',')[1];
      }
      scene.remove(m);
    }
    return files;
  },names);
  for(const [file,b64] of Object.entries(output))await writeFile(new URL(file,folder),Buffer.from(b64,'base64'));
}finally{await browser.close();}
