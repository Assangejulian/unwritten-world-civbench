// Offline, release-only converter. Use the shipping Electron renderer (or
// --chromium for isolated verification) and the original painted-frame path.
const fs=require('node:fs/promises');
const os=require('node:os');
const path=require('node:path');
const http=require('node:http');
const {createHash}=require('node:crypto');
const {spawn}=require('node:child_process');

const PIPELINE=['scripts/bake-painted-unit-atlases.cjs','web/painted-actions.js','web/unit-etchings.js','web/prepared-unit-atlas.js','scripts/prepared-unit-release.mjs'];
const ROOT=path.resolve(__dirname,'..');
const sha256=bytes=>createHash('sha256').update(bytes).digest('hex');
const sourceHash=bytes=>sha256(bytes.toString('utf8').replaceAll('\r\n','\n'));
function flags(argv){
  const out={};
  for(let i=0;i<argv.length;i+=2){
    const k=argv[i],v=argv[i+1];if(!['--output','--electron','--chromium','--source-map'].includes(k)||!v||v.startsWith('--')||Object.hasOwn(out,k))throw Error('Invalid argument: '+k);out[k]=v;
  }
  if(!out['--output']||Boolean(out['--electron'])===Boolean(out['--chromium']))throw Error('Usage: node scripts/bake-painted-unit-atlases.cjs --output DIR (--electron EXE | --chromium EXE) [--source-map JSON]');
  return out;
}
const MODULE_TYPE='text/javascript; charset=utf-8',MAX_BODY=8*1024*1024;
// Defined here to fingerprint browser extraction + Node build wiring together.
async function bakeInBrowser(types,post){
  const {PaintedUnitAtlas,PAINTED_UNITS,paintedFrameIndex}=await import('/painted-actions.js');
  const n=128,cols=4,actions=['idle','move','attack','work','death'];
  const canvas=(w,h)=>Object.assign(document.createElement('canvas'),{width:w,height:h});
  const ctx=c=>c.getContext('2d',{willReadFrequently:true});
  const plane=c=>ctx(c).getImageData(0,0,n,n).data;
  const rgbaHash=async p=>Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',p)),b=>b.toString(16).padStart(2,'0')).join('');
  const slots=actions.flatMap(action=>Array.from({length:17},(_,i)=>[action,i-1]));
  const metadata=({canvas,alpha,action,index,...props})=>props;
  const key=(type,action,index,hasDeath)=>action==='death'&&hasDeath
    ?'D'+(index<0?7:Math.min(7,Math.floor(Math.max(0,index)/16*8)))
    :'L'+paintedFrameIndex(type,action,index,16);
  const xy=cell=>[cell%cols*n,Math.floor(cell/cols)*n];
  const engine=navigator.userAgent.match(/Chrome\/[\d.]+/)?.[0]||'unknown';
  async function bake(type){
    const atlas=new PaintedUnitAtlas();
    // This bake server never serves baked data: even a configured checkout
    // must take the normal crop/normalize path. No eager casualty load here.
    await atlas.ensure(type);
    const sheet=atlas.sheets.get(type),spec=PAINTED_UNITS[type];
    if(!sheet||atlas.errors.length||!spec.file)throw Error(type+': '+atlas.errors.join('; '));
    const death=!!sheet.death;
    if(death!==!!spec.deathFile)throw Error(type+': unexpected inherent death state');
    const sources=[spec.file,spec.attackFile,spec.deathFile].filter(Boolean);
    const captured=new Map();
    for(const [action,index] of slots){
      const k=key(type,action,index,death),frame=atlas.frame(type,index,action),meta=metadata(frame);
      if((k.startsWith('D')!==!!(death&&action==='death'))||frame.paintedIndex!==Number(k.slice(1)))throw Error(type+': pose key mismatch: '+k);
      const pixels=ctx(frame.canvas).getImageData(0,0,n,n),prev=captured.get(k);
      if(prev&&JSON.stringify(prev.meta)!==JSON.stringify(meta))throw Error(type+': state changed a shared pose: '+k);
      if(!prev)captured.set(k,{meta,pixels});
    }
    const keys=[...captured.keys()].sort((a,b)=>a[0]===b[0]?Number(a.slice(1))-Number(b.slice(1)):a[0]==='L'?-1:1);
    const packed=canvas(cols*n,Math.ceil(keys.length/cols)*n),pctx=ctx(packed),frames={};
    for(const [cell,k] of keys.entries()){
      const {meta,pixels}=captured.get(k);
      pctx.putImageData(pixels,...xy(cell));
      frames[k]={cell,meta,rgbaSha256:await rgbaHash(pixels.data)};
    }
    const url=packed.toDataURL('image/png'),decoded=new Image();
    await new Promise((ok,no)=>{decoded.onload=ok;decoded.onerror=no;decoded.src=url;});
    if(decoded.width!==packed.width||decoded.height!==packed.height)throw Error(type+': atlas dimensions changed on decode');
    for(const [action,index] of slots){
      const k=key(type,action,index,death),{cell,meta,rgbaSha256}=frames[k],c=canvas(n,n);
      ctx(c).drawImage(decoded,...xy(cell),n,n,0,0,n,n);
      if(await rgbaHash(plane(c))!==rgbaSha256||JSON.stringify(meta)!==JSON.stringify(metadata(atlas.frame(type,index,action))))throw Error(type+': decoded pixels or metadata mismatch '+action+':'+index);
    }
    return {entry:{file:type+'.png',width:packed.width,height:packed.height,death,specSize:sheet.spec.size,
      displaySize:sheet.displaySize,topRatio:sheet.topRatio,sources,frames},png:url.slice('data:image/png;base64,'.length),slots:slots.length};
  }
  for(const type of types){
    let data;
    try{data=await bake(type);}catch(error){data={error:String(error.message||error)};}
    await post('/unit',{type,...data});
  }
  return {engine};
}
const PAGE='<!doctype html><meta charset=utf-8><title>CivBench offline atlas bake</title><script type="module" src="/bake.mjs"></script>';
const LOOPBACK_CSP="default-src 'none'; script-src 'self'; img-src 'self' data:; connect-src 'self'";
function serveText(res,status,body,type=MODULE_TYPE){
  res.writeHead(status,{'Content-Type':type,'Content-Security-Policy':LOOPBACK_CSP,'Cache-Control':'no-store','X-Content-Type-Options':'nosniff'});res.end(body);
}
const BOOTSTRAP=`
const {app,BrowserWindow}=require('electron');
app.setPath('userData',process.env.CIVBAKE_PROFILE);
let window;
app.whenReady().then(()=>{
  window=new BrowserWindow({show:false,webPreferences:{contextIsolation:true,sandbox:true,backgroundThrottling:false}});
  window.webContents.setWindowOpenHandler(()=>({action:'deny'}));
  window.loadURL(process.env.CIVBAKE_URL).catch(error=>{console.error(error);app.exit(1);});
}).catch(error=>{console.error(error);app.exit(1);});
`;
async function main(){
  const opts=flags(process.argv.slice(2)),out=path.resolve(opts['--output']);
  const sourceMap=opts['--source-map']?JSON.parse(await fs.readFile(opts['--source-map'],'utf8')):{};
  const {PAINTED_UNITS}=await import('../web/painted-actions.js');
  const {preparedEntry}=await import('../web/prepared-unit-atlas.js');
  const {atlasSources,atlasExclusion}=await import('./prepared-unit-release.mjs');
  const catalogue=Object.keys(PAINTED_UNITS).sort(),skipped={},types=[];
  const sourceBytes=new Map(),inputErrors=new Map();
  async function asset(name){
    let body=await fs.readFile(path.join(ROOT,'web/assets',name));
    if(body.length<150){
      const pointer=body.toString('utf8').match(/^version https:\/\/git-lfs.github.com\/spec\/v1\r?\noid sha256:([a-f0-9]{64})\r?\nsize (\d+)/);
      if(pointer){
        if(!Object.hasOwn(sourceMap,name))throw Error('Bake input is not hydrated: '+name);
        body=await fs.readFile(sourceMap[name]);
        if(body.length!==Number(pointer[2])||sha256(body)!==pointer[1])throw Error('Bake input does not match its LFS pointer: '+name);
      }
    }
    sourceBytes.set(name,{file:name,sha256:sha256(body),bytes:body.length});return body;
  }
  for(const type of catalogue){
    const reason=atlasExclusion(type);
    if(reason)skipped[type]={reason};
    else types.push(type);
  }
  const files={};for(const f of PIPELINE)files[f]=sourceHash(await fs.readFile(path.join(ROOT,f)));
  const manifest={version:1,resolution:128,columns:4,pipeline:{version:1,files,engine:null},units:{}};
  const assets=new Map(),seen=new Set();
  let originalBytes=0,atlasBytes=0,exactSlots=0,passedSlots=0;
  function accept({type,entry,png,slots,error}){
    if(!types.includes(type)||seen.has(type))throw Error('Unexpected atlas result: '+type);
    seen.add(type);
    if(error){
      const input=atlasSources(PAINTED_UNITS[type]).map(s=>inputErrors.get(s)).find(Boolean);
      skipped[type]={reason:input?'input':'parity-or-layout',detail:input||error};return;
    }
    if(slots!==85)throw Error('Incomplete atlas parity report: '+type);
    exactSlots+=slots;
    const bytes=Buffer.from(png,'base64');
    if(bytes.length<24||bytes.subarray(0,8).toString('hex')!=='89504e470d0a1a0a'
      ||bytes.readUInt32BE(16)!==entry.width||bytes.readUInt32BE(20)!==entry.height)throw Error('Invalid baked PNG: '+type);
    const sources=entry.sources.map(file=>{const src=sourceBytes.get(file);if(!src)throw Error('Missing source proof: '+file);return src;});
    const full={...entry,bytes:bytes.length,sha256:sha256(bytes),sources};
    const legacyBytes=sources.reduce((n,s)=>n+s.bytes,0);
    manifest.units[type]=full;
    try{preparedEntry(manifest,type,128);}
    catch(error){delete manifest.units[type];skipped[type]={reason:'unsupported-layout',detail:error.message};return;}
    // Charge the full pretty-printed manifest contribution plus slack for
    // package configuration and headers; no converted unit raises size.
    const overhead=Buffer.byteLength(JSON.stringify({units:{[type]:full}},null,2))+512;
    if(bytes.length+overhead>=legacyBytes){
      delete manifest.units[type];skipped[type]={reason:'larger',legacyBytes,preparedBytes:bytes.length+overhead};return;
    }
    originalBytes+=legacyBytes;atlasBytes+=bytes.length;passedSlots+=slots;assets.set(entry.file,bytes);
  }
  let resolve,reject;
  const result=new Promise((ok,no)=>{resolve=ok;reject=no});
  // Prevent an unhandled rejection while Chromium is being launched.
  result.catch(()=>{});
  const js='const task='+bakeInBrowser.toString()+';\nconst post=async(url,payload)=>{const response=await fetch(url,{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify(payload)});if(!response.ok)throw Error("Bake rejected "+url)};\ntry{await post("/complete",{result:await task('+JSON.stringify(types)+',post)})}catch(error){await post("/complete",{error:String(error.stack||error)})}';
  const server=http.createServer(async (req,res)=>{
    const url=req.url;
    try{
      if(req.method==='POST'&&(url==='/complete'||url==='/unit')){
        let length=0;const chunks=[];
        for await(const c of req){length+=c.length;if(length>MAX_BODY)throw Error('Bake result too large');chunks.push(c);}
        const message=JSON.parse(Buffer.concat(chunks));
        if(url==='/unit'){accept(message);return serveText(res,200,'ok','text/plain');}
        serveText(res,200,'ok','text/plain');
        if(message.error)reject(Error(message.error));else resolve(message.result);return;
      }
      if(req.method!=='GET')return serveText(res,405,'Method not allowed','text/plain');
      if(url==='/')return serveText(res,200,PAGE,'text/html; charset=utf-8');
      if(url==='/bake.mjs')return serveText(res,200,js);
      // Allow only real source inputs and same-checkout top-level JS imports.
      // Never serve a prior packaged atlas while generating a new one.
      if(/^\/[a-zA-Z0-9_-]+\.js$/.test(url))return serveText(res,200,await fs.readFile(path.join(ROOT,'web',url.slice(1))));
      if(/^\/assets\/[a-zA-Z0-9_.\/-]+\.(png|webp)$/.test(url)&&!url.includes('..')&&!url.startsWith('/assets/prepared-unit-atlases/')){
        const name=url.slice('/assets/'.length);
        let body;
        try{body=await asset(name);}
        catch(error){inputErrors.set(name,error.code==='ENOENT'?'Missing asset: '+name:error.message);return serveText(res,404,'Missing bake input','text/plain');}
        return serveText(res,200,body,url.endsWith('.png')?'image/png':'image/webp');
      }
      serveText(res,404,'Not found','text/plain');
    }catch(error){
      if(error.code!=='ENOENT')reject(error);
      if(!res.headersSent)serveText(res,404,'Not found','text/plain');else res.destroy();
    }
  });
  const temp=await fs.mkdtemp(path.join(os.tmpdir(),'civ-unit-bake-'));
  let browser,timer;
  try{
    await new Promise((ok,no)=>{server.once('error',no);server.listen(0,'127.0.0.1',ok);});
    const origin='http://127.0.0.1:'+server.address().port;
    const userData=path.join(temp,'profile');
    const electron=opts['--electron'];
    if(electron){
      const appDir=path.join(temp,'bootstrap');await fs.mkdir(appDir);
      await fs.writeFile(path.join(appDir,'package.json'),JSON.stringify({name:'civ-unit-bake',version:'1.0.0',main:'main.cjs'}));
      await fs.writeFile(path.join(appDir,'main.cjs'),BOOTSTRAP);
      const env={...process.env,CIVBAKE_PROFILE:userData,CIVBAKE_URL:origin};delete env.ELECTRON_RUN_AS_NODE;
      browser=spawn(path.resolve(electron),[appDir],{windowsHide:true,stdio:['ignore','ignore','inherit'],env});
    }else{
      const args=['--headless=new','--no-first-run','--disable-background-networking','--disable-dev-shm-usage','--user-data-dir='+userData];
      // Standalone development probe only; packaged Electron retains sandbox.
      if(process.platform==='linux'&&process.env.CIV_BAKE_CHROMIUM_NO_SANDBOX==='1')args.push('--no-sandbox','--no-zygote');
      browser=spawn(path.resolve(opts['--chromium']),[...args,origin],{windowsHide:true,stdio:['ignore','ignore','inherit']});
    }
    browser.once('error',reject);
    browser.once('exit',(code,signal)=>reject(Error('Bake browser exited early: '+(signal??code))));
    timer=setTimeout(()=>reject(Error('Timed out waiting for atlas generation')),420000);
    const baked=await result;
    if(!baked||seen.size!==types.length)throw Error('Incomplete atlas catalogue report');
    manifest.pipeline.engine=baked.engine;
    const json=JSON.stringify(manifest,null,2)+'\n';
    await fs.mkdir(out,{recursive:true});
    // Only publish a manifest after the PNGs and all exact decoder checks exist.
    for(const [file,png] of assets){
      await fs.writeFile(path.join(out,file+'.pending'),png);await fs.rename(path.join(out,file+'.pending'),path.join(out,file));
    }
    await fs.writeFile(path.join(out,'manifest.json.pending'),json);await fs.rename(path.join(out,'manifest.json.pending'),path.join(out,'manifest.json'));
    console.log(JSON.stringify({catalogue:catalogue.length,types:Object.keys(manifest.units),skipped,exactSlots,acceptedSlots:passedSlots,atlasBytes,manifestBytes:Buffer.byteLength(json),originalBytes,engine:baked.engine}));
  }finally{
    clearTimeout(timer);
    if(browser&&browser.exitCode===null&&!browser.signalCode){
      const exited=new Promise(ok=>browser.once('exit',ok));browser.kill();
      let timeout;await Promise.race([exited,new Promise(ok=>{timeout=setTimeout(ok,2000);})]);clearTimeout(timeout);
    }
    server.closeAllConnections();await new Promise(ok=>server.close(ok));
    await fs.rm(temp,{recursive:true,force:true,maxRetries:5,retryDelay:150}).catch(()=>{});
  }
}
main().catch(error=>{console.error(error);process.exitCode=1});
