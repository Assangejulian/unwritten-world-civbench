// Rendered offline with the same miniature geometry as the map.
const orders=new Set(['farm','mine','pasture','horse-ranch','camp','plantation','sericulture','fishery','lumbermill','well','quarry',
  'plantForest','clearMarsh','harvestResource','chop','repair','removeImprovement','buildRoad',
  'excavate','establishPark','concert','religiousHeal','theologicalDuel','buyLand','citizens']);
export function orderArt(key){
  if(key==='atomicbomb'||key==='hydrogenbomb'){
    const image='/assets/air-warfare/'+key+'-medal.webp';
    return `<img class="order-art" src="${image}" alt="" aria-hidden="true" style="width:26px;height:26px;object-fit:contain">`;
  }
  if(key==='buildDepot')return '<img class="order-art" src="/assets/fortifications/depot.webp" alt="" aria-hidden="true">';
  if(key==='report')return '<img class="order-art" src="/assets/unit-busts/journalist.webp" alt="" aria-hidden="true">';
  if(key==='trade')return '<img class="order-art" src="/assets/unit-busts/trader.webp" alt="" aria-hidden="true" style="border-radius:50%">';
  if(!orders.has(key))return '';
  return `<img class="order-art" src="/assets/order-models/${key}.webp" alt="" aria-hidden="true">`;
}
export function landButton(citizens,id){
  const label=citizens?'市民':'买地',key=citizens?'citizens':'buyLand';
  const action=id==null?'data-cw-land':`data-${citizens?'citizens':'buy-land'}="${Number(id)}" aria-pressed="false"`;
  return `<button type="button" class="land-toggle" ${action} title="${label}" aria-label="${label}">${orderArt(key)}</button>`;
}
