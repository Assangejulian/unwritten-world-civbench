// Read the original idle artwork using the same split rules as the game.
// Save local review crops and register the source pixels for curved inlays.
import fs from 'node:fs/promises';
import path from 'node:path';
import {spawn} from 'node:child_process';
import {once} from 'node:events';
import {createHash} from 'node:crypto';
import runtime from './browser-runtime.cjs';
import {PAINTED_UNITS} from '../web/painted-actions.js';
import {UNITS} from '../src/rules.mjs';
import {greatPersonArtKey,GREAT_PERSON_MODELS} from '../web/great-person-art.js';

const root=path.resolve(import.meta.dirname,'..'),dir=path.resolve(process.env.HCX_CHECK_OUTPUT||'output/playwright/company-reference');
const sharp=runtime.load('sharp');
const art=path.join(dir,'paintings'),records={};
await fs.mkdir(art,{recursive:true});
const raw=new Map();
for(const group of ['unit-poses-20261019','epoch-units-20261205']){
  try{
    const manifest=JSON.parse(await fs.readFile(path.join(root,'art-source',group,'manifest.json'),'utf8'));
    for(const entry of manifest.records||[])if(entry.cells&&entry.trim&&entry.source)raw.set(entry.key,entry);
  }catch(err){if(err.code!=='ENOENT')throw err;}
}
// The earlier atlases predate the manifests. The first connected figure
// has uneven, transparent margins. Register it before WebP downsampling.
const archives={
  'medical-20261006':{
    herbalist:[97,7,99,232],
    surgeon:[95,13,108,232],
    fieldmedic:[81,15,99,262],
    ambulance:[13,36,215,160],
  },
  'siege-aviation-20261006':{
    trebuchet:[34,45,252,194],
    bomber:[20,34,343,153],
  },
  'world-systems-20261007':{
    infantry:[137,8,115,223],
    mechanized:[16,24,224,208],
    modernarmor:[7,24,213,185],
    rocketartillery:[15,29,238,182],
    missilecruiser:[12,11,244,190],
    assaultship:[13,32,234,159],
    apostle:[75,7,121,218],
    inquisitor:[109,16,101,204],
  },
  'naval-warfare-20261008':{
    submarine:[17,80,263,159],
    nuclearsubmarine:[31,37,354,134],
  },
  'air-warfare-20261008':{
    fighter:[48,32,333,168],
    jetfighter:[48,24,335,161],
    stealthfighter:[49,37,327,159],
    stealthbomber:[9,57,361,133],
    antiair:[81,14,283,183],
    sam:[76,15,258,187],
  },
  'carrier-20261010':{
    aircraftcarrier:[7,10,345,237],
  },
};
for(const [group,figures] of Object.entries(archives)){
  for(const [key,rect] of Object.entries(figures)){
    const [left,top,width,height]=rect;
    raw.set(key,{source:'art-source/'+group+'/'+key+'.png',cells:[{left,top,width,height}],trim:{left:0,top:0}});
  }
}
if(raw.has('observationdrone'))raw.set('drone',raw.get('observationdrone'));
const server=spawn(process.execPath,['art-source/map-3d/preview.mjs','0'],{cwd:root,stdio:['ignore','pipe','inherit'],windowsHide:true});
let browser;
try{
  const url=String((await once(server.stdout,'data'))[0]).trim();
  browser=await runtime.load('playwright').chromium.launch({executablePath:runtime.chromiumExecutable(),headless:true,args:['--disable-gpu']});
  const page=await browser.newPage({viewport:{width:280,height:200}});
  await page.route(url,r=>r.fulfill({contentType:'text/html',body:'<title>Reference</title>'}));
  await page.goto(url);
  const index=process.argv.includes('--index');
  const only=process.argv.slice(2).filter(arg=>arg!=='--index');
  if(index&&only.length)throw Error('The studio index requires the full cast.');
  const keys=only.length?only:[...Object.keys(UNITS),...Object.keys(GREAT_PERSON_MODELS)];
  for(const key of keys){
    const actor=PAINTED_UNITS[key];
    let file=actor?.file||(key==='trader'?'civ6-districts/trader.png':'great-people/'+(GREAT_PERSON_MODELS[key]?key.slice(8).replace('_','-'):greatPersonArtKey({type:key}))+'.webp');
    let src='web/assets/'+file,data,cell,entry=raw.get(key);
    if(entry&&(!entry.method||file.startsWith('unit-poses/'))){
      const source=await fs.readFile(path.join(root,entry.source)).catch(()=>null);
      if(source&&(!entry.sourceSha256||entry.sourceSha256===createHash('sha256').update(source).digest('hex'))){
        const {left,top,width,height}=entry.cells[entry.sourceIndices?.[0]??0];
        src=entry.source;cell={left:left+entry.trim.left,top:top+entry.trim.top,width,height};
        data=await sharp(source).extract(cell).png().toBuffer();
      }
    }
    if(!data&&actor&&!actor.grid){
      const encoded=await page.evaluate(async key=>{
        const {PAINTED_UNITS,splitPoses}=await import('/painted-actions.js');
        const s=PAINTED_UNITS[key],img=new Image();
        img.src='/assets/'+s.file;await img.decode();
        const {poses}=splitPoses(img,20,4,512,s.attackFile?12:20,true,s.rowSplits||null);
        const {canvas,bounds}=poses[0];
        return {data:canvas.toDataURL('image/png').split(',')[1],left:bounds.left,top:bounds.top};
      },key);
      data=Buffer.from(encoded.data,'base64');
      cell={left:encoded.left,top:encoded.top};
    }
    if(!data){
      const img=sharp(path.join(root,src));
      const {width,height}=await img.metadata();
      cell={left:0,top:0,width:actor?width/4:key==='trader'?width/2:width,height:actor?height/5:height};
      data=await img.extract(cell).png().toBuffer();
    }
    const out=await sharp(data).trim({threshold:28}).png().toFile(path.join(art,key+'.png'));
    records[key]={src,cell:{left:cell.left-(out.trimOffsetLeft??0),top:cell.top-(out.trimOffsetTop??0)},
      width:out.width,height:out.height};
  }
  await fs.writeFile(path.join(art,'frames.json'),JSON.stringify(records,null,2)+'\n');
  if(index){
    const lines=Object.entries(records).map(([key,{src,cell,width,height}])=>
      '  '+JSON.stringify(key)+': '+JSON.stringify([src,cell.left,cell.top,width,height]));
    await fs.writeFile(path.join(root,'art-source/map-3d/companies/paintings.json'),'{\n'+lines.join(',\n')+'\n}\n');
  }
  console.log('PASS',keys.length,'original idle views,',Array.from(Object.values(records)).filter(r=>r.src.startsWith('art-source')).length,'high resolution source cells');
}finally{await browser?.close();server.kill();}
