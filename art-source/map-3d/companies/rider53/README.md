# Stage 14 mounted units

Run from the private repository root. This build reads local MPFB forms under `output/figures-r53/{,batch*/}forms` and the original painted frame registration in `art-source/map-3d/companies/paintings.json`. It uses Blender 4.5.17, the existing offline company authoring modules, the game renderer, Node and the same local browser runtime as the studio checks.

```powershell
$src='art-source/map-3d/companies/rider53'
$env:RIDER_OUTPUT=Join-Path $PWD 'output/figures-r53/stage14/riders'
& 'blender' --background --factory-startup --offline-mode -t 2 --python-exit-code 1 -P "$src/build.py" --
node "$src/motion.mjs" > "$env:RIDER_OUTPUT/verified-motion.log"
node "$src/interference.mjs" > "$env:RIDER_OUTPUT/verified-surface.log"
node "$src/preview.mjs" > "$env:RIDER_OUTPUT/plates.log"
node "$src/report.mjs"
```

Pass one or more rider IDs after the Blender delimiter or after a test script to select a subset. The final report expects all 13 units. To keep manual edits, choose a fresh output folder before rebuilding. Each editable Blender project contains the full detail armature and painted mesh. The field level is separately generated. Install `gallery/<id>.glb` at `web/assets/companies/<id>.glb`, and `field/<id>.glb` below its `field` subfolder. Merge `roster.json` into the company catalogue including the new horseman. Preserve the existing horseman fallback.

The original 12 company rigs and a new light horseman use mounted animation in `web/company-riding.js`. Poll and orbit bones drive ear flicks and blink. The mounted route retains the existing skin, vertex AO and packed alloy interface. The face fittings adapt 13 local R5.3 neutral forms. These assets use no new motion capture or imported third-party mesh. The 2D frame is the primary visual source. The additional side and rear views are inspection renders.

The motion wrapper redirects the company's existing parser to the staging gallery and loads its catalogue in memory. The triangle test samples 12 poses from six actions on each facing and both levels, with two-influence skinning. It checks non-adjacent pairs of limbs, held items, standard, chest, mount and head. It excludes intended grip and seat contact, adjacent surfaces, reins, cape and tail from intersection pairs. The game test separately checks rein axes and endpoints. Coplanar overlap and frames between samples remain visual review items. Individual plates show the art, three-quarter view, face, side, back, attack, moving field level and alternate face view. The group plate omits the last close-up.
