import assert from 'node:assert/strict';
import {createGame,applyAction,buildable,productionOptions,serialize,restore} from '../src/engine.mjs';
import {dist} from '../src/rules.mjs';

function world(){
 const g=createGame({seed:'CITY-THIRD-RING',players:2,size:'small',barbarians:false});
 const p=g.players[0];p.techs=['pottery','writing','astrology','masonry'];
 const founder=g.units.find(u=>u.owner===p.id&&u.type==='settler');applyAction(g,p,{type:'found',unit:founder.id});
 const c=g.cities.find(c=>c.owner===p.id),center=g.map.tiles[c.tile];
 const tiles=[1,2,3,4].map(r=>g.map.tiles.find(t=>dist(t,center,g.map)===r&&!t.naturalWonder&&!t.cityState&&!t.cityStateTerritory));
 for(const t of tiles){Object.assign(t,{terrain:'grass',hill:false,feature:null,resource:null,owner:p.id,territoryCity:c.id,cityId:null,district:null,improvement:null,fort:null});}
 return {g,p,c,tiles};
}
const {g,p,c,tiles:[inner,second,third,outside]}=world();
assert.equal(buildable(g,p,c,'campus',third.id),true);
assert.equal(buildable(g,p,c,'campus',outside.id),false);
assert(productionOptions(g,p,c,{allSites:true}).some(op=>op.item==='campus'&&op.tile===third.id));
third.terrain='desert';
assert.equal(buildable(g,p,c,'pyramids',third.id),true);
third.terrain='grass';
applyAction(g,p,{type:'produce',city:c.id,item:'campus',tile:third.id});
assert.equal(c.production.tile,third.id);

const slotWorld=world(),{g:h,p:q,c:d,tiles:[one,two,three]}=slotWorld;
d.districts.push({item:'campus',tile:one.id});one.district={item:'campus',city:d.id,kind:'district'};
d.population=3;assert.equal(buildable(h,q,d,'holy',two.id),false);
d.population=4;assert.equal(buildable(h,q,d,'holy',two.id),true);
d.districts.push({item:'holy',tile:two.id});two.district={item:'holy',city:d.id,kind:'district'};
q.techs.push('currency');d.population=6;assert.equal(buildable(h,q,d,'commercial',three.id),false);
d.population=7;assert.equal(buildable(h,q,d,'commercial',three.id),true);
assert.equal(restore(serialize(h)).settings.cityPlanningRules,1);
const legacy=world();delete legacy.g.settings.cityPlanningRules;
assert.equal(buildable(legacy.g,legacy.p,legacy.c,'campus',legacy.tiles[2].id),false);
assert.equal(restore(serialize(legacy.g)).settings.cityPlanningRules,undefined);
console.log('PASS third-ring placement, fourth-ring veto, wonder, population 1/4/7, and legacy saves');
