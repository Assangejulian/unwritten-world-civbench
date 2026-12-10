import assert from 'node:assert/strict';
import * as E from '../src/engine.mjs';
import {FREE_CITY_OWNER} from '../src/free-city-owner.mjs';
import {field} from './imperial-fixture.mjs';

const {g,p,q,home,tile}=field();
const rear=E.foundCity(g,p,E.addUnit(g,p.id,'settler',tile(1,12).id));
const rival=E.foundCity(g,q,E.addUnit(g,q.id,'settler',tile(8,3).id));
home.population=3;home.loyalty=1;rival.population=28;
p.techs.push('trade');
const trader=E.addUnit(g,p.id,'trader',home.tile);
trader.tradeHome=home.id;
E.refreshVisibility(g);
// A previously surveyed corridor tests route legality, rather than bypassing
// the trade action or directly writing a trip into its ledger.
p.explored=g.map.tiles.map(t=>t.id);
for(const t of g.map.tiles)p.knownTiles[t.id]={...t};
const offer=E.legalActions(g,p).find(a=>a.type==='trade'&&a.unit===trader.id&&a.targetCity===rear.id);
assert(offer,'there must be an actual legal merchant route out of the capital');
E.applyAction(g,p,offer);
assert.equal(g.routes.find(r=>r.trader===trader.id).from,home.id);
E.finishTurn(g,{actions:false});
assert.equal(home.owner,FREE_CITY_OWNER);
assert.equal(p.originalCapital,home.id);
assert.equal(p.capital,rear.id);
assert(!g.routes.some(r=>r.trader===trader.id),'loss of the origin cancels rather than duplicates a route');
assert(!p.tradingPosts?.includes(rear.id),'an interrupted trip never creates a trading post');
const active=g.units.filter(u=>u.id===trader.id),waiting=p.traderReturns?.filter(u=>u.id===trader.id)||[];
assert.equal(active.length+waiting.length,1,'ownership change preserves exactly one merchant identity');
if(active.length)assert.equal(active[0].tradeHome,rear.id);
const encoded=E.serialize(g);
assert.deepEqual(JSON.parse(E.serialize(E.restore(encoded))),JSON.parse(encoded));
console.log('PASS a live merchant survives a genuine free-city secession without creating an unearned trading post');
