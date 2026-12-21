# Diplomacy, the World Congress and shared tiles

## Player controls

Open a portrait in a match to see the leader's abilities. The left column scrolls independently above the action area. The home portrait opens domestic controls. Other known portraits open negotiations. Returning from an offer restores the selected leader. The title menu retains the historical catalogue. The portrait ribbon and the meeting share the same assessment of the other leader's opinion.

The task dock shows an envelope only when the player has an envoy and an eligible known destination. Visiting the city-state page acknowledges the current reserve and recipients for this player in this running world. A higher reserve or a newly available destination can bring the reminder back. Reloading the client clears the acknowledgement.

## Anonymous World Congress

The full-screen agenda scrolls vertically below the heading. The footer reserves favor across all drafts. Its reminder jumps to the first incomplete motion. Choose an option and target or abstain on every open motion, then submit once. The chamber switches from the armillary sphere to the globe at the industrial era.

The browser sends one `voteCongress` action with `congress` and a `votes` array. Each entry carries `topic`, `choice`, `extra` and an optional `target`. Validation checks the session, the exact set of outstanding motions, every ballot and the total budget before any mutation. Individual actions are still available for bots and earlier clients.

Only a voter's own seat receives their base weight and receipt. Spectators get no ballots. Public results report the winning option, target, side totals and votes received by each target. The resolver freezes these totals at closing. Older completed sessions without frozen counts reconstruct them from saved ballots. Raw saves and authoritative server state still contain ballots for resolution and replay.

All luxury resources and all city-state categories are eligible, including entries with no developed copies or surviving states. Other targets derive from specialty district chains, unit roles, great person classes, founded religions, living participants and revealed fossil fuels. Aircraft are eligible from the modern era. Older open ballots keep their target lists, including the former combined land service where present.

## World rules

New standard worlds use congress version 3. Keep the saved version on load. Earlier worlds retain their existing motions, ballot formats and schedules. All versions use the same new interface. The first assembly requires two living civilizations with cities and at least one participant in the medieval era.

The most advanced participant selects the pool. Eras 2–3 cover trade, luxuries, districts, procurement and religion. Eras 4–5 cover patronage, borders, armed forces, power and city-states. Later sessions address nuclear weapons and digital policy. The world leadership vote also requires diplomatic victory to be enabled and era 5 or later. A recess preview can change when a motion has no valid target at opening.

Each extra vote on a motion costs ten more favor than the previous one, starting at ten. Drafts reserve the combined cost. The engine charges on submission and returns the full cost for a losing side or half for the winning side with the wrong target. Abstention costs nothing. Power restrictions double fuel use and emissions for existing affected plants. There is no separate plant upkeep account.

Friendly surface units have independent military and civilian slots. Aircraft retain their own capacity checks. The movement, deployment, real-time reservation and combat rules share this distinction. Rebuild native drivers that use `sdk/civ.hpp` before testing pathfinding.

## Regression checks

Run from the source root with the project browser dependencies installed. The forum fixture exercises a real local turn server alongside isolated projected game states and keeps its screens under `output/playwright/forum`.

```sh
node scripts/forum-ui-check.cjs
node scripts/leader-insignia-check.cjs
node scripts/leader-rework-ui-check.cjs
node scripts/leader-comparison-ui-check.cjs
node scripts/council-tasks-check.mjs --render
node scripts/council-tasks-check.mjs --render --compact
node scripts/congress-charter-check.mjs
node scripts/congress-era-gate-check.mjs
node scripts/environment-http-check.mjs
node scripts/surface-slots-check.mjs
node scripts/unit-command-check.mjs
```
