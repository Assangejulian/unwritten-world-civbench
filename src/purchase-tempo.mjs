import {UNITS} from './rules.mjs';

export const PURCHASE_TEMPO_RULES=1;
const COUNT_LIMIT=2000;

function purchaseGroup(item,currency){
  const spec=Object.hasOwn(UNITS,item)?UNITS[item]:null;
  if(!spec)return null;
  if(currency==='gold'&&!spec.civilian&&!spec.religious&&!spec.faithOnly)return 'military';
  if(currency==='faith'&&spec.religious)return 'religious';
  return null;
}
function roundLedger(g,p){return p?.purchaseTempo?.turn===g.turn?p.purchaseTempo:null;}

// A nation can spread ordinary orders across rounds, but it cannot reset the price across its cities.
// Integer percentages preserve the already rounded and discounted quote for unpenalized orders.
export function purchaseTempoQuote(g,p,item,currency,baseCost){
  const group=g.settings?.purchaseTempoRules===PURCHASE_TEMPO_RULES?purchaseGroup(item,currency):null;
  const previous=group?(roundLedger(g,p)?.[group]||0):0;
  const n=group==='religious'?Math.max(0,previous-1):previous;
  const percent=group==='religious'?100+20*n+6*n*(n-1):100+30*n+5*n*(n-1);
  const cost=n?Math.ceil(baseCost*percent/100):baseCost;
  return {cost,rushFee:cost-baseCost};
}
export function recordPurchaseTempo(g,p,item,currency){
  if(g.settings?.purchaseTempoRules!==PURCHASE_TEMPO_RULES)return;
  const group=purchaseGroup(item,currency);
  if(!group)return;
  const ledger=roundLedger(g,p)||{turn:g.turn,military:0,religious:0};
  ledger[group]=Math.min(COUNT_LIMIT,ledger[group]+1);
  p.purchaseTempo=ledger;
}
export function validatePurchaseTempo(g){
  const version=g.settings.purchaseTempoRules;
  if(version!==undefined&&version!==PURCHASE_TEMPO_RULES)throw Error('Invalid purchase tempo rules.');
  for(const p of g.players){
    const ledger=p.purchaseTempo;
    if(ledger===undefined)continue;
    if(version!==PURCHASE_TEMPO_RULES||!ledger||typeof ledger!=='object'||Array.isArray(ledger)||
      Object.keys(ledger).length!==3||!Number.isSafeInteger(ledger.turn)||ledger.turn<1||ledger.turn>g.turn||
      ![ledger.military,ledger.religious].every(n=>Number.isSafeInteger(n)&&n>=0&&n<=COUNT_LIMIT))throw Error('Invalid purchase tempo ledger.');
  }
}
