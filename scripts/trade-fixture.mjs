import * as E from '../src/engine.mjs';

export function fixture({foreign=false,realtime=false,native=false}={}){
 const g=E.createGame({seed:'R53-TRADE-HUB',players:foreign?2:1,size:'small',playMode:realtime?'realtime':'turns',nativeTurns:native,autosaveEnabled:false,barbarians:false,naturalWondersEnabled:false,climateEnabled:false,gameSpeed:'blitz',victories:['science']});
 const [p,q]=g.players;p.manual=!native;p.civics=['code','trade'];p.gold=1e4;
 g.units=[];g.cityStates.states=[];
 for(const t of g.map.tiles)Object.assign(t,{terrain:'grass',hill:false,feature:null,owner:null,cityId:null,cityState:null,cityStateTerritory:null,territoryCity:null,resource:null,road:false,ruin:false,village:false});
 const tile=(x,y=10)=>g.map.tiles[y*g.map.width+x].id;
 const found=(owner,x,y)=>E.foundCity(g,owner,E.addUnit(g,owner.id,'settler',tile(x,y)));
 const [a,b,c]=[7,12,17].map(x=>found(p,x));
 const d=q&&found(q,7,16);
 if(q){p.met=[q.id];q.met=[p.id];q.manual=true;}
 const reveal=()=>{
   p.explored=g.map.tiles.map(t=>t.id);p.visible=[...p.explored];
   p.knownTiles=Object.fromEntries(g.map.tiles.map(t=>[t.id,{...t}]));
   if(q)p.knownCities[d.id]={...d};
 };
 reveal();
 const merchant=(home=a)=>{const t=g.map.tiles.find(v=>v.territoryCity===home.id&&!g.units.some(u=>u.tile===v.id));return Object.assign(E.addUnit(g,p.id,'trader',t.id),{tradeHome:home.id});};
 const offers=()=>E.legalActions(g,p).filter(a=>a.type==='trade');
 const order=(unit,target,origin=a)=>({type:'trade',unit:unit.id,city:origin.id,targetCity:target.id});
 return {g,p,q,a,b,c,d,reveal,merchant,offers,order};
}
