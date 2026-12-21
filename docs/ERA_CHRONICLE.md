# Era chronicle and district changes

## Inspect a game

Open the score gauge in the bottom bar to see the chronicle, including while a choice is pending. The outer ring and long hand track turns in the current world age. The short hand advances one division per civilization era. The ledger compares the player's score with the next thresholds. The current effects and recorded moments flank the central dial on wide screens and move below it on narrow screens.

- Before Industrial, the lunar, terrestrial and solar reliefs spring out of the center, staggered by 130 ms. The sky fades in at 1.04 s. The reliefs then orbit once per 48 s while keeping their faces upright.
- From Industrial onward, five wheels turn at speeds based on their tooth counts. The train and balance settle after 2.25 s. The time hands remain tied to game progress.
- A snapshot updates the pointers and history without restarting the dial. The two original stereo cues respect mute and effect volume. Closing the chronicle or switching to the offer fades the current cue. To rebuild the Vorbis files and refresh the audio manifest, run `node scripts/build-era-sounds.mjs` with FFmpeg on PATH.
- Reduced motion skips the moving parts and the card deal. Gameplay, turn progress and audio preferences are independent of this setting.

## Dedication screen

Age changes present a separate hand of four arched cards over the desaturated game. The cards enter from the right at 110 ms intervals. Wide screens use a single row. Narrow screens use a two-by-two grid with sticky actions. Filled diamonds count selected cards. Dark, normal, golden and heroic hands use increasing brightness with crimson, bronze, gold and violet-gold trim. Choose Later to defer. The chronicle then offers a route back to the hand.

The nine existing WebP sheets under `web/assets/ui/eras/` each hold four paintings in reading order. A card defaults to its locked offer era and its `slot`, falling back to the offer position. A recurring illustration can set `artEra` and `slot` to refer to a different sheet, or `artFile` to reference an individual WebP in the same directory. Keep lettering and selection feedback in the DOM.

The second design review proposes 14 recurring positive subjects and 12 independent dark subjects. The two additional motifs are international diplomacy and a future ecological refuge. Use period-specific artifacts, scenes or archival compositions with one dominant hue and one accent. The proposed pool and its effects are still a separate design task. This UI change retains the current paintings, selection rules and save data.

Checking each proposed interval gives four positive and four dark candidates in all nine eras. Bind art by stable card key. The draft labels the international diplomacy card as 13 in the mechanics section and 9 in the art list, where 13 refers to automated warfare.

## Rules and saves

- `src/age-data.mjs` defines four themes per era, each with a normal, golden and dark variant. Heroic offers use three distinct golden choices. The choice action, three-turn timeout and automatic selection are shared with previous games.
- A normal dedication earns up to eight points. At six points a per-city yield starts for the rest of that age. A single event uses its highest matching award. Replaying an identity cannot pay it twice. The yield is derived from progress, so restoring a save cannot accumulate copies.
- Older keys and complete generation-two pending offers still work. A mixed offer is rejected during validation. IDs, tags, localized descriptions, displayed art slot and trigger keys are separate fields.
- The six new district variants use the base production order, district slot, tile rules, adjacency and upgrade prerequisites. A visible snapshot carries the variant ID. Fog uses the previous observation. A change of owner adopts the new owner's district rules. The 15% production discount applies only to the base district. Additional yields require an operating first building.
- Version-two leader games, including existing saves, use the updated balance and district definitions. Legacy leader rules keep their original behavior. Previously earned resources and completed buildings are retained.

| Leader | District | First operating building | Yield per city turn |
| --- | --- | --- | --- |
| Elizabeth | Royal Navy Dockyard | Lighthouse | +1 Production |
| Sejong | Seowon | Library | +1 Culture |
| Mansa Musa | Suguba | Market or its replacement | +1 Faith |
| Peter | Lavra | Shrine | +1 Culture |
| Pericles | Acropolis | Amphitheater or its replacement | +1 Culture |
| Tokugawa | Jokamachi | Workshop | +2 Gold |

England's later shipyard keeps its `royal_dockyard` save ID and its naval training bonuses. It is now displayed as the Royal Shipyard. Its district has the Royal Navy Dockyard name from placement. The near 3D view combines the existing upgrade model with an instanced landmark. At low zoom the base silhouette remains visible.

## Building audit

The district occupies level one. Campus, library, university and lab already form four steps. The nuclear lab and data center occupy the next display tier. Harbor, commercial hub, industrial zone and water park have four tiers. Theater now recognizes the archaeological museum alongside the other third-tier structures, with the broadcast center and media hub above them. The power plant display group includes hydroelectric power, which still requires the dam for construction.

The airport, holy site, diplomatic quarter and preserve have three tiers. The entertainment complex, government plaza and encampment have two display tiers. Single-purpose districts keep their own mechanics. The display groups do not add new dependencies or make parallel branches exclusive.

## Leader review

A design review with Gemini High flagged early flat yields, stacked purchasing advantages, free expansion benefits and stacked military bonuses. The current pass changes four leaders. A matched comparison of all 25 leaders used one-population capitals and then a controlled set of improvements and buildings. These measurements are economy checks. A multiplayer win-rate estimate requires side swaps, several maps and repeated matches.

| Leader | Change | Controlled observation |
| --- | --- | --- |
| Sejong | Capital Science +3 to +1. Campus Food +2 to +1. Campus Science +15% to +10% in both states. Active national Science +20% to +15%. | Initial Science 5.98 to 3.43 |
| Augustus | Settler production +20% to +10%. Peaceful production +12% to +6%. Original capital Culture +3 to +1. Free Monument retained. | Initial Culture 9.67 to 7.02 |
| Mansa Musa | Mine Gold +3 to +2. Funding discount 25% to 15%. Extra funded production +50% to +25%. | Four worked mines grant +8 Gold instead of +12 |
| Pachacuti | Hill Food +2 to +1. Active hill Production +2 to +1, retaining passive Production +1. | Four hills grant +4 Food and +8 Production while active, previously +8 and +12 |

Watch military stacking for Shaka, Alexander and Genghis, and test Elizabeth on naval maps. Include a mirrored spawn for each pairing. Keep the bot, difficulty, map seed and speed fixed when comparing builds.

## Reproduce

```sh
node scripts/chronicle-check.mjs
node scripts/age-system-check.mjs
node scripts/age-frontier-check.mjs
node scripts/leader-rework-check.mjs
node scripts/ages2-ui-check.cjs
node scripts/age-frontier-ui-check.mjs --2d
node scripts/field-audio-check.mjs
node scripts/release-quick.mjs
```

The browser checks use disposable worlds and need the project's browser runtime. Screenshots are under `output/playwright/ages2/`. The release quick check reads the committed LFS inventory. It does not build or publish a desktop package.
