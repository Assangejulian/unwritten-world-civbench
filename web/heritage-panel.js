import {t} from './i18n.js';
import {cabinet,wireCabinet} from './cabinet.js';
import {yieldArt,yieldText} from './yield-art.js';
import {ruleHelp} from './rule-help.js';
import {WONDER_STRUCTURE_ART} from './unique-structures.js';
import {WONDERS,BUILDINGS,UNITS,RELIGIONS,TECHS,CIVICS,ERAS,productionCost} from '/rules.mjs';
import {GREAT_PEOPLE} from '/heritage-data.mjs';
import {greatPersonArtKey} from './great-person-art.js';
import {controlGlyph} from './ui-b/ui-b-icons.js';

const preferences=new Map();
const html=value=>String(value??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const categories={scientist:'大科学家',engineer:'大工程师',merchant:'大商人',general:'大将军',admiral:'海军统帅',writer:'大作家',artist:'大艺术家',musician:'大音乐家',prophet:'大先知'};
const art=WONDER_STRUCTURE_ART;
const asEntries=value=>Array.isArray(value)?value:Object.entries(value||{}).map(([key,spec])=>({key,...spec}));
export function focusCabinet(){preferences.set('greatpeople',{query:'',category:'all',era:'all',page:0,selected:null,mode:'cabinet'});}
export function focusGreatPerson(key){const person=GREAT_PEOPLE.find(p=>p.key===key);if(person)preferences.set('greatpeople',{query:person.name,category:'all',era:'all',page:0,selected:key,mode:'people'});}

// Render public catalogue data and already-authorized player projections only.
export function mountHeritage(root,game,player,{kind='wonders',control=true,catalogue,focus=()=>{},act=async()=>{},loadActions=async()=>[]}={}){
 const wonders=kind==='wonders',prefs=preferences.get(kind)||{query:'',category:'all',era:'all',page:0,selected:null};preferences.set(kind,prefs);
 const records=wonders?Object.entries(WONDERS).map(([key,spec])=>({key,...spec,era:spec.era??TECHS[spec.tech]?.era??CIVICS[spec.civic]?.era??0})):asEntries(catalogue||GREAT_PEOPLE.map(p=>({...p,category:p.classKey,description:p.effectDescription,history:p.historicalBiography})));
 const owned=asEntries(player?.greatPeople?.owned),retired=asEntries(player?.greatPeople?.retired);
 const title=wonders?'世界奇观':'伟人名录',subtitle=wonders?'石木留名，山河为证。':'以一人之志，续写文明。';
 const categoryChoices=wonders?[['all','全部状态'],['known','已发现'],['own','本国拥有']]:[['all','全部领域'],...Object.entries(categories).filter(([key])=>records.some(item=>item.category===key))];
 root.innerHTML=`<section class="heritage-catalogue" aria-label="${title}"><header class="heritage-intro"><div><span class="eyebrow">文明遗产 · HISTORICAL ARCHIVE</span><p>${subtitle}</p></div><span class="heritage-seal" aria-hidden="true">${wonders?'迹':'贤'}</span></header><div class="heritage-filters"><label><span>检索名录</span><input type="search" data-heritage-search placeholder="输入名称" value="${html(prefs.query)}"></label><label><span>${wonders?'建造记录':'人物领域'}</span><select data-heritage-category>${categoryChoices.map(([key,name])=>`<option value="${key}"${prefs.category===key?' selected':''}>${name}</option>`).join('')}</select></label><label><span>历史时代</span><select data-heritage-era><option value="all">全部时代</option>${ERAS.map((name,index)=>`<option value="${index}"${String(index)===prefs.era?' selected':''}>${html(name)}</option>`).join('')}</select></label></div><div class="heritage-workspace"><aside class="heritage-index"><div class="heritage-index-title"><span>档案索引</span><small data-heritage-total></small></div><nav data-heritage-list aria-label="${title}条目"></nav><footer class="heritage-pagination"><button data-heritage-prev aria-label="上一页">${controlGlyph('prev')}</button><span data-heritage-page></span><button data-heritage-next aria-label="下一页">${controlGlyph('next')}</button></footer></aside><article class="heritage-record" data-heritage-record></article></div></section>`;
 const el=selector=>root.querySelector(selector),known=key=>game.wonders?.[key]||(()=>{const t=game.map.tiles.find(t=>!t.hidden&&t.visible!==false&&t.construction?.item===key);return t?{...t.construction,tile:t.id,owner:t.owner}:null;})();
 if(!wonders){
  const tabs=document.createElement('div'),catalog=el('.heritage-catalogue');
  tabs.className='heritage-tabs';
  tabs.innerHTML='<button data-archive-people>历史人物</button><button data-archive-works>巨作收藏</button><button data-archive-cabinet>珍奇柜</button>';
  el('.heritage-intro>div').append(tabs);
  ['people','works','cabinet'].forEach((mode,index)=>tabs.children[index].onclick=()=>{
   prefs.mode=mode;
   const heading=root.closest('dialog')?.querySelector('#modal-title');
   if(heading)heading.textContent=mode==='cabinet'?'帝国珍奇柜':mode==='works'?'巨作收藏':'伟人名录';
   [...tabs.children].forEach((b,i)=>b.setAttribute('aria-pressed',String(i===index)));
   catalog.classList.toggle('has-cabinet',mode==='cabinet');
   el('.curio')?.remove();
   if(mode==='cabinet'){
    catalog.insertAdjacentHTML('beforeend',cabinet(game,player,html,control));
    wireCabinet(el('.curio'),{player,act,prefs});
   }else if(mode==='works')renderWorks(0);
   else render();
  });
 }
 const status=item=>{if(wonders){const found=known(item.key);return found?found.stage==='started'?'开始修建':found.stage==='building'?'修建中':found.owner===player?.id?'已完成 · 本国奇观':'已完成 · 已发现奇观':'尚未开始修建';}return retired.some(p=>p.key===item.key)?'已载入史册':owned.some(p=>p.key===item.key)?'为本国效力':'历史人物';};
 let filtered=[],pageSize=innerWidth<=760?4:Math.max(3,Math.min(7,Math.floor((el('.heritage-workspace').clientHeight-80)/58)));
 function detail(item){
  if(!item){el('[data-heritage-record]').innerHTML=`<div class="heritage-empty"><span aria-hidden="true">${wonders?'❖':'✦'}</span><h4>暂无${wonders?'匹配条目':'伟人记录'}</h4><p>${records.length?'试试其他时代或检索条件。':'文明的篇章，尚待书写。'}</p></div>`;return;}
  const found=wonders?known(item.key):null,city=found&&game.cities.find(c=>c.id===found.city),owner=found&&game.players.find(p=>p.id===found.owner),unlock=TECHS[item.tech]?.name||CIVICS[item.civic]?.name||'初始可用',file=art[item.key];
  const origin=item.origin||item.civilization||'',ability=(item.description||item.abilityDescription||'')+(!wonders&&['general','admiral'].includes(item.category)?' 统帅同属性加成取最高，射程不叠加。':''),history=item.history||item.biography||'';
  el('[data-heritage-record]').innerHTML=`<div class="heritage-record-title"><span class="eyebrow">${html(ERAS[item.era]||'历史档案')} · ${html(wonders?'世界奇观':categories[item.category]||'伟人')}</span><span class="heritage-status">${status(item)}</span></div><div class="heritage-record-heading"><h4>${html(item.name)}</h4>${origin?`<p>${html(origin)}</p>`:''}</div>${file?`<figure class="heritage-art${found?' built':''}"><img src="/assets/${file}" alt="${html(item.name)}" loading="lazy"></figure>`:'<div class="heritage-engraving" aria-hidden="true">'+(wonders?'♜':`<img src="/assets/great-people/${greatPersonArtKey({type:'great_person',greatPersonClass:item.category,greatPersonEra:item.era})}.webp" alt="">`)+'</div>'}<div class="heritage-description"><h5>${wonders?'奇观效用 · 建成后生效':'人物能力'}</h5><p>${yieldText(html(t(ability||'尚无能力记载。')))}</p></div><dl class="heritage-facts">${wonders?`<div><dt>建造成本</dt><dd>${yieldArt('production')} ${productionCost(game,item.key)}</dd></div><div><dt>解锁条件</dt><dd>${html(unlock)}</dd></div><div><dt>建造记录</dt><dd>${html(found?(owner?.name||'已知文明')+' · '+(city?.name||'已知城市'):'尚未发现')}</dd></div>`:``}</dl>${history?`<details class="heritage-history"><summary>历史记载</summary><p>${html(history)}</p></details>`:''}${found?'<button class="button-secondary heritage-locate" data-heritage-locate>在地图上查看</button>':''}`;
  el('[data-heritage-locate]')?.addEventListener('click',()=>focus(found.tile));

  if(!wonders){
   const state=player.greatPeople||game.greatPeople,candidate=state?.candidates?.find(c=>c.key===item.key),unit=game.units.find(u=>u.owner===player.id&&u.greatPerson===item.key);
   const controls=document.createElement('div');controls.className='heritage-controls';
   if(candidate)controls.innerHTML=`<p>${html(categories[item.category])}点数 · ${candidate.points} / ${candidate.threshold} <small>每周期 +${candidate.rate}</small></p><div class="heritage-action-row"><button data-gp-action="recruitGreatPerson" ${!control||candidate.passed||candidate.points<candidate.threshold?'disabled':''}>招募</button><button data-gp-action="gold" ${!control||candidate.passed||player.gold<candidate.gold?'disabled':''}>${yieldArt('gold')} ${candidate.gold} 赞助</button><button data-gp-action="faith" ${!control||candidate.passed||player.faith<candidate.faith?'disabled':''}>${yieldArt('faith')} ${candidate.faith} 赞助</button><button data-gp-action="passGreatPerson" ${!control||candidate.passed?'disabled':''}>放弃</button></div>`;
   else if(unit)controls.innerHTML=`<p>剩余 ${unit.charges} 次能力</p><div class="heritage-action-row"><button data-gp-locate>定位伟人</button><button data-gp-targets ${!control?'disabled':''}>激活能力</button></div><div data-gp-target-list></div>`;
   else if(state?.retired?.some(p=>p.key===item.key))controls.innerHTML='<p>已完成使命，载入史册。</p>';
   else controls.innerHTML='<p class="heritage-muted">随时代推进，依序进入招募名录。</p>';
   const historyNode=el('[data-heritage-record] .heritage-history');if(historyNode)historyNode.before(controls);else el('[data-heritage-record]').append(controls);
   controls.querySelector('[data-gp-locate]')?.addEventListener('click',()=>focus(unit.tile));
   controls.querySelectorAll('[data-gp-action]').forEach(button=>button.onclick=async()=>{button.disabled=true;const type=button.dataset.gpAction;try{await act(['gold','faith'].includes(type)?{type:'patronizeGreatPerson',item:item.key,currency:type}:{type,item:item.key});}finally{if(button.isConnected)button.disabled=false;}});
   controls.querySelector('[data-gp-targets]')?.addEventListener('click',async()=>{const list=controls.querySelector('[data-gp-target-list]');list.textContent='寻找可用目标…';const actions=(await loadActions()).filter(a=>a.type==='activateGreatPerson'&&a.unit===unit.id);list.innerHTML=actions.length?actions.map((a,i)=>`<button class="heritage-target" data-gp-activate="${i}">${html(game.cities.find(c=>c.id===a.city)?.name||'单位目标')}${a.targetUnit!==undefined?' · '+html(UNITS[game.units.find(u=>u.id===a.targetUnit)?.type]?.name||'作战单位'):''}${a.religion?' · '+html(RELIGIONS[a.religion]?.name||a.religion):''}</button>`).join(''):'请将伟人移至所需的完好区域城市附近；文化伟人还需要空闲巨作槽位。';list.querySelectorAll('[data-gp-activate]').forEach(button=>button.onclick=()=>act(actions[Number(button.dataset.gpActivate)]));});
  }
 }
 function renderWorks(page){
  const state=player.greatPeople||game.greatPeople||{},works=state.works||[],slots=state.slots||[],pageSize=innerWidth<=760?2:4,total=Math.max(1,Math.ceil(works.length/pageSize));page=Math.max(0,Math.min(page,total-1));
  const labels={writing:'文学',art:'艺术',music:'音乐',relic:'圣物',artifact:'文物'};
  const cards=works.slice(page*pageSize,(page+1)*pageSize).map(w=>{
   const city=game.cities.find(c=>c.id===w.city),empty=slots.filter(s=>s.active&&(s.type===w.type||s.type==='wildcard'&&w.type!=='artifact'||s.type==='religious'&&['art','relic'].includes(w.type))&&!works.some(w=>w.slot===s.id||w.transfer?.slot===s.id));
   const state=w.transfer?'运输中':w.slot===null?'暂存中 · 不产出':slots.find(s=>s.id===w.slot)?.active?'展出中':'建筑待修复';
   return '<article class="heritage-work"><strong>'+html(w.title)+'</strong><small>'+html(labels[w.type])+' · '+html(city?.name||'城市')+' · '+state+(w.type==='artifact'&&w.era!==undefined?' · '+html(ERAS[w.era])+'／'+(w.battlefield?html(game.players.find(p=>p.id===w.maker)?.short||'来源未明'):'来源 '+(w.maker+1)):'')+'</small><span class="work-yields">'+yieldArt('culture')+' '+(w.culture||0)+'　'+yieldArt('faith')+' '+(w.faith||0)+'　基础 '+yieldArt('tourism')+' '+(w.tourism||0)+'</span>'+(empty.length&&!w.transfer?'<div><select data-work-target="'+w.id+'">'+empty.map(s=>'<option value="'+html(s.id)+'">'+html(game.cities.find(c=>c.id===s.city)?.name)+' · '+html(BUILDINGS[s.host]?.name||WONDERS[s.host]?.name||'宫殿')+'</option>').join('')+'</select><button data-work-move="'+w.id+'" '+(!control?'disabled':'')+'>调配 · 20 秒</button></div>':'')+'</article>';
  });
  el('[data-heritage-record]').innerHTML='<div class="heritage-work-heading"><span class="eyebrow">文明的收藏 · GREAT WORKS</span><h4>巨作收藏 '+ruleHelp('馆藏主题','三件同类、不同作者的艺术品放在同一艺术馆才会形成主题。考古馆需要三件同时代、不同来源的文物。')+'</h4><p>'+works.length+' 件巨作 · '+slots.filter(s=>s.active).length+' 个可用槽位</p></div><div class="heritage-work-list">'+(cards.join('')||'<p>文化伟人可在有空槽的城市创作巨作。</p>')+'</div><div class="heritage-work-pagination"><button data-work-prev aria-label="上一页巨作" '+(page===0?'disabled':'')+'>'+controlGlyph('prev')+'</button><span>'+(page+1)+' / '+total+'</span><button data-work-next aria-label="下一页巨作" '+(page===total-1?'disabled':'')+'>'+controlGlyph('next')+'</button></div>';
  el('[data-work-prev]').onclick=()=>renderWorks(page-1);el('[data-work-next]').onclick=()=>renderWorks(page+1);root.querySelectorAll('[data-work-move]').forEach(button=>button.onclick=()=>act({type:'moveGreatWork',work:Number(button.dataset.workMove),slot:root.querySelector('[data-work-target="'+button.dataset.workMove+'"]').value}));
 }
 function render(){
  filtered=records.filter(item=>(!prefs.query||(item.name+' '+(item.origin||'')).toLowerCase().includes(prefs.query.toLowerCase()))&&(prefs.era==='all'||String(item.era)===prefs.era)&&(prefs.category==='all'||(wonders?!!known(item.key)&&(prefs.category!=='own'||known(item.key).owner===player?.id):item.category===prefs.category)));
  const pages=Math.max(1,Math.ceil(filtered.length/pageSize));prefs.page=Math.min(prefs.page,pages-1);
  const visible=filtered.slice(prefs.page*pageSize,(prefs.page+1)*pageSize);if(!visible.some(item=>item.key===prefs.selected))prefs.selected=visible[0]?.key;
  el('[data-heritage-total]').textContent=filtered.length+' 项';el('[data-heritage-page]').textContent=(prefs.page+1)+' / '+pages;
  el('[data-heritage-prev]').disabled=prefs.page===0;el('[data-heritage-next]').disabled=prefs.page===pages-1;
  el('[data-heritage-list]').innerHTML=visible.map((item,index)=>`<button class="heritage-entry${item.key===prefs.selected?' selected':''}" data-heritage-key="${html(item.key)}" aria-pressed="${item.key===prefs.selected}"><span class="heritage-number">${String(prefs.page*pageSize+index+1).padStart(2,'0')}</span><span><strong>${html(item.name)}</strong><small>${html(ERAS[item.era]||'历史档案')} · ${status(item)}</small></span><span class="heritage-entry-mark" aria-hidden="true">›</span></button>`).join('');
  detail(visible.find(item=>item.key===prefs.selected));
 }
 el('[data-heritage-list]').onclick=event=>{const button=event.target.closest('[data-heritage-key]');if(button){prefs.selected=button.dataset.heritageKey;render();}};
 el('[data-heritage-search]').oninput=event=>{prefs.query=event.target.value;prefs.page=0;render();};
 el('[data-heritage-category]').onchange=event=>{prefs.category=event.target.value;prefs.page=0;render();};
 el('[data-heritage-era]').onchange=event=>{prefs.era=event.target.value;prefs.page=0;render();};
 el('[data-heritage-prev]').onclick=()=>{prefs.page--;render();};el('[data-heritage-next]').onclick=()=>{prefs.page++;render();};render();if(!wonders)el('[data-archive-'+(prefs.mode||'people')+']')?.click();
}
