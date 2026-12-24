import assert from 'node:assert/strict';
import {mkdtemp, rm, writeFile} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import path from 'node:path';
import {gzipSync} from 'node:zlib';
import {readWebAsset} from '../src/web-asset.mjs';

const dir = await mkdtemp(path.join(tmpdir(), 'civbench-crew-'));
try {
  const file = path.join(dir, 'crew.glb');
  const bytes = Buffer.from('glTF model');
  const packed = gzipSync(bytes);
  await writeFile(file + '.gz', packed);
  const headers = {};
  assert.deepEqual(await readWebAsset(file, headers, 'br, gzip, deflate'), packed);
  assert.equal(headers['Content-Encoding'], 'gzip');
  assert.equal(headers.Vary, 'Accept-Encoding');
  for (const mode of [undefined, 'identity', 'gzip;q=0, br', 'br, gzip;q=0.00']) {
    const plain = {};
    assert.deepEqual(await readWebAsset(file, plain, mode), bytes);
    assert.equal(plain['Content-Encoding'], undefined);
  }
  await writeFile(file, 'source');
  assert.equal((await readWebAsset(file, {}, 'gzip')).toString(), 'source');
  await writeFile(file + '.js.gz', packed);
  await assert.rejects(readWebAsset(file + '.js', {}, 'gzip'), {code: 'ENOENT'});
  console.log('PASS packed model negotiation, source precedence and missing file handling');
} finally {
  await rm(dir, {recursive: true, force: true});
}
