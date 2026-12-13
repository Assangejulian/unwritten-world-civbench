import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {execFileSync, spawn} from 'node:child_process';
import fs from 'node:fs';
import http from 'node:http';
import os from 'node:os';
import path from 'node:path';
import {
  GameUpdater,
  compareVersionTags,
  extractSha256,
  parseVersionTag,
  selectWindowsAsset,
} from '../src/updater.mjs';

const sha256 = buf => createHash('sha256').update(buf).digest('hex');
const pass = msg => console.log('PASS ' + msg);

// 1. Version parsing & comparison
assert.deepEqual(parseVersionTag('v2.50.1-preview.3'), {
  raw: 'v2.50.1-preview.3', major: 2, minor: 50, patch: 1, core: '2.50.1', preTag: 'preview', preNum: 3,
});
assert(compareVersionTags('v2.50.1-preview.1', 'v2.50.1-preview.2') < 0);
assert(compareVersionTags('v2.50.1-preview.2', 'v2.50.1-preview.3') < 0);
assert(compareVersionTags('v2.50.1-preview.3', 'v2.50.1') < 0);
assert(compareVersionTags('v2.50.1', 'v2.50.2-preview.1') < 0);
assert.equal(compareVersionTags('2.50.1-preview.3', 'v2.50.1-preview.3'), 0);
pass('Version parser and comparator order preview, stable, and core versions accurately');

// 2. Asset selection & SHA-256 extraction
const gitcodeAssets = [
  {name: 'v2.50.1-preview.3.zip', type: 'source', browser_download_url: 'https://example.test/src.zip'},
  {name: 'UnwrittenWorld-CivBench-v2.50.1-preview.3-win-x64.zip', type: 'attach', size: 1234, digest: 'sha256:' + 'a'.repeat(64), browser_download_url: 'https://example.test/win.zip'},
];
const picked = selectWindowsAsset({assets: gitcodeAssets});
assert.equal(picked.name, 'UnwrittenWorld-CivBench-v2.50.1-preview.3-win-x64.zip');
assert.equal(extractSha256({body: ''}, picked), 'a'.repeat(64));
assert.equal(extractSha256({body: 'SHA-256：' + 'b'.repeat(64)}, {}), 'b'.repeat(64));
pass('Windows asset selector ignores source archives and extracts SHA-256 from digest or release body');

// Helper: create a valid release zip and an evil traversal zip using tar.exe
const tmpRoot = fs.mkdtempSync(path.join(os.tmpdir(), 'civbench-updater-check-'));
try {
  const payloadSrc = path.join(tmpRoot, 'payload-src');
  const pkgRoot = path.join(payloadSrc, 'UnwrittenWorld-CivBench-v2.50.1-preview.4-win-x64');
  fs.mkdirSync(path.join(pkgRoot, 'web'), {recursive: true});
  fs.writeFileSync(path.join(pkgRoot, 'package.json'), JSON.stringify({name: 'hex-civilizations', version: '2.50.2', releaseTag: 'v2.50.2-preview.1'}, null, 2));
  fs.writeFileSync(path.join(pkgRoot, 'server.mjs'), '// updated server v2.50.2\n');
  fs.writeFileSync(path.join(pkgRoot, 'web', 'index.html'), '<!doctype html><title>Updated</title>\n');
  fs.writeFileSync(path.join(pkgRoot, 'NEW-MARKER.txt'), 'updated-ok\n');
  // Also include a dummy saves/ in zip that robocopy must NOT overwrite local saves with
  fs.mkdirSync(path.join(pkgRoot, 'saves'), {recursive: true});
  fs.writeFileSync(path.join(pkgRoot, 'saves', 'autosave.json'), '{"from":"zip-should-not-overwrite"}');

  const goodZip = path.join(tmpRoot, 'good.zip');
  execFileSync('tar.exe', ['-a', '-cf', goodZip, '-C', payloadSrc, 'UnwrittenWorld-CivBench-v2.50.1-preview.4-win-x64'], {windowsHide: true});
  const goodBuf = fs.readFileSync(goodZip);
  const goodSha = sha256(goodBuf);

  // Evil zip with ../escape.txt (built via tar.exe or Python/PowerShell? Let's craft raw zip central directory via PowerShell .NET ZipFile!)
  const evilZip = path.join(tmpRoot, 'evil.zip');
  execFileSync('powershell.exe', ['-NoProfile', '-Command', `
    Add-Type -AssemblyName System.IO.Compression
    Add-Type -AssemblyName System.IO.Compression.FileSystem
    $fs = [IO.File]::Open('${evilZip.replaceAll("'", "''")}', [IO.FileMode]::Create)
    $arc = New-Object IO.Compression.ZipArchive($fs, [IO.Compression.ZipArchiveMode]::Create)
    $entry = $arc.CreateEntry('../escape.txt')
    $sw = New-Object IO.StreamWriter($entry.Open())
    $sw.Write('evil')
    $sw.Dispose()
    $arc.Dispose()
    $fs.Dispose()
  `], {windowsHide: true});
  const evilBuf = fs.readFileSync(evilZip);
  const evilSha = sha256(evilBuf);

  // Mock dual-source server
  const mode = {
    ghApiStatus: 200,
    ghHeadStatus: 200,
    ghDropMidStream: false,
    ghCorruptZip: false,
    agEvilZip: false,
  };
  const server = http.createServer((req, res) => {
    const url = new URL(req.url, 'http://127.0.0.1');
    if (url.pathname === '/gh/releases') {
      if (mode.ghApiStatus !== 200) { res.writeHead(mode.ghApiStatus); return res.end('err'); }
      res.writeHead(200, {'Content-Type': 'application/json'});
      return res.end(JSON.stringify([{
        tag_name: 'v2.50.2-preview.1',
        name: 'Release v2.50.2-preview.1',
        body: 'Test release',
        prerelease: true,
        published_at: new Date().toISOString(),
        html_url: 'https://github.com/Assangejulian/unwritten-world-civbench/releases/tag/v2.50.2-preview.1',
        assets: [{
          name: 'UnwrittenWorld-CivBench-v2.50.2-preview.1-win-x64.zip',
          size: goodBuf.length,
          digest: 'sha256:' + goodSha,
          browser_download_url: `http://127.0.0.1:${server.address().port}/gh/asset.zip`,
        }],
      }]));
    }
    if (url.pathname === '/gh/asset.zip') {
      if (req.method === 'HEAD') {
        if (mode.ghHeadStatus !== 200) { res.writeHead(mode.ghHeadStatus); return res.end(); }
        res.writeHead(200, {'Content-Type': 'application/zip', 'Content-Length': String(goodBuf.length)});
        return res.end();
      }
      if (mode.ghDropMidStream) {
        res.writeHead(200, {'Content-Type': 'application/zip', 'Content-Length': String(goodBuf.length)});
        res.write(goodBuf.subarray(0, Math.floor(goodBuf.length / 2)));
        return req.socket.destroy();
      }
      const buf = mode.ghCorruptZip ? Buffer.concat([goodBuf.subarray(0, goodBuf.length - 4), Buffer.from('XXXX')]) : goodBuf;
      res.writeHead(200, {'Content-Type': 'application/zip', 'Content-Length': String(buf.length)});
      return res.end(buf);
    }
    if (url.pathname === '/ag/releases') {
      const zipToUse = mode.agEvilZip ? evilBuf : goodBuf;
      const shaToUse = mode.agEvilZip ? evilSha : goodSha;
      res.writeHead(200, {'Content-Type': 'application/json'});
      return res.end(JSON.stringify([{
        tag_name: 'v2.50.2-preview.1',
        name: 'AtomGit Release v2.50.2-preview.1',
        body: 'SHA-256: ' + shaToUse,
        prerelease: true,
        created_at: new Date().toISOString(),
        assets: [{
          name: 'v2.50.2-preview.1.zip',
          type: 'source',
          browser_download_url: `http://127.0.0.1:${server.address().port}/ag/source.zip`,
        }, {
          name: 'UnwrittenWorld-CivBench-v2.50.2-preview.1-win-x64.zip',
          type: 'attach',
          size: zipToUse.length,
          digest: 'sha256:' + shaToUse,
          browser_download_url: `http://127.0.0.1:${server.address().port}/ag/asset.zip`,
        }],
      }]));
    }
    if (url.pathname === '/ag/asset.zip') {
      const zipToUse = mode.agEvilZip ? evilBuf : goodBuf;
      if (req.method === 'HEAD') {
        res.writeHead(200, {'Content-Type': 'application/zip', 'Content-Length': String(zipToUse.length)});
        return res.end();
      }
      res.writeHead(200, {'Content-Type': 'application/zip', 'Content-Length': String(zipToUse.length)});
      return res.end(zipToUse);
    }
    res.writeHead(404); res.end();
  });
  await new Promise(resolve => server.listen(0, '127.0.0.1', resolve));
  const base = `http://127.0.0.1:${server.address().port}`;
  const sources = [
    {id: 'github', label: 'GitHub（主源）', kind: 'github', apiUrl: `${base}/gh/releases`, webUrl: 'https://github.com/Assangejulian/unwritten-world-civbench/releases'},
    {id: 'atomgit', label: 'AtomGit / GitCode（备用镜像）', kind: 'gitcode', apiUrl: `${base}/ag/releases`, webUrl: 'https://gitcode.com/2401_82599375/CivBench-civbench-releases/releases'},
  ];

  // Create disposable local release directory with saves/ and logs/
  const gameDir = path.join(tmpRoot, 'game-install');
  fs.mkdirSync(path.join(gameDir, 'saves'), {recursive: true});
  fs.mkdirSync(path.join(gameDir, 'logs'), {recursive: true});
  fs.mkdirSync(path.join(gameDir, 'web'), {recursive: true});
  fs.writeFileSync(path.join(gameDir, 'package.json'), JSON.stringify({name: 'hex-civilizations', version: '2.50.1'}, null, 2));
  fs.writeFileSync(path.join(gameDir, 'RELEASE-MANIFEST.json'), JSON.stringify({name: 'UnwrittenWorld-CivBench-2.50.1-preview-win-x64', version: '2.50.1', releaseTag: 'v2.50.1-preview.3', channel: 'playable-preview'}, null, 2));
  fs.writeFileSync(path.join(gameDir, 'server.mjs'), '// old server\n');
  fs.writeFileSync(path.join(gameDir, 'web', 'index.html'), '<!doctype html><title>Old</title>\n');
  const saveContent = JSON.stringify({version: 1, turn: 42, save: 'must-survive'});
  fs.writeFileSync(path.join(gameDir, 'saves', 'autosave.json'), saveContent);
  fs.writeFileSync(path.join(gameDir, 'logs', 'server.log'), 'existing-log\n');
  const saveShaBefore = sha256(fs.readFileSync(path.join(gameDir, 'saves', 'autosave.json')));
  const logShaBefore = sha256(fs.readFileSync(path.join(gameDir, 'logs', 'server.log')));

  try {
    // 3. GitHub healthy -> selects github, atomgit standby
    let updater = new GameUpdater({root: gameDir, sources, probeTimeoutMs: 2000});
    let st = await updater.checkUpdates();
    assert.equal(st.selectedSource, 'github');
    assert.equal(st.fallbackUsed, false);
    assert.equal(st.updateAvailable, true);
    assert.equal(st.sources[1].status, 'standby');
    pass('Healthy GitHub primary is selected while AtomGit remains standby');

    // 4. GitHub API 503 -> automatic fallback to AtomGit
    mode.ghApiStatus = 503;
    st = await updater.checkUpdates();
    assert.equal(st.selectedSource, 'atomgit');
    assert.equal(st.fallbackUsed, true);
    assert(st.fallbackReason.includes('503'));
    assert.equal(st.updateAvailable, true);
    pass('GitHub API failure automatically falls back to AtomGit');

    // 5. GitHub API 200 but asset HEAD 503 -> automatic fallback to AtomGit
    mode.ghApiStatus = 200;
    mode.ghHeadStatus = 503;
    st = await updater.checkUpdates();
    assert.equal(st.selectedSource, 'atomgit');
    assert.equal(st.fallbackUsed, true);
    assert(st.fallbackReason.includes('503'));
    pass('GitHub unreachable download URL automatically falls back to AtomGit');

    // 6. Mid-stream drop on GitHub -> downloads & verifies from AtomGit seamlessly
    mode.ghHeadStatus = 200;
    mode.ghDropMidStream = true;
    updater = new GameUpdater({root: gameDir, sources, probeTimeoutMs: 2000});
    st = await updater.startDownload({wait: true});
    assert.equal(st.stage, 'ready');
    assert.equal(st.staged.source, 'atomgit');
    assert(st.fallbackNotice.includes('AtomGit'));
    pass('Mid-stream GitHub drop transparently falls back to AtomGit and stages update');

    // 7. Corrupted SHA-256 from GitHub + no fallback (make AtomGit fail too? Or test direct corrupted download with single source)
    mode.ghDropMidStream = false;
    mode.ghCorruptZip = true;
    const singleBad = new GameUpdater({root: gameDir, sources: [sources[0]], probeTimeoutMs: 2000});
    st = await singleBad.startDownload({wait: true});
    assert.equal(st.stage, 'error');
    assert(st.error.includes('SHA-256'));
    pass('Corrupted SHA-256 download is rejected and cleaned up');
    mode.ghCorruptZip = false;

    // 8. Zip path traversal rejected before extraction
    mode.ghApiStatus = 503;
    mode.agEvilZip = true;
    const evilUpdater = new GameUpdater({root: gameDir, sources, probeTimeoutMs: 2000});
    st = await evilUpdater.startDownload({wait: true});
    assert.equal(st.stage, 'error');
    assert(st.error.includes('越界路径'));
    assert.equal(fs.existsSync(path.join(tmpRoot, 'escape.txt')), false);
    pass('Zip-slip path traversal archive is rejected before extraction');
    mode.agEvilZip = false;

    // 9. Apply staged update via detached wscript.exe + robocopy while waiting for dummy PID and preserving saves/ and logs/
    const sleeper = spawn(process.execPath, ['-e', 'setTimeout(() => process.exit(0), 600)'], {windowsHide: true, stdio: 'ignore'});
    let beforeExitCalled = false;
    const applied = await updater.applyStagedUpdate({
      relaunchMode: 'none',
      waitPids: [sleeper.pid],
      waitForSelf: false,
      onBeforeExit: async () => { beforeExitCalled = true; },
    });
    assert.equal(applied.ok, true);
    assert.equal(beforeExitCalled, true);

    // Wait up to 15s for detached wscript.exe + robocopy script to finish writing UPDATE-STATE.json and updater-apply.log
    const statePath = path.join(gameDir, 'UPDATE-STATE.json');
    const applyLogPath = path.join(gameDir, 'logs', 'updater-apply.log');
    for (let i = 0; i < 60 && !(fs.existsSync(statePath) && fs.existsSync(applyLogPath)); i++) {
      await new Promise(r => setTimeout(r, 250));
    }
    assert.equal(fs.existsSync(statePath), true, 'UPDATE-STATE.json should be written by apply script');
    assert.equal(fs.existsSync(applyLogPath), true, 'updater-apply.log should be written by apply script');
    const applyLog = fs.readFileSync(applyLogPath, 'utf8');
    assert(applyLog.includes('UPDATED tag=v2.50.2-preview.1'), 'updater-apply.log should record UPDATED entry');
    const writtenState = JSON.parse(fs.readFileSync(statePath, 'utf8'));
    assert.equal(writtenState.tag, 'v2.50.2-preview.1');
    assert.equal(writtenState.sha256, goodSha);
    assert.equal(fs.readFileSync(path.join(gameDir, 'NEW-MARKER.txt'), 'utf8').trim(), 'updated-ok');
    assert.equal(fs.readFileSync(path.join(gameDir, 'server.mjs'), 'utf8').trim(), '// updated server v2.50.2');
    assert.equal(sha256(fs.readFileSync(path.join(gameDir, 'saves', 'autosave.json'))), saveShaBefore);
    assert.equal(sha256(fs.readFileSync(path.join(gameDir, 'logs', 'server.log'))), logShaBefore);
    pass('Atomic Windows robocopy apply updates files, records UPDATE-STATE.json, and preserves saves/ and logs/');
  } finally {
    await new Promise(resolve => server.close(resolve));
  }
} finally {
  fs.rmSync(tmpRoot, {recursive: true, force: true});
}
