import {isWater} from '/rules.mjs';

// Project only the selected seat's data. The command is checked against fresh legal actions on click.
export function engineerButtons(container,game,u,inactive,command){
  const owner=game.players[u.owner],tile=game.map.tiles[u.tile];
  const items=[['buildFort','建造堡垒'],['buildRoad','铺设道路']];
  if(game.settings?.fieldLogistics===1&&tile&&!tile.hidden&&u.charges>0&&!tile.depot&&
      (tile.owner==null||tile.owner===u.owner)&&!isWater(tile)&&tile.terrain!=='mountain'&&
      tile.cityId==null&&!tile.naturalWonder&&!tile.cityStateTerritory&&!tile.cityState&&!tile.district&&
      !tile.fort&&!tile.camp&&!tile.village&&!tile.improvement&&!tile.roadPillaged)
    items.push(['buildDepot','前线补给站 · 35 金',inactive||owner.gold<35]);
  if(owner.techs?.includes('steam')&&tile&&!tile.hidden&&!tile.naturalWonder&&!tile.railroad&&
      !isWater(tile)&&tile.terrain!=='mountain'&&(tile.owner===null||tile.owner===u.owner)){
    const stock=game.settings?.strategicStock===1;
    const short=stock?(owner.strategicStock?.items?.coal?.stock??0)<1:owner.gold<15;
    items.push(['buildRailroad',stock?'铺轨 · 1 煤':'铺轨 · 15 金',inactive||short]);
  }
  items.push(['repair',tile?.depot&&tile.roadPillaged?'抢修补给站':'修复设施']);
  for(const [action,name,disabled] of items){
    const b=document.createElement('button');
    b.className='quiet-button';b.textContent=name;b.dataset.engineerAction=action;
    b.disabled=Boolean(disabled);b.onclick=()=>command(u,action);container.append(b);
  }
}
