import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import {spawn} from 'node:child_process';
import {once} from 'node:events';
import runtime from './browser-runtime.cjs';
import {companies,visitors} from '../web/company-catalog.js';

const root=path.resolve(import.meta.dirname,'..');
const assets=path.join(root,'web/assets');
const crews=[
  'machinegun','atcrew','modernat',
  'great_admiral','balloon','ambulance','hwacha',
  'heavychariot','scythed_chariot','maryannu_chariot',
  'maurya_war_elephant','dharma_elephant',
  'modernarmor','mechanized','batteringram','siegetower'
];
const vessels=[
  'athenian_trireme','quadrireme','ptolemaic_flagship','punt_expedition_ship',
  'caravel','frigate','privateer','sea_dog','ironclad',
  'assaultship','battleship','destroyer','missilecruiser'
];
function glb(file){
  const fd=fs.openSync(path.join(assets,file),'r');
  try{
    const header=Buffer.alloc(20);
    assert.equal(fs.readSync(fd,header),20);
    assert.equal(header.toString('ascii',0,4),'glTF');
    const data=Buffer.alloc(header.readUInt32LE(12));
    assert.equal(fs.readSync(fd,data),data.length);
    return JSON.parse(data.toString());
  }finally{fs.closeSync(fd);}
}

const forms=new Set();
for(const file of fs.readdirSync(path.join(assets,'figures/gallery')).filter(f=>f.endsWith('.glb'))){
  for(const level of ['gallery','field']){
    const {nodes}=glb('figures/'+level+'/'+file);
    assert(nodes.some(n=>n.extras?.schemaVersion===5),file);
    assert(nodes.filter(n=>n.name?.startsWith('DEF-')).length>=20,file);
  }
  forms.add(file.slice(0,-4));
}
assert(forms.has('herbalist'));
const catalogue={...companies,...visitors};
let crew=0,hands=0;
for(const id of [...crews,...vessels]){
  let mapping;
  for(const level of ['','field/']){
    const g=glb('companies/'+level+id+'.glb');
    const bones=g.skins[0].joints.map(i=>g.nodes[i].name);
    const triangles=g.meshes.reduce((sum,m)=>sum+m.primitives.reduce((n,p)=>n+g.accessors[p.indices].count/3,0),0);
    assert.equal(triangles,catalogue[id][level?'field':'triangles'],id);
    if(!level)assert.equal(bones.length,catalogue[id].bones,id);
    if(crews.includes(id)){
      const heads=g.asset.extras.mpfbForms;
      assert.deepEqual(Object.keys(heads).sort(),bones.filter(b=>/^head($|_)/.test(b)).sort(),id);
      for(const form of Object.values(heads))assert(forms.has(form),form);
      if(level)assert.deepEqual(heads,mapping,id);
      else{mapping=heads;crew+=Object.keys(heads).length;}
    }else if(!level){
      for(const [form,count] of Object.entries(g.asset.extras.mpfbDeckHands)){
        assert(forms.has(form)&&count>0,id);
        hands+=count;
      }
    }
  }
}
assert.equal(crew,27);
assert.equal(hands,227);
console.log('PASS',forms.size,'figure pairs,',crew,'crew stations,',hands,'shipboard stations');

const server=spawn(process.execPath,['art-source/map-3d/preview.mjs','0'],{
  cwd:root,stdio:['ignore','pipe','inherit'],windowsHide:true
});
let browser;
try{
  const url=String((await once(server.stdout,'data'))[0]).trim();
  browser=await runtime.load('playwright').chromium.launch({executablePath:runtime.chromiumExecutable()});
  for(const fallback of [false,true]){
    const page=await browser.newPage();
    const requests=[],errors=[],warnings=[];
    let workers=0;
    page.on('pageerror',error=>errors.push(error.message));
    page.on('worker',w=>{if(w.url().includes('patrol-worker'))workers++;});
    page.on('console',msg=>{if(msg.text().includes('portrait fallback'))warnings.push(msg.text());});
    await page.route(url,r=>r.fulfill({contentType:'text/html',body:'<!doctype html>'}));
    await page.route('**/assets/figures/guide/*.glb',r=>{
      requests.push(path.basename(r.request().url()));
      return fallback?r.abort():r.continue();
    });
    await page.goto(url);
    const result=await page.evaluate(async()=>{
      const {prepareParties,preparePortrait,civilianFigure,releaseCivilian,animateCivilian}=await import('/civilian-motion.js');
      const {civilianShape}=await import('/civilian-figure.js');
      const ids=['trader','galley'];
      await prepareParties(ids);
      await Promise.all([...ids,...ids].map(type=>preparePortrait(type)));
      const counts={};
      for(const type of ids)for(const field of [true,false]){
        const actor=civilianFigure(type,field),copy=civilianFigure(type,field);
        if(copy.skeleton===actor.skeleton||actor.geometry!==copy.geometry)throw Error(type+' instance isolation');
        const plain=civilianShape(type,field).geometry;
        counts[type+(field?'Field':'Gallery')]=actor.geometry.index.count!==plain.index.count;
        plain.dispose();
        if(!actor.joints[type==='galley'?'helm':'head'])throw Error(type+' rig');
        for(const action of ['idle','move','work','hurt','death'])for(const phase of [0,.25,.5,.75,1]){
          animateCivilian(actor,action,phase,1,()=>0);
          actor.updateMatrixWorld(true);
          actor.skeleton.update();
          if(!actor.skeleton.boneMatrices.every(Number.isFinite))throw Error(type+' '+action+' transform');
        }
        for(const attr of Object.values(actor.geometry.attributes))
          if(!attr.array.every(Number.isFinite))throw Error(type+' vertex');
        releaseCivilian(copy);releaseCivilian(actor);
      }
      return counts;
    });
    assert.equal(workers,1);
    assert.deepEqual(errors,[]);
    assert.deepEqual(requests.sort(),['field.glb','gallery.glb','sailor.glb']);
    assert.equal(warnings.length,fallback?3:0);
    assert.deepEqual(result,{traderField:!fallback,traderGallery:!fallback,galleyField:false,galleyGallery:!fallback});
    await page.close();
    console.log('PASS party worker, gallery, rig isolation and poses',fallback?'without portrait assets':'with MPFB portraits');
  }
}finally{await browser?.close();server.kill();}
