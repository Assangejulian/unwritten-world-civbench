import {baseItem} from './unique-content.mjs';
import {GOVERNORS,GOVERNOR_TITLE_CIVICS,activeGovernor} from './governor-data.mjs';
export {activeGovernor} from './governor-data.mjs';
import {BUILDINGS,UNITS,RESOURCES,TECHS,PRODUCTION,dist,POWER_PLANTS,resourceRevealed} from './rules.mjs';
import {countsForTrade} from './trade-destinations.mjs';
import {operationalBuilding} from './leader-events.mjs';
import {workSlots} from './heritage.mjs';
const time=g=>g.realtime?.time??g.turn*20;
const def=key=>GOVERNORS.find(v=>v.key===key);
const GOV_VERSION=2;
const spent=s=>Object.values(s.roster).reduce((n,r)=>n+1+r.promotions.length,0);
const hasPlaza=c=>c?.buildings.includes('govplaza');
export function grantGovernorPlazaTitle(g,p,c){
  if(c.owner!==p.id||!hasPlaza(c)||g.players.some(other=>other.governors?.plazaGrants?.includes(c.id)))return false;
  p.governors.plazaGrants.push(c.id);return true;
}
export function initializeGovernors(g){
  const grants=new Set(),legacy=new Set();
  for(const p of g.players){
    p.governors??={version:GOV_VERSION,earned:[],roster:{},plazaGrants:[]};
    const s=p.governors;
    if(![1,GOV_VERSION].includes(s.version)||!Array.isArray(s.earned)||new Set(s.earned).size!==s.earned.length||s.earned.some(k=>!GOVERNOR_TITLE_CIVICS.includes(k))||!s.roster||typeof s.roster!=='object'||Array.isArray(s.roster))throw Error('Invalid governors.');
    if(s.version===1){
      if(s.plazaGrants!==undefined||s.legacyPlazaSpent!==undefined)throw Error('Invalid governor plaza grants.');
      s.plazaGrants=[];legacy.add(p.id);
    }else if(!Array.isArray(s.plazaGrants)||s.plazaGrants.some(id=>{if(!Number.isSafeInteger(id)||id<1||id>=g.nextId||grants.has(id))return true;grants.add(id);return false;}))throw Error('Invalid governor plaza grants.');
    const used=new Set();
    for(const [key,r] of Object.entries(s.roster)){
      const d=def(key);
      if(!d||!r||!Array.isArray(r.promotions)||new Set(r.promotions).size!==r.promotions.length||r.promotions.some(k=>!d.promotions.some(v=>v.key===k))||r.promotions.some(k=>{const v=d.promotions.find(v=>v.key===k);return v.requires.length&&!v.requires.some(k=>r.promotions.includes(k));})||!Number.isFinite(r.establishedAt)||r.establishedAt<0||r.city!==null&&!Number.isInteger(r.city))throw Error('Invalid governor appointment.');
      if(r.city!==null){
        const c=g.cities.find(c=>c.id===r.city&&c.owner===p.id);
        if(!c){r.city=null;r.establishedAt=0;}else{if(used.has(c.id))throw Error('Duplicate city governors.');used.add(c.id);}
      }
    }
    if(s.legacyPlazaSpent!==undefined&&(!Number.isSafeInteger(s.legacyPlazaSpent)||s.legacyPlazaSpent<1||s.legacyPlazaSpent>spent(s)))throw Error('Invalid legacy governor spending.');
    for(const key of GOVERNOR_TITLE_CIVICS)if(p.civics.includes(key)&&!s.earned.includes(key))s.earned.push(key);
  }
  if(legacy.size){
    // V1 never recorded the builder. Use a retained production event where possible;
    // otherwise use founding ownership plus evidence of the legacy seat's spending.
    // A site is credited once across all seats; there is no deficit-based grant without
    // a surviving government plaza. Persisting V2 prevents recapture/reload farming.
    const disputed=[];
    const credit=(id,seat)=>{if(!legacy.has(seat)||grants.has(id))return;g.players[seat].governors.plazaGrants.push(id);grants.add(id);};
    for(const c of g.cities){
      if(!hasPlaza(c)||grants.has(c.id))continue;
      const completion=(g.events||[]).find(e=>e.type==='production'&&e.tile===c.tile&&e.text===`${c.name} 完成 ${BUILDINGS.govplaza.name}。`&&legacy.has(e.player));
      if(completion)credit(c.id,completion.player);
      else if(c.originalOwner===c.owner||!legacy.has(c.originalOwner))credit(c.id,c.owner);
      else disputed.push(c);
    }
    for(const c of disputed){
      const original=g.players[c.originalOwner],current=g.players[c.owner];
      const seat=legacy.has(c.owner)&&governorTitles(current)<0&&governorTitles(original)>=0?c.owner:c.originalOwner;
      credit(c.id,seat);
    }
    for(const p of g.players)if(legacy.has(p.id)){
      const s=p.governors,debt=-governorTitles(p),oldLimit=Math.max(1,g.cities.filter(c=>c.owner===p.id&&hasPlaza(c)).length);
      // V1 allowed a captor and former owner to spend against the same plaza.
      // Keep only already-spent appointments the V1 validator would have accepted,
      // not an extra spendable title or a second claim on any actual plaza.
      if(debt>0&&spent(s)<=s.earned.length+oldLimit)s.legacyPlazaSpent=debt;
      s.plazaGrants.sort((a,b)=>a-b);s.version=GOV_VERSION;
    }
  }
  for(const p of g.players)if(governorTitles(p)<0)throw Error('Overspent governor titles.');
}
export function governorTitles(p){const s=p.governors;return s?s.earned.length+(s.plazaGrants?.length||0)-(spent(s)-(s.legacyPlazaSpent||0)):0;}
export function governorAt(g,c,established=true){const p=g.players[c?.owner];if(!p?.governors)return null;const entry=Object.entries(p.governors.roster).find(([,r])=>r.city===c.id&&(!established||r.establishedAt<=time(g)));return entry?{...entry[1],key:entry[0]}:null;}
export function governorHas(g,c,key,promotion){const v=governorAt(g,c);return v?.key===key&&(!promotion||v.promotions.includes(promotion));}
export function governorLoyalty(g,c){const v=governorAt(g,c,false);return (v?4:0)+(operationalBuilding(g,c,'govplaza')?8:0)+(governorHas(g,c,'gov_warlord','c')?4:0)+(governorHas(g,c,'gov_theologian','aa')?['shrine','temple'].filter(k=>operationalBuilding(g,c,k)).length*2:0)+(activeGovernor(g,g.players[c.owner],'gov_diplomat','c')&&Object.values(g.players[c.owner].relations).every(r=>r.status!=='war')?4:0);}
export function governorBonus(g,c,baseFaith=0){
 const p=g.players[c.owner],r=governorAt(g,c),flat={},multipliers={},out={flat,multipliers,housing:0,amenities:0};const add=(k,n)=>flat[k]=(flat[k]||0)+n,has=k=>r?.promotions.includes(k),worked=(c.worked||[]).map(id=>g.map.tiles[id]).filter(t=>t?.owner===p.id&&!t.pillaged),routes=g.routes.filter(v=>v.from===c.id),foreign=routes.filter(v=>countsForTrade(g,v,'foreignRoute')),own=routes.length-foreign.length,building=keys=>keys.filter(k=>operationalBuilding(g,c,k));
 if(r?.key==='gov_agrarian'){add('food',worked.filter(t=>['farm','plantation'].includes(t.improvement)).length);if(has('a')){const river=worked.filter(t=>t.river).length;add('food',river);add('gold',river);if(operationalBuilding(g,c,'watermill'))out.housing+=2;}if(has('aa'))add('production',worked.filter(t=>t.improvement==='farm'&&['grass','plains'].includes(t.terrain)).length);if(has('bb')){add('food',Math.min(6,own*2));out.housing+=2;}if(has('c')){out.housing+=4;out.amenities+=2;const n=worked.filter(t=>t.improvement).length*Math.min(3,Math.floor(c.population/5)-1);for(const k of ['food','production','gold'])add(k,Math.max(0,n));}}
 if(r?.key==='gov_engineer'){add('production',worked.filter(t=>['mine','quarry'].includes(t.improvement)).length);if(has('b')&&building(['aqueduct','sewer']).length){add('production',3);out.amenities+=2;}if(has('aa'))add('production',building(['workshop','factory',...POWER_PLANTS.filter(k=>operationalBuilding(g,c,k)&&!POWER_PLANTS.some(other=>POWER_PLANTS.indexOf(other)>POWER_PLANTS.indexOf(k)&&operationalBuilding(g,c,other)))]).reduce((n,k)=>n+(BUILDINGS[k]?.yields?.production||0)*.5,0));}
 if(r?.key==='gov_merchant'){add('gold',foreign.length*3);if(has('a')){const lux=new Set(worked.filter(t=>t.improvement&&RESOURCES[t.resource]?.category==='luxury').map(t=>t.resource));add('gold',foreign.length*Math.min(6,lux.size*2));add('culture',foreign.length);}if(has('b')){const n=building(['market','bank','exchange']).length;add('gold',n*2);add('science',n);}if(has('aa')&&routes.length)add('gold',Math.min(12,worked.filter(t=>t.improvement&&t.resource&&resourceRevealed(t.resource,p)).length*2));if(has('bb'))add('gold',6);if(has('c'))add('gold',10);}
 if(r?.key==='gov_educator'){multipliers.science=.2+(has('c')?.15:0)+(has('bb')&&building(['nuclear','spaceport']).length?.1:0);const n=c.specialistsAssigned?.campus||0;add('science',n*(has('c')?2:1));add('production',n);if(has('a'))add('science',building(['library','university','lab']).length*2);if(has('b')){const n=worked.filter(t=>t.improvement&&RESOURCES[t.resource]?.category==='strategic'&&resourceRevealed(t.resource,p)).length;add('science',n*2);add('production',n);}}
 if(r?.key==='gov_curator'){multipliers.culture=.2;const slots=workSlots(g,c).filter(s=>s.active),works=g.heritage.works.filter(w=>w.city===c.id&&!w.transfer&&slots.some(s=>s.id===w.slot));add('tourism',works.reduce((n,w)=>n+(w.tourism||0)*(p.techs.includes('radio')?2:1),0));if(has('a')){const n=building(['amphitheater','museum','opera','broadcast']).length;add('culture',n*2);add('tourism',n*2);}if(has('b')){const n=Math.min(3,Object.values(g.wonders).filter(w=>w.city===c.id&&w.owner===p.id).length);add('culture',n*4);add('gold',n*4);add('tourism',n*6);}if(has('c')){multipliers.tourism=.5;out.amenities+=3;add('gold',Math.min(12,Object.values(p.tourists?.visiting||{}).reduce((n,v)=>n+Math.floor(v),0)));}}
 if(r?.key==='gov_theologian'){multipliers.faith=.25;if(has('a')){const n=building(['shrine','temple']).length;add('faith',n*2);out.housing+=n;}if(has('aa')){const n=g.heritage.works.filter(w=>w.city===c.id&&w.type==='relic'&&!w.transfer&&workSlots(g,c).some(s=>s.id===w.slot&&s.active)).length;add('gold',n*4);add('tourism',n*4);}if(has('c')){const n=Math.min(10,Math.floor(Math.max(0,baseFaith)/5));add('science',n);add('culture',n);}}
 if(r?.key==='gov_diplomat'){add('gold',foreign.length*2);if(has('a')){const n=foreign.filter(v=>p.relations[g.cities.find(c=>c.id===v.to)?.owner]?.status==='alliance').length;add('food',n*2);add('production',n*2);}}
 const engineer=p.governors?.roster?.gov_engineer;if(engineer?.city!==null&&engineer?.promotions.includes('bb')&&engineer.establishedAt<=time(g)){const other=g.cities.find(o=>o.id===engineer.city&&o.owner===c.owner);if(other&&dist(g.map.tiles[c.tile],g.map.tiles[other.tile],g.map)<=6){add('production',3);out.amenities+=1;}}
 if(activeGovernor(g,p,'gov_diplomat','c')){const t=time(g),n=Object.values(p.relations).filter(r=>r.status==='alliance'||(r.friendUntil||0)>t).length;multipliers.science=(multipliers.science||0)+Math.min(.15,n*.03);multipliers.culture=(multipliers.culture||0)+Math.min(.15,n*.03);if(Object.values(p.relations).every(r=>r.status!=='war'))out.amenities+=2;}
 return out;
}
export function governorProduction(g,c,work){const r=governorAt(g,c),s=PRODUCTION[work?.item];if(!r||!s)return 1;const has=k=>r.promotions.includes(k),kind=s.kind,key=baseItem(work.item);let bonus=0;if(r.key==='gov_engineer'){if(kind==='district'||/walls/.test(key))bonus+=.2;if(kind==='wonder'&&has('a'))bonus+=.15;if(has('c')){if(kind==='district')bonus+=.3;if(s.stage)bonus+=.25;}}if(r.key==='gov_warlord'&&UNITS[work.item]&&!s.civilian)bonus+=(has('a')?.25:0)+(has('bb')?.15:0);if(r.key==='gov_merchant'&&has('bb')&&['market','bank','exchange','lighthouse','shipyard','seaport'].includes(key))bonus+=.3;return 1+bonus;}
export function governorActions(g,p){const actions=[],titles=governorTitles(p,g),cities=g.cities.filter(c=>c.owner===p.id);if(!p.alive)return actions;for(const d of GOVERNORS){const r=p.governors?.roster[d.key];if(!r){if(titles>0)actions.push({type:'appointGovernor',governor:d.key,hint:{utility:50+({science:'gov_educator',culture:'gov_curator',faith:'gov_theologian',religion:'gov_theologian',domination:'gov_warlord',commerce:'gov_merchant',economy:'gov_merchant'}[p.strategy]===d.key?80:0)}});continue;}if(titles>0)for(const v of d.promotions)if(!r.promotions.includes(v.key)&&(!v.requires.length||v.requires.some(k=>r.promotions.includes(k))))actions.push({type:'promoteGovernor',governor:d.key,promotion:v.key,hint:{utility:55+(r.city!==null?30:0)}});if(r.city===null)for(const c of cities.filter(c=>!governorAt(g,c,false)))actions.push({type:'assignGovernor',governor:d.key,city:c.id,hint:{utility:150+Math.max(0,70-c.loyalty)*2+c.population}});}return actions;}
export function applyGovernorAction(g,p,a,emit){if(!['appointGovernor','promoteGovernor','assignGovernor','unassignGovernor'].includes(a.type))return false;initializeGovernors(g);const d=def(a.governor),r=p.governors.roster[a.governor];if(!d||!p.alive)throw Error('总督不可用。');if(a.type==='appointGovernor'){if(r||governorTitles(p,g)<1)throw Error('没有可用头衔或已招募。');p.governors.roster[d.key]={promotions:[],city:null,establishedAt:0};}else{if(!r)throw Error('尚未招募此总督。');if(a.type==='promoteGovernor'){const v=d.promotions.find(v=>v.key===a.promotion);if(!v||governorTitles(p,g)<1||r.promotions.includes(v.key)||v.requires.length&&!v.requires.some(k=>r.promotions.includes(k)))throw Error('晋升前置或头衔不足。');r.promotions.push(v.key);}else if(a.type==='unassignGovernor'){r.city=null;r.establishedAt=0;}else{const c=g.cities.find(c=>c.id===a.city&&c.owner===p.id);if(!c)throw Error('只能驻扎本国城市。');if(r.city===c.id)throw Error('已驻扎此城。');for(const other of Object.values(p.governors.roster))if(other.city===c.id){other.city=null;other.establishedAt=0;}r.city=c.id;r.establishedAt=time(g)+d.cycles*20;}}
 for(const c of g.cities.filter(c=>c.owner===p.id))delete c.loyaltyStatus;p.planRevision++;emit(g,'governor',`${p.short} ${a.type==='appointGovernor'?'招募':a.type==='promoteGovernor'?'晋升':a.type==='assignGovernor'?'指派':'召回'}总督 ${d.name}。`,p.id);return true;}
export function governorsTurn(g,emit){initializeGovernors(g);for(const p of g.players)if(p.alive){if(activeGovernor(g,p,'gov_diplomat')&&g.turn%10===0)p.envoys=Math.min(100,(p.envoys||0)+1);if(!p.manual){const best=governorActions(g,p).sort((a,b)=>b.hint.utility-a.hint.utility)[0];if(best)applyGovernorAction(g,p,best,emit);}}for(const c of g.cities){if(governorHas(g,c,'gov_warlord')&&time(g)-(c.lastAttackedAt||0)>=20)c.hp=Math.min(200,c.hp+10);if(governorHas(g,c,'gov_warlord','bb'))for(const u of g.units)if(u.owner===c.owner&&u.tile===c.tile&&!u.activity)u.hp=Math.min(UNITS[u.type].maxHp||100,u.hp+5);}}
export function governorView(g,view){return {catalogue:GOVERNORS,players:g.players.filter(p=>view<0||p.id===view).map(p=>({player:p.id,titles:governorTitles(p,g),earned:p.governors?.earned||[],roster:p.governors?.roster||{}}))};}
