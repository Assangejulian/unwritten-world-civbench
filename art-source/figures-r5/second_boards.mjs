// Assemble Batch 2 comparisons from local captures. Nothing is fetched or
// rendered from an external URL, and the final page opens directly on disk.
import assert from 'node:assert/strict';
import path from 'node:path';
import fs from 'node:fs/promises';
import {pathToFileURL} from 'node:url';
import runtime from '../../scripts/browser-runtime.cjs';
import {batch2Roles} from '../../web/figure-rig.js';

const root=path.resolve(import.meta.dirname,'../..');
const dir=path.join(root,'output/figures-r5/batch2');
const proofs=path.join(dir,'compare');
const read=async name=>JSON.parse(await fs.readFile(path.join(dir,name+'.json'),'utf8'));
const roster=[...batch2Roles];
const names={
  builder:'建造者',settler:'开拓者',militaryengineer:'军工兵',scout:'侦察兵',
  slinger:'投石兵',warakaq:'瓦拉卡投石手',zulu_impi:'祖鲁伊姆皮战士',envoy:'来使'
};
const views={
  front:'正面',side:'侧面',back:'背面',three:'3/4',face:'脸部',chest:'胸前',reverse:'背部',grip:'持握',
  legs:'腿脚',heels:'后跟',ankle:'侧踝',field:'简模',lowrear:'简模背面',map:'地图',mapfield:'地图简模'
};
const overviews=['three','front','side','back','face','map','mapfield','legs','grip'];
const {figures}=await read('report');
const images=new Set(await fs.readdir(path.join(dir,'review')));
const roles={};
for(const id of roster){
  const {gallery,field}=figures[id];
  const {sprite}=await read('forms/'+id);
  await fs.access(path.join(root,sprite.file));
  await fs.access(path.join(root,'output/figures-r3/refs',id+'.png'));
  roles[id]={name:names[id],hi:gallery.triangles,lo:field.triangles,bytes:gallery.bytes,
    waist:gallery.dimensions.R5.waistHip,sprite};
  for(const tier of ['r4','r5'])for(const v of Object.keys(views)){
    const file=id+'-'+tier+'-'+v+'.jpg';
    assert(images.has(file),'Missing local capture '+file);
  }
}
const template=await fs.readFile(path.join(import.meta.dirname,'second_review.html'),'utf8');
const index=path.join(dir,'index.html');
await fs.mkdir(proofs,{recursive:true});
await fs.writeFile(index,template.replace('__DATA__',()=>JSON.stringify({roles,views}).replaceAll('<','\\u003c')));
const browser=await runtime.load('playwright').chromium.launch({headless:true,executablePath:runtime.chromiumExecutable()});
try{
  const errors=[];
  const page=await browser.newPage({viewport:{width:1392,height:848}});
  page.on('pageerror',e=>errors.push(e.message));
  page.on('request',request=>{if(!request.url().startsWith('file:'))errors.push(request.url());});
  page.on('requestfailed',request=>errors.push(request.url()));
  await page.goto(pathToFileURL(index).href);
  await page.evaluate(()=>window.ready);
  await page.evaluate(()=>document.fonts.ready.then(()=>true));
  const shot=(name,selector)=>page.locator(selector).screenshot({
    path:path.join(proofs,name+'.jpg'),type:'jpeg',quality:92,animations:'disabled'
  });
  let cards=0;
  for(const id of roster)for(const view of Object.keys(views)){
    await page.evaluate(([id,v])=>window.select(id,v,false),[id,view]);
    await shot(id+'-'+view,'#board');
    cards++;
  }
  await page.evaluate(()=>window.select('builder','grip'));
  await page.locator('#next').click();
  await page.locator('dialog[open] canvas').waitFor();
  await page.keyboard.press('Escape');
  await page.locator('#roles button[value=warakaq]').click();
  await page.locator('#next[src$="warakaq-r5-grip.jpg"]').waitFor();
  await page.locator('#views button[value=front]').click();
  await page.keyboard.press('ArrowRight');
  await page.locator('#next[src$="warakaq-r5-side.jpg"]').waitFor();
  await page.keyboard.press('ArrowDown');
  await page.locator('#old[src$="zulu_impi-r4-side.jpg"]').waitFor();
  await page.setViewportSize({width:360,height:780});
  await page.mouse.move(0,0);
  await page.evaluate(()=>document.activeElement.blur());
  await page.evaluate(()=>window.select('zulu_impi','three'));
  assert(await page.evaluate(()=>document.body.scrollWidth<=innerWidth),'Mobile horizontal overflow');
  await shot('mobile','main');
  await page.setViewportSize({width:1620,height:1040});
  await page.addStyleTag({content:
    'main{max-width:none;padding:18px 24px}header{padding-bottom:10px}'+
    '#overview{display:grid;grid-template-columns:repeat(2,1fr);gap:12px;margin-top:12px}'+
    '#overview section{display:grid;grid-template-columns:.76fr 1fr 1fr;gap:6px;padding:10px;background:#193033}'+
    '#overview img,#overview canvas{display:block;width:100%;height:316px;object-fit:contain;background:#2c4140}'+
    '#overview canvas{padding:10px}#overview figcaption{font-size:16px;padding:0 0 6px;color:#f0e6ca}'+
    '#overview figure:last-child figcaption{color:#f6c983}'
  });
  for(const view of overviews){
    await page.evaluate(async({roster,view})=>{
      const main=document.querySelector('main');
      main.innerHTML='<header><h1><small>CIVBENCH / R5.1</small></h1></header><div id="overview"></div>';
      main.querySelector('h1').append('平民与轻装部队 · '+views[view]);
      for(const id of roster){
        const section=document.createElement('section');
        const info=roles[id];
        const cells=[
          [info.name,await spriteCanvas(info.sprite,info.name)],
          ['R4',await image(capture(id,'r4',view),'R4')],
          ['R5.1',await image(capture(id,'r5',view),'R5.1')]
        ];
        for(const [title,item] of cells){
          const figure=document.createElement('figure'),heading=document.createElement('figcaption');
          heading.textContent=title;figure.append(heading,item);section.append(figure);
        }
        get('overview').append(section);
      }
    },{roster,view});
    await shot('batch2-'+view,'main');
  }
  // Use the game portraits directly and preserve the exact same crop for every face.
  await page.setViewportSize({width:1160,height:790});
  await page.addStyleTag({content:
    '#portraits{display:grid;grid-template-columns:repeat(4,1fr);gap:12px;margin-top:12px}'+
    '#portraits img{display:block;width:100%;height:auto}'+
    '#portraits figcaption{background:#1a3335;color:#f4e5c6;text-align:center;font-size:18px;padding:8px}'
  });
  await page.evaluate(async roster=>{
    const main=document.querySelector('main');
    main.innerHTML='<header><h1><small>CIVBENCH / R5.1</small>平民与轻装部队</h1></header><div id="portraits"></div>';
    for(const id of roster){
      const item=document.createElement('figure'),caption=document.createElement('figcaption');
      caption.textContent=roles[id].name;
      item.append(await image(capture(id,'r5','face'),caption.textContent),caption);
      get('portraits').append(item);
    }
  },roster);
  await shot('portraits','main');
  assert.deepEqual(errors,[]);
  console.log('PASS offline Batch 2 review,',cards,'comparisons,',overviews.length,'eight-person sheets, zoom, keyboard, mobile and no network');
}finally{await browser.close();}
