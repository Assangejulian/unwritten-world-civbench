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
| Local challenge portraits | [AI character artwork credits and terms](#local-challenge-portraits) |
| Water texture | `web/assets/WATER-LICENSE.txt` |
| Model kits | License files within `web/assets/castle-kit-source/` and `web/assets/fantasy-town-source/` |
| Node.js | `tools/NODE-LICENSE.txt` |
| Electron and Chromium | `tools/electron/LICENSE`, `tools/electron/LICENSES.chromium.html` in the Windows distribution |
| Zig compiler | `tools/zig-windows-x86_64-0.13.0/LICENSE` in the Windows distribution |
| MCP SDK and transitive dependencies | License files in each installed package under `environment/mcp/node_modules/` |

Downloaded runtimes and dependency installations are included in the portable distribution and excluded from the source repository. Keep their original license and notice files when distributing them. Additional asset provenance is retained with the assets.

## Local challenge portraits

[The eight portraits](../web/assets/ui/opponent-portraits.webp) use the expression panels in [lmy414/ai-chan-sheets](https://github.com/lmy414/ai-chan-sheets/tree/d3deef0e49c92baa20d59ef937f6f2d09b413e66). The atlas contains square, resized selections from those panels, packed as WebP. No models or model providers are affiliated with these illustrations.

- [ZipZipPipe](https://space.bilibili.com/4168597) provided the reference designs for Claude (11, serious and smiling), Gemini (10), Grok (09), GPT (02), DeepSeek (03) and Kimi (06).
- DeepSeek also credits 上善无形 for the original character 溟月 and ZipZipPipe for the whale interpretation. See the [artist’s credit](https://www.bilibili.com/video/BV1bARXBYEZz/).
- Muse (19, original outfit) credits 识知不失智 on the [source page](https://xn--pssy23gqgbz2d718b.com/works/other202611130007.html). This noncommercial preview retains the existing portrait. The source page lists no explicit license for the underlying character design. No additional rights to the design are granted here.

Expression sheets © 2026 lmy414. The completed expression artwork and this atlas adaptation use [CC BY-NC-SA 4.0](https://creativecommons.org/licenses/by-nc-sa/4.0/). Retain attribution, use noncommercially and share adaptations under the same terms. The atlas is excluded from the project's Apache-2.0 grant. Each underlying design retains its own terms. See the collection's [license](https://github.com/lmy414/ai-chan-sheets/blob/d3deef0e49c92baa20d59ef937f6f2d09b413e66/LICENSE) and [per-design notes](https://github.com/lmy414/ai-chan-sheets/blob/d3deef0e49c92baa20d59ef937f6f2d09b413e66/版权与授权.md).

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
