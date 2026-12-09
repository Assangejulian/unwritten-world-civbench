// A native modal blocks map input while the player decides. Cancel is the safe default;
// state invalidation can close the prompt without ever approving the quoted order.
let pending;
export function dismissConstructionConsent(){pending?.(false);}
export function confirmConstructionClearance({item,resource,icon,city,tile,queued}){
  dismissConstructionConsent();
  return new Promise(resolve=>{
    const d=document.createElement('dialog');
    d.className='construction-consent';d.setAttribute('aria-labelledby','construction-title');
    d.setAttribute('aria-describedby','construction-description');
    d.innerHTML='<div class="site-confirm-ribbon">工 务 署　/　选 址 复 核</div><div class="site-confirm-content"><div class="site-resource-stamp" aria-hidden="true"></div><div><small class="site-location"></small><h2 id="construction-title"></h2></div></div><p id="construction-description"></p><div class="site-consent-actions"><button type="button" data-site-cancel autofocus>保留资源，重选地块</button><button type="button" data-site-accept></button></div>';
    const find=s=>d.querySelector(s);find('.site-resource-stamp').textContent=icon||'◇';
    find('.site-location').textContent=city+'  ·  地块 '+tile;
    find('h2').textContent='移除'+resource+'，建造'+item+'？';
    find('p').textContent=queued?'仅加入队列时，地块不会变化。轮到这个项目正式开工时，'+resource+'才会被永久移除，不会获得收获收益。':'在此开工会永久移除'+resource+'，地块上将出现施工地基。移除不会获得收获收益。';
    find('[data-site-accept]').textContent=queued?'确认，加入队列':'确认移除并开工';
    let done=false;const finish=value=>{if(done)return;done=true;pending=null;if(d.open)d.close();d.remove();resolve(value);};
    find('[data-site-accept]').onclick=()=>finish(true);find('[data-site-cancel]').onclick=()=>finish(false);
    d.addEventListener('cancel',e=>{e.preventDefault();finish(false);});
    d.addEventListener('keydown',e=>{e.stopPropagation();if(e.key==='Escape'){e.preventDefault();finish(false);}});
    d.addEventListener('click',e=>{if(e.target===d){const b=d.getBoundingClientRect();if(e.clientX<b.left||e.clientX>b.right||e.clientY<b.top||e.clientY>b.bottom)finish(false);}});
    document.body.append(d);pending=finish;d.showModal();find('[data-site-cancel]').focus({preventScroll:true});
  });
}
