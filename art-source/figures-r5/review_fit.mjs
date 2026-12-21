// Compare the same in-engine camera before and after the focused fit corrections.
import fs from 'node:fs/promises';
import path from 'node:path';
import runtime from '../../scripts/browser-runtime.cjs';
const dir=path.resolve(import.meta.dirname,'../../output/figures-r52');
const names=[[6,'visitor_scientist','chest','大科学家','胸前与腰带下缘'],[4,'warriormonk','grip','武僧','袖口与前臂'],[4,'janissary','chest','苏丹亲兵','内襟与金边'],[5,'missionary','back','传教士','长袍下摆']];
const items=await Promise.all(names.map(async ([n,key,view,name,note])=>{
  const file=key+'-r52-'+view+'.jpg';
  const src=async sub=>'data:image/jpeg;base64,'+await fs.readFile(path.join(dir,sub,file),'base64');
  return {name,note,before:await src('log/reviewed'),after:await src('batch'+n+'/review')};
}));
const browser=await runtime.load('playwright').chromium.launch({headless:true,executablePath:runtime.chromiumExecutable()});
try{
  const page=await browser.newPage({viewport:{width:1460,height:1040}});
  await page.route(/^https?:/,r=>r.abort());
  await page.setContent(`<!doctype html><meta charset="utf-8"><style>
    *{box-sizing:border-box}body{background:#102425;color:#efe9d9;margin:24px 30px;font:17px 'Microsoft YaHei'}
    header{font-size:24px;font-weight:bold;letter-spacing:.3px;color:#e9c790;margin-bottom:16px}
    main{display:grid;grid-template-columns:1fr 1fr;gap:18px}
    section{background:#183134;padding:9px 13px 13px;display:grid;grid-template-columns:1fr 1fr;gap:5px 10px}
    h2{grid-column:1/-1;font-size:19px;margin:0 0 4px}small{font-size:15px;margin-left:18px;font-weight:normal}
    img{width:100%;height:374px;object-fit:contain;background:#2d403f}
    b{font-size:16px;color:#c5d4ce}b:last-of-type{color:#f1c78f}</style>
    <header>CIVBENCH　/　R5.2　　复核前后对照</header><main></main>`);
  await page.evaluate(async items=>{
    for(const {name,note,before,after} of items){
      const s=document.createElement('section');
      s.innerHTML='<h2>'+name+'<small>'+note+'</small></h2><b>初次送审</b><b>返修后</b>';
      for(const src of [before,after]){const i=new Image();i.src=src;await i.decode();s.append(i)}
      document.querySelector('main').append(s);
    }
    await document.fonts.ready;
  },items);
  await page.screenshot({path:path.join(dir,'R52_FIT.jpg'),quality:93,fullPage:true});
}finally{await browser.close()}
