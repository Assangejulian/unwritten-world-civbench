// Not a seat, a barbarian army, or a city-state ID. Individual cities retain
// their own accounts and contested allegiance while territorial ownership is neutral.
export const FREE_CITY_OWNER=-1000000;
export const FREE_CITY_FACTION=Object.freeze({id:FREE_CITY_OWNER,independent:true,name:'自由城市',short:'自由城市',symbol:'◇',color:'#a49a88',secondaryColor:'#504d45'});
export const isFreeCity=c=>c?.owner===FREE_CITY_OWNER;
