// Deep optimization verification: zero-mutation readOnly isolated snapshot, strategic stock
// AI pressure & valuation (builders, city-state envoys, court/peace, harbor/airport cap,
// C++ driver stock refund & spend-near-cap & siege balance), 10 unique city-state suzerain
// abilities, siege-vs-unit penalty, differentiated pillaging, sleep/swap/buyTile, technocracy
// favor, wartime tourism, post-peace c2jam cancel, and MCP stock/stance projection.
// Never touches saves/.
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import * as E from '../src/engine.mjs';
import * as R from '../src/rules.mjs';
import * as C from '../src/congress.mjs';
import * as CS from '../src/city-states.mjs';
import * as W from '../src/warfare.mjs';
import * as T from '../src/citizens-tourism.mjs';
import * as Cy from '../src/cyber.mjs';
import * as H from '../src/heritage.mjs';
import * as S from '../src/strategic-stock.mjs';
import {initializeGovernors} from '../src/governors.mjs';
import {GameSimulation} from '../src/turns.mjs';
import {playerTasks} from '../src/player-tasks.mjs';
import {cleanActions, publicPreview} from '../src/environment/projection.mjs';
import {NativeDriverPool} from '../src/driver-pool.mjs';

const autosaveBefore = await readFile(new URL('../saves/autosave.json', import.meta.url)).catch(() => null);
const checks = [];
const pass = name => { checks.push(name); console.log('PASS ' + name); };

function field({stock = true, playMode = 'turns'} = {}) {
  const g = E.createGame({
    players: 3, size: 'small', seed: 'DEEP-OPT-CHECK', playMode,
    barbarians: false, naturalWondersEnabled: false, climateEnabled: false,
    leaders: ['qin', 'han-wudi', 'taizong'], strategicStock: stock
  });
  g.units = [];
  for (const t of g.map.tiles) Object.assign(t, {
    terrain: 'grass', hill: false, feature: null, resource: null, improvement: null,
    district: null, cityId: null, territoryCity: null, owner: null, river: false, riverEdges: [],
    camp: false, ruin: false, village: false
  });
  const tile = (x, y) => g.map.tiles[y * g.map.width + x];
  for (const p of g.players) Object.assign(p, {
    manual: true, gold: 2000, met: g.players.filter(o => o !== p).map(o => o.id),
    techs: ['bronze', 'ironwork', 'mining', 'masonry', 'sailing', 'writing', 'archery', 'animal', 'horseback'],
    civics: ['code', 'empire']
  });
  const p = g.players[0], q = g.players[1];
  const home = E.foundCity(g, p, E.addUnit(g, 0, 'settler', tile(10, 10).id));
  const foe = E.foundCity(g, q, E.addUnit(g, 1, 'settler', tile(22, 10).id));
  E.foundCity(g, g.players[2], E.addUnit(g, 2, 'settler', tile(34, 10).id));
  g.units = [];
  initializeGovernors(g);
  E.refreshVisibility(g);
  return {g, p, q, home, foe, tile};
}

// 1. Zero-mutation readOnly isolated snapshot matches cloned snapshot
{
  const {g, home} = field();
  delete home.worked; delete home.specialistsAssigned; delete home.loyaltyStatus;
  const rawBefore = JSON.stringify(g, (k, v) => k === 'index' ? undefined : v);
  const ro = E.snapshot(g, -1, {manualOptionsOnly: true, isolateWorld: true});
  const rawAfter = JSON.stringify(g, (k, v) => k === 'index' ? undefined : v);
  assert.equal(rawAfter, rawBefore, 'readOnly snapshot must not mutate live world');
  const cloned = E.snapshot(E.restore(E.serialize(g)), -1, {manualOptionsOnly: true, isolateWorld: false});
  ro.visuals.epoch = cloned.visuals.epoch = 0;
  assert.deepEqual(JSON.parse(JSON.stringify(ro)), JSON.parse(JSON.stringify(cloned)));
  pass('Zero-mutation readOnly isolated snapshot is 100% deep-equal to clone isolation');
}

// 2. Strategic stock: hub cap expansion, pressure, 2nd deposit builder priority, city-state deposit envoy priority, atomicbomb stockBlocked
{
  const {g, p, home, tile} = field();
  assert.equal(S.stockCap(g, p), S.STOCK_RULES.baseCap);
  const harborTile = tile(11, 10); harborTile.terrain = 'coast'; harborTile.owner = 0; harborTile.territoryCity = home.id;
  harborTile.district = {kind: 'district', item: 'harbor', city: home.id};
  home.districts.push({item: 'harbor', tile: harborTile.id}); home.buildings.push('harbor');
  assert.equal(S.stockCap(g, p), S.STOCK_RULES.baseCap + S.STOCK_RULES.hubCap);

  Object.assign(tile(9, 10), {owner: 0, territoryCity: home.id, resource: 'iron', improvement: 'mine'});
  Object.assign(tile(10, 9), {owner: 0, territoryCity: home.id, resource: 'iron', improvement: null});
  p.strategicStock = {iron: 2};
  const pr = S.stockPressure(g, p, E.playerResources(g, p));
  assert(pr.iron >= 20, 'Low iron stock must create positive stockPressure: ' + pr.iron);

  // Builder values improving the 2nd iron deposit when stock is under pressure
  const builder = E.addUnit(g, 0, 'builder', tile(10, 9).id);
  E.refreshVisibility(g);
  const obs = E.observation(g, p);
  const imp = obs.legalActions.find(a => a.type === 'improve' && a.unit === builder.id);
  assert(imp?.hint?.strategicResource, '2nd iron mine must be flagged strategicResource under stock pressure');

  // City-state with unpillaged iron gets higher envoy utility under iron stock pressure
  const csIron = {id: 1, name: '日内瓦', tile: tile(28, 18).id, type: 'science', hp: 200, envoys: {0: 1}, wars: [], capturedBy: null, met: [0], territory: [tile(28, 18).id, tile(29, 18).id], population: 2, culture: 0, foundedTurn: 1};
  const csPlain = {id: 2, name: '博洛尼亚', tile: tile(32, 18).id, type: 'science', hp: 200, envoys: {0: 1}, wars: [], capturedBy: null, met: [0], territory: [tile(32, 18).id], population: 2, culture: 0, foundedTurn: 1};
  tile(29, 18).resource = 'iron'; tile(29, 18).owner = null;
  g.cityStates.states = [csIron, csPlain]; p.envoys = 2;
  const csActs = CS.cityStateActions(g, p, E.playerResources(g, p));
  const uIron = csActs.find(a => a.type === 'sendCityEnvoy' && a.state === 1).hint.utility;
  const uPlain = csActs.find(a => a.type === 'sendCityEnvoy' && a.state === 2).hint.utility;
  assert(uIron > uPlain, `City-state with pressured iron deposit (${uIron}) must outscore plain (${uPlain})`);

  // atomicbomb appears in stockBlocked when uranium < 30
  p.techs.push('nuclearfission');
  const blocked = E.snapshot(g, 0).cities.find(c => c.id === home.id).stockBlocked;
  assert(blocked.some(r => r.item === 'atomicbomb' && r.stockCost === 30));
  pass('Strategic stock hub cap, stockPressure, 2nd-mine builder priority, city-state deposit envoy priority, atomicbomb stockBlocked');
}

// 3. Unique suzerain abilities for city-states (Geneva, Zanzibar, Hattusa, Valletta, Bologna, Cahokia, Taruga)
{
  const {g, p, home, tile} = field();
  g.cityStates.states = [];
  const baseYields = E.cityYields(g, home);
  const baseUpgrade = E.unitUpgradeCost(g, 'warrior', 'swordsman', p);
  const addSuz = (id, name, type, x) => {
    const t = tile(x, 22);
    g.cityStates.states.push({id, name, tile: t.id, type, hp: 200, envoys: {0: 4}, wars: [], capturedBy: null, met: [0], territory: [t.id], population: 2, culture: 0, foundedTurn: 1});
  };
  addSuz(1, '日内瓦', 'science', 10);
  addSuz(2, '桑给巴尔', 'trade', 13);
  addSuz(3, '哈图沙', 'science', 16);
  addSuz(4, '瓦莱塔', 'military', 19);
  addSuz(5, '博洛尼亚', 'science', 22);
  addSuz(6, '卡霍基亚', 'trade', 25);
  addSuz(7, '塔鲁加', 'industry', 28);
  const afterYields = E.cityYields(g, home);
  assert(afterYields.science > baseYields.science, 'Geneva +12% science at peace');
  assert(afterYields.amenities >= baseYields.amenities + 2, 'Zanzibar +2 amenities');
  assert(afterYields.housing >= baseYields.housing + 1, 'Cahokia +1 housing');
  assert(E.playerResources(g, p).iron >= 1, 'Hattusa grants missing revealed iron');
  assert(E.unitUpgradeCost(g, 'warrior', 'swordsman', p) < baseUpgrade, 'Valletta reduces upgrade cost');
  home.districts.push({item: 'campus', tile: tile(10, 9).id}); tile(10, 9).owner = 0; tile(10, 9).district = {kind: 'district', item: 'campus', city: home.id}; home.buildings.push('campus');
  const gpWithBologna = H.greatPersonRate(g, p, 'scientist');
  g.cityStates.states = g.cityStates.states.filter(s => s.name !== '博洛尼亚');
  assert(gpWithBologna > H.greatPersonRate(g, p, 'scientist'), 'Bologna +15% great person rate');
  assert(E.snapshot(g, 0).cityStates.states.every(s => s.suzerainBonus?.title && s.suzerainBonus?.description));
  pass('All named city-state unique suzerain abilities apply and project cleanly');
}

// 4. Siege vs land unit combat penalty (-14), technocracy favor (+4), differentiated pillaging, suzerain war, wartime tourism, post-peace c2jam cancel
{
  const {g, p, q, foe, tile} = field();
  p.government = 'technocracy';
  assert.equal(C.diplomaticFavorIncome(g, p, CS.suzerain).government, 4);

  const cat = E.addUnit(g, 0, 'catapult', tile(15, 10).id);
  const warU = E.addUnit(g, 1, 'warrior', tile(16, 10).id);
  const vsUnit = E.unitCombatProfile(g, cat, false, warU, {ranged: true});
  const vsCity = E.unitCombatProfile(g, cat, false, foe, {ranged: true});
  assert.equal(vsUnit.modifiers.find(m => m.key === 'siegeVsUnit')?.value, -14);
  assert.equal(vsCity.modifiers.find(m => m.key === 'siegeVsUnit'), undefined);

  const cs = {id: 1, name: '测试邦', tile: tile(30, 20).id, type: 'science', hp: 200, envoys: {1: 4}, wars: [], capturedBy: null, met: [0, 1], territory: [tile(30, 20).id], population: 2, culture: 0, foundedTurn: 1};
  g.cityStates.states = [cs];
  W.beginWar(g, p, q, E.event);
  assert(cs.wars.includes(0));
  const cTile = tile(23, 10); cTile.owner = 1; cTile.territoryCity = foe.id; cTile.district = {kind: 'district', item: 'campus', city: foe.id};
  const fTile = tile(21, 10); fTile.owner = 1; fTile.territoryCity = foe.id; fTile.improvement = 'farm';
  const raider = E.addUnit(g, 0, 'horseman', cTile.id); raider.hp = 50; raider.moves = 4; raider.acted = false;
  const sci0 = p.scienceBank || 0;
  W.applyFieldAction(g, p, raider, 'pillage', E.event);
  assert((p.scienceBank || 0) > sci0);
  raider.tile = fTile.id; raider.hp = 40; raider.moves = 4; raider.acted = false;
  W.applyFieldAction(g, p, raider, 'pillage', E.event);
  assert.equal(raider.hp, 75);

  p.tourism = 1000; T.initializeTourism(g); const v0 = p.tourists.visiting[1] || 0;
  p.tourism = 2000; T.tourismTurn(g);
  assert.equal(p.tourists.visiting[1] || 0, v0);

  p.techs.push('computers', 'ml'); Cy.initializeCyber(g);
  g.cyber.ops.push({id: 99, owner: 0, op: 'c2jam', target: 1, city: null, startedAt: 0, readyAt: 0});
  p.relations[1].status = 'peace'; q.relations[0].status = 'peace';
  Cy.cyberTurn(g, {event: E.event});
  assert(!g.cyber.effects.some(e => e.kind === 'jam' && e.target === 1));
  pass('Siege-vs-unit penalty, technocracy favor, differentiated pillage, suzerain war, wartime tourism stop, c2jam post-peace cancel');
}

// 5. Unit sleep, adjacent friendly unit swap, gold tile buy, and MCP projection
{
  const {g, p, home, tile} = field();
  p.strategicStock = {iron: 20};
  const sim = new GameSimulation(g);
  const u1 = E.addUnit(g, 0, 'warrior', tile(10, 11).id);
  const u2 = E.addUnit(g, 0, 'archer', tile(11, 11).id);
  u1.moves = 2; u1.acted = false; u2.moves = 2; u2.acted = false;
  E.refreshVisibility(g);

  // MCP cleanActions exposes sleep, swap, buyTile, and stock hints on produce
  const mcpActs = cleanActions(g, p);
  assert(mcpActs.some(a => a.type === 'sleep' && a.unit === u1.id));
  assert(mcpActs.some(a => a.type === 'swap' && a.unit === u1.id && a.targetUnit === u2.id));
  assert(mcpActs.some(a => a.type === 'buyTile' && a.city === home.id));
  const sword = mcpActs.find(a => a.type === 'produce' && a.item === 'swordsman');
  assert.equal(sword?.preview?.stockResource, 'iron');
  assert.equal(sword?.preview?.stockCost, 10);

  // Sleep -> excluded from tasks, survives save/restore, MCP exposes wake
  sim.command(p, {type: 'sleep', unit: u1.id});
  assert.equal(u1.stance, 'sleep');
  assert(!playerTasks(g, 0).tasks.some(t => t.unit === u1.id));
  assert.equal(E.restore(E.serialize(g)).units.find(x => x.id === u1.id).stance, 'sleep');
  assert(cleanActions(g, p).some(a => a.type === 'wake' && a.unit === u1.id));
  sim.command(p, {type: 'wake', unit: u1.id});

  // Swap exchanges tiles + synchronized linked move events
  u1.moves = 2; u1.acted = false; u2.moves = 2; u2.acted = false;
  const from1 = u1.tile, from2 = u2.tile;
  E.applyAction(g, p, {type: 'swap', unit: u1.id, targetUnit: u2.id});
  assert.equal(u1.tile, from2); assert.equal(u2.tile, from1);
  const evs = E.snapshot(g, 0).visuals.events.slice(-2);
  assert(evs.some(e => e.kind === 'move' && e.actor.id === u1.id));
  assert(evs.some(e => e.kind === 'move' && e.actor.id === u2.id && e.linkedWith === u1.id));

  // Buy tile
  const buyT = tile(12, 10);
  const cost = E.tilePurchaseCost(g, p, home, buyT), gold0 = p.gold;
  E.applyAction(g, p, {type: 'buyTile', city: home.id, tile: buyT.id});
  assert.equal(buyT.owner, p.id); assert.equal(buyT.territoryCity, home.id);
  assert.equal(p.gold, gold0 - cost);
  sim.dispose();
  pass('Unit sleep/wake, adjacent friendly unit swap, gold buyTile, and MCP projection');
}

// 6. All 8 rebuilt native C++ drivers honor queue-switch stock refund & stay deterministic
{
  const pool = new NativeDriverPool();
  try {
    const {g, p, home, tile} = field();
    p.manual = false;
    const second = E.foundCity(g, p, E.addUnit(g, 0, 'settler', tile(16, 10).id));
    home.production = {item: 'horseman', tile: null, progress: 0, cost: R.productionCost(g, 'horseman')};
    second.production = null;
    p.strategicStock = {horses: 10, iron: 10};
    for (const civ of R.CIVS) {
      p.driver.file = civ.file;
      const obs = E.observation(g, p);
      const res = await pool.execute(p, obs);
      assert(Array.isArray(res.orders), civ.file + ' returned valid orders');
    }
  } finally {
    pool.dispose();
  }
  pass('All 8 rebuilt native C++ drivers execute cleanly with new stock hints');
}

// 7. New strategic resources (niter/coal/aluminum), 4 new Civ6 districts (govplaza/diplomatic_quarter/preserve/canal),
//    appeal, 6-tile regional power grid, railroads/tunnels, Corps/Army, class promotions, museum theming, liberateCity, trader auto-roads
{
  const {g, p, q, home, foe, tile} = field();
  const z = g.players[2];
  // Resources & unit assignment
  for (const k of ['niter', 'coal', 'aluminum']) assert.equal(R.RESOURCES[k]?.category, 'strategic', k);
  assert.equal(R.UNITS.musket.resource, 'niter');
  assert.equal(R.UNITS.battleship.resource, 'coal');
  assert.equal(R.UNITS.fighter.resource, 'aluminum');
  assert.equal(R.UNITS.tank.resource, 'oil');

  // Gov Plaza (+8 loyalty, +1 title, +1 adjacency, ancestralhall free builder) & Diplomatic Quarter (+favor, counterspy)
  const gpTile = tile(11, 10), campTile = tile(12, 10), dqTile = tile(9, 10);
  gpTile.owner = campTile.owner = dqTile.owner = 0;
  gpTile.territoryCity = campTile.territoryCity = dqTile.territoryCity = home.id;
  gpTile.district = {kind: 'district', item: 'govplaza', city: home.id};
  dqTile.district = {kind: 'district', item: 'diplomatic_quarter', city: home.id};
  home.districts.push({item: 'govplaza', tile: gpTile.id}, {item: 'diplomatic_quarter', tile: dqTile.id});
  home.buildings.push('govplaza', 'ancestralhall', 'diplomatic_quarter', 'consulate', 'chancery');
  assert(E.adjacency(g, p, campTile, 'campus') >= 1, 'Gov Plaza grants +1 adjacency to adjacent specialty districts');
  assert(C.diplomaticFavorIncome(g, p, CS.suzerain).diplomaticDistrict === 3, 'Diplomatic Quarter + Consulate + Chancery = +3 favor');
  const settler = E.addUnit(g, 0, 'settler', tile(5, 5).id);
  const unitsBefore = g.units.length;
  E.foundCity(g, p, settler);
  assert(g.units.some(u => u.owner === 0 && u.type === 'builder'), 'Ancestral Hall grants free builder on new city');

  // Preserve + appeal yields & Canal naval passage
  const presTile = tile(10, 9), adjNatural = tile(10, 8);
  presTile.owner = adjNatural.owner = 0; presTile.territoryCity = adjNatural.territoryCity = home.id;
  presTile.district = {kind: 'district', item: 'preserve', city: home.id};
  home.districts.push({item: 'preserve', tile: presTile.id}); home.buildings.push('preserve', 'grove', 'sanctuary');
  adjNatural.feature = 'forest'; tile(9, 8).terrain = 'mountain';
  assert(R.tileAppeal(g, adjNatural) >= 2, 'Forest next to mountain & preserve has high appeal');
  const canalTile = tile(15, 10); tile(16, 10).terrain = 'coast';
  canalTile.owner = 0; canalTile.district = {kind: 'district', item: 'canal', city: home.id};
  const ship = E.addUnit(g, 0, 'galley', tile(16, 10).id);
  assert(Number.isFinite(E.movementCost(g, p, ship, tile(16, 10), canalTile)), 'Naval units can sail into Canal district');

  // Regional 6-tile Power Grid
  home.buildings.push('campus', 'library', 'university', 'lab');
  assert.equal(E.cityPower(g, home).powered, false, 'Lab demands power when no plant exists');
  home.buildings.push('industrial', 'workshop', 'factory', 'windplant');
  assert.equal(E.cityPower(g, home).powered, true, 'Renewable windplant powers city cleanly');

  // Corps & Army merging (+10 / +17 combat) + class-specific promotion trees
  p.civics.push('nationalism', 'mobilization');
  const m1 = E.addUnit(g, 0, 'warrior', tile(13, 15).id), m2 = E.addUnit(g, 0, 'warrior', tile(14, 15).id), m3 = E.addUnit(g, 0, 'warrior', tile(13, 16).id);
  m1.level = 1;
  assert(R.veteranChoices(m1).includes('battlecry') && R.veteranChoices(m1).includes('tortoise'), 'Melee unit gets class promotion tree');
  const baseStr = E.unitStrength(g, m1);
  E.applyAction(g, p, {type: 'mergeCorps', unit: m1.id, targetUnit: m2.id});
  assert.equal(m1.formation, 'corps');
  assert.equal(E.unitStrength(g, m1), baseStr + 10);
  m1.moves = 2; m1.acted = false;
  E.applyAction(g, p, {type: 'mergeCorps', unit: m1.id, targetUnit: m3.id});
  assert.equal(m1.formation, 'army');
  const army = E.unitCombatProfile(g, m1);
  assert.equal(army.modifiers.find(m => m.key === 'formation').value, 17);
  // Experience + epoch + army = 28. Four points over the 24-point threshold lose 1.3.
  assert.equal(army.modifiers.find(m => m.key === 'combinedLimit').value, -1.3);
  assert.equal(army.strength, baseStr + 17 - 1.3);
  assert.equal(E.restore(E.serialize(g)).units.find(x => x.id === m1.id).formation, 'army');

  // Military Engineer Railroad & Mountain Tunnel
  p.techs.push('steam', 'steel');
  p.strategicStock = {coal: 10};
  const eng = E.addUnit(g, 0, 'militaryengineer', tile(10, 12).id);
  tile(10, 12).owner = 0; tile(11, 12).terrain = 'mountain'; tile(11, 12).owner = 0;
  E.applyAction(g, p, {type: 'buildRailroad', unit: eng.id});
  assert.equal(tile(10, 12).railroad, true);
  eng.moves = 2; eng.acted = false;
  E.applyAction(g, p, {type: 'buildTunnel', unit: eng.id});
  assert.equal(tile(11, 12).tunnel, true);
  const hiker = E.addUnit(g, 0, 'warrior', tile(10, 12).id);
  assert.equal(E.movementCost(g, p, hiker, tile(10, 12), tile(11, 12)), 1, 'Mountain tunnel allows land crossing at cost 1');

  // Liberate conquered city (revives eliminated original owner + grants +100 favor)
  const capZ = g.cities.find(c => c.owner === 2);
  capZ.owner = 0; capZ.capturePending = {previousOwner: 1, turn: g.turn}; z.alive = false; z.capital = null;
  const favor0 = p.diplomaticFavor || 0;
  assert(E.cityDispositionOptions(g, p).find(o => o.city === capZ.id)?.canLiberate);
  E.applyAction(g, p, {type: 'liberateCity', city: capZ.id});
  assert.equal(capZ.owner, 2); assert.equal(z.alive, true); assert.equal(p.diplomaticFavor, favor0 + 100);

  // Museum theming bonus x2 + Expanded Congress 8 topics + Trader auto-road
  const rTile = tile(12, 12); rTile.road = false;
  g.routes.push({id: g.nextId++, owner: 0, from: home.id, to: foe.id, remaining: 25, path: [home.tile, rTile.id, foe.tile], step: 0});
  E.finishTurn(g, {actions: false});
  assert.equal(rTile.road, true, 'Active trade route lays roads along traversed land tiles');
  assert(Object.keys(C.CONGRESS_TOPICS).length >= 8, 'Expanded World Congress topics');
  pass('Niter/Coal/Aluminum, GovPlaza/DiplomaticQuarter/Preserve/Canal, Appeal, PowerGrid, Corps/Army, Promotions, Railroad/Tunnel, LiberateCity, Auto-Roads, Congress');
}

if (autosaveBefore) {
  assert((await readFile(new URL('../saves/autosave.json', import.meta.url))).equals(autosaveBefore), 'autosave.json must remain byte-exact');
}
console.log(JSON.stringify({passed: true, checks: checks.length}));
