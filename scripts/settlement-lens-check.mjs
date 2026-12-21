import assert from 'node:assert/strict';
import * as E from '../src/engine.mjs';
import {settlementLens} from '../src/player-planning.mjs';
import {PlayerPlanning} from '../web/player-planning.js';
import {dist} from '../src/rules.mjs';

const g=E.createGame({seed:'HOPE-PLACEMENT-SMOKE',size:'small',players:2,playMode:'turns',barbarians:false,climateEnabled:false});
const p=g.players[0],u=g.units.find(u=>u.owner===p.id&&u.type==='settler');p.manual=true;
assert.equal(settlementLens(g,p).filter(s=>s.tier==='recommended').length,0,'an isolated legal tile is not a recommendation');
const before=E.serialize(g),sites=settlementLens(g,p),counts={};
for(const s of sites){
 assert.ok(p.visible.includes(s.tile));counts[s.tier]=(counts[s.tier]||0)+1;
 if(['recommended','legal'].includes(s.tier)){
  assert.equal(s.legal,true);assert.ok(Number.isFinite(s.score));assert.equal(E.canSettle(g,p,g.map.tiles[s.tile]),true);
 }else{assert.equal(s.score,null);assert.equal(s.legal,s.tier==='blocked'?false:null);}
}
assert.ok(counts.legal&&counts.unscored,'the ground under the settler is known, distant terrain is uncertain');
assert.equal(E.serialize(g),before,'the lens must not mutate the save');
assert.ok(E.legalActions(g,p).some(a=>a.type==='found'&&a.unit===u.id));
assert.equal(sites.find(s=>s.tile===u.tile).legal,true);
const restored=E.restore(before);
E.applyAction(restored,restored.players[p.id],{type:'found',unit:u.id});
assert.equal(restored.cities.some(c=>c.owner===p.id&&c.tile===u.tile),true);
console.log('PASS sparse sites; all legal sites match engine; current Found genuinely succeeds',counts);

const blank=sites.find(s=>s.tier==='unscored'&&dist(g.map.tiles[s.tile],g.map.tiles[u.tile],g.map)>=3);
assert.ok(blank);
const invisible=g.map.tiles.find(t=>!p.explored.includes(t.id)&&dist(t,g.map.tiles[blank.tile],g.map)<=3&&dist(t,g.map.tiles[u.tile],g.map)>3);
assert.ok(invisible,'unseen potential centre within three of a white tile');
const shadow=E.restore(before),sp=shadow.players[p.id],center=shadow.map.tiles[invisible.id];
Object.assign(center,{terrain:'grass',owner:1,cityId:99999});shadow.cities.push({id:99999,owner:1,tile:center.id,population:1,buildings:[],districts:[]});
assert.deepEqual(settlementLens(shadow,sp),sites,'adding an unseen enemy city must not announce its location');
const fogged=E.restore(before),fp=fogged.players[p.id];fp.visible=fp.visible.filter(id=>id!==blank.tile);assert.ok(fp.explored.includes(blank.tile));
assert.equal(settlementLens(fogged,fp).some(s=>s.tile===blank.tile),false);
for(const [key,value] of [['cityStateTerritory','test-city-state'],['naturalWonder','test-landmark'],['terrain','mountain'],['fort',{owner:0}],['owner',1]]){
 const copy=E.restore(before),cp=copy.players[p.id];copy.map.tiles[u.tile][key]=value;
 const v=settlementLens(copy,cp).find(s=>s.tile===u.tile);
 assert.equal(v.tier,'blocked',key);assert.equal(v.score,null,key);assert.ok(v.reason.length>0,key);assert.equal(E.canSettle(copy,cp,copy.map.tiles[u.tile]),false,key);
}
console.log('PASS fog/hidden-city invariance and five known prohibitions');
const state={game:g,view:p.id,session:{mode:'turns',world:'w1',revision:17},selection:{type:'unit',id:u.id},renderer:{markCameraDirty(){}}};
const requests=[],legends=[];
const ui=new PlayerPlanning({state:()=>state,api:()=>new Promise(resolve=>requests.push(resolve)),legend:a=>legends.push(a)});
const res=(rev=17,world='w1')=>({game:g.id,world,revision:rev,unit:u.id,sites});
const flush=()=>new Promise(resolve=>setImmediate(resolve));
ui.sync();ui.sync();assert.equal(requests.length,1);
state.selection=null;ui.sync();assert.equal(state.renderer.settlementLens,null);assert.equal(legends.at(-1),false);
state.selection={type:'unit',id:u.id};ui.sync();
requests[0](res());await flush();assert.equal(state.renderer.settlementLens,null,'stale after deselect/reselect');
requests[1](res());await flush();assert.equal(state.renderer.settlementLens.size,sites.length);
const surveyed=E.restore(before),surveyPlayer=surveyed.players[p.id];
surveyPlayer.visible=[...new Set([...surveyPlayer.visible,...surveyed.map.tiles.filter(t=>dist(t,surveyed.map.tiles[u.tile],surveyed.map)<=6).map(t=>t.id)])];
surveyPlayer.explored=[...surveyPlayer.visible];
const surveyedSites=settlementLens(surveyed,surveyPlayer);
state.renderer.settlementLens=new Map(surveyedSites.map(s=>[s.tile,s]));
const picks=surveyedSites.filter(s=>s.tier==='recommended');
assert.ok(picks.length>0);
assert.ok(picks.length<=3);
for(const site of picks)for(const other of picks)if(site!==other)assert.ok(dist(g.map.tiles[site.tile],g.map.tiles[other.tile],g.map)>=4);
const tierText={recommended:'推荐城址',legal:'可建城',unscored:'尚未评估',blocked:'不可建城'};
for(const [tier,description] of Object.entries(tierText)){
 const s=surveyedSites.find(s=>s.tier===tier),t=g.map.tiles[s.tile];assert.ok(ui.siteText(t).includes(description));assert.equal(ui.siteText({...t,visible:false}),'');assert.equal(ui.siteText({...t,hidden:true}),'');
}
state.session={...state.session,revision:18};ui.sync();requests[2](res(17));await flush();assert.equal(state.renderer.settlementLens,null);
state.session={...state.session,revision:19};ui.sync();requests[3](res(19,'old-world'));await flush();assert.equal(state.renderer.settlementLens,null);
state.session={...state.session,revision:20};ui.sync();requests[4](res(21));await flush();assert.equal(state.renderer.settlementLens,null,'do not render a future projection against an older map');
state.selection={type:'unit',id:g.units.find(v=>v.owner===p.id&&v.type==='scout').id};ui.sync();assert.equal(legends.at(-1),false);
state.view=-1;ui.sync();assert.equal(requests.length,5);
console.log('PASS tooltip, selection/POV reset, late response, revision and world guard');
