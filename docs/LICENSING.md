# Licensing

Project-authored source code, documentation and assets are provided under [Apache License 2.0](../LICENSE), except where an individual file or its associated notice states otherwise. See the project [NOTICE](../NOTICE). Third-party materials retain their own licenses; the repository license does not replace those terms.

Apache-2.0 permits use, modification, redistribution and commercial reuse subject to its conditions. It includes an express contributor patent license for the claims described in Section 3. Redistribution must retain the required license and applicable notices, and modified files must carry notices of the changes. It does not require every derivative to publish its source. The license does not grant general rights to the project name or trademarks.

## Third-party materials

| Component | License and attribution location |
| --- | --- |
| Three.js | `web/vendor/three/LICENSE` |
| Walk cycle in `web/field-stride.js` | [CMU motion capture credit and usage terms](#walk-cycle) |
| Music and sound | `web/assets/audio/CREDITS.md` and referenced notices |
| Victory montages | [Image credits and permissions](../web/assets/chronicles/CREDITS.md), including archival photographs, documents, museum images and NASA/JPL-Caltech illustrations |
| Water texture | `web/assets/WATER-LICENSE.txt` |
| Model kits | License files within `web/assets/castle-kit-source/` and `web/assets/fantasy-town-source/` |
| Node.js | `tools/NODE-LICENSE.txt` |
| Electron and Chromium | `tools/electron/LICENSE`, `tools/electron/LICENSES.chromium.html` in the Windows distribution |
| Zig compiler | `tools/zig-windows-x86_64-0.13.0/LICENSE` in the Windows distribution |
| MCP SDK and transitive dependencies | License files in each installed package under `environment/mcp/node_modules/` |

Downloaded runtimes and dependency installations are included in the portable distribution and excluded from the source repository. Keep their original license and notice files when distributing them. Additional asset provenance is retained with the assets.

## Walk cycle

The walk cycle in [field-stride.js](../web/field-stride.js) uses [subject 35, trial 01](https://mocap.cs.cmu.edu/search.php?subjectnumber=35) from the Carnegie Mellon University Graphics Lab Motion Capture Database. The project team selected a single stride, smoothed nine motion channels, sampled them at 33 points and retargeted the motion to the game's character rigs.

The data used in this project was obtained from [mocap.cs.cmu.edu](https://mocap.cs.cmu.edu/). The database was created with funding from NSF EIA-0196217.

[CMU's usage terms](https://mocap.cs.cmu.edu/) allow inclusion in commercial products and prohibit direct resale of the data, including converted versions.

## Public source and local records

The public source includes the game implementation, native AI source, SDK, MCP/API adapters, reusable test and packaging scripts, and curated documentation. Historical test outputs, comparison results, model/agent reviews, private development notes, local client configuration, credentials, browser profiles and saved games remain local.

Older root-level feature and review documents are retained locally because they mix reusable explanations with session history. Current usage and rule documentation is maintained under `docs/`. Excluding private records does not withhold the implementation or prevent others from generating their own test results.

## Campaign effects and interface art

Sound sources and processing notes for the campaign, city, unit and milestone cues are listed in [the audio credits](../web/assets/audio/CREDITS.md).
The technology and civic plates, top toolbar and archive illustrations are shipped as optimized game assets. The production sheet is rendered from the project models by the offline production art script.
