// The bridge runs in the game directory using its bundled Node runtime.
import fs from 'node:fs/promises';
import {existsSync} from 'node:fs';
import path from 'node:path';
import {createHash} from 'node:crypto';

async function install(){
  const root=process.cwd(),dir=import.meta.dirname;
  const {stageDelta,applyDelta}=await import('./release-delta.mjs');
  if(existsSync('.git')||!existsSync('RELEASE-MANIFEST.json')||!existsSync('Start.cmd'))throw Error('请选择解压后的 Windows 游戏目录。');
  const patch=JSON.parse(await fs.readFile(path.join(dir,'patch.json'),'utf8'));
  const file=path.join(dir,'update.civpatch');
  if(createHash('sha256').update(await fs.readFile(file)).digest('hex')!==patch.sha256)throw Error('补丁文件损坏，请重新下载。');
  const staging=path.join(root,'logs','updater-staging');
  await fs.mkdir(staging,{recursive:true});
  const temp=await fs.mkdtemp(path.join(staging,'bridge-')),stage=path.join(temp,'changed');
  let keep=false;
  try{
    console.log(patch.from+' -> '+patch.to+'   请先关闭游戏，正在校验本地文件…');
    const expected=await stageDelta(root,file,stage,patch.to,null,(n,total)=>{
      if(n%600===0||n===total)process.stdout.write('\r'+n+' / '+total);
    });
    await fs.writeFile(path.join(stage,'UPDATE-STATE.json'),JSON.stringify({tag:patch.to,sha256:patch.sha256,source:'offline',updatedAt:new Date().toISOString()}));
    keep=true;
    await applyDelta(root,stage,expected);
    keep=false;
    console.log('\n更新完成，可以启动游戏。');
  }finally{
    if(!keep)await fs.rm(temp,{recursive:true,force:true});
    else console.error('\n请保留更新日志目录 '+temp);
  }
}
install().catch(error=>{console.error('\n更新未完成 · '+error.message);process.exitCode=1;});
