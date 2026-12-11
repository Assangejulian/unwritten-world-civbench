const ICONS={culture:'m-lyre',science:'science',diplomacy:'diplomacy',religion:'faith',domination:'banners',score:'m-seal'};
export const victoryIcon=type=>ICONS[type]||'m-seal';

const summaries={
 tourists:n=>n.remaining?`距文化胜利还差 ${n.remaining} 名外来游客`:'已达文化胜利门槛',
 'known-tourists':n=>n.remaining?`距超过已知文化防线还差 ${n.remaining} 名外来游客`:'已超过已知文化防线',
 distance:n=>`星际远征预计 ${n.eta} ${n.clock==='periods'?'周期':'回合'}抵达`,
 projects:n=>`距科技胜利还差 ${n.remaining} 个太空项目`,
 points:n=>`距外交胜利还差 ${n.remaining} 点`,
 capitals:n=>`距征服胜利还差 ${n.remaining} 座原始首都`,
 civilizations:n=>`距宗教胜利还差 ${n.remaining} 个文明`
};
const units={tourists:'外来游客','known-tourists':'外来游客 / 已知门槛',distance:'星际远征航程',projects:'太空项目',points:'外交胜利点',capitals:'原始首都',civilizations:'已转化文明'};

export function mountVictoryNotice(root) {
  const button=root.querySelector('button'), svg=button.querySelector('use'), title=button.querySelector('span');
  const detail=root.querySelector('[data-victory-detail]'), heading=detail.querySelector('strong'), figures=detail.querySelector('span');
  let rendered='', pinned=false, inside=false, keyboard=false, dismissed=false;
  const setOpen=()=>{
    const open=!root.hidden&&!dismissed&&(pinned||inside||keyboard);
    detail.hidden=!open;
    button.setAttribute('aria-expanded',String(open));
  };
  root.addEventListener('pointerenter',e=>{if(e.pointerType!=='mouse')return;inside=true;dismissed=false;setOpen();});
  root.addEventListener('pointerleave',e=>{if(e.pointerType!=='mouse')return;inside=false;setOpen();});
  button.addEventListener('focus',()=>{keyboard=button.matches(':focus-visible');dismissed=false;setOpen();});
  button.addEventListener('blur',()=>{keyboard=false;setOpen();});
  button.addEventListener('click',()=>{if(pinned){pinned=false;dismissed=true;}else{pinned=true;dismissed=false;}setOpen();});
  // Close even for a pointer-hover popup without focus, before page hotkeys.
  window.addEventListener('keydown',e=>{
    if(e.key!=='Escape'||detail.hidden||!root.getClientRects().length||document.querySelector('dialog[open]'))return;
    dismissed=true;pinned=false;setOpen();e.preventDefault();e.stopPropagation();
  },true);
  document.addEventListener('pointerdown',e=>{if(pinned&&!root.contains(e.target)){pinned=false;setOpen();}});
  return notice=>{
    const stamp=notice?JSON.stringify(notice):'';
    if(stamp===rendered)return;
    rendered=stamp;
    root.hidden=!notice;
    if(notice){
      svg.setAttribute('href',`#i-${victoryIcon(notice.type)}`);
      title.textContent=notice.unit==='known-tourists'?`${notice.name} · 逼近文化防线`:`${notice.name} · 接近${notice.label}胜利`;
      heading.textContent=summaries[notice.unit]?.(notice)||`接近${notice.label}胜利`;
      figures.textContent=`${units[notice.unit]||'进度'} ${notice.current} / ${notice.target}`;
    }else{
      pinned=inside=keyboard=dismissed=false;
      title.textContent='';
    }
    setOpen();
  };
}
