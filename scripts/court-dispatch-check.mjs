import assert from 'node:assert/strict';
import {createGame,addUnit,applyAction,foundCity,refreshVisibility,serialize,restore,snapshot} from '../src/engine.mjs';
import {cityMuseumThemed,greatWorkYields,workSlots} from '../src/heritage.mjs';
const fresh=()=>createGame({players:2,barbarians:false,size:'small',seed:'COURT-DISPATCH',naturalWondersEnabled:false,climateEnabled:false});
{
 const g=fresh(),[p,q]=g.players;
 const home=foundCity(g,p,g.units.find(u=>u.type==='settler'&&u.owner===p.id));
 home.buildings.push('theater','amphitheater','archaeological_museum');
 const slots=workSlots(g,home).filter(s=>s.type==='artifact');
 assert.equal(slots.length,3);
 for(const [i,s] of slots.entries())g.heritage.works.push({id:g.heritage.nextWork++,title:'Test',type:'artifact',origin:'archaeology',era:3,maker:i,city:home.id,slot:s.id,culture:3,tourism:4});
 const work=g.heritage.works[0].id;
 assert(cityMuseumThemed(g,home));assert.equal(greatWorkYields(g,home).culture,18);
 const store={type:'moveGreatWork',work,slot:'conservation'};
 assert.throws(()=>applyAction(g,q,store));
 applyAction(g,p,store);
 assert.throws(()=>applyAction(g,p,store));
 assert.equal(greatWorkYields(g,home).culture,6);
 const saved=restore(serialize(g));
 assert.equal(snapshot(saved,0).players[0].greatPeople.works.find(w=>w.id===work).slot,null);
 applyAction(g,p,{...store,slot:slots[0].id});
 assert.throws(()=>applyAction(g,p,store));
 assert.equal(restore(serialize(g)).heritage.works[0].transfer.slot,slots[0].id);
 console.log('PASS cabinet, provenance theme, storage, control, transfer reservation and reload');
}
{
 const g=fresh(),[p]=g.players;
 g.map.wrapX=true;
 const width=g.map.width,row=g.map.tiles.filter(t=>t.row===3).sort((a,b)=>a.col-b.col);
 for(const t of row)Object.assign(t,{terrain:'coast',hill:false,feature:null,owner:null,cityState:null,cityStateTerritory:null,cityId:null});
 g.units=g.units.filter(u=>!row.some(t=>t.id===u.tile));
 const boat=addUnit(g,0,'galley',row[0].id);refreshVisibility(g);
 const sail=col=>{
  boat.moves=3;boat.acted=false;
  applyAction(g,p,{type:'move',unit:boat.id,tile:row[col].id});
 };
 sail(width-1);sail(0);
 assert.equal(boat.voyage.delta,0);
 for(let i=1;i<width;i++)sail(i);
 assert(!g.firstVoyage);
 sail(0);
 assert.equal(snapshot(g,0).events.filter(e=>e.type==='exploration'&&e.text.includes('环球航行')).length,1);
 assert(g.firstVoyage);sail(1);
 const other=g.players[1];
 other.visible.push(boat.tile);other.explored.push(boat.tile);
 const contact=snapshot(g,1).units.find(u=>u.id===boat.id);
 assert(contact&&!Object.hasOwn(contact,'voyage'),'an opponent must not learn the starting longitude');
 console.log('PASS signed longitude across wrap, backtracking and a complete voyage');
}
