// Struck metal, fired pottery and gilt offerings. All paint servers are local to a miniature.
let serial = 0;
export const offerings = {
  military:'金盔', culture:'里拉琴', trade:'丰饶金瓮', science:'浑天仪', religion:'圣火灯', industry:'铸造锤',
  jar:'彩绘双耳瓶', tablet:'铭文碑', blade:'青铜剑', seal:'日轮金饰'
};
export function objet(key) {
  const id='votive'+(++serial), gold=`url(#${id}a)`, ceramic=`url(#${id}b)`;
  const ring=(x,y,r)=>`<circle cx="${x}" cy="${y}" r="${r}" fill="${gold}" stroke="#673815" stroke-width="1.2"/><circle cx="${x}" cy="${y}" r="${r*.72}" fill="none" stroke="#fff1ad"/>`;
  const vase=`<path fill="none" stroke="${gold}" stroke-width="5" d="M31 23C4 1 7 50 30 52M49 23C76 1 73 50 50 52"/>
    <path fill="${ceramic}" d="M27 13H53Q43 24 54 29C77 45 45 61 51 71H29C35 61 3 45 26 29Q37 24 27 13Z"/>
    <path d="M27 14H53M29 69H51M27 29Q40 33 53 29M22 49Q40 54 58 49" fill="none" stroke="${gold}" stroke-width="4"/>
    <path d="M19 37Q40 42 61 37M20 45Q40 50 60 45" fill="none" stroke="#36201a" stroke-width="3"/><path fill="${gold}" d="M34 42l6 -7 6 7 -6 9Z"/>`;
  const form={
    jar:vase,
    trade:vase+Array.from({length:14},(_,i)=>ring(i<7?27+i*4:52+(i%4)*6, i<7?12-(i*7%5):68-(i%3)*5,5)).join(''),
    military:`<path d="M31 26Q51 -2 71 43Q64 0 25 7L11 17L26 27" fill="#af3d24" stroke="#e39342" stroke-width="2"/>
      <path d="M38 21Q65 22 62 50L56 67L43 74L41 56L50 49L45 43L34 45L32 59L26 58L25 45L17 42Q14 24 38 21Z"/>
      <path d="M19 37L31 42L50 38L62 41M36 23Q49 28 49 38" fill="none" stroke="#fff4bf" stroke-width="2"/>${ring(55,44,5)}`,
    culture:`<path stroke="${gold}" stroke-width="3" d="M15 23H65"/>${Array.from({length:7},(_,i)=>`<path stroke="#ffdc87" stroke-width="1.3" d="M${25+i*5} 21v36"/>`).join('')}
      <path d="M11 16Q18 4 25 16C4 40 38 44 25 52Q40 61 55 52C42 44 76 40 55 16Q62 4 69 16C76 35 53 39 64 57Q40 86 16 57C27 39 4 35 11 16Z"/>${ring(40,62,7)}${ring(16,16,4)}${ring(64,16,4)}`,
    science:`<path d="M36 54H44L47 66L60 71H20L33 66Z"/><g fill="none" stroke="${gold}" stroke-width="3.8" transform="rotate(-32 40 34)"><circle cx="40" cy="34" r="26"/><ellipse cx="40" cy="34" rx="13" ry="26"/><ellipse cx="40" cy="34" rx="31" ry="9"/><path d="M40 1V67"/></g>${ring(40,34,7)}`,
    religion:`<path d="M40 4C48 25 67 24 51 44L32 44C17 32 35 25 40 4" fill="#f18a33"/><path d="M41 20Q56 38 40 43Q29 37 41 20" fill="#fff5ac"/><path d="M11 40H69Q65 53 47 55L45 64L57 70H23L35 64L33 55Q15 53 11 40Z"/><path d="M16 45H64" stroke="#70411e" stroke-width="3"/>${ring(40,48,6)}`,
    industry:`<path d="M18 49H68L58 59L59 65L70 70H22L32 65L34 59Z"/><g transform="rotate(34 40 30)"><path d="M36 19H44V68H36Z" fill="${ceramic}"/><path d="M14 13H56L68 24L45 30H14Z"/><path d="M18 16H55" stroke="#fff5c4" stroke-width="3"/></g>`,
    blade:`<g transform="rotate(32 40 40)"><path d="M40 1L48 23L44 54H36L32 23Z" fill="#77b3aa"/><path d="M40 3L39 54" stroke="#ebdaa2" stroke-width="2"/><path d="M21 51Q40 55 59 51L56 59H44V74H36V59H24Z"/>${ring(40,73,5)}</g>`,
    tablet:`<path fill="${ceramic}" d="M17 69V18L27 9H56L63 20V69Z"/><path d="M23 61V21L30 15H51L57 21V61Z" fill="none" stroke="${gold}" stroke-width="3"/>${[24,34,44].map(y=>`<path d="M29 ${y}l5 6 5-6m2 0 5 6 5-6" stroke="#efd390" stroke-width="2.7" fill="none"/>`).join('')}`,
    seal:ring(40,40,32)+Array.from({length:12},(_,i)=>`<path transform="rotate(${30*i} 40 40)" d="M40 13L45 26L40 34L35 26Z" fill="#804126"/>`).join('')+ring(40,40,10)
  };
  return `<svg viewBox="0 0 80 80" aria-hidden="true" class="votive-art"><defs><linearGradient id="${id}a" x2=".87" y2=".5"><stop stop-color="#7c4317"/><stop offset=".23" stop-color="#ffdf80"/><stop offset=".4" stop-color="#fff6c4"/><stop offset=".6" stop-color="#e6aa3c"/><stop offset=".84" stop-color="#985420"/><stop offset="1" stop-color="#fad978"/></linearGradient><linearGradient id="${id}b"><stop stop-color="#351b1c"/><stop offset=".36" stop-color="#ec9562"/><stop offset=".73" stop-color="#974229"/><stop offset="1" stop-color="#3a201d"/></linearGradient></defs><g fill="${gold}" stroke="#693918" stroke-linejoin="round" stroke-width=".85">${form[key]||vase}</g></svg>`;
}
