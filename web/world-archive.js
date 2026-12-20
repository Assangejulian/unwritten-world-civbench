// World archive: tribute gallery, envoy (spy) case files,
// cyber status board, opinion tug bars, tourism postcards and specialist steppers. Presentation only: every
// button still submits the same authoritative actions (sendCityEnvoy, levyCityState, war/peace/liberateCityState,
// recruitSpy, spyMission, recallSpy, cyberOp, setSpecialists) through the caller's `act`.
import {objet,offerings} from './court-art.js';
import {TECHS,cityStateEnvoyBlock,cityStateTruceActive} from '/rules.mjs';
import {uiIcon} from './national-agendas.js';
import {ruleHelp} from './rule-help.js';

const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({'&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'}[c]));
const time = g => g.realtime?.time ?? g.turn * 20;
const periods = (g, at) => Math.max(0, Math.ceil((at - time(g)) / 20));
const safeAct = async (fn, a, p) => {try {return await fn(a, p, {rethrow: true});} catch {return null;}};
const action = (a, label, disabled = false, extra = '') => `<button type="button" class="ic-action" data-imperial-action="${esc(JSON.stringify(a))}" ${disabled ? 'disabled' : ''} ${extra}>${label}</button>`;
const face = p => p ? `<img src="/assets/leaders/${esc(p.leaderKey)}-small.webp" alt="" loading="lazy">` : '';
const tint = c => /^#[0-9a-fA-F]{3,8}$/.test(String(c || '')) ? c : '#8a97a8';

const TABS = [['states', '城邦', 'citystate'], ['spies', '密使', 'spy'], ['cyber', '网络', 'network'], ['opinion', '舆论', 'horn'], ['tourism', '游观', 'compass'], ['citizens', '市民', 'people']];
const CS_ICON = {science: 'science', culture: 'mask', religion: 'flame', trade: 'coin', industry: 'gear', military: 'swords'};
const YIELD = {science: '科技', culture: '文化', faith: '信仰', gold: '金币', production: '生产力'};
const DISTRICT = {campus: '学院区', theater: '剧院广场', holy: '圣地', commercial: '商业中心', industrial: '工业区', barracks: '军营'};
const RANKS = ['初任', '熟练', '老练', '大师'];
const SPY_STATE = {idle: ['待命', 'idle'], mission: ['执行中', 'mission'], captured: ['被俘', 'captured'], dead: ['失踪', 'dead']};
const MISSION_ICON = {sources: 'ear', listening: 'ear', funds: 'coin', technology: 'science', sabotage: 'gear', unrest: 'horn', governor: 'crown', counterspy: 'shield'};
const SPECIALIST = {campus: ['学者', 'science'], holy: ['教士', 'flame'], barracks: ['军官', 'swords'], harbor: ['船长', 'anchor'], commercial: ['商人', 'coin'], industrial: ['工程师', 'gear'], theater: ['艺人', 'mask']};
const CYBER_ICON = {sigint: 'ear', datatheft: 'science', financial: 'coin', firewall: 'shield', disinformation: 'horn', gridstrike: 'active', c2jam: 'swords'};

let tab = 'states', picked = null;

function bind(root, p, {control, act, redraw}) {
  root.querySelectorAll('[data-imperial-action]').forEach(button => button.onclick = async () => {
    if (!control || button.disabled) return;
    button.disabled = true;
    try {await safeAct(act, JSON.parse(button.dataset.imperialAction), p.id);} finally {redraw?.();}
  });
}

/* ------------------------------------------------ city-states ------------------------------------------------ */
function knots(n) {
  return [1, 2, 3, 4, 5, 6].map(i => `<i class="${i <= n ? 'on' : ''}${i === 1 || i === 3 || i === 6 ? ' tier' : ''}"></i>`).join('') + (n > 6 ? `<small>+${n - 6}</small>` : '');
}
function bookmark(g, p, s) {
  const type = g.cityStates.types[s.type] || {}, war = s.wars.includes(p.id), n = s.envoys[p.id] || 0, lord = s.suzerain === p.id, lost = s.razed || s.capturedBy !== null;
  const groups=Object.entries(s.envoys||{}).filter(([,v])=>v>0).sort(([a,i],[b,j])=>(+b===p.id)-(+a===p.id)||j-i);
  const delegation=groups.slice(0,4).map(([id,count])=>{
    const o=g.players[id], me=+id===p.id, title=(me?'我方':o?.short||o?.name||'未知文明')+' · '+count+' 名使节';
    return `<span class="court-party${me?' ours':''}" title="${esc(title)}" style="--silk:${tint(o?.color)}">${'<i></i>'.repeat(Math.min(3,count))}<b>${count}</b></span>`;
  }).join('');
  const gift=lord&&!lost&&!war, quest=!lost&&s.quest;
  return `<button type="button" class="ws-mark court-niche${s.id===picked?' on':''}${lost?' lost':''}${gift?' mine':''}" data-cs-pick="${s.id}" style="--cst:${tint(type.color)}" aria-pressed="${s.id===picked}" aria-controls="bookmark-commission bookmark-dossier" aria-label="${esc(s.name)} · ${esc(type.name)}城邦 · 我方使节 ${n}${gift?' · 宗主贡品 '+offerings[s.type]:''}">
    <span class="court-vault"><i class="court-star">✦</i><i class="court-drape">${uiIcon(CS_ICON[s.type]||'citystate')}</i>
      <span class="court-offer" title="${gift?'宗主贡品 · '+offerings[s.type]:esc(s.name)}">${gift?objet(s.type):'<img alt="" src="/assets/scenery/citystate-v1.webp">'}</span>
      <i class="court-plinth"></i><span class="court-steps">${delegation}${groups.length>4?'+'+(groups.length-4):''}</span>
    </span>
    <span class="court-name">${esc(s.name)}</span><span class="court-type">${esc(type.name)} · ${lost?'失陷':war?'交战':gift?'我方宗主':'我方 '+n}</span>
    ${quest?`<i class="ws-mark-commission${quest.status==='completed'?' done':''}" title="${quest.status==='completed'?'委托已完成':'委托'}">${quest.status==='completed'?'✓':'◆'}</i>`:''}</button>`;
}
function questSlip(g, s) {
  const q = s?.quest;
  if (!q || s.razed || s.capturedBy !== null) return '';
  const done = q.status === 'completed', reward = q.reward?.envoys ?? 1;
  const tip = done ? '使节已派驻此城邦。' + (q.remaining > 0 ? ` ${q.remaining} 回合后更换委托。` : '')
    : `完成后直接向${s.name}派驻 ${reward} 名使节。剩余 ${q.remaining} 回合。`;
  return `<section class="ws-cs-quest${done ? ' done' : ''}" data-city-state-quest aria-label="${esc(s.name)}的委托" style="--cst:${tint(g.cityStates.types[s.type]?.color)}"><i class="ws-quest-stamp" aria-hidden="true">${uiIcon(done ? 'peace' : 'policy')}</i><span class="ws-cs-quest-title"><small>${esc(s.name)} · ${done ? '已完成' : '委托'}</small><b>${esc(q.label)}</b></span><span class="ws-cs-quest-reward" aria-label="${reward} 名使节${done ? '已获' : ''}">${uiIcon('envoy')}<b>+${reward}</b></span>${ruleHelp('城邦委托详情',tip)}</section>`;
}
function stateCard(g, p, s, {control, res}) {
  const type = g.cityStates.types[s.type] || {}, war = s.wars.includes(p.id), n = s.envoys[p.id] || 0, lord = g.players[s.suzerain], mine = s.capturedBy === p.id, t = time(g);
  const y = YIELD[type.yield] || '产出', d = DISTRICT[type.district] || '对应区域';
  const ladder = [[1, `首都 +2 ${y}`], [3, `每座有${d}的城市 +2 ${y}`], [6, `有${d}的城市再 +2 ${y}`]].map(([k, text]) => `<li class="${n >= k ? 'hit' : ''}"><b>${k}</b><span>${text}</span></li>`).join('') + `<li class="${s.suzerain === p.id ? 'hit' : ''}"><b>${uiIcon('crown')}</b><span>宗主：首都 +3 ${y}${s.suzerainBonus ? ` · <strong>${esc(s.suzerainBonus.title)}</strong>：${esc(s.suzerainBonus.description)}` : ''}</span></li>`;
  const rivals = Object.entries(s.envoys || {}).map(([id, k]) => [g.players[id], k]).filter(([o, k]) => o && k > 0).sort((a, b) => b[1] - a[1]).slice(0, 4);
  const btn = (a, icon, label, disabled, tip) => action(a, uiIcon(icon) + `<span>${label}</span>`, disabled, `title="${esc(tip || label)}" aria-label="${esc(label)}"`);
  const envoyBlock = cityStateEnvoyBlock(s, p.id, res?.envoys), truce = !war && cityStateTruceActive(s, p.id, t);
  const acts = s.razed ? '<p class="ws-note">已被摧毁</p>' : s.capturedBy !== null ? mine ? btn({type: 'liberateCityState', state: s.id}, 'liberate', '解放', !control) : '<p class="ws-note">已被占领</p>'
    : btn({type: 'sendCityEnvoy', state: s.id}, 'envoy', '派遣使节', !control || !!envoyBlock, envoyBlock || '派遣 1 名使节')
    + btn({type: 'levyCityState', state: s.id}, 'levy', '征用军队', !control || s.suzerain !== p.id || s.levyUntil > t, s.suzerain !== p.id ? '成为宗主后才能征用军队' : s.levyUntil > t ? '征用冷却中' : '征用该城邦的军队')
    + btn({type: war ? 'peaceCityState' : 'warCityState', state: s.id}, war ? 'peace' : 'war', war ? '议和' : '宣战', !control || truce, truce ? '停战保护中' : '');
  return `<article class="ws-cs-card${war ? ' war' : ''}" style="--cst:${tint(type.color)}" data-cs-card="${s.id}">
<header><i class="ws-cs-emb">${uiIcon(CS_ICON[s.type] || 'citystate')}</i><div><h3><button type="button" data-world-focus="${s.tile}" title="在地图上定位">${esc(s.name)}${uiIcon('pin')}</button></h3><small>${esc(type.name || '')}城邦${war ? ' · <em class="ws-war">交战中</em>' : ''}</small></div></header>
<div class="ws-cs-stats"><span title="人口">${uiIcon('people')}<b>${s.population || 1}</b></span><span title="领土">${uiIcon('hex')}<b>${s.territory?.length || 1}</b></span><span title="城防">${uiIcon('shield')}<b>${Math.ceil(s.hp)}</b><small>/200</small></span><span class="ws-lord" title="宗主">${uiIcon('crown')}<b>${esc(lord?.short || '无宗主')}</b></span></div>
<section class="ws-cs-envoys"><h4>我方使节 <b>${n}</b><span class="ws-knots">${knots(n)}</span></h4><ol class="ws-ladder">${ladder}</ol>
${rivals.length ? `<div class="ws-rivals" title="3 名以上且使节最多者成为宗主">${rivals.map(([o, k]) => `<span class="${o.id === s.suzerain ? 'lead' : ''}${o.id === p.id ? ' me' : ''}" style="--civ:${tint(o.color)}">${face(o)}<b>${k}</b><small>${esc(o.short || o.name)}</small></span>`).join('')}</div>` : '<p class="ws-note">尚无文明派驻使节</p>'}</section>
<footer class="ws-cs-acts">${acts}</footer></article>`;
}
const CITY_STATE_HELP = '影响力满 30 点获得 1 名使节。派驻 1 / 3 / 6 名解锁加成。使节至少 3 名且最多的文明成为宗主，可付费征用城邦军队。';
function statesPage(g, p, ctx) {
  const states = g.cityStates?.states || [], res = g.cityStates?.reserves.find(v => v.player === p.id), inf = Math.floor(res?.influence || 0);
  if (!states.some(s => s.id === picked)) picked = (states.find(s => s.suzerain === p.id) || states[0])?.id ?? null;
  const head = `<header class="ws-strip"><span class="ws-res">${uiIcon('envoy')}<b>${res?.envoys ?? '—'}</b><small>可用使节</small></span><span class="ws-inf" title="影响力每满 30 点获得 1 名使节"><small>影响力</small><i class="ws-bar"><em style="width:${Math.min(100, inf / 30 * 100)}%"></em></i><b>${inf}<small> / 30</small></b></span><span class="ws-count">已结识 <b>${states.length}</b> 个城邦</span>${ruleHelp('城邦规则',CITY_STATE_HELP)}</header>`;
  if (!states.length) return head + '<p class="ws-empty">尚未发现城邦</p>';
  const pick = states.find(s => s.id === picked);
  return head + `<div class="ws-cs"><div class="ws-shelf" role="group" aria-label="城邦书签"><div class="court-track"><button type="button" data-arc="-1" aria-label="上一座城邦">‹</button><div class="court-gallery">${states.map(s => bookmark(g, p, s)).join('')}</div><button type="button" data-arc="1" aria-label="下一座城邦">›</button></div><div id="bookmark-commission" class="ws-commission-slot">${questSlip(g,pick)}</div></div><div id="bookmark-dossier" class="ws-cs-slot">${stateCard(g, p, pick, {...ctx, res})}</div></div>`;
}

/* ------------------------------------------------ envoys (spies) ------------------------------------------------ */
function cityName(g, id) {return g.cities.find(c => c.id === id)?.name || (g.rememberedCities || []).find(c => c.id === id)?.name || '未知城市';}
function spiesPage(g, p, {control}) {
  const agents = g.espionage?.agents.filter(s => s.owner === p.id) || [], missions = g.espionage?.missions || {}, reports = (g.espionage?.reports || []).filter(r => r.player === p.id);
  const unlocked = p.civics?.includes('diplomacy');
  // The seat projection already culls hidden foreign cities. Include current sight as well as memory.
  const cities = [...g.cities.filter(c => c.owner === p.id), ...[...g.cities, ...(g.rememberedCities || [])].filter(c => c.owner !== p.id && c.owner >= 0 && p.relations?.[c.owner]?.status !== 'alliance')].filter((v, i, a) => a.findIndex(c => c.id === v.id) === i);
  const file = s => {
    const [label, state] = SPY_STATE[s.status] || ['—', 'idle'], m = missions[s.mission], left = s.status === 'mission' ? periods(g, s.readyAt) : 0, total = m?.turns || 1;
    const body = s.status === 'idle' ? `<div class="ws-dispatch"><label>${uiIcon('pin')}<select data-spy-city="${s.id}" ${!control ? 'disabled' : ''} aria-label="目标城市">${cities.map(c => `<option value="${c.id}">${esc(c.name)} · ${esc(g.players[c.owner]?.short)}</option>`).join('')}</select></label><label>${uiIcon('target')}<select data-spy-mission="${s.id}" ${!control ? 'disabled' : ''} aria-label="任务">${Object.entries(missions).map(([k, v]) => `<option value="${k}" ${k === 'counterspy' ? 'selected' : ''}>${v.name} · ${v.turns} 回合</option>`).join('')}</select></label><button type="button" data-spy-send="${s.id}" class="ic-action ws-go" ${!control ? 'disabled' : ''}>${uiIcon('envoy')}<span>调遣</span></button></div>`
      : s.status === 'mission' ? `<p class="ws-op">${uiIcon(MISSION_ICON[s.mission] || 'target')}<b>${esc(m?.name || s.mission)}</b><span>${esc(cityName(g, s.city))}</span></p><div class="ws-timer"><i><em style="width:${Math.max(4, Math.min(100, (1 - left / total) * 100))}%"></em></i><small>剩余 ${left} 回合</small></div>${action({type: 'recallSpy', spy: s.id}, uiIcon('liberate') + '<span>召回</span>', !control, 'class="ic-action ws-recall"')}`
        : s.status === 'captured' ? `<p class="ws-op">${uiIcon('lock')}<span>关押于 ${esc(g.players[s.captor]?.name || '他国')} · 可在外交交易中交换</span></p>` : '<p class="ws-op">在撤离中失踪</p>';
    return `<article class="ws-file" data-state="${state}"><span class="ws-file-tab">No.${String(s.id).padStart(2, '0')}</span><figure class="ws-file-photo">${uiIcon('spy', 'ws-silhouette')}</figure><div class="ws-file-body"><h4>密使 ${s.id}<small>${RANKS[s.level] || ''}</small><span class="ws-rank" title="等级 ${s.level + 1} / 4">${[0, 1, 2, 3].map(i => `<i class="${i <= s.level ? 'on' : ''}"></i>`).join('')}</span></h4>${body}</div><i class="ws-stamp">${label}</i></article>`;
  };
  return `<header class="ws-strip"><span class="ws-res">${uiIcon('spy')}<b>${agents.filter(s => s.status !== 'dead').length}</b><small>名在册密使</small></span>${unlocked ? '' : '<span class="ws-hint">需要市政《外交部门》</span>'}<span class="ws-grow"></span>${action({type: 'recruitSpy'}, uiIcon('people') + '<span>招募 · 120 金币</span>', !control || !unlocked, 'class="ic-action ws-recruit"')}</header>
<div class="ws-files">${agents.map(file).join('') || '<p class="ws-empty">情报部门尚无密使</p>'}</div>
<details class="ws-log"${reports.length ? '' : ' hidden'}><summary>${uiIcon('policy')}密报 <b>${reports.length}</b></summary><ul>${reports.slice(0, 8).map(r => `<li class="${r.success ? 'ok' : 'bad'}"><time>第 ${r.turn} 回合</time><span>${esc(cityName(g, r.city))}</span><p>${esc(r.text)}</p></li>`).join('')}</ul></details>`;
}

/* ------------------------------------------------ cyber: an old terminal ------------------------------------------------ */
// Phosphor terminal: the status line is a row of block meters, every operation is a program in a directory
// listing, running operations are processes and reports are the log. Same data hooks as the r3 board.
const meter = (n, max = 10) => {const k = Math.max(0, Math.min(max, Math.round(+n || 0))); return `<i class="on">${'▮'.repeat(k)}</i><i>${'▯'.repeat(max - k)}</i>`;};
function cyberPage(g, p, {control}) {
  const cy = g.cyber || {}, me = cy.self || {power: 0, defense: 0, compute: 0, capacity: 0}, ops = cy.operations || {}, mine = (cy.ops || []).filter(o => o.owner === p.id), met = (p.met || []).map(id => g.players[id]).filter(o => o?.alive), reports = cy.reports || [];
  const known = id => [...g.cities.filter(c => c.owner === id), ...(g.rememberedCities || []).filter(c => c.owner === id)].filter((v, i, a) => a.findIndex(c => c.id === v.id) === i);
  const scale = Math.max(10, me.compute, me.power, me.defense);
  const gauge = (label, value) => `<span class="ws-crt-gauge"><small>${label}</small><b>${value}</b><span class="ws-crt-meter" aria-hidden="true">${meter(value / scale * 10)}</span></span>`;
  const row = ([key, o]) => {const open = p.techs?.includes(o.tech), self = o.target === 'self';
    return `<li data-cyber-op="${key}" class="ws-crt-op${open ? '' : ' locked'}"><span class="ws-crt-exe">${esc(key.toUpperCase())}.EXE</span><b>${esc(o.name)}</b><small>${o.periods} 回合 · 成功率 ${Math.round((o.base || 0) * 100)}%</small><em>${open ? (self ? '作用于本国' : o.target === 'city' ? '目标：城市' : '目标：文明') : `拒绝访问 · 需要《${esc(TECHS[o.tech]?.name || o.tech)}》`}</em><p>${esc(o.description)}</p>${open ? `<div class="ws-op-go">${self ? '' : `<select data-cyber-player ${!control ? 'disabled' : ''} aria-label="目标文明">${met.map(o => `<option value="${o.id}">${esc(o.short || o.name)}</option>`).join('')}</select>${o.target === 'city' ? `<select data-cyber-city ${!control ? 'disabled' : ''} aria-label="目标城市">${met.flatMap(x => known(x.id).map(c => `<option value="${c.id}" data-owner="${x.id}">${esc(c.name)} · ${esc(x.short || '')}</option>`)).join('')}</select>` : ''}`}<button type="button" class="ic-action" data-cyber-send="${key}" ${!control || mine.length >= me.capacity ? 'disabled' : ''}>执行 ⏎</button></div>` : ''}</li>`;};
  return `<div class="ws-crt"><div class="ws-crt-bezel"><div class="ws-crt-screen">
<p class="ws-crt-title"><b>HEXNET</b> 国家网络终端 · ${esc(p.name)}<span>${me.capacity ? '在线' : '离线'}</span></p>
<header class="ws-crt-status">${gauge('算力', me.compute)}${gauge('攻击力', me.power)}${gauge('防御力', me.defense)}<span class="ws-crt-gauge"><small>行动名额</small><b>${mine.length}<small> / ${me.capacity}</small></b><span class="ws-crt-meter" aria-hidden="true">${meter(mine.length, Math.max(1, me.capacity))}</span></span></header>
${me.capacity ? '' : '<p class="ws-crt-warn">&gt; 尚未接入网络：研究《无线电》解锁信号截获；《计算机》之后开放数据窃取、金融攻击与主动防御。</p>'}
<p class="ws-crt-cmd">C:\\HEXNET\\行动&gt; DIR</p>
<ol class="ws-crt-dir">${Object.entries(ops).map(row).join('')}</ol>
<div class="ws-crt-cols"><section class="ws-crt-ps"><h5>&gt; 进行中 [${mine.length}]</h5><ul>${mine.map(o => `<li><span>${esc((o.op || '').toUpperCase())}</span><span>${esc(ops[o.op]?.name || o.op)} → ${esc(g.players[o.target]?.short || '')}</span><time>剩余 ${periods(g, o.readyAt)} 回合</time></li>`).join('') || '<li class="none">无进程</li>'}</ul></section><section class="ws-crt-log"><h5>&gt; 网络简报 [${reports.length}]</h5><ul>${reports.slice(-8).reverse().map(r => `<li class="${r.success ? 'ok' : 'bad'}"><time>T${r.turn}</time><p>${esc(r.text)}</p></li>`).join('') || '<li class="none">日志为空</li>'}</ul></section></div>
<p class="ws-crt-cmd">C:\\HEXNET&gt; <i class="ws-caret" aria-hidden="true"></i></p>
</div></div><footer class="ws-crt-plate"><i class="ws-crt-led${me.capacity ? ' on' : ''}" aria-hidden="true"></i><b>织网 · 第 Ⅰ 型</b><small>HEXNET TERMINAL · ${me.compute} 算力单元</small><span class="ws-crt-vents" aria-hidden="true"></span></footer></div>`;
}

/* ------------------------------------------------ opinion: a news ranking ------------------------------------------------ */
// A gazette front page: cities ranked by local opinion, each with a generated headline; any city whose
// foreign voices outweigh its own leads the page as an extra.
function opinionPage(g, p) {
  const rows = (g.opinion || []).filter(o => o.owner === p.id).sort((a, b) => b.local - a.local || b.own - a.own), max = Math.max(1, ...rows.map(o => o.own + o.foreign)), losing = rows.filter(o => o.foreign > o.own);
  const foeOf = o => o.foreignOwner !== null && o.foreignOwner !== undefined ? g.players[o.foreignOwner] : null;
  const headline = o => {const foe = foeOf(o); return o.foreign > o.own ? `${foe ? esc(foe.short || foe.name) + '的' : '外国'}声浪压过本国，忠诚每回合 ${o.loyalty || '流失'}` : o.amenities ? `舆论高涨，市民宜居 +${o.amenities}` : o.foreign > 0 ? `外国声浪 ${o.foreign} 渐起，本国仍占上风` : o.own >= 3 ? '本国声浪领跑，民心安定' : '民心平稳，暂无波澜';};
  const tile = o => g.cities.find(c => c.id === o.city)?.tile ?? '';
  return `<article class="ws-gz"><header class="ws-gz-mast"><small>第 ${g.turn} 期 · ${esc(p.name)}版</small><h3>列国舆情报</h3><small>舆情快报 · 每回合付印</small></header>
${losing.length ? `<p class="ws-gz-extra"><b>号外</b>${losing.length} 座城市的外国声浪压过本国：${losing.map(o => `<button type="button" data-world-focus="${tile(o)}">${esc(o.name)}</button>`).join('、')}</p>` : `<p class="ws-gz-lede">本期 ${rows.length} 座城市入榜。本地舆论来自人口、文化建筑、奇观与巨作；外国声浪盖过本国时，城市每回合流失忠诚。</p>`}
<ol class="ws-gz-rank">${rows.map((o, i) => {const foe = foeOf(o), total = Math.max(.001, o.own + o.foreign);
    return `<li class="${o.foreign > o.own ? 'losing' : ''}${i === 0 ? ' lead' : ''}" style="--own:${tint(p.color)};--foe:${tint(foe?.color || '#8a8478')}"><span class="ws-gz-no">${i + 1}</span><div class="ws-gz-copy"><button type="button" data-world-focus="${tile(o)}">${esc(o.name)}</button><p>${headline(o)}</p></div><div class="ws-gz-bar" title="本国 ${o.own} · 外国 ${o.foreign}"><span style="width:${Math.max(14, total / max * 100)}%"><i class="own" style="flex:${o.own || .001}"></i><i class="foe" style="flex:${o.foreign || .001}"></i></span><small>本国 ${o.own}${o.foreign ? ` · ${foe ? face(foe) + esc(foe.short || '') : '外国'} ${o.foreign}` : ''}</small></div><span class="ws-gz-score"><b>${o.local}</b><small>本地舆论</small></span><em class="ws-gz-tag ${o.loyalty < 0 ? 'bad' : o.amenities ? 'good' : ''}">${o.amenities ? '宜居 +' + o.amenities : o.loyalty ? '忠诚 ' + o.loyalty + ' / 回合' : '平稳'}</em></li>`;}).join('') || '<li class="ws-empty">暂无城市舆论记录</li>'}</ol>
<footer class="ws-gz-foot"><span>本报讯</span><span>排名按本地舆论；条形为本国与外国声浪之比</span></footer></article>`;
}

/* ------------------------------------------------ tourism ------------------------------------------------ */
function tourismPage(g, p) {
  const rows = g.tourism || [], mine = rows.find(t => t.player === p.id), others = rows.filter(t => t.player !== p.id), byOrigin = mine?.byOrigin || {};
  const totalVisiting = mine?.visiting ?? 0, victoryTarget = p.victory?.culture?.target ?? Math.max(1, ...others.map(t => (t.domestic || 0) + 1));
  const ours = id => Math.floor(byOrigin[id] || 0), dominant = others.filter(t => totalVisiting >= 1 && totalVisiting > t.domestic).length;
  return `<header class="ws-strip"><span class="ws-res">${uiIcon('people')}<b>${mine?.domestic ?? 0}</b><small>本土游客</small></span><span class="ws-res">${uiIcon('compass')}<b>${totalVisiting}<small> / ${victoryTarget}</small></b><small>外来总游客 / 胜利目标</small></span><span class="ws-res gold">${uiIcon('signature')}<b>${dominant}<small> / ${others.length}</small></b><small>文化主导</small></span><span class="ws-hint">吸引的外来总游客超越他国本土游客数，即可达成文化胜利。</span></header>
<div class="ws-cards">${others.map(t => {const o = g.players[t.player], n = ours(t.player), win = totalVisiting >= 1 && totalVisiting > t.domestic, share = Math.min(100, t.domestic ? totalVisiting / (t.domestic + 1) * 100 : totalVisiting ? 100 : 0);
    return `<article class="ws-postcard${win ? ' won' : ''}" style="--civ:${tint(o?.color)}"><span class="ws-stampframe">${face(o)}</span><div class="ws-pc-body"><h4>${esc(o?.name || '')}</h4><div class="ws-pc-row"><span>${uiIcon('compass')}该国贡献 <b>${n}</b></span><span>对方本土 <b>${t.domestic}</b></span></div><i class="ws-pc-bar"><em style="width:${share}%"></em></i><small>${win ? '外来总游客已超越对方本土游客' : `还差 ${Math.max(1, t.domestic + 1 - totalVisiting)} 名游客超越`}</small></div>${win ? '<i class="ws-postmark">文化主导</i>' : ''}</article>`;}).join('') || '<p class="ws-empty">尚未结识其他文明</p>'}</div>`;
}

/* ------------------------------------------------ citizens: one long ledger bar per city ------------------------------------------------ */
function citizensPage(g, p, {control}) {
  const cities = g.cities.filter(c => c.owner === p.id), withSlots = cities.filter(c => Object.keys(c.specialistSlots || {}).length), without = cities.filter(c => !Object.keys(c.specialistSlots || {}).length);
  const seats = c => Object.values(c.specialistSlots).reduce((n, v) => n + v, 0), used = c => Object.values(c.specialistsAssigned || {}).reduce((n, v) => n + v, 0);
  return `<header class="ws-strip"><span class="ws-res">${uiIcon('people')}<b>${withSlots.length}</b><small>座城市设有专家岗位</small></span><span class="ws-hint">专家来自学院区、圣地、商业中心等区域里的建筑；自动分配会与工作地块比较产出。</span></header>
<div class="ws-ledger">${withSlots.map(c => `<article class="ws-lrow" data-specialist-city="${c.id}" style="--civ:${tint(p.color)}"><button type="button" class="ws-lrow-name" data-world-focus="${c.tile}"><b>${esc(c.name)}</b><small>${uiIcon('people')}${c.population} 人口</small></button><input type="hidden" data-specialist-mode value="${c.specialistMode === 'manual' ? 'manual' : 'auto'}"><span class="ws-seg" role="group" aria-label="分配方式"><button type="button" data-seg="auto" class="${c.specialistMode !== 'manual' ? 'on' : ''}" ${!control ? 'disabled' : ''}>自动</button><button type="button" data-seg="manual" class="${c.specialistMode === 'manual' ? 'on' : ''}" ${!control ? 'disabled' : ''}>指定</button></span>
<div class="ws-slots">${Object.entries(c.specialistSlots).map(([key, n]) => `<label class="ws-slot${n ? '' : ' none'}"><i>${uiIcon(SPECIALIST[key]?.[1] || 'people')}</i><span>${esc(SPECIALIST[key]?.[0] || key)}</span><span class="ws-step"><button type="button" data-step="-1" ${!control || !n ? 'disabled' : ''} aria-label="减少">−</button><input type="number" min="0" max="${n}" value="${c.specialistsAssigned?.[key] || 0}" data-specialist-key="${key}" ${!control ? 'disabled' : ''}><button type="button" data-step="1" ${!control || !n ? 'disabled' : ''} aria-label="增加">+</button></span><small>/ ${n}</small></label>`).join('')}</div>
<span class="ws-lrow-fill" title="已分配 ${used(c)} / 岗位 ${seats(c)}"><b>${used(c)}</b><small>/ ${seats(c)}</small><i style="--f:${seats(c) ? used(c) / seats(c) * 100 : 0}%"></i></span><footer><button type="button" data-specialist-save class="ic-action" ${!control ? 'disabled' : ''}>应用</button></footer></article>`).join('') || '<p class="ws-empty">还没有城市设有专家岗位</p>'}</div>
${without.length ? `<p class="ws-hint wide">尚无专家岗位：${without.map(c => `<button type="button" class="ws-chip" data-world-focus="${c.tile}">${esc(c.name)}</button>`).join('')}</p>` : ''}`;
}

/* ------------------------------------------------ page ------------------------------------------------ */
export function mountWorldSystems(root, g, p, ctx) {
  const {control, act, redraw, focus} = ctx;
  if (ctx.task?.kind === 'envoy') { tab = 'states'; picked = ctx.task.state; }
  if (!TABS.some(([k]) => k === tab)) tab = 'states';
  const spyScope = JSON.stringify([g.id, p.id]);
  const previousPane = root.firstElementChild;
  const spyDrafts = new Map();
  if (tab === 'spies' && previousPane?.dataset.spyScope === spyScope) {
    for (const select of previousPane.querySelectorAll('[data-spy-city]')) {
      const mission = select.closest('.ws-dispatch').querySelector('[data-spy-mission]');
      spyDrafts.set(select.dataset.spyCity, {city: select.value, mission: mission.value});
    }
  }
  const counts = {states: g.cityStates?.states.length || 0, spies: (g.espionage?.agents || []).filter(s => s.owner === p.id && s.status !== 'dead').length, opinion: (g.opinion || []).filter(o => o.owner === p.id && o.foreign > o.own).length, tourism: 0, cyber: (g.cyber?.ops || []).filter(o => o.owner === p.id).length, citizens: 0};
  const page = {states: statesPage, spies: spiesPage, cyber: cyberPage, opinion: opinionPage, tourism: tourismPage, citizens: citizensPage}[tab](g, p, ctx);
  root.innerHTML = `<section class="ic-world ws" data-tab="${tab}"><nav class="ic-tabs ws-index" aria-label="档案分类">${TABS.map(([k, v, icon]) => `<button type="button" data-world-tab="${k}" class="${tab === k ? 'selected' : ''}" aria-pressed="${tab === k}">${uiIcon(icon)}<span>${v}</span>${counts[k] ? `<small class="${k === 'opinion' ? 'alert' : ''}">${counts[k]}</small>` : ''}</button>`).join('')}</nav><div class="ws-page">${page}</div></section>`;
  if (tab === 'spies') root.firstElementChild.dataset.spyScope = spyScope;
  root.querySelectorAll('[data-world-tab]').forEach(b => b.onclick = () => {if (tab === b.dataset.worldTab) return; tab = b.dataset.worldTab; redraw();});
  const wire = scope => {
    scope.querySelectorAll('[data-world-focus]').forEach(b => b.onclick = () => {const t = b.dataset.worldFocus; if (t !== '') focus(+t);});
    bind(scope, p, ctx);
  };
  const gallery=root.querySelector('.court-gallery');
  if(gallery){
    const items=[...gallery.children], align=b=>{if(b)gallery.scrollLeft=b.offsetLeft-(gallery.clientWidth-b.offsetWidth)/2;};
    align(gallery.querySelector('.on'));
    root.querySelectorAll('[data-arc]').forEach(btn=>btn.onclick=()=>{
      const i=items.findIndex(b=>b.classList.contains('on'));
      items[(i+Number(btn.dataset.arc)+items.length)%items.length]?.click();
    });
    items.forEach(b=>b.addEventListener('click',()=>align(b)));
  }
  root.querySelectorAll('[data-cs-pick]').forEach(b => b.onclick = () => {
    const id = +b.dataset.csPick; if (id === picked) return; picked = id;
    root.querySelectorAll('[data-cs-pick]').forEach(x => {const on = +x.dataset.csPick === id; x.classList.toggle('on', on); x.setAttribute('aria-pressed', String(on));});
    const slot = root.querySelector('.ws-cs-slot'), s = g.cityStates.states.find(v => v.id === id);
    const commission = root.querySelector('#bookmark-commission');
    if (commission && s) commission.innerHTML = questSlip(g,s);
    if (slot && s) {slot.innerHTML = stateCard(g, p, s, {...ctx, res: g.cityStates.reserves.find(v => v.player === p.id)}); wire(slot);}
  });
  root.querySelectorAll('[data-cyber-send]').forEach(btn => btn.onclick = async () => {
    if (!control) return;
    const card = btn.closest('[data-cyber-op]'), op = btn.dataset.cyberSend, player = card.querySelector('[data-cyber-player]'), city = card.querySelector('[data-cyber-city]'), a = {type: 'cyberOp', op, player: player ? +player.value : p.id};
    if (city && city.value) {a.city = +city.value; a.player = +city.selectedOptions[0].dataset.owner;}
    await safeAct(act, a, p.id); redraw();
  });
  root.querySelectorAll('[data-spy-city]').forEach(select => {
    const dispatch = select.closest('.ws-dispatch');
    const missions = dispatch.querySelector('[data-spy-mission]');
    const send = dispatch.querySelector('[data-spy-send]');
    const draft = spyDrafts.get(select.dataset.spyCity);
    const updateSend = () => {send.disabled = !control || !select.value || !missions.value;};
    const updateMissions = preferred => {
      const own = g.cities.some(c => c.id === +select.value && c.owner === p.id);
      missions.innerHTML = select.value ? Object.entries(g.espionage.missions)
        .filter(([key]) => own ? key === 'counterspy' : key !== 'counterspy' && (key !== 'rocketry' || g.espionage.rocketryTargets?.includes(+select.value)))
        .map(([key, v]) => `<option value="${key}">${v.name} · ${v.turns} 回合</option>`).join('') : '';
      // Expired options leave an empty selection rather than dispatching the default.
      if (preferred !== undefined) missions.value = preferred;
      updateSend();
    };
    if (draft) select.value = draft.city;
    updateMissions(draft?.mission);
    select.addEventListener('change', () => updateMissions());
    missions.addEventListener('change', updateSend);
    send.onclick = async () => {
      if (send.disabled) return;
      await safeAct(act, {type: 'spyMission', spy: +send.dataset.spySend, city: +select.value, mission: missions.value}, p.id);
      redraw();
    };
  });
  root.querySelectorAll('[data-specialist-city]').forEach(section => {
    const mode = section.querySelector('[data-specialist-mode]');
    section.querySelectorAll('[data-seg]').forEach(b => b.onclick = () => {mode.value = b.dataset.seg; section.querySelectorAll('[data-seg]').forEach(x => x.classList.toggle('on', x === b));});
    section.querySelectorAll('[data-step]').forEach(b => b.onclick = () => {const input = b.parentElement.querySelector('input'); input.value = Math.max(0, Math.min(+input.max, (+input.value || 0) + +b.dataset.step)); mode.value = 'manual'; section.querySelectorAll('[data-seg]').forEach(x => x.classList.toggle('on', x.dataset.seg === 'manual'));});
    section.querySelector('[data-specialist-save]').onclick = async () => {
      if (!control) return;
      const assignments = Object.fromEntries([...section.querySelectorAll('[data-specialist-key]')].map(i => [i.dataset.specialistKey, +i.value]));
      await safeAct(act, {type: 'setSpecialists', city: +section.dataset.specialistCity, mode: mode.value, assignments}, p.id); redraw();
    };
  });
  wire(root);
}
