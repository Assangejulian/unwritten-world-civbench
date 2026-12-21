# R5.2 character review

[Open all 51 comparisons](../../output/figures-r52/index.html) · [52-page gallery](../../output/figures-r52/CivBench_R52_51-light.pdf) · [Changes and role links](../../output/figures-r52/R52_SUMMARY.md) · [QA](../../output/figures-r52/verified.json)

R4 remains installed. The R5.1 assets in `output/figures-r5` are the read-only comparison set. Before changing the pipeline, we saved its scripts in `output/figures-r52/source51` and recorded the R5.1 output hashes in `output/figures-r52/baseline51.json`. Keep both baselines for later checks. The R5.2 authoring and export scripts now target `output/figures-r52`. The historical instructions under the R5.1 heading below describe the old snapshot.

## Reproduce R5.2

Run in the private repository with Blender 4.5.17 and a Python environment containing NumPy, Pillow, ReportLab and pypdf. The existing project browser runtime supplies Chromium. Use a single Blender thread for every export and re-export. Multi-threaded tessellation can produce different tangent bytes. Rebuilding replaces the selected R5.2 output files. Save any hand edits first.

```powershell
$code = 'art-source/figures-r5'
$blender = 'blender'
$python = Join-Path $HOME '.cache/codex-runtimes/codex-primary-runtime/dependencies/python/python.exe'
$env:HCX_R5_ROOT = 'output/figures-r52'
$env:OMP_NUM_THREADS = '1'
$env:OPENBLAS_NUM_THREADS = '1'
$qa = "$env:HCX_R5_ROOT/regression"

function Invoke-CivBench52Blender([string]$script, [string[]]$options) {
    & $blender -b --factory-startup --disable-autoexec -t 1 --python-exit-code 1 -P "$code/$script.py" -- @options
    if ($LASTEXITCODE) { throw "$script failed" }
}

function Invoke-CivBench52Check([string]$module, [string]$option) {
    $label = [IO.Path]::GetFileNameWithoutExtension($module)
    if ($option) { $label += '-' + $option.TrimStart('-') }
    $env:HCX_CHECK_OUTPUT = "$qa/$label"
    New-Item -ItemType Directory -Force $env:HCX_CHECK_OUTPUT | Out-Null
    if ($option) { node $module $option *> "$qa/$label.log" }
    else { node $module *> "$qa/$label.log" }
    $status = $LASTEXITCODE
    $status | Set-Content "$qa/$label.exit"
    if ($status) { throw "$label failed" }
}

# Choose a batch, or use 0..6 for the full set. The pilot uses batch number zero.
foreach ($number in 0..6) {
    $batch = "--batch$number"
    $selection = @()
    if ($number) { $selection += $batch }
    Invoke-CivBench52Blender 'refit' @($batch)
    Invoke-CivBench52Blender 'assemble' $selection
    Invoke-CivBench52Blender 'assemble' ($selection + '--verify-masters')
    if ($number -lt 3) {
        $script = @('contacts','batch_contacts','second_contacts')[$number]
        Invoke-CivBench52Blender $script @()
    } else { Invoke-CivBench52Blender 'late_contacts' $selection }
    $mode = if ($number) { $batch } else { '--pilot' }
    foreach ($name in 'figure-motion-check','figure-map-check') {
        Invoke-CivBench52Check "scripts/$name.mjs" $mode
    }
    Invoke-CivBench52Check "$code/late_review.mjs" $batch
    Invoke-CivBench52Check "$code/late_boards.mjs" $batch
}
foreach ($name in 'figure-motion-check','figure-map-check','unit-gallery-check','renderer-mode-check','miniature-combat-check','figure-rig-check') {
    Invoke-CivBench52Check "scripts/$name.mjs" ''
}
& $python -B -X utf8 "$code/audit52.py"
if ($LASTEXITCODE) { throw 'Asset audit failed' }
node "$code/late_print.mjs"
if ($LASTEXITCODE) { throw 'Print cache failed' }
& $python -B -X utf8 "$code/late_book.py" --light
if ($LASTEXITCODE) { throw 'Review PDF failed' }
```

`refit.py` opens the matching R5.1 form, rebuilds the expression and proportions in Blender, and saves the new form under R5.2. For a single subject, use its ID with `refit.py` and `assemble.py`. For a manually painted packed master, skip the rebuild and use `assemble.py <id> --from-baked` followed by `assemble.py <id> --verify-masters`. Regenerate contacts, captures and reports after changes. `audit52.py` reads the 102 GLBs and the exported WebP channels, checks the 34 command receipts, matched cameras, Blender masters, protected content and R5.1 hashes. The motion directory is empty, so animated clearance remains open.

---

# R5.1 character pilot

The private workspace holds the three stage 0 pilots and all six batches. The 51 staged characters include an independent camera operator for the press crew. R4 is still the default roster. [Open the stage 0 comparison](../../output/figures-r5/index.html) or [read the stage 0 measurements](../../output/figures-r5/report.json).

## Phase 1, Batches 3 through 6

[Compact review book](../../output/figures-r5/review36/CivBench_R51_Batch3-6-light.pdf) · [Print edition](../../output/figures-r5/review36/CivBench_R51_Batch3-6.pdf) · [Verification record](../../output/figures-r5/review36/verified.json)

| Batch | Visual comparison | Characters | Source |
|---|---|---:|---|
| 3 | [Armoured formations](../../output/figures-r5/batch3/index.html) | 10 | legion3.py |
| 4 | [Ranged formations and monk](../../output/figures-r5/batch4/index.html) | 6 | ranged.py |
| 5 | [Religious figures and surgeon](../../output/figures-r5/batch5/index.html) | 6 | ceremony.py |
| 6 | [Great people](../../output/figures-r5/batch6/index.html) | 8 | ceremony.py |

The staging root is `output/figures-r5`. Each batch keeps its own `forms`, fitted `blend`, packed `baked`, runtime `gallery` and `field`, plus `report.json`. The face settings in `faces3.py` drive the individual MPFB shape keys, expressions, hair and facial hair. Body, fitted and packed projects are distinct. Copy edited files before regenerating the corresponding stages. For manual texture or geometry edits in the packed scene, run `assemble.py <role> --from-baked` and check the new export separately.

Use the variables and Blender function in the build section below. The following example rebuilds one batch from existing forms, using the preflight records in `review36`. Change the number to select another batch. To regenerate body forms first, pass the individual IDs in MOCAP_LIST.md to `body.py`. If a new external mesh is present, inspect its fit and socket attachments before publication.

```powershell
$number = 4
$flag = "--batch$number"
$target = "$out/batch$number"
Invoke-CivBenchFigureBlender 'assemble.py' @($flag)
Invoke-CivBenchFigureBlender 'late_contacts.py' @($flag)
Invoke-CivBenchFigureBlender 'assemble.py' @($flag,'--verify-masters')
node "$code/late_review.mjs" $flag *> "$target/render.log"
$LASTEXITCODE | Set-Content "$target/render.exit"
if ($LASTEXITCODE) { throw 'Inspect render.log' }
$originalCheckOutput = $env:HCX_CHECK_OUTPUT
$originalPilotRoot = $env:HCX_R5_ROOT
try {
    $env:HCX_R5_ROOT = $out
    foreach ($spec in @('figure-rig-check','figure-motion-check','figure-map-check','unit-gallery-check',
            'miniature-combat-check','renderer-mode-check','figure-motion-check --pilot','figure-map-check --pilot',
            'figure-motion-check --batch1','figure-map-check --batch1','figure-motion-check --batch2',
            'figure-map-check --batch2',"figure-motion-check $flag","figure-map-check $flag")) {
        $label = $spec.Replace(' --','-')
        $qa = if ($spec.EndsWith($flag)) { "$target/regression" } else { "$out/review36/regression" }
        New-Item -ItemType Directory -Force -Path $qa | Out-Null
        $env:HCX_CHECK_OUTPUT = if ($spec.EndsWith($flag)) { $qa } else { "$qa/$label" }
        $nodeArgs = $spec.Split(' ')
        $nodeArgs[0] = "scripts/$($nodeArgs[0]).mjs"
        node @nodeArgs *> "$qa/$label.log"
        $LASTEXITCODE | Set-Content "$qa/$label.exit"
        if ($LASTEXITCODE) { throw "$label failed" }
    }
} finally {
    $env:HCX_CHECK_OUTPUT = $originalCheckOutput
    $env:HCX_R5_ROOT = $originalPilotRoot
}
& $python -B "$code/late_report.py" $flag *> "$target/report.log"
$LASTEXITCODE | Set-Content "$target/report.exit"
if ($LASTEXITCODE) { throw 'Inspect report.json' }
node "$code/late_boards.mjs" $flag *> "$target/boards.log"
$LASTEXITCODE | Set-Content "$target/boards.exit"
if ($LASTEXITCODE) { throw 'Inspect boards.log' }
```

Once all four batches have current reports and captures, print and verify them locally. The compact edition renders the photos at print size while preserving text and links. Printing uses ReportLab, Microsoft YaHei, Pillow and pypdf.

```powershell
& $python -B "$code/late_book.py"
node "$code/late_print.mjs"
& $python -B "$code/late_book.py" --light
& $python -B "$code/late_verify.py"
```

The contact audit tests the final packed meshes at rest and records null for absent surfaces. It checks hand equipment against fingers, head, clothing, exposed limbs and the other held item. Five eye directions sample occlusion. Those results cannot establish clearance of all armour linings, hair, cloak seams or moving limbs. The captured-action checks remain pending until real motion clips exist.

## Phase 1, Batch 2

[Review the eight characters](../../output/figures-r5/batch2/index.html), [compare their portraits](../../output/figures-r5/batch2/compare/portraits.jpg) or [inspect the decoded exports](../../output/figures-r5/batch2/report.json). The review and checks use local assets with the existing `?figures=r5-pilot` preview. No production asset installation is required.

- `faces2.py` tailors each MPFB form. The sources in `batch2/forms` retain the MPFB shape keys and Rigify controls.
- `trades.py` fits the pick and spade. `trail.py` builds the travelling clothes and dispatch equipment. `hidework.py` adds the slings, Andean weaving, hide panels, shield and spear.
- Fitted rigs live in `batch2/blend/<tier>`. Packed projects in `batch2/baked/<tier>` reproduce the GLBs. Keep manual edits before regenerating a project. Skip the body loop to retain the existing forms. Use `assemble.py <role> --from-baked` to export an edited packed master.
- `second_contacts.py` checks selected triangle pairs in the final Blender meshes. Tool and finger vertex distances measure opposite directions. The additional surface samples give an upper bound on the closest spacing along each grip. A null value marks an absent surface. Static contacts do not predict contacts during motion.

Use the PowerShell variables and Blender helper from the build section below. Keep `protected.json` and `previous.json` from the preflight. Capture new preflight hashes only when starting a fresh batch.

```powershell
$batch = "$out/batch2"
$roles = Select-String -LiteralPath "$code/MOCAP_LIST.md" -Pattern '^\| 2 \| `(\w+)`' |
    ForEach-Object { $_.Matches[0].Groups[1].Value }
foreach ($role in $roles) {
    Invoke-CivBenchFigureBlender 'body.py' @($role)
}
Invoke-CivBenchFigureBlender 'assemble.py' @('--batch2')
Invoke-CivBenchFigureBlender 'assemble.py' @('--batch2','--verify-masters')
Invoke-CivBenchFigureBlender 'second_contacts.py' @()
node "$code/second_review.mjs"
if ($LASTEXITCODE) { throw 'Batch 2 renders failed' }
$qa = "$batch/regression"
New-Item -ItemType Directory -Path $qa -Force | Out-Null
$originalCheckOutput = $env:HCX_CHECK_OUTPUT
$originalPilotRoot = $env:HCX_R5_ROOT
try {
    $env:HCX_R5_ROOT = $out
    foreach ($spec in @('figure-motion-check','figure-map-check','unit-gallery-check','renderer-mode-check',
                        'miniature-combat-check','figure-rig-check','figure-motion-check --pilot',
                        'figure-map-check --pilot','figure-motion-check --batch1','figure-map-check --batch1',
                        'figure-motion-check --batch2','figure-map-check --batch2')) {
        $label = $spec.Replace(' --','-')
        $env:HCX_CHECK_OUTPUT = if ($spec.EndsWith('--batch2')) { $qa } else { "$qa/$label" }
        $nodeArgs = $spec.Split(' ')
        $nodeArgs[0] = "scripts/$($nodeArgs[0]).mjs"
        node @nodeArgs *> "$qa/$label.log"
        $LASTEXITCODE | Set-Content "$qa/$label.exit"
        if ($LASTEXITCODE) { throw "$label failed" }
    }
} finally {
    $env:HCX_CHECK_OUTPUT = $originalCheckOutput
    $env:HCX_R5_ROOT = $originalPilotRoot
}
& $python -B "$code/second_report.py"
if ($LASTEXITCODE) { throw 'Inspect Batch 2 report.json before review' }
node "$code/second_boards.mjs"
```

## Phase 1, Batch 1

[Review the ten characters](../../output/figures-r5/batch1/index.html) or [inspect the measured exports](../../output/figures-r5/batch1/report.json). All Batch 1 artifacts live under `output/figures-r5/batch1`. The normal game still loads the R4 roster. Tests opt in with `?figures=r5-pilot` and mount local GLBs with `mountPilot`.

Each logical interview unit owns two independent right-handed rigs. The reporter and camera operator follow a single world-space selection. Each samples its own ground elevation. The operator is a companion and has no separate engine unit type. In the gallery a double click zooms the group, or a single member when space is limited. The operator has no individual turnaround. Its art reference is the man at the left of the original pair.

The MPFB source forms, fitted Blender objects and texture-packed Blender masters are under `forms`, `blend/<tier>` and `baked/<tier>`. Keep manual edits in the corresponding Blender project. `--from-baked` only republishes that saved master. A full assembly regenerates both fitted and baked projects. The height scale is uniform and positive. The camera uses the right socket and its lens marks `tip_R`. The four `robe_*` joints on each long coat blend below the belt. Motion stays pending until real source takes are available.

To rebuild this batch alone, use the path variables and Blender function in the build section below. Skip the body loop to retain edited source forms. Keep the preflight hashes in `protected.json` and `previous.json` from before the work began.

```powershell
$batch = "$out/batch1"
$roles = Select-String -LiteralPath "$code/MOCAP_LIST.md" -Pattern '^\| 1 \| `(\w+)`' |
    ForEach-Object { $_.Matches[0].Groups[1].Value }
foreach ($role in $roles) {
    Invoke-CivBenchFigureBlender 'body.py' @($role)
}
Invoke-CivBenchFigureBlender 'assemble.py' @('--batch1')
Invoke-CivBenchFigureBlender 'assemble.py' @('--batch1','--verify-masters')
Invoke-CivBenchFigureBlender 'batch_contacts.py' @()
node "$code/batch_review.mjs"
$qa = "$batch/regression"
New-Item -ItemType Directory -Path $qa -Force | Out-Null
$originalCheckOutput = $env:HCX_CHECK_OUTPUT
$originalPilotRoot = $env:HCX_R5_ROOT
try {
    $env:HCX_R5_ROOT = $out
    foreach ($spec in @('figure-motion-check','figure-map-check','unit-gallery-check','renderer-mode-check',
                        'miniature-combat-check','figure-rig-check','figure-motion-check --pilot',
                        'figure-map-check --pilot','figure-motion-check --batch1','figure-map-check --batch1')) {
        $label = $spec.Replace(' --','-')
        $env:HCX_CHECK_OUTPUT = "$qa/$label"
        $nodeArgs = $spec.Split(' ')
        $nodeArgs[0] = "scripts/$($nodeArgs[0]).mjs"
        node @nodeArgs *> "$qa/$label.log"
        $LASTEXITCODE | Set-Content "$qa/$label.exit"
        if ($LASTEXITCODE) { throw "$label failed" }
    }
} finally {
    $env:HCX_CHECK_OUTPUT = $originalCheckOutput
    $env:HCX_R5_ROOT = $originalPilotRoot
}
& $python "$code/batch_report.py"
if ($LASTEXITCODE) { throw 'Inspect report.json before accepting the batch' }
node "$code/batch_boards.mjs"
```

The raw views in `review` use the game loader and a fixed orthographic studio. The map shots use MapRenderer with the same projection, time, daylight and zoom for both generations. Both member pages reuse the same interview map shot. The packed contact checks identify intersecting triangles, including normal garment overlaps. Camera occlusion is measured at eye, nose, mouth and chin targets. Inspect the close views as well. Dynamic contacts still require real takes.

## Phase 1, stage 0

All generated paths below are relative to `output/figures-r5/`. The earlier `output/figures-r5-pilot/` remains available for matched R5.0 views. The capture plan covers 51 roles. Authoring, export and inspection remain limited to three pilots until the user approves the next batch. The press crew is unchanged.

The common fitting pass calls `infantry.py`, `samurai.py` or `roman.py` after the shared uniform and gear. Preserve the names of any source pieces used by `contacts.py`. `PatternID` is a Blender-only face attribute that tracks the original pattern after reduction. Close-fitting hems, wraps and splints have dedicated LOD geometry. The audit compares named triangle pairs on the full fitting and the reduced master. The shin check adds outside-in and inside-out rays over a full revolution.

`surface.py` weights the projection by pattern, then restores all rig-space positions before baking. Blender Cycles traces local AO rays on the merged rest geometry at 0.18 m. Contact shadows use 34% modulation on the linear base colour. Curvature, hide, grain, twill and dust vary in fitted body coordinates. The glTF material uses one UV set, base colour, normal and a single texture shared by occlusion, roughness and metallic channels. The exported images use WebP quality 86. The audit decodes the embedded bytes and reports channel statistics and UV centroid samples. Gallery files are limited to 2,500,000 bytes.

## Source and inputs

- `forms/<id>.blend` keeps the original MPFB.Source, garment fitting surface, embedded art references, fitted head and full Rigify rig. The form generator uses the local MPFB 2.0.18 add-on in `output/figures-r4/tools/addons`.
- `blend/<tier>/<id>.blend` is the editable assembly in metres, with a separate deform tree, registered grips, cloth patterns, props and original fitting data. Change upstream pattern generators to reproduce the assembly from the form. Inspect the named source pieces before reducing geometry.
- `baked/<tier>/<id>.blend` is the packed render master. It contains the deform skeleton, game unit conversion, UV skin and three textures. The exporter reopens this document to write GLB. Preserve manual edits here before running a fresh full build. Use `--from-baked` to export a hand-edited packed master directly.
- `external_meshes/<id>.glb` takes precedence over the built-in uniform. Supply a humanoid A-pose compatible with the MPFB form, facing forward (+Z glTF), in a neutral stance, without an extra weapon or helmet. A sibling JSON accepts `{"mode":"garment"}` for a separate costume, or `full` by default. See `external.py` for scale, yaw, offset, clearance and optional fill pieces. Transfer uses barycentric binding and samples base colour onto vertices. Sparse topology and fine external textures require review. The previous two isolated input fixtures live in `output/figures-r5-pilot/external-audit`.
- [Capture pickup list](MOCAP_LIST.md) defines the eight family folders and seven filenames. Use one real take per clip. Missing sources stay pending. Only the selected pilots enter the experimental paths. Real map and gallery smoke tests mount `/__figures-r5/` inside Playwright. The normal game keeps its own asset root.

## Build from the private repository root

Use PowerShell, Blender 4.5.17 LTS and Python with NumPy and Pillow. Keep the Blender export single-threaded to avoid rounding differences when rebuilding tangents. A complete build replaces local generated pilot files. Back up manually edited masters before rebuilding.

```powershell
$blender = 'blender'
$python = Join-Path $HOME '.cache\codex-runtimes\codex-primary-runtime\dependencies\python\python.exe'
$code = 'art-source/figures-r5'
$out = 'output/figures-r5'
function Invoke-CivBenchFigureBlender([string]$script, [string[]]$options) {
    & $blender -b --factory-startup --disable-autoexec -t 1 --python-exit-code 1 -P "$code/$script" -- @options
    if ($LASTEXITCODE) { throw "$script failed" }
}

foreach ($unit in @('infantry','hatamoto_samurai','roman_legion')) {
    Invoke-CivBenchFigureBlender 'body.py' @($unit)
}
Invoke-CivBenchFigureBlender 'assemble.py' @()
Invoke-CivBenchFigureBlender 'assemble.py' @('--verify-masters')
Invoke-CivBenchFigureBlender 'contacts.py' @()
& $python "$code/legacy.py"
```

For a partial assembly, append the pilot ID and optionally `--tier field` to the assembly options. Use `--study` for raw static fit renders. To pick up edits to a packed model only, use `Invoke-CivBenchFigureBlender 'assemble.py' @('infantry','--tier','gallery','--from-baked')`. The source section measurements refer to the fitted clothing before reduction. Re-measure after manual geometry changes.

## Validate and capture

```powershell
$qa = "$out/regression"
New-Item -ItemType Directory -Force -Path $qa | Out-Null
$previous = $env:HCX_CHECK_OUTPUT
try {
    foreach ($spec in @('figure-motion-check','figure-map-check','unit-gallery-check','renderer-mode-check','miniature-combat-check','figure-rig-check','figure-motion-check --pilot','figure-map-check --pilot')) {
        $label = $spec.Replace(' --pilot','-pilot')
        $env:HCX_CHECK_OUTPUT = "$qa/$label"
        $command = $spec.Split(' ')
        $command[0] = "scripts/$($command[0]).mjs"
        node @command *> "$qa/$label.log"
        $status = $LASTEXITCODE
        $status | Set-Content "$qa/$label.exit"
        if ($status) { throw "$label failed" }
    }
} finally { $env:HCX_CHECK_OUTPUT = $previous }
node "$code/review.mjs"
& $python "$code/report.py"
node "$code/boards.mjs"
```

The offline sheet shows R4 idle at phase zero and both R5.0 and R5.1 in fitted rest until motion arrives. Use the arrow keys to switch views or click a picture for a closer look. Figures share one orthographic camera per view, a fixed light rig, and matching in-engine map projection and daylight. Map detail and gallery detail are distinct captures. File `camera.json` records the actual map matrices.

The report audits the final GLBs, including UV layers, texture dimensions, hierarchy, events, normals, triangle counts and skin weights. Source measurements use named patterns for R5 and estimated garment sections for R4. The contact script uses named Blender surfaces in the fitted pose. It cannot certify arbitrary intersections or dynamic clearance. Archive the existing preflight hashes as a receipt of the original protected state. A future legitimate save or source edit will change those hashes.

## Motion review

The eight-family retargeter accepts actual FBX or animated GLB takes. It maps local joint rotations, fits a constrained support hand, transfers twist, separates the pelvis and torso layers and estimates weapon events. Check `metadata.motion` in the report for missing takes, warnings and contact provenance. Verify onset, release or impact against each take. Inspect the attack in eight evenly spaced frames with the detected contact identified. Record idle, move, attack and a complete death only after the real animations exist. Keep expansion to remaining units behind human review.
