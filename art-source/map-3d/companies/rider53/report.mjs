// Summarize the latest test run, retain independently hashable artifacts.
import fs from 'node:fs/promises';
import path from 'node:path';
import {createHash} from 'node:crypto';
import assert from 'node:assert/strict';
import runtime from '../../../../scripts/browser-runtime.cjs';
const sharp=runtime.load('sharp');
const d=path.resolve(process.env.RIDER_OUTPUT||'output/figures-r53/stage14/riders');
const cards=JSON.parse(await fs.readFile(path.join(d,'roster.json'),'utf8'));
const refs=JSON.parse(await fs.readFile('art-source/map-3d/companies/paintings.json','utf8'));
const ids=['horseman','knight','courser','cuirassier','cavalry','camelrider','han_cavalry','xuanjia_knight',
           'hetairoi','mamluk_knight','keshig','mandekalu_cavalry','cossack'];
const summary={figures:0,glbBytes:0,poses:0,pairTests:0,largestSink:0,units:{}};
const placements=[];
const size=342;
for(const [i,id] of ids.entries()){
  const item=summary.units[id]={...cards[id],painting:refs[id],artifacts:{}};
  summary.figures++;
  const base=path.join(d,id+'.jpg');
  for(const [j,index] of [0,1,2,3,4,5,6].entries()){
    const bytes=await sharp(base).extract({left:440*(index%4),top:440*Math.floor(index/4),width:440,height:440})
        .resize(size,size).png().toBuffer();
    placements.push({input:bytes,left:size*j,top:i*(size+2)});
  }
  for(const tier of ['field','gallery','blend']){
    const file=tier+'/'+id+(tier==='blend'?'.blend':'.glb');
    const raw=await fs.readFile(path.join(d,file));
    const art=item.artifacts[file]={bytes:raw.length,sha256:createHash('sha256').update(raw).digest('hex')};
    if(tier==='blend')continue;
    summary.glbBytes+=raw.length;
    const surface=JSON.parse(await fs.readFile(path.join(d,'poses',id+'-'+tier+'.intersections'),'utf8'));
    assert.equal(surface.frames,24);
    assert.deepEqual(surface.contacts,{});
    assert(surface.floor>-.001,id);
    summary.largestSink=Math.max(summary.largestSink,-surface.floor);
    summary.poses+=surface.frames;
    summary.pairTests+=surface.pairs*surface.frames;
    art.pairs=surface.pairs;
  }
}
const result=await sharp({create:{width:size*7,height:(size+2)*ids.length,channels:3,background:'#48463e'}})
       .composite(placements).jpeg({quality:91}).toFile(path.join(d,'rider-review.jpg'));
await fs.writeFile(path.join(d,'verified.json'),JSON.stringify(summary,null,2)+'\n');
console.log(summary.figures,summary.glbBytes,summary.poses,summary.pairTests,summary.largestSink,result.width,result.height);
