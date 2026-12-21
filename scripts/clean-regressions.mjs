// Some legacy checks assert that an autosave remains unchanged. Give them a
// throwaway project with a freshly generated save, never a path to the live one.
import assert from 'node:assert/strict';
import {spawnSync} from 'node:child_process';
import {cp,mkdir,mkdtemp,readFile,readdir,rm,symlink,writeFile} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import path from 'node:path';
import * as E from '../src/engine.mjs';
import {RealtimeSimulation} from '../src/realtime.mjs';

const checks=['truce','medical','negotiation','occupancy','council','unit-upgrade',
  'world-leaders-ai','world-systems','historical-leaders','technology-tree',
  'diplomacy-strategy','realtime-routes','wonder-lifecycle-ai'];
const requested=process.argv.slice(2);
for(const name of requested)assert(checks.includes(name),'Unknown regression check '+name);
const root=path.resolve(import.meta.dirname,'..');
const scratch=await mkdtemp(path.join(tmpdir(),'civbench-regression-'));
const failed=[];
try{
  for(const part of ['src','players','sdk','scripts','web','package.json','server.mjs','bin']){
    const from=path.join(root,part);
    try{
      await cp(from,path.join(scratch,part),{recursive:true,filter:file=>file!==path.join(root,'web','assets')});
    }catch(error){
      if(part!=='bin'||error.code!=='ENOENT')throw error;
    }
  }
  // Keep the compiler identity used by the copied native executables.
  if(!process.env.CIV_CPP_COMPILER){
    const tools=path.join(root,'tools');
    const zig=(await readdir(tools).catch(()=>[])).find(d=>/^zig-(?:windows-x86_64|x86_64-windows)-/.test(d));
    if(zig){
      await mkdir(path.join(scratch,'tools'));
      await symlink(path.join(tools,zig),path.join(scratch,'tools',zig),process.platform==='win32'?'junction':'dir');
    }
  }
  await mkdir(path.join(scratch,'output'));
  await mkdir(path.join(scratch,'saves'));
  const g=E.createGame({seed:'CIVBENCH-ISOLATED-QA',size:'small',players:8,barbarians:false,autosaveEnabled:false});
  g.id='isolated-qa';
  for(const p of g.players){
    const settler=g.units.find(u=>u.owner===p.id&&u.type==='settler');
    E.applyAction(g,p,{type:'found',unit:settler.id});
  }
  const sim=new RealtimeSimulation(g);
  try{sim.tick(20);}finally{sim.dispose();}
  const fixture=E.serialize(E.restore(E.serialize(g)));
  assert.equal(E.serialize(E.restore(fixture)),fixture);
  const save=path.join(scratch,'saves','autosave.json');
  await writeFile(save,fixture);
  console.log('Synthetic checkpoint at turn '+g.turn+'. Historical replays are separate.');
  for(const name of requested.length?requested:checks){
    console.log('RUN '+name);
    const child=spawnSync(process.execPath,['scripts/'+name+'-check.mjs'],{cwd:scratch,stdio:'inherit'});
    if(child.error)throw child.error;
    if(child.status!==0)failed.push(name);
    assert(await readFile(save,'utf8')===fixture,name+' modified the fixture');
  }
}finally{await rm(scratch,{recursive:true,force:true});}
if(failed.length)throw Error('Failed regression checks: '+failed.join(', '));
