// Geometry and moving parts require only Node. --render adds a local contact
// sheet via the project's optional browser runtime, without opening a game.
import assert from 'node:assert/strict';
import {mkdir, readFile, writeFile} from 'node:fs/promises';
import * as T from '../web/vendor/three/three.module.js';
import * as factory from '../web/spacecraft.js';

const sizes = {
  createLaunchVehicle:[6.36,60,6.36], createLaunchPad:[28.58,69.07,23.42],
  createLander:[5.95,6.03,5.95], createHabitat:[25.95,12.25,14.7],
  createProbe:[22.58,7.83,25.01], createRover:[2.12,2.22,2.96]
};
const bounds=g=>new T.Box3().setFromObject(g,true);
const near=(a,b,epsilon=.015)=>assert(Math.abs(a-b)<epsilon,a+' differs from '+b);
const rigs={};
for(const [key,target] of Object.entries(sizes)){
  const g=rigs[key]=factory[key](T);
  const extent=bounds(g),size=extent.getSize(new T.Vector3()).toArray();
  size.forEach((v,i)=>near(v,target[i]));
  if(key!=='createProbe')near(extent.min.y,key==='createLaunchPad'?-4:0);
  let calls=0,triangles=0;
  g.traverse(o=>{
    if(!o.isMesh)return;
    const geometry=o.geometry,index=geometry.index;
    assert(index&&index.count%3===0);
    for(const attribute of Object.values(geometry.attributes)) {
      assert.equal(attribute.count,geometry.attributes.position.count);
      assert(attribute.array.every(Number.isFinite));
    }
    assert(index.array.every(i=>i<geometry.attributes.position.count));
    triangles+=index.count/3;calls++;
  });
  assert(calls>0&&calls<=24&&triangles<30000);
  console.log('PASS',key,calls,'draw calls,',triangles,'triangles');
}
const {createLaunchPad:pad,createLaunchVehicle:rocket,createLander:lander,createProbe:probe,createRover:rover}=rigs;
assert.equal(rocket.userData.nozzles.length,5);
assert(rocket.userData.nozzles.every(([x,y,z])=>y===0&&Math.hypot(x,z)+.86<3));
assert.deepEqual(lander.userData.nozzles,[[0,.47,0]]);
assert.deepEqual(probe.userData.nozzles,[[0,4,-12.5]]);
// The swept envelope includes the four fins, even as they pass the walkways.
pad.userData.open(1);
for(const group of pad.children){
  if(group.name.startsWith('umbilical'))assert(bounds(group).max.x<-4.4);
  if(group.name.startsWith('hold-down')) {
    const b=bounds(group);
    assert(Math.max(b.min.x,b.min.z,-b.max.x,-b.max.z)>3.35);
  }
}
pad.userData.open(0);
near(bounds(pad.getObjectByName('umbilical-0')).max.x,-3.065);
console.log('PASS nozzle origins, retractable hold-downs and gantry clearance');
let span=0;
for(let i=0;i<=12;i++){
  probe.userData.deploy(i/12);
  const width=bounds(probe.getObjectByName('port-array')).getSize(new T.Vector3()).x;
  assert(width>span);span=width;
  rover.userData.drive(i*.117);
  near(bounds(rover).min.y,0,.007);
}
assert(span>9.5);
assert.equal(rover.children.length,7);
for(const wheel of rover.children.slice(1))near(wheel.rotation.x,12*.117/.34);
console.log('PASS hinged solar panels, wheel travel and ground contact');
const bake=process.argv.includes('--bake-map');
if(process.argv.includes('--render')||bake)await render();

async function render(){
  const {default:runtime}=await import('./browser-runtime.cjs');
  const root=new URL('../web/',import.meta.url);
  const out=new URL('../output/playwright/spacecraft/',import.meta.url);
  const browser=await runtime.load('playwright').chromium.launch({
    executablePath:runtime.chromiumExecutable(),args:['--use-angle=swiftshader','--enable-unsafe-swiftshader']
  });
  try{
    const page=await browser.newPage();
    const errors=[];
    page.on('pageerror',error=>errors.push(error.message));
    page.on('console',m=>{if(m.type()==='error')errors.push(m.text());});
    await page.route('**/*',async route=>{
      const url=new URL(route.request().url());
      if(url.host!=='spacecraft.test')return route.abort();
      if(url.pathname==='/')return route.fulfill({contentType:'text/html',body:'<!doctype html><link rel="icon" href="data:,">'});
      if(!['/spacecraft.js','/vendor/three/three.module.js','/vendor/three/three.core.js'].includes(url.pathname))return route.abort();
      await route.fulfill({body:await readFile(new URL(url.pathname.slice(1),root)),contentType:'application/javascript'});
    });
    await page.goto('http://spacecraft.test/');
    const files=await page.evaluate(async bake=>{
      const T=await import('/vendor/three/three.module.js');
      const craft=await import('/spacecraft.js');
      const gpu=new T.WebGLRenderer({antialias:true,alpha:true,preserveDrawingBuffer:true});
      gpu.setSize(720,720);
      gpu.toneMapping=T.ACESFilmicToneMapping;
      gpu.toneMappingExposure=1.11;
      const scene=new T.Scene(),camera=new T.PerspectiveCamera(38,1,.02,350);
      scene.background=new T.Color(0x142336);
      const sun=new T.DirectionalLight(0xffefdf,3.6),rim=new T.DirectionalLight(0x87c5ff,1.72);
      sun.position.set(-4,5,4);rim.position.set(3,3,-4);
      scene.add(sun,rim,new T.HemisphereLight(0xbed7ff,0x6a7181,1.16));
      const sheet=Object.assign(document.createElement('canvas'),{width:1080,height:720});
      const ctx=sheet.getContext('2d'),images={};
      ctx.imageSmoothingQuality='high';
      const models={};
      for(const key of Object.keys(craft))models[key]=craft[key](T);
      const shots=[
        ['pad',['createLaunchPad','createLaunchVehicle'],[39,68,105],[-3,31,0]],
        ['rocket',['createLaunchVehicle'],[12,-4,24],[0,6,0]],
        ['lander',['createLander'],[5.7,5.9,11.9],[0,2.87,0]],
        ['habitat',['createHabitat'],[19,17,40],[0,4,0]],
        ['rover',['createRover'],[3.2,3.3,4.8],[0,1.1,0]],
        ['probe',['createProbe'],[-29,20,31],[0,4,0]]
      ];
      for(const [i,[name,keys,eye,target]] of shots.entries()){
        const nodes=keys.map(key=>models[key]);
        scene.add(...nodes);
        camera.position.set(...eye);camera.lookAt(...target);
        gpu.render(scene,camera);
        images[name]=gpu.domElement.toDataURL('image/jpeg',.94);
        ctx.drawImage(gpu.domElement,360*(i%3),360*Math.floor(i/3),360,360);
        scene.remove(...nodes);
      }
      images.sheet=sheet.toDataURL('image/jpeg',.94);
      if(bake){
        const side=new T.OrthographicCamera(-5,5,31,-31,.5,300);
        side.position.set(28,33,98);side.lookAt(0,30,0);
        scene.background=null;scene.add(models.createLaunchVehicle);
        gpu.setSize(140,868);gpu.render(scene,side);
        images.ascent=gpu.domElement.toDataURL('image/webp',.97);
      }
      const assets=new Set();
      for(const g of Object.values(models))g.traverse(o=>{
        if(o.isMesh){assets.add(o.geometry);assets.add(o.material);}
      });
      for(const item of assets)item.dispose();
      if(gpu.info.memory.geometries)throw Error('Geometry was not disposed');
      gpu.dispose();gpu.forceContextLoss();
      return images;
    },bake);
    assert.deepEqual(errors,[]);
    await mkdir(out,{recursive:true});
    for(const [key,data] of Object.entries(files)){
      const bytes=Buffer.from(data.split(',')[1],'base64');
      assert(bytes.length>5000);
      if(key==='ascent'){
        assert(data.startsWith('data:image/webp;'));
        await writeFile(new URL('assets/world-systems/ascent.webp',root),bytes);
      }else await writeFile(new URL(key+'.jpg',out),bytes);
    }
    console.log('PASS isolated WebGL contact sheet and geometry disposal:',new URL('sheet.jpg',out).href);
  }finally{
    await browser.close();
  }
}
