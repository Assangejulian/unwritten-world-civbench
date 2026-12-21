// Assemble Batch 1 comparisons from local captures. Nothing is fetched or
// rendered from an external URL, and the final page opens directly on disk.
import assert from 'node:assert/strict';
import path from 'node:path';
import fs from 'node:fs/promises';
import {pathToFileURL} from 'node:url';
import runtime from '../../scripts/browser-runtime.cjs';
import {batch1Roles} from '../../web/figure-rig.js';

const root=path.resolve(import.meta.dirname,'../..');
const dir=path.join(root,'output/figures-r5/batch1');
const proofs=path.join(dir,'compare');
const read=async name=>JSON.parse(await fs.readFile(path.join(dir,name+'.json'),'utf8'));
const roster=[...batch1Roles];
const names={
  interview:'新闻采访团',journalist_operator:'新闻摄影师',journalist:'女记者',
  visitor_scientist_modern:'近现代科学家',rockband:'摇滚乐队',archaeologist:'考古学家',
  naturalist:'自然学家',fieldmedic:'战地医疗队',ranger:'游骑侦察兵',specops:'特种作战部队',rifleman:'步枪兵'
};
const views={
  front:'正面',side:'侧面',back:'背面',three:'3/4',face:'脸部',focus:'扛机与握持',opposite:'摄影机侧',
  chest:'胸前',reverse:'背部',grip:'手部',legs:'腿脚',heels:'后跟',ankle:'侧踝',field:'简模',
  lowrear:'简模背面',map:'地图',mapfield:'地图简模'
};
const overviews=['three','front','side','back','face','map','mapfield','legs','grip'];
const {figures}=await read('report');
const images=new Set(await fs.readdir(path.join(dir,'review')));
const roles={interview:{name:names.interview,pair:true}};
for(const id of roster){
  const {gallery,field}=figures[id];
  const {sprite}=await read('forms/'+id);
  await fs.access(path.join(root,sprite.file));
  if(id!=='journalist_operator')await fs.access(path.join(root,'output/figures-r3/refs',id+'.png'));
  roles[id]={name:names[id],hi:gallery.triangles,lo:field.triangles,bytes:gallery.bytes,
    waist:gallery.dimensions.R5.waistHip,sprite};
}
const crew=['journalist_operator','journalist'].map(id=>roles[id]);
const pair=roles.interview;
for(const field of ['hi','lo','bytes'])pair[field]=crew.reduce((n,c)=>n+c[field],0);
// The shared press turnaround depicts the reporter alone. The cameraman's
// reference is the left subject of the original unmodified two-person sprite.
assert.equal(crew[0].sprite.file,crew[1].sprite.file);
const crops=crew.map(c=>c.sprite.crop);
const pressCrop=[0,1].map(i=>Math.min(...crops.map(c=>c[i])));
pressCrop.push(...[0,1].map(i=>Math.max(...crops.map(c=>c[i]+c[i+2]))-pressCrop[i]));
pair.sprite={file:crew[0].sprite.file,crop:pressCrop};
for(const [id,info] of Object.entries(roles)){
  info.views=Object.keys(views).filter(v=>id==='journalist_operator'||!['focus','opposite'].includes(v));
  info.shared=[];
  for(const tier of ['r4','r5'])for(const v of info.views){
    const file=id+'-'+tier+'-'+v+'.jpg';
    if(images.has(file))continue;
    if(crew.includes(info)&&['map','mapfield'].includes(v)&&images.has('interview-'+tier+'-'+v+'.jpg'))
      info.shared.push(tier+'-'+v);
    else throw Error('Missing local capture '+file);
  }
}
const template=await fs.readFile(path.join(import.meta.dirname,'batch_review.html'),'utf8');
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
  for(const [id,info] of Object.entries(roles)){
    for(const view of info.views){
      await page.evaluate(([id,v])=>window.select(id,v,false),[id,view]);
      await shot(id+'-'+view,'#board');
      cards++;
    }
  }
  // Exercise both direct links and the in-page controls before making
  // the contact sheets. The same static document is used for the proofs.
  await page.evaluate(()=>window.select('journalist_operator','focus'));
  await page.locator('#next').click();
  await page.locator('dialog[open] canvas').waitFor();
  await page.keyboard.press('Escape');
  await page.locator('#roles button[value=interview]').click();
  await page.locator('#next[src$="interview-r5-three.jpg"]').waitFor();
  assert(await page.locator('#views button[value=focus]').isHidden());
  await page.locator('#views button[value=front]').click();
  await page.keyboard.press('ArrowRight');
  await page.locator('#next[src$="interview-r5-side.jpg"]').waitFor();
  await page.setViewportSize({width:360,height:780});
  await page.mouse.move(0,0);
  await page.evaluate(()=>document.activeElement.blur());
  await page.evaluate(()=>window.select('journalist_operator','opposite'));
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
      main.querySelector('h1').append('近现代人物 · '+views[view]);
      for(const id of roster){
        const section=document.createElement('section');
        const info=roles[id],shared=['map','mapfield'].includes(view)&&['journalist','journalist_operator'].includes(id);
        const label=shared?'R5.1　采访团':'R5.1';
        const cells=[
          [info.name,await spriteCanvas(info.sprite,info.name)],
          ['R4',await image(capture(id,'r4',view),'R4')],
          [label,await image(capture(id,'r5',view),'R5.1')]
        ];
        for(const [title,item] of cells){
          const figure=document.createElement('figure'),heading=document.createElement('figcaption');
          heading.textContent=title;figure.append(heading,item);section.append(figure);
        }
        get('overview').append(section);
      }
    },{roster,view});
    await shot('batch1-'+view,'main');
  }
  assert.deepEqual(errors,[]);
  console.log('PASS offline Batch 1 review,',cards,'comparisons,',overviews.length,'ten-person sheets, zoom, keyboard, mobile and no network');
}finally{await browser.close();}
