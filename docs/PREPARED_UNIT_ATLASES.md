# Prepared unit art in the Windows preview

At packaging time the Windows packager checks the complete painted unit catalogue
against the bundled Electron renderer. It uses the normal loader to produce the
existing 128×128 frames, then checks for exact decoded RGBA and frame metadata
after PNG packing. Only independent sheets whose atlas plus manifest contribution
is smaller are replaced in the staged preview. The editable art is never removed
from the repository. Non-equivalent, renderer-dependent, shared or larger candidates keep the
original loading path; the normal release integrity gate still rejects missing
or changed release assets.

This does not preload every unit at game launch. Existing eager units are loaded
as usual when the map renderer initializes; lazy units still load when needed.
Separate legacy casualty sheets still load only on demand. Prepared frames use
the existing bounded frame cache and are still drawn every time the scene needs
them. Packaging removes the runtime crop, normalization and rescale work for
converted units; it does not remove frame drawing, image decoding or all memory
use. Development continues to use the original assets.

The generator emits a JSON summary of conversions, rejections and bytes. When
updating art, edit the originals and rebuild; do not edit generated manifests.
For a local check after hydrating Git LFS, use a fresh output directory:

```powershell
$out = Join-Path $env:TEMP ("civbench-atlas-review-" + [guid]::NewGuid())
node scripts/bake-painted-unit-atlases.cjs --electron tools/electron/electron.exe --output $out
node scripts/prepared-unit-atlas-check.mjs
```

The generator also accepts `--chromium <exe>` for development verification. It
is not a substitute for tests against the packaged Windows Electron application.
