// Pack the original paintings into fixed slots. The game uses a single image for all research cards.
import fs from 'node:fs/promises';
import path from 'node:path';
import { load } from '../../scripts/browser-runtime.cjs';
import { TECHS,CIVICS,researchUnlocks } from '../../src/rules.mjs';
import { FACILITY_FRAMES, MODERNIZATION_FRAMES, EXPANSION_FACILITY_FRAMES } from '../../web/facility-expansion.js';
const sharp=load('sharp'), dir=import.meta.dirname, root=path.resolve(dir,'../../web');
const assets=path.join(root,'assets'),dest=path.join(assets,'ui/research');
await fs.mkdir(dest,{recursive:true});
const keys=JSON.parse(await fs.readFile(path.join(dir,'keys.json'),'utf8'));
const bg={r:7,g:17,b:28};
const pages=[];
async function pack(name,icons,size,cols){
  const rows=Math.ceil(icons.size/cols),meta={cols,rows,keys:[...icons.keys()]};
  const layers=[...icons.values()].map((input,i)=>({input,left:i%cols*size,top:Math.floor(i/cols)*size}));
  const info=await sharp({create:{width:size*cols,height:size*rows,channels:3,background:bg}})
    .composite(layers).webp({quality:91,smartSubsample:true}).toFile(path.join(dest,name+'.webp'));
  pages.push({name,...meta});
  console.log(name,icons.size,info.size);
}
// Locate the darkest gutter between neighboring cells, then fit the artwork inside its metal rim.
const icons=new Map();
for (const [j,ids] of keys.entries()){
  const file=path.join(dir,'sheet-'+j+'.png'), image=sharp(file).removeAlpha();
  const {data,info:{width:w,height:h}}=await image.clone().raw().toBuffer({resolveWithObject:true});
  const n=Math.sqrt(ids.length), value=(x,y)=>{const i=3*(y*w+x);return Math.max(data[i]-10,data[i+1]-20,data[i+2]-32)};
  function seams(V,H,pixel){
    const edges=[0];
    for(let i=1;i<n;i++){
      let cost=Infinity,cut;
      for(let a=Math.round((i-.18)*V/n);a<=(i+.18)*V/n;a++){
        let sum=.8*Math.abs(a-i*V/n);
        for(let b=0;b<H;b++)sum+=Math.max(0,pixel(a,b)-24);
        if(sum<cost){cost=sum;cut=a;}
      }
      edges.push(cut);
    }
    return edges.concat(V);
  }
  const xs=seams(w,h,value),ys=seams(h,w,(y,x)=>value(x,y));
  for(const [index,id] of ids.entries()){
    const col=index%n,row=Math.floor(index/n),points=[];
    for(let y=ys[row];y<ys[row+1];y++)for(let x=xs[col];x<xs[col+1];x++)if(value(x,y)>49)points.push([x,y]);
    if(points.length<800||icons.has(id))throw Error(id);
    const sorted=axis=>points.map(p=>p[axis]).sort((a,b)=>a-b);
    const limits=a=>[a[Math.floor(a.length*.002)],a[Math.floor(a.length*.998)]];
    const [x0,x1]=limits(sorted(0)),[y0,y1]=limits(sorted(1));
    const cx=Math.round((x0+x1)/2),cy=Math.round((y0+y1)/2);
    const d=points.map(([x,y])=>(x-cx)**2+(y-cy)**2).sort((a,b)=>a-b);
    const radius=Math.ceil(Math.sqrt(d[Math.floor(d.length*.987)])*1.025);
    const left=Math.max(xs[col],cx-radius),top=Math.max(ys[row],cy-radius);
    const right=Math.min(xs[col+1],cx+radius),bottom=Math.min(ys[row+1],cy+radius);
    const cropped=await image.clone().extract({left,top,width:right-left,height:bottom-top}).extend({
      left:left-cx+radius,top:top-cy+radius,right:cx+radius-right,bottom:cy+radius-bottom,background:bg
    }).png().toBuffer();
    icons.set(id,await sharp(cropped).resize(96,96).png().toBuffer());
  }
}
for(const id of [...Object.keys(TECHS),...Object.keys(CIVICS)])if(!icons.has(id))throw Error('Missing '+id);
const buildings=keys.pop();
const extra=new Map(buildings.map(id=>[id,icons.get(id)]));
for(const id of buildings)icons.delete(id);
await pack('medals',icons,96,14);

// Small unlocks use map and workshop art. Never request a full-resolution wonder per cell.
const small=new Map();
const sources=[[FACILITY_FRAMES,'facility-atlas.png',6,4],[MODERNIZATION_FRAMES,'modernization/atlas-v2.webp',6,4],[EXPANSION_FACILITY_FRAMES,'modernization/facility-expansion.webp',3,2]];
const files={barracks:'fortifications/barracks.webp',aqueduct:'scenery/aqueduct-v1.webp'};
for(const k of ['govplaza','canal','diplomatic_quarter','preserve'])files[k]='civ6-districts/'+k+'.png';
for(const k of ['waterpark','ferriswheel','aquarium','aquaticscenter'])files[k]='order-models/'+k+'.webp';
for (const cat of [TECHS,CIVICS])for(const k of Object.keys(cat))for(const u of researchUnlocks(k,cat===CIVICS)){
  const key=u.k+'-'+u.id,id=u.id;
  if(small.has(key))continue;
  const file=({unit:'unit-busts/'+id+'.webp',wonder:'wonders/'+id+'.png',res:'ui/annals/ic-'+id+'.webp',imp:'order-models/'+id+'.webp',building:files[id]})[u.k];
  let image;
  if(file){
    image=sharp(path.join(assets,file));
    if(u.k==='wonder'||file.startsWith('civ6-districts/')){
      // Structures are strips of intact, damaged and ruined states.
      const {width,height}=await image.metadata();
      image=image.extract({left:0,top:0,width:Math.floor(width/3),height});
    }
  } else if(extra.has(key))image=sharp(extra.get(key));
  else if(u.k==='building'){
    const src=sources.find(([ids])=>ids.includes(id));
    if(!src)continue;
    const [names,sheet,cols,rows]=src,i=names.indexOf(id);
    image=sharp(path.join(assets,sheet));
    const meta=await image.metadata(),sw=meta.width/cols,sh=meta.height/rows;
    image=image.extract({left:Math.floor(i%cols*sw),top:Math.floor(Math.floor(i/cols)*sh),width:Math.floor(sw),height:Math.floor(sh)});
  } else continue;
  small.set(key,await image.resize(48,48,{fit:'contain',background:bg}).flatten({background:bg}).png().toBuffer());
}
await pack('unlocks',small,48,16);
const lines=['// Generated sprite coordinates. Each ID keeps its own position across ruleset changes.'];
for(const {name,keys,rows,cols} of pages){
  lines.push('export const '+name+'={cols:'+cols+',rows:'+rows+',keys:[');
  for(let i=0;i<keys.length;i+=cols)lines.push('  '+keys.slice(i,i+cols).map(k=>"'"+k+"'").join(',')+',');
  lines.push(']};');
}
await fs.writeFile(path.join(root,'ui-b/research-atlas.js'),lines.join('\n')+'\n');