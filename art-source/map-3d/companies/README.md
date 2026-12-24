# Companies

The company catalogue has 111 rigs: 100 unit types (including horseman), nine Great Person appearances and two transport hulls. Each has a close and a field GLB, for 222 files. The ten original articulated actors in `web/civilian-motion.js` overlap this catalogue and the separate figure gallery. The renderer uses the same unit IDs as the game and saves no model state.

## Crew and shipboard portraits

The game loads complete R5.3 characters from `web/assets/figures` before considering the older company skins. Riders and vehicle crews instead fit MPFB faces to their existing articulated rigs. The Rigify landmarks drive facial alignment. This preserves seated poses, paired weapon grips and reins. Inspect `asset.extras.mpfbForms` for the form assigned to each head joint and `asset.extras.mpfbDeckHands` for the close shipboard counts. Distant ships retain the cheaper bench geometry.

To rebuild these meshes, set `HCX_FORM_ROOT` to the R5.3 Blender source directory containing `forms/*.blend` or `batch1/forms/*.blend` through `batch6/forms/*.blend`. It defaults to `output/figures-r53`. The authoring files are not required to play. Use the company build below for crews. For the procedural caravan and galley, export the three shared portraits separately into a draft folder, then install the reviewed GLBs in `web/assets/figures/guide`.

```powershell
$env:COMPANY_OUTPUT = Join-Path $PWD 'output/guide-draft'
blender --background --factory-startup --offline-mode --python-exit-code 1 -P art-source/map-3d/companies/guide.py
Remove-Item Env:COMPANY_OUTPUT
node scripts/crew-portraits-check.mjs
```

## Build

Run these examples in PowerShell from the repository root with Blender 4.5 on PATH. Review a subset outside the installed assets first.

```powershell
$env:COMPANY_OUTPUT = Join-Path $PWD 'output/companies-draft'
blender --background --factory-startup --offline-mode --python-exit-code 1 -P art-source/map-3d/companies/build.py -- herbalist hatamoto_samurai frigate
Remove-Item Env:COMPANY_OUTPUT
```

A full build writes the source scene, statistics, both GLB levels and the client catalogue. It replaces the generated files. A partial build writes a partial roster. Always set `COMPANY_OUTPUT` when selecting keys and unset it for a full installation. Keep manual sculpt edits in a separate copy of the scene.

```powershell
blender --background --factory-startup --offline-mode --python-exit-code 1 -P art-source/map-3d/companies/build.py --
node art-source/map-3d/preview.mjs 43976
```

The local studio exposes the actor by hash, e.g. `/#hatamoto_samurai`, and the railway scene at `/#railway`. The game also opens the inspector from the unit name. Drag to turn, use the wheel to zoom, double-click to frame a portrait, and press Escape to close. Space or Enter activates the focused button. Reduced motion starts paused.

- `roster.py` defines keys, palettes, costume cuts, silhouettes and prop families. Author geometry in `people.py`, `mounts.py`, `machines.py`, `passage.py` and `finish.py`.
- `portrait.py` builds the eye sockets, cheeks, jaw, eyelids and hair. `hands.py` joins the arm sections and builds curled or extended fingers. `tailor.py` adjusts the rest joints and vertices together and weights the lower part of the costume toward the legs. `regalia.py` adds costume and anatomical detail. `coursers.py` shapes the horse.
- `automata.py` builds the articulated giant and the additional shell on autonomous infantry. The packed finish value 201 marks luminous glass. The game applies this in the shader.
- Use `http://127.0.0.1:43976/?compare=1#builder` with the local studio to compare the painted pose with the model. The first-pose cameras live in `web/company-views.js`. Only the close rigs carry the eyelid and free finger bones. Both levels keep the same main joints and rest transforms. The catalog bone count describes the full mesh.
- `atelier.py` converts Y-up geometry into Blender coordinates, calculates occlusion and splits sharp normals on export. The two packed channels of `_ALLOY` store metallic response and surface class. `web/company-finish.js` shades these in bind space to keep weave and wear attached to the moving character. The map passes its sky state for changing daylight and weather.
- `web/figure-ground.js` supplies the shadow receiver for the game gallery and the model studio. A double click in the game gallery frames the head when the rig has a head joint.
- `web/company-models.js` owns asynchronous loading, separate skeletons, motion and placement. Map companions share a gameplay pick. The gallery uses the full mesh. Animation is evaluated in the client. The GLBs carry bind poses and rigs without baked action clips.
- `web/patrol-detail.js` reduces geometry on the original actors without welding across bones. Lower-detail actors still have a skeleton. If a company GLB fails, the model renderer tries the other detail level, then the original actor where available. Keep badges selectable even without a mesh. The separate painted renderer does not require these GLBs.
- Railway scenery, farms and mines use the Riverlands pipeline. A public checkout can use the inventory in `web/riverlands-catalog.js` when the private authoring CSV is absent. For a selected rebuild, run the following in the same shell.

```powershell
$env:RIVERLANDS_REVIEW = Join-Path $PWD 'output/rail-review'
New-Item -ItemType Directory -Path $env:RIVERLANDS_REVIEW -Force | Out-Null
blender --background --factory-startup --offline-mode --python-exit-code 1 -P art-source/map-3d/riverlands/build.py -- 36 37 267 268
node scripts/riverlands-sheet.mjs --draft
Remove-Item Env:RIVERLANDS_REVIEW
```

That rebuild only emits the four GLBs. A full Riverlands build also regenerates its aggregate scene.

## Motion credit

The walking cycle derives from the [Carnegie Mellon University Graphics Lab Motion Capture Database](https://mocap.cs.cmu.edu/), funded by NSF EIA-0196217. [Subject 35, trial 01](https://mocap.cs.cmu.edu/search.php?subjectnumber=35) is used under the [CMU database terms](https://mocap.cs.cmu.edu/faqs.php). The authors of this project selected a loop, smoothed the channels and retargeted the motion to these stylized rigs.

The checked-in track is sufficient to play and build offline. To reproduce it, supply a local copy of [35_01.amc](https://mocap.cs.cmu.edu/subjects/35/35_01.amc) to `node art-source/map-3d/companies/walk.mjs <path-to-amc>`. The converter checks the source SHA-256, samples 33 time points across the stride from nine channels and writes `web/field-stride.js`. The client blends walking with posture, foot contact and held objects. Mounted, mechanical and other action poses use procedural motion.

## Checks

Run `node scripts/company-motion-check.mjs` to sample the articulated human and mechanical rigs without a browser. To inspect a draft, set `COMPANY_OUTPUT` and pass its unit keys as arguments. Each rig is sampled at 41 points across six actions. The check compares shared joints across detail levels, verifies normalized weights, and measures pose continuity, two-hand contact and approximate head and chest clearance. The clearance probes cover the central volumes and held vertices. Review moving sleeves, loose hems, hands and accessories visually as well.

Run the installed checks from PowerShell. Browser tests use loopback static servers on ephemeral ports. The tests do not start the match server. Set `HCX_CHECK_OUTPUT` to a separate directory for each run to retain images.

```powershell
foreach ($case in 'company-scene','company-studio','company-map','company-radiance','unit-gallery',
                  'civilian-motion','wayfarers','miniature-combat','unit-ground-shadow','railway','railway-view') {
  node "scripts/${case}-check.mjs"
  if ($LASTEXITCODE) { throw $case }
}
```
