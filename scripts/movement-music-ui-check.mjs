// Verify the current in-game inspector and streamed music against a generated world.
import {writeFile,readFile} from 'node:fs/promises';
import {createHash} from 'node:crypto';
import path from 'node:path';
import verifyAudioLibrary from './audio-library-check.cjs';

const root=path.resolve(import.meta.dirname,'..');
const result=await verifyAudioLibrary({inGame:true});
const verifiedFiles=['web/app.js','web/audio.js','web/audio-catalogue.js','src/rules.mjs','scripts/movement-music-ui-check.mjs','scripts/audio-library-check.cjs'];
result.sources=Object.fromEntries(await Promise.all(verifiedFiles.map(async file=>[
  file,createHash('sha256').update(await readFile(path.join(root,file))).digest('hex')
])));
await writeFile(path.join(root,'output/movement-music-ui-checks.json'),JSON.stringify(result,null,2)+'\n');
