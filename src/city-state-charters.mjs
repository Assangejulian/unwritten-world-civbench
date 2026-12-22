// Permanent identities are independent of the order in which city sites are found.
// Tier descriptions are incremental. Existing grants survive the next threshold.
import {BUILDINGS,CITY_STATE_TYPES,DISTRICT_LEVELS,YIELD_LABELS,RESOURCES,isWater,dist,accord} from './rules.mjs';
import {baseItem,buildingOperational} from './unique-content.mjs';
import {neighbors,tilesInRange} from './world.mjs';
import {countsForTrade,tradeDestination} from './trade-destinations.mjs';

function charter(type,title,first,second,third){
  return {type,title,description:first,tiers:[first,second,third].map((description,i)=>({count:(i+1)*3,description}))};
}
export const SUZERAIN_BONUSES={
 日内瓦:charter('science','和平学府','与各文明和平时科技 +12%。','和平加成升至 15%。','交战时仍保留 8% 科技加成。'),
 博洛尼亚:charter('science','学术行会','伟人点数 +15%。','图书馆提供 +1 科技。','伟人点数加成升至 25%。'),
 哈图沙:charter('science','铁国补给','已揭示而无供应的战略资源各补足 1 份。','工坊提供 +2 科技。','工厂提供 +2 生产力。'),
 塔鲁加:charter('science','冶铁学院','城市辖内每种已改良战略资源提供 +4% 科技，最多 +16%。','拥有这类资源的城市生产力 +2。','每种资源的科技加成升至 6%，最多 +24%。'),
 纳兰陀:charter('science','佛学讲坛','解锁摩诃维哈拉改良。','圣地提供 +1 科技。','同时拥有学院与圣地的城市信仰 +3。'),

 库马西:charter('culture','黄金商道','每条对外商路提供 +2 文化、+1 金币。','对外商路的金币加成升至 +2。','对外商路的文化加成升至 +3。'),
 南马都尔:charter('culture','玄武岩列岛','临水城市文化 +2。','水上或临水的区域各提供 +1 文化。','每个此类区域的加成升至 +2。'),
 安塔那那利佛:charter('culture','万艺之都','每位已招募伟人提供 +2% 文化，最多 +10%。','文化加成上限升至 16%。','文化加成上限升至 24%。'),
 阿瑜陀耶:charter('culture','古都营造','每 3 座非区域建筑提供 +1 文化，最多 +4。','改为每 2 座提供 +1，最多 +6。','剧院广场提供 +2 生产力。'),
 拉帕努伊:charter('culture','先祖守望','解锁摩艾石像改良。','临水城市信仰 +2。','临水城市文化 +3。'),

 桑给巴尔:charter('trade','香料贸易港','每座城市宜居度 +2。','市场提供 +2 金币。','港口提供 +1 宜居度。'),
 卡霍基亚:charter('trade','土墩农城','解锁卡霍基亚土墩改良，每座城市住房 +1。','每座城市食物 +1。','人口至少 8 的城市宜居度 +1。'),
 新加坡:charter('trade','万国转口','每个不同的对外商路目的地势力提供 +2 生产力。','每个此类势力另提供 +2 金币。','每个此类势力的生产力加成升至 +3。'),
 摩加迪沙:charter('trade','季风商港','每条经过水域的商路提供 +3 金币。','这些商路另提供 +1 食物。','这些商路另提供 +2 生产力。'),
 撒马尔罕:charter('trade','丝绸驿站','解锁商贸圆顶改良。','每条国内商路提供 +2 金币。','有国内商路出发的城市获得 +3 生产力。'),

 奥克兰:charter('industry','潮汐船厂','工作的浅海地块生产力 +1。','浅海地块额外提供 +1 金币。','海军单位及港口系列建筑生产力 +20%。'),
 香港:charter('industry','项目融资','城市项目生产力 +10%。','城市项目加成升至 15%。','城市项目加成升至 20%。'),
 布鲁塞尔:charter('industry','石匠同业会','建造世界奇观时生产力 +10%。','奇观加成升至 15%。','奇观加成升至 20%。'),
 墨西哥城:charter('industry','都会辐射','6 格内有本国工厂的城市生产力 +2，不叠加。','辐射半径扩至 9 格。','受益城市另获宜居度 +1。'),
 约翰内斯堡:charter('industry','百矿之地','城市辖内每种已改良资源提供 +1 生产力，最多 +4。','生产力上限升至 +6。','每种改良资源提供 +2 生产力，最多 +8。'),

 瓦莱塔:charter('military','骑士团要塞','城墙生产力 +25%，单位升级费用 −10%。','升级折扣升至 15%。','城墙生产力加成升至 50%。'),
 阿卡德:charter('military','破城先锋','陆地近战攻击城市时战力 +3。','攻城战力加成升至 +5。','攻城战力加成升至 +7。'),
 喀布尔:charter('military','山地武校','主动进攻时获得的战斗经验 +25%。','经验加成升至 50%。','经验加成升至 100%。'),
 格拉纳达:charter('military','山城宫垒','解锁阿尔卡萨堡改良。','有城墙的城市提供 +2 文化。','军营提供 +2 金币。'),
 拉合尔:charter('military','武僧卫队','军营提供 +2 信仰。','圣地提供 +2 生产力。','同时拥有军营与圣地的城市训练军事单位时生产力 +20%。'),

 拉文塔:charter('religion','巨石圣坛','解锁巨石头像改良。','圣地提供 +2 信仰。','圣地再提供 +1 信仰、+1 文化。'),
 康提:charter('religion','山林圣迹','每发现一处自然奇观，首都信仰 +2，最多 +10。','每处奇观另提供 +1 文化，最多 +5。','寺庙提供 +2 信仰。'),
 费兹:charter('religion','经学院','信奉本国宗教的城市科技 +2。','这些城市信仰 +2。','这些城市科技加成升至 +4。'),
 耶烈万:charter('religion','巡回布道','神社提供 +2 信仰。','寺庙提供 +2 文化。','有礼拜建筑的城市信仰 +20%。'),
 梵蒂冈:charter('religion','宗座使团','每位已退隐伟人使首都信仰 +2，最多 +10。','每位另提供 +1 文化，最多 +5。','首都伟人信仰加成上限升至 +20。')
};

const host=(g,c,key)=>buildingOperational(g,c,key,BUILDINGS);
const district=(g,c,key)=>c.districts?.some(d=>baseItem(d.item)===key&&!g.map.tiles[d.tile]?.pillaged);
const waterEdge=(g,tile)=>isWater(g.map.tiles[tile])||neighbors(g.map,g.map.tiles[tile]).some(isWater);
const buildings={
  science:['图书馆','大学','研究实验室'],
  culture:['圆形剧场','艺术馆、考古博物馆或歌剧院','广播中心'],
  trade:['市场','银行','证券交易所'],
  industry:['工坊','工厂','发电站'],
  military:['军营与远古城墙','军营与中世纪城墙','军营与文艺复兴城墙或网络司令部'],
  religion:['神社','寺庙','礼拜建筑']
};
export function envoyTiers(type,n){
  const y=YIELD_LABELS[CITY_STATE_TYPES[type].yield],names=buildings[type];
  return [1,3,6,9].map((count,i)=>({
    count,active:n>=count,description:(i?names[i-1]:'首都')+' +'+(i===3?3:2)+' '+y+(['（外交区再 +1）','（领事馆再 +1）','（大使办公厅再 +1）',''][i])
  }));
}
function hostReady(g,c,type,level){
  if(type==='military')return level===3?(host(g,c,'renaissancewalls')||host(g,c,'cybercommand')):host(g,c,level===1?'walls':'medievalwalls');
  if(type==='religion'&&level===3)return !!c.worship&&host(g,c,'temple');
  return DISTRICT_LEVELS[CITY_STATE_TYPES[type].district][level]?.some(key=>host(g,c,key));
}
export function envoyYield(g,c,p,type,n){
  let value=c.id===p.capital?2+Number(district(g,c,'diplomatic_quarter')):0;
  if(n<3||!district(g,c,CITY_STATE_TYPES[type].district))return value;
  const diplomatic=district(g,c,'diplomatic_quarter');
  if(hostReady(g,c,type,1))value+=2+Number(diplomatic&&host(g,c,'consulate'));
  if(n>=6&&hostReady(g,c,type,2))value+=2+Number(diplomatic&&host(g,c,'chancery'));
  if(n>=9&&hostReady(g,c,type,3))value+=3;
  return value;
}

// Only inspect cells in the city's working radius. Hidden strategic deposits
// cannot be inferred from the output of Taruga or Johannesburg.
function improvedTypes(g,c,p,strategic){
  const keys=new Set();
  for(const t of tilesInRange(g.map,g.map.tiles[c.tile],3)){
    const res=RESOURCES[t.resource];
    if(!res||t.owner!==p.id||t.territoryCity!==c.id||!t.improvement||t.pillaged||strategic&&res.category!=='strategic'||res.tech&&!p.techs.includes(res.tech))continue;
    keys.add(t.resource);
  }
  return keys.size;
}
export function applyCharter(g,p,c,s,rank,out){
  const second=rank>=2,third=rank>=3,capital=c.id===p.capital;
  const scale=accord(g,'protection',s.type)>0?1.5:1;
  const add=(key,n)=>{if(n)out.flat[key]=(out.flat[key]||0)+n*scale;};
  const mult=(key,n)=>{if(n)out.multipliers[key]=(out.multipliers[key]||0)+n*scale;};
  const has=key=>district(g,c,key);
  const routes=()=>g.routes.filter(r=>r.owner===p.id&&r.from===c.id);
  switch(s.name){
    case '日内瓦':mult('science',Object.values(p.relations||{}).some(r=>r.status==='war')?(third?.08:0):second?.15:.12);break;
    case '博洛尼亚':if(second&&host(g,c,'library'))add('science',1);break;
    case '哈图沙':
      if(second&&host(g,c,'workshop'))add('science',2);
      if(third&&host(g,c,'factory'))add('production',2);
      break;
    case '塔鲁加':{
      const count=Math.min(4,improvedTypes(g,c,p,true));
      mult('science',count*(third?.06:.04));
      if(second&&count)add('production',2);
      break;
    }
    case '纳兰陀':
      if(second&&has('holy')){add('science',1);if(third&&has('campus'))add('faith',3);}
      break;
    case '库马西':{
      const n=routes().filter(r=>countsForTrade(g,r,'foreignRoute')).length;
      add('culture',n*(third?3:2));add('gold',n*(second?2:1));break;
    }
    case '南马都尔':
      if(waterEdge(g,c.tile))add('culture',2);
      if(second)for(const d of c.districts)if(!g.map.tiles[d.tile]?.pillaged&&waterEdge(g,d.tile))add('culture',third?2:1);
      break;
    case '安塔那那利佛':mult('culture',Math.min(third?12:second?8:5,(p.greatPeople?.owned.length||0)+(p.greatPeople?.retired.length||0))*.02);break;
    case '阿瑜陀耶':
      add('culture',Math.min(second?6:4,Math.floor(c.buildings.filter(k=>BUILDINGS[k]?.kind==='building'&&host(g,c,k)).length/(second?2:3))));
      if(third&&has('theater'))add('production',2);
      break;
    case '拉帕努伊':
      if(second&&waterEdge(g,c.tile)){add('faith',2);if(third)add('culture',3);}
      break;
    case '桑给巴尔':
      out.amenities+=(2+Number(third&&has('harbor')))*scale;
      if(second&&host(g,c,'market'))add('gold',2);
      break;
    case '卡霍基亚':
      out.housing+=scale;
      if(second)add('food',1);
      if(third&&c.population>=8)out.amenities+=scale;
      break;
    case '新加坡':{
      const destinations=new Set();
      for(const r of routes()){
        const id=r.destinationOwner??tradeDestination(g,r.to)?.owner;
        if(id!=null&&id!==p.id)destinations.add(id);
      }
      add('production',destinations.size*(third?3:2));if(second)add('gold',destinations.size*2);break;
    }
    case '摩加迪沙':{
      const n=routes().filter(r=>r.path?.some(id=>isWater(g.map.tiles[id]))).length;
      add('gold',n*3);if(second)add('food',n);if(third)add('production',n*2);break;
    }
    case '撒马尔罕':{
      if(!second)break;
      const n=routes().filter(r=>countsForTrade(g,r,'domesticRoute')).length;
      add('gold',n*2);if(n&&third)add('production',3);break;
    }
    case '奥克兰':out.coastProduction=scale;out.coastGold=second?scale:0;break;
    case '墨西哥城':
      if(g.cities.some(other=>other.owner===p.id&&host(g,other,'factory')&&dist(g.map.tiles[c.tile],g.map.tiles[other.tile],g.map)<=(second?9:6))){
        add('production',2);if(third)out.amenities+=scale;
      }
      break;
    case '约翰内斯堡':add('production',Math.min(third?8:second?6:4,improvedTypes(g,c,p,false)*(third?2:1)));break;
    case '格拉纳达':
      if(second&&host(g,c,'walls'))add('culture',2);
      if(third&&has('barracks'))add('gold',2);
      break;
    case '拉合尔':if(has('barracks'))add('faith',2);if(second&&has('holy'))add('production',2);break;
    case '拉文塔':if(second&&has('holy')){add('faith',third?3:2);if(third)add('culture',1);}break;
    case '康提':{
      const n=Math.min(5,p.naturalDiscoveries?.length||0);
      if(capital){add('faith',2*n);if(second)add('culture',n);}
      if(third&&host(g,c,'temple'))add('faith',2);break;
    }
    case '费兹':
      if(p.religion&&c.religion===p.id){add('science',third?4:2);if(second)add('faith',2);}
      break;
    case '耶烈万':
      if(host(g,c,'shrine'))add('faith',2);
      if(second&&host(g,c,'temple'))add('culture',2);
      if(third&&c.worship&&host(g,c,'temple'))mult('faith',.2);
      break;
    case '梵蒂冈':if(capital){
      const n=p.greatPeople?.retired.length||0;
      add('faith',Math.min(third?20:10,n*2));
      if(second)add('culture',Math.min(n,5));
    }break;
  }
}
