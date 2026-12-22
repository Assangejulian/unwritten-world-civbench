// Orthographic map sprites. Keep the plate empty and the five selectable
// airframes separate; the painted renderer never fetches a model.
import {spawn} from 'node:child_process';
import {once} from 'node:events';
import {writeFile} from 'node:fs/promises';
import assert from 'node:assert/strict';
import runtime from './browser-runtime.cjs';
import {airfield} from '../web/structure-layout.js';

const root=new URL('../',import.meta.url);
const preview=spawn(process.execPath,['art-source/map-3d/preview.mjs','0'],{cwd:root,stdio:['ignore','pipe','inherit']});
let browser;
try{
  const url=String((await once(preview.stdout,'data'))[0]).trim(),errors=[];
  browser=await runtime.load('playwright').chromium.launch({executablePath:runtime.chromiumExecutable(),
    args:['--use-angle=swiftshader','--enable-unsafe-swiftshader']});
  const page=await browser.newPage();
  page.on('pageerror',e=>errors.push(e.message));
  page.on('console',m=>{if(m.type()==='error')errors.push(m.text().slice(0,400));});
  await page.route(url,r=>r.fulfill({contentType:'text/html',body:'<canvas></canvas>'}));
  await page.goto(url);
  const {plates,planes,carrier,aboard,coverage}=await page.evaluate(async layout=>{
    const T=await import('/vendor/three/three.module.js');
    const {loadRiverland}=await import('/riverlands.js');
    const {loadCompany,castCompany}=await import('/company-models.js');
    const canvas=document.querySelector('canvas');
    const r=new T.WebGLRenderer({canvas,alpha:true,antialias:true,preserveDrawingBuffer:true});
    r.shadowMap.enabled=true;r.shadowMap.type=T.PCFSoftShadowMap;
    const scene=new T.Scene(),cam=new T.OrthographicCamera(-25,25,29,-19,.1,500);
    cam.position.set(-58,79,82);cam.lookAt(0,0,0);
    const env=new T.HemisphereLight(0xe8f3ff,0xffd09b,1.72),sun=new T.DirectionalLight(0xffefd2,2.92);
    sun.position.set(-51,74,-19);sun.castShadow=true;
    Object.assign(sun.shadow.camera,{left:-32,right:32,top:32,bottom:-32});
    sun.shadow.mapSize.set(1024,1024);sun.shadow.normalBias=.097;sun.shadow.bias=-.00012;
    scene.add(env,sun);
    const frame=(mesh,w,h)=>{
      r.setSize(w,h);mesh.castShadow=true;mesh.receiveShadow=true;
      scene.add(mesh);r.render(scene,cam);scene.remove(mesh);
    };
    const plates={};
    // The deep slab is buried under terrain in 3D. Trim only that foundation.
    r.clippingPlanes=[new T.Plane(new T.Vector3(0,1,0),.49)];
    for(const key of ['airport','hangar','terminal']){
      const airport=await loadRiverland(key,{value:0});
      frame(airport,800,768);
      plates['airfield-'+(key==='airport'?'plate':key)]=canvas.toDataURL('image/webp',.979);
    }
    r.clippingPlanes=[];
    const size=320,atlas=document.createElement('canvas'),coverage={};
    atlas.width=size*layout.types.length;atlas.height=size;
    const c=atlas.getContext('2d',{willReadFrequently:true});
    c.imageSmoothingQuality='high';
    const edge=layout.crop/2;
    Object.assign(cam,{left:-edge,right:edge,top:edge,bottom:-edge});cam.updateProjectionMatrix();
    const craft=[];
    for(const [i,type] of layout.types.entries()){
      const m=castCompany(type,await loadCompany(type),null,false);
      m.rotation.y=Math.PI/2;
      m.scale.setScalar(layout.span/m.company.width);
      m.wash?.(true);
      if(m.flightGlow)m.joints.trail.getObjectByName('Flight glow').visible=false;
      craft.push(m);
      frame(m,size*2,size*2);
      c.drawImage(canvas,size*i,0,size,size);
      const pixels=c.getImageData(size*i,0,size,size).data;
      let opaque=0;
      for(let y=0;y<size;y++)for(let x=0;x<size;x++){
        if(pixels[(y*size+x)*4+3]<32)continue;
        if(x<2||y<2||x>=size-2||y>=size-2)throw Error('Clipped '+type);
        opaque++;
      }
      coverage[type]=opaque/(size*size);
    }
    const planes=atlas.toDataURL('image/webp',.98);
    // The painted hull sits at a shallower angle than the airport. Bake the
    // same resting aircraft into that camera instead of rotating flat images.
    cam.position.set(25,93,100);cam.lookAt(0,0,0);
    c.clearRect(0,0,atlas.width,atlas.height);
    for(const [i,m] of craft.entries()){
      frame(m,size*2,size*2);
      c.drawImage(canvas,size*i,0,size,size);
    }
    const aboard=atlas.toDataURL('image/webp',.98);
    Object.assign(cam,{left:-15,right:15,top:15,bottom:-15});cam.updateProjectionMatrix();
    const ship=castCompany('aircraftcarrier',await loadCompany('aircraftcarrier'),null,false);
    ship.rotation.y=Math.PI/2;
    ship.scale.x=-1;
    ship.getObjectByName('Bow wash').material.uniforms.visiblePart.value=.34;
    frame(ship,640,640);
    const carrier=canvas.toDataURL('image/webp',.979);
    return {plates,planes,carrier,aboard,coverage};
  },airfield);
  assert.deepEqual(errors,[]);
  for(const type of airfield.types)assert(coverage[type]>.06,type);
  for(const [key,data] of Object.entries({...plates,'airfield-parked':planes,
    'carrier-hull':carrier,'carrier-parked':aboard})){
    assert(data.startsWith('data:image/webp;base64,'));
    const bytes=Buffer.from(data.split(',')[1],'base64');
    await writeFile(new URL('web/assets/siege-aviation/'+key+'.webp',root),bytes);
    console.log(key,bytes.length);
  }
  console.log(coverage);
}finally{await browser?.close();preview.kill();}
