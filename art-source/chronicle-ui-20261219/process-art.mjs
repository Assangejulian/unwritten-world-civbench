// Post-process raw chronicle UI paintings into compact, crisp .webp assets.
// Uses Playwright headless Chromium HTML5 canvas for border-BFS white-background
// alpha matting + edge decontamination on cutouts, and ffmpeg for Lanczos WebP encoding.
import fs from 'node:fs/promises';
import path from 'node:path';
import {execFileSync} from 'node:child_process';
import {createRequire} from 'node:module';

const require = createRequire(import.meta.url);
const rt = require('../../scripts/browser-runtime.cjs');

const here = import.meta.dirname;
const root = path.resolve(here, '../..');
const rawDir = path.join(here, 'raw');
const tmpDir = path.join(here, 'tmp');
const outDir = path.join(root, 'web/assets/ui/chronicle');
const sheetDir = path.join(root, 'output/playwright/chronicle-redesign');

const CUTOUTS = [
  ['tribute-science', 320],
  ['tribute-culture', 320],
  ['tribute-religion', 320],
  ['tribute-trade', 320],
  ['tribute-industry', 320],
  ['tribute-military', 320],
  ['relic-amphora', 384],
  ['relic-tablet', 320],
  ['relic-blade', 320],
  ['relic-seal', 320],
  ['relic-jade-bi', 320],
  ['relic-gold-mask', 320],
  ['relic-bronze-ding', 320],
  ['relic-crown', 320],
  ['relic-chalice', 320],
  ['relic-flintlock', 320],
  ['relic-astrolabe', 320],
  ['relic-trinitite', 320],
  ['plaque-chain-link', 160],
  ['news-wax-seal', 220],
];

// [name, w, h, cropMode] where cropMode: 'cover' or 'banner'
const BACKDROPS = [
  ['cs-hall-bg', 1280, 720, 'cover', 84],
  ['ws-silk-damask-bg', 1280, 720, 'cover', 84],
  ['cabinet-alcove-bg', 1280, 720, 'cover', 84],
  ['museum-gallery-bg', 1280, 720, 'cover', 84],
  ['news-courier-bg', 1200, 675, 'cover', 85],
  ['news-woodcut-banner', 1080, 180, 'banner', 86],
  ['news-press-banner', 1080, 180, 'banner', 86],
  ['paper-fold-newsprint', 1024, 768, 'cover', 82],
  ['paper-fold-scroll', 1024, 768, 'cover', 82],
  ['trade-chart-bg', 1200, 675, 'cover', 84],
  ['trade-desk-bg', 1280, 720, 'cover', 85],
  ['abacus-frame-bg', 960, 220, 'banner', 86],
  ['plaque-wood-active', 960, 220, 'banner', 87],
  ['plaque-wood-offer', 640, 200, 'banner', 87],
  ['plaque-wood-relocate', 640, 180, 'banner', 87],
];

await fs.mkdir(tmpDir, {recursive: true});
await fs.mkdir(outDir, {recursive: true});
await fs.mkdir(sheetDir, {recursive: true});

const only = new Set(process.argv.slice(2));
const want = name => only.size === 0 || only.has(name);

function encodeBackdrop(name, w, h, mode, quality) {
  const src = path.join(rawDir, name + '.png');
  const dst = path.join(outDir, name + '.webp');
  // Scale to cover target box then center-crop exact dimensions
  const vf = `scale=${w}:${h}:force_original_aspect_ratio=increase:flags=lanczos,crop=${w}:${h}`;
  execFileSync('ffmpeg', ['-y', '-loglevel', 'error', '-i', src, '-vf', vf, '-c:v', 'libwebp', '-quality', String(quality), '-compression_level', '5', dst]);
  return dst;
}

async function main() {
  const missing = [];
  for (const [name] of [...CUTOUTS, ...BACKDROPS]) {
    if (!want(name)) continue;
    try {await fs.access(path.join(rawDir, name + '.png'));}
    catch {missing.push(name);}
  }
  if (missing.length) {
    throw new Error('Missing raw images: ' + missing.join(', '));
  }

  for (const [name, w, h, mode, q] of BACKDROPS) {
    if (!want(name)) continue;
    encodeBackdrop(name, w, h, mode, q);
    const stat = await fs.stat(path.join(outDir, name + '.webp'));
    console.log(`backdrop ${name}.webp -> ${w}x${h} (${Math.round(stat.size / 1024)} KB)`);
  }

  const wantedCutouts = CUTOUTS.filter(([name]) => want(name));
  const browser = await rt.load('playwright').chromium.launch({
    headless: true,
    executablePath: rt.chromiumExecutable(),
    args: ['--no-sandbox', '--disable-dev-shm-usage'],
  });
  try {
    const page = await browser.newPage({viewport: {width: 1200, height: 900}});

    if (wantedCutouts.length) {
      for (const [name, size] of wantedCutouts) {
        const rawBuf = await fs.readFile(path.join(rawDir, name + '.png'));
        const dataUrl = 'data:image/png;base64,' + rawBuf.toString('base64');
        const pngBase64 = await page.evaluate(async ({url, outSize, isAmphora, isChain}) => {
          const img = new Image();
          img.src = url;
          await img.decode();
          const w = img.naturalWidth, h = img.naturalHeight;
          const c = document.createElement('canvas');
          c.width = w; c.height = h;
          const ctx = c.getContext('2d', {willReadFrequently: true});
          ctx.drawImage(img, 0, 0);
          const id = ctx.getImageData(0, 0, w, h);
          const d = id.data;
          const total = w * h;

          // Estimate studio background tint from the four corners
          let br = 0, bg = 0, bb = 0, bn = 0;
          const patch = Math.max(4, Math.min(16, Math.floor(Math.min(w, h) * 0.02)));
          for (const [sx, sy] of [[0, 0], [w - patch, 0], [0, h - patch], [w - patch, h - patch]]) {
            for (let y = sy; y < sy + patch; y++) {
              for (let x = sx; x < sx + patch; x++) {
                const i = (y * w + x) * 4;
                br += d[i]; bg += d[i + 1]; bb += d[i + 2]; bn++;
              }
            }
          }
          br /= bn; bg /= bn; bb /= bn;

          const isNearBg = idx => {
            const r = d[idx], g = d[idx + 1], b = d[idx + 2];
            const mx = Math.max(r, g, b), mn = Math.min(r, g, b);
            const sat = mx - mn;
            const lum = (r + g + b) / 3;
            const dist = Math.hypot(r - br, g - bg, b - bb);
            return (lum > 224 && sat < 28) || (dist < 26 && sat < 34);
          };

          // BFS flood-fill from outer border to mark exterior background
          const bgMask = new Uint8Array(total);
          const q = new Int32Array(total);
          let head = 0, tail = 0;
          const push = p => {
            if (bgMask[p]) return;
            if (!isNearBg(p * 4)) return;
            bgMask[p] = 1;
            q[tail++] = p;
          };
          for (let x = 0; x < w; x++) {push(x); push((h - 1) * w + x);}
          for (let y = 1; y < h - 1; y++) {push(y * w); push(y * w + (w - 1));}
          while (head < tail) {
            const p = q[head++];
            const x = p % w, y = (p - x) / w;
            if (x > 0) push(p - 1);
            if (x < w - 1) push(p + 1);
            if (y > 0) push(p - w);
            if (y < h - 1) push(p + w);
          }

          // Also clear enclosed near-pure-white holes (e.g. between amphora handles, armillary rings, lyre strings)
          // only if they are very bright neutral white surrounded softly by object edges.
          const innerWhite = (idx) => {
            const r = d[idx], g = d[idx + 1], b = d[idx + 2];
            const sat = Math.max(r, g, b) - Math.min(r, g, b);
            return r > 239 && g > 239 && b > 239 && sat < 14;
          };
          if (!isAmphora) {
            for (let p = 0; p < total; p++) {
              if (!bgMask[p] && innerWhite(p * 4)) bgMask[p] = 1;
            }
          } else {
            // For amphora, still clear large pure-white handle loops (component size >= 0.35% of area)
            const seen = new Uint8Array(total);
            const comp = [];
            for (let p = 0; p < total; p++) {
              if (bgMask[p] || seen[p] || !innerWhite(p * 4)) continue;
              comp.length = 0;
              let ch = 0;
              seen[p] = 1; comp.push(p);
              while (ch < comp.length) {
                const cur = comp[ch++];
                const x = cur % w, y = (cur - x) / w;
                for (const nb of [x > 0 ? cur - 1 : -1, x < w - 1 ? cur + 1 : -1, y > 0 ? cur - w : -1, y < h - 1 ? cur + w : -1]) {
                  if (nb >= 0 && !bgMask[nb] && !seen[nb] && innerWhite(nb * 4)) {
                    seen[nb] = 1; comp.push(nb);
                  }
                }
              }
              if (comp.length >= total * 0.002) {
                for (const cur of comp) bgMask[cur] = 1;
              }
            }
          }

          // Compute simple 1-3px edge distance inside the foreground for soft anti-aliased feather & decontamination
          const alpha = new Float32Array(total);
          for (let p = 0; p < total; p++) alpha[p] = bgMask[p] ? 0 : 1;

          // Contract 1px very bright fringe pixels touching bgMask
          const softBg = new Uint8Array(bgMask);
          for (let y = 1; y < h - 1; y++) {
            for (let x = 1; x < w - 1; x++) {
              const p = y * w + x;
              if (bgMask[p]) continue;
              if (bgMask[p - 1] || bgMask[p + 1] || bgMask[p - w] || bgMask[p + w]) {
                const i = p * 4;
                const r = d[i], g = d[i + 1], b = d[i + 2];
                const lum = (r + g + b) / 3;
                const sat = Math.max(r, g, b) - Math.min(r, g, b);
                if (lum > 195 && sat < 36) {
                  softBg[p] = 1;
                  alpha[p] = 0;
                } else {
                  const dist = Math.hypot(r - br, g - bg, b - bb);
                  const a = Math.max(0.15, Math.min(1, (dist - 12) / 90));
                  alpha[p] = Math.min(alpha[p], lum > 170 && sat < 45 ? a * 0.72 : 0.88);
                }
              }
            }
          }
          // Second pass: soften immediate neighbor of contracted pixels + color decontaminate
          for (let y = 1; y < h - 1; y++) {
            for (let x = 1; x < w - 1; x++) {
              const p = y * w + x;
              if (alpha[p] === 0) continue;
              const touchesBg = softBg[p - 1] || softBg[p + 1] || softBg[p - w] || softBg[p + w];
              if (!touchesBg) continue;
              const i = p * 4;
              const r = d[i], g = d[i + 1], b = d[i + 2];
              const lum = (r + g + b) / 3;
              const sat = Math.max(r, g, b) - Math.min(r, g, b);
              if (lum > 205 && sat < 34) {
                alpha[p] *= 0.25;
              } else {
                alpha[p] = Math.min(alpha[p], 0.85);
              }
              const a = Math.max(0.18, alpha[p]);
              if (a < 0.99 && lum > 120) {
                d[i] = Math.max(0, Math.min(255, Math.round((r - (1 - a) * br) / a)));
                d[i + 1] = Math.max(0, Math.min(255, Math.round((g - (1 - a) * bg) / a)));
                d[i + 2] = Math.max(0, Math.min(255, Math.round((b - (1 - a) * bb) / a)));
              }
            }
          }

          let minX = w, minY = h, maxX = 0, maxY = 0;
          for (let y = 0; y < h; y++) {
            for (let x = 0; x < w; x++) {
              const p = y * w + x;
              const a = Math.round(Math.max(0, Math.min(1, alpha[p])) * 255);
              d[p * 4 + 3] = a;
              if (a > 24) {
                if (x < minX) minX = x;
                if (y < minY) minY = y;
                if (x > maxX) maxX = x;
                if (y > maxY) maxY = y;
              }
            }
          }
          ctx.putImageData(id, 0, 0);

          // Tight crop to alpha bounds + tight vertical fit for chain links
          const bw = Math.max(1, maxX - minX + 1);
          const bh = Math.max(1, maxY - minY + 1);
          const out = document.createElement('canvas');
          out.width = outSize; out.height = outSize;
          const octx = out.getContext('2d');
          octx.imageSmoothingEnabled = true;
          octx.imageSmoothingQuality = 'high';
          const pad = Math.round(outSize * (isChain ? 0.025 : 0.055));
          const maxSpan = outSize - pad * 2;
          const scale = Math.min(maxSpan / bw, maxSpan / bh);
          const dw = bw * scale, dh = bh * scale;
          octx.drawImage(c, minX, minY, bw, bh, (outSize - dw) / 2, (outSize - dh) / 2, dw, dh);
          return out.toDataURL('image/png').split(',')[1];
        }, {url: dataUrl, outSize: size, isAmphora: name === 'relic-amphora', isChain: name === 'plaque-chain-link'});

        const tmpPng = path.join(tmpDir, name + '.png');
        const dstWebp = path.join(outDir, name + '.webp');
        await fs.writeFile(tmpPng, Buffer.from(pngBase64, 'base64'));
        execFileSync('ffmpeg', ['-y', '-loglevel', 'error', '-i', tmpPng, '-c:v', 'libwebp', '-quality', '91', '-compression_level', '5', dstWebp]);
        const stat = await fs.stat(dstWebp);
        console.log(`cutout ${name}.webp -> ${size}x${size} (${Math.round(stat.size / 1024)} KB)`);
      }
    }

    // Build visual QA contact sheet showing every cutout on BOTH slate and walnut + every backdrop
    const allCutouts = [];
    for (const [name] of CUTOUTS) {
      const f = path.join(outDir, name + '.webp');
      try {
        const b = await fs.readFile(f);
        allCutouts.push({name, src: 'data:image/webp;base64,' + b.toString('base64')});
      } catch {}
    }
    const allBackdrops = [];
    for (const [name] of BACKDROPS) {
      const f = path.join(outDir, name + '.webp');
      try {
        const b = await fs.readFile(f);
        allBackdrops.push({name, src: 'data:image/webp;base64,' + b.toString('base64')});
      } catch {}
    }
    await page.setViewportSize({width: 1280, height: 1120});
    await page.setContent(`<!doctype html><style>
      body{margin:0;padding:18px;background:#0b0f14;color:#efe3cb;font:12px/1.3 system-ui}
      h2{margin:8px 0 10px;font:600 14px serif;color:#e7c58f;letter-spacing:.08em}
      .grid{display:grid;grid-template-columns:repeat(6,1fr);gap:10px;margin-bottom:18px}
      .card{border:1px solid #8a734c66;border-radius:8px;overflow:hidden;background:#14191f}
      .pair{display:grid;grid-template-columns:1fr 1fr}
      .pair>div{padding:8px;display:grid;place-items:center;aspect-ratio:1}
      .slate{background:#10151c}.walnut{background:#2d1c16}
      .pair img{width:100%;height:100%;object-fit:contain}
      .lbl{padding:4px 6px;text-align:center;font-size:11px;color:#d6c7ae;border-top:1px solid #ffffff12}
      .bgrid{display:grid;grid-template-columns:repeat(3,1fr);gap:10px}
      .bcard{border:1px solid #8a734c66;border-radius:8px;overflow:hidden;background:#14191f}
      .bcard img{width:100%;height:140px;object-fit:cover;display:block}
      .bcard.wide img{height:84px}
    </style>
    <h2>Cutouts QA — Left: #10151c Slate · Right: #2d1c16 Walnut (${allCutouts.length})</h2>
    <div class="grid">${allCutouts.map(c => `<div class="card"><div class="pair"><div class="slate"><img src="${c.src}"></div><div class="walnut"><img src="${c.src}"></div></div><div class="lbl">${c.name}</div></div>`).join('')}</div>
    <h2>Backdrops &amp; Engraved Banners (${allBackdrops.length})</h2>
    <div class="bgrid">${allBackdrops.map(b => `<div class="bcard${b.name.includes('banner') || b.name.includes('frame') ? ' wide' : ''}"><img src="${b.src}"><div class="lbl">${b.name}</div></div>`).join('')}</div>`);
    await page.locator('img').evaluateAll(imgs => Promise.all(imgs.map(i => i.decode())));
    await page.screenshot({path: path.join(sheetDir, 'art-contact-sheet.jpg'), fullPage: true, quality: 92});
    console.log('Wrote output/playwright/chronicle-redesign/art-contact-sheet.jpg');
  } finally {
    await browser.close();
  }
}

main().catch(e => {console.error(e); process.exitCode = 1;});
