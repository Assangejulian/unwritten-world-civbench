import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {mkdir, mkdtemp, rm, writeFile} from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import {hashReleaseAsset, releaseCopyPath, verifyReleaseAssets} from './release-assets.mjs';

const scratch=await mkdtemp(path.join(os.tmpdir(),'civbench-lfs-check-'));
const relative='web/assets/测试 material.webp';
const file=path.join(scratch,relative),raw=Buffer.from('CI fixture runtime bytes (not a shipped artwork)\u0000'.repeat(8));
const digest=createHash('sha256').update(raw).digest('hex'),wanted=new Map([[relative,{bytes:raw.length,sha256:digest}]]);
try{
  await mkdir(path.dirname(file),{recursive:true});
  await assert.rejects(verifyReleaseAssets(scratch,wanted),/Missing Git LFS runtime asset/);
  const pointer=Buffer.from(`version https://git-lfs.github.com/spec/v1\noid sha256:${digest}\nsize ${raw.length}\n`);
  await writeFile(file,pointer);
  await assert.rejects(verifyReleaseAssets(scratch,wanted),/Git LFS pointer in release input/);
  assert.throws(()=>hashReleaseAsset('web/assets/extra.webp',pointer),/Git LFS pointer in release input/);
  const damaged=Buffer.from(raw);damaged[5]^=1;
  await writeFile(file,damaged);
  await assert.rejects(verifyReleaseAssets(scratch,wanted),/size\/SHA-256 mismatch/);
  await writeFile(file,raw);
  assert.deepEqual(await verifyReleaseAssets(scratch,wanted),{assets:1,bytes:raw.length});
  assert(!releaseCopyPath('web/assets/fantasy-town-source/editor.png'));
  assert(releaseCopyPath('web/assets/fantasy-town-source/town.glb'));
  assert(!releaseCopyPath('environment/mcp/node_modules/dependency/.git/config'));
  console.log('PASS release assets: missing, pointer and same-size wrong content fail; valid hydrated bytes pass');
}finally{
  await rm(scratch,{recursive:true,force:true});
}
