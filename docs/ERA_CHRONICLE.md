# Era chronicle and district changes

## Inspect a game

Open the score gauge in the bottom bar to see the chronicle, including while a choice is pending. The outer ring and long hand track turns in the current world age. The short hand advances one division per civilization era. The ledger compares the player's score with the next thresholds. The current effects and recorded moments flank the central dial on wide screens and move below it on narrow screens.

- Before Industrial, the lunar, terrestrial and solar reliefs spring out of the center, staggered by 130 ms. The sky fades in at 1.04 s. The reliefs then orbit once per 48 s while keeping their faces upright.
- From Industrial onward, the Roman numeral ring turns through a full revolution inside the fixed gold rim. Five wheels turn at speeds based on their tooth counts. The train and balance settle after 2.25 s. The time hands remain tied to game progress.
- A snapshot updates the pointers and history without restarting the dial. The two original stereo cues respect mute and effect volume. Closing the chronicle or switching to the offer fades the current cue. To rebuild the Vorbis files and refresh the audio manifest, run `node scripts/build-era-sounds.mjs --fetch` with FFmpeg and curl on PATH. Use the command without `--fetch` to rebuild from a populated cache. The score combines original orchestration using CC0 instrument recordings with synthesized bells. The clock has twelve low impacts timed to the same easing curve as the numeral ring.
- Reduced motion skips the moving parts and the card deal. Gameplay, turn progress and audio preferences are independent of this setting.

## Dedication screen

Age changes present a separate hand of four arched cards over the desaturated game. The cards enter from the right at 110 ms intervals. Wide screens use a single row. Narrow screens use a two-by-two grid with sticky actions. Filled diamonds count selected cards. Dark, normal, golden and heroic hands use increasing brightness with crimson, bronze, gold and violet-gold trim. Choose Later to defer. The chronicle then offers a route back to the hand.

The active player can also reopen the hand from the lower-right turn orb. Each pending offer adds one reminder, including heroic offers with three picks. Cycling to it leaves the camera in place. Unconfirmed picks survive closing and reopening the same hand during a session. Confirmation or the existing three-turn deadline clears the reminder.

The stereo cue `era-deal` follows the four cards at 110 ms intervals. It plays once per entrance. Selecting a card or refreshing the same offer keeps the current sound. Switching screens or closing the dialog fades it out.

The [art direction and prompts](ERA_ART.md) cover 14 shared subjects, 12 independent dark policies and six extra illustrations for older offers. The fourth-generation deck specifies `artFile` directly in `src/age-data.mjs`. A card keeps its painting across eras. Its effect follows the tier. Dark cards show the benefit and the mandatory cost on separate lines. Older hands still have the era-based resolver and original sheets as fallbacks.

## Recurring offers

The rows below list the exact painting IDs in deal order. The civilization's era locks when the offer opens. Technology progress during the three-turn grace period cannot replace any of the four cards.

| Era | Normal, golden and heroic | Dark |
| --- | --- | --- |
| 0–2 Ancient through Medieval | monument, astrolabe, ink, lantern | gate, abbey, dusk, inquisition |
| 3 Renaissance | monument, waters, coinage, lantern | gate, corsair, baron, inquisition |
| 4 Industrial | steam, waters, coinage, arms | iron, corsair, baron, elite |
| 5 Modern | steam, league, coinage, arms | iron, corsair, baron, elite |
| 6 Atomic | earthrise, league, postcard, cipher | iron, fallout, pulse, flower |
| 7 Information | earthrise, automata, postcard, cipher | eye, fallout, pulse, flower |
| 8 Future | earthrise, automata, postcard, ark | eye, fallout, pulse, flower |

- Normal hands offer four scoring objectives. Each event awards its highest matching value once per identity. A normal objective can contribute ten era points. Crossing six pays 40 gold once for that period.
- Golden hands grant a rule change. Heroic hands grant three distinct golden rules. Dark hands require one policy with both its advantage and its cost. Choosing Later keeps the same hand. Automatic and manual selection run the same activation logic.
- The next period clears temporary effects and objective progress. Players can pick a returning subject again. One-time rewards are issued on selection, including after a timeout. Restoring a game cannot reissue them. If aircraft slots are full, the automation award uses the existing pending unit queue.
- Monument uses a faith price of 1.5 times production cost for settlers, builders and traders. Postcard uses the water park. The nuclear power plant counts toward automation and clean generation. Fusion unlocks the mech award. Elite applies its maintenance increase to units, the upkeep category tracked here.
- Ark requires full power and at least two amenities in each city for its empire goal. Its golden carbon recapture reward is 30 tourism and five diplomatic favor. Fallout adds 40 grievances for each known rival on selection.
- Active and pending earlier generations retain their original rules and art until the next hand. Validation rejects mixed generations and incompatible fourth-generation choices.

## Districts and saves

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
node scripts/recurring-ages-check.mjs
node scripts/age-system-check.mjs
node scripts/age-frontier-check.mjs
node scripts/leader-rework-check.mjs
node scripts/ages2-ui-check.cjs
node scripts/council-tasks-check.mjs --render
node scripts/council-tasks-check.mjs --render --compact
node scripts/age-frontier-ui-check.mjs --2d
node scripts/field-audio-check.mjs
node scripts/release-quick.mjs
```

The browser checks use disposable worlds and need the project's browser runtime. Screenshots are under `output/playwright/ages2/`. The release quick check reads the committed LFS inventory. It does not build or publish a desktop package.
