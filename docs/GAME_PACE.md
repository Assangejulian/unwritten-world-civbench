# Game pace

In fast games, the opening leaves more turns to explore before the first age choice. The setup menu shows opening and later development speeds. Unit movement, combat strength, actions per turn, normal tile yields and realtime playback are unchanged.

| Key | Menu | First age | Second age | Each later age | Default score limit |
| --- | --- | ---: | ---: | ---: | ---: |
| `blitz` | 极速 · 2× → 4× | 30 | 23 | 15 | 186 |
| `online` | 联机 · 1.5× → 2× | 40 | 35 | 30 | 340 |
| `quick` | 快速 · 1.25× → 1.5× | 48 | 44 | 40 | 445 |
| `standard` | 标准 · 1× | 60 | 60 | 60 | 650 |
| `epic` | 史诗 · 0.67× | 90 | 90 | 90 | 975 |
| `marathon` | 马拉松 · 0.33× | 180 | 180 | 180 | 1950 |

The numbers are economic rounds. Standard is the default. The extra opening turns also extend the default score limit. A custom limit such as 200 still takes precedence. It has no effect on prices. Saved games without `settings.openingPace` keep their constant pace, score limit, counters and orders.

## How prices work

- The calendar, production inflation and ahead-of-time research penalties use elapsed standard rounds. Each of the first two ages spans 60 standard rounds. On Blitz the next age starts on turns 31 and 54, then every 15 rounds.
- Technologies, civics, trainable items, buildings, districts, wonders, projects and great people use the factor of their own unlock era. Ancient and Classical use the first and second columns divided by 60. Later tiers use the nominal factor. A new age never discounts an existing catalogue item simply because the clock changed.
- Population growth, border expansion, land purchases, harvesting, village rewards, camps and scaled religious costs follow the current age. The culture and religion victory windows use the opening factor. Congress sessions and spaceflight keep their existing schedules.
- MCP sessions and summaries keep `pace.factor` for the nominal rate. New fast games also expose `pace.opening` with the first two age lengths.

## Expansion

With the default rules, every completed settler adds 37.5% of the current base price to the next order nationwide. Gold, faith and training share a counter. The starting settler, captures and failed orders do not count. Successful recruitment reprices other unfunded orders without discarding production. Builders retain their separate training and purchase tracks. In new fast games a faith purchase also reads the purchase track that it increments.

| Speed | Settler 1 | Settler 2 | Settler 3 | Settler 4 |
| --- | ---: | ---: | ---: | ---: |
| Blitz | 54 | 75 | 95 | 115 |
| Online | 72 | 99 | 126 | 153 |
| Quick | 87 | 120 | 153 | 185 |
| Standard | 108 | 149 | 189 | 230 |

These are turn-one production quotes at different completed counts. The workshop shows the next quote at today's rates. Calendar inflation, active discounts, production bonuses and stored progress can change the price or actual turn count later.

For comparison, the [Civilization VI manual](https://downloads.2kgames.com/civilization/vi/manuals/eu/CIV_VI_25TH_ONLINE_MANUAL_ENG.pdf) describes the ordinary speed presets. A [published GameSpeeds.xml extract](https://playgame.wiki/civilization6/gonglue/397a7d4b18) lists cost multipliers of 50%, 67%, 100%, 150% and 300%. [Gathering Storm's settler](https://civilopedia.app/civilization/6/gathering-storm/en-US/units/unit-settler/) starts at 80 production and a [documented playthrough](https://www.sullla.com/Civ6/PBEM17-1_white.html) reports 30 more per completion. Blitz, the stepped opening and the price levels above are CivBench tuning choices.

## Opening comparison

Two Continents seeds (`PACE-A`, `PACE-B`), small map, eight native C++ seats, sequential turns and normal world settings. Each speed used both seeds on main at `cff3041b` and the staged opening. The first settler is the first paid or trained settler. All 16 seats per speed and version reached it by turn 30. City and technology columns give the mean of the two world totals on turn 30.

| Speed | Median first settler turn | Cities | Completed technologies |
| --- | ---: | ---: | ---: |
| Blitz | 9 → 14 | 25 → 19.5 | 56.5 → 24 |
| Online | 14.5 → 16 | 20 → 16 | 27 → 19 |
| Quick | 16 → 19 | 15 → 15.5 | 18.5 → 13.5 |

Quick slowed the first settler and research, with little change to the city count by turn 30. This small sample measures opening timings only. It does not measure full-game win rates.

Run `node scripts/game-pace-check.mjs` for price previews, simultaneous orders, save compatibility and all six presets. Run `node scripts/age-frontier-check.mjs` for age boundaries. The setup and countdown UI checks are in `scripts/mcp-lobby-ui-check.mjs` and `scripts/age-frontier-ui-check.mjs`.
