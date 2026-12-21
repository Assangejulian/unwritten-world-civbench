// Render the local proof sheets at the size needed for the compact PDF.
import fs from 'node:fs/promises';
import path from 'node:path';
import {pathToFileURL} from 'node:url';
import runtime from '../../scripts/browser-runtime.cjs';
const root=path.resolve(import.meta.dirname,'../../output/figures-r52');
const dest=path.join(root,'print-cache');
await fs.mkdir(dest,{recursive:true});
const browser=await runtime.load('playwright').chromium.launch({headless:true,executablePath:runtime.chromiumExecutable()});
try {
  const page=await browser.newPage();
  await page.route(/^https?:/,r=>r.abort());
  await page.goto(pathToFileURL(path.join(root,'batch3/index.html')).href);
  for (let n=0;n<=6;n++){
    const base=n?path.join(root,'batch'+n):root;
    const batch=JSON.parse(await fs.readFile(path.join(base,n?'report.json':'pilots.json'),'utf8'));
    for(const id of Object.keys(batch.figures)){
      for(const [view,width] of Object.entries({three:1168,face:328,grip:320,legs:304,mapfield:306,field:210,side:210,back:210})){
        const full=view==='three';
        const file=id+(full?'-':'-r52-')+view+'.jpg';
        const src='data:image/jpeg;base64,'+await fs.readFile(path.join(base,full?'compare':'review',file),'base64');
        const data=await page.evaluate(async({width,src})=>{
          const im=new Image(); im.src=src; await im.decode();
          const canvas=document.createElement('canvas');
          canvas.width=width;canvas.height=Math.round(width*im.height/im.width);
          const ctx=canvas.getContext('2d');ctx.imageSmoothingQuality='high';
          ctx.drawImage(im,0,0,canvas.width,canvas.height);
          return canvas.toDataURL('image/jpeg',width>800?.85:.82).split(',')[1];
        },{width,src});
        await fs.writeFile(path.join(dest,file),Buffer.from(data,'base64'));
      }
    }
    console.log('Printed',n);
  }
} finally { await browser.close(); }
