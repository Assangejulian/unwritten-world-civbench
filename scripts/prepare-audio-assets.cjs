// Rebuild the runtime catalogue from the current soundtrack, leaving mastered audio and credits intact.
const fs = require('node:fs/promises');
const path = require('node:path');
const {pathToFileURL} = require('node:url');
const {randomUUID} = require('node:crypto');

async function prepareAudioCatalogue() {
  const root = path.resolve(__dirname, '..');
  const runtime = path.join(root, 'web', 'audio-catalogue.js');
  const readJson = async file => JSON.parse((await fs.readFile(path.join(root, file), 'utf8')).replace(/^\uFEFF/, ''));
  const [sources, playlists, manifest, existing] = await Promise.all([
    readJson('art-source/audio/music-sources.json'),
    readJson('art-source/audio/playlists.json'),
    readJson('web/assets/audio/manifest.json'),
    import(pathToFileURL(runtime).href)
  ]);
  const records = new Map(manifest.records.filter(record => record.kind === 'music').map(record => [record.key, record]));
  const keys = new Set(sources.map(source => source.key));
  if (keys.size !== sources.length || keys.size !== records.size) throw Error('Soundtrack sources and manifest contain different tracks.');

  const tracks = sources.map(({key, title, license, artist}) => {
    const record = records.get(key);
    if (!record || record.file !== `music/${key}.ogg`) throw Error(`Missing mastered music manifest entry for ${key}.`);
    return {key, title, file:record.file, license, artist};
  });
  for (const [culture, moods] of Object.entries(playlists)) {
    for (const [mood, list] of Object.entries(moods)) {
      if (list.some(key => !keys.has(key))) throw Error(`Unknown track in ${culture}/${mood}.`);
    }
  }
  await Promise.all(tracks.map(track => fs.access(path.join(root, 'web', 'assets', 'audio', track.file))));

  if (JSON.stringify(existing.TRACKS) === JSON.stringify(tracks) &&
      JSON.stringify(existing.PLAYLISTS) === JSON.stringify(playlists)) {
    console.log(`Audio catalogue already matches all ${tracks.length} tracks.`);
    return;
  }
  const original = await fs.readFile(runtime, 'utf8');
  const trackLine = /^export const TRACKS=.*;$/m;
  const playlistLine = /^export const PLAYLISTS=.*;$/m;
  if (!trackLine.test(original) || !playlistLine.test(original)) throw Error('Cannot locate the generated audio catalogue entries.');
  const updated = original.replace(trackLine, () => 'export const TRACKS='+JSON.stringify(tracks)+';')
    .replace(playlistLine, () => 'export const PLAYLISTS='+JSON.stringify(playlists)+';');
  const staging = runtime+'.'+randomUUID()+'.pending';
  try {
    await fs.writeFile(staging, updated, {flag:'wx'});
    await fs.rename(staging, runtime);
  } finally {
    await fs.rm(staging, {force:true});
  }
  console.log(`Updated the runtime catalogue for ${tracks.length} tracks.`);
}

module.exports = prepareAudioCatalogue;
if (require.main === module) prepareAudioCatalogue().catch(error => {
  console.error(error.message);
  process.exitCode = 1;
});
