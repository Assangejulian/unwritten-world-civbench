// Real glTF playback on the isolated review page. No match or save directory.
import assert from 'node:assert/strict';
import {spawn} from 'node:child_process';
import {once} from 'node:events';
import fs from 'node:fs/promises';
import path from 'node:path';
import {companies as roster,visitors} from '../web/company-catalog.js';
import {figures} from '../web/figure-profiles.js';
const companies={...roster,...visitors};
import {GREAT_PERSON_MODELS} from '../web/great-person-art.js';
assert.deepEqual(Object.keys(visitors).sort(),Object.keys(GREAT_PERSON_MODELS).sort());
import {UNITS} from '../src/rules.mjs';
import runtime from './browser-runtime.cjs';
const root=path.resolve(import.meta.dirname,'..');
const out=path.resolve(root,process.env.HCX_CHECK_OUTPUT||'output/playwright/companies');
await fs.mkdir(out,{recursive:true});
const keys=process.argv.slice(2),all=keys.length?keys:Object.keys(companies);
async function expectedTriangles(key,field){
  if(!figures[key])return field?companies[key].field:companies[key].triangles;
  const file=path.join(root,'web/assets/figures',field?'field':'gallery',key+'.glb');
  const bytes=await fs.readFile(file);
  const gltf=JSON.parse(bytes.toString('utf8',20,20+bytes.readUInt32LE(12)));
  return gltf.accessors[gltf.meshes[0].primitives[0].indices].count/3;
}
assert.deepEqual([...Object.keys(roster),...'builder settler scout missionary trader galley warrior spearman swordsman'.split(' ')].sort(),Object.keys(UNITS).sort());
const paintings=JSON.parse(await fs.readFile(path.join(root,'art-source/map-3d/companies/paintings.json'),'utf8'));
assert.deepEqual(Object.keys(paintings).sort(),[...Object.keys(UNITS),...Object.keys(visitors)].sort());
// Detect an incomplete checkout before spawning a preview server or browser.
async function missingModel(){
  for(const key of all){
    assert(Object.hasOwn(companies,key),'Unknown company '+key);
    const asset=figures[key]?'figures/gallery/'+key+'.glb':'companies/'+key+'.glb';
    const file=path.join(root,'web/assets',asset);
    let handle;
    try{
      handle=await fs.open(file,'r');
      const {buffer}=await handle.read(Buffer.alloc(48),0,48,0);
      if(buffer.toString().startsWith('version https://git-lfs.github.com/spec/v1'))return asset;
    }catch(e){
      if(e.code!=='ENOENT')throw e;
      return asset;
    }finally{await handle?.close();}
  }
}
const catalogOnly=keys.length===1&&keys[0]==='--catalog-only';
const absent=catalogOnly?null:await missingModel();
if(catalogOnly){
  console.log('PASS company and visitor catalogs match the rules and painting registry');
}else if(absent){
  console.error('NOT RUN: the model preview needs Git LFS assets, starting with web/assets/'+absent);
  process.exitCode=2;
}else{
const server=spawn(process.execPath,[path.join(root,'art-source/map-3d/preview.mjs'),'0'],{stdio:['ignore','pipe','inherit']});
let browser;
try{
  const url=String((await once(server.stdout,'data'))[0]).trim(),errors=[];
  browser=await runtime.load('playwright').chromium.launch({headless:true,executablePath:runtime.chromiumExecutable(),args:['--use-angle=swiftshader','--enable-unsafe-swiftshader']});
  const page=await browser.newPage({viewport:{width:560,height:560},reducedMotion:'reduce'});
  page.on('pageerror',e=>errors.push(e.message));
  page.on('console',m=>{if(m.type()==='error')errors.push(m.text().slice(0,650));});
  await page.route('**/preview.js',async route=>{
    const response=await route.fetch();
    await route.fulfill({response,body:await response.text()+`
      function clipBounds(mode,t){
        motion.selectedIndex=mode;
        progress=t;playback(false);frame(performance.now());
        const skins=studioSkins(active);
        const box=new T.Box3(),v=new T.Vector3();
        for(const skin of skins)for(let i=0;i<skin.geometry.attributes.position.count;i++){
          skin.getVertexPosition(i,v).applyMatrix4(skin.matrixWorld).project(camera);
          box.expandByPoint(v.set((1+v.x)*innerWidth/2,(1-v.y)*innerHeight/2,0));
        }
        const seam=document.querySelector('#seam').getBoundingClientRect();
        const paper=document.querySelector('#paper').getBoundingClientRect();
        const stack=pair.classList.contains('stack');
        const area=stack?[paper.left,seam.y,paper.right,2*seam.y-paper.top]:
          [seam.x,paper.top,innerWidth,paper.bottom];
        return {pose:[box.min.x,box.min.y,box.max.x,box.max.y],area,
          camera:[camera.left,camera.right,camera.top,camera.bottom]};
      }
      window.check={clipBounds,get active(){return active?.name},async snapshot(key){
        const result=[];
        for(const field of [true,false]){
          const source=await loadCompany(key,field),m=castCompany(key,source);
          const skins=studioSkins(m);
          const point=new T.Vector3(),sample=new T.Box3();
          for(const action of ['idle','move','work','attack','hurt','death',...(m.joints.radiance?['strike']:[])]){
            poseCompany(m,action,.38,1);m.updateMatrixWorld(true);m.skeleton.update();
            for(const skin of skins)for(let i=0;i<skin.geometry.attributes.position.count;i+=7){
              skin.getVertexPosition(i,point).applyMatrix4(skin.matrixWorld);
              if(!Number.isFinite(point.length())||point.length()>38)throw Error(key+' invalid pose '+action);
              sample.expandByPoint(point);
            }
          }
          result.push({triangles:m.rigSource?.counts??m.geometry.index.count/3,min:sample.min.y,max:sample.max.y});
          releaseCivilian(m);
        }
        playback(false);motion.selectedIndex=1;progress=.18;scale=1.37;pitch=.17;dirty=true;frame(performance.now());
        return {result,image:canvas.toDataURL('image/webp',.92).split(',')[1]};
      }};`});
  });
  const records={},sharp=runtime.load('sharp'),tiles=[];
  for(const [i,key] of all.entries()){
    await page.goto(url+'#'+key);
    try{await page.waitForFunction(k=>window.check?.active===k,key,{timeout:15000});}
    catch(e){console.error(key,await page.locator('output').textContent(),errors.slice(0,2));throw e;}
    const {result,image}=await page.evaluate(k=>check.snapshot(k),key);
    assert.equal(result[0].triangles,await expectedTriangles(key,true));
    assert.equal(result[1].triangles,await expectedTriangles(key,false));
    records[key]=result;
    const buf=Buffer.from(image,'base64');
    await fs.writeFile(path.join(out,key+'.webp'),buf);
    tiles.push({input:await sharp(buf).resize(192,192).png().toBuffer(),left:i%6*192,top:Math.floor(i/6)*192});
    if(!i||key==='giantdeathrobot'){
      await page.click('#compare');
      await page.waitForFunction(()=>!document.getElementById('pair').hidden);
      const crop=await page.evaluate(()=>{
        const c=document.getElementById('painting');
        const b=c.getBoundingClientRect(),m=document.getElementById('motion');
        const border=document.getElementById('seam').getBoundingClientRect();
        const rgba=c.getContext('2d').getImageData(0,0,c.width,c.height).data;
        return {size:[c.width,c.height],pixels:rgba.some((v,i)=>i%4===3&&v>96),
          split:b.right<=border.x||b.bottom<=border.y,idle:m.selectedIndex===1,
          phase:Number(document.getElementById('scrub').value)};
      });
      assert.deepEqual(crop,{size:paintings[key].slice(-2),pixels:true,split:true,idle:true,phase:0},key+' studio pair');
      if(key==='giantdeathrobot'){
        for(const [width,height] of [[320,568],[896,420],[560,560]]){
          await page.setViewportSize({width,height});
          // The camera stays put as the titan falls forward, then resets
          // for a full-strength emitter pose and the returning idle pose.
          let prior;
          for(const [mode,t] of [[6,0],[6,.55],[6,.998],[3,.48],[1,0]]){
            const shot=await page.evaluate(([action,phase])=>check.clipBounds(action,phase),[mode,t]);
            const [x,y,r,b]=shot.pose,[left,top,right,bottom]=shot.area;
            assert(x>=left-2&&r<=right+2&&y>=top-2&&b<=bottom+2,
              JSON.stringify({width,height,mode,t,...shot}));
            if(mode===6&&prior)assert.deepEqual(shot.camera,prior,'unstable framing on scrub');
            prior=shot.camera;
          }
        }
      }
      await page.click('#compare');
      assert.equal(await page.locator('#pair').isVisible(),false);
    }
    if(errors.length)throw Error(errors.slice(0,2).join('\n'));
  }
  await sharp({create:{width:1152,height:Math.ceil(tiles.length/6)*192,channels:3,background:'#283537'}})
    .composite(tiles).jpeg({quality:89}).toFile(path.join(out,'review.jpg'));
  await fs.writeFile(path.join(out,'poses.json'),JSON.stringify(records,null,2));
  assert.deepEqual(errors,[]);console.log('PASS',all.length,'units, two skinned levels, six actions plus giant melee, studio renders');
}finally{await browser?.close();server.kill();}
}
