// Build an offline Windows candidate from an explicit allowlist, never from Git history or saves.
import fs from 'node:fs/promises';
import {existsSync,statSync} from 'node:fs';
import path from 'node:path';
import os from 'node:os';
import {fileURLToPath} from 'node:url';
import {createHash} from 'node:crypto';
import {execFile} from 'node:child_process';
import {gzip,gunzip} from 'node:zlib';
import {promisify} from 'node:util';
import {CIVS} from '../src/rules.mjs';
import {makeDelta} from '../src/release-delta.mjs';
import {challenges,extraDrivers,sourcePath} from '../src/opponents.mjs';
import {driverInfo} from '../src/drivers.mjs';
import {publicationExclusion} from './publication-policy.mjs';
import {RELEASE_INPUTS,releaseCopyPath,readReleaseAssetInventory,verifyReleaseAssets,hashReleaseAsset} from './release-assets.mjs';
import {stagePreparedUnitAtlases} from './prepared-unit-release.mjs';
const exec=promisify(execFile),root=path.resolve(path.dirname(fileURLToPath(import.meta.url)),'..');
if(process.platform!=='win32')throw Error('This packager requires Windows x64 runtimes.');
const pkg=JSON.parse(await fs.readFile(path.join(root,'package.json'),'utf8'));
const sourceCommitIndex=process.argv.indexOf('--source-commit'),sourceCommit=sourceCommitIndex<0?null:process.argv[sourceCommitIndex+1];
if(sourceCommitIndex>=0&&!/^[a-f0-9]{40}$/.test(sourceCommit||''))throw Error('--source-commit requires a complete public commit SHA.');
const releaseTagIndex=process.argv.indexOf('--release-tag'),releaseTag=releaseTagIndex<0?null:process.argv[releaseTagIndex+1];
if(releaseTagIndex>=0&&!/^v?\d+\.\d+\.\d+(?:-[A-Za-z0-9.]+)?$/.test(releaseTag||''))throw Error('--release-tag requires a valid release tag.');
const name=`UnwrittenWorld-CivBench-${releaseTag||pkg.version+'-preview'}-win-x64`,parent=path.join(root,'dist'),dest=path.join(parent,name),zip=dest+'.zip';
const finalize=process.argv.includes('--finalize-staging'),resume=process.argv.includes('--resume-staging')||finalize;
const bases=process.argv.flatMap((arg,i)=>arg==='--delta-from'?[process.argv[i+1]]:[]);
const patchOnly=process.argv.includes('--delta-only');
if(patchOnly&&!bases.length)throw Error('--delta-only requires at least one --delta-from.');
for(const dir of bases)if(!releaseTag||!dir||!existsSync(path.join(dir,'RELEASE-MANIFEST.json')))
  throw Error('Provide --release-tag and a previous distribution directory for each --delta-from.');
if(finalize&&!existsSync(dest))throw Error('No staging directory to finalize.');
if(existsSync(zip)||existsSync(dest)&&!resume)throw Error('Candidate already exists; preserve it and select a new release version, or resume an unarchived staging directory explicitly.');
const toolchain=(await fs.readdir(path.join(root,'tools'))).find(v=>v.startsWith('zig-windows-x86_64-')||v.startsWith('zig-x86_64-windows-'));
if(!toolchain)throw Error('Bundled compiler is missing.');
for(const file of ['tools/node.exe','tools/electron/electron.exe','HexCivilizations.exe','environment/mcp/package-lock.json','environment/mcp/node_modules/@modelcontextprotocol/sdk/package.json'])if(!existsSync(path.join(root,file)))throw Error('Required distribution input missing: '+file);
const roster=[...CIVS,...extraDrivers.map(file=>({file}))];
const originalDrivers=await Promise.all(roster.map(c=>driverInfo(c.file)));
if(originalDrivers.some(d=>!d.hash||(!extraDrivers.includes(d.file)&&d.status!=='ready')))throw Error('Missing source or unbuilt core driver.');
const challengeFiles=['AI_BOT_CPP/README.md','AI_BOT_CPP/ByBot/README.md',
  ...challenges.flatMap(c=>[c.source,path.posix.dirname(c.source)+'/README.md'])];
const inputs=[...RELEASE_INPUTS,'tools/'+toolchain,...challengeFiles];
const runtimeAssets=await readReleaseAssetInventory(root,inputs);
await verifyReleaseAssets(root,runtimeAssets);
console.log('PACK verified hydrated runtime assets: '+runtimeAssets.size);
await fs.mkdir(dest,{recursive:true});
const copyFilter=source=>releaseCopyPath(path.relative(root,source).replaceAll('\\','/'),{file:statSync(source).isFile()});
if(!finalize){
for(const file of inputs){await fs.cp(path.join(root,file),path.join(dest,file),{recursive:true,errorOnExist:!resume,force:resume,filter:copyFilter});}
await fs.writeFile(path.join(dest,'package.json'),JSON.stringify({name:pkg.name,version:pkg.version,license:pkg.license,private:true,type:'module',description:pkg.description,scripts:{start:'node server.mjs','build:players':'node scripts/build.mjs'}},null,2)+'\n');
await fs.mkdir(path.join(dest,'bin'),{recursive:true});
const compiler=path.join(dest,'tools',toolchain,'zig.exe'),env={...process.env,ZIG_LOCAL_CACHE_DIR:path.join(parent,'packaging-cache'),ZIG_GLOBAL_CACHE_DIR:path.join(root,'tools/global-cache')};
// Strip native debug records and remap source paths without touching checkout binaries.
for(let i=0;i<roster.length;i+=2)await Promise.all(roster.slice(i,i+2).map(async civ=>{
  const binary=path.join(dest,'bin',civ.file.replace(/\.cpp$/,'.exe')),before=originalDrivers.find(d=>d.file===civ.file);
  await exec(compiler,['c++','-std=c++17','-O2','-DNDEBUG','-s','-ffile-prefix-map='+dest+'=.','-I','sdk',sourcePath(civ.file),'-o',binary],{cwd:dest,env,windowsHide:true,timeout:240000,maxBuffer:1024*1024});
  // The Windows linker also emits an import library; it is not a runtime dependency.
  await fs.unlink(binary.replace(/\.exe$/,'.lib')).catch(error=>{if(error.code!=='ENOENT')throw error;});
  await fs.writeFile(binary+'.json',JSON.stringify({hash:before.hash,builtAt:new Date().toISOString(),compiler:toolchain,release:true,flags:['-O2','-DNDEBUG','-s','-ffile-prefix-map']},null,2));
  console.log('PACK driver ready: '+civ.file);
}));
}else{
  for(const info of originalDrivers){const stem=info.file.replace(/\.cpp$/,'.exe'),meta=JSON.parse(await fs.readFile(path.join(dest,'bin',stem+'.json'),'utf8'));if(meta.hash!==info.hash||!meta.release)throw Error('Staged native build is stale: '+info.file);}
  for(const file of [...challengeFiles,'web','src','sdk','players','desktop','server.mjs','launch.ps1','stop.ps1','scripts/build.mjs','README.md','docs','LICENSE','NOTICE','environment/mcp/package.json','environment/mcp/package-lock.json','environment/mcp/server.mjs','environment/mcp/api-player.mjs'])await fs.cp(path.join(root,file),path.join(dest,file),{recursive:true,force:true,filter:copyFilter});
  const stagedPackage=JSON.parse(await fs.readFile(path.join(dest,'package.json'),'utf8'));stagedPackage.license=pkg.license;await fs.writeFile(path.join(dest,'package.json'),JSON.stringify(stagedPackage,null,2)+'\n');
}
const guide=await fs.readFile(path.join(root,'docs/PLAYABLE_PREVIEW.md'),'utf8');
await fs.writeFile(path.join(dest,'READ_THIS_FIRST.md'),guide.replace(/\]\((MCP_QUICKSTART|LICENSING)\.md\)/g,'](docs/$1.md)'));
// Bake against the packaged Chromium version. Non-equivalent or larger
// conversions retain their original art in the generated distribution.
const generatedAtlases=await fs.mkdtemp(path.join(os.tmpdir(),'civbench-unit-release-'));
try{
  const baked=await exec(process.execPath,[path.join(root,'scripts/bake-painted-unit-atlases.cjs'),
    '--electron',path.join(root,'tools/electron/electron.exe'),'--output',generatedAtlases],
    {cwd:root,windowsHide:true,timeout:450000,maxBuffer:4*1024*1024});
  if(baked.stdout.trim())console.log(baked.stdout.trim());
  console.log('PACK prepared units: '+JSON.stringify(await stagePreparedUnitAtlases(root,dest,generatedAtlases,runtimeAssets)));
}finally{await fs.rm(generatedAtlases,{recursive:true,force:true});}
// Remove legacy documents only from this generated staging tree; local originals stay intact.
for(const entry of await fs.readdir(dest,{withFileTypes:true}))if(entry.isFile()&&publicationExclusion(entry.name,{distribution:true})==='legacy root development or review document')await fs.unlink(path.join(dest,entry.name));
const files=[];
const paths=[];
async function walk(dir){for(const entry of (await fs.readdir(dir,{withFileTypes:true})).sort((a,b)=>a.name.localeCompare(b.name))){const absolute=path.join(dir,entry.name);if(entry.isSymbolicLink())throw Error('Distribution symlinks are not permitted.');if(entry.isDirectory())await walk(absolute);else if(entry.isFile()&&entry.name!=='RELEASE-MANIFEST.json')paths.push(absolute);}}
await walk(dest);
// A resumed build copies the raw assets back. Remove only our generated
// sidecars, after walk() has rejected symlinks, and regenerate from LFS.
const companyGLB=/^web\/assets\/companies\/(?:field\/)?[\w-]+\.glb$/;
for(let i=paths.length-1;i>=0;i--){
  const relative=path.relative(dest,paths[i]).replaceAll('\\','/');
  if(relative.endsWith('.gz')&&companyGLB.test(relative.slice(0,-3))){
    await fs.unlink(paths[i]);
    paths.splice(i,1);
  }
}
const compress=promisify(gzip),inflate=promisify(gunzip);
for(let i=0;i<paths.length;i+=16){const batch=await Promise.all(paths.slice(i,i+16).map(async absolute=>{
  const relative=path.relative(dest,absolute).replaceAll('\\','/');
  const excluded=publicationExclusion(relative,{distribution:true});if(excluded)throw Error('Publication boundary: '+relative+' ('+excluded+')');
  // OBJ files under web/assets are legitimate 3D models, not compiler objects.
  if(/^(?:\.git|saves|logs|output|Model_work|art-source)(?:\/|$)|\.(?:pdb|sqlite|db)$|^bin\/.*\.(?:lib|obj)$|(?:^|\/)\.env(?:\.|$)/i.test(relative))throw Error('Private/generated path in candidate: '+relative);
  const bytes=await fs.readFile(absolute);
  if(relative.startsWith('bin/')&&relative.endsWith('.exe')&&[bytes.toString('latin1'),bytes.toString('utf16le')].some(text=>text.includes(root)||text.includes(dest)))throw Error('Local debug path in candidate native binary: '+relative);
  const sha256=hashReleaseAsset(relative,bytes,runtimeAssets.get(relative));
  runtimeAssets.delete(relative);
  // The preview.8 updater bounds the expanded delta to 192 MiB. Only
  // transform the new crew assets so unchanged models stay out of the patch.
  if(companyGLB.test(relative)){
    const {asset}=JSON.parse(bytes.toString('utf8',20,20+bytes.readUInt32LE(12)));
    if(asset.extras?.mpfbForms||asset.extras?.mpfbDeckHands){
      const packed=await compress(bytes,{level:6});
      if(!(await inflate(packed)).equals(bytes))throw Error('Crew model round trip failed: '+relative);
      await fs.writeFile(absolute+'.gz',packed,{flag:'wx'});
      await fs.unlink(absolute);
      return {path:relative+'.gz',bytes:packed.length,sha256:hashReleaseAsset(relative+'.gz',packed)};
    }
  }
  return {path:relative,bytes:bytes.length,sha256};
}));files.push(...batch);if(i%2048===0)console.log('PACK hashed '+Math.min(i+16,paths.length)+'/'+paths.length);}
if(runtimeAssets.size)throw Error('Staged release is missing Git LFS runtime inputs: '+[...runtimeAssets.keys()].slice(0,8).join(', '));
const commit=sourceCommit||(await exec('git',['rev-parse','--short','HEAD'],{cwd:root,windowsHide:true})).stdout.trim();
await fs.writeFile(path.join(dest,'RELEASE-MANIFEST.json'),JSON.stringify({name,version:pkg.version,...(releaseTag?{releaseTag}:{}),channel:'playable-preview',platform:'win32-x64',builtAt:new Date().toISOString(),baseCommit:commit,workingTreeSnapshot:!sourceCommit,totalBytes:files.reduce((n,f)=>n+f.bytes,0),files,projectLicense:pkg.license,excluded:['.git','saves','logs','output','Model_work','art-source','legacy root development/review documents','compiler caches','debug artifacts','obsolete native binaries']},null,2));
for(const dir of bases)console.log(JSON.stringify(await makeDelta(path.resolve(dir),dest,parent)));
if(patchOnly){
  console.log(JSON.stringify({directory:dest,patches:bases.length}));
}else{
  console.log('PACK staging ready; creating ZIP.');
  await exec('tar.exe',['-a','-cf',zip,'-C',parent,name],{cwd:root,windowsHide:true,timeout:600000,maxBuffer:1024*1024});
  const zipBytes=await fs.readFile(zip),sha256=createHash('sha256').update(zipBytes).digest('hex');
  await fs.writeFile(zip+'.sha256',sha256+'  '+path.basename(zip)+'\n');
  console.log(JSON.stringify({directory:dest,zip,files:files.length+1,uncompressedBytes:files.reduce((n,f)=>n+f.bytes,0)+(await fs.stat(path.join(dest,'RELEASE-MANIFEST.json'))).size,zipBytes:zipBytes.length,sha256}));
}
