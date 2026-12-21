# Diplomacy, the World Congress and shared tiles

## Player controls

Open a portrait in a match to see the leader's abilities. The left column scrolls independently above the action area. The home portrait opens domestic controls. Other known portraits open negotiations. Returning from an offer restores the selected leader. The title menu retains the historical catalogue. The portrait ribbon and the meeting share the same assessment of the other leader's opinion.

The task dock shows an envelope only when the player has an envoy and an eligible known destination. Visiting the city-state page acknowledges the current reserve and recipients for this player in this running world. A higher reserve or a newly available destination can bring the reminder back. Reloading the client clears the acknowledgement.

## World rules

New standard worlds use congress version 3. Keep the saved version on load. Earlier worlds retain their existing motions, ballot formats and schedules. All versions use the same new interface. The first assembly requires two living civilizations with cities and at least one participant in the medieval era.

The most advanced participant selects the pool. Eras 2–3 cover trade, luxuries, districts, procurement and religion. Eras 4–5 cover patronage, borders, armed forces, power and city-states. Later sessions address nuclear weapons and digital policy. The world leadership vote also requires diplomatic victory to be enabled and era 5 or later. A recess preview can change when a motion has no valid target at opening.

Each extra vote on a motion costs ten more favor than the previous one, starting at ten. Drafts reserve the combined cost. The engine charges on submission and returns the full cost for a losing side or half for the winning side with the wrong target. Abstention costs nothing. Power restrictions double fuel use and emissions for existing affected plants. There is no separate plant upkeep account.

Friendly surface units have independent military and civilian slots. Aircraft retain their own capacity checks. The movement, deployment, real-time reservation and combat rules share this distinction. Rebuild native drivers that use `sdk/civ.hpp` before testing pathfinding.

## Regression checks

Run from the source root with the project browser dependencies installed. The forum fixture serves projected game states locally and keeps its screens under `output/playwright/forum`.

```sh
node scripts/forum-ui-check.cjs
node scripts/leader-insignia-check.cjs
node scripts/leader-rework-ui-check.cjs
node scripts/leader-comparison-ui-check.cjs
node scripts/council-tasks-check.mjs --render
node scripts/council-tasks-check.mjs --render --compact
node scripts/congress-charter-check.mjs
node scripts/congress-era-gate-check.mjs
node scripts/surface-slots-check.mjs
node scripts/unit-command-check.mjs
```
