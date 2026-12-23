// A bounded gzip stream: base manifest digest, target manifest, then changed
// files in target manifest order. There are no archive paths outside the index.
import fs from 'node:fs/promises';
import {createReadStream} from 'node:fs';
import {createHash} from 'node:crypto';
import {gzip,gunzip} from 'node:zlib';
import path from 'node:path';
import {promisify} from 'node:util';

const indexName='RELEASE-MANIFEST.json',stateName='UPDATE-STATE.json';
const hash=bytes=>createHash('sha256').update(bytes).digest('hex');
const limit=192*1024*1024;
const digest=/^[a-f0-9]{64}$/;
const validTag=/^v?\d+\.\d+\.\d+(?:-[a-z]+\.\d+)?$/i;
const reserved=/^(?:\.git|saves|logs|dist|output|model_work|art-source|release-manifest\.json|update-state\.json)(?:\/|$)/i;

function parseIndex(raw){
  const data=JSON.parse(raw);
  if(data.platform!=='win32-x64'||typeof data.releaseTag!=='string'||!validTag.test(data.releaseTag)||!Array.isArray(data.files))throw Error('Invalid Windows release manifest');
  const seen=new Set(),files=new Map();
  for(const file of data.files){
    const p=file.path;
    if(typeof p!=='string'||p.length>512||reserved.test(p)||p.split('/').some(s=>
      !s||/[. ]$/.test(s)||/[\\:*?"<>|\x00-\x1f]/.test(s)||/^(con|prn|aux|nul|com\d|lpt\d)(\.|$)/i.test(s))||
      !Number.isSafeInteger(file.bytes)||file.bytes<0||!digest.test(file.sha256)||seen.has(p.toLowerCase()))throw Error('Invalid release file entry');
    files.set(p,file);seen.add(p.toLowerCase());
  }
  for(const p of ['package.json','server.mjs'])if(!files.has(p))throw Error('Incomplete release manifest');
  return {tag:data.releaseTag,files,raw};
}

async function index(root){return parseIndex(await fs.readFile(path.join(root,indexName)));}
function plan(from,to){
  const changed=[],removed=[];
  for(const [p,f] of to.files){
    const prev=from.files.get(p);
    if(prev?.sha256!==f.sha256)changed.push(f);
    else if(prev.bytes!==f.bytes)throw Error('Inconsistent manifest sizes');
  }
  const names=new Set([...to.files.keys()].map(p=>p.toLowerCase()));
  for(const [p,f] of from.files)if(!to.files.has(p)){
    if(names.has(p.toLowerCase()))throw Error('Case-only renames require a full release');
    removed.push(f);
  }
  return {changed,removed};
}

export function deltaName(from,to){return 'CivBench-win-x64-'+to+'-from-'+from+'.civpatch';}
export async function makeDelta(base,target,destination){
  const from=await index(base),to=await index(target);
  if(from.tag===to.tag)throw Error('Release tags must differ');
  const {changed,removed}=plan(from,to);
  const prefix=Buffer.from('CIV1 '+hash(from.raw)+' '+to.raw.length+'\n');
  const size=changed.reduce((n,f)=>n+f.bytes,prefix.length+to.raw.length);
  if(size>limit)throw Error('Delta too large, publish a full build');
  const parts=[prefix,to.raw];
  for(const f of changed){
    const bytes=await fs.readFile(path.join(target,f.path));
    if(bytes.length!==f.bytes||hash(bytes)!==f.sha256)throw Error('Release differs from manifest: '+f.path);
    parts.push(bytes);
  }
  const compressed=await promisify(gzip)(Buffer.concat(parts),{level:7});
  const name=deltaName(from.tag,to.tag),file=path.join(destination,name),sha256=hash(compressed);
  await fs.mkdir(destination,{recursive:true});
  await fs.writeFile(file,compressed,{flag:'wx'});
  await fs.writeFile(file+'.sha256',sha256+'  '+name+'\n',{flag:'wx'});
  return {name,sha256,from:from.tag,to:to.tag,bytes:compressed.length,changed:changed.length,removed:removed.length};
}

async function exists(file){
  try{const st=await fs.lstat(file);if(st.isSymbolicLink())throw Error('Links are not allowed: '+file);return st;}
  catch(e){if(e.code==='ENOENT')return null;throw e;}
}
async function safeFile(root,p,dirs){
  const file=path.join(root,p);
  for(let d=path.dirname(file);d!==root&&!dirs.has(d);d=path.dirname(d)){
    const st=await exists(d);
    if(st&&!st.isDirectory())throw Error('Invalid destination folder');
    dirs.add(d);
  }
  return exists(file);
}
async function check(root,f,dirs){
  const st=await safeFile(root,f.path,dirs);
  if(st?.isFile()&&st.size===f.bytes){
    const file=path.join(root,f.path);
    const h=createHash('sha256');
    if(st.size<1024*1024)h.update(await fs.readFile(file));
    else for await(const chunk of createReadStream(file))h.update(chunk);
    if(h.digest('hex')===f.sha256)return;
  }
  throw Error('本地文件与发行版不一致，请使用完整包修复 · '+f.path);
}
export async function stageDelta(root,archive,stage,tag,signal,onProgress){
  root=path.resolve(root);
  const from=await index(root);
  const bytes=await promisify(gunzip)(await fs.readFile(archive),{maxOutputLength:limit});
  const line=bytes.indexOf(10);
  const head=/^CIV1 ([a-f0-9]{64}) (\d+)$/.exec(bytes.subarray(0,line).toString());
  if(!head||head[1]!==hash(from.raw))throw Error('增量包与本地版本清单不符，请使用完整包修复');
  let pos=line+1+Number(head[2]);
  const to=parseIndex(bytes.subarray(line+1,pos));
  if(to.tag!==tag||from.tag===tag)throw Error('Unexpected delta version');
  const {changed,removed}=plan(from,to);
  const dirs=new Set(),local=[...from.files.values()];
  for(const f of changed)if(!from.files.has(f.path)&&await safeFile(root,f.path,dirs))throw Error('File already exists: '+f.path);
  // Verify in bounded batches, only after the player requests the download.
  onProgress?.(0,local.length);
  for(let i=0;i<local.length;i+=12){
    signal?.throwIfAborted();
    await Promise.all(local.slice(i,i+12).map(f=>check(root,f,dirs)));
    onProgress?.(Math.min(i+12,local.length),local.length);
  }
  await fs.mkdir(stage,{recursive:true});
  for(const f of changed){
    signal?.throwIfAborted();
    const data=bytes.subarray(pos,pos+=f.bytes);
    if(data.length!==f.bytes||hash(data)!==f.sha256)throw Error('Invalid patched file: '+f.path);
    const file=path.join(stage,f.path);
    await fs.mkdir(path.dirname(file),{recursive:true});
    await fs.writeFile(file,data,{flag:'wx'});
  }
  if(pos!==bytes.length)throw Error('Unexpected patch data');
  await fs.writeFile(path.join(stage,indexName),to.raw,{flag:'wx'});
  return {base:hash(from.raw),target:hash(to.raw),changed:changed.length,removed:removed.length};
}

// The detached installer runs from the staging folder after the game exits.
// Move only manifest-owned files. Unrelated files, logs and saves never move.
export async function applyDelta(root,stage,expected){
  root=path.resolve(root);stage=path.resolve(stage);
  const from=await index(root),to=await index(stage);
  if(hash(from.raw)!==expected.base||hash(to.raw)!==expected.target)throw Error('Release changed while waiting to install');
  const {changed,removed}=plan(from,to);
  const dirs=new Set(),backup=path.join(path.dirname(stage),'backup'),undo=[];
  for(const f of [...changed,...removed]){
    if(from.files.has(f.path))await check(root,from.files.get(f.path),dirs);
    else if(await safeFile(root,f.path,dirs))throw Error('File already exists: '+f.path);
  }
  for(const f of changed)await check(stage,f,dirs);
  await fs.mkdir(backup);
  try{
    for(const f of [...removed,...changed,{path:indexName},{path:stateName}]){
      const p=f.path,dst=path.join(root,p),old=path.join(backup,p);
      if(await exists(dst)){
        await fs.mkdir(path.dirname(old),{recursive:true});await fs.rename(dst,old);
        undo.push(()=>fs.rename(old,dst));
      }
      if(to.files.has(p)||p===indexName||p===stateName){
        const src=path.join(stage,p);
        await fs.mkdir(path.dirname(dst),{recursive:true});await fs.rename(src,dst);
        undo.push(()=>fs.rename(dst,src));
      }
    }
  }catch(error){
    const errors=[error];
    for(const restore of undo.reverse())try{await restore();}catch(e){errors.push(e);}
    if(errors.length>1)throw new AggregateError(errors,'Rollback incomplete. Backups preserved at '+backup);
    throw error;
  }
}
