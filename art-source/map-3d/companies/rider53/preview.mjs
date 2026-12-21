// Inspect both levels with the actual company material and motion evaluator.
import fs from 'node:fs/promises';
import path from 'node:path';
import {once} from 'node:events';
import {spawn} from 'node:child_process';
import runtime from '../../../../scripts/browser-runtime.cjs';
const sharp=runtime.load('sharp'),d=path.resolve(process.env.RIDER_OUTPUT||'output/figures-r53/stage14/riders');
const cards=JSON.parse(await fs.readFile(path.join(d,'roster.json'),'utf8'));
const paintings=JSON.parse(await fs.readFile('art-source/map-3d/companies/paintings.json','utf8'));
const ids=process.argv.slice(2),keys=ids.length?ids:Object.keys(cards);
const server=spawn(process.execPath,['art-source/map-3d/preview.mjs','0'],{stdio:['ignore','pipe','inherit'],windowsHide:true});
let browser;
try{
 const url=String((await once(server.stdout,'data'))[0]).trim(),errors=[];
 browser=await runtime.load('playwright').chromium.launch({executablePath:runtime.chromiumExecutable(),headless:true,args:['--use-angle=swiftshader','--enable-unsafe-swiftshader']});
 const page=await browser.newPage({viewport:{width:512,height:512}});
 page.on('pageerror',e=>errors.push(e.message));
 await page.route(url,r=>r.fulfill({contentType:'text/html',body:'<title>Studio</title>'}));
 await page.route('**/company-catalog.js',async r=>r.fulfill({contentType:'application/javascript',body:(await fs.readFile('web/company-catalog.js','utf8'))+'\nObject.assign(companies,'+JSON.stringify(cards)+')'}));
 await page.route('**/assets/companies/**/*.glb',r=>r.fulfill({contentType:'model/gltf-binary',path:path.join(d,r.request().url().includes('/field/')?'field':'gallery',path.basename(r.request().url()))}));
 await page.goto(url);
 await page.evaluate(async resolution=>{
   const T=await import('/vendor/three/three.module.js');
   const {loadCompany,castCompany,poseCompany}=await import('/company-models.js');
   const scene=new T.Scene(),camera=new T.OrthographicCamera(-1,1,1,-1,.1,200);
   const renderer=new T.WebGLRenderer({antialias:true,preserveDrawingBuffer:true});
   renderer.setSize(resolution,resolution);renderer.setClearColor(0x96938a);
   const key=new T.DirectionalLight(0xffe1b5,2.54),rim=new T.DirectionalLight(0xb7d8ff,2.65);
   key.position.set(-11,14,12);rim.position.set(8,10,-9);
   scene.add(key,rim,new T.HemisphereLight(0xe7edf4,0xe9bc92,1.39));
   window.paint=async([k,action,time,angle,span,bone,field])=>{
     const m=castCompany(k,await loadCompany(k,field));
     scene.add(m);m.rotation.y=angle;
     poseCompany(m,action,time);
     const h=span*.51;
     Object.assign(camera,{left:-h,right:h,top:h,bottom:-h});camera.updateProjectionMatrix();
     const p=bone?m.joints[bone].getWorldPosition(new T.Vector3()).add(new T.Vector3(0,.673,0)):new T.Vector3(0,6.87,0);
     camera.position.copy(p).add(new T.Vector3(0,5,72));
     camera.lookAt(p);renderer.render(scene,camera);
     const png=renderer.domElement.toDataURL('image/png').split(',')[1];
     m.removeFromParent();m.skeleton.dispose();m.material.dispose();return png;
   };
 },440);
 for(const k of keys){
   const [src,left,top,width,height]=paintings[k];
   const crop=await sharp(src).extract({left,top,width,height}).resize(390,390,{fit:'contain',background:'#96938a'}).flatten({background:'#96938a'}).png().toBuffer();
   const layers=[{left:25,top:25,input:crop}];
   const poses=[['idle',.02,.97,16,null],['idle',.02,.16,3.44,'head'],['idle',.02,1.54,16,null],['idle',.02,2.68,16,null],['attack',.39,.71,16,null],['move',.31,1.18,16,null,true],['idle',.02,.911,3.33,'head']];
   for(const [i,p] of poses.entries()){
      const bytes=Buffer.from(await page.evaluate(x=>paint(x),[k,...p]),'base64');
      layers.push({left:(i+1)%4*440,top:Math.floor((i+1)/4)*440,input:bytes});
      if(errors.length)throw Error(errors.join('\n'));
   }
   await sharp({create:{width:1760,height:880,channels:3,background:'#96938a'}}).composite(layers).jpeg({quality:91}).toFile(path.join(d,k+'.jpg'));
   console.log(k);
 }
}finally{await browser?.close();server.kill();}
