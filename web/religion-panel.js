import {RELIGIONS} from '/rules.mjs';
const escape=v=>String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
export function religionMarkup(game,p){
 const records=(game.religions?.religions||[]).filter(r=>game.players[r.founder]?.victory),progress=p.victory?.religion;
 return `<section class="religion-overview"><h3 class="section-label">信仰与宗教胜利</h3><p class="modal-intro">半数以上人口归信即确立主流信仰；经由传教、邻城辐射与商路流转，使所有存续文明（含本国）过半城市信奉吾教，即可竟全功。</p>${progress?`<p>本国已归化 ${progress.converted} / ${progress.total} 个文明 · 信仰 ${Math.floor(p.faith||0)}</p>`:''}<div class="government-list">${records.map(r=>`<article class="government-option"><strong>${escape(r.name)}</strong><small>${escape(game.players[r.founder]?.name)} · ${r.cities} 座主流城市 · ${r.followers} 位信众<br>${escape(RELIGIONS[r.key]?.description)}</small></article>`).join('')||'<p>尚无文明创立宗教。</p>'}</div><p class="inspector-note">凡有主流宗教之城，建神社可征传教士，筑寺庙且修习对应市政可征使徒与审判官；各兵种按招募次数递增。使徒传播该城主流信仰，审判官仅净除己方城池异教。</p></section>`;
}
export function cityReligionMarkup(game,c){
 const rows=Object.entries(c.followers||{});if(!rows.length)return '';
 return `<section class="city-religion"><h3 class="section-label">本城信众 · 人口 ${c.population}</h3><p class="inspector-note">${rows.map(([id,n])=>`${id==='secular'?'世俗人口':escape(game.religions?.religions.find(r=>r.founder===+id)?.name||RELIGIONS[game.players[+id]?.religion]?.name||'未定信仰')} ${n}`).join(' · ')}<br>主流：${c.religion!=null?escape(game.religions?.religions.find(r=>r.founder===c.religion)?.name||RELIGIONS[game.players[c.religion]?.religion]?.name):'暂无'}</p></section>`;
}
