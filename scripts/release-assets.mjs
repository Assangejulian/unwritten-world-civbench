// Offline distribution inputs shared with package-windows.mjs. No materialization
// is performed here: Git LFS must already have supplied the committed bytes.
import {execFile} from 'node:child_process';
import {createHash} from 'node:crypto';
import {lstat, readFile} from 'node:fs/promises';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
import {promisify} from 'node:util';

const exec=promisify(execFile);
export const RELEASE_INPUTS=Object.freeze([
  'web','src','sdk','players','desktop','docs','environment/mcp','server.mjs','README.md','LICENSE','NOTICE',
  'launch.ps1','stop.ps1','Start.cmd','Stop.cmd','Setup-Compiler.ps1','HexCivilizations.exe',
  'tools/node.exe','tools/NODE-LICENSE.txt','tools/desktop-runtime.json','tools/electron-SHASUMS256.txt',
  'tools/toolchain.json','tools/electron','scripts/build.mjs',
]);
const skippedSegments=new Set(['.git','.npmrc','.env','__pycache__']);
const authoringDirectories=['web/assets/fantasy-town-source/','web/assets/castle-kit-source/'];

export function releaseCopyPath(relative,{file=true}={}){
  if(relative.split('/').some(part=>skippedSegments.has(part)))return false;
  // The town and castle GLBs reference an external palette at runtime.
  return !file||!authoringDirectories.some(dir=>relative.startsWith(dir))||
    relative.toLowerCase().endsWith('.glb')||relative.endsWith('/Models/GLB format/Textures/colormap.png');
}

const belongsTo=(file,root)=>file===root||file.startsWith(root+'/');
const sha256=bytes=>createHash('sha256').update(bytes).digest('hex');
const lfsTip='Run Git LFS pull for this checkout; a release cannot include unmaterialized or modified assets.';

export async function readReleaseAssetInventory(root,inputs=RELEASE_INPUTS){
  const {stdout}=await exec('git',['lfs','ls-files','--json','HEAD'],{cwd:root,windowsHide:true,timeout:20000,maxBuffer:8*1024*1024});
  const {files}=JSON.parse(stdout);
  if(!Array.isArray(files))throw Error('Git LFS did not provide a release asset inventory.');
  const result=new Map();
  for(const f of files){
    if(!f||typeof f.name!=='string')throw Error('Invalid Git LFS inventory entry.');
    if(!inputs.some(input=>belongsTo(f.name,input))||!releaseCopyPath(f.name))continue;
    if(f.name.includes('\\')||f.name.split('/').some(p=>!p||p==='.'||p==='..')||
      f.oid_type!=='sha256'||!/^[a-f0-9]{64}$/.test(f.oid)||!Number.isSafeInteger(f.size)||f.size<0||result.has(f.name))throw Error('Invalid or duplicate Git LFS release entry: '+f.name);
    result.set(f.name,{sha256:f.oid,bytes:f.size});
  }
  if(!result.size)throw Error('No Git LFS runtime assets found. Verify the checkout and tracked release inputs.');
  return result;
}

export function hashReleaseAsset(relative,bytes,expected){
  const start=bytes.subarray(0,256).toString('utf8');
  if(/^version https:\/\/git-lfs\.github\.com\/spec\/v1\r?\n/.test(start))
    throw Error(`Git LFS pointer in release input: ${relative}. ${lfsTip}`);
  const hash=sha256(bytes);
  if(expected&&(bytes.length!==expected.bytes||hash!==expected.sha256))
    throw Error(`Git LFS size/SHA-256 mismatch: ${relative}. ${lfsTip}`);
  return hash;
}

export async function verifyReleaseAssets(root,inventory){
  let bytes=0;
  for(const [relative,expected] of inventory){
    const absolute=path.join(root,relative);
    const info=await lstat(absolute).catch(error=>{
      if(error.code==='ENOENT')throw Error(`Missing Git LFS runtime asset: ${relative}. ${lfsTip}`,{cause:error});
      throw error;
    });
    if(!info.isFile())throw Error('Git LFS runtime asset must be a regular file: '+relative);
    const content=await readFile(absolute);
    hashReleaseAsset(relative,content,expected);bytes+=content.length;
  }
  return {assets:inventory.size,bytes};
}

if(process.argv[1]&&path.resolve(process.argv[1])===fileURLToPath(import.meta.url)){
  const flags=process.argv.slice(2),inventoryOnly=flags[0]==='--inventory';
  if(flags.length>(inventoryOnly?1:0))throw Error('Usage: node scripts/release-assets.mjs [--inventory]');
  const root=path.resolve(import.meta.dirname,'..'),inventory=await readReleaseAssetInventory(root);
  if(inventoryOnly){
    console.log(JSON.stringify({releaseAssetInventory:inventory.size,bytesExpected:[...inventory.values()].reduce((n,a)=>n+a.bytes,0),hydrationChecked:false}));
  }else console.log(JSON.stringify({...await verifyReleaseAssets(root,inventory),hydrationChecked:true}));
}
