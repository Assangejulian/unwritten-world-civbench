// A native modal blocks map input while the player decides. Cancel is the safe default;
// state invalidation can close the prompt without ever approving the quoted order.
let pending;
export function dismissConstructionConsent(){pending?.(false);}
export function confirmConstructionClearance({item,resource,icon,queued,harvest,removal,message,accept}){
  dismissConstructionConsent();
  return new Promise(resolve=>{
    const d=document.createElement('dialog');
    d.className='construction-consent';d.setAttribute('aria-labelledby','construction-title');
    d.innerHTML='<div class="site-confirm-content"><span class="site-resource-stamp" aria-hidden="true"></span><h2 id="construction-title"></h2></div><div class="site-consent-actions"><button type="button" data-site-cancel autofocus>取消</button><button type="button" data-site-accept></button></div>';
    const find=s=>d.querySelector(s);find('.site-resource-stamp').textContent=icon||'◇';
    find('h2').textContent=message??(removal?`拆除${removal}？保留资源和道路，耗尽移动力，不消耗建造次数。`:harvest?`永久移除${resource}，${harvest}？`:queued?`${item}开工时移除${resource}？`:`移除${resource}，建造${item}？`);
    find('[data-site-accept]').textContent=accept??(removal?'拆除':harvest?'收获':queued?'加入队列':'移除并开工');
    let done=false;const finish=value=>{if(done)return;done=true;pending=null;if(d.open)d.close();d.remove();resolve(value);};
    find('[data-site-accept]').onclick=()=>finish(true);find('[data-site-cancel]').onclick=()=>finish(false);
    d.addEventListener('cancel',e=>{e.preventDefault();finish(false);});
    d.addEventListener('keydown',e=>{e.stopPropagation();if(e.key==='Escape'){e.preventDefault();finish(false);}});
    d.addEventListener('click',e=>{if(e.target===d){const b=d.getBoundingClientRect();if(e.clientX<b.left||e.clientX>b.right||e.clientY<b.top||e.clientY>b.bottom)finish(false);}});
    document.body.append(d);pending=finish;d.showModal();find('[data-site-cancel]').focus({preventScroll:true});
  });
}
