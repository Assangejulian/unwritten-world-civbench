import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {copyFile,mkdir,readFile,readdir,unlink,writeFile} from 'node:fs/promises';
import path from 'node:path';
import {PAINTED_UNITS,paintedFrameIndex} from '../web/painted-actions.js';
import {PREPARED_UNIT_ATLAS_DIR,preparedEntry} from '../web/prepared-unit-atlas.js';
import {hashReleaseAsset} from './release-assets.mjs';

const siteDir='web/'+PREPARED_UNIT_ATLAS_DIR;
const config='web/prepared-unit-config.js';
const sha=bytes=>createHash('sha256').update(bytes).digest('hex');
const same=(a,b)=>assert.deepEqual([...a].sort(),[...b].sort());
export const atlasSources=spec=>[spec.file,spec.attackFile,spec.deathFile].filter(Boolean);
export function hasExclusiveAtlasSources(type){
  const spec=PAINTED_UNITS[type],files=atlasSources(spec);
  return files.length>0&&new Set(files).size===files.length&&files.every(file=>
    !file.startsWith('unit-casualties/')&&Object.entries(PAINTED_UNITS).every(([otherKey,other])=>
      file!==other.casualtyFile&&(otherKey===type||!atlasSources(other).includes(file))));
}
export function atlasExclusion(type){
  // The calibrated bomber crop uses a GPU-dependent canvas path. One baking
  // profile matched itself but not the other renderer's RGBA and hit mask.
  if(type==='bomber')return 'renderer-dependent';
  return hasExclusiveAtlasSources(type)?null:'shared-source';
}
const expectedPipeline=['scripts/bake-painted-unit-atlases.cjs','web/painted-actions.js','web/unit-etchings.js','web/prepared-unit-atlas.js','scripts/prepared-unit-release.mjs'];

// Generator output is separate from checked-in editable art. Validate it before
// opting in or omitting any file from the release's normal LFS integrity gate.
export async function stagePreparedUnitAtlases(root,stage,generated,runtimeAssets){
  const manifestBytes=await readFile(path.join(generated,'manifest.json'));
  const manifest=JSON.parse(manifestBytes);
  assert.equal(manifest.pipeline?.version,1,'Prepared unit pipeline version differs');
  same(Object.keys(manifest.pipeline.files),expectedPipeline);
  for(const file of expectedPipeline){
    const input=(await readFile(path.join(root,file),'utf8')).replace(/\r\n/g,'\n');
    assert.equal(sha(input),manifest.pipeline.files[file],'Prepared unit pipeline differs: '+file);
  }
  const types=Object.keys(manifest.units);
  same(await readdir(generated),['manifest.json',...types.map(t=>t+'.png')]);
  if(!types.length)return {types:0,sourceBytes:0,atlasBytes:0,netBytes:0,removed:[]};
  const sources=new Set(),pending=new Map();let sourceBytes=0,atlasBytes=0;
  const runtimeManifest={version:manifest.version,resolution:manifest.resolution,columns:manifest.columns,units:{}};
  for(const type of types){
    const spec=PAINTED_UNITS[type],entry=preparedEntry(manifest,type,128);
    assert(Object.hasOwn(PAINTED_UNITS,type)&&!atlasExclusion(type),'Prepared unit is unknown or unsafe to replace: '+type);
    assert.equal(entry.death,!!spec.deathFile,'Prepared death semantics differ: '+type);
    same(entry.sources.map(source=>source.file),atlasSources(spec));
    for(const source of entry.sources){
      const relative='web/assets/'+source.file;
      assert(!sources.has(relative),'Prepared source is shared: '+relative);
      // Do not omit a source shared by a different unit or a legacy casualty grid.
      assert(Object.entries(PAINTED_UNITS).every(([key,other])=>key===type||
        ![...atlasSources(other),other.casualtyFile].includes(source.file)),'Prepared source is used by another unit: '+relative);
      assert.notEqual(source.file,spec.casualtyFile);
      const expected=runtimeAssets.get(relative);
      if(expected)assert.deepEqual({bytes:source.bytes,sha256:source.sha256},expected);
      const bytes=await readFile(path.join(stage,relative));
      assert.equal(bytes.length,source.bytes);
      hashReleaseAsset(relative,bytes,{bytes:source.bytes,sha256:source.sha256});
      sourceBytes+=bytes.length;sources.add(relative);
    }
    for(const action of ['idle','move','work','attack','death'])for(let index=-1;index<16;index++){
      if(action==='death'&&entry.death)continue;
      assert(entry.frames['L'+paintedFrameIndex(type,action,index,16)],'Missing rendered pose: '+type);
    }
    const bytes=await readFile(path.join(generated,entry.file));
    assert.equal(bytes.length,entry.bytes);
    hashReleaseAsset(entry.file,bytes,{bytes:entry.bytes,sha256:entry.sha256});
    assert.equal(bytes.subarray(0,8).toString('hex'),'89504e470d0a1a0a','Prepared unit atlas is not PNG');
    runtimeManifest.units[type]={
      file:entry.file,width:entry.width,height:entry.height,death:entry.death,
      frames:Object.fromEntries(Object.entries(entry.frames).map(([key,{cell,meta}])=>[key,{cell,meta}])),
    };
    atlasBytes+=bytes.length;pending.set(siteDir+'/'+entry.file,{bytes:entry.bytes,sha256:entry.sha256});
  }
  const runtimeBytes=Buffer.from(JSON.stringify(runtimeManifest)+'\n');
  atlasBytes+=runtimeBytes.length;
  const buildConfig=`// Generated and verified during Windows packaging.\nexport const PREPARED_UNIT_ATLAS_URL='/${PREPARED_UNIT_ATLAS_DIR}/manifest.json';\n`;
  const configDelta=Buffer.byteLength(buildConfig)-(await readFile(path.join(stage,config))).length;
  assert(atlasBytes+configDelta<sourceBytes,'Prepared unit atlases must shrink the release inputs');
  await mkdir(path.join(stage,siteDir),{recursive:true});
  for(const relative of pending.keys())await copyFile(path.join(generated,path.basename(relative)),path.join(stage,relative));
  await writeFile(path.join(stage,siteDir,'manifest.json'),runtimeBytes);
  for(const relative of sources){await unlink(path.join(stage,relative));runtimeAssets.delete(relative);}
  for(const [relative,expected] of pending)runtimeAssets.set(relative,expected);
  runtimeAssets.set(siteDir+'/manifest.json',{bytes:runtimeBytes.length,sha256:sha(runtimeBytes)});
  await writeFile(path.join(stage,config),buildConfig);
  runtimeAssets.set(config,{bytes:Buffer.byteLength(buildConfig),sha256:sha(buildConfig)});
  return {types:types.length,sourceBytes,atlasBytes,netBytes:atlasBytes+configDelta-sourceBytes,removed:[...sources]};
}
