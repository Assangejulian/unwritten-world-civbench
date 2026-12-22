// Pack only the eight selected expressions from a local ai-chan-sheets checkout.
// Source revision, artwork credits and terms are listed in docs/LICENSING.md.
const fs = require('node:fs/promises');
const path = require('node:path');
const sharp = require('./browser-runtime.cjs').load('sharp');

// Sheet, zero-based expression, left within the 500px expression column, top, width.
const faces = {
  'CLAUDE_FABLE52_TYPHON.cpp': ['11', 6, 99, 104, 286],
  'devin_leviathan.cpp':       ['11', 5, 94, 92, 284],
  'gemini_neon_sovereign.cpp': ['10', 0, 96, 126, 316],
  '09_apocalypse.cpp':         ['19', 0, 86, 111, 344],
  'GROK_XHIGH_DOMINION.cpp':   ['09', 0, 105, 132, 301],
  'GPT63_ASTRA_ECLIPSE.cpp':   ['02', 6, 73, 115, 355],
  'DEEPSEEK_V41_NEMESIS.cpp':  ['03', 0, 96, 144, 306],
  'KIMI_OVERMIND.cpp':         ['06', 0, 82, 94, 366]
};

async function pack(source) {
  if (!source) throw Error('Usage: node scripts/prepare-opponent-portraits.cjs <ai-chan-sheets directory>');
  const {challenges} = await import('../src/opponents.mjs');
  const root = path.join(source, '设定图');
  const dirs = await fs.readdir(root);
  const size = 192, cells = [];
  for (const {file, portrait} of challenges) {
    const [id, expression, x, top, width] = faces[file];
    const dir = path.join(root, dirs.find(d => d.startsWith(id + '_')), '便于查看');
    const sprite = (await fs.readdir(dir)).find(name => name.endsWith('_02_表情_查看用.jpg'));
    const image = sharp(path.join(dir, sprite));
    if ((await image.metadata()).width !== 4000) throw Error('Unexpected expression layout: ' + file);
    const input = await image.extract({left:expression*500+x, top, width, height:width})
      .resize(size, size).png().toBuffer();
    cells.push({input, left:(portrait%4)*size, top:Math.floor(portrait/4)*size});
  }
  const target = path.resolve(__dirname, '../web/assets/ui/opponent-portraits.webp');
  const bytes = await sharp({create:{width:4*size,height:2*size,channels:3,background:'#101924'}})
    .composite(cells).webp({quality:94,smartSubsample:true,effort:6}).toBuffer();
  await fs.writeFile(target, bytes);
  console.log('Packed %d opponent portraits in %d bytes', cells.length, bytes.length);
}

pack(process.argv[2]).catch(err=>{console.error(err);process.exitCode=1;});
