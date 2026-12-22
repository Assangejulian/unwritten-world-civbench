import {spawn} from 'node:child_process';
import {readFile,writeFile,mkdir,readdir,rename,stat,unlink} from 'node:fs/promises';
import {StringDecoder} from 'node:string_decoder';
import {createHash} from 'node:crypto';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
import {setTimeout as delay} from 'node:timers/promises';
import {CIVS} from './rules.mjs';
import {challenges, sourcePath} from './opponents.mjs';
export const ROOT=path.resolve(path.dirname(fileURLToPath(import.meta.url)),'..');
const playerDir=path.join(ROOT,'players'),binDir=path.join(ROOT,'bin'),EXE_EXT=process.platform==='win32'?'.exe':'';
export function driverEnv(extra={}){
  const env={};
  for(const key of ['PATH','Path','SYSTEMROOT','SystemRoot','COMSPEC','ComSpec','TEMP','TMP','HOME','USERPROFILE'])if(process.env[key]!==undefined)env[key]=process.env[key];
  return {...env,...extra};
}
let compilerPromise;
export function validFile(file){return typeof file==='string'&&/^[A-Za-z0-9_-][A-Za-z0-9_.-]{0,90}\.cpp$/.test(file);}
export async function compiler(){
  return compilerPromise??=(async()=>{
    const override=process.env.CIV_CPP_COMPILER;
    if(override)return {executable:override,prefix:[],name:path.basename(override)};
    const dirs=await readdir(path.join(ROOT,'tools')).catch(()=>[]);
    const folder=dirs.find(d=>d.startsWith('zig-windows-x86_64-')||d.startsWith('zig-x86_64-windows-'));
    if(folder)return {executable:path.join(ROOT,'tools',folder,'zig.exe'),prefix:['c++'],name:folder};
    throw new Error('未找到 C++ 编译器。请运行 Setup-Compiler.ps1，或设置 CIV_CPP_COMPILER。');
  })();
}
export async function runProcess(executable,args,{input='',timeout=1500,maxOutput=256*1024,env={},minimalEnv=false}={}){
  return new Promise((resolve,reject)=>{
    const started=performance.now(),child=spawn(executable,args,{cwd:ROOT,windowsHide:true,stdio:['pipe','pipe','pipe'],env:minimalEnv?driverEnv(env):{...process.env,...env}});
    const outDec=new StringDecoder('utf8'),errDec=new StringDecoder('utf8');
    let stdout='',stderr='',finished=false,bytes=0;
    const done=(error,result)=>{if(finished)return;finished=true;clearTimeout(timer);error?reject(error):resolve(result);};
    const timer=setTimeout(()=>{child.kill();done(new Error(`进程超过 ${timeout}ms 限制。`));},timeout);
    child.on('error',e=>done(e));
    child.stdout.on('data',chunk=>{bytes+=chunk.length;if(bytes>maxOutput){child.kill();done(new Error('驱动输出超过上限。'));}else stdout+=outDec.write(chunk);});
    child.stderr.on('data',chunk=>{if(stderr.length<6000)stderr+=errDec.write(chunk);});
    child.on('close',code=>{stdout+=outDec.end();if(stderr.length<6000)stderr+=errDec.end();done(null,{code,stdout,stderr,ms:Math.round(performance.now()-started)});});
    child.stdin.on('error',()=>{});child.stdin.end(input);
  });
}
async function fingerprint(file){return createHash('sha256').update(await readFile(path.join(ROOT,sourcePath(file)))).update(await readFile(path.join(ROOT,'sdk','civ.hpp'))).update((await compiler()).name).digest('hex');}
export async function driverInfo(file){
  if(!validFile(file))throw new Error('Invalid player filename');
  const stem=file.replace(/\.cpp$/,''),legacyBinary=path.join(binDir,stem+EXE_EXT);
  const rawMeta=await readFile(legacyBinary+'.json','utf8').catch(()=>'{}');
  let meta={};try{meta=JSON.parse(rawMeta)||{};}catch{meta={};}
  const published=typeof meta.binary==='string'&&/^[A-Za-z0-9_.-]+$/.test(meta.binary)&&(!EXE_EXT||meta.binary.endsWith(EXE_EXT))&&meta.binary.startsWith(stem+'.'+String(meta.hash).slice(0,16)+'.');
  const binary=published?path.join(binDir,meta.binary):legacyBinary;
  let sourceHash;try{sourceHash=await fingerprint(file);}catch{return {file,status:'unavailable',message:'Compiler or source unavailable'};}
  const exists=await stat(binary).then(()=>true).catch(()=>false);
  return {file,status:exists&&meta.hash===sourceHash?'ready':'uncompiled',binary,hash:sourceHash,builtAt:meta.builtAt,compiler:meta.compiler};
}
const compiling=new Map();
async function publishMetadata(pending,metadata){
  // Live readers can briefly deny Windows replacement; retain atomic publication and bounded retries.
  for(let attempt=0;;attempt++){try{await rename(pending,metadata);return;}catch(error){if(process.platform!=='win32'||!['EPERM','EBUSY'].includes(error.code)||attempt>=9)throw error;await delay(50*(attempt+1));}}
}
export async function compileDriver(file,force=false){
  if(!validFile(file))throw new Error('Invalid player filename');
  if(compiling.has(file))return compiling.get(file);
  const promise=(async()=>{
    const info=await driverInfo(file);if(!force&&info.status==='ready')return info;
    const tool=await compiler();await mkdir(binDir,{recursive:true});
    const binary=path.join(binDir,file.replace(/\.cpp$/,EXE_EXT)),tempBase=(EXE_EXT?binary.slice(0,-EXE_EXT.length):binary)+'.building',temporary=tempBase+EXE_EXT;
    const args=[...tool.prefix,'-std=c++17','-O2','-g0','-DNDEBUG','-I',path.join(ROOT,'sdk'),path.join(ROOT,sourcePath(file)),'-o',temporary];
    const metadata=binary+'.json',pending=metadata+'.pending';
    try{
      const result=await runProcess(tool.executable,args,{timeout:300000,maxOutput:256*1024,env:{ZIG_LOCAL_CACHE_DIR:path.join(ROOT,'tools','cache'),ZIG_GLOBAL_CACHE_DIR:path.join(ROOT,'tools','global-cache')}});
      if(result.code!==0)throw new Error(result.stderr||result.stdout||`Compiler exited with ${result.code}`);
      const builtHash=await fingerprint(file);if(builtHash!==info.hash)throw new Error('编译过程中源码发生变化，请重新编译。');
      let published;
      try{await rename(temporary,binary);}catch(error){
        if(!['EPERM','EBUSY'].includes(error.code)||process.platform!=='win32')throw error;
        // A live Windows process locks its executable. Publish a new artifact
        // rather than terminating the user's game or replacing its running file.
        published=file.replace(/\.cpp$/,'')+'.'+builtHash.slice(0,16)+'.'+Date.now().toString(36)+EXE_EXT;
        await rename(temporary,path.join(binDir,published));
      }
      await writeFile(pending,JSON.stringify({hash:builtHash,builtAt:new Date().toISOString(),compiler:tool.name,ms:result.ms,...(published?{binary:published}:{})},null,2));
      await publishMetadata(pending,metadata);
      return {...await driverInfo(file),ms:result.ms};
    }finally{
      for(const extra of [temporary,tempBase+'.pdb',tempBase+'.lib',path.join(binDir,file.slice(0,-4)+'.lib'),pending])await unlink(extra).catch(()=>{});
    }
  })();
  compiling.set(file,promise);try{return await promise;}finally{compiling.delete(file);}
}
export async function buildPlayers(){
  const results=new Array(CIVS.length);let next=0;
  const worker=async()=>{while(next<CIVS.length){const i=next++,civ=CIVS[i];process.stdout.write(`Compiling ${civ.file} ... `);const result=await compileDriver(civ.file);results[i]=result;process.stdout.write(`ready ${civ.file}${result.ms?` (${result.ms}ms)`:''}\n`);}};
  // Warm the shared Zig cache with one compile before going parallel (a cold cache is slow on fresh checkouts).
  if(CIVS.length){const civ=CIVS[next++];process.stdout.write(`Compiling ${civ.file} ... `);results[0]=await compileDriver(civ.file);process.stdout.write(`ready ${civ.file}${results[0].ms?` (${results[0].ms}ms)`:''}\n`);}
  await Promise.all(Array.from({length:Math.min(4,CIVS.length)},worker));
  return results;
}
export async function listDrivers(){
  const files=new Set((await readdir(playerDir)).filter(validFile).sort());
  for(const entry of challenges)files.add(entry.file);
  return Promise.all([...files].map(async file=>{
    const {binary,hash,...info}=await driverInfo(file);
    const entry=challenges.find(c=>c.file===file);
    if(entry){const {name,author,style,portrait}=entry;info.challenge={name,author,style,portrait};}
    return info;
  }));
}
export async function readSource(file){if(!validFile(file))throw new Error('Invalid player filename');return readFile(path.join(ROOT,sourcePath(file)),'utf8');}
export async function importSource(name,source){
  if(typeof source!=='string'||Buffer.byteLength(source)>512*1024)throw new Error('C++ 源码不得超过 512 KB。');
  const safe=path.basename(String(name||'player.cpp')).replace(/\.cpp$/i,'').replace(/[^A-Za-z0-9_-]/g,'_').slice(0,45)||'player';
  const file=`user_${Date.now().toString(36)}_${safe}.cpp`;await writeFile(path.join(playerDir,file),source,'utf8');return file;
}
export async function executeDriver(p,obs){
  const info=await driverInfo(p.driver.file);if(info.status!=='ready')throw new Error('源码已变更或尚未编译，请重新编译此驱动。');
  const result=await runProcess(info.binary,[],{input:JSON.stringify(obs)+'\n',timeout:2000,minimalEnv:true});
  if(result.code!==0)throw new Error(result.stderr||`驱动异常退出：${result.code}`);
  let response;try{response=JSON.parse(result.stdout.trim());}catch{throw new Error('驱动必须向 stdout 输出一个 JSON 对象。');}
  if(!response||!Array.isArray(response.orders))throw new Error('驱动响应必须包含 orders 数组。');
  if(response.orders.length>128)throw new Error('每回合最多提交 128 个指令。');
  if(response.memory!==undefined&&Buffer.byteLength(JSON.stringify(response.memory))>32768)throw new Error('memory 不得超过 32 KB。');
  return {orders:response.orders,memory:response.memory??null,ms:result.ms,stderr:result.stderr};
}
