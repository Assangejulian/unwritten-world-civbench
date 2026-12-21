// Render both painted-map sprites from the actual shared map geometry.
import assert from 'node:assert/strict';
import {readFile,writeFile} from 'node:fs/promises';
import runtime from './browser-runtime.cjs';

const root=new URL('../web/',import.meta.url);
const modules=new Set(['fortification-models.js','vendor/three/three.module.js','vendor/three/three.core.js']);
const browser=await runtime.load('playwright').chromium.launch({headless:true,executablePath:runtime.chromiumExecutable(),args:['--disable-background-networking','--use-angle=d3d11','--enable-gpu','--ignore-gpu-blocklist']});
try{
 const page=await browser.newPage();
 await page.route('**/*',async route=>{
  const url=new URL(route.request().url()),id=url.pathname.slice(1);
  if(url.origin!=='http://render.test')return route.abort();
  if(!id)return route.fulfill({contentType:'text/html',body:'<!doctype html>'});
  if(!modules.has(id))return route.abort();
  return route.fulfill({contentType:'application/javascript',body:await readFile(new URL(id,root))});
 });
 await page.goto('http://render.test');
 for(const damaged of [false,true]){
  const {data,triangles}=await page.evaluate(async damaged=>{
   const T=await import('/vendor/three/three.module.js'),{depotModel}=await import('/fortification-models.js');
   const scene=new T.Scene(),camera=new T.OrthographicCamera(-20,20,26,-14,.01,300);
   camera.position.set(0,63,85);camera.lookAt(0,0,0);
   const {geometry,material}=depotModel(true,damaged);
   const mesh=new T.Mesh(geometry,material);
   scene.add(mesh,new T.HemisphereLight(0xfff1dd,0xc8b496,1.4));
   const sun=new T.DirectionalLight(0xfff0d4,2.1);sun.position.set(-39,67,21);scene.add(sun);
   const renderer=new T.WebGLRenderer({alpha:true,preserveDrawingBuffer:true,antialias:true});
   renderer.setSize(384,384,false);renderer.render(scene,camera);
   const data=renderer.domElement.toDataURL('image/webp',.96).split(',')[1];
   renderer.dispose();
   return {data,triangles:geometry.index?geometry.index.count/3:geometry.attributes.position.count/3};
  },damaged);
  const file=damaged?'depot-damaged.webp':'depot.webp',bytes=Buffer.from(data,'base64');
  assert.equal(bytes.toString('ascii',8,12),'WEBP');assert(bytes.length>1000);
  await writeFile(new URL('assets/fortifications/'+file,root),bytes);
  console.log(file,triangles,'triangles',bytes.length,'bytes');
 }
}finally{await browser.close()}
