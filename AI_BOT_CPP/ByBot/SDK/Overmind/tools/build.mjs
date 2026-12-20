import path from 'node:path';
import {fileURLToPath} from 'node:url';
import {mkdir,unlink} from 'node:fs/promises';
import {compiler,runProcess,ROOT} from '../../../../../src/drivers.mjs';

const here=path.dirname(fileURLToPath(import.meta.url));
const source=path.join(here,'..','KIMI_OVERMIND.cpp');
const binary=path.join(here,'../bin','KIMI_OVERMIND'+(process.platform==='win32'?'.exe':''));
await mkdir(path.dirname(binary),{recursive:true});
const tool=await compiler();
const result=await runProcess(tool.executable,[
  ...tool.prefix,'-std=c++17','-O2','-g0','-DNDEBUG','-I',path.join(ROOT,'sdk'),source,'-o',binary
],{
  timeout:300000,
  maxOutput:256*1024,
  env:{ZIG_LOCAL_CACHE_DIR:path.join(ROOT,'tools','cache'),ZIG_GLOBAL_CACHE_DIR:path.join(ROOT,'tools','global-cache')}
});
if(result.code!==0)throw new Error(result.stderr||result.stdout||`Compiler exited with ${result.code}`);
for(const ext of ['.lib','.pdb'])await unlink(binary.replace(/\.exe$/i,'')+ext).catch(error=>{if(error.code!=='ENOENT')throw error;});
console.log(JSON.stringify({bot:'KIMI_OVERMIND',author:'Kimi K3.1 Pro Max',binary,ms:result.ms},null,2));
