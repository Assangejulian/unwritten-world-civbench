'use strict';
// Regular release check with hydrated assets: node scripts/unit-casualty-art-check.cjs
// Optional isolated checks: CIV_ART_HYDRATED=/asset/cache CIV_CHROMIUM_EXECUTABLE=...;
// add --reference=/prior/checkout for an exact comparison of all painted living frames.
const fs=require('node:fs'),path=require('node:path'),http=require('node:http'),assert=require('node:assert/strict');
const {pathToFileURL}=require('node:url'),root=path.resolve(__dirname,'..'),runtime=require('./browser-runtime.cjs');
const ref=process.argv.find(x=>x.startsWith('--reference='))?.slice(12);
const assetDirs=(process.env.CIV_ART_HYDRATED||'').split(path.delimiter).filter(Boolean);
function serverFor(dir){
 const web=path.join(dir,'web');
 return http.createServer((req,res)=>{
  const file=decodeURIComponent(new URL(req.url,'http://localhost').pathname);
  if(file==='/'){res.setHeader('Content-Type','text/html');return res.end('<html><body></body></html>');}
  const roots=[web,...(file.startsWith('/assets/')?assetDirs:[])];
  for(const [i,base] of roots.entries()){
   const target=path.resolve(base,'.'+(i?file.slice(7):file));
   if(!target.startsWith(path.resolve(base)+path.sep)||!fs.existsSync(target)||!fs.statSync(target).isFile())continue;
   const data=fs.readFileSync(target);
   if(data.length<256&&data.toString().startsWith('version https://git-lfs'))continue;
   res.setHeader('Content-Type',({'js':'application/javascript','png':'image/png','webp':'image/webp'})[target.split('.').pop()]||'application/octet-stream');
   return res.end(data);
  }
  res.writeHead(404);res.end('Hydrate the required game assets with git lfs pull');
 });
}
async function inspect(browser,dir,legacy){
 const server=serverFor(dir);await new Promise(r=>server.listen(0,'127.0.0.1',r));
 const page=await browser.newPage();try{
  await page.goto('http://127.0.0.1:'+server.address().port);
  const roster=await page.evaluate(async()=>{window.vars=await import('/painted-actions.js');return Object.keys(vars.PAINTED_UNITS)});
  const rules=await import(pathToFileURL(path.join(dir,'src/rules.mjs'))),expected=Object.keys(rules.UNITS).sort();
  // A merchant's cart uses the dedicated trade atlas, not a battle sheet.
  assert.deepEqual([...roster,'great_person','great_admiral',...(expected.includes('trader')?['trader']:[])].sort(),expected);
  const results={};let nAdded=0;
  for(const name of roster){
   results[name]=await page.evaluate(async({name,legacy})=>{
    const a=new vars.PaintedUnitAtlas(); await a.ensure(name);
    const sheet=a.sheets.get(name);if(!sheet)throw Error(a.errors.join(';')||name);
    const fingerprint=frame=>{const data=frame.canvas.getContext('2d').getImageData(0,0,128,128).data;let H=2166136261,A=2166136261,area=0;
     for(let i=0;i<data.length;i++){H=Math.imul(H^data[i],16777619);if(i%4===3){A=Math.imul(A^data[i],16777619);if(data[i]>32)area++;}}
     return [H>>>0,A>>>0,area];
    };
    const living={};for(const action of ['idle','move','attack','work'])living[action]=Array.from({length:16},(_,i)=>fingerprint(a.frame(name,i,action)));
    const added=!!vars.PAINTED_UNITS[name].casualtyFile;
    if(added&&sheet.death)throw Error('Unexpected startup casualty decode: '+name);
    if(added&&!legacy){const p=a.prepareDeath(name);if(p!==a.prepareDeath(name))throw Error('Duplicate casualty request');await p;}
    const death=sheet.death?Array.from({length:8},(_,i)=>{const f=a.frame(name,i*2,'death');if(f.paintedIndex!==i)throw Error('Incorrect phase');return fingerprint(f);}):null;
    let elephant=null;if(name==='maurya_war_elephant'){
     const measure=f=>{const b=f.alpha.map(v=>v>32?1:0),stack=new Int32Array(b.length),pieces=[];let left=128,right=0;
      for(let j=0;j<b.length;j++)if(b[j]){left=Math.min(left,j%128);right=Math.max(right,j%128);}
      for(let j=0;j<b.length;j++)if(b[j]){let head=0,tail=1;b[j]=0;stack[0]=j;while(head<tail){const k=stack[head++];for(const v of [k%128?k-1:-1,k%128<127?k+1:-1,k-128,k+128])if(v>=0&&v<b.length&&b[v]){b[v]=0;stack[tail++]=v;}}pieces.push(tail);}
      const largest=Math.max(...pieces);return {mainBodies:pieces.filter(n=>n>largest*.18).length,width:right-left+1};};
     const all=new Map();for(const action of ['idle','move','attack'])for(let i=0;i<16;i++){const f=a.frame(name,i,action);all.set(f.paintedIndex,measure(f));}
     elephant={all:[...all.values()],idle:[...all.values()][0],display:sheet.displaySize};
    }return {living,death,added,elephant,errors:a.errors};
   },{name,legacy});
   const {living,death,added,errors}=results[name];assert.deepEqual(errors,[],name);
   for(const [a,count] of Object.entries({idle:4,move:8,attack:8}))assert.equal(new Set(living[a].map(p=>p[0])).size,count,name+' '+a);
   if(!legacy){assert(death&&death.length===8,name+' missing death');assert(death.every(p=>p[2]>10),name+' empty casualty cell');assert.equal(new Set(death.map(p=>p[0])).size,8,name+' duplicate colour cells');if(added){nAdded++;assert.equal(new Set(death.map(p=>p[1])).size,8,name+' duplicate casualty silhouettes');}}
  }
  const classes=await page.evaluate(async()=>{const G=await import('/great-person-art.js'),out={};
   for(const cls of G.GREAT_PERSON_ART_CLASSES){const u={type:cls==='admiral'?'great_admiral':'great_person',greatPersonClass:cls};
    const img=await new Promise(resolve=>{const ready=()=>resolve(G.greatPersonSource(u));const src=G.greatPersonSource(u,ready);if(src)resolve(src);});
    await G.ensureGreatPersonMoveArt(u);const signatures=[];
    for(let i=0;i<4;i++){const v=G.greatPersonMoveSource(u,i*4);signatures.push(v.canvas.toDataURL());}
    out[cls]=[img.naturalWidth,new Set(signatures).size];}return out;});
  for(const [k,[w,n]]of Object.entries(classes)){assert(w>0,k);assert.equal(n,4,k);}
  return {results,nAdded,classes:Object.keys(classes).length};
 }finally{await page.close();await new Promise(r=>server.close(r));}
}
(async()=>{const browser=await runtime.load('playwright').chromium.launch({executablePath:runtime.chromiumExecutable(),headless:true,args:['--no-sandbox','--disable-dev-shm-usage']});
 try{const {results,nAdded,classes}=await inspect(browser,root,false);
  const e=results.maurya_war_elephant.elephant;assert.equal(e.all.length,20);assert(e.all.every(p=>p.mainBodies===1),'Alternate elephant pasted into a living frame');assert(e.idle.width>=70,'Low-resolution elephant');
  if(ref){const {results:before}=await inspect(browser,ref,true);for(const [t,s]of Object.entries(results)){
   if(t==='maurya_war_elephant'){const old=before[t].elephant,ratio=(e.idle.width*e.display)/(old.idle.width*old.display);assert(Math.abs(ratio-1)<.05,'Elephant map footprint changed');
    assert(e.idle.width>=old.idle.width,'Elephant resolution regressed');continue;}
   assert.deepEqual(s.living,before[t].living,t+' affected living pixels');if(!s.added)assert.deepEqual(s.death,before[t].death,t+' affected an existing death');
  }}
  console.log('PASS '+Object.keys(results).length+' painted unit types, '+nAdded+' lazy eight-pose casualty atlases, '+classes+' Great Person movement classes'+(ref?', identical unaffected living/death pixels; one elephant per pose at unchanged map scale':''));}
 finally{await browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1});
