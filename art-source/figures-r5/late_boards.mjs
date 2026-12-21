// Assemble all R5.2 comparisons from local captures. Nothing is fetched or
// rendered from an external URL, and the final page opens directly on disk.
import assert from 'node:assert/strict';
import path from 'node:path';
import fs from 'node:fs/promises';
import {pathToFileURL} from 'node:url';
import runtime from '../../scripts/browser-runtime.cjs';
import {pilotBatches} from '../../web/figure-rig.js';
const batch=Number(process.argv.find(x=>/^--batch[0-6]$/.test(x))?.at(-1));
if(!pilotBatches[batch])throw Error('Choose --batch0 through --batch6');


const root=path.resolve(import.meta.dirname,'../..');
const dir=path.join(root,'output/figures-r52',batch?'batch'+batch:'');
const proofs=path.join(dir,'compare');
const read=async name=>JSON.parse(await fs.readFile(path.join(dir,name+'.json'),'utf8'));
const roster=[...pilotBatches[batch]];
const titles={0:'首批试点',1:'近现代人物',2:'平民与轻装部队',3:'铠甲与长柄军团',4:'弓弩、火枪与武僧',5:'宗教与随军医师',6:'伟人'};
const title=titles[batch];
const names={"infantry": "步兵", "hatamoto_samurai": "旗本武士", "roman_legion": "罗马军团", "journalist_operator": "男摄影师", "journalist": "女记者", "visitor_scientist_modern": "现代科学家", "rockband": "摇滚乐队", "archaeologist": "考古学家", "naturalist": "自然学家", "fieldmedic": "战地医疗队", "ranger": "游骑兵", "specops": "特种兵", "rifleman": "来复枪兵", "builder": "建造者", "settler": "开拓者", "militaryengineer": "军事工程师", "scout": "侦察兵", "slinger": "投石兵", "warakaq": "瓦剌卡战士", "zulu_impi": "祖鲁伊姆皮战士", "envoy": "使者","manatarms":"披甲战士","praetorian_guard":"禁卫军团","wuju_guard":"武举神策军","warrior":"勇士","spearman":"矛兵","swordsman":"剑士","pikeman":"长枪兵","pikeandshot":"枪刺与火铳","skirmisher":"散兵","persian_immortal":"波斯不死军","qin_crossbow":"秦锐士·强弩阵","janissary":"苏丹亲兵","warriormonk":"武僧","musket":"火枪手","archer":"弓箭手","crossbow":"弩手","missionary":"传教士","apostle":"使徒","inquisitor":"宗教审判官","guru":"上师","great_person":"伟人","surgeon":"随军外科医师","visitor_general":"大将军","visitor_writer":"大作家","visitor_artist":"大艺术家","visitor_musician":"大音乐家","visitor_engineer":"大工程师","visitor_merchant":"大商人","visitor_scientist":"大科学家","visitor_scientist_renaissance":"文艺复兴科学家"};
const views={
  front:'正面',side:'侧面',back:'背面',three:'3/4',face:'脸部',chest:'胸前',reverse:'背部',grip:'持握',
  legs:'腿脚',heels:'后跟',ankle:'侧踝',field:'简模',lowrear:'简模背面',map:'地图',mapfield:'地图简模'
};
const overviews=['three','front','side','back','face','map','mapfield','legs','grip'];
const readGLB=async(id,tier)=>{
  const data=await fs.readFile(path.join(dir,tier,id+'.glb'));
  const doc=JSON.parse(data.subarray(20,20+data.readUInt32LE(12)));
  const triangles=doc.meshes.flatMap(m=>m.primitives).reduce((n,p)=>n+doc.accessors[p.indices].count/3,0);
  return {triangles,bytes:data.byteLength};
};
const images=new Set(await fs.readdir(path.join(dir,'review')));
const roles={};
for(const id of roster){
  const [gallery,field,metrics]=await Promise.all([readGLB(id,'gallery'),readGLB(id,'field'),read('metrics/gallery/'+id)]);
  const {sprite}=await read('forms/'+id);
  await fs.access(path.join(root,sprite.file));
  await fs.access(path.join(root,'output/figures-r3/refs',(sprite.reference||id)+'.png'));
  roles[id]={name:names[id],hi:gallery.triangles,lo:field.triangles,bytes:gallery.bytes,
    waist:metrics.widths.waistHip,sprite};
  for(const tier of ['r51','r52'])for(const v of Object.keys(views)){
    const file=id+'-'+tier+'-'+v+'.jpg';
    assert(images.has(file),'Missing local capture '+file);
  }
}
let template=(await fs.readFile(path.join(import.meta.dirname,'second_review.html'),'utf8'))
    .replaceAll('平民与轻装部队',title).replaceAll('batch2','batch'+batch)
    .replace('第二批',batch?'第'+batch+'批':'试点').replace('八人总览','本批总览');
template=template.replaceAll('R5.1','R5.2').replaceAll('R4','R5.1')
    .replaceAll("'r5'","'r52'").replaceAll("'r4'","'r51'")
    .replace("refs/'+id+","refs/'+(info.sprite.reference||id)+")
    .replace('<figcaption>三视图</figcaption>', '<figcaption id="source-title">三视图</figcaption>')
    .replace("get('reference').replaceChildren(ref);","get('source-title').textContent=id==='journalist_operator'?'同组女记者三视图':'三视图';get('reference').replaceChildren(ref);");
if(!batch)template=template.replaceAll('../../../','../../').replaceAll('../../figures-r3','../figures-r3');
const tabs=Object.entries(titles).map(([i,t])=>Number(i)===batch?`<strong>${t}</strong>`:
    `<a href="${batch?'../':''}${i==='0'?'':'batch'+i+'/'}index.html">${t}</a>`).join(' ');
template=template.replace('<main>',`<main><nav style="display:flex;gap:16px;flex-wrap:wrap;margin-bottom:12px;font-size:14px">${tabs}</nav>`);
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
  await page.evaluate(id=>window.select(id,'grip'),roster[0]);
  await page.locator('#next').click();
  await page.locator('dialog[open] canvas').waitFor();
  await page.keyboard.press('Escape');
  await page.locator('#roles button[value='+roster[1]+']').click();
  await page.locator('#next[src$="'+roster[1]+'-r52-grip.jpg"]').waitFor();
  await page.locator('#views button[value=front]').click();
  await page.keyboard.press('ArrowRight');
  await page.locator('#next[src$="'+roster[1]+'-r52-side.jpg"]').waitFor();
  await page.keyboard.press('ArrowDown');
  await page.locator('#old[src$="'+roster[2]+'-r51-side.jpg"]').waitFor();
  await page.setViewportSize({width:360,height:780});
  await page.mouse.move(0,0);
  await page.evaluate(()=>document.activeElement.blur());
  await page.evaluate(id=>window.select(id,'three'),roster[2]);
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
    await page.evaluate(async({roster,view,title})=>{
      const main=document.querySelector('main');
      main.innerHTML='<header><h1><small>CIVBENCH / R5.2</small></h1></header><div id="overview"></div>';
      main.querySelector('h1').append(title+' · '+views[view]);
      for(const id of roster){
        const section=document.createElement('section');
        const info=roles[id];
        const cells=[
          [info.name,await spriteCanvas(info.sprite,info.name)],
          ['R5.1',await image(capture(id,'r51',view),'R5.1')],
          ['R5.2',await image(capture(id,'r52',view),'R5.2')]
        ];
        for(const [title,item] of cells){
          const figure=document.createElement('figure'),heading=document.createElement('figcaption');
          heading.textContent=title;figure.append(heading,item);section.append(figure);
        }
        get('overview').append(section);
      }
    },{roster,view,title});
    await shot('batch'+batch+'-'+view,'main');
  }
  // Use the game portraits directly and preserve the exact same crop for every face.
  await page.setViewportSize({width:roster.length*145,height:790});
  await page.addStyleTag({content:
    '#portraits{display:grid;grid-template-columns:repeat('+Math.ceil(roster.length/2)+',1fr);gap:12px;margin-top:12px}'+
    '#portraits img{display:block;width:100%;height:auto}'+
    '#portraits figcaption{background:#1a3335;color:#f4e5c6;text-align:center;font-size:18px;padding:8px}'
  });
  await page.evaluate(async ({roster,title})=>{
    const main=document.querySelector('main');
    main.innerHTML='<header><h1><small>CIVBENCH / R5.2</small>'+title+'</h1></header><div id="portraits"></div>';
    for(const id of roster){
      const item=document.createElement('figure'),caption=document.createElement('figcaption');
      caption.textContent=roles[id].name;
      item.append(await image(capture(id,'r52','face'),caption.textContent),caption);
      get('portraits').append(item);
    }
  },{roster,title});
  await shot('portraits','main');
  assert.deepEqual(errors,[]);
  console.log('PASS offline review,',cards,'comparisons,',overviews.length,'comparison sheets, zoom, keyboard, mobile and no network');
}finally{await browser.close();}
