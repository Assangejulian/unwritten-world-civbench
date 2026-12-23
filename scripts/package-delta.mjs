import path from 'node:path';
import fs from 'node:fs/promises';
import {execFileSync} from 'node:child_process';
import {createHash} from 'node:crypto';
import os from 'node:os';
import {makeDelta} from '../src/release-delta.mjs';
import {compareVersionTags} from '../src/updater.mjs';

const [from,to,output='dist']=process.argv.slice(2).filter(arg=>arg!=='--bridge');
if(!from||!to)throw Error('Usage: node scripts/package-delta.mjs <previous directory> <target directory> [output directory] [--bridge]');
const patch=await makeDelta(path.resolve(from),path.resolve(to),path.resolve(output));
console.log(patch);
// Offline adoption for Windows clients that predate in-game patch support.
if(process.argv.includes('--bridge')){
  if(compareVersionTags(patch.to,patch.from)<=0)throw Error('A bridge requires a newer release.');
  const folder='CivBench-Bridge-'+patch.from+'-to-'+patch.to;
  const zip=path.resolve(output,folder+'.zip');
  const temp=await fs.mkdtemp(path.join(os.tmpdir(),'civbench-bridge-')),dir=path.join(temp,folder);
  try{
    await fs.mkdir(dir);
    await fs.copyFile(path.join(output,patch.name),path.join(dir,'update.civpatch'));
    await fs.copyFile(new URL('../src/release-delta.mjs',import.meta.url),path.join(dir,'release-delta.mjs'));
    await fs.copyFile(new URL('./install-bridge.mjs',import.meta.url),path.join(dir,'install.mjs'));
    await fs.writeFile(path.join(dir,'patch.json'),JSON.stringify(patch));
    await fs.writeFile(path.join(dir,'Update.cmd'),[
      '@echo off','setlocal','cd /d "%~dp0.."','if not "%~1"=="" cd /d "%~1"',
      'if not exist "tools\\node.exe" (echo Extract the update folder beside Start.cmd or drag the game folder onto Update.cmd. & pause & exit /b 1)',
      '"tools\\node.exe" "%~dp0install.mjs"','if errorlevel 1 (pause & exit /b 1)','pause','',
    ].join('\r\n'));
    const archive=path.join(temp,'bridge.zip');
    execFileSync('tar.exe',['-a','-cf',archive,'-C',temp,folder],{windowsHide:true});
    const bytes=await fs.readFile(archive),digest=createHash('sha256').update(bytes).digest('hex');
    await fs.writeFile(zip,bytes,{flag:'wx'});
    await fs.writeFile(zip+'.sha256',digest+'  '+path.basename(zip)+'\n',{flag:'wx'});
    console.log({zip,bytes:bytes.length,digest});
  }finally{await fs.rm(temp,{recursive:true,force:true});}
}
