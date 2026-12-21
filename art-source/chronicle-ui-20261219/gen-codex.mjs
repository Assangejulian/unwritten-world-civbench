// Generate missing chronicle UI paintings via Codex CLI built-in image tool (headless, zero popups).
import fs from 'node:fs/promises';
import fsSync from 'node:fs';
import path from 'node:path';
import {spawn} from 'node:child_process';

const here = import.meta.dirname;
const rawDir = path.join(here, 'raw');
const promptDir = path.join(here, 'prompts');
const logDir = path.join(here, 'logs');

function findCodex() {
  if (process.env.CODEX_BIN) return process.env.CODEX_BIN;
  const localApp = process.env.LOCALAPPDATA;
  if (localApp) {
    const binRoot = path.join(localApp, 'OpenAI', 'Codex', 'bin');
    try {
      for (const entry of fsSync.readdirSync(binRoot)) {
        const candidate = path.join(binRoot, entry, 'codex.exe');
        if (fsSync.existsSync(candidate)) return candidate;
      }
    } catch {}
  }
  return 'codex';
}
const CODEX = findCodex();

const SPECS = {
  'cs-hall-bg': '16:9 widescreen Renaissance museum oil painting, moody chiaroscuro interior of a dimly lit imperial diplomatic audience hall and dark polished obsidian-slate and walnut table surface, very subtle antique gilded brass compass inlays near the lower edges, warm soft candlelight vignette glowing gently at the outer corners, deep dark uncluttered center for UI cards. NO text, NO letters, NO numbers, NO watermarks, NO people, NO logos.',
  'tribute-science': '1:1 square museum oil painting of a single antique gilded brass and blued-steel Armillary Sphere mounted on a small carved dark ebony pedestal, crisp painterly edges and rich dark contour shadows, warm golden candlelight rim highlights. Centered with generous empty margin on all four sides on a completely flat pure solid #FFFFFF studio white background with ZERO floor shadow, ZERO gradient, ZERO frame. NO text, NO letters, NO numbers, NO watermarks.',
  'tribute-culture': '1:1 square museum oil painting of a single classical ivory, carved dark ebony, and chased-gold ceremonial Lyre adorned with delicate gilded laurel leaf ornaments, crisp taut golden strings, warm candlelight rim highlights and rich dark contour shading. Centered with generous empty margin on all four sides on a completely flat pure solid #FFFFFF studio white background with ZERO floor shadow, ZERO cast shadow, ZERO gradient, ZERO frame. NO text, NO letters, NO numbers, NO watermarks.',
  'tribute-religion': '1:1 square museum oil painting of a single ornate ancient cast bronze sanctuary censer Boshanlu brazier bowl on a sculpted tripod base with a warm glowing sacred amber flame rising softly inside the bowl, antique verdigris and hammered gold rim details, crisp dark contour shading. Centered with generous empty margin on all four sides on a completely flat pure solid #FFFFFF studio white background with ZERO floor shadow, ZERO cast shadow, ZERO gradient, ZERO frame. NO text, NO letters, NO numbers, NO watermarks.',
  'tribute-trade': '1:1 square museum oil painting of a single hammered solid gold treasure urn amphora overflowing with gleaming gold dinar coins, carved amber beads, and luminous pearls, ornate baroque repousse reliefs, warm candlelight rim highlights and rich dark contour shading. Centered with generous empty margin on all four sides on a completely flat pure solid #FFFFFF studio white background with ZERO floor shadow, ZERO cast shadow, ZERO gradient, ZERO frame. NO text, NO letters, NO numbers, NO watermarks.',
  'tribute-industry': '1:1 square museum oil painting of a single masterwork forged dark-iron guild anvil with a handsome brass-inlaid blacksmith hammer resting diagonally across its top face, subtle warm amber forge rim reflection on the beveled iron edge, crisp dark contour shading. Centered with generous empty margin on all four sides on a completely flat pure solid #FFFFFF studio white background with ZERO floor shadow, ZERO cast shadow, ZERO gradient, ZERO frame. NO text, NO letters, NO numbers, NO watermarks.',
  'tribute-military': '1:1 square museum oil painting of a single antique Corinthian forged bronze and gilded ceremonial war helmet crowned with a tall flowing deep crimson horsehair plume, aged patina and hammered gold cheek trim, crisp dark contour shading. Centered with generous empty margin on all four sides on a completely flat pure solid #FFFFFF studio white background with ZERO floor shadow, ZERO cast shadow, ZERO gradient, ZERO frame. NO text, NO letters, NO numbers, NO watermarks.',
  'cabinet-alcove-bg': '16:9 widescreen Renaissance museum Wunderkammer interior: antique carved dark walnut wood display cabinet alcove lined inside with plush deep oxblood-burgundy velvet, subtle gilded brass recessed arch molding trim along the upper and outer frame, warm soft museum track spotlight glow descending from top, very moody dark uncluttered center area suitable as a display backdrop behind three glowing artifacts. NO text, NO letters, NO numbers, NO watermarks, NO objects inside the cabinet, NO shelves.',
  'relic-amphora': '1:1 square museum oil painting of a single classical ancient Greek red-figure terracotta amphora two-handled vase with delicate black-and-ochre mythological geometric frieze bands and aged archaeological patina. Perfectly upright, strictly symmetrical straight-on front view, centered with generous empty margin on all four sides. Completely flat pure solid #FFFFFF studio white background with ZERO floor shadow, ZERO cast shadow, ZERO gradient, ZERO frame. NO text, NO letters, NO numbers, NO watermarks.',
  'relic-tablet': '1:1 square museum oil painting of a single weathered ancient Mesopotamian clay and sandstone royal stele tablet covered in subtle abstract carved wedge-like cuneiform relief impressions (purely decorative abstract marks, zero readable modern text), cradled in tiny understated antique dark-bronze corner mounts, rich warm ochre and dark umber shading. Centered with generous empty margin on all four sides on a completely flat pure solid #FFFFFF studio white background with ZERO floor shadow, ZERO cast shadow, ZERO gradient, ZERO frame. NO modern text, NO letters, NO numbers, NO watermarks.',
  'relic-blade': '1:1 square museum oil painting of a single ancient oxidized verdigris-patina bronze ceremonial shortsword dagger with a hammered solid gold crossguard, ribbed bronze grip, and ornate rounded pommel, posed cleanly at a 35-degree diagonal from bottom-left to top-right, crisp dark contour shading and delicate metallic highlights. Centered with generous empty margin on all four sides on a completely flat pure solid #FFFFFF studio white background with ZERO floor shadow, ZERO cast shadow, ZERO gradient, ZERO frame. NO text, NO letters, NO numbers, NO watermarks.',
  'relic-seal': '1:1 square museum oil painting of a single ancient hammered solid gold solar-disc royal medallion seal inlaid with deep royal lapis lazuli blue and rich carnelian red gemstones arranged in a radiant symmetrical rosette, crisp dark contour shading and subtle antique patina. Centered with generous empty margin on all four sides on a completely flat pure solid #FFFFFF studio white background with ZERO floor shadow, ZERO cast shadow, ZERO gradient, ZERO frame. NO text, NO letters, NO numbers, NO watermarks.',
  'news-courier-bg': '16:9 widescreen top-down flat-lay painting of an unrolled ancient imperial silk-and-linen royal scroll resting on a dark carved rosewood desk, ornate carved wooden scroll rollers with subtle brass endcaps running vertically along the far left and right edges, warm lightly textured ivory-silk center surface completely clean, empty, and bright enough for dark ink text. NO text, NO calligraphy, NO letters, NO numbers, NO wax seal, NO stamps, NO watermarks.',
  'news-wax-seal': '1:1 square photorealistic museum-painted embossed deep crimson-red imperial wax seal stamp with intricate gold-dusted sunburst and abstract imperial rosette relief and organic irregular melted wax outer rim. Centered with generous empty margin on all four sides on a completely flat pure solid #FFFFFF studio white background with ZERO floor shadow, ZERO cast shadow, ZERO gradient, ZERO frame. NO text, NO letters, NO numbers, NO watermarks.',
  'news-woodcut-banner': 'Wide horizontal panoramic Renaissance woodblock and copperplate engraving ornamental header frieze depicting symmetrical heraldic scrollwork, an antique astrolabe at center flanked by brass trumpets, compass dividers, and laurel leaves in crisp dark sepia ink (#2f271f) on warm antique rag paper (#eae2d0). Horizontal ribbon composition centered cleanly with clean margin top and bottom. NO text, NO letters, NO numbers, NO words, NO watermarks.',
  'news-press-banner': 'Wide horizontal panoramic 19th-century Victorian fine engraving newspaper masthead ornament depicting symmetrical steam printing press gears, telegraph poles and sweeping wires, and a classical winged wheel emblem at center in crisp dark charcoal ink (#232a30) on cool antique newsprint paper (#e2e4df). Horizontal ribbon composition centered cleanly with margin top and bottom. NO text, NO letters, NO numbers, NO words, NO watermarks.',
  'trade-chart-bg': '16:9 widescreen Renaissance museum painting of a very dark deep midnight-teal and obsidian antique portolan nautical and Silk Road navigation chart, very subtle faint gilded compass rose near the lower corner, delicate dim rhumb lines and faint aged brass border vignette, very dark low-contrast uncluttered center so bright gold and ivory UI text pops cleanly. NO readable text, NO letters, NO numbers, NO labels, NO watermarks.',
  'abacus-frame-bg': 'Wide horizontal panoramic close-up painted texture of a dark polished carved rosewood and antique brushed-brass merchant abacus frame trim with rich fine warm wood grain and subtle gilded corner bracket inlays, flat studio lighting, smooth uncluttered surface suitable as a horizontal UI bar background. NO beads, NO rods, NO numbers, NO text, NO watermarks.',
  'ws-silk-damask-bg': '16:9 widescreen sumptuous dark midnight-indigo and deep obsidian-slate imperial jacquard damask silk fabric backdrop with delicate woven antique-gold cloud and laurel brocade motifs, gentle soft tactile woven silk sheen folds catching subtle warm side light, understated gilded filigree border vignette. NO text, NO letters, NO numbers, NO people, NO logos, NO watermarks.',
  'museum-gallery-bg': '16:9 widescreen Renaissance royal museum gallery interior wall covered in rich dark oxblood-espresso damask silk wallpaper with subtle woven baroque medallion patterns, dark carved walnut wainscoting trim along the lower edge, understated antique brass molding frame accents, warm soft ambient museum track lighting glow. NO text, NO framed paintings, NO people, NO logos, NO watermarks.',
  'trade-desk-bg': '16:9 widescreen rich dark midnight-teal and deep antique mahogany Silk Road and Age-of-Sail merchant guild map desk, clearly visible ornate gilded brass compass rose in the lower-left and subtle astrolabe filigree in the upper-right margin, delicate luminous faint golden maritime and caravan route arcs crisscrossing the edges, dark calm low-contrast center so UI cards read crisply. NO readable text, NO letters, NO numbers, NO labels, NO watermarks.',
  'paper-fold-newsprint': '4:3 overhead studio flat-lay painting of a completely blank vintage folded broadsheet newspaper sheet on neutral light warm-gray rag paper (#eae8e2), featuring subtle crisp center vertical and horizontal paper fold creases with soft realistic highlight and shadow ridges, delicate natural cotton paper fibers and slight aged edge darkening. NO text, NO letters, NO ink lines, NO pictures, NO logos, NO watermarks.',
  'paper-fold-scroll': '4:3 overhead studio flat-lay painting of a completely blank antique Chinese folded imperial silk memorial paper (xuan silk paper, #f3e8d0), featuring three subtle vertical accordion fold creases with gentle realistic shadow and highlight ridges, fine raw woven silk slubs and faint antique warm edge patina. NO text, NO calligraphy, NO characters, NO red seals, NO ink, NO watermarks.',
  'relic-jade-bi': '1:1 square museum oil painting of a single ancient carved celadon-nephrite Chinese ceremonial Jade Bi circular disc engraved with delicate archaic cloud-dragon relief spirals, small braided crimson-and-gold silk cord loop tied cleanly at the top edge, rich warm candlelight rim highlights and crisp dark contour shading. Centered with generous empty margin on all four sides on a completely flat pure solid #FFFFFF studio white background with ZERO floor shadow, ZERO cast shadow, ZERO gradient, ZERO frame. NO text, NO letters, NO numbers, NO watermarks.',
  'relic-gold-mask': '1:1 square museum oil painting of a single antique hammered solid gold ancient royal funerary mask with serene sculpted eyebrows, closed almond eyes, and delicate aged museum archaeological patina, warm candlelight rim highlights and rich dark contour shading. Centered with generous empty margin on all four sides on a completely flat pure solid #FFFFFF studio white background with ZERO floor shadow, ZERO cast shadow, ZERO gradient, ZERO frame. NO text, NO letters, NO numbers, NO watermarks.',
  'relic-bronze-ding': '1:1 square museum oil painting of a single ancient Chinese Shang-Zhou oxidized verdigris-patina ceremonial bronze tripod Ding cauldron vessel with two upright loop handles and delicate gilded taotie relief inlay bands, warm candlelight rim highlights and rich dark contour shading. Centered with generous empty margin on all four sides on a completely flat pure solid #FFFFFF studio white background with ZERO floor shadow, ZERO cast shadow, ZERO gradient, ZERO frame. NO text, NO letters, NO numbers, NO watermarks.',
  'relic-crown': '1:1 square museum oil painting of a single medieval Byzantine hammered antique gold royal circlet crown inlaid with deep cabochon crimson rubies, sapphire accents, and tiny aged pearls, warm candlelight rim highlights and rich dark contour shading. Centered with generous empty margin on all four sides on a completely flat pure solid #FFFFFF studio white background with ZERO floor shadow, ZERO cast shadow, ZERO gradient, ZERO frame. NO text, NO letters, NO numbers, NO watermarks.',
  'relic-chalice': '1:1 square museum oil painting of a single Renaissance carved dark-agate and chased solid gold ceremonial goblet chalice adorned with garnet gemstones and ornate filigree stem, warm candlelight rim highlights and rich dark contour shading. Centered with generous empty margin on all four sides on a completely flat pure solid #FFFFFF studio white background with ZERO floor shadow, ZERO cast shadow, ZERO gradient, ZERO frame. NO text, NO letters, NO numbers, NO watermarks.',
  'relic-flintlock': '1:1 square museum oil painting of a single ornate 18th-century carved dark walnut and engraved gilded-brass ceremonial officer flintlock pistol posed cleanly at a 35-degree diagonal from bottom-left to top-right, warm candlelight rim highlights and rich dark contour shading. Centered with generous empty margin on all four sides on a completely flat pure solid #FFFFFF studio white background with ZERO floor shadow, ZERO cast shadow, ZERO gradient, ZERO frame. NO text, NO letters, NO numbers, NO watermarks.',
  'relic-astrolabe': '1:1 square museum oil painting of a single antique salt-patinated gilded brass Renaissance Mariner Astrolabe nautical navigation instrument with sculpted pierced openwork rings and rotating alidade pointer, warm candlelight rim highlights and rich dark contour shading. Centered with generous empty margin on all four sides on a completely flat pure solid #FFFFFF studio white background with ZERO floor shadow, ZERO cast shadow, ZERO gradient, ZERO frame. NO text, NO letters, NO numbers, NO watermarks.',
  'relic-trinitite': '1:1 square museum oil painting of a single rare translucent olive-emerald glassy fused mineral specimen mounted neatly inside a refined small antique dark-brass scientific exhibition bezel ring stand, subtle internal amber-green glass refraction glow, crisp dark contour shading. Centered with generous empty margin on all four sides on a completely flat pure solid #FFFFFF studio white background with ZERO floor shadow, ZERO cast shadow, ZERO gradient, ZERO frame. NO text, NO letters, NO numbers, NO watermarks.',
  'plaque-wood-active': 'Wide horizontal panoramic close-up museum painting of the front face of an antique richly oiled dark teak and deep jade-green lacquered merchant guild hanging wooden plaque plank, crisp authentic horizontal natural wood grain fibers and subtle carved bevel chamfer along the top and bottom edges, tiny understated antique brass corner studs near the far left and right edges, dark calm low-contrast center suitable for bright gold and ivory UI text. Flat straight-on orthographic front view, edge-to-edge wood plank filling the frame. NO text, NO letters, NO numbers, NO icons, NO chains, NO ropes, NO watermarks.',
  'plaque-wood-offer': 'Wide horizontal panoramic close-up museum painting of the front face of an authentic carved dark walnut and aged warm rosewood merchant trade guild wooden hanging plaque plank, rich organic horizontal natural wood grain with subtle age patina and knot details near edges, delicately chamfered warm top edge highlight and darker bottom bevel, dark calm readable center so bright crests and gold numbers pop crisply. Flat straight-on orthographic front view, edge-to-edge wood plank filling the frame. NO text, NO letters, NO numbers, NO icons, NO chains, NO ropes, NO watermarks.',
  'plaque-wood-relocate': 'Wide horizontal panoramic close-up museum painting of the front face of a weathered dark charcoal-cedar wooden waystation hanging tag plank, subtle subdued horizontal wood grain with understated worn edges and muted dark forged-iron texture, calm low-contrast dark surface clearly secondary to warmer walnut plaques. Flat straight-on orthographic front view, edge-to-edge wood plank filling the frame. NO text, NO letters, NO numbers, NO icons, NO chains, NO watermarks.',
  'plaque-chain-link': '1:1 square photorealistic museum-painted vertical hanging hardware piece: a single antique forged brass and dark bronze heavy circular upper ring linked smoothly through two short thick oval metal chain links down to a matching lower eyelet loop clasp, rich metallic highlights, subtle aged dark patina in the crevices, crisp dark contour shading. Strictly vertical and upright, centered with very generous empty margin on all four sides on a completely flat pure solid #FFFFFF studio white background with ZERO floor shadow, ZERO cast shadow, ZERO gradient, ZERO wood. NO text, NO letters, NO numbers, NO watermarks.',
};

await fs.mkdir(rawDir, {recursive: true});
await fs.mkdir(promptDir, {recursive: true});
await fs.mkdir(logDir, {recursive: true});

const only = new Set(process.argv.slice(2));
const tasks = [];
for (const [name, spec] of Object.entries(SPECS)) {
  await fs.writeFile(path.join(promptDir, name + '.txt'), spec, 'utf8');
  if (only.size && !only.has(name)) continue;
  const out = path.join(rawDir, name + '.png');
  const exists = await fs.stat(out).then(s => s.size > 10000).catch(() => false);
  if (exists) {
    console.log('skip ' + name + ' (exists)');
    continue;
  }
  tasks.push([name, spec]);
}

function runOne(name, spec) {
  return new Promise(resolve => {
    const prompt = `Use your built-in image generation tool exactly once to create the image described below, then copy the resulting PNG file into the current working directory as raw/${name}.png. Do not create or edit any other file and do not run anything else. Reply with one short line. Image spec: ${spec}`;
    const args = ['exec', '--skip-git-repo-check', '--dangerously-bypass-approvals-and-sandbox', '-c', 'notify=[]', '-c', 'model_reasoning_effort="low"', '-C', here, prompt];
    const logPath = path.join(logDir, name + '.log');
    const chunks = [];
    const child = spawn(CODEX, args, {windowsHide: true, stdio: ['ignore', 'pipe', 'pipe']});
    child.stdout.on('data', d => chunks.push(d));
    child.stderr.on('data', d => chunks.push(d));
    child.on('close', async code => {
      await fs.writeFile(logPath, Buffer.concat(chunks)).catch(() => {});
      const ok = await fs.stat(path.join(rawDir, name + '.png')).then(s => s.size > 10000).catch(() => false);
      console.log(`${ok ? 'OK' : 'FAIL'} ${name} (code=${code})`);
      resolve({name, ok});
    });
    child.on('error', err => {
      console.log(`ERR ${name}: ${err.message}`);
      resolve({name, ok: false});
    });
  });
}

const CONCURRENCY = 4;
let idx = 0;
const results = [];
async function worker() {
  while (idx < tasks.length) {
    const [name, spec] = tasks[idx++];
    results.push(await runOne(name, spec));
  }
}
console.log(`Generating ${tasks.length} images with concurrency=${CONCURRENCY}...`);
await Promise.all(Array.from({length: Math.min(CONCURRENCY, tasks.length)}, worker));
const fails = results.filter(r => !r.ok).map(r => r.name);
console.log(`DONE. ok=${results.length - fails.length}/${results.length}${fails.length ? ' fail=' + fails.join(',') : ''}`);
if (fails.length) process.exitCode = 1;
