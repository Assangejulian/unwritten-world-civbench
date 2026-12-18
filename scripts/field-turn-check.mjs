// Turn UI regressions use a disposable game, never the local save slot.
import assert from 'node:assert/strict';
import {field} from './imperial-fixture.mjs';
import * as E from '../src/engine.mjs';
import {improvementFor,improvementName} from '../src/rules.mjs';
import {PlayerTaskDock,incomingBattles} from '../web/player-tasks.js';
for(const feature of [null,'forest','jungle']){
 const {g,p,tile}=field(),t=tile(4,3);
 Object.assign(t,{owner:p.id,terrain:'grass',resource:'horses',feature});
 const u=E.addUnit(g,p.id,'builder',t.id),charges=u.charges;
 E.refreshVisibility(g);
 assert.notEqual(improvementFor(p,t),'pasture');
 p.techs=['animal'];
 assert.equal(improvementFor(p,t),'pasture');
 assert.equal(improvementName(t,'pasture'),'养马场');
 const action=()=>E.legalActions(g,p).find(a=>a.unit===u.id&&a.type==='improve'&&a.item==='pasture');
 t.owner=null;assert.equal(action(),undefined);t.owner=p.id;
 u.moves=0;assert.equal(action(),undefined);u.moves=2;
 E.refreshVisibility(g);
 const command=action();assert.ok(command);
 const before=E.playerResources(g,p).horses||0;
 E.applyAction(g,p,command);
 assert.equal(t.improvement,'pasture');assert.equal(t.feature,feature);
 assert.equal(u.charges,charges-1);assert.equal(improvementFor(p,t),null);
 assert.ok((E.playerResources(g,p).horses||0)>before);
 const restored=E.restore(E.serialize(g));assert.equal(restored.map.tiles[t.id].improvement,'pasture');
}
const game={id:'battle',turn:46,visuals:{epoch:1,view:0,sequence:0,events:[]}};
const state={game,session:{busy:false,canEndTurn:true},view:0};
const dock=new PlayerTaskDock({querySelector:()=>({addEventListener(){}}),querySelectorAll:()=>[]},{state:()=>state});
function notify(id){
 const old=structuredClone(game);
 game.visuals.events.push({id,kind:'hurt',damage:12,actor:{id:3,owner:0,type:'knight',tile:22}});
 game.visuals.sequence=id;
 dock.notify(incomingBattles(old,game,0));
 assert.equal(incomingBattles(game,game,0).length,0);
}
notify(1);
for(let turn=46;turn<=49;turn++){
 game.turn=turn;dock.render();assert.equal(dock.root.innerHTML.includes('pt-battle'),turn<49);
}
notify(2);game.turn++;notify(3);game.turn+=2;dock.render();assert.deepEqual(dock.battles.map(a=>a.id),[3]);
game.turn=40;dock.render();assert.equal(dock.battles.length,0);
console.log('PASS horse pastures, visibility, technology/ownership/charges, resources, save roundtrip and three-turn alerts');
