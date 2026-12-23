import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import path from 'node:path';
import os from 'node:os';
import {createHash} from 'node:crypto';
import {gzipSync,gunzipSync} from 'node:zlib';
import {applyDelta,makeDelta,stageDelta} from '../src/release-delta.mjs';
import {GameUpdater} from '../src/updater.mjs';

const dir=await fs.mkdtemp(path.join(os.tmpdir(),'civbench-delta-'));
const root=path.join(dir,'installed'),target=path.join(dir,'next');
const old='v1.0.0-preview.1',tag='v1.0.0-preview.2',manifest='RELEASE-MANIFEST.json';
async function write(folder,name,bytes){
  const file=path.join(folder,name);
  await fs.mkdir(path.dirname(file),{recursive:true});
  await fs.writeFile(file,bytes);
}
const read=(folder,name)=>fs.readFile(path.join(folder,name),'utf8');
async function release(folder,releaseTag,contents){
  const files=[];
  for(const [file,text] of Object.entries(contents)){
    await write(folder,file,text);
    files.push({path:file,bytes:Buffer.byteLength(text),sha256:createHash('sha256').update(text).digest('hex')});
  }
  await write(folder,manifest,JSON.stringify({platform:'win32-x64',releaseTag,files}));
}
try{
  const shared={'package.json':'{"version":"1.0.0"}','web/same':'retain'};
  await release(root,old,{...shared,'server.mjs':'old','web/remove':'obsolete'});
  await release(target,tag,{...shared,'server.mjs':'new','web/new':'updated'});
  await write(root,'saves/user.json','sentinel');
  await write(root,'logs/local','private');
  const patch=await makeDelta(root,target,dir),file=path.join(dir,patch.name);
  const bytes=await fs.readFile(file);
  assert.equal(patch.changed,2);
  assert.equal(patch.removed,1);
  const candidate={name:patch.name,size:bytes.length,browser_download_url:'https://example.test/patch'};
  const full={name:'game-win-x64.zip',size:200000,browser_download_url:'https://example.test/full'};
  const sidecar={name:patch.name+'.sha256',browser_download_url:'https://example.test/hash'};
  let assets=[candidate,full,sidecar],interrupt=true,digest=patch.sha256;
  const updater=new GameUpdater({root,sources:[{id:'github',apiUrl:'https://example.test/list'}],fetchImpl:async(url,o)=>{
    if(url.endsWith('/list'))return Response.json([{tag_name:tag,assets}]);
    if(o.method==='HEAD')return new Response(null);
    if(url.endsWith('/hash'))return new Response(digest+'  '+patch.name);
    assert.ok(url.endsWith('/patch'),'unexpected full download');
    if(interrupt){interrupt=false;return new Response(bytes.subarray(0,31));}
    if(o.headers.Range){
      assert.equal(o.headers.Range,'bytes=31-');
      return new Response(bytes.subarray(31),{status:206,headers:{'Content-Range':'bytes 31-'+(bytes.length-1)+'/'+bytes.length}});
    }
    return new Response(bytes);
  }});
  assert.equal((await updater.checkUpdates({forceFull:true})).latest.delta,false);
  assets=[candidate,full];
  assert.equal((await updater.checkUpdates()).latest.delta,false);
  assets=[{...candidate,name:candidate.name.replace(old,'v0.1.0'),digest:'sha256:'+digest},full];
  assert.equal((await updater.checkUpdates()).latest.delta,false);
  assets=[candidate,sidecar];
  assert.equal((await updater.startDownload({wait:true})).stage,'error');
  assert.equal((await fs.stat(path.join(root,'logs/updater-staging',digest+'.part'))).size,31);
  const ready=await updater.startDownload({wait:true});
  assert.equal(ready.stage,'ready',ready.error);
  assert.equal(ready.progress.checkedFiles,4);
  assert.equal(ready.staged.delta,true);
  const {stageDir,delta}=updater.staged;
  assert.equal(await read(root,'server.mjs'),'old');
  // Force an error after all content moves and verify reverse-order rollback.
  await assert.rejects(applyDelta(root,stageDir,delta),{code:'ENOENT'});
  assert.equal(await read(root,'server.mjs'),'old');
  assert.equal(await read(root,'web/remove'),'obsolete');
  assert.equal(JSON.parse(await read(root,manifest)).releaseTag,old);
  await assert.rejects(read(root,'web/new'),{code:'ENOENT'});
  digest='0'.repeat(64);
  assert.match((await updater.startDownload({wait:true})).error,/SHA-256/);
  const bad=path.join(dir,'bad');
  await write(root,'web/same','edited');
  await assert.rejects(stageDelta(root,file,bad,tag),/web\/same/);
  await write(root,'web/same','retain');
  await assert.rejects(stageDelta(root,file,bad,old),/version/);
  const raw=gunzipSync(bytes);
  for(const [pattern,replacement] of [['web/new','../evil'],['web/new','saves/a'],['web/new','web/CON'],['web/new','web:alt']]){
    await fs.writeFile(bad,gzipSync(raw.toString().replace(pattern,replacement)));
    await assert.rejects(stageDelta(root,bad,path.join(dir,'refused'),tag),/file entry/);
  }
  raw[raw.length-1]^=1;
  await fs.writeFile(bad,gzipSync(raw));
  await assert.rejects(stageDelta(root,bad,path.join(dir,'corrupt'),tag),/patched file/);
  const stage=path.join(dir,'good','changed'),expected=await stageDelta(root,file,stage,tag);
  await write(stage,'UPDATE-STATE.json',JSON.stringify({tag}));
  await applyDelta(root,stage,expected);
  for(const f of [manifest,'server.mjs','web/same','web/new'])assert.equal(await read(root,f),await read(target,f));
  await assert.rejects(read(root,'web/remove'),{code:'ENOENT'});
  await assert.rejects(stageDelta(root,file,bad,tag));
  assert.equal(await read(root,'saves/user.json'),'sentinel');
  assert.equal(await read(root,'logs/local'),'private');
  const current=await updater.checkUpdates();
  assert.equal(current.latest.currentOnly,true);
  assert.equal(current.updateAvailable,false);
  assert.equal((await updater.startDownload({force:true,wait:true})).stage,'error');
  console.log('Delta selection, resume, integrity, path guards, rollback and save preservation passed.');
}finally{
  await fs.rm(dir,{recursive:true,force:true});
}
