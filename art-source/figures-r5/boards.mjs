// Rebuild the local review from real captures. No live server is needed afterwards.
import path from 'node:path';
import fs from 'node:fs/promises';
import {pathToFileURL} from 'node:url';
import runtime from '../../scripts/browser-runtime.cjs';
const root=path.resolve(import.meta.dirname,'../..'),dir=root+'/output/figures-r5';
const read=async f=>JSON.parse(await fs.readFile(dir+'/'+f+'.json','utf8'));
const data={},names={infantry:'现代步兵',hatamoto_samurai:'旗本武士',roman_legion:'罗马军团'};
const {figures}=await read('report');
for(const [id,name] of Object.entries(names)){
 const {gallery,field}=figures[id];
 data[id]={name,hi:gallery.triangles,lo:field.triangles,bytes:gallery.bytes,old:gallery.dimensions.R4.waistHip,
           hip:gallery.dimensions.R5.waistHip,sprite:(await read('forms/'+id)).sprite};
}
const template=await fs.readFile(path.join(import.meta.dirname,'review.html'),'utf8');
await fs.writeFile(dir+'/index.html',template.replace('__DATA__',JSON.stringify(data)));
const browser=await runtime.load('playwright').chromium.launch({headless:true,executablePath:runtime.chromiumExecutable()});
const proofs=dir+'/compare';
await fs.mkdir(proofs,{recursive:true});
const errors=[];
try{
 const page=await browser.newPage({viewport:{width:1520,height:825}});
 page.on('pageerror',e=>errors.push(e.message));
 page.on('request',r=>{if(!r.url().startsWith('file:'))errors.push(r.url());});
 await page.goto(pathToFileURL(dir+'/index.html').href);
 await page.evaluate(()=>window.ready);
 const shot=(label,area)=>area.screenshot({path:proofs+'/'+label+'.jpg',type:'jpeg',quality:94});
 const card=page.locator('#board');
 for(const id of Object.keys(names)){
   for(const view of ['front','side','back','three','face','map','mapfield','chest','reverse','grip','legs','heels','ankle','lowrear']){
     await page.evaluate(([i,v])=>select(i,v),[id,view]);
     await shot(id+'-'+view,card);
   }
 }
 await page.locator('#next').click();
 await page.locator('dialog[open] img').evaluate(im=>im.decode());
 await page.keyboard.press('Escape');
 await page.locator('#views button[value=front]').click();
 await page.keyboard.press('ArrowRight');
 await page.locator('#views button[value=side][aria-pressed=true]').waitFor({timeout:2000});
 await page.setViewportSize({width:360,height:780});
 await page.evaluate(()=>select('infantry','three'));
 if(await page.evaluate(()=>document.body.scrollWidth>innerWidth))throw Error('Mobile overflow');
 await shot('mobile',page.locator('main'));
 await page.setViewportSize({width:1096,height:675});
 for(const view of ['front','side','back','three','face','map','mapfield','chest','legs','grip','reverse','heels']){
   await page.evaluate(async({names,view})=>{
    const root=document.querySelector('main');
    root.style.padding='14px 20px 20px';
    root.innerHTML='<header><h1><small>CIVBENCH　/　R5.1</small>　'+({front:'正面',side:'侧面',back:'背面',three:'试装',face:'面部',map:'实机地图',mapfield:'实机简模',chest:'胸前',legs:'腿脚',grip:'持械',reverse:'背部',heels:'后跟'})[view]+'</h1></header><article style="grid-template-columns:repeat(3,1fr);padding-top:14px;gap:10px"></article>';
    for(const [k,label] of Object.entries(names)){
     const figure=document.createElement('figure');
     figure.innerHTML='<figcaption>'+label+'</figcaption><img style="display:block;width:100%" src="review/'+k+'-r5-'+view+'.jpg">';
     root.querySelector('article').appendChild(figure);
    }
    await Promise.all([...document.images].map(img=>img.decode()));
   },{names,view});
   await shot('pilots-'+view,page.locator('main'));
 }
 await page.setViewportSize({width:1280,height:825});
 for(const [id,label] of Object.entries(names)){
  await page.evaluate(async({id,label})=>{
    const list=document.querySelector('article');
    list.style.gridTemplateColumns='repeat(4, 1fr)';
    list.replaceChildren();
    document.querySelector('h1').innerHTML='<small>CIVBENCH　/　R5.1</small>　'+label+' · 腿脚环绕检查';
    for(let i=0;i<8;i++){
       const el=document.createElement('figure');
       el.innerHTML='<figcaption>'+i*45+'°</figcaption><img style="width:100%;display:block" src="review/'+id+'-r5-check'+i+'.jpg">';
       list.append(el);
    }
    await Promise.all([...document.querySelectorAll('article img')].map(img=>img.decode()));
  },{id,label});
  await shot(id+'-orbit',page.locator('main'));
 }
 if(errors.length)throw Error(errors.join('\n'));
 console.log('PASS offline review, 42 comparisons, 12 triptychs, three 360-degree leg sheets, zoom, keyboard, mobile and no network');
}finally{await browser.close();}
