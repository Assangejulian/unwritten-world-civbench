import {readFile} from 'node:fs/promises';
import {promisify} from 'node:util';
import {gunzip} from 'node:zlib';

const inflate = promisify(gunzip);

// Release builds store the heaviest crews precompressed. Keep the same
// public GLB URLs and decoded bytes as the development checkout.
export async function readWebAsset(file, headers, acceptEncoding = '') {
  try {
    return await readFile(file);
  } catch (error) {
    if (error.code !== 'ENOENT' || !file.endsWith('.glb')) throw error;
  }
  const packed = await readFile(file + '.gz');
  headers.Vary = 'Accept-Encoding';
  const gzip = /(?:^|,)\s*gzip\s*(?:;\s*q\s*=\s*([\d.]+)\s*)?(?:,|$)/i.exec(acceptEncoding);
  if (!gzip || Number(gzip[1] ?? 1) <= 0) return inflate(packed);
  headers['Content-Encoding'] = 'gzip';
  return packed;
}
