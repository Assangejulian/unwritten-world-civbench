// A completed wonder follows the current owner of its surviving host city.
export function operationalWonder(game,key,owner){
 const wonder=game.wonders[key],city=wonder&&game.cities.find(city=>city.id===wonder.city);
 return !!wonder&&!!city&&city.owner===owner;
}
