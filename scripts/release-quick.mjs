// Clean-checkout prerequisites only: do not consume reports, binaries, real
// saves or artwork bodies from somebody's development session.
import assert from 'node:assert/strict';
import {execFileSync} from 'node:child_process';
import {mkdir,mkdtemp,readFile,rm} from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';

const root=path.resolve(import.meta.dirname,'..');
const run=(target,args=[],cwd=root)=>{
  console.log('CHECK '+target+(args.length?' '+args.join(' '):''));
  execFileSync(process.execPath,[path.join(root,'scripts',target),...args],{cwd,stdio:'inherit',timeout:60000,windowsHide:true});
};

const scratch=await mkdtemp(path.join(os.tmpdir(),'civbench-release-css-'));
try{
  const relative='web/ui-b/epic.css',generated=path.join(scratch,relative);
  await mkdir(path.dirname(generated),{recursive:true});
  run('gen-epic-css.cjs',[],scratch);
  const lf=s=>s.replaceAll('\r\n','\n');
  assert.equal(lf(await readFile(generated,'utf8')),lf(await readFile(path.join(root,relative),'utf8')),
    'Tracked Epic CSS is stale. Run npm run build:epic-css and commit the result.');
  console.log('PASS generated stylesheet is reproducible (checkout line endings normalized)');
}finally{
  await rm(scratch,{recursive:true,force:true});
}

for(const target of [
  'delta-check.mjs','packed-model-check.mjs','geography-check.mjs',
  'privacy-check.mjs','research-pacing-check.mjs','progression-tree-layout-check.mjs','congress-era-gate-check.mjs','city-planning-radius-check.mjs',
  'map-tactics-check.mjs','natural-reveal-check.mjs','economy-parity-check.mjs','city-state-quests-check.mjs','dense-settlement-algorithms-check.mjs','trader-lifecycle-check.mjs','disaster-relief-check.mjs','free-city-check.mjs','civ-r2-integration-check.mjs','archaeology-mechanics-check.mjs','cultural-religious-missions-check.mjs','power-grid-check.mjs','civ-mechanics-integration-check.mjs','emergency-objective-check.mjs','alliance-favor-check.mjs','climate-check.mjs',
  'city-state-charters-check.mjs','patron-sites-check.mjs','leader-agendas-check.mjs','court-promises-check.mjs','war-causes-check.mjs',
  'purchase-tempo-check.mjs','city-work-focus-check.mjs','city-focus-environment-check.mjs','great-work-placement-check.mjs','transport-boundary-check.mjs',
  'map-render-cache-check.mjs','terrain-relief-check.mjs','unit-ground-shadow-check.mjs','road-art-check.mjs','river-art-check.mjs','soft-coast-check.mjs','dam-placement-check.mjs','facility-sprites-check.mjs','facility-condition-check.mjs','space-race-check.mjs','espionage-capacity-check.mjs','epoch-leader-synergy-check.mjs','research-estimate-parity-check.mjs','environment-summary-cache-check.mjs',
  'victory-notice-check.mjs','repeating-project-check.mjs','match-history-check.mjs','system-consistency-check.mjs','city-naming-check.mjs','environment-save-transaction-check.mjs',
  'spectator-motion-projection-check.mjs','spectator-projection-parity-check.mjs','spectator-motion-check.mjs','visual-append-transport-check.mjs',
  'release-asset-integrity-check.mjs','prepared-unit-atlas-check.mjs','release-save-smoke.mjs','veteran-formation-save-check.mjs','soak-engine-regressions-check.mjs',
])run(target);
run('release-assets.mjs',['--inventory']);
console.log('PASS clean-checkout release quick gate (no real binary asset hydration or native compilation)');
