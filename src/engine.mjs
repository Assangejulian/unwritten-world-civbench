import {canShareUnitTile,cityAircraft,deploymentFree,NUCLEAR_DEVICES,nuclearOrigin,nuclearKey,nuclearTotal,returnWarhead,FORT_RELIEF} from './rules.mjs';
import {reconcileDepot,validateDepots,unitCooldown} from './warfare.mjs';
import {visibleGeography} from './geography.mjs';
import {supplyNetwork,supplyReport,supplyRank,supplyPenalty,settleSupply,fieldUnit} from './supply-lines.mjs';
import {victoryOutcomeFor,victoryThreatFor} from './victory-notice.mjs';
import {matchHistoryView,extraReviewDue,recordExtraReview,validateExtraReview} from './match-history.mjs';
import {initializeArchaeology,archaeologyAt,battlefieldAt,recordBattlefield,recordCombatLoss} from './archaeology.mjs';
import {automated,districtVariant,specialtyDistrictSlots,usesSpecialtySlot,NATURAL_WONDERS,naturalTileBonus,WORLD_RAINFALL,RESOURCE_ABUNDANCE,resourceRevealed,POWER_DEMAND,PLANT_FUEL,tileAppeal,unitRoleClass} from './rules.mjs';
import {initializeNaturalWonders,validateNaturalWonders,discoverNaturalWonders,naturalTileProjection,naturalWonderView,naturalAdjacency,canBuildTransportOn,naturalUnitCombat,naturalUnitMove,naturalUnitHeal,naturalCityBonuses} from './natural-wonders.mjs';
import {SPACE_RACE_VERSION,validateSpaceRace,hasSpaceRace,launchExpedition,advanceExpeditions,expeditionProgress,scienceComplete,spaceRaceView,canAccelerateExpedition,accelerateExpedition,flightSpeed,remainingSupportSlots,spaceProjects,lastSpaceProject,nextSpaceProject} from './space-race.mjs';
import {VICTORY_NAMES,VICTORY_TYPES,victoryOptions,victoryEnabled,victoryWindowOpen,initializeVictoryRules,awardDiplomaticPoints,settleDiplomaticMilestones,diplomaticProgress,diplomaticLedger,DIPLOMATIC_RESEARCH,DIPLOMATIC_TARGET} from './victory-rules.mjs';
import {unitHasRanged} from './rules.mjs';
import {contactExploration} from './contact-exploration.mjs';
import {assignCivPalette,deriveSecondary} from './civ-colours.mjs';
import {civilianMissionGoals,civilianMissionActions,applyCivilianMission,siegeSupport,hasArtifactRoom} from './civilian-missions.mjs';
import {initializeGovernors,grantGovernorPlazaTitle,governorTitles,governorAt,governorHas,activeGovernor,governorLoyalty,governorBonus,governorProduction,governorActions,applyGovernorAction,governorsTurn,governorView} from './governors.mjs';
import {CITY_WORK_FOCUS,validWorkFocus,workWeights,focusScore,SPECIALISTS,specialistSlots,assignSpecialists,setSpecialists,initializeTourism,tourismTurn,tourismView,visitingTourists,domesticTourists} from './citizens-tourism.mjs';
import {ownersAtWar,cityStateOwner,stateForOwner,initializeCityStates,discoverCityStates,suzerain,suzerainNames,suzerainTier,charterCombat,charterProduction,suzerainUniqueBonus,suzerainNationalEffects,cityStateBonuses,cityStateActions,applyCityStateAction,cityStatesTurn,cityStatesView,stateDefense} from './city-states.mjs';
import {creditCityStateQuest,cityStateQuestHints} from './city-state-quests.mjs';
import {emergencyLiberationRecipient} from './emergencies.mjs';
import {FREE_CITY_OWNER,FREE_CITY_FACTION,isFreeCity} from './free-city-owner.mjs';
import {validateFreeCities,secedeCity,settleFreeCities,freeCityView,freeCityEconomy,freeCityDefense} from './free-cities.mjs';
import {initializeEspionage,spyCapacity,spyActions,applySpyAction,espionageTurn,espionageView} from './espionage.mjs';
import {epochScope,epochView,specUtility,epochCityBonuses,epochUnitCombat,epochEvent,epochPeriod,epochWorldPeriod,refreshEpoch,refreshAllEpoch,validateEpoch,recordTradeRoute,registerLegacy,epochState} from './epoch.mjs';
import {cyberActions,applyCyberAction,cyberView,cyberIntel,computeOf} from './cyber.mjs';
import {opinionView,projectCityOpinion} from './opinion.mjs';
import {epochHooks} from './epoch-hooks.mjs';
import {allocateLuxuries} from './luxury-allocation.mjs';
import {RETIRED_POLICIES} from './rules.mjs';
import {plunderOptions,plunderTrade,visibleTradeRoutes} from './trade-security.mjs';
import {tradeGeometry,newTradeDuration} from './trade-network.mjs';
import {tradeDestination,tradeDestinations,tradeContact,validTraderTarget,validPost,countsForTrade,usesStateTrade} from './trade-destinations.mjs';
import {tradeLedger,ownTradeRoutes} from './trade-yields.mjs';
import {TRADER_RULES,usesTraders,routeConflict,restingTrader,traderSlotsUsed,removeTradeRoutes,reconcileIdleTraders,advanceTradeRoutes,returnTraders,validateTraders,tradeTraderTile} from './traders.mjs';
import {initializeCourt,noticeSettlement,promiseIncident,courtView,courtActions,courtTurn,applyCourtAction,isFriend,allianceCityBonus,allianceCombat} from './court.mjs';
import {initializeEncounters,validateEncounters,publicEncounterTile,encountersTurn,clearEmptyCamps,isCampGuard,barbarianPlayer,visitVillage,spendVillageReserves} from './encounters.mjs';
import {religionActions,cityFaithPurchaseActions,pantheonEffect,applyReligionAction,religionTileYield,holyPantheonAdjacency,religionCityBonuses,religionCombatBonus,religionMovement,religionIgnoresTerrain,religionWonderMultiplier,worshipOperational,religionChoiceUtility,religionBelief,canRecruitReligious,unitReligionSource} from './religion.mjs';
import {religionCapacity,independentReligions,affiliateReligion,affiliationStatus,religionIntelAllowed,religionIntelligence,religionWarBonus} from './religion.mjs';
import {WATERWORKS_RULES,waterworksEnabled,waterworkItem,aqueductSite,smallFreshLake,canalPorts,validCanalPorts,damSite,validDamEdges,navalTile,navalStepAllowed} from './waterworks.mjs';
import {TACTICAL_SIGHT_RULES,aerialSight,clearTerrainSight,clearFiringLine,terrainSightEnabled} from './tactical-sight.mjs';
import {riverBlocks,unitDetected,withTacticalCache,zocField,zocSources,stopInZoc,movementBlocked,hostileSeaCost,cityUnderSiege,siegeProjection} from './movement-rules.mjs';
import {GREAT_PEOPLE,initializeHeritage,heritageUnitIdentity,displacesGreatPerson,normalizeWonderState,legacyWonderOrder,reconcileHeritagePolicies,validateHeritage,heritageView,heritageEffects,heritageTradePath,heritageLoyaltyFloor,heritagePeriod,heritageActions,heritageDestinations,recruitGreatPerson,passGreatPerson,moveGreatWork,repairWonder,validWonderPlacement,greatWorkYields,cityMuseumThemed,heritageCityBonuses,heritageTileModifiers,heritageTileYield,heritageDamage,heritageKillReward,heritageCityDefense,heritageProductionMultiplier,heritageCompleted,activateGreatPerson,heritageCombatBonus,heritageAura,heritageMovementBonus,evacuateGreatPeople,wonderAIUtility,duplicateHeritageNavy,heritageRelicsOnDeath,operationalWonder} from './heritage.mjs';
import {baseItem,hasBuilding,contentEligible,replacementFor,UNIQUE_UNITS,uniqueEnabled} from './unique-content.mjs';
import {militaryPolicyMultiplier,traditionIndex,unitMovement,siegeMatchesWall,veteranCombatBonus,combatDamage} from './rules.mjs';
import {leaderInstant,uniqueCityBonuses,productionCompleted,unitProduced,conquestEffects,killEffects,uniquePeriod,operationalBuilding,healEligible,uniqueCombatBonus} from './leader-events.mjs';
import {maxUnitHp,attackRange,canAttackUnit,nuclearStock,nuclearRange,nuclearFootprint,nuclearPreview,cityAirBase,airDefenders} from './air-warfare.mjs';
import {invalidateFleets,carrierFor,deckAircraft,deckAvailable,freeDeckSlots,carrierBusy,groupFor,fleetDisks,fleetReach,fleetRange,fleetStrength,fleetStatus,validateDecks} from './carrier-groups.mjs';
import {routeKnowledgeChanged} from './campaign.mjs';
import {engineerPlan} from './engineer-ai.mjs';
import {productionUpkeep,militaryCosts,militaryFinance as financeState,settleMilitaryPay} from './military-economy.mjs';
import {accord,armsLaw,resolution,unitUpkeep,movementStepLimit} from './rules.mjs';
import {retireEliminatedDiplomacy,envoyDestination,maintainFortresses} from './warfare.mjs';
import {surveyGeography,diplomaticIntelligence,repairCongressContacts,rememberCityAppearance,validateCityAppearances} from './intelligence.mjs';
import {initializePolitics,politicalStatus,changePolitics,politicsContext,politicalActions,validatePolitics} from './politics.mjs';
import {initializeCongress,congressTurn,congressEffects,congressActions,castCongressVote,congressView,validateCongress,diplomaticFavorIncome,settleDiplomaticFavor} from './congress.mjs';
import {governmentSlots,MAX_CIVILIZATIONS,civilizationTemplate,eraScore,purchaseCost} from './rules.mjs';
import {initializeTerritories,transferCityTerritory,relocateCapital} from './territory.mjs';
import {PURCHASE_TEMPO_RULES,purchaseTempoQuote,recordPurchaseTempo,validatePurchaseTempo} from './purchase-tempo.mjs';
import {initializeReligion,updateFollowers,religionTargets,spreadReligion,religiousRecruitmentCost,religiousRecruitmentQuote,religionTurn,religionView} from './religion.mjs';
import {withObservedEpochSpecs,VERSION,MAP_SIZES,CIVS,TECHS,CIVICS,UNITS,BUILDINGS,WONDERS,PROJECTS,PRODUCTION,POLICIES,GOVERNMENTS,RELIGIONS,RESOURCES,IMPROVEMENTS,YIELD_KEYS,ERAS,dist,isWater,GAME_SPEEDS,gamePace,developmentFactor,purchaseBase,researchCost,researchPath,productionCost,improvementFor,resourceImprovement,canChop,featureWork,harvestSpec,canRemoveImprovement,districtStage,civilizationEra,POWER_PLANTS,canEmbark,unitTransport,oceanTech,civ6Rules,UNIT_ESCALATION,productionQueueConflict} from './rules.mjs';
export {improvementFor} from './rules.mjs';
import {PATRON_SITES,patronSiteAllowed} from './rules.mjs';
import {CITY_MAX_HP,cityWallCapacity,cityWallTier,WALL_TIERS,WALL_REPAIR,cityAttackDamage,cityDamageMultiplier,wallDamageMultiplier,occupationUnit,siegeSupportEligible,siegeAidFits,canonicalTileKey,DIRECTIONS} from './rules.mjs';
import {VETERAN_TRAITS,VETERAN_RANK_XP,addUnitExperience,carrierCapacity,veteranCapacity,veteranChoices,VETERAN_TRAINING_SECONDS} from './rules.mjs';
import {strengthAdjustment} from './rules.mjs';
import {generateMap,populateLandforms,neighbors,tilesInRange,tileYield,seedNumber,gameRandom,indexMap} from './world.mjs';
import {cityGrowth,movementDuration,leaderFor,nationalEffects,LEADERS,LEGACY_LEADERS,selectLeaderKeys,NATIONAL_POLICIES,NATIONAL_STRATEGIES} from './rules.mjs';
import {developmentPlan,militaryAssessment} from './strategy.mjs';
import {normalizeAiAlgorithm,migrateAiState,attitudeTurn,personality,operationFor,warHint,peaceHint,opinionHint,unitPreference,attitudeView,intelView,OPS,reserveFor} from './ai.mjs';
import {geopoliticalContext,publicEmpireScore,scoreBreakdown,compareEmpireScore,strategicBalance} from './geopolitics.mjs';
import {defenseSituation,campaignPosture,routeGuidance,settlementGuidance,marchCenter,occupationPosts,postPosition} from './campaign.mjs';
import {improvementName} from './rules.mjs';
import {migrateController} from './environment/controllers.mjs';
import {ageNaturalDiscovery,ageExploration,settleAgeMoments,ageTurn,chooseAgeBonus,ensureAges,validateAges,migrateLegacyAges,agesView,ageView,ageRecord,ageBoost,ageBuild,recordRoutePairs,remoteCity,ageCityBonuses,ageUnitBonus} from './ages.mjs';
import {domesticSituation,localRecruitment,operationalFortress,citizenPressures,loyaltyStatus,loyaltyView,occupationOptions,OCCUPATION_PERIODS,OCCUPATION_POLICIES} from './domestic.mjs';
import {historicalIdentity,historicalNation} from './nations.mjs';
import {nameNewCity} from './city-naming.mjs';
import {POWER_GRID_VERSION,usesPowerGrid,validatePowerGrid,dispatchPower,POWER_CAPACITY} from './power-grid.mjs';
import * as stockMaintenance from './strategic-stock.mjs';
import {stockOf,stockCap,STOCK_RULES,stockRules,stockCost,stockShortfall,spendStock,settleStock,settleUnitMaintenance,maintenanceResource,stockSummary,stockLedger,stockPressure,cityStateSupplies,availableStock,committedStockMap,STRATEGIC_KEYS} from './strategic-stock.mjs';
import {envoyBudget,effectiveSupplies,treatyGoldDelta,recommendedAidTerms,recommendedTerms,normalizeTerms,campaignFor} from './peace-terms.mjs';
import {warCauses,protectionTargets,protectorateBonus,stateLiberationAgenda,initializeWarfare,cityAttacked,canEnterTerritory,protectedEnvoy,peaceRemaining,truceRemaining,WAR_RULES,diplomaticSummary,publicDiplomacy,beginWar,propose,answerProposal,sendEnvoy,envoyDispatch,envoyArrival,envoyKilled,capitalAgenda,diplomacyTurn,fortressStatus,fieldActions,applyFieldAction,roadMultiplier,timeOf,aidAssessment,voteAid,connectRoad,allowBorderExit,aidMissionOptions,jointWarAssessment,jointWarAllowed} from './warfare.mjs';

import {disasterReliefActions,applyDisasterRelief} from './disaster-relief.mjs';
import {initializeClimate,validateClimate,settleClimate,climateView,climateTileState,climateTileYield,climateCityYield,climateBuildReason,climateProductionUtility,climateSitePenalty,climateDanger,recaptureCarbon,recordDeforestation,coastalWorkBlocked} from './climate.mjs';

const gameTime=g=>g.realtime?.time??g.turn*20;
const distance=(g,a,b)=>dist(a,b,g.map);
const round=n=>Math.round(n*100)/100;
const EMPTY_ARR=Object.freeze([]);
const ALL_YIELD_KEYS=[...YIELD_KEYS,'tourism'];
const sum=(a,k)=>a.reduce((s,v)=>s+(v[k]||0),0);
const aliveUnits=g=>g.units.filter(u=>u.hp>0);
const hasTechSets=new WeakMap(),hasCivicSets=new WeakMap();
function arrSet(wm,arr){let e=wm.get(arr);if(!e||e.len!==arr.length){e={len:arr.length,set:new Set(arr)};wm.set(arr,e);}return e.set;}
const has=(p,k)=>arrSet(hasTechSets,p.techs).has(k)||arrSet(hasCivicSets,p.civics).has(k);
function citiesById(g){const cache=evaluationCaches.get(g);if(cache?.citiesById)return cache.citiesById;const m=new Map();for(const c of g.cities)m.set(c.id,c);if(cache)cache.citiesById=m;return m;}
function ownedCities(g,p){const cache=evaluationCaches.get(g);if(cache){if(!cache.citiesByOwner){const m=new Map();for(const c of g.cities){let a=m.get(c.owner);if(!a)m.set(c.owner,a=[]);a.push(c);}cache.citiesByOwner=m;}return (cache.citiesByOwner.get(p.id)||EMPTY_ARR).slice();}return g.cities.filter(c=>c.owner===p.id);}
function ownedUnits(g,p){const cache=evaluationCaches.get(g);if(cache){if(!cache.unitsByOwner){const m=new Map();for(const u of g.units)if(u.hp>0){let a=m.get(u.owner);if(!a)m.set(u.owner,a=[]);a.push(u);}cache.unitsByOwner=m;}return (cache.unitsByOwner.get(p.id)||EMPTY_ARR).slice();}return g.units.filter(u=>u.owner===p.id&&u.hp>0);}
const eligible=(p,item)=>!((item.tech&&!has(p,item.tech))||(item.civic&&!has(p,item.civic)));
const advances=p=>[...p.techs.map(k=>TECHS[k]),...p.civics.map(k=>CIVICS[k])].filter(Boolean);
const wallCapacity=cityWallCapacity;
// Both clocks record attacks in simulation seconds. A partial period never counts as a quiet turn.
export function wallRepairStatus(g,c){
  if(g.settings?.wallRepair!==1||c.owner<0)return;
  const capacity=wallCapacity(c),damage=capacity-c.walls;
  if(!(damage>0))return;
  const period=g.realtime?.period||20,elapsed=c.lastAttackedAt===undefined?Infinity:gameTime(g)-c.lastAttackedAt;
  const seconds=Math.max(0,Math.ceil(3*period-elapsed-1e-7)),turns=Math.ceil(seconds/period),underSiege=cityUnderSiege(g,c);
  const wait=g.realtime&&!g.turnOrder&&g.settings.playMode!=='turns'?seconds+' 秒':turns+' 回合';
  const reason=underSiege?'围城中，无法修复':seconds?'需再连续 '+wait+'未受击':'';
  return {capacity,damage,cost:productionCost(g,WALL_REPAIR,null,c),underSiege,seconds,turns,ready:!reason,reason};
}
function recordCityHit(g,c){
  c.lastAttackedAt=gameTime(g);
  if(c.production?.item===WALL_REPAIR)c.production.cost=orderCost(g,c);
}
const tileOf=(g,entity)=>g.map.tiles[entity.tile];
// Per-search occupancy index. Valid only while no unit moves (inside reachable/evaluation scopes).
let occupancyScope=null;
function occupancyFor(g){return occupancyScope&&occupancyScope.g===g&&occupancyScope.units===g.units?occupancyScope:null;}
function buildOccupancy(g){const byTile=new Map(),reserved=new Map(),byId=new Map();for(const v of g.units){if(!byId.has(v.id))byId.set(v.id,v);if(!(v.hp>0))continue;let here=byTile.get(v.tile);if(!here)byTile.set(v.tile,here=[]);here.push(v);if(['move','rebase'].includes(v.activity?.action.type)){let r=reserved.get(v.activity.to);if(!r)reserved.set(v.activity.to,r=[]);r.push(v);}}return {g,units:g.units,byTile,reserved,byId};}
const visibleSets=new WeakMap();
// p.visible is replaced, never mutated in place, so the array identity keys the set.
function visibleSet(p){let set=visibleSets.get(p.visible);if(!set){set=new Set(p.visible);visibleSets.set(p.visible,set);}return set;}
export function linkedPartner(g,u){if(u?.linkedUnit!==undefined){const index=occupancyFor(g);if(index){const v=index.byId.get(u.linkedUnit);return v&&v.linkedUnit===u.id&&v.owner===u.owner&&v.hp>0&&u.hp>0?v:undefined;}}return u?.linkedUnit===undefined?undefined:g.units.find(v=>v.id===u.linkedUnit&&v.linkedUnit===u.id&&v.owner===u.owner&&v.hp>0&&u.hp>0);}
export function clearBrokenLinks(g){for(const u of g.units)if(u.linkedUnit!==undefined&&!linkedPartner(g,u))delete u.linkedUnit;}
export function movementAllowance(g,u,effects){
 const partner=linkedPartner(g,u),e=g.players[u.owner]?.ageEffects;
 const extra=e?.monument&&u.type==='builder'?1:e?.lantern&&u.pilgrimAge===g.ages.index?2:
   e?.waters&&(UNITS[u.type].domain==='sea'||unitTransport(u,tileOf(g,u)))?2:
   e?.corsair&&UNITS[u.type].domain==='sea'?1:0;
 return extra+(u.greatPerson&&tileOf(g,u)?.road?4:unitMovement(u,g.players[u.owner],gameTime(g),partner?.tile===u.tile?partner:null,effects))+heritageMovementBonus(g,u)+religionMovement(g,u)+naturalUnitMove(g,u)+(u.veteranTraits?.includes('helmsman')&&UNITS[u.type].domain==='sea'?1:0);}
function unlinkUnit(g,u){const partner=linkedPartner(g,u);if(partner){delete partner.linkedUnit;if(partner.activity?.action.type==='move'&&u.activity?.action.type==='move'&&partner.activity.from===u.activity.from&&partner.activity.to===u.activity.to){delete partner.activity;partner.cooldownUntil=Math.max(partner.cooldownUntil||0,gameTime(g)+.5);}}delete u.linkedUnit;}
// Why two units cannot (or can no longer) form a link; '' when canLinkUnits holds.
export function linkFailureReason(g,u,v){if(canLinkUnits(g,u,v))return '';if(!v||v.hp<=0)return '编队伙伴已不存在。';if(u.linkedUnit!==undefined||v.linkedUnit!==undefined)return '编队一方已在其他编队中，编队最多两人。';if(v.activity||v.acted||v.moves<=0)return `编队伙伴（#${v.id}）本回合已行动或移动力耗尽。`;if(u.activity||u.acted||u.moves<=0)return '发起单位本回合已行动或移动力耗尽。';if(distance(g,tileOf(g,u),tileOf(g,v))>1)return `编队伙伴（#${v.id}）已不在相邻地块。`;return '只能链接相邻空闲的己方陆军与支援单位，编队最多两人。';}
export function canLinkUnits(g,u,v){return !!u&&!!v&&u.id!==v.id&&u.owner===v.owner&&u.hp>0&&v.hp>0&&u.linkedUnit===undefined&&v.linkedUnit===undefined&&!u.activity&&!v.activity&&!u.acted&&!v.acted&&u.moves>0&&v.moves>0&&!receivingTreatment(g,u)&&!receivingTreatment(g,v)&&![u,v].some(x=>['sea','air'].includes(UNITS[x.type].domain)||x.type==='envoy'||unitTransport(x,tileOf(g,x)))&&!!UNITS[u.type].civilian!==!!UNITS[v.type].civilian&&distance(g,tileOf(g,u),tileOf(g,v))<=1;}
export {deploymentFree};
export function tileReserved(g,tile,except=[],entrant=null){
  const index=occupancyFor(g),list=index?index.reserved.get(tile):g.units;
  return !!list&&list.some(v=>v.hp>0&&v.activity?.to===tile&&!except.includes(v.id)&&!canShareUnitTile(entrant,v)&&
    (v.activity.action.type==='move'||v.activity.action.type==='rebase'&&!cityAircraft(g.map.tiles[tile],v)));
}
function citySlotFree(g,p,t){
  return cityAirBase(g,p.id,t)&&!g.units.some(v=>v.hp>0&&UNITS[v.type].domain==='air'&&
    (v.tile===t.id||v.activity?.action.type==='rebase'&&v.activity.to===t.id));
}
export function operationalAirport(g,p,t){return !!t&&t.owner===p.id&&t.district?.item==='airport'&&!t.pillaged&&g.cities.some(c=>c.id===t.district.city&&c.owner===p.id&&hasBuilding(c,'airport'));}
// Air missions keep their home slot until the aircraft actually leaves.
function airportSpace(g,p,t){
  if(!operationalAirport(g,p,t))return null;
  const city=g.cities.find(c=>c.id===t.district.city);
  let capacity=BUILDINGS.airport.airSlots;
  for(const key of ['hangar','terminal']){
    if(!hasBuilding(city,key))break;
    capacity+=BUILDINGS[key].airSlots;
  }
  let slots=capacity;
  for(const v of g.units){
    if(v.hp<=0)continue;
    if(v.tile===t.id||v.activity?.to===t.id&&['move','rebase'].includes(v.activity.action.type)){
      if(v.owner!==p.id||UNITS[v.type].domain!=='air')return null;
      if(--slots===0)return null;
    }
  }
  return {slots,capacity};
}
export function operationalAirBase(g,p,u){const carrier=carrierFor(g,u);return carrier?!carrier.activity:cityAirBase(g,p.id,tileOf(g,u))||operationalAirport(g,p,tileOf(g,u));}
// Air missions cross terrain but still respect neutral airspace and cylindrical seams.
export function flightAllowed(g,p,u,target,knownOnly=false){
 const from=tileOf(g,u),n=distance(g,from,target);let endQ=target.q;
 if(g.map.wrapX)endQ=[target.q-g.map.width,target.q,target.q+g.map.width].sort((a,b)=>(Math.abs(a-from.q)+Math.abs(a+target.r-from.q-from.r))-(Math.abs(b-from.q)+Math.abs(b+target.r-from.q-from.r)))[0];
 for(let i=1;i<=n;i++){const f=i/n,q=from.q+(endQ-from.q)*f,r=from.r+(target.r-from.r)*f,y=-q-r;let x=Math.round(q),z=Math.round(r),yy=Math.round(y);const dx=Math.abs(x-q),dz=Math.abs(z-r),dy=Math.abs(yy-y);if(dx>dy&&dx>dz)x=-yy-z;else if(dz>dy)z=-x-yy;const actual=g.map.index[canonicalTileKey(x,z,g.map)];if(!actual)return false;const t=knownOnly&&!visibleSet(p).has(actual.id)?p.knownTiles?.[actual.id]:actual;if(t&&!canEnterTerritory(g,u,t))return false;}
 return true;
}
export function rebaseTargets(g,p,u){
 if(UNITS[u.type]?.domain!=='air'||u.owner!==p.id||u.acted||u.moves<=0||g.realtime&&(u.moveUntil||0)>gameTime(g)||carrierFor(g,u)?.activity)return [];
 const targets=[],from=tileOf(g,u);
 const add=(tile,slots=1,carrier=null,capacity=1)=>{
   if(!slots||tile.id===u.tile)return;
   const d=distance(g,from,tile);
   if(d>UNITS[u.type].rebaseRange+(p.ageEffects?.earthrise?4:0)||!flightAllowed(g,p,u,tile,true))return;
   targets.push({tile:tile.id,...(carrier?{carrier:carrier.id}:{}),slots,capacity:carrier?carrierCapacity(carrier):capacity,distance:d,seconds:Math.max(2,d*.4)});
 };
 for(const t of g.map.tiles){
   if(t.district?.item!=='airport'||t.id===u.tile)continue;
   const space=airportSpace(g,p,t);
   if(space)add(t,space.slots,null,space.capacity);
 }
 for(const city of ownedCities(g,p)){
   const t=tileOf(g,city);
   if(citySlotFree(g,p,t))add(t);
 }
 for(const ship of ownedUnits(g,p))if(ship.id!==u.carrierId&&UNITS[ship.type].airCapacity)add(tileOf(g,ship),freeDeckSlots(g,ship,u.id),ship);
 return targets;
}
function leaderParts(p,time,forceActive=false){const leader=leaderFor(p);return [leader.passive,(forceActive||(p.leaderAbility?.activeUntil||0)>time)?leader.active:null].filter(Boolean);}
export function leaderCityBonuses(g,p,c,forceActive=false){
  const flat={},multipliers={},t=tileOf(g,c),peace=!Object.values(p.relations).some(r=>r.status==='war');
  const count=when=>{
    if(when==='capital')return Number(c.isCapital&&c.originalOwner===p.id);
    if(when==='river')return Number(t.river);if(when==='coast')return Number(neighbors(g.map,t).some(isWater));
    if(when==='capitalOrWalls')return Number(c.isCapital&&c.originalOwner===p.id||operationalBuilding(g,c,'walls'));if(when==='war')return Number(!peace);if(when==='peace')return Number(peace);if(when==='religion')return Number(!!p.religion&&c.religion===p.id);
    if(['campus','holy','industrial','commercial','theater','harbor','walls'].includes(when))return Number(operationalBuilding(g,c,when));
    if(['route','domesticRoute','foreignRoute'].includes(when))return Math.min(4,g.routes.filter(r=>r.from===c.id&&r.owner===p.id&&countsForTrade(g,r,when)).length);
    const match={workedMine:n=>n.improvement==='mine',workedPasture:n=>n.improvement==='pasture',workedHillFarm:n=>n.hill&&n.improvement==='farm',workedHill:n=>n.hill}[when];
    return match?Math.min(4,(c.worked||[]).filter(id=>(when==='workedHill'||!g.map.tiles[id].pillaged)&&match(g.map.tiles[id])).length):0;
  };
  for(const part of leaderParts(p,gameTime(g),forceActive))for(const rule of part.cities||[]){const n=count(rule.when);for(const [key,value]of Object.entries(rule.flat))flat[key]=(flat[key]||0)+n*value;for(const [key,value]of Object.entries(rule.multipliers))multipliers[key]=(multipliers[key]||0)+n*value;}
  return {flat,multipliers};
}
export function leaderUnitBonus(g,u,defending=false,forceActive=false){
  const p=g.players[u.owner];if(!p||UNITS[u.type].civilian||unitTransport(u,tileOf(g,u)))return 0;
  const s=UNITS[u.type],t=tileOf(g,u),cavalry=s.class==='cavalry',melee=unitRoleClass(u.type)==='melee',home=t.owner===p.id;
  const conditions={cavalry,cavalryOpen:cavalry&&!isWater(t)&&!t.hill&&!t.feature,melee,meleeOrCavalry:melee||cavalry,assault:!defending&&(melee||cavalry),homeDefense:defending&&home,cavalryHomeDefense:defending&&home&&cavalry,siege:!!s.siege,cavalryOrSiege:cavalry||s.siege,hillDefense:defending&&t.hill};
  return leaderParts(p,gameTime(g),forceActive).flatMap(part=>part.units||[]).reduce((sum,rule)=>sum+(conditions[rule.when]?rule.combat:0),0);
}
export function leaderAbilityUtility(g,p){
  const leader=leaderFor(p);if(!leader.active)return ownedCities(g,p).length?120:-100;
  let utility=0;const time=gameTime(g),base=nationalEffects(p,time),active=leader.effects;
  for(const c of ownedCities(g,p)){
    const y=cityYields(g,c),before=leaderCityBonuses(g,p,c),after=leaderCityBonuses(g,p,c,true);
    for(const key of [...YIELD_KEYS,'tourism'])utility+=Math.max(0,(after.flat[key]||0)-(before.flat[key]||0))+y[key]*Math.max(0,(active[key]||0)+(after.multipliers[key]||0)-(before.multipliers[key]||0))/Math.max(.5,1+(base[key]||0));
    if(c.production)utility+=Math.max(0,productionMultiplier(p,c.production.item,time,true)-productionMultiplier(p,c.production.item,time))*y.production*2;
    if(c.occupation>0&&leader.active.instant?.occupationRelief)utility+=12;
    if(uniqueEnabled(p)){const instant=leader.active.instant;if(instant?.loyalty&&(!instant.occupationRelief||c.occupation>0))utility+=Math.min(instant.loyalty,100-c.loyalty)*.5;if(instant?.wonderAndWallProgressCycles&&c.production&&(PRODUCTION[c.production.item]?.kind==='wonder'||['walls','medievalwalls','renaissancewalls','steelwalls'].includes(baseItem(c.production.item))))utility+=Math.min(Math.max(0,orderCost(g,c)-c.production.progress),y.production*instant.wonderAndWallProgressCycles)*.6;}
  }
  const war=Object.values(p.relations).some(r=>r.status==='war');
  for(const u of ownedUnits(g,p).filter(u=>(!UNITS[u.type].civilian||uniqueEnabled(p)&&leader.active.instant?.unitClass==='cavalryOrMedical'&&UNITS[u.type].medical)&&!unitTransport(u,tileOf(g,u)))){
    if(war)utility+=Math.max(0,leaderUnitBonus(g,u,false,true)-leaderUnitBonus(g,u))+Math.max(0,leaderUnitBonus(g,u,true,true)-leaderUnitBonus(g,u,true))+(active.combat||0)+(UNITS[u.type].domain==='sea'?active.navalCombat||0:0);
    const instant=leader.active.instant;if(instant?.heal&&(!instant.homeOnly||tileOf(g,u).owner===p.id)&&(!uniqueEnabled(p)||healEligible(g,p,u,instant)))utility+=Math.min(instant.heal,maxUnitHp(u.type)-u.hp);
  }
  if(uniqueEnabled(p)){const instant=leader.active.instant;if(instant?.scienceBurst&&p.research)utility+=instant.scienceBurst*(1+civilizationEra(p)*.35)*.4;if(instant?.tourismPerTheater)utility+=Math.min(8,ownedCities(g,p).filter(c=>hasBuilding(c,'theater')).length)*instant.tourismPerTheater*.2;if(active.congressVotes&&g.congress&&!g.congress.current&&g.congress.nextTurn-g.turn<=leader.duration/20)utility+=20;}
  return utility>0?Math.min(150,30+utility*3):-100;
}
// Presentation events are transient and never change saves or combat randomness.
const visualJournals=new WeakMap();
let visualEpoch=0;
function visualJournal(g){if(!visualJournals.has(g))visualJournals.set(g,{epoch:++visualEpoch,sequence:0,events:[]});return visualJournals.get(g);}
const seesVisualActor=(g,actor,view,visible)=>actor.owner===view||visible.has(actor.tile)&&unitDetected(g,actor,view);
function validRecordedPath(g,actor,{from,path}){
  return Array.isArray(path)&&path.length>1&&path[0]===from&&path.at(-1)===actor.tile&&
    path.every(id=>Number.isInteger(id)&&g.map.tiles[id]?.id===id);
}
function visibleMoveStart(g,actor,path,view,visible,first=0){
  let index=path.length-1;
  // Walk back from the seen destination. A fogged/undetected waypoint breaks
  // the route; never reconnect the visible parts across that break.
  while(index>first){
    const tile=path[index-1];
    if(!visible.has(tile)||dist(g.map.tiles[tile],g.map.tiles[path[index]],g.map)!==1||UNITS[actor.type]?.submarine&&!unitDetected(g,{...actor,tile},view))break;
    index--;
  }
  return index;
}
export function visual(g,kind,actor,details={}){
  const journal=visualJournal(g),audience=[],moveVisibleFrom={};
  const move=kind==='move',recorded=move&&validRecordedPath(g,actor,details);
  for(const p of g.players){
    const view=p.id,visible=visibleSet(p);
    if(kind==='site'&&details.action==='complete'&&actor.owner!==view)continue;
    if(kind==='village'&&actor.owner!==view)continue;
    if(!seesVisualActor(g,actor,view,visible)||details.target&&!seesVisualActor(g,details.target,view,visible))continue;
    if(move&&actor.owner!==view){
      if(!recorded)continue;
      const first=visibleMoveStart(g,actor,details.path,view,visible);
      if(first===details.path.length-1)continue;
      moveVisibleFrom[view]=first;
    }
    audience.push(view);
  }
  const {activity:ignoredActorActivity,...safeActor}=actor,safeDetails={...details};
  // Realtime logs the start, turn and city-state builders log completion.
  // Preserve the project even when the last charge removes its actor.
  if(kind==='work'&&actor.type==='builder'&&details.action==='improve'){
    const item=actor.activity?.action?.item??g.map.tiles[actor.tile]?.improvement;
    if(typeof item==='string'&&Object.hasOwn(IMPROVEMENTS,item))safeDetails.item=item;
  }
  // Preserve the surface at contact even if the unit disembarks later.
  const transport=UNITS[actor.type]&&unitTransport(actor,g.map.tiles[actor.tile]);
  if(transport)safeActor.transport=transport;
  if(recorded)safeDetails.path=details.path.slice();
  if(details.target){const {activity:ignoredTargetActivity,...target}=details.target;safeDetails.target=target;}
  journal.events.push({id:++journal.sequence,kind,actor:{...safeActor,...(UNITS[actor.type]?.rangedTech?{ranged:unitHasRanged(g.players[actor.owner],actor.type)}:{})},turn:g.turn,time:g.realtime?.time,...safeDetails,audience,moveVisibleFrom});
  journal.events=journal.events.slice(-1024);
}
function visualSnapshot(g,view,visible,journal){
  const events=[];
  for(const entry of journal.events){
    if(view>=0&&(!entry.audience.includes(view)||!seesVisualActor(g,entry.actor,view,visible)||
      entry.target&&!seesVisualActor(g,entry.target,view,visible)))continue;
    const {audience,moveVisibleFrom,...e}=entry;
    if(view>=0&&e.actor.owner!==view&&e.kind==='work'&&e.action==='improve')delete e.item;
    const enemyMove=view>=0&&e.kind==='move'&&e.actor.owner!==view;
    if(enemyMove){
      const first=moveVisibleFrom[view];
      if(!Number.isInteger(first))continue;
      const current=visibleMoveStart(g,e.actor,e.path,view,visible,first);
      if(current===e.path.length-1)continue;
      e.path=e.path.slice(current);e.from=e.path[0];
      if(current>0)e.partial=true;
      // A formation event does not itself authorize disclosure of a companion.
      delete e.linkedWith;
    }
    e.actor=projectUnit(g,e.actor,view);
    if(enemyMove)delete e.actor.linkedUnit;
    if(e.target)e.target=projectUnit(g,e.target,view);
    events.push(e);
  }
  return {...journal,view,events};
}
// News has subjects, distinct from recipients (e.g. several delegates may receive an appeal).
function newsAudience(g,subjects){
  return g.players.filter(o=>subjects.every(id=>!g.players[id]||o.id===id||o.met.includes(id))).map(o=>o.id);
}
export function event(g,type,text,player=null,tile=null,involved=null,subjects=null){migrateLegacyAges(g);
  const p=player===null?null:g.players[player];
  const goal=type==='city'&&/建立了/.test(text)?'city':type==='greatperson'&&/加入了/.test(text)?'greatperson':type==='conquest'&&/占领了/.test(text)?'conquest':type==='wonder'&&/建成了世界奇观/.test(text)?'wonder':type==='religion'&&/创立了/.test(text)?'religion':null;
  if(p&&goal==='wonder')ageRecord(g,p,['firstWonder'],'firstWonder');
  if(p&&goal)ageRecord(g,p,[goal],`${goal}:${goal==='religion'?p.id:goal==='greatperson'?text:tile??text}`);
  const extra=(Array.isArray(involved)?involved:Number.isInteger(involved)&&involved>=0?[involved]:[]).filter((id,i,a)=>Number.isInteger(id)&&id>=0&&id<g.players.length&&a.indexOf(id)===i);
  // Discovering an old battlefield must not reveal its unseen combat log.
  const witnesses=(type==='battle'||type==='conquest')&&tile!==null?g.players.filter(o=>o.visible.includes(tile)&&
    [player,...extra].every(id=>!g.players[id]||o.id===id||o.met.includes(id))).map(o=>o.id):null;
  const audience=subjects?newsAudience(g,subjects):null;
  g.events.unshift({id:g.eventId++,turn:g.turn,type,text,player,tile,...(extra.length?{involved:extra}:{}),...(witnesses?{witnesses}:{}),...(audience?{audience}:{})});g.events=g.events.slice(0,220);
  if(p&&(goal==='city'||goal==='greatperson'||goal==='conquest'))settleAgeMoments(g);
}
function visibleEvents(g,p,visible){
  const unknown=p?g.players.filter(o=>o.id!==p.id&&!p.met.includes(o.id)):[];
  return g.events.filter(e=>{
    if(!p)return true;
    if(e.type==='explore')return e.player===p.id;
    if(g.players[e.player]&&e.player!==p.id&&!p.met.includes(e.player))return false;
    if(e.audience&&(!Array.isArray(e.audience)||!e.audience.includes(p.id)))return false;
    // Older saves have no audience on global broadcasts. Never replay anonymous launches.
    if(!e.audience&&(e.player===null||e.type==='diplomacy')){
      if(e.player===null&&e.type==='space'&&e.text.startsWith('检测到一支'))return false;
      if(unknown.some(o=>e.text.includes(o.name)||(' '+e.text).includes(' '+o.short+' ')||e.text.includes(' '+o.short+'。')))return false;
    }
    if(e.player===p.id||e.player===null||Array.isArray(e.involved)&&e.involved.includes(p.id))return true;
    if(e.type==='excavate'||e.tile===null||!visible.has(e.tile))return false;
    if(e.type==='battle'||e.type==='conquest')return Array.isArray(e.witnesses)&&e.witnesses.includes(p.id);
    return true;
  }).slice(0,80).map(({witnesses,audience,...e})=>{
    if(p&&Array.isArray(e.involved))e.involved=e.involved.filter(id=>id===p.id||p.met.includes(id));
    return e;
  });
}

const VETERAN_FORMATION_RULES=1;
const citySiteRadius=g=>g.settings.cityPlanningRules===1?3:2;
export function createGame(options={}) {
  if(options.playMode!==undefined&&!['turns','realtime'].includes(options.playMode))throw Error('Invalid play mode.');
  if(options.nativeTurns!==undefined&&(typeof options.nativeTurns!=='boolean'||options.nativeTurns&&options.playMode!=='turns'))throw Error('Invalid native turn mode.');
  if(options.leaderRulesVersion!==undefined&&![1,2].includes(options.leaderRulesVersion))throw Error('Invalid leader rules version.');
  normalizeAiAlgorithm(options.aiAlgorithm);
  for(const [key,table]of [['rainfall',WORLD_RAINFALL],['resourceAbundance',RESOURCE_ABUNDANCE]])if(options[key]!==undefined&&(typeof options[key]!=='string'||!Object.hasOwn(table,options[key])))throw Error('Invalid world generation setting: '+key);
  if(options.barbarians!==undefined&&typeof options.barbarians!=='boolean')throw Error('Invalid barbarian setting.');
  if(options.naturalWondersEnabled!==undefined&&typeof options.naturalWondersEnabled!=='boolean')throw Error('Invalid natural wonder setting.');
  if(options.climateEnabled!==undefined&&typeof options.climateEnabled!=='boolean')throw Error('Invalid climate setting.');
  if(options.strategicStock!==undefined&&typeof options.strategicStock!=='boolean')throw Error('Invalid strategic stockpile setting.');
  if(options.civ6Rules!==undefined&&typeof options.civ6Rules!=='boolean')throw Error('Invalid Civ6 ruleset setting.');
  if(options.disasterIntensity!==undefined&&(!Number.isInteger(options.disasterIntensity)||options.disasterIntensity<0||options.disasterIntensity>4))throw Error('Invalid disaster intensity.');
  const count=Math.max(1,Math.min(MAX_CIVILIZATIONS,Math.floor(Number(options.players)||(MAP_SIZES[options.size]||MAP_SIZES.huge).players)));
  const seed=String(options.seed||`WORLD-${Date.now().toString(36).toUpperCase()}`);
  const sizeKey=Object.hasOwn(MAP_SIZES,options.size)?options.size:'huge',dimensions=MAP_SIZES[sizeKey],size=[dimensions.width,dimensions.height];
  const leaderKeys=selectLeaderKeys(count,options.leaders);
  const g={version:VERSION,id:`${Date.now().toString(36)}-${seedNumber(seed).toString(36)}`,seed,turn:1,maxTurns:Math.max(40,Math.min(2000,Math.floor(Number(options.maxTurns))||GAME_SPEEDS[options.gameSpeed||'standard']?.maxTurns||650)),rngState:seedNumber(seed+'combat'),map:generateMap(seed,...size,count,options.mapType||'random',options.wrapX!==false,{deferLandforms:true,leaders:leaderKeys,rainfall:options.rainfall||'standard',resourceAbundance:options.resourceAbundance||'standard'}),players:[],units:[],cities:[],routes:[],wonders:{},events:[],eventId:1,nextId:1,winner:null,history:[],victoryRules:{version:1,migratedAt:1,awards:{}},settings:{rainfall:options.rainfall||'standard',resourceAbundance:options.resourceAbundance||'standard',naturalWondersEnabled:options.naturalWondersEnabled!==false,climateEnabled:options.climateEnabled!==false,disasterIntensity:options.disasterIntensity??2,contactRulesVersion:2,playMode:options.playMode||'realtime',...(options.nativeTurns===true?{nativeTurns:true}:{}),leaderRulesVersion:options.leaderRulesVersion??2,aiAlgorithm:normalizeAiAlgorithm(options.aiAlgorithm),gameSpeed:Object.hasOwn(GAME_SPEEDS,options.gameSpeed)?options.gameSpeed:'standard',barbarians:options.barbarians!==false,autosaveEnabled:options.autosaveEnabled!==false,autosaveEvery:[3,5,10].includes(options.autosaveEvery)?options.autosaveEvery:3,victories:victoryOptions(options.victories),balanceVersion:2,size:sizeKey},lastActions:[]};
  if(GAME_SPEEDS[g.settings.gameSpeed].opening)g.settings.openingPace=1;
  g.settings.cityPlanningRules=1;
  if(g.settings.leaderRulesVersion===2)g.settings.districtRules=1;
  g.settings.agendaRules=2;
  g.settings.wallRepair=1;
  g.settings.occupationRules=1;
  g.settings.tacticalSightRules=TACTICAL_SIGHT_RULES;
  if(options.strategicStock!==false)g.settings.supplyOrder=1;
  g.settings.researchCeiling=1;
  g.settings.combinedArms=1;
  g.settings.unitEmissions=1;
  g.settings.supplyLines=1;
  g.worldFirsts=[];
  g.settings.fieldLogistics=1;
  g.settings.waterworksRules=WATERWORKS_RULES;
  g.settings.purchaseTempoRules=PURCHASE_TEMPO_RULES;
  for(let i=0;i<count;i++){
    const p={...civilizationTemplate(i),alive:true,gold:60,faith:0,techs:[],civics:['code'],research:null,researchProgress:{},civic:null,nuclearProjects:[],civicProgress:{},boosts:[],inspirations:[],government:'chiefdom',policies:[],met:[],relations:{},explored:[],visible:[],scienceTotal:0,cultureTotal:0,tourism:0,spaceStage:0,spaceLaunchDone:false,capital:null,originalCapital:null,citySequence:0,religion:null,driver:{file:civilizationTemplate(i).file,status:'ready',calls:0,failures:0,lastMs:0,message:''},memory:null,manual:options.playMode==='turns'&&options.nativeTurns!==true&&i===0,leaderKey:leaderKeys[i],leader:leaderFor({id:i,leaderKey:leaderKeys[i]}).name,doctrine:Object.hasOwn(NATIONAL_POLICIES,options.doctrines?.[i])?options.doctrines[i]:'balanced',strategy:Object.hasOwn(NATIONAL_STRATEGIES,options.strategies?.[i])?options.strategies[i]:'adaptive',planRevision:0};
    p.leaderRulesVersion=g.settings.leaderRulesVersion;Object.assign(p,historicalIdentity(p.leaderKey,traditionIndex(p)));p.trait=['学术传统','军务传统','农耕传统','商贸传统','艺文传统','航海传统','信仰传统','工造传统'][traditionIndex(p)];if(uniqueEnabled(p))p.description=CIVS[traditionIndex(p)].description.replace('战斗力 +4','战斗力 +2').replace('军事单位生产 +20%','军事单位生产 +10%');
    g.players.push(p);
    const start=g.map.starts[i];
    const founder=addUnit(g,i,'settler',start),guard=addUnit(g,i,'warrior',start);founder.linkedUnit=guard.id;guard.linkedUnit=founder.id;
    const scoutTile=tilesInRange(g.map,g.map.tiles[start],2).find(t=>!isWater(t)&&t.terrain!=='mountain'&&deploymentFree(g,t.id));
    if(scoutTile)addUnit(g,i,'scout',scoutTile.id);
  }
  {const pal=assignCivPalette(g.players.length,(i,j)=>distance(g,g.map.tiles[g.map.starts[i]],g.map.tiles[g.map.starts[j]]));g.players.forEach((p,i)=>{if(pal[i]){p.color=pal[i].color;p.secondaryColor=pal[i].secondaryColor;}});}
  for(const p of g.players)for(const other of g.players)if(p.id!==other.id)p.relations[other.id]={status:'peace',since:1,grievances:0};
  if(g.settings.barbarians){for(const t of g.map.tiles.filter(t=>t.camp).slice(0,10))addUnit(g,-1,'warrior',t.id);}
  else for(const t of g.map.tiles)t.camp=false;
  initializeEncounters(g,{populate:true});refreshVisibility(g);event(g,'world',`新的世界已生成。${count} 个文明正走向未知的地平线。`);
  g.map.roadRules=1;initializeTerritories(g);initializeReligion(g);initializeWarfare(g);initializeCourt(g,{promises:true});for(const p of g.players)initializePolitics(g,p);initializeCongress(g,{eraGate:true,paced:true});initializeHeritage(g);initializeGovernors(g);initializeTourism(g);initializeEspionage(g);initializeCityStates(g,{seed:true});g.settings.spaceRace=SPACE_RACE_VERSION;g.settings.powerGrid=POWER_GRID_VERSION;initializeVictoryRules(g);initializeNaturalWonders(g,{populate:true});populateLandforms(g.map);initializeArchaeology(g);initializeClimate(g);ensureAges(g);g.settings.epochRules=3;g.settings.veteranFormationRules=VETERAN_FORMATION_RULES;if(options.strategicStock!==false)g.settings.strategicStock=1;if(options.civ6Rules!==false){g.settings.civ6Rules=1;g.settings.traderRules=TRADER_RULES;g.settings.tradeStates=1;}validateEpoch(g);refreshAllEpoch(g);refreshVisibility(g);recordHistory(g);return g;
}
export function addUnit(g,owner,type,tile){
  const spec=UNITS[type],p=g.players[owner];
  const u={id:g.nextId++,owner,type,tile,hp:maxUnitHp(type),moves:spec.moves,charges:spec.charges||0,xp:0,level:0,fortified:false,acted:false};
  if(type==='builder'&&p&&operationalWonder(g,'pyramids',owner))u.charges++;
  if(spec.initialTraits){u.veteranTraits=[...spec.initialTraits];u.innateTraits=[...spec.initialTraits];}if(spec.initialLevel){u.level=spec.initialLevel;u.xp=u.level*VETERAN_RANK_XP;}
  if(p)u.charges+=(type==='builder'?nationalEffects(p,gameTime(g)).builderCharges||0:type==='missionary'?nationalEffects(p,gameTime(g)).missionaryCharges||0:0);
  if(p?.ageEffects?.steam&&type==='militaryengineer')u.charges++;
  if(p?.ageEffects?.lantern&&['missionary','apostle','inquisitor'].includes(type)){
    u.charges+=2;u.pilgrimAge=g.ages.index;u.moves+=2;
  }
  g.units.push(u);return u;
}
const visibilityBatches=new WeakSet(),dirtyVisibility=new WeakSet();
const visionGeometry=new WeakMap();
function sameVisibleMetadata(a,b){
 if(a===b)return true;if(!a||!b||typeof a!=='object'||typeof b!=='object')return false;
 const keys=Object.keys(a);return keys.length===Object.keys(b).length&&keys.every(key=>sameVisibleMetadata(a[key],b[key]));
}
function visionCells(g,tile,range,aerial=false){
 const ground=terrainSightEnabled(g)&&!aerial,geometry=g.map.width+':'+g.map.height+':'+g.map.wrapX;let cache=visionGeometry.get(g.map);
 if(!cache||cache.geometry!==geometry){cache={geometry,fields:new Map()};visionGeometry.set(g.map,cache);}
 const key=tile+':'+range+':'+Number(ground);
 if(!cache.fields.has(key)){
   if(cache.fields.size>=6000)cache.fields.delete(cache.fields.keys().next().value);
   const from=g.map.tiles[tile],candidates=tilesInRange(g.map,from,range);
   cache.fields.set(key,(ground?candidates.filter(t=>clearTerrainSight(g.map,from,t)):candidates).map(t=>t.id));
 }
 return cache.fields.get(key);
}
function setTerrainFeature(g,tile,feature){
 if(tile.feature===feature)return;
 tile.feature=feature;
 if(feature==='forest')tile.plantedForest=true;
 else delete tile.plantedForest;
 if(terrainSightEnabled(g))visionGeometry.delete(g.map);
}
const clearTerrainFeature=(g,tile)=>setTerrainFeature(g,tile,null);
export function withVisibilityBatch(g,work){
  if(visibilityBatches.has(g))return work();visibilityBatches.add(g);
  try{return work();}finally{visibilityBatches.delete(g);if(dirtyVisibility.has(g)){dirtyVisibility.delete(g);refreshVisibility(g);}}
}
export function refreshVisibility(g){
  if(visibilityBatches.has(g)){dirtyVisibility.add(g);return;}
  invalidateFleets(g);
  const territories=new Map(g.players.map(p=>[p.id,[]]));for(const t of g.map.tiles){if(t.depot)reconcileDepot(g,t);territories.get(t.owner)?.push(t.id);}
  for(const p of g.players){
    if(p.spaceStage>0&&surveyGeography(g,p))routeKnowledgeChanged(g,p);
    const visible=new Set(),explored=new Set(p.explored);
    const sources=[...ownedUnits(g,p).map(u=>({tile:u.tile,range:(UNITS[u.type].vision||2)+(heritageAura(g,u).waterSight||0),aerial:aerialSight(u)})),...ownedCities(g,p).map(c=>({tile:c.tile,range:operationalWonder(g,'great_lighthouse',p.id)&&g.wonders.great_lighthouse.city===c.id?4:3,aerial:true}))];
    for(const id of territories.get(p.id)||[])visible.add(id);
    for(const s of g.cityStates?.states||[])if(s.envoys[p.id]>=6&&suzerain(g,s)===p.id){
      for(const id of s.territory||[])if(g.map.tiles[id]?.cityStateTerritory===s.id)visible.add(id);
    }
    for(const other of g.players)if(religionIntelAllowed(g,p.id,other.id)){for(const id of territories.get(other.id)||[])visible.add(id);for(const unit of ownedUnits(g,other))for(const id of visionCells(g,unit.tile,(UNITS[unit.type].vision||2)+(heritageAura(g,unit).waterSight||0),aerialSight(unit)))visible.add(id);for(const city of ownedCities(g,other))for(const id of visionCells(g,city.tile,operationalWonder(g,'great_lighthouse',other.id)&&g.wonders.great_lighthouse.city===city.id?4:3,true))visible.add(id);}
    for(const source of sources)for(const id of visionCells(g,source.tile,source.range,source.aerial))visible.add(id);
    const visibleIds=[...visible].sort((a,b)=>a-b);for(const id of visibleIds)explored.add(id);
    if(p.visible.length!==visibleIds.length||p.visible.some((id,i)=>id!==visibleIds[i]))p.visible=visibleIds;
    if(p.explored.length!==explored.size)p.explored=[...explored];p.knownTiles??={};p.knownCities??={};
    discoverNaturalWonders(g,p,explored,{event,era:(world,player,key)=>{ageNaturalDiscovery(world,player,NATURAL_WONDERS[key].name);epochEvent(world,player,'naturalWonder',{item:key},epochCtx);}});
    let routeChanged=false;
    for(const id of visible){const t=g.map.tiles[id],old=p.knownTiles[id];
      if(!old||old.terrain!==t.terrain||old.owner!==t.owner||old.cityId!==t.cityId||old.hill!==t.hill||old.feature!==t.feature||old.river!==t.river||old.road!==t.road||old.railroad!==t.railroad||old.tunnel!==t.tunnel||old.roadPillaged!==t.roadPillaged||old.cityStateTerritory!==t.cityStateTerritory)routeChanged=true;
      const district=visibleDistrict(g,t.district),archaeology=archaeologyAt(g,p,t),battlefield=archaeology&&battlefieldAt(g,p,t);
      if(!old||old.surveyed||old.naturalWonder!==t.naturalWonder||old.terrain!==t.terrain||old.owner!==t.owner||old.cityId!==t.cityId||old.hill!==t.hill||old.feature!==t.feature||old.plantedForest!==t.plantedForest||old.resource!==t.resource||old.improvement!==t.improvement||old.ruin!==t.ruin||old.archaeology!==archaeology||!sameVisibleMetadata(old.battlefield,battlefield)||old.village!==t.village||old.camp!==t.camp||old.road!==t.road||old.railroad!==t.railroad||old.tunnel!==t.tunnel||old.roadPillaged!==t.roadPillaged||old.pillaged!==t.pillaged||old.territoryCity!==t.territoryCity||old.cityStateTerritory!==t.cityStateTerritory||old.cityState!==t.cityState||old.river!==t.river||!sameVisibleMetadata(old.riverEdges,t.riverEdges)||!sameVisibleMetadata(old.district,district)||!sameVisibleMetadata(old.depot,t.depot)||!sameVisibleMetadata(old.fort,t.fort||null)||!sameVisibleMetadata(old.fortRuin,t.fortRuin||null))p.knownTiles[id]={...publicEncounterTile(t),...naturalTileProjection(g,p,t),...(archaeology?{archaeology,...(battlefield?{battlefield}:{})}:{}),riverEdges:t.riverEdges?.slice(),district,fort:t.fort?{...t.fort}:null,fortRuin:t.fortRuin?{...t.fortRuin}:null};
    }
    if(routeChanged)routeKnowledgeChanged(g,p);
    for(const c of g.cities.filter(c=>visible.has(c.tile))){if(!p.knownCities[c.id]&&c.owner!==p.id&&neighbors(g.map,tileOf(g,c)).some(isWater)){const reward=Math.max(0,...g.units.filter(u=>u.owner===p.id&&u.hp>0&&UNITS[u.type].discoveryReward&&distance(g,tileOf(g,u),tileOf(g,c))<=(UNITS[u.type].vision||2)).map(u=>UNITS[u.type].discoveryReward));p.gold+=reward;p.faith+=reward;}p.knownCities[c.id]={id:c.id,name:c.name,owner:c.owner,tile:c.tile,isCapital:!!c.isCapital};rememberCityAppearance(g,p,c);}
    for(const other of g.players){if(other.id===p.id||p.met.includes(other.id))continue;
      if(g.cities.some(c=>c.owner===other.id&&visible.has(c.tile))||g.units.some(u=>u.owner===other.id&&visible.has(u.tile)&&unitDetected(g,u,p.id))){p.met.push(other.id);if(!other.met.includes(p.id))other.met.push(p.id);boost(g,p,'writing');boost(g,other,'writing');event(g,'diplomacy',`${p.name} 与 ${other.name} 首次相遇。`,p.id);}
    }
  }
  discoverCityStates(g,event,(p,item)=>questQueueItem(g,p,item));diplomaticIntelligence(g);
}
function rememberedTile(p,t){return visibleSet(p).has(t.id)?t:p.knownTiles?.[t.id]||{...t,owner:null,cityId:null,district:null,improvement:null,camp:false,village:false,ruin:false,resource:null,feature:null,plantedForest:undefined,fort:null,fortRuin:null,depot:undefined,road:false,roadPillaged:false,pillaged:false};}
function planningTile(g,p,t){const memory=rememberedTile(p,t);return {...memory,...naturalTileProjection(g,p,memory),archaeology:archaeologyAt(g,p,memory,{live:visibleSet(p).has(t.id)}),weather:visibleSet(p).has(t.id)||t.owner===p.id?climateTileState(g,t):undefined};}
export function boost(g,p,key){if(TECHS[key]&&!p.techs.includes(key)&&!p.boosts.includes(key)){p.boosts.push(key);ageBoost(g,p,key);creditCityStateQuest(g,p,{kind:'eureka'},event);if(activeGovernor(g,p,'gov_educator','aa'))p.scienceBank=(p.scienceBank||0)+TECHS[key].cost*.15;if(p.research===key)event(g,'science',`${p.short} 触发尤里卡：${TECHS[key].name}。`,p.id);epochEvent(g,p,'boost',{item:key},epochCtx);}}
function inspire(g,p,key){if(CIVICS[key]&&!p.civics.includes(key)&&!p.inspirations.includes(key)){p.inspirations.push(key);ageBoost(g,p,key,true);creditCityStateQuest(g,p,{kind:'inspiration'},event);if(p.civic===key)event(g,'culture',`${p.short} 获得市政灵感：${CIVICS[key].name}。`,p.id);epochEvent(g,p,'boost',{item:key},epochCtx);}}
export function canSettle(g,p,t){return !p.ageEffects?.gate&&t&&!t.naturalWonder&&!t.cityState&&!t.cityStateTerritory&&!t.fort&&!t.district&&!isWater(t)&&t.terrain!=='mountain'&&(t.owner===null||t.owner===p.id)&&g.cities.every(c=>distance(g,t,tileOf(g,c))>=4)&&(g.cityStates?.states||[]).filter(st=>st.capturedBy===null).every(st=>distance(g,t,g.map.tiles[st.tile])>=4);}
function canSettleRemembered(g,p,t){return !p.ageEffects?.gate&&t&&!t.naturalWonder&&!t.cityState&&!t.fort&&!t.district&&!isWater(t)&&t.terrain!=='mountain'&&(t.owner===null||t.owner===p.id)&&[...ownedCities(g,p),...Object.values(p.knownCities||{})].every(c=>distance(g,t,tileOf(g,c))>=4)&&(g.cityStates?.states||[]).filter(st=>st.capturedBy===null&&st.met.includes(p.id)).every(st=>distance(g,t,g.map.tiles[st.tile])>=4);}
// Keep the cache inside one view of one decision. Adjacent sites share up to
// fourteen plots, including the expensive projected yields and wonder bonuses.
function sitePlot(g,p,n,cache){
  let plot=cache?.get(n.id);
  if(plot)return plot;
  const t=planningTile(g,p,n),y=tileYield(t,p,g),natural=naturalTileBonus(t,p),resource=RESOURCES[t.resource];
  const points=y.food*2+y.production*1.4+y.gold*.4+(natural.science||0)*1.5+(natural.culture||0)*1.2+(natural.faith||0)+(resource&&(!resource.tech||has(p,resource.tech))?1.4:0);
  const free=t.cityId==null&&!t.naturalWonder&&!t.district&&!isWater(t)&&t.terrain!=='mountain'&&(t.owner==null||t.owner===p.id);
  plot={points,adjacency:free?['campus','theater','holy','industrial'].map(item=>naturalAdjacency(g,p,t,item)):null};
  cache?.set(n.id,plot);
  return plot;
}
export function settlementValue(g,p,t,known=new Set(p.explored),remembered=false,cache){
  if(!(remembered?canSettleRemembered(g,p,t):canSettle(g,p,t)))return -100;
  const best=[0,0,0,0];
  let score=0;
  for(const n of tilesInRange(g.map,t,2)){
    if(!known.has(n.id))continue;
    const plot=sitePlot(g,p,n,cache);score+=plot.points;
    if(plot.adjacency)for(let j=0;j<4;j++)best[j]=Math.max(best[j],plot.adjacency[j]);
  }
  if(t.river)score+=10;if(neighbors(g.map,t).some(n=>known.has(n.id)&&isWater(remembered?rememberedTile(p,n):n)))score+=3;
  const own=ownedCities(g,p);if(own.length){const d=Math.min(...own.map(c=>distance(g,t,tileOf(g,c))));score-=Math.max(0,d-6)*2;}
  if(t.terrain==='desert'||t.terrain==='snow')score-=20;
  score+=Math.min(18,best[0]*2.5+best[1]*2+best[2]*1.5+best[3]*2);
  score-=climateSitePenalty(g,p,t,known);
  return round(score);
}
function claimCityTile(g,t,c){
  if(t.cityStateTerritory)return;t.owner=c.owner;t.territoryCity=c.id;
  for(const u of g.units)if(u.tile===t.id&&u.owner>=0&&u.owner!==c.owner&&!canEnterTerritory(g,u,t))u.borderExitOwner=c.owner;
}
export function tilePurchaseCost(g,p,c,t){
  const ring=distance(g,t,tileOf(g,c)),era=civilizationEra(p);
  const price=Math.ceil((45+era*15+(ring>2?25:0))*developmentFactor(g));
  return Math.ceil(price*(1-(nationalEffects(p,gameTime(g)).tilePurchaseDiscount||0)));
}
function openPlot(t){
  return t&&t.owner===null&&!t.cityState&&!t.cityStateTerritory;
}
function touchesCity(g,c,t){
  return neighbors(g.map,t).some(n=>n.owner===c.owner&&n.territoryCity===c.id);
}
function purchaseCandidate(g,p,c,t){
  if(!p?.alive||!c||c.owner!==p.id||accord(g,'borders',p.id)<0||!openPlot(t)||!visibleSet(p).has(t.id))return false;
  const d=distance(g,t,tileOf(g,c));
  return d>=1&&d<=3;
}
export function canBuyTile(g,p,c,t){
  return purchaseCandidate(g,p,c,t)&&touchesCity(g,c,t);
}
// A distant quote includes the intervening plot. Never choose a different
// connection at checkout if the displayed path has changed.
function purchaseQuote(g,p,c,t){
  if(!purchaseCandidate(g,p,c,t))return null;
  const cost=tilePurchaseCost(g,p,c,t);
  if(touchesCity(g,c,t))return {tile:t.id,cost};
  let best=null;
  for(const n of neighbors(g.map,t)){
    if(!canBuyTile(g,p,c,n))continue;
    const total=cost+tilePurchaseCost(g,p,c,n);
    if(!best||total<best.cost||total===best.cost&&n.id<best.via)best={tile:t.id,via:n.id,cost:total};
  }
  return best;
}
// Borders can grow past the working radius, always along connected land.
// Only scouted terrain and revealed resources affect the preference.
function expandLavra(g,p,c){
  if(g.settings.districtRules!==1||districtVariant(p,'holy',g)?.id!=='lavra'||!operationalBuilding(g,c,'holy'))return;
  const {next}=borderGrowth(g,p,c,true);
  if(!next)return;
  claimCityTile(g,next,c);
  event(g,'greatperson',c.name+' 的拉夫拉修道院扩展了 1 格领土。',p.id,next.id);
}
function borderGrowth(g,p,c,preview=false){
  const center=tileOf(g,c),nearby=tilesInRange(g.map,center,5);
  const threshold=(18+nearby.filter(t=>t.owner===p.id&&t.territoryCity===c.id).length*2)*developmentFactor(g);
  let next=null,best=-Infinity;
  if(preview||c.culture>=threshold){
    const seen=visibleSet(p);
    for(const t of nearby){
      if(!openPlot(t)||!touchesCity(g,c,t))continue;
      const known=seen.has(t.id)?t:p.knownTiles?.[t.id],ring=distance(g,t,center);
      const resource=siteResource(p,known);
      const y=known?tileYield({...known,resource},p,g):null;
      const score=-100*ring+(resource?3:0)+(y?y.food+y.production:0);
      if(score>best||score===best&&t.id<next.id){best=score;next=t;}
    }
  }
  return {next,threshold};
}
function reliefReady(g,p,u){
  const now=gameTime(g);
  return u?.owner===p.id&&u.hp>0&&groundDomain(u)==='land'&&fieldMilitary(g,u)&&UNITS[u.type].strength>0&&
    !u.activity&&!u.acted&&!u.moveOrder&&!u.stance&&u.linkedUnit===undefined&&u.moves>0&&u.moves>=movementAllowance(g,u)&&
    !movementBlocked(g,u)&&!receivingTreatment(g,u)&&Math.max(u.cooldownUntil||0,u.moveUntil||0,u.attackUntil||0)<=now;
}

// Use the same bounded road search for previews and orders. Only execution
// considers unseen incoming reservations, and never trusts a submitted path.
export function fortReliefTargets(g,p,u,live=false){
  const start=u&&tileOf(g,u),fort=start?.fort;
  if(!p?.alive||!fort||fort.owner!==p.id||fort.hp!==160||start.pillaged||!reliefReady(g,p,u))return [];
  if(start.fortRelief?.reliefUntilTurn>g.turn||start.fortRelief?.reliefUntilTime>gameTime(g))return [];
  const visible=visibleSet(p),{byTile,reserved}=occupancyFor(g)??buildOccupancy(g);
  const blocks=(t,v)=>!cityAircraft(t,v)&&!canShareUnitTile(u,v)&&
    (live||v.owner===p.id||visible.has(v.tile)&&unitDetected(g,v,p.id));
  const usable=t=>visible.has(t.id)&&t.owner===p.id&&t.road&&!t.roadPillaged&&!isWater(t)&&
    (t.terrain!=='mountain'||t.tunnel)&&canEnterTerritory(g,u,t)&&!reserved.get(t.id)?.some(v=>blocks(t,v));
  if(!usable(start)||byTile.get(start.id)?.some(v=>v!==u&&blocks(start,v)))return [];
  const seen=new Set([start.id]),queue=[[start.id]],targets=[];
  for(const path of queue){
    for(const t of neighbors(g.map,g.map.tiles[path.at(-1)])){
      if(seen.has(t.id))continue;
      seen.add(t.id);
      if(!usable(t))continue;
      const occupants=byTile.get(t.id)?.filter(v=>blocks(t,v)),next=[...path,t.id];
      if(!occupants?.length){
        if(path.length<FORT_RELIEF.range)queue.push(next);
        continue;
      }
      const v=occupants[0];
      if(occupants.length!==1||!reliefReady(g,p,v)||v.hp>=maxUnitHp(v.type)||
        g.realtime?.queues?.[p.id]?.some(q=>q.action.unit===v.id))continue;
      targets.push({targetUnit:v.id,hint:{path:next,health:v.hp}});
    }
  }
  return targets;
}

export function canSwapUnits(g,p,u,v){
  if(!p?.alive||!u||!v||u.id===v.id||u.owner!==p.id||v.owner!==p.id||u.hp<=0||v.hp<=0)return false;
  if(u.acted||v.acted||u.moves<=0||v.moves<=0||u.activity||v.activity||u.linkedUnit!==undefined||v.linkedUnit!==undefined)return false;
  if(receivingTreatment(g,u)||receivingTreatment(g,v))return false;
  const su=UNITS[u.type],sv=UNITS[v.type];
  if(!su||!sv||su.domain==='air'||sv.domain==='air'||!!su.civilian!==!!sv.civilian)return false;
  const tu=tileOf(g,u),tv=tileOf(g,v);if(!tu||!tv||distance(g,tu,tv)!==1)return false;
  if(g.units.some(w=>w.hp>0&&w.id!==u.id&&w.id!==v.id&&(w.tile===tu.id||w.tile===tv.id)&&!!UNITS[w.type].civilian===!!su.civilian&&UNITS[w.type].domain!=='air'))return false;
  const canStand=(unit,spec,dest)=>{
    if(dest.terrain==='mountain'||dest.cityState&&g.cityStates?.states.some(s=>s.id===dest.cityState&&s.capturedBy===null))return false;
    if(!canEnterTerritory(g,unit,dest))return false;
    const water=isWater(dest);
    if(spec.domain==='sea')return water&&(dest.terrain!=='ocean'||has(p,oceanTech(g)));
    if(water)return canEmbark(p,unit.type,g)&&(dest.terrain!=='ocean'||has(p,oceanTech(g)));
    return true;
  };
  return canStand(u,su,tv)&&canStand(v,sv,tu);
}
function mergedTraining(u,v){
  const level=Math.max(u.level||0,v.level||0);
  const traits=[...new Set([...(u.veteranTraits||[]),...(v.veteranTraits||[])])];
  const kept=traits.slice(0,veteranCapacity({...u,level}));
  return {kept,omitted:traits.length-kept.length};
}
export function canMergeCorps(g,p,u,v){
  if(!p?.alive||!u||!v||u.id===v.id||u.owner!==p.id||v.owner!==p.id||u.hp<=0||v.hp<=0)return false;
  if(u.acted||v.acted||u.moves<=0||v.moves<=0||u.activity||v.activity||u.linkedUnit!==undefined||v.linkedUnit!==undefined)return false;
  if(receivingTreatment(g,u)||receivingTreatment(g,v))return false;
  // The surviving piece carries one return contract, regardless of selection order.
  if(u.levied?.state!==v.levied?.state||u.levied?.until!==v.levied?.until)return false;
  const su=UNITS[u.type],sv=UNITS[v.type];
  if(!su||!sv||su.civilian||sv.civilian||su.domain==='air'||sv.domain==='air'||su.consumable||baseItem(u.type)!==baseItem(v.type))return false;
  if(distance(g,tileOf(g,u),tileOf(g,v))!==1)return false;
  const f1=u.formation||'',f2=v.formation||'';
  const corps=!f1&&!f2;
  if(!corps&&!(f1==='corps'&&!f2||!f1&&f2==='corps'))return false;
  if(!has(p,corps?'nationalism':'mobilization')){
    // Both land units must be inside the same operating Ikanda's city borders.
    if(g.settings.districtRules!==1||p.leaderKey!=='shaka'||p.leaderRulesVersion!==2||!has(p,corps?'exploration':'nationalism'))return false;
    const a=tileOf(g,u),b=tileOf(g,v);
    if(su.domain==='sea'||isWater(a)||isWater(b)||a.owner!==p.id||b.owner!==p.id||a.territoryCity!==b.territoryCity)return false;
    const city=citiesById(g).get(a.territoryCity);
    if(city?.owner!==p.id||!city.buildings.includes('ikanda')||!operationalBuilding(g,city,'ikanda'))return false;
  }
  if(su.airCapacity||sv.airCapacity){
    if(carrierBusy(g,u)||carrierBusy(g,v))return false;
    if(deckAircraft(g,u).length+deckAircraft(g,v).length>carrierCapacity({...u,veteranTraits:mergedTraining(u,v).kept}))return false;
  }
  return true;
}
function powerGridFor(g,p,{afterStock=false}={}){
  const cache=!afterStock&&evaluationCaches.get(g);
  if(cache?.powerGrid?.has(p.id))return cache.powerGrid.get(p.id);
  const own=ownedCities(g,p),fuel={};
  // Skip map-wide supply calculations when there is no fossil plant to dispatch.
  if(own.some(c=>Object.keys(PLANT_FUEL).some(k=>operationalBuilding(g,c,k)))){
    const supplies=!stockRules(g)||!afterStock?playerResources(g,p):null;
    const cap=!afterStock&&stockRules(g)?stockCap(g,p):0;
    const holds=stockRules(g)?cachedCommittedStock(g,p)||committedStockMap(g,p):{};
    const military=!afterStock&&stockRules(g)?stockMaintenance.maintenanceDemand?.(g,p)||{}:{};
    for(const res of Object.values(PLANT_FUEL)){
      const onHand=stockOf(p,res),income=(supplies?.[res]||0)*STOCK_RULES.perCopy;
      const budget=afterStock||onHand>=cap?onHand:Math.min(cap,onHand+income);
      fuel[res]=stockRules(g)?Math.max(0,budget-(holds[res]||0)-(military[res]||0)):(supplies?.[res]||0)>0?6:0;
    }
  }
  const grid=dispatchPower(g,own,fuel);
  if(cache){cache.powerGrid??=new Map();cache.powerGrid.set(p.id,grid);}
  return grid;
}
export function cityPower(g,c){
  if(isFreeCity(c)){
    const needed=c.buildings.reduce((sum,item)=>sum+(operationalBuilding(g,c,item)?POWER_DEMAND[item]||0:0),0);
    return {needed,supplied:0,powered:!needed,source:null,sources:[],unserved:needed};
  }
  if(usesPowerGrid(g)){
    if(!c.buildings?.some(b=>POWER_DEMAND[b]&&operationalBuilding(g,c,b)))return {needed:0,supplied:0,powered:true,source:null,sources:[],unserved:0};
    return powerGridFor(g,g.players[c.owner]).cities.get(c.id);
  }
  return legacyCityPower(g,c);
}
function powerInvestment(g,p,c,item){
  if(!usesPowerGrid(g)||!POWER_CAPACITY[item])return 0;
  const previous=POWER_PLANTS.findLast(key=>operationalBuilding(g,c,key));
  const extra=POWER_CAPACITY[item]-(POWER_CAPACITY[previous]||0);
  if(extra<=0)return 0;
  const fuel=PLANT_FUEL[item];
  if(fuel&&!stockOf(p,fuel)&&!(playerResources(g,p)[fuel]>0))return 0;
  const grid=powerGridFor(g,p),needed=ownedCities(g,p).reduce((need,other)=>need+(distance(g,tileOf(g,other),tileOf(g,c))<=6?(grid.cities.get(other.id)?.unserved||0):0),0);
  return Math.min(needed,extra)*12;
}
function legacyCityPower(g,c){
  const p=g.players[c.owner];let needed=0;
  for(const b of c.buildings||[])if(POWER_DEMAND[b]&&operationalBuilding(g,c,b))needed+=POWER_DEMAND[b];
  if(!needed)return {needed:0,supplied:0,powered:true,source:null};
  const ct=tileOf(g,c),plants=[];
  if(naturalCityBonuses(g,p,c).cleanPower>0)plants.push({plant:'hydroplant',city:c.id,renewable:true});
  for(const other of ownedCities(g,p)){
    if(distance(g,ct,tileOf(g,other))>6)continue;
    for(const k of [...POWER_PLANTS].reverse()){
      if(!operationalBuilding(g,other,k))continue;
      const fuel=PLANT_FUEL[k];
      if(fuel&&stockRules(g)&&(p.strategicStock?.[fuel]||0)<=0&&!(playerResources(g,p)[fuel]>0))continue;
      plants.push({plant:k,city:other.id,renewable:!fuel});break;
    }
  }
  plants.sort((a,b)=>Number(b.renewable)-Number(a.renewable));
  const best=plants[0]||null;
  return {needed,supplied:best?needed:0,powered:!!best,source:best?.plant||null};
}
export function foundCity(g,p,u){
  if(p.ageEffects?.gate)throw Error('闭关锁国期间无法建立城市。');
  const t=tileOf(g,u);if(u.type!=='settler'||!canSettle(g,p,t))throw new Error('无法在此建城，城市之间需要至少四格距离。');
  const name=nameNewCity(g,p,civilizationTemplate(p.id));
  const firstOrigin=p.originalCapital==null&&p.capital===null;const c={id:g.nextId++,owner:p.id,originalOwner:p.id,name,tile:t.id,population:1+(u.governorNewPopulation||0),food:0,culture:0,production:null,storedProduction:0,buildings:[],districts:[],hp:200,walls:0,loyalty:100,occupation:0,religion:null,religionPressure:0,isCapital:firstOrigin,attacked:false};
  if((p.ageEffects?.waters||p.age?.bonuses[0]==='n4_waters')&&remoteCity(g,p,c)){
    if(p.ageEffects?.waters)c.population+=3;
    ageRecord(g,p,['remote'],'remote:'+c.id);
  }
  p.citySequence++;if(firstOrigin)p.originalCapital=c.id;if(p.capital===null||!g.cities.some(x=>x.id===p.capital&&x.owner===p.id))p.capital=c.id;
  recordDeforestation(g,p,t.feature);g.cities.push(c);t.cityId=c.id;t.owner=p.id;clearTerrainFeature(g,t);t.ruin=false;t.village=false;t.improvement=null;
  for(const n of tilesInRange(g.map,t,1))if(n.owner===null||n.cityId===c.id)claimCityTile(g,n,c);initializeReligion(g);
  if(nationalEffects(p,gameTime(g)).freeMonumentOnFound)c.buildings.push(replacementFor(p,'monument'));
  if(g.cities.some(o=>o.id!==c.id&&o.owner===p.id&&operationalBuilding(g,o,'ancestralhall'))){const spot=unitDeployment(g,p,c,'builder');if(spot)addUnit(g,p.id,'builder',spot.id);}
  g.units=g.units.filter(x=>x.id!==u.id);
  boost(g,p,'pottery');if(neighbors(g.map,t).some(isWater))boost(g,p,'sailing');
  if(ownedCities(g,p).filter(x=>neighbors(g.map,tileOf(g,x)).some(isWater)).length>=2)boost(g,p,'celestial');
  epochEvent(g,p,'cityFounded',{city:c},epochCtx);
  visual(g,'site',{type:'city',id:c.id,tile:t.id,owner:p.id},{action:'settled'});
  event(g,'city',`${p.short} 建立了 ${c.name}。`,p.id,t.id);return c;
}
function governorTrained(g,p,c,u){if(governorHas(g,c,'gov_agrarian','aa')&&u.type==='builder')u.charges++;if(governorHas(g,c,'gov_agrarian','b')&&u.type==='settler')u.governorNewPopulation=1;if(governorHas(g,c,'gov_warlord','a')&&!UNITS[u.type].civilian)addUnitExperience(u,10);}
function annexCityState(g,p,s){for(const tile of g.map.tiles)if(tile.cityStateTerritory===s.id)delete tile.cityStateTerritory;const t=g.map.tiles[s.tile],c={id:g.nextId++,owner:p.id,originalOwner:p.id,name:s.name,tile:s.tile,population:3,food:0,culture:0,production:null,storedProduction:0,buildings:['monument'],districts:[],hp:100,walls:0,loyalty:70,occupation:3,religion:null,religionPressure:0,isCapital:false,attacked:false,cityStateOrigin:s.id};recordDeforestation(g,p,t.feature);g.cities.push(c);t.cityId=c.id;for(const n of tilesInRange(g.map,t,1))if(n.owner===null)claimCityTile(g,n,c);t.owner=p.id;for(const id of s.territory||[])if(g.map.tiles[id].owner===null)claimCityTile(g,g.map.tiles[id],c);initializeReligion(g);startOccupation(g,c);c.capturePending={previousOwner:null,previousState:s.id,turn:g.turn};
  stateLiberationAgenda(g,p.id,suzerain(g,s),c,event);
  if(!p.manual)resolveCityDisposition(g,p,{type:'keepCity',city:c.id});}
function discardRemovedCityHeritage(g,id){
  if(!g.heritage)return;
  g.heritage.works=g.heritage.works.filter(w=>w.city!==id);
  for(const w of g.heritage.works)if(w.transfer?.city===id)delete w.transfer;
  if(g.heritage.pendingGrants)g.heritage.pendingGrants=g.heritage.pendingGrants.filter(v=>v.city!==id);
  delete g.heritage.legacyOrders?.[id];
}
function liberateCityState(g,p,s){const c=g.cities.find(c=>c.cityStateOrigin===s.id&&c.owner===p.id);if(!c)throw Error('城邦城市已不存在。');if(g.cities.filter(c=>c.owner===p.id).length<2)throw Error('不能释放本国最后一城。');if(Object.values(g.wonders).some(w=>w.city===c.id)||g.heritage.works.some(w=>w.city===c.id||w.transfer?.city===c.id))throw Error('请先迁出巨作；建有奇观的城邦城市不可释放。');for(const t of g.map.tiles)if(t.territoryCity===c.id){t.owner=null;t.territoryCity=null;t.cityId=null;t.district=null;delete t.fort;}discardRemovedCityHeritage(g,c.id);g.cities=g.cities.filter(v=>v!==c);removeTradeRoutes(g,r=>r.from===c.id||r.to===c.id);g.map.tiles[s.tile].cityState=s.id;for(const r of Object.values(p.governors.roster))if(r.city===c.id)r.city=null;}
const evaluationCaches=new WeakMap();
function supplyFor(g,p){
  if(!p||g.settings.supplyLines!==1)return null;
  const cache=evaluationCaches.get(g);
  if(!cache)return supplyNetwork(g,p);
  const rows=cache.supplyLines??=new Map();
  if(!rows.has(p.id))rows.set(p.id,supplyNetwork(g,p));
  return rows.get(p.id);
}
function showSupply(g,units,view,trace){
  for(const u of units)if((view<0||view===u.owner)&&(fieldUnit(u)||g.settings.fieldLogistics===1&&UNITS[u.type]?.engineer)){
    const net=supplyFor(g,g.players[u.owner]);
    if(net)u.supply={...supplyReport(net,u.tile,trace),penalty:supplyPenalty(u)};
  }
}
function cityWorked(g,c){const cache=evaluationCaches.get(g);return cache?.readOnly&&cache.workedByCity.has(c.id)?cache.workedByCity.get(c.id):c.worked;}
function cityViewForEval(g,c){const cache=evaluationCaches.get(g);if(!cache?.readOnly)return c;const w=cache.workedByCity.get(c.id),s=cache.specialistsByCity.get(c.id);return w===undefined&&s===undefined?c:{...c,...(w!==undefined?{worked:w}:{}),...(s!==undefined?{specialistsAssigned:s}:{})};}
// Settlement and forecasting use the same modifiers and clamp.
function loyaltyStep(g,c,base,natural=naturalCityBonuses(g,g.players[c.owner],c).loyalty){
  const heritage=heritageCityBonuses(g,c).loyalty||0,epoch=epochCityBonuses(g,c).loyalty,floor=heritageLoyaltyFloor(g,c);
  const raw=c.loyalty+base.change+heritage+epoch+natural;
  return {next:Math.max(floor,Math.max(0,Math.min(100,raw))),heritage,epoch,natural,floor};
}
function currentLoyaltyView(g,c,view){
  if(isFreeCity(c)||view>=0&&c.owner!==view)return null;
  const cache=evaluationCaches.get(g);
  let status=cache?.loyaltyByCity?.get(c.id);
  if(!status){
    let pressures=cache?.loyaltyPressures;
    if(!pressures){pressures=citizenPressures(g);if(cache)cache.loyaltyPressures=pressures;}
    // Occupation expires at the start of the next loyalty calculation.
    const city=c.occupation>0?{...c,occupation:c.occupation-1}:c;
    const base=loyaltyStatus(g,city,cityYields(g,c),pressures.get(c.id));
    const {next,heritage,epoch,natural,floor}=loyaltyStep(g,c,base);
    status={...base,baseChange:base.change,change:round(next-c.loyalty),next,bonuses:{heritage,epoch,natural,floor}};
    cache?.loyaltyByCity?.set(c.id,status);
  }
  return loyaltyView(g,c,view,status);
}
function domesticState(g,p,defenses){const cache=evaluationCaches.get(g);if(cache){cache.domestic??=new Map();if(!cache.domestic.has(p.id))cache.domestic.set(p.id,domesticSituation(g,p,defenses,developmentPlan(g,p)));return cache.domestic.get(p.id);}return domesticSituation(g,p,defenses,developmentPlan(g,p));}
export function evaluate(g,work,{readOnly=false}={}){if(evaluationCaches.has(g))return work();evaluationCaches.set(g,{readOnly,workedByCity:readOnly?new Map():null,specialistsByCity:readOnly?new Map():null,loyaltyByCity:new Map(),resources:new Map(),cityYields:new Map(),workedVersion:new Map()});epochScope(g,true,playerResources);try{return withTacticalCache(g,work);}finally{evaluationCaches.delete(g);epochScope(g,false);}}
function routesByFrom(g){const cache=evaluationCaches.get(g);if(cache?.routesByFrom)return cache.routesByFrom;const m=new Map();for(const r of g.routes){let a=m.get(r.from);if(!a)m.set(r.from,a=[]);a.push(r);}if(cache)cache.routesByFrom=m;return m;}
function wondersByCity(g){const cache=evaluationCaches.get(g);if(cache?.wondersByCity)return cache.wondersByCity;const m=new Map();for(const w of Object.values(g.wonders)){if(w.city==null)continue;let a=m.get(w.city);if(!a)m.set(w.city,a=[]);a.push(w);}if(cache)cache.wondersByCity=m;return m;}
function playerAdvanceBonuses(g,p){const cache=evaluationCaches.get(g);if(cache){cache.advanceBonuses??=new Map();let hit=cache.advanceBonuses.get(p.id);if(!hit){let housingBonus=0;const effectEntries=[],mpm=militaryPolicyMultiplier(p);for(const a of advances(p)){housingBonus+=a.housing||0;if(a.effects)for(const [k,v]of Object.entries(a.effects))effectEntries.push([k,v]);}for(const pk of p.policies){const item=POLICIES[pk];if(item?.effects){const mult=item.type==='military'?mpm:1;for(const [k,v]of Object.entries(item.effects))effectEntries.push([k,v*mult]);}}hit={housingBonus,effectEntries};cache.advanceBonuses.set(p.id,hit);}return hit;}let housingBonus=0;const effectEntries=[],mpm=militaryPolicyMultiplier(p);for(const a of advances(p)){housingBonus+=a.housing||0;if(a.effects)for(const [k,v]of Object.entries(a.effects))effectEntries.push([k,v]);}for(const pk of p.policies){const item=POLICIES[pk];if(item?.effects){const mult=item.type==='military'?mpm:1;for(const [k,v]of Object.entries(item.effects))effectEntries.push([k,v*mult]);}}return {housingBonus,effectEntries};}
function cachedCityStateSupplies(g,p){const cache=evaluationCaches.get(g);if(cache){cache.csSupplies??=new Map();let hit=cache.csSupplies.get(p.id);if(!hit){hit=cityStateSupplies(g,p);cache.csSupplies.set(p.id,hit);}return hit;}return cityStateSupplies(g,p);}
function cachedCommittedStock(g,p){const cache=evaluationCaches.get(g);if(!cache)return null;cache.committedStock??=new Map();let hit=cache.committedStock.get(p.id);if(!hit){hit=committedStockMap(g,p);cache.committedStock.set(p.id,hit);}return hit;}
export function playerResources(g,p){
  const cache=evaluationCaches.get(g);if(cache?.supplies)return cache.supplies[p.id];
  const trace=cache&&stockRules(g)?{byPlayer:g.players.map(()=>[])}:null;
  const supplies=effectiveSupplies(g,new Set(),trace);
  // Stockpile worlds: a suzerain also draws the city-state's strategic deposits.
  if(stockRules(g))for(const o of g.players)for(const [k,n]of Object.entries(cachedCityStateSupplies(g,o).totals))supplies[o.id][k]=(supplies[o.id][k]||0)+n;
  // Hattusa unique suzerain bonus: +1 copy of each revealed strategic resource currently lacking supply.
  for(const o of g.players)if(o.alive&&suzerainNationalEffects(g,o).hattusa)for(const k of STRATEGIC_KEYS){const tech=RESOURCES[k]?.tech;if((!tech||has(o,tech))&&!(supplies[o.id][k]>0))supplies[o.id][k]=1;}
  if(cache){cache.supplies=supplies;if(trace)cache.supplyTraces=trace.byPlayer;}return supplies[p.id];
}
// Hints let native drivers budget one response: available stock excludes this city's own queue (held).
function stockHint(g,p,item,c){
  if(!stockRules(g))return {};
  const prevItem=c?.production?.item,prevCost=prevItem?stockCost(prevItem,p):0,prevRes=prevCost?PRODUCTION[prevItem].resource:'';
  const cost=stockCost(item,p);
  if(!cost)return prevCost?{stockPrevResource:prevRes,stockPrevHeld:prevCost}:{};
  const key=PRODUCTION[item].resource,held=prevRes===key?prevCost:0;
  return {stockResource:key,stockCost:cost,stockUpkeep:maintenanceResource(item,p)===key?1:0,stockAvailable:availableStock(g,p,key,c,cachedCommittedStock(g,p)),stockHeld:held,...(prevCost&&prevRes!==key?{stockPrevResource:prevRes,stockPrevHeld:prevCost}:{})};
}
// Presentation only: resource units and projects this city could queue if its stock sufficed (shown locked in the workshop).
let stockGateOff=false;
function stockBlocked(g,p,c){if(!stockRules(g))return undefined;const rows=[],committed=cachedCommittedStock(g,p);stockGateOff=true;try{for(const item of [...Object.keys(UNITS),...Object.keys(PROJECTS)]){const cost=stockCost(item,p);if(!cost)continue;const reason=stockShortfall(g,p,item,c,committed);if(reason&&buildableItem(g,p,c,item))rows.push({item,cost:productionCost(g,item),stockCost:cost,reasons:[reason]});}}finally{stockGateOff=false;}return rows;}
function supplyTrace(g,p){
  const cache=evaluationCaches.get(g);
  if(cache){if(!cache.supplyTraces)playerResources(g,p);if(cache.supplyTraces)return cache.supplyTraces[p.id]||[];}
  const trace={player:p.id,rows:[]};effectiveSupplies(g,new Set(),trace);return trace.rows;
}
function patronHousing(g,c){
  const cache=evaluationCaches.get(g);
  const byCity=cache?.readOnly?(cache.patronHousing??=new Map()):null;
  if(byCity?.has(c))return byCity.get(c);
  let housing=0,mound=false;
  for(const t of tilesInRange(g.map,tileOf(g,c),3)){
    if(t.owner!==c.owner||t.territoryCity!==c.id||t.pillaged||!t.improvement)continue;
    if(t.improvement==='cahokia_mound')mound=true;
    housing+=PATRON_SITES[t.improvement]?.housing||0;
  }
  const result={housing,amenities:Number(mound)};
  byCity?.set(c,result);
  return result;
}
export function housing(g,c){
  const p=g.players[c.owner],center=tileOf(g,c),adjacent=neighbors(g.map,center);
  const latest=waterworksEnabled(g),fresh=center.river||latest&&adjacent.some(t=>t.feature==='oasis'||smallFreshLake(g.map,t));
  const siteHousing=3+(fresh?2:adjacent.some(isWater)?1:0);
  let bHousing=0;
  for(const k of c.buildings){
    if(latest&&baseItem(k)==='aqueduct'){if(operationalBuilding(g,c,k))bHousing+=fresh?2:Math.max(0,6-siteHousing);}
    else if(baseItem(k)!=='dam'||operationalBuilding(g,c,k))bHousing+=(BUILDINGS[k]?.housing||0)+(baseItem(k)==='university'&&!BUILDINGS[k]?.housing?1:0);
  }
  if(isFreeCity(c))return siteHousing+bHousing;
  return siteHousing+patronHousing(g,c).housing+(nationalEffects(p,gameTime(g)).housing||0)+bHousing+playerAdvanceBonuses(g,p).housingBonus+Math.round(epochCityBonuses(g,c).housing)+naturalCityBonuses(g,p,c).housing;
}
// The same visible-neighbour calculation feeds placement previews, native AI and settlement.
function signatureAdjacency(g,p,t,item,active,seen){
  if(g.settings.districtRules!==1)return 0;
  const variant=districtVariant(p,item,g);
  switch(variant?.id){
    case 'seowon':return t.hill?Math.max(0,3-active.filter(n=>usesSpecialtySlot(n.district?.item)).length):0;
    case 'acropolis':return Number(!!t.hill)+Number(active.some(n=>n.owner===p.id&&n.cityId!=null));
    case 'jokamachi':return Math.min(2,active.filter(n=>n.owner===p.id&&usesSpecialtySlot(n.district?.item)).length);
    case 'chidao':return Math.min(2,seen.filter(n=>n.owner===p.id&&!n.pillaged&&
      (n.improvement==='mine'||n.improvement==='quarry'||n.fort?.owner===p.id&&n.fort.hp>0)).length);
    case 'westmarket':return active.some(n=>n.owner===p.id&&(n.cityId!=null||baseItem(n.district?.item)==='theater'))?2:0;
    case 'suguba':return active.some(n=>n.owner===p.id&&baseItem(n.district?.item)==='holy')?2:0;
    case 'dockyard':{
      const capital=citiesById(g).get(p.capital);
      return capital?.owner===p.id&&distance(g,t,tileOf(g,capital))>=12?2:0;
    }
    default:return 0;
  }
}
export function adjacency(g,p,t,item){
  item=baseItem(item);const ns=neighbors(g.map,t),natural=naturalAdjacency(g,p,t,item);
  const civicHub=ns.filter(n=>n.owner===p.id&&!n.pillaged&&['govplaza','diplomatic_quarter'].includes(baseItem(n.district?.item))).length;
  if(civ6Rules(g)){
    const sight=visibleSet(p),seen=ns.map(n=>n.owner===p.id||sight.has(n.id)?n:p.knownTiles?.[n.id]).filter(Boolean);
    const active=seen.filter(n=>!n.pillaged&&(n.district?.kind==='district'||n.cityId!=null)),districts=Math.floor(active.length/2),near=k=>active.filter(n=>baseItem(n.district?.item)===k).length,mountains=seen.filter(n=>n.terrain==='mountain').length;
    const signature=signatureAdjacency(g,p,t,item,active,seen);
    if(item==='campus')return signature+natural+civicHub+districts+mountains+Math.floor(seen.filter(n=>n.feature==='jungle').length/2)+2*seen.filter(n=>['reef','geothermal'].includes(n.feature)).length;
    if(item==='holy')return natural+civicHub+districts+mountains+Math.floor(seen.filter(n=>n.feature==='forest').length/2)+holyPantheonAdjacency(g,p,t);
    if(item==='industrial'){
      const infrastructure=active.reduce((sum,n)=>sum+(n.owner===p.id?(BUILDINGS[n.district?.item]?.industrialAdjacency||0):0),0);
      const worked=seen.filter(n=>n.owner===p.id&&!n.pillaged);
      const copies=seen.filter(n=>RESOURCES[n.resource]?.category==='strategic'&&resourceRevealed(n.resource,p)).length;
      return signature+natural+civicHub+districts+infrastructure+copies+worked.filter(n=>n.improvement==='quarry').length+Math.floor(worked.filter(n=>['mine','lumbermill'].includes(n.improvement)).length/2);
    }
    if(item==='commercial'){
      const baths=g.settings.districtRules===1?active.filter(n=>n.owner===p.id&&n.district?.item==='roman_bath').length:0;
      return signature+civicHub+districts+(t.river?2:0)+near('harbor')*2+baths*BUILDINGS.roman_bath.industrialAdjacency;
    }
    if(item==='theater')return signature+natural+civicHub+districts+seen.filter(n=>n.district?.kind==='wonder'&&!n.pillaged).length*2+near('entertainment')*2+near('waterpark')*2;
    if(item==='harbor')return signature+civicHub+districts+seen.filter(n=>isWater(n)&&RESOURCES[n.resource]&&resourceRevealed(n.resource,p)).length+(seen.some(n=>n.cityId!=null)?2:0);
    return 0;
  }
  if(item==='campus')return natural+civicHub+ns.filter(n=>n.terrain==='mountain').length*2+Math.floor(ns.filter(n=>n.feature==='jungle').length/2);
  if(item==='holy')return natural+civicHub+ns.filter(n=>n.terrain==='mountain').length*2+Math.floor(ns.filter(n=>n.feature==='forest').length/2)+holyPantheonAdjacency(g,p,t);
  if(item==='industrial')return natural+civicHub+ns.filter(n=>n.improvement==='mine'||n.improvement==='quarry').length+ns.reduce((sum,n)=>sum+((n.owner===p.id&&!n.pillaged&&BUILDINGS[n.district?.item]?.industrialAdjacency)||0),0);
  if(item==='commercial')return civicHub+(t.river?2:0)+(ns.some(n=>baseItem(n.district?.item)==='harbor')?2:0)+ns.reduce((sum,n)=>sum+((n.owner===p.id&&!n.pillaged&&BUILDINGS[n.district?.item]?.industrialAdjacency)||0),0);
  if(item==='theater')return natural+civicHub+ns.filter(n=>n.district?.kind==='wonder').length*2;
  if(item==='harbor')return civicHub+ns.filter(n=>resourceImprovement(n)==='fishery').length+(ns.some(n=>n.cityId!==null)?2:0);
  return 0;
}
// The district, not the host city centre, anchors each regional amenity.
function parkAmenities(g,c,power){
  let value=operationalBuilding(g,c,'waterpark')?1:0;
  if(operationalBuilding(g,c,'ferriswheel'))value+=2;
  const cache=evaluationCaches.get(g);
  let parks=cache?.parks?.get(c.owner);
  if(!parks){
    parks=[];
    for(const host of g.cities){
      if(host.owner!==c.owner||!operationalBuilding(g,host,'aquarium'))continue;
      const site=host.districts.find(d=>d.item==='waterpark');
      if(site)parks.push({host,tile:g.map.tiles[site.tile],centre:operationalBuilding(g,host,'aquaticscenter')});
    }
    if(cache)(cache.parks??=new Map()).set(c.owner,parks);
  }
  let aquarium=0,centre=0;
  for(const park of parks){
    if(distance(g,tileOf(g,c),park.tile)>9||isFreeCity(c)&&park.host.id!==c.id)continue;
    aquarium=1;
    if(park.centre){
      const grid=park.host.id===c.id?power:cityPower(g,park.host);
      centre=Math.max(centre,grid.needed>0&&grid.powered?3:1);
    }
  }
  return value+aquarium+centre;
}
function coastalWonder(g,w){
  const site=g.map.tiles[w.tile];
  return !!site&&(site.terrain==='coast'||neighbors(g.map,site).some(n=>n.terrain==='coast'));
}
function amenityBalance(g,c,religious,heritage,unique,gov,suz,power,epoch,natural){
 const e=g.players[c.owner]?.ageEffects;
 return 2+patronHousing(g,c).amenities-(e?.eye?3:e?.baron?2:0)+parkAmenities(g,c,power)+gov.amenities+religious.amenities+heritage.amenities+unique.amenities+suz.amenities+(power.needed>0&&power.powered&&operationalBuilding(g,c,'stadium')?1:0)+Math.round(epoch.amenities)+(natural?.amenities||0)-Math.floor(c.population/2);
}
function luxuryDistribution(g,p,supplies){
 const cache=evaluationCaches.get(g);if(cache){cache.luxuries??=new Map();if(cache.luxuries.has(p.id))return cache.luxuries.get(p.id);}
 const cities=ownedCities(g,p),hasLux=Object.keys(supplies).some(k=>supplies[k]>0&&RESOURCES[k]?.category==='luxury');
 const result=allocateLuxuries(cities,supplies,c=>hasLux?amenityBalance(g,c,religionCityBonuses(g,c,adjacency),heritageCityBonuses(g,c),uniqueCityBonuses(g,p,c,adjacency),governorBonus(g,c,0),suzerainUniqueBonus(g,p,c),cityPower(g,c),epochCityBonuses(g,c,supplies),naturalCityBonuses(g,p,c)):0,g);
 if(cache)cache.luxuries.set(p.id,result);return result;
}
function workableCitizenTile(g,c,t){
 return !!t&&t.owner===c.owner&&t.id!==c.tile&&t.terrain!=='mountain'&&t.cityId==null&&!t.district&&distance(g,t,tileOf(g,c))<=3;
}
function cityTileLocks(g,c){
 return (c.workLocks||[]).filter(id=>{const t=g.map.tiles[id];return workableCitizenTile(g,c,t)&&t.territoryCity===c.id;}).slice(0,c.population);
}
function claimedWorkerLocks(g,p){
 const cache=evaluationCaches.get(g);
 if(cache){cache.workerLocks??=new Map();if(cache.workerLocks.has(p.id))return cache.workerLocks.get(p.id);}
 const all=new Map();for(const c of ownedCities(g,p))for(const id of cityTileLocks(g,c))all.set(id,c.id);
 if(cache)cache.workerLocks.set(p.id,all);return all;
}
export function cityYields(g,c,powerOverride){
  if(isFreeCity(c))return freeCityEconomy(g,c);
  const cache=evaluationCaches.get(g),ro=cache?.readOnly===true;
  let workedVer=cache?cache.workedVersion.get(c.owner)||0:0;
  if(cache){
    const hit=cache.cityYields.get(c.id);
    if(hit&&hit.workedVer===workedVer&&hit.owner===c.owner)return {...hit.result};
  }
  const p=g.players[c.owner],t=tileOf(g,c),y={food:3,production:2,gold:2+(p.capital===c.id?6:0),science:1+c.population*.7,culture:1+c.population*.3,faith:0,tourism:0},natural=naturalCityBonuses(g,p,c);
  Object.assign(y,climateCityYield(g,c,y));
  const religious= religionCityBonuses(g,c,adjacency),heritage=heritageCityBonuses(g,c),terrainBonuses=heritageTileModifiers(g,c),suzBonus=suzerainUniqueBonus(g,p,c),cityHousing=housing(g,c)+heritage.housing+religious.housing+suzBonus.housing+governorBonus(g,{...c,worked:[]}).housing;
  const claims=claimedWorkerLocks(g,p),locked=cityTileLocks(g,c),lockedSet=new Set(locked);
  const workable=tilesInRange(g.map,t,3).filter(n=>n.owner===p.id&&n.id!==t.id&&n.terrain!=='mountain'&&n.cityId==null&&!n.district&&(!n.workCityPinned||n.territoryCity===c.id)&&(!claims.has(n.id)||claims.get(n.id)===c.id));
  const occupied=new Set();
  for(const x of ownedCities(g,p))if(x.id!==c.id){const w=cityWorked(g,x);if(w)for(const wid of w)occupied.add(wid);}
  // Tile yields are pure within this assignment. Compute them once rather
  // than repeatedly during sort comparisons; do not cache across mutations.
  const eraEffects=p.ageEffects||{};
  const evaluated=new Map(),weights=workWeights(c.workFocus),aquarium=operationalBuilding(g,c,'aquarium');
  for(const n of workable){const value=religionTileYield(g,p,n,heritageTileYield(n,climateTileYield(g,n,tileYield(n,p,g)),terrainBonuses));
    if(suzBonus.coastProduction&&n.terrain==='coast'){value.production+=suzBonus.coastProduction;value.gold+=suzBonus.coastGold;}
    if(aquarium&&(n.terrain==='coast'&&resourceRevealed(n.resource,p)||n.feature==='reef'||archaeologyAt(g,p,n)==='shipwreck'))value.science=(value.science||0)+1;
    evaluated.set(n.id,{value,score:value.food*(c.population>=cityHousing?.8:1.5)+value.production*1.3+value.gold*.4+value.science+value.culture*.8+(value.tourism||0)*.8+focusScore(weights,value)});}
  workable.sort((a,b)=>evaluated.get(b.id).score-evaluated.get(a.id).score||a.id-b.id);
  const availableScores=[],availableIds=[];
  for(const n of workable)if(!occupied.has(n.id)&&!lockedSet.has(n.id)){availableIds.push(n.id);availableScores.push(evaluated.get(n.id).score);}
  const specialists=assignSpecialists(g,c,availableScores,ro,locked.length);for(const [k,n]of Object.entries(specialists.flat))y[k]+=n;
  const newWorked=[...locked,...availableIds.slice(0,specialists.remaining)];
  if(cache){
    const prevWorked=cityWorked(g,c);
    let same=Array.isArray(prevWorked)&&prevWorked.length===newWorked.length;
    if(same)for(let i=0;i<newWorked.length;i++)if(prevWorked[i]!==newWorked[i]){same=false;break;}
    if(!same){workedVer++;cache.workedVersion.set(c.owner,workedVer);}
  }
  if(ro){cache.workedByCity.set(c.id,newWorked);cache.specialistsByCity.set(c.id,specialists.assigned);}else c.worked=newWorked;
  const city=ro?{...c,worked:newWorked,specialistsAssigned:specialists.assigned}:c;
  for(const id of newWorked){
    const v=evaluated.get(id).value;for(const k of ALL_YIELD_KEYS)y[k]+=v[k]||0;
    const wt=g.map.tiles[id];
    if(wt&&!wt.improvement&&!wt.district&&!wt.pillaged){
      let appeal;
      for(const pres of neighbors(g.map,wt)){
        if(pres.owner!==p.id||pres.pillaged||pres.district?.item!=='preserve')continue;
        const pc=citiesById(g).get(pres.district.city);
        if(!pc||pc.owner!==p.id)continue;
        appeal??=tileAppeal(g,wt);
        if(appeal<2)break;
        const level=appeal>=4?2:1;
        if(hasBuilding(pc,'grove')){y.food+=level;y.faith+=level;if(level===2)y.culture+=2;}
        if(hasBuilding(pc,'sanctuary')){y.science+=level;y.gold+=level;if(level===2)y.production+=2;}
      }
    }
  }
  if(g.wonders.golden_gate?.city===c.id)heritage.flat.tourism=heritageCityBonuses(g,city).flat.tourism;
  let anyPillaged=false;
  for(const d of c.districts)if(g.map.tiles[d.tile].pillaged){anyPillaged=true;break;}
  let unavailable=null;
  if(anyPillaged){
    unavailable=new Set();
    for(const d of c.districts)if(g.map.tiles[d.tile].pillaged){unavailable.add(d.item);unavailable.add(baseItem(d.item));}
    for(let i=0;i<c.buildings.length;i++)for(const item of c.buildings)if(unavailable.has(BUILDINGS[item]?.building))unavailable.add(item);
  }
  for(const item of c.buildings){const b=BUILDINGS[item]||WONDERS[item];if(WONDERS[item]&&!operationalWonder(g,item,p.id)||unavailable?.has(item))continue;if(POWER_PLANTS.includes(item)){const idx=POWER_PLANTS.indexOf(item);if(POWER_PLANTS.some((key,ki)=>ki>idx&&hasBuilding(c,key)&&!unavailable?.has(key)))continue;}if(b?.yields)for(const k of ALL_YIELD_KEYS)y[k]+=(b.yields[k]||0)*(k==='tourism'&&eraEffects.postcard&&(WONDERS[item]||item==='nationalpark')?2:1);}
  const pRes=playerResources(g,p),campusAdjacency=1+(nationalEffects(p,gameTime(g)).campusAdjacency||0),epoch=epochCityBonuses(g,city,pRes);
  for(const d of c.districts){if(g.map.tiles[d.tile].pillaged)continue;const role=baseItem(d.item),bonus=adjacency(g,p,g.map.tiles[d.tile],role);const key={campus:'science',holy:'faith',industrial:'production',commercial:'gold',theater:'culture',harbor:'gold'}[role];if(key)y[key]+=bonus*(baseItem(d.item)==='campus'?campusAdjacency:1);
    if(eraEffects.astrolabe&&(role==='commercial'||role==='harbor')||eraEffects.steam&&role==='industrial')y.science+=bonus;
    if(eraEffects.ink&&usesSpecialtySlot(role))y.culture++;
    if(eraEffects.iron&&role==='industrial')y.production+=bonus;
    const special=districtVariant(p,role,g);
    if(special&&operationalBuilding(g,c,special.requires))y[special.yield]+=special.amount;
  }
  const cityWonders=wondersByCity(g).get(c.id);
  if(cityWonders)for(const w of cityWonders)if(operationalWonder(g,w.item,p.id)){if(operationalBuilding(g,c,'aquaticscenter')&&coastalWonder(g,w))y.tourism+=2;y.tourism+=((!g.heritage?4:0)+(traditionIndex(p)===4?2:0))*(eraEffects.postcard?2:1);}
  if(accord(g,'charter',p.id)>0)for(const r of g.routes)if(r.to===c.id&&r.owner!==p.id)y.gold+=4;
  const cityRoutes=routesByFrom(g).get(c.id);
  if(cityRoutes){
    const byId=citiesById(g),seen=tradeSight(g,p);
    for(const route of cityRoutes){
      const other=tradeDestination(g,route.to,byId);if(!other)continue;
      const {yields}=tradeLedger(g,p,c,other,route,{settle:true,natural,seen});
      for(const key in yields)y[key]=(y[key]||0)+yields[key];
    }
  }
  const pwr=powerOverride||cityPower(g,c),powerRatio=pwr.needed>0?pwr.supplied/pwr.needed:0;
  if(eraEffects.ark&&pwr.powered&&pwr.source&&!(pwr.sources||[pwr]).some(s=>['oilplant','coalplant'].includes(s.plant||s.source))){
    const n=Math.min(6,newWorked.filter(id=>g.map.tiles[id].improvement&&!g.map.tiles[id].pillaged).length);
    y.food+=n;y.production+=n;y.science+=n;
  }
  if(powerRatio>0){
    for(const b of c.buildings||[])if(POWER_DEMAND[b]&&operationalBuilding(g,c,b)){
      if(b==='lab'||b==='nuclear')y.science+=2*powerRatio;
      else if(b==='factory'||b==='spaceport')y.production+=2*powerRatio;
      else if(b==='exchange'||b==='seaport')y.gold+=2*powerRatio;
      else if(b==='broadcast')y.culture+=2*powerRatio;
      else if(b==='airport')y.tourism+=2*powerRatio;
    }
  }
  if(traditionIndex(p)===0&&hasBuilding(c,'campus'))y.science+=2;
  if(traditionIndex(p)===5&&neighbors(g.map,t).some(isWater))y.production+=2;
  if(traditionIndex(p)===6&&hasBuilding(c,'holy'))y.culture+=2;
  for(const [k,n]of Object.entries(epoch.flat))y[k]=(y[k]||0)+n;
  for(const [k,n]of Object.entries(natural.flat))y[k]=(y[k]||0)+n;
  const faithPlayer=c.religion!=null&&c.religion>=0?(g.players[c.religion]?.id===c.religion?g.players[c.religion]:g.players.find(o=>o.id===c.religion)):undefined;
  if(faithPlayer?.religion)y[RELIGIONS[faithPlayer.religion].yield||'faith']+=3;
  const luxurySupplies=luxuryDistribution(g,p,pRes),luxuries=luxurySupplies.count.get(c.id)||0;
  const unique=uniqueCityBonuses(g,p,city,adjacency);for(const [key,n]of Object.entries(unique.flat))y[key]=(y[key]||0)+n;
  for(const [k,n]of Object.entries(religious.flat))y[k]=(y[k]||0)+n;
  const govBonus=governorBonus(g,city,y.faith);for(const [key,n]of Object.entries(govBonus.flat))y[key]=(y[key]||0)+n;for(const [key,n]of Object.entries(cityStateBonuses(g,c)))y[key]=(y[key]||0)+n;for(const [key,n]of Object.entries(suzBonus.flat))y[key]=(y[key]||0)+n;
  const amenities=amenityBalance(g,c,religious,heritage,unique,govBonus,suzBonus,pwr,epoch,natural)+luxuries;
  for(const [key,value]of playerAdvanceBonuses(g,p).effectEntries)y[key]+=value;
  for(const [k,n]of Object.entries(heritage.flat))y[k]=(y[k]||0)+n;
  const leaderBonus=leaderCityBonuses(g,p,city),ageBonus=ageCityBonuses(g,p,city),national=nationalEffects(p,gameTime(g));
  for(const [key,n]of Object.entries(ageBonus.flat))y[key]=(y[key]||0)+n;
  for(const [key,n]of Object.entries(leaderBonus.flat))y[key]+=n;
  for(const [key,n]of Object.entries(allianceCityBonus(g,c)))y[key]=(y[key]||0)+n;
  const congress=congressEffects(g);
  if(c.religion!=null&&accord(g,'doctrine',g.players[c.religion]?.religion)>0)congress.faith=.2;
  if(accord(g,'digital',p.id)<0)congress.tourism=-.35;
  const fuelLaw=resolution(g,'fuel');
  if(fuelLaw?.choice==='support'&&POWER_PLANTS.findLast(k=>operationalBuilding(g,c,k))===fuelLaw.target+'plant')congress.production=.15;
  const warlordBoost=p.warlordThroneUntil>gameTime(g)?.2:0;
  for(const k of YIELD_KEYS){let multiplier=1+(k==='production'?warlordBoost:0)+(govBonus.multipliers[k]||0)+(heritage.multipliers[k]||0)+(congress[k]||0)+(epoch.multipliers[k]||0)+(natural.mult[k]||0)+(national[k]||0)+(leaderBonus.multipliers[k]||0)+(ageBonus.multipliers[k]||0)+(suzBonus.multipliers[k]||0);if((traditionIndex(p)===0&&k==='science')||(traditionIndex(p)===2&&k==='food')||(traditionIndex(p)===7&&k==='production'))multiplier+=.2;if(traditionIndex(p)===3&&k==='gold'||traditionIndex(p)===4&&k==='culture')multiplier+=.25;if(traditionIndex(p)===6&&k==='faith')multiplier+=.3;
    y[k]*=multiplier*Math.max(.65,1+Math.max(-4,Math.min(3,amenities))*.03)*(c.occupation>0?(OCCUPATION_POLICIES[c.occupationPlan?.policy]?.yieldRate??.55):1)*(c.loyalty<25?.25:c.loyalty<50?.5:c.loyalty<75?.75:1);
    y[k]=round(y[k]);
  }
  y.tourism*=(1+(govBonus.multipliers.tourism||0))*(1+(heritage.multipliers.tourism||0))*(1+(congress.tourism||0))*(1+(national.tourism||0)+(leaderBonus.multipliers.tourism||0)+(ageBonus.multipliers.tourism||0)+(epoch.multipliers.tourism||0)+(natural.mult.tourism||0))*(1+(national.tourismBoost||0));
  const result={...y,tourism:round(y.tourism),housing:cityHousing,amenities,luxuryAmenities:luxuries,luxuryResources:[...(luxurySupplies.deliveries.get(c.id)||[])],religionLoyalty:religious.loyalty,ageLoyalty:eraEffects.iron||eraEffects.waters&&remoteCity(g,p,c)?3:eraEffects.elite&&c.population<10?-3:0,netFood:round(y.food-c.population*2)};
  if(cache){cache.cityYields.set(c.id,{workedVer,owner:c.owner,result});return {...result};}
  return result;
}
// Share only base output. Re-exporting income would make alliances recursive.
function leagueIncome(g,p,y,base){
  let shared;
  for(const [id,r] of Object.entries(p.relations)){
    const ally=g.players[id];
    if(r.status!=='alliance'||!ally?.alive||!(p.ageEffects?.league||ally.ageEffects?.league))continue;
    const income=base(ally);
    shared??={...y};
    for(const key of ['science','culture'])shared[key]=round(shared[key]+income[key]*.15);
  }
  return shared||y;
}
export function empireYields(g,p){return evaluate(g,()=>leagueIncome(g,p,empireYieldsInternal(g,p),ally=>empireYieldsInternal(g,ally)));}
function empireYieldsInternal(g,p){const city=ownedCities(g,p).map(c=>cityYields(g,c));const y=Object.fromEntries([...YIELD_KEYS,'tourism'].map(k=>[k,round(sum(city,k))])),costs=militaryCosts(g,p);y.domesticGold=round(y.gold+treatyGoldDelta(g,p.id,{includeIncoming:false}));y.grossGold=round(y.gold+treatyGoldDelta(g,p.id));y.militarySalary=costs.salary;y.militaryMaintenance=costs.maintenance;y.militaryUpkeep=costs.upkeep;y.gold=round(y.grossGold-costs.upkeep);return y;}
export function militaryFinance(g,p){return financeState(g,p,empireYields(g,p));}
export function productionMultiplier(p,item,time=0,forceActive=false){const effects={...nationalEffects(p,time)};if(forceActive&&!(p.leaderAbility?.activeUntil>time))for(const [k,n]of Object.entries(leaderFor(p).effects))effects[k]=(effects[k]||0)+n;let value=1;if(UNITS[item]&&!UNITS[item].civilian){const unit=UNITS[item],domain=unit.domain||'land';if(traditionIndex(p)===1)value+=uniqueEnabled(p)?.1:.2;value+=(effects.militaryProduction||0)+(domain==='sea'?effects.navalProduction||0:0)+(domain==='air'?effects.airProduction||0:0)+(domain==='land'&&(TECHS[unit.tech]?.era??CIVICS[unit.civic]?.era??0)<=1?effects.earlyMilitaryProduction||0:0);}if(BUILDINGS[item]?.wallLevel)value+=effects.wallProduction||0;if(PROJECTS[item]?.stage)value+=effects.spaceProduction||0;const category=UNITS[item]?.class==='cavalry'?'cavalry':item==='builder'?'builder':item==='settler'?'settler':null;if(category)value+=effects[category+'Production']||0;const kind=PRODUCTION[item]?.kind;if(['district','wonder','project'].includes(kind))value+=effects[kind+'Production']||0;if(['commercial','harbor'].includes(item))value+=effects[item+'Production']||0;return Math.max(.1,value);}
// A reservation is derived from live orders, never a second piece of saved state.
function queuedPlacements(g,p,c){
  const q=c.productionQueue;if(q?.owner!==p.id)return [];
  const used=new Set(c.production?.tile!=null?[c.production.tile]:[]),valid=[];
  for(const next of q.items){
    const kind=PRODUCTION[next.item]?.kind;
    if((kind!=='wonder'&&kind!=='district')||used.has(next.tile)||!itemReady(g,p,c,next.item)||!buildableTile(g,p,c,next.item,next.tile,true)||!siteConsentValid(p,g.map.tiles[next.tile],next.clearResource))continue;
    used.add(next.tile);valid.push(next);
  }
  return valid;
}
const QUEUED_SITE_IN_USE='该地块已被本城在建或排队项目占用。';
function queuedPlotIds(g,p,c){
  const ids=new Set(queuedPlacements(g,p,c).map(next=>next.tile));
  if(c.production?.tile!=null)ids.add(c.production.tile);
  return ids;
}
function wonderReservations(g,p){
  const cache=evaluationCaches.get(g);
  if(cache?.wonderReservations?.has(p.id))return cache.wonderReservations.get(p.id);
  const owners=new Map(),own=ownedCities(g,p).sort((a,b)=>a.id-b.id);
  // Active work outranks a plan. Old saves can contain ties: stable city ID prevents mutual lockout.
  for(const c of own){const item=c.production?.item;if(WONDERS[item]&&!g.wonders[item]&&!owners.has(item))owners.set(item,c);}
  for(const c of own)if(c.productionQueue?.owner===p.id&&c.productionQueue.items.some(o=>WONDERS[o.item])){
    for(const {item} of queuedPlacements(g,p,c))if(WONDERS[item]&&!owners.has(item))owners.set(item,c);
  }
  if(cache)(cache.wonderReservations??=new Map()).set(p.id,owners);
  return owners;
}
function rivalCityReservation(g,p,c,item){
  // Grandfather already-running orders; the normal global completion/race-refund settlement stays authoritative.
  if(!WONDERS[item]||c.production?.item===item)return null;
  const holder=wonderReservations(g,p).get(item);
  return holder&&holder.id!==c.id?holder:null;
}
function buildableItem(g,p,c,item){return itemReady(g,p,c,item)&&!rivalCityReservation(g,p,c,item);}
function hasProductionBuilding(c,item,building){
 return !building||hasBuilding(c,building)||item==='broadcast'&&hasBuilding(c,'archaeological_museum')||item==='archaeologist'&&!!c.legacyArtifactAnnex;
}
function blockedByCongress(g,p,item){
  if(!g.congress?.resolutions.length)return false;
  if(accord(g,'patronage',baseItem(item))<0)return true;
  if(item==='coalplant'||item==='oilplant')return accord(g,'fuel',item.slice(0,-5))<0;
  if(NUCLEAR_DEVICES.includes(item)||item==='missilesilo'){
    const law=resolution(g,'nonproliferation');
    return law?.target===p.id&&law.embargo;
  }
  return false;
}
function itemReady(g,p,c,item,releasedCity=null){
  if(blockedByCongress(g,p,item))return false;
  if(item==='settler'&&p.ageEffects?.gate)return false;
  if(item===WALL_REPAIR)return !!wallRepairStatus(g,c)?.ready;
  const spec=PRODUCTION[item];if(item==='envoy'||spec?.heritage||!spec||spec.humanOnly&&!p.manual||!eligible(p,spec)||!contentEligible(p,spec))return false;const replacement=replacementFor(p,item);if(replacement!==item&&eligible(p,PRODUCTION[replacement])&&c.production?.item!==item)return false;
  if(UNITS[item]&&retiredUnit(p,item)&&!(uniqueEnabled(p)&&replacementFor(p,item)!==item&&c.production?.item===item))return false;
  if(spec.program&&!p.nuclearProjects?.includes(spec.program))return false;
  if(spec.nationalProgram&&(p.nuclearProjects?.includes(item)||ownedCities(g,p).some(o=>o.id!==c.id&&o.production?.item===item)))return false;
  if(NUCLEAR_DEVICES.includes(item)&&nuclearCapacityUsed(g,p,item)>=3)return false;
  if(!hasProductionBuilding(c,item,spec.building))return false;
  if(spec.airSlots&&spec.kind==='building'&&!operationalBuilding(g,c,spec.building))return false;
  if(item==='waterpark'&&hasBuilding(c,'entertainment')||item==='entertainment'&&hasBuilding(c,'waterpark'))return false;
  if(item==='museum'&&hasBuilding(c,'archaeological_museum')||item==='archaeological_museum'&&hasBuilding(c,'museum'))return false;
  if(climateBuildReason(g,p,c,item))return false;
  if(spec.resource&&(stockRules(g)&&stockCost(item,p)?!stockGateOff&&!!stockShortfall(g,p,item,c,cachedCommittedStock(g,p)):!playerResources(g,p)[spec.resource]))return false;
  if(spec.domain==='air'&&!c.districts.some(d=>airportSpace(g,p,g.map.tiles[d.tile])))return false;
  if(BUILDINGS[item]?.nationalLimit&&ownedCities(g,p).some(other=>hasBuilding(other,item)||other.id!==c.id&&other.production?.item===item))return false;
  if(BUILDINGS[item]&&hasBuilding(c,item))return false;
  if(POWER_PLANTS.includes(item)){const idx=POWER_PLANTS.indexOf(item);if(POWER_PLANTS.some((key,ki)=>ki>idx&&hasBuilding(c,key)))return false;}
  if(item==='settler'&&(c.population<2||ownedCities(g,p).length>=10))return false;
  if(item==='trader'&&(!usesTraders(g)||traderSlotsUsed(g,p,c.id)>=tradeCapacity(g,p)))return false;
  if((spec.religious||spec.faithOnly)&&c.production?.item!==item)return false;
  if(spec.domain==='sea'&&!cityNavalAccess(g,p,c))return false;
  if(PROJECTS[item]?.stage&&(!readySpaceMilestone(g,p,c,item)||spaceReservation(g,p,c,item,releasedCity)))return false;
  if(spec.accelerator&&!accelerationSite(g,p,c,item))return false;
  if(WONDERS[item]&&g.wonders[item])return false;
  if(usesSpecialtySlot(item)&&c.districts.filter(d=>usesSpecialtySlot(d.item)).length>=specialtyDistrictSlots(g,c))return false;
  return true;
}
function reservedProdTileOwner(g,tileId){
  const cache=evaluationCaches.get(g);
  if(cache){
    let rpt=cache.reservedProdTiles;
    if(!rpt){rpt=new Map();for(const other of g.cities){const pt=other.production?.tile;if(pt!=null)rpt.set(pt,rpt.has(pt)?-1:other.id);}cache.reservedProdTiles=rpt;}
    return rpt.get(tileId);
  }
  for(const other of g.cities)if(other.production?.tile===tileId)return other.id;
  return undefined;
}
// A placement quote is based on the builder's technology, not omniscient map data.
// An unrevealed deposit stays on the tile. Only bonuses are ever removable.
function siteResource(p,t){
  const key=t?.resource;
  return key&&resourceRevealed(key,p)?key:null;
}
function removableSiteResource(p,t){
  const key=siteResource(p,t);return RESOURCES[key]?.category==='bonus'?key:null;
}
function siteConsentValid(p,t,offered){
  return (offered===undefined||typeof offered==='string')&&(offered??null)===removableSiteResource(p,t);
}
function consumeDeposit(g,t){
  t.resource=null;
  // Only update current witnesses. Other observers keep their old survey.
  for(const who of g.players){
    const old=who.knownTiles?.[t.id];
    if(old&&visibleSet(who).has(t.id))who.knownTiles[t.id]={...old,resource:null};
  }
}
function openConstructionSite(g,p,c,item,tile,consent){
  // Call only after a legal order is actually admitted as CURRENT work, never a quote or queue preview.
  if(!consent)return;
  const t=g.map.tiles[tile];
  if(!t||!siteConsentValid(p,t,consent))throw Error('地块资源已变化，请重新确认选址。');
  consumeDeposit(g,t);
  event(g,'production',c.name+' 为建造'+PRODUCTION[item].name+'移除了'+RESOURCES[consent].name+'（地块 '+tile+'，无收获收益）。',p.id,null);
}
function legacyWaterwork(g,c,item,tile){
  return !waterworksEnabled(g)&&waterworkItem(item)&&c.production?.item===item&&c.production.tile===(tile??null)&&!c.production.waterworksRules;
}
function waterworkReason(g,p,c,item,t,knownOnly=false,completion=false){
  if(!waterworkItem(item)||!t)return null;
  const observed=knownOnly?n=>n.owner===p.id||visibleSet(p).has(n.id)?n:p.knownTiles?.[n.id]:n=>n;
  // Dynamic city endpoints may not be used from outside current/recalled sight.
  if(item==='aqueduct'&&!aqueductSite(g.map,tileOf(g,c),t,observed))return '水渠须贴着市中心，并在另一侧接河、淡水湖、绿洲或山脉。';
  if(item==='canal'&&!canalPorts(g.map,t,observed))return '运河须在平地连接两个有效入口，不能做成岔口或单端。';
  if(item==='dam'){
    const site=damSite(g.map,t);
    if(!site)return '水坝须落在泛滥平原，至少两边接同一条河。';
    for(const other of g.cities){
      for(const d of other.districts)if(d.item==='dam'){
        const plot=g.map.tiles[d.tile],tileView=observed(plot);
        if(tileView?.district?.item==='dam'&&damSite(g.map,plot)?.system===site.system)return '这条河已有水坝。';
      }
      if(!completion&&other.id!==c.id&&other.owner===p.id&&other.production?.item==='dam'&&
        damSite(g.map,g.map.tiles[other.production.tile])?.system===site.system)return '本国另一座城市已在这条河上开建水坝。';
    }
  }
  return null;
}
function buildableTile(g,p,c,item,target,knownOnly=false){
  const spec=PRODUCTION[item],t=g.map.tiles[target];
  if(!t||t.naturalWonder||coastalWorkBlocked(g,t)||t.owner!==p.id||distance(g,t,tileOf(g,c))>citySiteRadius(g)||t.cityId!==null||t.district||t.fort||t.terrain==='mountain'&&!WONDERS[item])return false;
  const deposit=siteResource(p,t),sameActive=c.production?.item===item&&c.production.tile===target;
  if(!sameActive&&deposit&&RESOURCES[deposit].category!=='bonus')return false;
  if(WONDERS[item]){if(!validWonderPlacement(g,p,c,item,t)&&!legacyWonderOrder(g,p,c,item,t.id))return false;}else if(Boolean(spec.water)!==Boolean(isWater(t)))return false;
  if(item==='waterpark'&&(t.terrain!=='coast'||t.feature==='reef'||!neighbors(g.map,t).some(n=>!isWater(n))))return false;
  if(baseItem(item)==='harbor'&&!sameActive&&(t.terrain!=='coast'||!neighbors(g.map,t).some(n=>!isWater(n))))return false;
  if(!legacyWaterwork(g,c,item,target)&&waterworkReason(g,p,c,item,t,knownOnly))return false;
  if(item==='preserve'){
    if(t.improvement)return false;
    // The lens and queue may use only the visible/remembered city centres. The submitted plot is rechecked on the real board.
    if(neighbors(g.map,t).some(n=>(knownOnly&&n.owner!==p.id?rememberedTile(p,n):n).cityId!=null))return false;
  }
  const cache=evaluationCaches.get(g);
  if(cache){const resOwner=reservedProdTileOwner(g,t.id);if(resOwner!==undefined&&resOwner!==c.id)return false;}else if(g.cities.some(other=>other.id!==c.id&&other.production?.tile===t.id))return false;
  return true;
}
export function buildable(g,p,c,item,target){
  if(item===WALL_REPAIR&&target!=null)return false;
  if(!buildableItem(g,p,c,item))return false;
  const spec=PRODUCTION[item];
  if(item==='dam'&&target==null&&legacyWaterwork(g,c,item,target))return true;
  if(spec.kind==='district'||spec.kind==='wonder')return buildableTile(g,p,c,item,target);
  return true;
}
function parkAdvice(g,p,c,op){
  if(!['waterpark','ferriswheel','aquarium','aquaticscenter'].includes(op.item))return {};
  const id=op.tile??c.districts.find(d=>d.item==='waterpark')?.tile;
  if(id==null)return {};
  const plot=g.map.tiles[id],near=ownedCities(g,p).filter(other=>distance(g,plot,tileOf(g,other))<=9);
  return {parkCities:near.length,parkNeed:Math.min(4,Math.max(0,1-cityYields(g,c).amenities)),
    parkTheaters:neighbors(g.map,plot).filter(n=>n.owner===p.id&&n.district?.item==='theater').length};
}
// Use the same production gates as the player, not a speculative/unreachable commission.
function questQueueItem(g,p,base){
  const item=replacementFor(p,base),spec=PRODUCTION[item];
  if(!spec||UNITS[item]&&(retiredUnit(p,item)||stockShortfall(g,p,item,null)))return null;
  const possible=g.cities.some(c=>c.owner===p.id&&(spec.kind==='district'?tilesInRange(g.map,tileOf(g,c),citySiteRadius(g)).some(t=>buildable(g,p,c,item,t.id)):buildable(g,p,c,item)));
  return possible?item:null;
}
export const UNIT_SUCCESSORS={scout:['skirmisher'],skirmisher:['ranger'],ranger:['specops'],specops:[],heavychariot:['knight'],quadrireme:['frigate'],privateer:['submarine'],batteringram:['siegetower'],balloon:['observationdrone'],infantry:['mechanized'],mechanized:[],modernarmor:[],rocketartillery:[],missilecruiser:[],assaultship:[],drone:[],rifleman:['infantry'],herbalist:['surgeon'],surgeon:['fieldmedic'],fieldmedic:['ambulance'],warrior:['swordsman'],slinger:['archer'],spearman:['pikeman'],pikeman:['pikeandshot'],pikeandshot:['atcrew'],atcrew:['modernat'],modernat:[],archer:['crossbow'],crossbow:['cannon'],horseman:['courser','knight'],courser:['cavalry'],knight:['cuirassier'],cuirassier:['cavalry'],cavalry:['helicopter'],helicopter:[],swordsman:['manatarms'],manatarms:['musket'],musket:['rifleman'],catapult:['trebuchet'],trebuchet:['bombard'],bombard:['artillery'],cannon:['machinegun'],machinegun:[],tank:['modernarmor'],artillery:['rocketartillery'],destroyer:['assaultship'],battleship:['missilecruiser'],bomber:['stealthbomber'],stealthbomber:[],fighter:['jetfighter'],jetfighter:['stealthfighter'],stealthfighter:[],antiair:['sam'],sam:[],galley:['caravel'],caravel:['ironclad'],ironclad:['destroyer'],frigate:['battleship'],submarine:['nuclearsubmarine'],nuclearsubmarine:[]};
export function successorsFor(p,type){return (UNIT_SUCCESSORS[baseItem(type)]||[]).map(key=>replacementFor(p,key)).filter(key=>contentEligible(p,UNITS[key]));}
export function retiredUnit(p,type){return successorsFor(p,type).some(next=>eligible(p,UNITS[next])||retiredUnit(p,next));}
// Older saves can record a unique unit's original traits only implicitly, by its unit type.
function preserveInnateVeteranTraining(u,previousType){
  const original=UNITS[previousType]?.initialTraits;
  if(u.innateTraits===undefined&&original?.length)u.innateTraits=[...original];
}
export const UNIT_UPGRADE_SECONDS=4;
export function unitUpgradeCost(g,from,to,player){const base=Math.ceil(Math.max(0,productionCost(g,to)-productionCost(g,from))*2+25*gamePace(g).factor),discount=player?Math.min(.4,(nationalEffects(player,gameTime(g)).upgradeDiscount||0)+(UNITS[from]?.upgradeDiscount||0)+(suzerainNationalEffects(g,player).upgradeDiscount||0)):0;return Math.ceil(base*(1-discount)*(armsLaw(g,to)>0?.6:1));}
// Quotes use only the owner's information and are revalidated at admission and completion.
export function unitUpgradeOptions(g,p,u){return evaluate(g,()=>{
  if(!p||!u||u.owner!==p.id||u.hp<=0)return [];
  const t=tileOf(g,u),resources=playerResources(g,p),time=gameTime(g);
  return successorsFor(p,u.type).map(item=>{
    const spec=UNITS[item],goldCost=unitUpgradeCost(g,u.type,item,p),requirements=[],reasons=[];
    if(spec.tech){requirements.push(TECHS[spec.tech].name);if(!has(p,spec.tech))reasons.push('需要科技：'+TECHS[spec.tech].name);}
    if(spec.civic){requirements.push(CIVICS[spec.civic].name);if(!has(p,spec.civic))reasons.push('需要市政：'+CIVICS[spec.civic].name);}
    if(spec.resource){const stock=stockRules(g)?stockCost(item,p):0;requirements.push(RESOURCES[spec.resource].name+(stock?' ×'+stock:''));const short=stock?stockShortfall(g,p,item,null,cachedCommittedStock(g,p)):resources[spec.resource]?'':'缺少战略资源：'+RESOURCES[spec.resource].name;if(short)reasons.push(short);}
    requirements.push(spec.domain==='air'?'可用航空基地':'己方领土');
    if(t?.owner!==p.id)reasons.push('需要返回己方领土');
    if(unitTransport(u,t))reasons.push('需要先登陆');
    if(spec.domain==='air'&&!operationalAirBase(g,p,u))reasons.push('需要可用的航空基地');
    if(u.activity||u.acted||u.moves<=0||(u.cooldownUntil||0)>time||receivingTreatment(g,u))reasons.push('等待当前行动或冷却结束');
    if(p.gold<goldCost)reasons.push('金币不足：还差 '+Math.ceil(goldCost-p.gold));
    const old=UNITS[u.type];
    return {item,goldCost,...(stockRules(g)&&stockCost(item,p)?{stockCost:stockCost(item,p),stockResource:spec.resource}:{}),seconds:UNIT_UPGRADE_SECONDS,requirements,reasons,available:!reasons.length,strengthGain:Math.max(spec.strength-old.strength,(spec.ranged||spec.strength)-(old.ranged||old.strength)),healingGain:(spec.medical||0)-(old.medical||0)};
  });
});}
// allSites lists every legal district / wonder plot (player placement lens); native AI keeps the three best plots.
export function productionOptions(g,p,c,{allSites=false}={}){return evaluate(g,()=>{
  const result=[],production=cityYields(g,c).production,nearby=tilesInRange(g.map,tileOf(g,c),citySiteRadius(g)),known=new Set(p.explored);
  const queueBlocked=allSites&&c.production?queuedPlotIds(g,p,c):null;
  for(const [item,spec] of Object.entries(PRODUCTION)){
    if(!buildableItem(g,p,c,item))continue;
    if(spec.kind==='district'||spec.kind==='wonder'){
      const frontier=item==='airport'?Object.values(p.knownCities||{}).filter(other=>other.owner!==p.id&&atWar(g,p.id,other.owner)).map(other=>g.map.tiles[other.tile]).filter(Boolean):[];
      const airPosition=frontier.length?new Map(nearby.map(t=>[t.id,Math.min(...frontier.map(target=>distance(g,t,target)))])):null;
      const possible=nearby.filter(t=>buildableTile(g,p,c,item,t.id,true)).map(t=>{const resource=RESOURCES[rememberedTile(p,t).resource];const clearResource=removableSiteResource(p,t);return {tile:t.id,...(clearResource&&!(c.production?.item===item&&c.production.tile===t.id)?{clearResource}:{}),adjacency:adjacency(g,p,t,item),placementLoss:placementLoss(g,p,c,t),siteRisk:climateSitePenalty(g,p,t,known),strategicDeposit:resource?.category==='strategic'&&(!resource.tech||has(p,resource.tech))};}).sort((a,b)=>(!p.manual?Number(a.strategicDeposit)-Number(b.strategicDeposit):0)||(airPosition?airPosition.get(a.tile)-airPosition.get(b.tile):0)||(p.manual?b.adjacency-a.adjacency:(b.adjacency-b.placementLoss*.75-b.siteRisk*.125)-(a.adjacency-a.placementLoss*.75-a.siteRisk*.125))||a.tile-b.tile).slice(0,allSites?nearby.length:3);
      const variant=districtVariant(p,item,g),itemCost=orderCost(g,c,{item,cost:productionCost(g,item,p)});
      for(const t of possible){const cur=c.production&&c.production.item===item&&c.production.tile===t.tile,shelved=cur?0:shelvedProgress(c,item,t.tile),rem=cur?Math.max(0,orderCost(g,c)-c.production.progress):Math.max(0,itemCost-c.storedProduction-shelved),rate=Math.max(.01,productionRate(g,c,cur?c.production:{item},production));result.push({item,...t,...(variant?{variant:variant.id}:{}),...(queueBlocked?.has(t.tile)?{queueBlocked:QUEUED_SITE_IN_USE}:{}),cost:itemCost,turns:Math.max(1,Math.ceil(rem/rate)),...(shelved?{shelved}:{})});}
    }else{const cur=c.production&&c.production.item===item&&(c.production.tile??null)===null,itemCost=orderCost(g,c,{item,cost:productionCost(g,item,p,c)}),shelved=cur?0:shelvedProgress(c,item,null),rem=cur?Math.max(0,orderCost(g,c)-c.production.progress):Math.max(0,itemCost-c.storedProduction-shelved),rate=Math.max(.01,productionRate(g,c,cur?c.production:{item},production));result.push({item,cost:itemCost,...(item===WALL_REPAIR?{wallRepair:wallRepairStatus(g,c)}:{}),turns:Math.max(1,Math.ceil(rem/rate)),...(shelved?{shelved}:{})});}
  }
  const available=new Set(result.map(op=>op.item));
  const modern=key=>successorsFor(p,key).some(next=>available.has(next)||modern(next));
  return result.map(op=>({...op,...(stockRules(g)&&stockCost(op.item,p)?{stockCost:stockCost(op.item,p)}:{}),obsolete:!!UNITS[op.item]&&!UNITS[op.item].siege&&modern(op.item)}));
});}
// Natural auras and visible fertility are lost when a district occupies an ordinary plot.
function placementLoss(g,p,c,t){
  const tile=planningTile(g,p,t),natural=naturalTileBonus(tile,p),withWeather=tileYield(tile,p,g),withoutWeather=tileYield({...tile,weather:undefined},p,g);
  const weights={food:2,production:1.4,gold:.4,science:1.5,culture:1.2,faith:1};
  return round(Object.entries(weights).reduce((sum,[key,weight])=>sum+weight*((natural[key]||0)+Math.max(0,withWeather[key]-withoutWeather[key])),0)*(cityWorked(g,c)?.includes(t.id)?1:.5));
}
function operationalHarborSites(g,p,c){
  return c.districts.filter(d=>baseItem(d.item)==='harbor').map(d=>g.map.tiles[d.tile])
    .filter(t=>t?.owner===p.id&&t.district?.city===c.id&&!t.pillaged&&isWater(t));
}
function cityNavalAccess(g,p,c){
  return neighbors(g.map,tileOf(g,c)).some(isWater)||operationalHarborSites(g,p,c).length>0;
}
export function unitDeployment(g,p,c,item,work={}){
  const spec=UNITS[item],entrant={owner:p.id,type:item};if(!spec||g.units.length>=2000)return null;
  const center=work.fortress!==undefined&&operationalFortress(g,c,work.fortress)?g.map.tiles[work.fortress]:tileOf(g,c);
  if(spec.domain==='air')return c.districts.map(d=>g.map.tiles[d.tile]).find(t=>airportSpace(g,p,t));
  if(spec.domain==='sea'){
    const harbors=operationalHarborSites(g,p,c),coast=neighbors(g.map,center).filter(isWater);
    const shore=tilesInRange(g.map,center,2).filter(t=>isWater(t)&&coast.some(water=>distance(g,water,t)<=1));
    return [...harbors,...coast,...harbors.flatMap(t=>neighbors(g.map,t).filter(isWater)),...shore].find(t=>
      t.owner===p.id&&(t.terrain!=='ocean'||has(p,oceanTech(g)))&&deploymentFree(g,t.id,entrant));
  }
  return [center,...tilesInRange(g.map,center,2).filter(t=>t.owner===p.id)].find(t=>t.terrain!=='mountain'&&!isWater(t)&&deploymentFree(g,t.id,entrant));
}
function monumentUnit(p,item){return p.ageEffects?.monument&&['settler','builder','trader'].includes(item);}
function civilianFaithCost(g,p,item){
  if(!monumentUnit(p,item)&&!(item==='archaeologist'&&p.ageEffects?.postcard))return null;
  // Faith builders already increment the purchase ledger. In new paced
  // worlds quote that ledger too, preserving the old price on existing saves.
  const cost=item==='builder'&&g.settings.openingPace===1?purchaseBase(g,item,p):productionCost(g,item,p);
  return Math.ceil(cost*2*.75);
}
function goldPurchaseQuote(g,p,item,c){
  const cost=purchaseCost(g,item,p,c);
  return monumentUnit(p,item)?{cost:Math.ceil(cost*.75)}:purchaseTempoQuote(g,p,item,'gold',cost);
}
// Quotes and execution share the same rules. Only owned city projections include quotes.
export function cityPurchases(g,p,c){return evaluate(g,()=>{
  if(c.owner!==p.id)return [];
  const rows=[],supplies=playerResources(g,p),ownedCount=ownedCities(g,p).length,deployCache={};
  const canDeploy=item=>{
    const spec=UNITS[item],slot=(spec.domain||'land')+(spec.civilian?':civilian':':military');
    return deployCache[slot]??=!!unitDeployment(g,p,c,item);
  };
  for(const [item,spec]of Object.entries(PRODUCTION)){
    if(!(UNITS[item]||BUILDINGS[item]?.kind==='building')||spec.heritage||spec.religious||spec.faithOnly||item==='envoy'||!eligible(p,spec)||!contentEligible(p,spec))continue;
    if(UNITS[item]&&retiredUnit(p,item)||replacementFor(p,item)!==item&&eligible(p,PRODUCTION[replacementFor(p,item)])||BUILDINGS[item]&&hasBuilding(c,item))continue;
    const {cost,rushFee}=goldPurchaseQuote(g,p,item,c),reasons=[];
    if(!hasProductionBuilding(c,item,spec.building))reasons.push('需要'+(BUILDINGS[spec.building]?.name||spec.building));
    {const short=stockRules(g)&&stockCost(item,p)?stockShortfall(g,p,item,null,cachedCommittedStock(g,p)):spec.resource&&!supplies[spec.resource]?'需要'+RESOURCES[spec.resource].name+'供应':'';if(short)reasons.push(short);}
    if(item==='settler'&&p.ageEffects?.gate)reasons.push('闭关锁国期间禁止招募');
    if(item==='settler'&&(c.population<2||ownedCount>=10))reasons.push(c.population<2?'需要至少 2 人口':'已达城市上限');
    if(item==='trader'&&(!usesTraders(g)||traderSlotsUsed(g,p,c.id)>=tradeCapacity(g,p)))reasons.push('商人名额已满');
    if(UNITS[item]&&!canDeploy(item))reasons.push(spec.domain==='air'?'需要完好且有空余机位的机场':'没有合法部署空间');
    if(!reasons.length&&!buildable(g,p,c,item))continue;
    const faith=civilianFaithCost(g,p,item);
    if(faith!==null){
      const missing=reasons.slice();
      if(p.faith<faith)missing.push('信仰不足：还差 '+Math.ceil(faith-p.faith));
      rows.push({item,currency:'faith',cost:faith,available:!missing.length,reasons:missing,action:{type:'recruitFaith',city:c.id,item}});
    }
    if(p.gold<cost)reasons.push('金币不足：还差 '+Math.ceil(cost-p.gold));
    rows.push({item,currency:'gold',cost,...(rushFee?{rushFee}:{}),...(stockRules(g)&&stockCost(item,p)?{stockCost:stockCost(item,p),stockResource:spec.resource}:{}),available:!reasons.length,reasons,action:{type:'purchase',city:c.id,item}});
  }
  for(const item of ['missionary','apostle','inquisitor','guru','naturalist','rockband','warriormonk']){
    const spec=UNITS[item],{cost,rushFee}=religiousRecruitmentQuote(g,p,item,c),reasons=[];
    if(spec.religious&&!g.players[c.religion]?.religion)reasons.push('需要城市主流宗教');
    const building=spec.religious?(item==='missionary'?'shrine':'temple'):spec.building;if(building&&!operationalBuilding(g,c,building))reasons.push('需要完好的'+BUILDINGS[building].name);
    if(spec.civic&&!has(p,spec.civic))reasons.push('需要'+CIVICS[spec.civic].name);
    if(!reasons.length&&!canRecruitReligious(g,p,item,c))reasons.push('尚不满足宗教招募条件');
    if(!canDeploy(item))reasons.push('没有合法部署空间');
    if(p.faith<cost)reasons.push('信仰不足：还差 '+Math.ceil(cost-p.faith));
    rows.push({item,currency:'faith',cost,...(rushFee?{rushFee}:{}),available:!reasons.length,reasons,religionOwner:c.religion,action:{type:'recruitFaith',city:c.id,item}});
  }
  for(const a of cityFaithPurchaseActions(g,p,c))rows.push({item:a.item,currency:'faith',cost:a.hint.faithCost,available:true,reasons:[],action:{type:a.type,city:c.id,item:a.item}});
  const reasons=[],spyCap=spyCapacity(p,g);if(!spyCap)reasons.push('需要外交部门市政');else if((g.espionage?.agents||[]).filter(a=>a.owner===p.id&&a.status!=='dead').length>=spyCap)reasons.push('间谍名额已满');if(p.gold<120)reasons.push('需要 120 金币');rows.push({item:'spy',currency:'gold',cost:120,available:!reasons.length,reasons,action:{type:'recruitSpy'}});
  return rows;
});}
export function orderCost(g,c,work=c.production){if(work?.item===WALL_REPAIR)return productionCost(g,WALL_REPAIR,null,c);const base=work?.cost??productionCost(g,work?.item);const pen=(NUCLEAR_DEVICES.includes(work?.item)||work?.item==='missilesilo')?(congressEffects(g).nuclearCostPenalty||0):0;
 const nuke=resolution(g,'nonproliferation');
 const levy=nuke?.choice==='support'&&nuke.target!==c.owner&&NUCLEAR_DEVICES.includes(work?.item);
 return Math.ceil(base*(1+pen+(levy||armsLaw(g,work?.item)<0?.5:0)));
}
export function operationalSpaceport(g,p,c){return c.owner===p.id&&c.districts.some(d=>d.item==='spaceport'&&g.map.tiles[d.tile]?.owner===p.id&&!g.map.tiles[d.tile].pillaged);}
// A launch milestone is national. Parallel ground/orbital support remains legal.
function spaceReservation(g,p,c,item,releasedCity=null){
  return ownedCities(g,p).find(other=>other.id!==c.id&&((other!==releasedCity&&other.production?.item===item)||
    (other.productionQueue?.owner===p.id&&other.productionQueue.items.some(o=>o.item===item))));
}
function readySpaceMilestone(g,p,c,item){
  const site=c.districts.find(d=>d.item==='spaceport'&&g.map.tiles[d.tile]?.owner===p.id&&!g.map.tiles[d.tile].pillaged);
  return c.owner===p.id&&item===nextSpaceProject(g,p)&&!!site&&!coastalWorkBlocked(g,g.map.tiles[site.tile]);
}
function accelerationSite(g,p,c,item,dispatch){
  const mode=PROJECTS[item]?.accelerator;
  const site=c.districts.find(d=>d.item==='spaceport'&&g.map.tiles[d.tile]?.owner===p.id&&!g.map.tiles[d.tile].pillaged);
  if(ownedCities(g,p).filter(other=>other.id!==c.id&&other.production?.item===item).length>=remainingSupportSlots(p,mode))return false;
  return canAccelerateExpedition(g,p,mode)&&c.owner===p.id&&!!site&&!coastalWorkBlocked(g,g.map.tiles[site.tile])&&(mode!=='ground'||(dispatch||cityPower(g,c)).powered);
}
function ageIndustry(g,p,item){
  const e=p.ageEffects;
  if(!e)return 1;
  if(e.steam&&WONDERS[item])return 1.15;
  if(e.fallout&&['manhattan','ivy','atomicbomb','hydrogenbomb'].includes(item))return 1.6;
  const space=PROJECTS[item]?.stage||PROJECTS[item]?.accelerator;
  if(space&&e.earthrise)return 1.2+Math.min(.2,Math.floor(computeOf(g,p)/8)*.04);
  if(e.eye&&(space||automated(item)))return 1.35;
  return 1;
}
function sponsored(g,item){
  const r=resolution(g,'patronage');
  if(r?.choice!=='support'||!BUILDINGS[item])return false;
  let key=baseItem(item);
  for(let i=0;i<8&&BUILDINGS[key]?.building;i++)key=baseItem(BUILDINGS[key].building);
  return r.target===key;
}
export function productionRate(g,c,work=c.production,baseProduction){
  if(work&&!work.repair&&blockedByCongress(g,g.players[c.owner],work.item))return 0;
  if(work?.item==='settler'&&g.players[c.owner]?.ageEffects?.gate)return 0;
  if(work?.item===WALL_REPAIR&&!wallRepairStatus(g,c)?.ready)return 0;
  const p=g.players[c.owner],effects=leaderFor(p).passive?.effects||{},echo=work&&c.id!==p.capital&&BUILDINGS[work.item]&&g.cities.some(cap=>cap.id===p.capital&&cap.owner===p.id&&hasBuilding(cap,baseItem(work.item)))?1+(effects.capitalBuildingEcho||0):1,local=work&&UNITS[work.item]&&operationalBuilding(g,c,'harbor')&&operationalBuilding(g,c,'workshop')&&(UNITS[work.item].domain==='sea'||['bombard','cannon','artillery','rocketartillery'].includes(baseItem(work.item)))?1+c.buildings.reduce((n,k)=>Math.max(n,BUILDINGS[k]?.harborMilitaryProduction||0),0):1,cg=congressEffects(g),conference=1+(work&&UNITS[work.item]&&!UNITS[work.item].civilian?(cg.militaryProduction||0):0)+(work&&PRODUCTION[work.item]?.kind==='district'?(cg.districtProduction||0):0),ancestral=work?.item==='settler'&&ownedCities(g,p).some(o=>operationalBuilding(g,o,'ancestralhall'))?1.35:1,valletta=work&&BUILDINGS[work.item]?.wallLevel?1+(suzerainNationalEffects(g,p).wallProduction||0):1,fort=work?.fortress!==undefined&&operationalFortress(g,c,work.fortress)&&!!UNITS[work.item]&&!UNITS[work.item].civilian&&(UNITS[work.item].domain||'land')==='land'?(domesticState(g,g.players[c.owner]).invaded?2:1.25):1,natProd=work?naturalCityBonuses(g,p,c):null,natMult=natProd?1+(['wonder','district'].includes(PRODUCTION[work.item]?.kind)?natProd.wonderAndDistrictProd:0)+(UNITS[work.item]&&!UNITS[work.item].civilian?natProd.militaryProd+(UNITS[work.item].domain==='sea'?natProd.navalProd:0):0)+(PROJECTS[work.item]?.stage?natProd.spaceProd:0):1;return work?(baseProduction??cityYields(g,c).production)*productionMultiplier(g.players[c.owner],work.item,gameTime(g))*ageIndustry(g,p,work.item)*(sponsored(g,work.item)?1.35:1)*echo*local*conference*ancestral*valletta*charterProduction(g,p,c,work)*natMult*(work.funded?1.5+(leaderFor(g.players[c.owner]).passive?.effects?.purchaseSpeedBonus||0):1)*fort*heritageProductionMultiplier(g,c,work)*religionWonderMultiplier(g,p,work.item)*governorProduction(g,c,work):0;}
export function fortressRecruitment(g,c){const cache=evaluationCaches.get(g);let forts=cache?.forts;if(!forts){forts=new Map();for(const t of g.map.tiles)if(t.fort&&t.territoryCity!=null){const list=forts.get(t.territoryCity)||[];list.push(t);forts.set(t.territoryCity,list);}if(cache)cache.forts=forts;}const bonus=domesticState(g,g.players[c.owner]).invaded?100:25;return (forts.get(c.id)||[]).filter(t=>operationalFortress(g,c,t.id)).map(t=>({tile:t.id,city:c.id,bonus}));}
export function healingTargets(g,p,u){
  if(!u||u.owner!==p.id||u.hp<=0||!UNITS[u.type]?.medical||unitTransport(u,tileOf(g,u))||(u.supportUntil||0)>gameTime(g))return [];
  return g.units.filter(v=>v.owner===p.id&&v.hp>0&&v.hp<100&&!UNITS[v.type].civilian&&!['sea','air'].includes(UNITS[v.type].domain)&&!v.activity&&!unitTransport(v,tileOf(g,v))&&(v.medicalUntil||0)<=gameTime(g)&&distance(g,tileOf(g,u),tileOf(g,v))<=1&&!g.units.some(other=>other.id!==u.id&&other.activity?.action.type==='heal'&&other.activity.action.targetUnit===v.id)).map(v=>({targetUnit:v.id,health:v.hp,healing:Math.min(Math.round(UNITS[u.type].medical*(operationalWonder(g,'hagia_sophia',p.id)?1.25:1)),100-v.hp),tile:v.tile}));
}
export function receivingTreatment(g,u){if(!u)return false;const cache=evaluationCaches.get(g);let patients=cache?.treatmentPatients;if(!patients){patients=new Map(g.units.filter(actor=>actor.activity?.action.type==='heal').map(actor=>[actor.activity.action.targetUnit,actor.owner]));if(cache)cache.treatmentPatients=patients;}return patients.get(u.id)===u.owner;}
function cityEntryOpen(g,u,city){
  return city.hp<=0&&(city.walls<=0||!!siegeSupport(g,u,city).tower);
}
export function canOccupyCity(g,u,city){
  const tile=g.map.tiles[city?.tile],spec=UNITS[u.type],p=g.players[u.owner];
  return !!tile&&!!p&&city.owner!==u.owner&&atWar(g,u.owner,city.owner)&&visibleSet(p).has(city.tile)&&cityEntryOpen(g,u,city)&&u.hp>0&&occupationUnit(u.type)&&!unitTransport(u,tileOf(g,u))&&(spec.domain==='sea'?navalTile(g,tile):!isWater(tile))&&!g.units.some(other=>other.id!==u.id&&other.hp>0&&other.tile===city.tile&&other.id!==linkedPartner(g,u)?.id&&(other.owner!==city.owner||protectedEnvoy(other)));
}
export function cityDispositionOptions(g,p){return g.cities.filter(c=>c.owner===p.id&&c.capturePending).map(c=>{const reason=c.isCapital?'原始首都必须保留。':Object.values(g.wonders).some(w=>w.city===c.id)?'拥有不可摧毁的奇观，必须保留。':'';const former=c.capturePending.previousOwner===FREE_CITY_OWNER&&g.players[c.capturePending.previousFreeOwner];const orig=emergencyLiberationRecipient(g,c,p)||(former&&former.id!==p.id?former:null)||(c.originalOwner!=null&&c.originalOwner!==p.id&&c.originalOwner!==c.capturePending?.previousOwner?g.players[c.originalOwner]:null);return {city:c.id,tile:c.tile,name:c.name,canRaze:!reason,reason,canLiberate:!!orig,...(orig?{originalOwner:orig.id,originalName:orig.short}:{})};});}
function startOccupation(g,c){
 if(g.settings.occupationRules===1)c.occupationPlan={remaining:OCCUPATION_PERIODS,policy:null};
}
function governCity(g,p,action){
 const c=g.cities.find(c=>c.id===action.city&&c.owner===p.id);
 const option=occupationOptions(g,c).find(o=>o.item===action.item);
 if(!option)throw Error('本城目前无法执行这项治理措施。');
 if(action.expectedCost!==undefined&&action.expectedCost!==option.goldCost)throw Error('治理费用已变动，请重新选择。');
 if(p.gold<option.goldCost)throw Error('治理所需金币不足。');
 p.gold-=option.goldCost;c.occupationPlan.policy=option.item;
 c.loyalty=Math.min(100,c.loyalty+option.immediate);
 delete c.loyaltyStatus;p.planRevision++;
 event(g,'conquest',p.short+' 在 '+c.name+' 推行'+option.name+'，花费 '+option.goldCost+' 金币。',p.id,null);
}
export function resolveCityDisposition(g,p,action){
 if(!['keepCity','razeCity','liberateCity'].includes(action.type))throw Error('Invalid city disposition.');
 const c=g.cities.find(c=>c.id===action.city&&c.owner===p.id&&c.capturePending);if(!c)throw Error('此城市没有待处理的占领决定。');
 if(action.type==='keepCity'){delete c.capturePending;event(g,'conquest',p.short+' 决定保留 '+c.name+'。',p.id,c.tile);return;}
 if(action.type==='liberateCity'){
  const option=cityDispositionOptions(g,p).find(v=>v.city===c.id);if(!option?.canLiberate)throw Error('此城市不能解放归还原主。');
  const orig=g.players[option.originalOwner];delete c.capturePending;
  const revived=!orig.alive;orig.alive=true;if(orig.capital===null||c.isCapital)orig.capital=c.id;
  c.owner=orig.id;c.hp=120;c.loyalty=100;c.occupation=0;delete c.loyaltyStatus;
  transferCityTerritory(g,c,orig.id);for(const d of c.districts)g.map.tiles[d.tile].owner=orig.id;
  const cityState=c.cityStateOrigin&&g.cityStates.states.find(s=>s.id===c.cityStateOrigin);if(cityState)cityState.capturedBy=orig.id;
  for(const w of Object.values(g.wonders).filter(w=>w.city===c.id))w.owner=orig.id;
  for(const u of g.units)if(u.tile===c.tile&&u.owner===p.id){const spot=neighbors(g.map,tileOf(g,c)).find(t=>!isWater(t)&&t.terrain!=='mountain'&&deploymentFree(g,t.id,u));if(spot)u.tile=spot.id;}
  if(p.relations[orig.id]){p.relations[orig.id].openBorders=true;orig.relations[p.id].openBorders=true;delete p.relations[orig.id].tradeBorderUntil;delete orig.relations[p.id].tradeBorderUntil;orig.relations[p.id].grievances=0;}
  p.diplomaticFavor=Math.min(1e7,(p.diplomaticFavor||0)+100);p.planRevision++;orig.planRevision++;
  event(g,'diplomacy',`${p.short} 解放了 ${c.name} 并归还给 ${orig.short}${revived?'（重燃文明之火）':''}，获得 +100 外交支持！`,p.id,c.tile,[orig.id]);
  refreshVisibility(g);return;
 }
 const option=cityDispositionOptions(g,p).find(v=>v.city===c.id);if(!option.canRaze)throw Error(option.reason);
 const state=c.cityStateOrigin&&g.cityStates.states.find(s=>s.id===c.cityStateOrigin);if(state){state.razed=true;state.capturedBy=p.id;state.hp=0;delete g.map.tiles[c.tile].cityState;}const tile=c.tile;for(const t of g.map.tiles)if(t.territoryCity===c.id||t.cityId===c.id||t.district?.city===c.id){t.owner=null;delete t.territoryCity;if(t.cityId===c.id)t.cityId=null;if(t.district?.city===c.id)t.district=null;if(t.fort){delete t.fort;t.fortRuin=true;}if(t.improvement)t.pillaged=true;}
 discardRemovedCityHeritage(g,c.id);
 for(const o of g.players)for(const r of Object.values(o.governors?.roster||{}))if(r.city===c.id){r.city=null;r.establishedAt=0;}for(const agent of g.espionage?.agents||[])if(agent.city===c.id&&!(agent.status==='mission'&&agent.mission==='rocketry')){agent.city=null;agent.mission=null;if(agent.status==='mission')agent.status='idle';}for(const unit of g.units)if(unit.airPatrolCity===c.id)delete unit.airPatrolCity;
 g.cities=g.cities.filter(v=>v!==c);removeTradeRoutes(g,r=>r.from===c.id||r.to===c.id);for(const o of g.players)if(o.id===p.id||o.visible.includes(tile)){delete o.knownCities?.[c.id];delete o.cityAppearances?.[c.id];}
 visual(g,'site',{type:'city',id:c.id,tile,owner:p.id},{action:'razed'});
 p.planRevision=(p.planRevision||0)+1;event(g,'conquest',p.short+' 摧毁了 '+c.name+'，原有领土恢复无主状态。',p.id,tile);refreshVisibility(g);
}
// Preserve a small remote conquest only when it genuinely shortens a convoy
// for a field army and is likely to survive the occupation with a garrison.
function viableForwardBase(g,p,city,old){
  if(!city.occupationPlan||g.settings.supplyLines!==1)return false;
  const target=tileOf(g,city);
  const theater=p.aiState?.ops?.find(op=>op.enemy===old&&
    (op.city===city.id||distance(g,target,tileOf(g,op))+2<=distance(g,g.map.tiles[op.rally],tileOf(g,op))));
  if(!theater)return false;
  const force=ownedUnits(g,p).filter(u=>fieldUnit(u)&&!UNITS[u.type].civilian&&(UNITS[u.type].domain||'land')==='land'&&
    u.hp>=.5*maxUnitHp(u.type)&&u.tile!==city.tile&&!unitTransport(u,tileOf(g,u))&&distance(g,tileOf(g,u),target)<=4);
  if(force.length<2||!force.some(u=>occupationUnit(u.type)))return false;
  const net=supplyNetwork(g,p);
  if(!net||!force.some(u=>net.hub[u.tile]===city.id&&supplyRank(net,u.tile)>0))return false;
  const status=currentLoyaltyView(g,city,p.id);
  if(status?.governance?.guard==null)return false;
  const turns=city.occupationPlan.remaining;
  // Forecast only current pressure and the scheduled end of the occupation
  // penalty. Do not count an unpurchased relief policy or an unassigned governor.
  return city.loyalty+status.change*turns+5*Math.max(0,turns-city.occupation)>0;
}
function occupyCity(g,p,u,city){
  if(!canOccupyCity(g,u,city))return false;
  if(city.isCapital||g.players[city.owner]?.capital===city.id)recordBattlefield(g,'capital',city.tile,[p.id,city.owner]);
  initializeTerritories(g);const old=city.owner,defender=g.players[old],former=city.freeCity?.formerOwner,capitalFall=city.isCapital||defender?.capital===city.id;if(defender)capitalAgenda(g,p.id,old,city,event);delete city.freeCity;
  delete city.loyaltyStatus;u.tile=city.tile;city.owner=p.id;city.hp=100;city.walls=0;city.loyalty=65;city.loyalty=Math.max(city.loyalty,heritageLoyaltyFloor(g,city));city.occupation=Math.max(0,3-(nationalEffects(p,gameTime(g)).captureRelief||0));city.production=null;if(city.activity?.nuclearReserved&&defender)returnWarhead(defender,city.activity.action);delete city.activity;if(g.settings.wallRepair===1&&wallCapacity(city))recordCityHit(g,city);else delete city.lastAttackedAt;city.attacked=false;city.cooldownUntil=city.attackUntil=0;
  const recovered=city.originalOwner===p.id&&p.relations[old]?.warKind==='liberation'&&p.relations[old]?.aggressor===p.id;
  if(recovered){
    city.loyalty=100;city.occupation=0;
  }
  transferCityTerritory(g,city,p.id);const state=city.cityStateOrigin&&g.cityStates.states.find(s=>s.id===city.cityStateOrigin);if(state)state.capturedBy=p.id;conquestEffects(g,p,city);if(ownedCities(g,p).some(o=>operationalBuilding(g,o,'warlords_throne')))p.warlordThroneUntil=gameTime(g)+100;epochEvent(g,p,'cityCaptured',{city},epochCtx);
  for(const district of city.districts)g.map.tiles[district.tile].owner=p.id;
  for(const tile of g.map.tiles)if(tile.owner===p.id&&tile.fort?.owner===old)tile.fort.owner=p.id;
  for(const wonder of Object.values(g.wonders).filter(w=>w.city===city.id))wonder.owner=p.id;
  for(const displaced of g.units.filter(other=>other.hp>0&&other.tile===city.tile&&other.owner===old&&!other.greatPerson&&!protectedEnvoy(other)))envoyKilled(g,displaced,p.id,event);
  const captives=g.units.filter(other=>other.tile===city.tile&&other.owner===old&&['settler','builder','militaryengineer'].includes(baseItem(other.type)));g.units=g.units.filter(other=>other.tile!==city.tile||other.owner!==old||other.greatPerson||protectedEnvoy(other)||captives.includes(other));
  for(const captive of captives){if(canCaptureCivilian(g,u,captive))captureCivilian(g,p,u,captive);else{const place=g.map.tiles.filter(t=>!isWater(t)&&t.terrain!=='mountain'&&(t.owner===null||t.owner===p.id)&&deploymentFree(g,t.id)).sort((a,b)=>distance(g,a,tileOf(g,city))-distance(g,b,tileOf(g,city))||a.id-b.id)[0];if(place){unlinkUnit(g,captive);captive.owner=p.id;captive.tile=place.id;captive.moves=0;captive.acted=true;captive.capturedFrom=old;captive.captureTurn=g.turn;delete captive.activity;delete captive.moveOrder;event(g,'capture',p.short+' 俘虏了 '+UNITS[captive.type].name+'。',old,city.tile);}else g.units=g.units.filter(v=>v!==captive);}}
  removeTradeRoutes(g,route=>g.cities.find(c=>c.id===route.from)?.owner!==route.owner);
  for(const other of g.players)if(other.alive&&other.id!==p.id&&!atWar(g,other.id,p.id))allowBorderExit(g,other.id,p.id);
  if(recovered){delete city.occupationPlan;delete city.capturePending;}
  else startOccupation(g,city);
  if(!recovered)city.capturePending={previousOwner:old,turn:g.turn,...(former===undefined?{}:{previousFreeOwner:former})};
  p.planRevision++;if(defender)defender.planRevision++;event(g,'conquest',`${p.short} 占领了 ${defender?defender.short+' 的 ': '自由城市 '}${city.name}！`,p.id,city.tile,old>=0?[old]:null);
  if(capitalFall)g.events[0].capitalFall=true;
  if(!p.manual&&!recovered){
    const relief=state&&g.diplomacy?.agendas.some(a=>a.reason==='stateLiberation'&&a.city===city.id&&
      a.emergency?.status==='active'&&(a.defender===p.id||a.votes[p.id]?.result==='joined'));
    if(relief&&ownedCities(g,p).length>=2&&!Object.values(g.wonders).some(w=>w.city===city.id)&&
       !g.heritage.works.some(w=>w.city===city.id||w.transfer?.city===city.id)){
      if(!state.met.includes(p.id))state.met.push(p.id);
      applyCityStateAction(g,p,{type:'liberateCityState',state:state.id},{liberate:s=>liberateCityState(g,p,s)});
      return true;
    }
    const option=cityDispositionOptions(g,p).find(v=>v.city===city.id);
    const remote=ownedCities(g,p).every(c=>c===city||distance(g,tileOf(g,c),tileOf(g,city))>12);
    const raze=option.canRaze&&p.strategy==='domination'&&city.population<=2&&remote&&!viableForwardBase(g,p,city,old);
    resolveCityDisposition(g,p,{type:emergencyLiberationRecipient(g,city,p)?'liberateCity':raze?'razeCity':'keepCity',city:city.id});
  }
  return true;
}
export function jumpTargets(g,p,u){
  const spec=UNITS[u.type],drop=spec?.dropRange;
  if(!drop&&(!spec?.jumpTech||!has(p,spec.jumpTech)))return [];
  if(u.owner!==p.id||receivingTreatment(g,u)||u.hp<=0||u.acted||u.moves<2||u.activity||linkedPartner(g,u)||movementBlocked(g,u)||(u.moveUntil||0)>gameTime(g)||(u.cooldownUntil||0)>gameTime(g))return [];
  const from=tileOf(g,u),visible=visibleSet(p);
  if(drop){
    if(from.owner!==p.id||isWater(from)||u.moveOrder)return [];
    const radius=operationalAirport(g,p,from)?spec.airportDropRange:drop;
    return tilesInRange(g.map,from,radius).filter(t=>t.id!==from.id&&visible.has(t.id)&&
      !isWater(t)&&t.terrain!=='mountain'&&t.cityId===null&&!t.cityState&&deploymentFree(g,t.id,u)&&
      canEnterTerritory(g,u,t)&&flightAllowed(g,p,u,t,true)).map(t=>({tile:t.id}));
  }
  return g.map.tiles.filter(t=>visible.has(t.id)&&distance(g,from,t)===2&&!isWater(t)&&t.terrain!=='mountain'&&t.cityId===null&&Number.isFinite(movementCost(g,p,u,from,t))).map(t=>({tile:t.id}));
}
export function movementCost(g,p,u,from,to){
  const spec=UNITS[u.type];if(to.cityState&&cityStateOwner(to.cityState)!==u.owner)return Infinity;if(spec.domain==='air')return Infinity;if((to.terrain==='mountain'&&!to.tunnel)||!canEnterTerritory(g,u,to))return Infinity;
  if(spec.domain==='sea'){if(!navalStepAllowed(g,from,to))return Infinity;if(to.terrain==='ocean'&&(!p||!has(p,oceanTech(g))))return Infinity;}
  else if(isWater(to)&&!(to.district?.item==='golden_gate'&&!to.pillaged)){if(!canEmbark(p,u.type,g)||to.terrain==='ocean'&&!has(p,oceanTech(g)))return Infinity;}
  const city=to.cityId!==null?g.cities.find(c=>c.id===to.cityId):null,capture=city&&canOccupyCity(g,u,city);
  if(capture&&spec.domain!=='sea'&&isWater(from))return Infinity;
  if(to.cityId!==null&&to.owner!==u.owner&&!capture&&!(u.type==='envoy'&&u.envoy?.capital===to.cityId))return Infinity;
  const partner=linkedPartner(g,u);
  const index=occupancyFor(g);
  if((index?index.byTile.get(to.id)||[]:g.units).some(x=>x.id!==u.id&&x.id!==partner?.id&&x.tile===to.id&&x.hp>0&&!cityAircraft(to,x)&&!canShareUnitTile(u,x)&&!(x.greatPerson&&displacesGreatPerson(u)&&atWar(g,u.owner,x.owner))&&!(capture&&x.owner===city.owner&&!protectedEnvoy(x))&&!canCaptureCivilian(g,u,x)))return Infinity;
  if(tileReserved(g,to.id,[u.id,...(partner?[partner.id]:[])],u))return Infinity;
  const pilgrim=p?.ageEffects?.lantern&&spec.religious&&to.owner!==u.owner;
  const terrainCost=!pilgrim&&(to.hill||to.feature)&&!UNITS[u.type].ignoreTerrain&&!u.veteranTraits?.includes('terrain')&&!heritageAura(g,u).ignoreTerrainPenalty&&!religionIgnoresTerrain(g,u,to)?1:0;
  const crossing=(from.river||to.river)&&(Array.isArray(from.riverEdges)&&Array.isArray(to.riverEdges)?riverBlocks(g,from,to):to.river&&!from.river);
  const riverPenalty=!pilgrim&&crossing&&p&&!has(p,'engineering')&&!u.veteranTraits?.includes('amphibious')&&!heritageAura(g,u).ignoreTerrainPenalty;
  const cost=isWater(to)?1+hostileSeaCost(g,u,to):to.tunnel?1:(1+terrainCost+(riverPenalty?1:0))*roadMultiplier(g,p,u,from,to);
  // A rough riverbank may consume a full movement allowance, never require more than one.
  // Keep this in the shared cost authority so paths, linked units and timed orders agree.
  return riverPenalty?Math.min(cost,movementAllowance(g,u),partner?.tile===u.tile?movementAllowance(g,partner):Infinity):cost;
}
export function reachable(g,p,u,includePaths=false,escort=true){
  if(u?.type==='trader')return [];
  if(occupancyFor(g))return reachableInternal(g,p,u,includePaths,escort);
  const outer=occupancyScope,cache=evaluationCaches.get(g);let scope=cache?.occupancy;if(!scope||scope.units!==g.units){scope=buildOccupancy(g);if(cache)cache.occupancy=scope;}
  occupancyScope=scope;try{return reachableInternal(g,p,u,includePaths,escort);}finally{occupancyScope=outer;}
}
function reachableInternal(g,p,u,includePaths,escort){
  if(movementBlocked(g,u)||g.realtime&&(u.moveUntil||0)>g.realtime.time)return [];
  if(UNITS[u.type].airCapacity&&carrierBusy(g,u))return [];
  if(UNITS[u.type].domain==='air'||u.type==='envoy'&&u.envoy?.state!=='travelling')return [];
  const partner=escort?linkedPartner(g,u):null,together=partner?.tile===u.tile;
  if(together&&(partner.activity||partner.acted||partner.moves<=0||(partner.moveUntil||0)>gameTime(g)||receivingTreatment(g,partner)))return [];
  const ownLimit=movementAllowance(g,u),otherLimit=together?movementAllowance(g,partner):Infinity;
  const limit=Math.min(ownLimit,otherLimit),budget=Math.min(u.moves,ownLimit,together?Math.min(partner.moves,otherLimit):Infinity);
  if(!Number.isFinite(budget)||budget<=0)return [];
  const controls=zocField(g,u),partnerControls=together?zocField(g,partner):new Set(),captureTiles=new Set(!UNITS[u.type].civilian&&!partner?g.units.filter(v=>canCaptureCivilian(g,u,v)).map(v=>v.tile):[]);
  const start={tile:u.tile,cost:0,steps:0,parent:null},found=new Map(),labels=new Map([[u.tile+':0',start]]),frontiers=new Map([[u.tile,[start]]]),queue=[start];
  // Retain a label per cell and step count: a cheaper road detour must not discard
  // a shorter route that can still reach a destination within the cell limit.
  for(let head=0;head<queue.length;head++){
    const current=queue[head],from=g.map.tiles[current.tile];
    if(labels.get(current.tile+':'+current.steps)!==current||current.steps>=limit||current.stopped||current.tile!==u.tile&&from.cityId!==null&&from.owner!==u.owner)continue;
    for(const t of neighbors(g.map,from)){
      if(t.id===u.tile)continue;
      const step=movementCost(g,p,u,from,t),cost=current.cost+(together?Math.max(step,movementCost(g,p,partner,from,t)):step),steps=current.steps+1,key=t.id+':'+steps;
      const frontier=frontiers.get(t.id)||[];
      if(cost>budget+1e-9||!Number.isFinite(cost)||frontier.some(record=>record.steps<=steps&&record.cost<=cost+1e-9))continue;
      const next={tile:t.id,cost,steps,stopped:controls.has(t.id)||partnerControls.has(t.id)||captureTiles.has(t.id),parent:includePaths?current:null};
      const retained=frontier.filter(record=>{if(steps<=record.steps&&cost<=record.cost+1e-9){labels.delete(t.id+':'+record.steps);return false;}return true;});
      retained.push(next);frontiers.set(t.id,retained);labels.set(key,next);queue.push(next);
      const best=found.get(t.id);if(!best||cost<best.cost-1e-9||Math.abs(cost-best.cost)<=1e-9&&steps<best.steps)found.set(t.id,next);
    }
  }
  return [...found.values()].map(({tile,cost,...record})=>{
    if(!includePaths)return {tile,cost,zoc:!!record.stopped};
    const path=[tile];for(let parent=record.parent;parent;parent=parent.parent)path.unshift(parent.tile);
    return {tile,cost,path,zoc:!!record.stopped};
  });
}
export function atWar(g,a,b){return ownersAtWar(g,a,b);}
export function canTrainVeteran(g,p,u,item){const t=u&&tileOf(g,u);return !!u&&u.owner===p.id&&u.hp>0&&!u.activity&&!u.acted&&u.moves>0&&t?.owner===p.id&&!unitTransport(u,t)&&veteranChoices(u).includes(item)&&(UNITS[u.type].domain!=='air'||operationalAirBase(g,p,u));}
const groundDomain=u=>UNITS[u.type]?.domain||'land';
const fieldMilitary=(g,u)=>u.hp>0&&!UNITS[u.type]?.civilian&&groundDomain(u)!=='air'&&!unitTransport(u,tileOf(g,u));
const viewerCanSee=(g,viewer,u)=>viewer===null||u.owner===viewer||g.players[viewer]?.visible.includes(u.tile);
function nearbyMilitary(g,t){
  const cache=evaluationCaches.get(g);
  if(!cache)return g.units.filter(u=>distance(g,t,tileOf(g,u))===1);
  if(!cache.combatCells){cache.combatCells=new Map();for(const u of g.units){const at=cache.combatCells.get(u.tile)||[];at.push(u);cache.combatCells.set(u.tile,at);}}
  return neighbors(g.map,t).flatMap(n=>cache.combatCells.get(n.id)||[]);
}
export function riverBetween(g,from,to){
  if(!from||!to||isWater(from)||isWater(to))return false;
  const direction=DIRECTIONS.findIndex(([dq,dr])=>g.map.index[canonicalTileKey(from.q+dq,from.r+dr,g.map)]?.id===to.id);
  return direction>=0&&(from.riverEdges?.includes(direction)||to.riverEdges?.includes((direction+3)%6))||false;
}
function formationBonus(g,u,t,flanking,viewer=null){
  const p=g.players[u.owner];if(!p?.civics.includes('militarytradition')||!fieldMilitary(g,u))return 0;
  const occupied=new Set(nearbyMilitary(g,t).filter(v=>v.id!==u.id&&v.owner===u.owner&&fieldMilitary(g,v)&&groundDomain(v)===groundDomain(u)&&(!flanking||!UNITS[v.type].ranged)&&viewerCanSee(g,viewer,v)).map(v=>v.tile));
  return Math.min(6,occupied.size*2);
}
function intelligenceLevel(g,owner,other,t,viewer){
  const p=g.players[owner];if(!p||!g.players[other]||!p.met.includes(other))return 0;
  let level=((p.relations[other]?.embassy||p.relations[other]?.delegation)?1:0)+((viewer===null||viewer===owner)&&g.espionage?.agents.some(a=>a.owner===owner&&a.listeningOwner===other&&a.listeningUntil>gameTime(g))?1:0)+(nationalEffects(p,gameTime(g)).intelligenceBonus||0)+((viewer===null||viewer===owner)?cyberIntel(g,owner,other):0)+['printing','computers','telecommunications'].filter(k=>p.techs.includes(k)).length;
  const cache=evaluationCaches.get(g);
  if(cache&&!cache.reconUnits)cache.reconUnits=g.units.filter(u=>u.type==='scout'||UNITS[u.type]?.recon||UNITS[u.type]?.airOnly&&groundDomain(u)==='air');
  const scouts=cache?.reconUnits||g.units;
  if(scouts.some(u=>{
    if(u.owner!==owner||u.hp<=0||!viewerCanSee(g,viewer,u))return false;
    const base=tileOf(g,u);
    if(u.type==='scout'||UNITS[u.type]?.recon)return !unitTransport(u,base)&&distance(g,t,base)<=(UNITS[u.type].vision||2);
    if(!UNITS[u.type]?.airOnly||groundDomain(u)!=='air'||!operationalAirBase(g,p,u)||distance(g,t,base)>attackRange(g,u))return false;
    // A visible hostile fighter is possible reconnaissance; never expose its private patrol assignment.
    if(viewer!==null&&viewer!==owner)return true;
    return g.cities.some(c=>c.id===u.airPatrolCity&&c.owner===owner&&distance(g,t,tileOf(g,c))<=3&&distance(g,base,tileOf(g,c))<=attackRange(g,u));
  }))level++;
  return Math.min(4,level);
}
function intelligenceBonus(g,owner,other,t,viewer=null){return g.players[other]?.ageEffects?.cipher?0:Math.max(0,intelligenceLevel(g,owner,other,t,viewer)-intelligenceLevel(g,other,owner,t,viewer))*3;}
// Public previews use remembered ownership for unseen destinations.
export function homelandCombatBonus(g,u,viewer=null){const p=g.players[u.owner],t=tileOf(g,u);if(!UNITS[u.type]||!p||civilizationEra(p)>3)return 0;const observer=g.players[viewer],owner=viewer===null||observer?.visible.includes(t.id)?t.owner:observer?rememberedTile(observer,t).owner:null;return owner===u.owner?5:0;}
export function unitCombatProfile(g,u,defending=false,opponent=null,{viewer=null,ranged=false}={}){
  const p=g.players[u.owner],s=UNITS[u.type],t=tileOf(g,u),modifiers=[];
  const add=(key,value)=>{if(value)modifiers.push({key,value});};
  if(g.settings.supplyLines===1&&(viewer==null||viewer<0||viewer===u.owner))add('fieldSupply',supplyPenalty(u));
  let base=s.strength;add('supplyShortage',stockRules(g)&&u.supplyShortage&&maintenanceResource(u.type,p)?-8:0);add('training',u.training||0);add('experience',veteranCombatBonus(u));add('wounded',s.ignoreWounds||heritageAura(g,u,viewer).woundedCombatPenaltyImmunity?0:-Math.floor((maxUnitHp(u.type)-u.hp)/20));
  if(unitTransport(u,t)){const strength=Math.max(5,Math.min(18,(base+sum(modifiers,'value'))*.22));add('embarked',strength-base-sum(modifiers,'value'));add('homeland',homelandCombatBonus(g,u,viewer));return {base,strength:base+sum(modifiers,'value'),modifiers};}
  if(ranged)base=s.ranged||base;
  if(p&&!s.civilian){
   const role=unitRoleClass(u.type);
   const service=resolution(g,'forces')?.target==='land'&&!['naval','siege','air'].includes(role)?'land':role;
   add('congress',4*accord(g,'forces',service));
  }
  if(u.formation==='corps')add('formation',10);else if(u.formation==='army')add('formation',17);
  add('cityState',charterCombat(g,p,u,defending,opponent,ranged));
  if(u.levied&&p&&ownedCities(g,p).some(o=>operationalBuilding(g,o,'foreignministry')))add('foreignMinistry',4);
  if(!defending&&u.veteranTraits?.includes('assault'))add('assault',2);
  if(defending&&u.veteranTraits?.includes('bastion')&&t.owner===u.owner)add('bastion',3);
  if(defending&&groundDomain(u)==='land'&&u.veteranTraits?.includes('terrain')&&(t.hill||['forest','jungle'].includes(t.feature)))add('terrainTraining',2);
  if(u.veteranTraits?.length){
    const tr=u.veteranTraits,oppUnit=opponent&&UNITS[opponent.type];
    const landTarget=oppUnit&&(oppUnit.domain||'land')==='land';
    const cityTarget=opponent&&!oppUnit&&tileOf(g,opponent);
    if(!defending&&tr.includes('battlecry')&&landTarget&&!oppUnit.civilian)add('promotion',4);
    if(defending&&tr.includes('tortoise')&&(oppUnit?.ranged||cityTarget))add('promotion',6);
    if(!defending&&ranged&&tr.includes('volley')&&landTarget)add('promotion',4);
    if(!defending&&tr.includes('incendiary')&&opponent&&!oppUnit)add('promotion',5);
    if(!defending&&tr.includes('shells')&&opponent&&!oppUnit)add('promotion',6);
    if(defending&&tr.includes('expert_crew'))add('promotion',4);
    if(defending&&tr.includes('caparison')&&oppUnit&&(oppUnit.antiCavalry||oppUnit.ranged))add('promotion',5);
    if(!defending&&tr.includes('bombardment_sea')&&(oppUnit?.domain==='sea'||cityTarget&&neighbors(g.map,cityTarget).some(isWater)))add('promotion',5);
    if(tr.includes('dogfight')&&oppUnit?.domain==='air')add('promotion',6);
    if(!defending&&tr.includes('strafing')&&(landTarget||cityTarget))add('promotion',5);
    if(tr.includes('ambush'))add('promotion',6);
  }
  if(p){add('leader',leaderUnitBonus(g,u,defending));add('dedication',ageUnitBonus(g,u,defending,opponent,ranged));const effects=nationalEffects(p,gameTime(g));add('national',(effects.combat||0)+(s.domain==='sea'?effects.navalCombat||0:0));add('civilization',(traditionIndex(p)===1?(uniqueEnabled(p)?2:4):0)+(traditionIndex(p)===5&&s.domain==='sea'?5:0));add('epoch',epochUnitCombat(g,u,defending,opponent));}
  add('religionBelief',religionCombatBonus(g,u,opponent));add('religiousWar',religionWarBonus(g,u,opponent));add('heritage',heritageCombatBonus(g,u,defending,opponent,viewer));add('natural',naturalUnitCombat(g,u,defending,opponent,viewer));add('homeland',homelandCombatBonus(g,u,viewer));add('unique',uniqueCombatBonus(g,u,defending,opponent,viewer,ranged));
  if(opponent&&(UNITS[opponent.type]?.class==='cavalry'||['tank','modernarmor'].includes(baseItem(opponent.type))))add('antiCavalry',s.antiCavalry||0);
  if(!defending&&s.siege&&groundDomain(u)==='land'&&opponent&&UNITS[opponent.type]&&!UNITS[opponent.type].civilian)add('siegeVsUnit',u.veteranTraits?.includes('expert_crew')?-8:-14);
  if(opponent)add('militaryAlliance',allianceCombat(g,p,opponent.owner));
  add('carrierGroup',fleetStrength(g,u,viewer));
  if(g.settings?.combinedArms===1&&!s.antiCavalry&&siegeSupportEligible(u.type)&&UNITS[opponent?.type]?.antiCavalry)add('infantryCounter',5);
  if(opponent&&UNITS[opponent.type]?.submarine)add('antiSubmarine',defending?s.antiSubmarine||0:0);
  if(opponent&&!defending&&(UNITS[opponent.type]?.domain==='sea'||unitTransport(opponent,tileOf(g,opponent))))add('antiNaval',s.antiNaval||0);
  if(defending&&groundDomain(u)==='land'&&!isWater(t)){if(t.fort?.owner===u.owner&&t.fort.hp>0)add('fort',6);if(t.owner===u.owner&&t.improvement==='alcazar'&&!t.pillaged)add('alcazar',4);if(t.hill)add('hill',3);if(['forest','jungle'].includes(t.feature))add('woods',3);if(t.feature==='marsh')add('marsh',-2);if(u.fortified)add('fortified',5);}
  if(opponent){
    const target=tileOf(g,opponent),melee=!unitHasRanged(p,u.type)&&fieldMilitary(g,u),enemyMelee=UNITS[opponent.type]&&!unitHasRanged(g.players[opponent.owner],opponent.type)&&fieldMilitary(g,opponent);
    if(!defending&&melee&&groundDomain(u)==='land'&&!u.veteranTraits?.includes('amphibious')&&riverBetween(g,t,target))add('river',-5);
    if(!defending&&melee&&UNITS[opponent.type]&&fieldMilitary(g,opponent)&&groundDomain(u)===groundDomain(opponent)&&distance(g,t,target)===1)add('flanking',Math.min(s.flankingCap||9,formationBonus(g,u,target,true,viewer)*(1+(s.flankingMultiplier||0)+(heritageAura(g,u,viewer).flankBonusMultiplier||heritageAura(g,u,viewer).flankingBonusMultiplier||0)+(p?nationalEffects(p,gameTime(g)).flankingMultiplier||0:0))));
    if(defending&&enemyMelee&&fieldMilitary(g,u)&&groundDomain(u)===groundDomain(opponent))add('support',formationBonus(g,u,t,false,viewer));
    if(!s.civilian)add('protectorate',protectorateBonus(g,p,opponent.owner,defending?t:target,viewer));
    if(!s.civilian)add('intelligence',intelligenceBonus(g,u.owner,opponent.owner,defending?t:target,viewer));
  }
  if(g.settings?.combinedArms===1)add('combinedLimit',strengthAdjustment(modifiers));
  return {base,strength:base+sum(modifiers,'value'),modifiers};
}
export function unitStrength(g,u,defending=false,opponent=null){return unitCombatProfile(g,u,defending,opponent).strength;}
function knownMilitaryAssessment(g,p,other){return militaryAssessment(g,p,other,u=>unitCombatProfile(g,u,false,null,{viewer:p.id}).strength);}
function cityFireStrengths(g,p,c,enemy,viewer=null){
  return [35+p.techs.length+(governorHas(g,c,'gov_warlord')?5:0)+(governorHas(g,c,'gov_warlord','c')?5:0)+intelligenceBonus(g,p.id,enemy.owner,tileOf(g,enemy),viewer),
    unitCombatProfile(g,enemy,true,c,{viewer}).strength];
}
function wallAttackContext(g,u,city,ranged,viewer=null){
  const t=tileOf(g,u),spec=UNITS[u.type];
  return {...(!ranged&&siegeSupport(g,u,city,viewer)),wallSpecialty:(!ranged&&!spec.ranged&&!!spec.ancientWallDamage)||t.owner===u.owner||neighbors(g.map,t).some(n=>n.fort?.owner===u.owner&&n.fort.hp>0)};
}
// A garrison anchors two lines of defenders. Only contact intelligence is
// used in the preview. Aircraft, ships, workers and routed troops add nothing.
export function cityScreen(g,city,viewer=null){
  if(g.settings.fieldLogistics!==1||city.owner<0)return 0;
  const center=tileOf(g,city),watcher=viewer!=null&&viewer>=0&&viewer!==city.owner?g.players[viewer]:null;
  const baseline=26+city.population*2+g.players[city.owner].techs.length*.8;
  let guard=0,inner=false,reserve=false;
  for(const unit of g.units){
    if(unit.owner!==city.owner||unit.hp<=0)continue;
    const s=UNITS[unit.type];
    if(s.civilian||s.navalOnly||s.domain==='sea'||s.domain==='air'||!s.strength)continue;
    const t=tileOf(g,unit),range=distance(g,center,t);
    if(range>2||isWater(t)||watcher&&(!visibleSet(watcher).has(unit.tile)||!unitDetected(g,unit,viewer)))continue;
    const health=Math.min(1,unit.hp/maxUnitHp(unit.type));
    // A full garrison can hold the center at its own melee strength.
    // Population and advances never stack twice with that strength floor.
    if(range===0){
      const training=Math.max(0,s.strength-baseline),works=Math.min(12,3+s.strength/6);
      guard=Math.max(guard,Math.round((training+works)*health));
    }
    else if(health>=.5&&occupationUnit(unit.type)){
      if(range===1)inner=true;else reserve=true;
    }
  }
  return guard+(guard&&inner?(reserve?6:3):0);
}
function combatStrengths(g,u,enemy,viewer=null){
  const ranged=(unitHasRanged(g.players[u.owner],u.type)||distance(g,tileOf(g,u),tileOf(g,enemy))>1&&!!groupFor(g,u,viewer))&&!unitTransport(u,tileOf(g,u)),attack=unitCombatProfile(g,u,false,enemy,{viewer,ranged});
  if(UNITS[enemy.type])return {attack,defense:unitCombatProfile(g,enemy,true,u,{viewer}),ranged};
  const base=26,modifiers=[{key:'population',value:enemy.population*2},{key:'cityAdvances',value:isFreeCity(enemy)?(enemy.freeCity?.era||0)*4:g.players[enemy.owner].techs.length*.8}];
  const screen=cityScreen(g,enemy,viewer);
  if(screen)modifiers.push({key:'cityScreen',value:screen});
  if(governorHas(g,enemy,'gov_warlord'))modifiers.push({key:'governor',value:5});
  if(heritageCityDefense(g,enemy))modifiers.push({key:'heritage',value:heritageCityDefense(g,enemy)});if(enemy.walls>0)modifiers.push({key:'walls',value:9});if(tileOf(g,enemy).hill)modifiers.push({key:'hill',value:3});const intel=intelligenceBonus(g,enemy.owner,u.owner,tileOf(g,enemy),viewer);if(intel)modifiers.push({key:'intelligence',value:intel});
  return {attack,defense:{base,strength:base+sum(modifiers,'value'),modifiers},ranged};
}
function damage(g,attack,defense){return Math.round(combatDamage(attack,defense,.9+gameRandom(g)*.2));}
function awardEpochKill(g,p,enemy,unit){
  if(!p||!UNITS[enemy.type]||UNITS[enemy.type].civilian)return;
  if(enemy.owner>=0){
    const kinds=[];
    if(UNITS[enemy.type].domain==='sea')kinds.push('sink');
    if(enemy.formation)kinds.push('formationKill');
    if(unit&&(automated(unit.type)||unit.type.startsWith('stealth')))kinds.push('machineKill');
    ageRecord(g,p,kinds,'kill:'+enemy.id);
  }
  epochEvent(g,p,'kill',{unit,enemy},epochCtx);
  boost(g,p,'archery');
}
function gainExperience(g,u,n,{fixed=false,attack=false}={}){
  const spec=UNITS[u.type],p=g.players[u.owner];
  if(n<=0||u.hp<=0||!spec||spec.civilian||spec.consumable)return;
  const drill=attack&&p?suzerainTier(g,p,'喀布尔'):0;
  const factor=fixed?1:1+(drill===3?1:drill*.25)+(p?nationalEffects(p,gameTime(g)).xpMultiplier||0:0)+(p?.ageEffects?.earthrise&&spec.domain==='air'?.5:0)+(spec.xpMultiplier||0);
  if(!addUnitExperience(u,Math.round(n*factor)))return;
  u.hp=Math.min(maxUnitHp(u.type),u.hp+15);
  event(g,'military',`${stateForOwner(g,u.owner)?.name||p?.short||'蛮族'} 的 ${spec.name} 晋升至 ${u.level} 级。`,u.owner,u.tile);
}
// Award a smaller share on defense, only for actual incoming damage.
// Counter-kills earn the normal strike share without active-attack bounties.
function defenseExperience(g,u,dealt,counterKill=false){
  if(u.owner>=0&&dealt>0)gainExperience(g,u,counterKill?6:Math.min(2,dealt));
}
function cleanUnits(g,clearedBy=null){
 const clearedTiles=new Set(g.units.filter(u=>u.hp<=0&&u.owner===-1&&g.map.tiles[u.tile]?.camp).map(u=>u.tile));
 heritageRelicsOnDeath(g,{event});
 for(const plane of g.units.filter(u=>u.carrierId!==undefined)){const carrier=g.units.find(c=>c.id===plane.carrierId&&c.owner===plane.owner&&c.hp>0&&UNITS[c.type]?.airCapacity);if(carrier)plane.tile=carrier.tile;}
 for(const plane of g.units.filter(u=>u.hp>0&&u.carrierId!==undefined&&!carrierFor(g,u))){
  // Losing the flight deck forces a legal emergency landing, without free healing.
  const flight=plane.activity,nukeOwner=flight?.nuclearReserved?g.players[flight.owner]:null;delete plane.carrierId;delete plane.activity;delete plane.airPatrolCity;
  const base=rebaseTargets(g,g.players[plane.owner],{...plane,acted:false,moves:1,moveUntil:0}).filter(b=>flightAllowed(g,g.players[plane.owner],plane,g.map.tiles[b.tile])).sort((a,b)=>distance(g,tileOf(g,plane),g.map.tiles[a.tile])-distance(g,tileOf(g,plane),g.map.tiles[b.tile])||a.tile-b.tile)[0];
  if(base){const from=plane.tile;if(nukeOwner)returnWarhead(nukeOwner,flight.action);plane.tile=base.tile;if(base.carrier!==undefined)plane.carrierId=base.carrier;plane.acted=true;plane.moves=0;plane.cooldownUntil=gameTime(g)+2;visual(g,'move',plane,{from,path:[from,plane.tile]});event(g,'military','航母沉没，舰载机紧急转场。',plane.owner,plane.tile);}
  else {visual(g,'death',{...plane});plane.hp=0;event(g,'military','航母沉没，舰载机因无处降落而损失。',plane.owner,plane.tile);}
 }
 g.units=g.units.filter(u=>u.hp>0);clearBrokenLinks(g);invalidateFleets(g);clearEmptyCamps(g,{event,credit:clearedBy===null?null:{owner:clearedBy,tiles:clearedTiles,onCleared:(p,t)=>{ageExploration(g,p,'camp');creditCityStateQuest(g,p,{kind:'camp',tile:t.id},event);}}});
}
export function citySheltersUnit(g,target){const tile=g.map.tiles[target.tile];return tile?.cityId!=null&&tile.owner===target.owner&&g.cities.some(c=>c.id===tile.cityId&&c.owner===target.owner);}
export function canCaptureCivilian(g,u,target){
 const spec=UNITS[u.type];return !!target&&target.owner!==u.owner&&atWar(g,u.owner,target.owner)&&['settler','builder','militaryengineer'].includes(baseItem(target.type))&&!(u.owner<=-2&&baseItem(target.type)==='settler')&&!target.greatPerson&&!protectedEnvoy(target)&&!citySheltersUnit(g,target)&&!spec.civilian&&!['sea','air'].includes(spec.domain)&&!unitTransport(u,tileOf(g,u))&&!linkedPartner(g,u)&&!g.units.some(v=>v.hp>0&&v.tile===target.tile&&v.id!==target.id&&v.id!==u.id);
}
function captureCivilian(g,p,u,target){
 if(!canCaptureCivilian(g,u,target))throw Error('此平民受到保护或俘虏位置被占用。');
 const old=target.owner;unlinkUnit(g,target);delete target.activity;delete target.moveOrder;target.owner=p.id;if(p.id<=-2)target.cityState=stateForOwner(g,p.id).id;target.capturedFrom=old;target.captureTurn=g.turn;target.moves=0;target.acted=true;target.fortified=false;u.tile=target.tile;u.linkedUnit=target.id;target.linkedUnit=u.id;
 event(g,'capture',`${p.short} 俘虏了 ${old<0?'蛮族':g.players[old].short} 的 ${UNITS[target.type].name}。`,old>=0?old:p.id,target.tile);
}
function protectedByEscort(g,target){
 return UNITS[target.type]?.civilian&&g.units.some(v=>v.id!==target.id&&v.owner===target.owner&&v.tile===target.tile&&v.hp>0&&!UNITS[v.type].civilian&&UNITS[v.type].domain!=='air');
}
export function canTargetUnit(g,u,target){return !citySheltersUnit(g,target)&&!target.greatPerson&&!UNITS[target.type]?.heritage&&!protectedByEscort(g,target)&&canAttackUnit(u.type,target.type)&&(!UNITS[u.type].navalOnly||isWater(tileOf(g,target)));}
export function canCityAttackUnit(g,p,c,enemy){
  return !!(c&&c.owner===p.id&&!c.attacked&&c.walls>0&&enemy&&enemy.hp>0&&!citySheltersUnit(g,enemy)&&!protectedByEscort(g,enemy)&&!enemy.greatPerson&&!UNITS[enemy.type]?.heritage&&UNITS[enemy.type].domain!=='air'&&!UNITS[enemy.type].submarine&&!protectedEnvoy(enemy)&&atWar(g,p.id,enemy.owner)&&visibleSet(p).has(enemy.tile)&&unitDetected(g,enemy,p.id)&&distance(g,tileOf(g,c),tileOf(g,enemy))<=(governorHas(g,c,'gov_warlord','b')?3:2)&&(terrainSightEnabled(g)?clearTerrainSight(g.map,tileOf(g,c),tileOf(g,enemy)):distance(g,tileOf(g,c),tileOf(g,enemy))<=2||heritageTradePath(g,c,enemy).slice(1,-1).every(id=>g.map.tiles[id].terrain!=='mountain'&&!g.map.tiles[id].hill)));
}
const attackMessages={
  unavailable:'此单位当前无法攻击。',airBase:'需要可用的航空基地才能攻击。',
  missing:'目标不在当前可见范围内。',hidden:'目标不在当前可见范围内。',
  friendly:'无法攻击己方目标。',peace:'尚未与目标交战。',range:'目标超出攻击范围。',obstructed:'地形阻挡了直射路线，请换一个位置。',
  protected:'目标受到保护或无法由此兵种攻击。',airspace:'飞行路线经过未开放的领空。',
  domain:'此兵种无法攻击该类目标。',breached:'城市防御已瓦解，需要可占领城市的部队进入。'
};
function attackAvailability(g,p,u){
  const spec=UNITS[u.type];
  if((u.heritageShieldUntil||0)>gameTime(g)||spec.civilian||u.acted||u.moves<=0||g.realtime&&(u.attackUntil||0)>g.realtime.time)return 'unavailable';
  return spec.domain==='air'&&!operationalAirBase(g,p,u)?'airBase':null;
}
// Only requested for a selected aircraft. Never probe unseen borders for the overlay.
export function airStrikeCells(g,p,u){
  if(!u||u.owner!==p.id||UNITS[u.type].domain!=='air')return;
  if(u.activity||attackAvailability(g,p,u))return [];
  const candidates=new Set();
  for(const {origin,radius} of fleetDisks(g,u,p.id)){
    for(const tile of tilesInRange(g.map,origin,radius))candidates.add(tile);
  }
  return [...candidates].filter(t=>flightAllowed(g,p,u,t,true)).map(t=>t.id);
}
function attackContext(g,p,u){
  const spec=UNITS[u.type],source=tileOf(g,u),embarked=!!unitTransport(u,source);
  return {spec,source,embarked,air:spec.domain==='air',visible:new Set(p.visible),ranged:!embarked&&(unitHasRanged(p,u.type)||!!groupFor(g,u,p.id))};
}
function attackTargetFailure(g,p,u,target,city,{spec,source,embarked,air,visible,ranged}){
  if(!target||!city&&target.hp<=0)return 'missing';
  if(!visible.has(target.tile)||!city&&!unitDetected(g,target,p.id))return 'hidden';
  if(target.owner===p.id)return 'friendly';
  // Condemnation only covers a visible adjacent missionary. It cannot be used
  // for general attacks, air strikes or bypassing escort protection.
  if(!atWar(g,p.id,target.owner)&&(city||target.type!=='missionary'||p.id<0||air||embarked||
      spec.consumable||distance(g,source,tileOf(g,target))!==1||
      accord(g,'doctrine',g.players[target.religionOwner??target.owner]?.religion)>=0))return 'peace';
  if(!city&&(target.greatPerson||protectedEnvoy(target)||!canTargetUnit(g,u,target)))return 'protected';
  const tile=tileOf(g,target);
  if(embarked?distance(g,source,tile)>1:!fleetReach(g,u,tile,p.id))return 'range';
  if(ranged&&!air&&!groupFor(g,u,p.id)&&!clearFiringLine(g,u,tile,p.id))return 'obstructed';
  if(spec.navalOnly&&!isWater(tile))return 'domain';
  if(air&&!flightAllowed(g,p,u,tile,true))return 'airspace';
  if(city){
    if(spec.airOnly||spec.navalOnly||embarked||!ranged&&!air&&spec.domain==='sea'&&!navalStepAllowed(g,source,tile))return 'domain';
    if(cityEntryOpen(g,u,target)&&(ranged||!canOccupyCity(g,u,target)))return 'breached';
  }else if(!ranged&&!air){
    const domain=unit=>UNITS[unit.type].domain==='sea'||unitTransport(unit,tileOf(g,unit))?'sea':'land';
    if(domain(u)!==domain(target))return 'domain';
  }
  return null;
}
export function attackTargets(g,p,u){
  if(attackAvailability(g,p,u))return [];
  const context=attackContext(g,p,u),getDistance=t=>distance(g,context.source,tileOf(g,t));
  return [
    ...g.units.filter(t=>!attackTargetFailure(g,p,u,t,false,context)).map(t=>({targetUnit:t.id,enemy:t.owner,health:t.hp,distance:getDistance(t)})),
    ...g.cities.filter(c=>!attackTargetFailure(g,p,u,c,true,context)).map(c=>({targetCity:c.id,enemy:c.owner,health:c.hp+(siegeSupport(g,u,c,p.id).tower?0:c.walls),distance:getDistance(c)}))
  ];
}
// Use the very same diplomatic options as the diplomacy screen. In particular,
// friendship, truces and first-contact protection must still block an attack.
function openingDeclarations(actions){
  const choices=new Map();
  for(const a of actions){
    if(a.type==='war'&&a.warKind!=='religious')choices.set(a.player,a);
    if(a.type==='warCityState')choices.set(cityStateOwner(a.state),a);
  }
  return choices;
}

// Project only this pair's hostility. All reach, detection and protection checks
// use the normal attack rules before any diplomacy or combat is committed.
function openingPosition(g,p,u,target,declaration){
  if(!declaration||atWar(g,p.id,target.owner)||!unitDetected(g,target,p.id))return;
  const next={...g};
  if(declaration.type==='warCityState'){
    if(u.levied?.state===declaration.state)return;
    next.cityStates={...g.cityStates,states:g.cityStates.states.map(s=>s.id===declaration.state?{...s,wars:[...s.wars,p.id]}:s)};
  }else{
    next.players=g.players.map(player=>{
      if(player.id!==p.id&&player.id!==target.owner)return player;
      const other=player.id===p.id?target.owner:p.id;
      const relation={...player.relations[other],status:'war',aggressor:p.id,
        warKind:declaration.warKind||'standard',delegation:0,embassy:0,openBorders:false};
      return {...player,relations:{...player.relations,[other]:relation}};
    });
    if(declaration.warKind==='protectorate'){
      const from=Math.min(p.id,target.owner),to=Math.max(p.id,target.owner);
      const campaign={from,to,status:'active',protectedStates:protectionTargets(g,p,target.owner)};
      next.diplomacy={...g.diplomacy,wars:[campaign,...g.diplomacy.wars]};
    }
  }
  const player=next.players[p.id];
  if(!attackTargetFailure(next,player,u,target,false,attackContext(next,player,u)))return next;
}

export function openingDeclaration(g,p,u,action){
  const target=g.units.find(v=>v.id===action.targetUnit);
  if(p.manual&&u?.owner===p.id&&!u.activity&&!attackAvailability(g,p,u)&&action.targetCity===undefined&&
      target&&target.owner===action.declareAgainst&&target.tile===action.tile&&p.visible.includes(target.tile)){
    const declaration=openingDeclarations(legalActions(g,p)).get(target.owner);
    const projected=openingPosition(g,p,u,target,declaration);
    if(projected&&(UNITS[u.type].domain!=='air'||flightAllowed(projected,projected.players[p.id],u,tileOf(g,target))))return declaration;
  }
  throw Error('当前无法宣战并攻击此目标。');
}

function resolveAttackTarget(g,p,u,action){
  let reason=attackAvailability(g,p,u);
  if(!reason){
    const context=attackContext(g,p,u);
    for(const [key,candidates,city] of [['targetUnit',g.units,false],['targetCity',g.cities,true]]){
      if(action[key]===undefined)continue;
      const target=candidates.find(candidate=>candidate.id===action[key]);
      const failure=attackTargetFailure(g,p,u,target,city,context);
      if(!failure)return {target,city};
      reason??=failure;
    }
  }
  return {failure:reason??'missing'};
}
function describeAttackFailure(reason){
  // An action must not confirm that an unseen target still exists.
  return {reason:attackMessages[reason],code:'attack.'+(reason==='missing'?'hidden':reason)};
}
export function attackOrderFailure(g,p,u,action){
  const {failure}=resolveAttackTarget(g,p,u,action);
  return failure?describeAttackFailure(failure):null;
}

export function patrolTargets(g,p,u){
  if(!UNITS[u?.type]?.airOnly||UNITS[u.type].domain!=='air'||!operationalAirBase(g,p,u))return [];
  return ownedCities(g,p).filter(c=>distance(g,tileOf(g,u),tileOf(g,c))<=attackRange(g,u)&&flightAllowed(g,p,u,tileOf(g,c),true));
}
function committedNuclearCells(g,p){
  const actions=[...ownedUnits(g,p),...ownedCities(g,p)].flatMap(e=>e.activity?.action.type==='nuke'?[e.activity.action]:[]).concat((g.realtime?.queues?.[p.id]||[]).filter(q=>q.action.type==='nuke').map(q=>q.action));
  return [...new Set(actions.flatMap(action=>nuclearFootprint(g,action.tile,action.item)))];
}
function nuclearCapacityUsed(g,p,item){
  const reserved=o=>o.owner===p.id&&o.activity?.nuclearReserved&&(o.activity.action.item??'atomicbomb')===item;
  return nuclearStock(p,item)+g.units.filter(reserved).length+g.cities.filter(reserved).length;
}
export function nuclearTargets(g,p,carrier,{reserved=false,item}={}){
  const available=NUCLEAR_DEVICES.filter(k=>(item===undefined||k===item)&&(reserved||nuclearStock(p,k)>0));
  if(!available.length)return [];
  const isUnit=!!UNITS[carrier?.type],origin=nuclearOrigin(g,carrier),range=nuclearRange(isUnit?carrier.type:'missilesilo');
  if(origin==null||!range||carrier.owner!==p.id||(carrier.attackUntil||0)>gameTime(g)||isUnit&&(carrier.acted||carrier.moves<=0||UNITS[carrier.type].domain==='air'&&!operationalAirBase(g,p,carrier)))return [];
  const vis=visibleSet(p),targets=new Set([...g.cities.filter(c=>c.owner!==p.id&&atWar(g,p.id,c.owner)&&vis.has(c.tile)).map(c=>c.tile),...g.units.filter(u=>UNITS[u.type].domain!=="air"&&!protectedEnvoy(u)&&u.owner!==p.id&&atWar(g,p.id,u.owner)&&vis.has(u.tile)&&unitDetected(g,u,p.id)).map(u=>u.tile)]);
  return [...targets].filter(id=>distance(g,g.map.tiles[origin],g.map.tiles[id])<=range&&(!isUnit||UNITS[carrier.type].domain!=='air'||flightAllowed(g,p,carrier,g.map.tiles[id],true))).flatMap(tile=>available.map(device=>({tile,...(device==='hydrogenbomb'?{item:device}:{}),hint:{...nuclearPreview(g,p,tile,device),launchRange:range,interception:airDefenders(g,p.id,g.map.tiles[tile],{visibleOnly:true,ballistic:!isUnit||UNITS[carrier.type].domain!=='air'}).length}})));
}
function interceptAir(g,p,u,target,{ballistic=false}={}){
  for(const defender of airDefenders(g,p.id,target,{ballistic})){
    // Real sorties use the same trained combatants as regular air attacks.
    // A ballistic payload is not a unit and cannot claim promotions.
    const strength=ballistic?UNITS[defender.type].ranged+fleetStrength(g,defender)+homelandCombatBonus(g,defender)
      :unitCombatProfile(g,defender,false,u,{ranged:true}).strength;
    const defense=ballistic?70+fleetStrength(g,u)+homelandCombatBonus(g,u):unitCombatProfile(g,u,true,defender).strength;
    const hit=Math.round(damage(g,strength,defense)*(UNITS[u.type]?.stealth?.55:1));
    u.hp-=hit;defender.attackUntil=gameTime(g)+12;
    if(!ballistic)gainExperience(g,defender,u.hp<=0?12:Math.min(6,hit));
    visual(g,'attack',defender,{target:{...u,tile:target.id}});event(g,'battle',UNITS[defender.type].name+(u.hp<=0?' 击落了 ':' 拦截了 ')+(UNITS[u.type]?.name||'空中目标')+'。',defender.owner,target.id,u.owner>=0?[u.owner]:null);
    if(u.hp<=0){awardEpochKill(g,g.players[defender.owner],u,defender);break;}
  }
  return u.hp<=0;
}
function resolveNuclear(g,p,carrier,tile,item='atomicbomb'){
  const fusion=item==='hydrogenbomb',origin=nuclearOrigin(g,carrier);
  const target=g.map.tiles[tile],air=UNITS[carrier.type]?.domain==='air';
  const missile=air?carrier:{type:'nuclearMissile',hp:120,owner:p.id,tile:origin};
  if(interceptAir(g,p,missile,target,{ballistic:!air})){if(air)cleanUnits(g);event(g,'battle','核打击被防空系统拦截。',p.id,tile);return;}
  const cells=nuclearFootprint(g,tile,item),core=new Set(nuclearFootprint(g,tile,item,true)),inner=id=>core.has(id),victims=new Set();
  for(const unit of g.units)if(unit.hp>0&&cells.includes(unit.tile)&&!unit.greatPerson&&!protectedEnvoy(unit)&&UNITS[unit.type].domain!=='air'){if(unit.owner>=0)victims.add(unit.owner);heritageDamage(g,unit,inner(unit.tile)?(fusion?240:150):(fusion?95:65),carrier);if(unit.hp<=0&&atWar(g,p.id,unit.owner))awardEpochKill(g,p,unit,air?carrier:undefined);}
  for(const city of g.cities)if(cells.includes(city.tile)){if(city.owner>=0)victims.add(city.owner);const strong=inner(city.tile);city.hp=Math.max(0,city.hp-(strong?(fusion?225:150):(fusion?110:70)));city.walls=Math.max(0,city.walls-(strong?(fusion?650:450):(fusion?300:180)));city.population=Math.max(1,Math.floor(city.population*(fusion?(strong ? .3 : .65):(strong ? .5 : .8))));recordCityHit(g,city);cityAttacked(g,p.id,city,event,{nuclear:true});}
  for(const id of cells){const t=g.map.tiles[id];if(t.owner>=0)victims.add(t.owner);if(t.district?.kind!=='wonder'&&(t.improvement||t.district))t.pillaged=true;if(t.fort)t.fort.hp=0;}
  recordBattlefield(g,'nuclear',tile,[p.id,...victims]);
  for(const id of victims)if(g.players[id]?.met.includes(p.id)&&g.players[id].relations[p.id])g.players[id].relations[p.id].nuclearWitness=true;
  visual(g,'nuke',{id:carrier.id,owner:p.id,tile:origin,type:carrier.type||'city'},{target:{type:'city',owner:p.id,tile},item,duration:3});
  event(g,'battle',p.short+(fusion?' 发动热核打击，爆炸覆盖 ':' 发动核打击，爆炸覆盖 ')+cells.length+' 格。',p.id,tile,[...victims]);
  g.events[0].firstDetonation=!g.nuclearDebut;g.nuclearDebut=true;
  cleanUnits(g);refreshVisibility(g);
}

export function patronSiteOptions(g,p,t){
  if(!patronSiteAllowed(p,t)||coastalWorkBlocked(g,t)||reservedForProduction(g,p,t))return [];
  const patrons=suzerainNames(g,p);
  return Object.keys(PATRON_SITES).filter(item=>patrons.has(PATRON_SITES[item].state));
}
function reservedForProduction(g,p,t){
  return g.cities.some(c=>c.owner===p.id&&(c.production?.tile===t.id||c.productionQueue?.items?.some(q=>q.tile===t.id)));
}
// A demolition quote identifies the fixture only. Hidden deposits must never affect the order or log.
export function removalOrder(g,p,u){
  if(!u||u.type!=='builder'||u.owner!==p.id||u.hp<=0||u.acted||u.moves<=0||u.activity||movementBlocked(g,u))return null;
  const t=tileOf(g,u);
  if(!canRemoveImprovement(p,t)||coastalWorkBlocked(g,t)||!visibleSet(p).has(t.id)||reservedForProduction(g,p,t))return null;
  const city=g.cities.find(c=>c.id===t.territoryCity&&c.owner===p.id);
  if(!city||city.capturePending)return null;
  return {type:'removeImprovement',unit:u.id,tile:t.id,city:city.id,item:t.improvement,pillaged:!!t.pillaged,...(g.realtime&&!g.turnOrder?{}:{turn:g.turn})};
}
export function validateRemoval(g,p,u,action){
  const quote=removalOrder(g,p,u);
  if(!quote||Object.keys(quote).some(key=>quote[key]!==action[key]))throw Error('地块或改良设施已变化，请重新选择。');
}
function featureCity(g,p,t){
  if(!visibleSet(p).has(t.id)||coastalWorkBlocked(g,t)||reservedForProduction(g,p,t))return null;
  const c=g.cities.find(c=>c.id===t.territoryCity&&c.owner===p.id&&!c.capturePending);
  return c&&distance(g,t,tileOf(g,c))<=3?c:null;
}
const harvestAmount=(g,p,base)=>Math.ceil(base*developmentFactor(g)*(1+Math.max(0,...p.techs.map(k=>TECHS[k]?.era||0))*.15));
export function featureOrder(g,p,u){
  if(!u||u.type!=='builder'||u.owner!==p.id||u.hp<=0||!(u.charges>0)||u.acted||u.moves<=0||u.activity||movementBlocked(g,u))return null;
  const t=tileOf(g,u),type=featureWork(p,t),city=type&&featureCity(g,p,t);
  if(!city)return null;
  return {type,unit:u.id,tile:t.id,city:city.id,...(type==='clearMarsh'?{amount:harvestAmount(g,p,20)}:{}),...(g.realtime&&!g.turnOrder?{}:{turn:g.turn})};
}
export function validateFeatureOrder(g,p,u,action){
  const quote=featureOrder(g,p,u);
  if(!quote||Object.keys(quote).some(key=>quote[key]!==action[key]))throw Error('地貌、收益或归属城市已变化，请重新选择。');
  return quote;
}
export function harvestOrder(g,p,u){
  if(!u||u.type!=='builder'||u.owner!==p.id||!(u.charges>0))return null;
  const t=tileOf(g,u),spec=harvestSpec(p,t);
  if(!spec||coastalWorkBlocked(g,t)||!visibleSet(p).has(t.id))return null;
  const city=g.cities.find(c=>c.id===t.territoryCity&&c.owner===p.id);
  if(!city||city.capturePending||distance(g,t,tileOf(g,city))>3||reservedForProduction(g,p,t))return null;
  const amount=harvestAmount(g,p,spec.base);
  return {type:'harvestResource',unit:u.id,tile:t.id,city:city.id,item:t.resource,amount,hint:{yield:spec.yield,amount}};
}
const chopCity=(g,p,t)=>ownedCities(g,p).filter(c=>distance(g,tileOf(g,c),t)<=3).sort((a,b)=>distance(g,tileOf(g,a),t)-distance(g,tileOf(g,b),t)||a.id-b.id)[0];
const chopYield=(g,p,t)=>t.plantedForest?0:Math.ceil((t.feature==='forest'?20:16)*developmentFactor(g)*(1+Math.max(0,...p.techs.map(k=>TECHS[k]?.era||0))*.15)*(1+(nationalEffects(p,gameTime(g)).chopMultiplier||0)));
export function policySlots(g,p){return governmentSlots(g,p).length;}
export function tradeCapacity(g,p){return Math.max(0,1+Number(accord(g,'charter',p.id)>0)+(activeGovernor(g,p,'gov_merchant')?1:0)+(heritageEffects(g,p).tradeCapacity||0)+(operationalWonder(g,'colossus',p.id)?1:0)+(p.uniqueTradeBonus||0)+(nationalEffects(p,gameTime(g)).tradeCapacity||0)+ownedCities(g,p).reduce((s,c)=>s+(civ6Rules(g)?Number(operationalBuilding(g,c,'market')||operationalBuilding(g,c,'lighthouse')):Number(hasBuilding(c,'commercial'))+Number(hasBuilding(c,'harbor'))),0));}
function tradeSight(g,p){
 const visible=visibleSet(p);
 return id=>visible.has(id)||g.map.tiles[id]?.owner===p.id?g.map.tiles[id]:p.knownTiles?.[id];
}
function tradeNetworkFrom(g,p,c){
 const cache=evaluationCaches.get(g);if(cache){cache.tradeNetworks??=new Map();if(cache.tradeNetworks.has(c.id))return cache.tradeNetworks.get(c.id);}
 const network=tradeGeometry(g,p,c,tradeSight(g,p),has(p,oceanTech(g)));
 if(cache)cache.tradeNetworks.set(c.id,network);return network;
}

export function tradeQuote(g,p,c,target,known=new Set(p.explored),capacityChecked=false){
 if(target&&target.owner!==p.id&&(accord(g,'charter',p.id)<0||accord(g,'charter',target.owner)<0))return null;
 if(p.ageEffects?.iron&&target&&target.owner!==p.id&&g.routes.filter(r=>r.owner===p.id&&countsForTrade(g,r,'foreignRoute')).length>=tradeCapacity(g,p)-2)return null;
 if(!c||!target||target.id===c.id||!has(p,'trade')||c.owner!==p.id||
    (!capacityChecked&&g.routes.filter(r=>r.owner===p.id).length>=tradeCapacity(g,p))||
    routeConflict(g,routesByFrom(g).get(c.id),target.id)||
    (target.state?!tradeContact(target,p):target.owner!==p.id&&(!p.met.includes(target.owner)||atWar(g,p.id,target.owner)||!p.knownCities?.[target.id]))||!known.has(target.tile))return null;
 const aligned=civ6Rules(g);
 if(distance(g,tileOf(g,target),tileOf(g,c))>(usesTraders(g)?69:aligned?36:18))return null;
 if(!aligned)return {aligned:false,path:heritageTradePath(g,c,target)};
 const trip=tradeNetworkFrom(g,p,c)(target);return trip?{...trip,aligned}:null;
}
function researchRelevance(p,item,civic,weights,g=null){
  let value=0;const advance=(civic?CIVICS:TECHS)[item];if(g&&advance?.epoch)value+=Math.min(18,specUtility(g,p,advance.epoch,{food:weights.growth||1,production:weights.industry||1,gold:weights.commerce||1,science:weights.science||1,culture:weights.culture||1,faith:weights.faith||1,aggression:weights.aggression||1})/6);
  for(const [key,spec]of Object.entries(BUILDINGS))if(contentEligible(p,spec)&&replacementFor(p,key)===key&&spec[civic?'civic':'tech']===item){for(const [k,n]of Object.entries(spec.yields||{}))value+=n*(weights[{gold:'commerce',production:'industry',food:'growth',faith:'faith',culture:'culture',science:'science'}[k]]||1);if(spec.housing)value+=spec.housing*weights.growth;}
  if(!civic)for(const [key,spec]of Object.entries(UNITS))if(contentEligible(p,spec)&&replacementFor(p,key)===key&&spec.tech===item&&!spec.civilian)value+=Math.max(spec.strength||0,spec.ranged||0)*.07*(spec.domain==='sea'?weights.naval:weights.aggression);
  if(civic)for(const spec of Object.values(POLICIES))if(spec.civic===item)value+=2;
  // Civ6 ruleset: embarking (Shipbuilding) and deep ocean (Cartography) move out of Sailing / Celestial Navigation.
  if(!civic&&g&&civ6Rules(g)&&(item==='shipbuilding'||item===oceanTech(g))&&ownedCities(g,p).some(c=>neighbors(g.map,tileOf(g,c)).some(isWater)))value+=8*(weights.naval||1);
  return Math.min(35,value);
}
function combatEstimate(g,p,u,target){
  const spec=UNITS[u.type],enemy=target.targetUnit!==undefined?g.units.find(e=>e.id===target.targetUnit):g.cities.find(c=>c.id===target.targetCity);
  const pair=combatStrengths(g,u,enemy,p.id),{ranged}=pair,attack=pair.attack.strength,defense=pair.defense.strength;
  const typical=combatDamage;
  const city=target.targetCity!==undefined,wallContext=city?wallAttackContext(g,u,enemy,ranged,p.id):{};
  const rawDamage=typical(attack,Math.max(8,defense));
  let expectedDamage=rawDamage*(spec.consumable?1.5:1),wallDamage=0,cityDamage=0,openCityDamage;
  if(city){
    ({wallDamage,cityDamage}=cityAttackDamage(u.type,enemy,rawDamage,p,wallContext));
    // A previous shot in this batch may remove the last wall before this unit fires.
    if(enemy.walls>0){
      const unprotected={...enemy,walls:0};
      const openDefense=defense-(pair.defense.modifiers.find(m=>m.key==='walls')?.value||0);
      const raw=typical(attack,Math.max(8,openDefense));
      openCityDamage=cityAttackDamage(u.type,unprotected,raw,p,wallContext).cityDamage;
      if(spec.consumable)openCityDamage+=cityAttackDamage(u.type,{...unprotected,hp:enemy.hp-openCityDamage},Math.round(raw*.5),p,wallContext).cityDamage;
    }
    if(spec.consumable){
      const second=cityAttackDamage(u.type,{...enemy,hp:enemy.hp-cityDamage,walls:enemy.walls-wallDamage},Math.round(rawDamage*.5),p,wallContext);
      wallDamage+=second.wallDamage;cityDamage+=second.cityDamage;
    }
    expectedDamage=wallDamage+cityDamage;
  }
  const retaliation=ranged||city&&cityEntryOpen(g,u,enemy)||!city&&UNITS[enemy.type].civilian?0:typical(defense,attack);
  const occupationEligible=city&&!ranged&&canOccupyCity(g,u,{...enemy,hp:0,walls:0}),supportCapturers=city?g.units.filter(other=>other.owner===p.id&&other.hp>25&&occupationUnit(other.type)&&(UNITS[other.type].domain!=='sea'||navalTile(g,tileOf(g,enemy)))&&!unitTransport(other,tileOf(g,other))&&distance(g,tileOf(g,other),tileOf(g,enemy))<=4).length:0;
  const expel=!city&&enemy.type==='missionary'&&!atWar(g,p.id,enemy.owner);
  if(expel)expectedDamage=enemy.hp;
  return {...(expel?{expel:true}:{}),civilianCapture:!expel&&target.targetUnit!==undefined&&!ranged&&canCaptureCivilian(g,u,enemy),attackModifiers:pair.attack.modifiers,defenseModifiers:pair.defense.modifiers,consumable:!!spec.consumable,interception:spec.domain==='air'?airDefenders(g,p.id,tileOf(g,enemy),{visibleOnly:true}).reduce((n,v)=>n+Math.round(Math.round(combatDamage((UNITS[v.type].ranged||0)+fleetStrength(g,v,p.id)+homelandCombatBonus(g,v,p.id),spec.strength+fleetStrength(g,u,p.id)+homelandCombatBonus(g,u,p.id)))*(spec.stealth?.55:1)),0):0,strength:attack,defense,expectedDamage:city?Math.min(expectedDamage,enemy.hp+enemy.walls):expectedDamage,retaliation,ranged,siege:!!spec.siege,cityDamageMultiplier:city?cityDamageMultiplier(u.type):1,wallMultiplier:city&&enemy.walls>0?wallDamageMultiplier(u.type,enemy,p,wallContext):0,wallTier:city?WALL_TIERS.indexOf(cityWallTier(enemy)):0,walls:city?enemy.walls:0,cityHp:city?enemy.hp:undefined,occupationEligible,danger:g.units.filter(other=>other.owner!==p.id&&other.hp>0&&atWar(g,p.id,other.owner)&&p.visible.includes(other.tile)&&!UNITS[other.type].civilian&&distance(g,tileOf(g,u),tileOf(g,other))<=1).length,captureNow:occupationEligible&&cityEntryOpen(g,u,enemy),supportCapturers,...(city?{wallDamage,cityDamage,...(openCityDamage!==undefined?{openCityDamage}:{}),...(wallContext.tower?{siegeAid:'tower'}:wallContext.ram?{siegeAid:'ram'}:{})}:{})};
}
export function legalActions(g,p,options={}){return withObservedEpochSpecs(()=>evaluate(g,()=>legalActionsInternal(g,p,options)));}
// Build a per-candidate projection, before target-specific legality and combat modifiers.
function incomingThreats(g,p,enemies,cities){
  const byDestination=new Map(),attackers=enemies.filter(e=>!UNITS[e.type].civilian);
  return destination=>{
    if(byDestination.has(destination.id))return byDestination.get(destination.id);
    const water=isWater(destination),units=attackers.filter(e=>{const origin=tileOf(g,e),spec=UNITS[e.type],transported=!!unitTransport(e,origin),ranged=(unitHasRanged(g.players[e.owner],e.type)||!!groupFor(g,e,p.id))&&!transported;
      return (ranged||spec.domain==='air'||water===(spec.domain==='sea'||transported))&&(transported?distance(g,destination,origin)<=1:fleetReach(g,e,destination,p.id))&&(!ranged||groupFor(g,e,p.id)||clearFiringLine(g,e,destination,p.id));});
    const walls=cities.filter(c=>c.walls>0&&distance(g,destination,tileOf(g,c))<=2&&(!terrainSightEnabled(g)||clearTerrainSight(g.map,tileOf(g,c),destination)));
    const result={units,walls};byDestination.set(destination.id,result);return result;
  };
}
function visibleIncomingDamage(g,p,u,destination,threats){
  const {units,walls}=threats(destination);
  if(!units.length&&!walls.length)return 0;
  const projected={...u,tile:destination.id,fortified:destination.id===u.tile&&u.fortified};
  const typical=combatDamage;
  let incoming=0;
  for(const e of units){if(!canTargetUnit(g,e,projected))continue;
    const pair=combatStrengths(g,e,projected,p.id);incoming+=typical(pair.attack.strength,pair.defense.strength);
  }
  // City fire uses a conservative public technology-era estimate, not hidden research counts.
  if(UNITS[u.type].domain!=='air'&&!UNITS[u.type].submarine)for(const c of walls)incoming+=typical((isFreeCity(c)?freeCityDefense(c):35+Math.max(0,...g.players[c.owner].techs.map(k=>TECHS[k]?.era||0))*6)+intelligenceBonus(g,c.owner,p.id,destination,p.id),unitCombatProfile(g,projected,true,c,{viewer:p.id}).strength);
  return round(incoming);
}
// Prioritize revealed, developable supplies that block currently researched models (or have stockpile pressure).
function missingStrategicResources(g,p,supplies){
  const needed=new Set(Object.entries(PRODUCTION).filter(([item,spec])=>spec.resource&&RESOURCES[spec.resource]?.category==='strategic'&&!supplies[spec.resource]&&eligible(p,spec)&&(!UNITS[item]||!retiredUnit(p,item))).map(([,spec])=>spec.resource));
  if(stockRules(g)){const pr=stockPressure(g,p,supplies,cachedCommittedStock(g,p));for(const [k,v]of Object.entries(pr))if(v>=20)needed.add(k);}
  return needed;
}
function strategicResourceSites(g,p,known){
  const needed=missingStrategicResources(g,p,playerResources(g,p));
  return g.map.tiles.filter(t=>known.has(t.id)).map(t=>rememberedTile(p,t)).filter(t=>t.owner===p.id&&needed.has(t.resource)&&(!RESOURCES[t.resource].tech||has(p,RESOURCES[t.resource].tech))&&!t.district&&!t.fort&&t.cityId==null&&(improvementFor(p,t)||t.pillaged&&t.improvement===RESOURCES[t.resource].improvement||t.feature&&canChop(p,t)&&improvementFor(p,{...t,feature:null})));
}
// Value actual improvement gains and extracted supplies using owner information only.
function builderProjects(g,p,own,known,plan){
  const projects=new Map(),visible=new Set(p.visible),supplies=playerResources(g,p),needed=missingStrategicResources(g,p,supplies),pressure=stockRules(g)?stockPressure(g,p,supplies,cachedCommittedStock(g,p)):null,cities=own.map(c=>({city:c,tile:tileOf(g,c),yields:cityYields(g,c)}));
  const unhappy=cities.filter(c=>c.yields.amenities<0),amenityNeed=Math.min(20,Math.max(0,...unhappy.map(c=>-c.yields.amenities))*5);
  for(const real of g.map.tiles){
    if(!known.has(real.id))continue;
    if(!visible.has(real.id)&&!p.knownTiles?.[real.id])continue;const memory=planningTile(g,p,real);
    const revealed=RESOURCES[memory.resource]&&(!RESOURCES[memory.resource].tech||has(p,RESOURCES[memory.resource].tech)),t=revealed?memory:{...memory,resource:null};
    if(t.owner!==p.id||coastalWorkBlocked(g,t))continue;
    if(t.district||t.fort||t.cityId!=null){if(t.pillaged||t.roadPillaged||t.fort&&t.fort.hp<160)projects.set(t.id,{tile:t.id,charges:1,value:38,resourceFirstValue:0});continue;}
    const repair=!!(t.pillaged&&t.improvement),direct=improvementFor(p,t),work=featureWork(p,t);
    // Prefer a productive woodland on bare tundra or surplus farmland. Keep mines and food relief available.
    if(work&&featureCity(g,p,t)){
      const area=cities.find(c=>c.city.id===t.territoryCity),hungry=area?.yields.netFood<2;
      const drain=work==='clearMarsh';
      if(drain||!direct||direct==='farm'&&!hungry){
        const value=(drain?(hungry?46:16):direct?14:20)+(area?.city.worked?.includes(t.id)?8:0);
        projects.set(t.id,{tile:t.id,charges:1,work,value,resourceFirstValue:0,foodNeed:drain&&hungry,foodGain:drain?harvestAmount(g,p,20):0});
        continue;
      }
    }
    const cleared=!direct&&canChop(p,t)?improvementFor(p,{...t,feature:null}):null,item=repair?t.improvement:direct||cleared;
    if(!item){if(t.roadPillaged)projects.set(t.id,{tile:t.id,charges:1,value:38,resourceFirstValue:0});continue;}
    const requiresClear=!repair&&!direct&&!!cleared,after={...t,improvement:item,pillaged:false,feature:requiresClear?null:t.feature},projectedAfter={...after,...naturalTileProjection(g,p,after)},beforeYield=tileYield(t,p,g),afterYield=tileYield(projectedAfter,p,g);
    const city=cities.find(c=>c.city.id===t.territoryCity)||cities.reduce((best,c)=>distance(g,c.tile,t)<=3&&(!best||distance(g,c.tile,t)<distance(g,best.tile,t))?c:best,null),local=city&&distance(g,city.tile,t)<=3;
    const plotScore=y=>y.food*(city?.city.population>=city?.yields.housing?.8:1.5)+y.production*1.3+y.gold*.4+y.science+y.culture*.8;
    const useful=local&&(city.city.worked?.includes(t.id)||city.city.worked?.length<city.city.population||plotScore(afterYield)>=Math.min(...(city.city.worked||[]).map(id=>plotScore(tileYield(g.map.tiles[id],p,g)))));
    const foodNeed=!!(local&&city.yields.netFood<0),foodWeight=foodNeed?12:local&&city.yields.netFood<2&&city.city.population<city.yields.housing?4:1.5;
    const weights={food:foodWeight,production:3*Math.max(.75,Math.min(1.75,plan.weights.industry)),gold:1.5*Math.max(.75,Math.min(1.75,plan.weights.commerce)),science:2,culture:1.5,faith:1};
    const yieldDelta=YIELD_KEYS.reduce((n,k)=>n+(afterYield[k]-beforeYield[k])*weights[k],0);
    const beforeNatural=naturalTileBonus(t,p),afterNatural=naturalTileBonus(projectedAfter,p);
    // Retain the cost of destroying a visible natural-wonder aura even when the ordinary yield delta is clipped.
    const naturalLoss=YIELD_KEYS.reduce((n,k)=>n+Math.max(0,(beforeNatural[k]||0)-(afterNatural[k]||0))*weights[k],0);
    const yieldValue=Math.max(-naturalLoss,yieldDelta)*3*(useful?1:.35),resource=RESOURCES[t.resource],extracts=resource&&item===resourceImprovement(t),copies=extracts?supplies[t.resource]||0:0;
    let resourceValue=0,resourceFirstValue=0;
    if(extracts&&resource.category==='strategic'){const pr=pressure?.[t.resource]||0;resourceFirstValue=needed.has(t.resource)?(copies===0?80:Math.max(35,Math.min(75,Math.round(pr*.8)))):copies===0?24:0;resourceValue=resourceFirstValue+(copies>0?(pressure?Math.round(pr*.4):10/(copies+1)):0);}
    else if(extracts&&resource.category==='luxury'){resourceFirstValue=copies===0?55+Math.min(40,unhappy.length*8)+amenityNeed:0;resourceValue=resourceFirstValue+(copies>0?8/(copies+1):0);}
    else if(extracts&&resource.category==='bonus')resourceValue=8;
    projects.set(t.id,{tile:t.id,charges:requiresClear?2:1,requiresClear,value:round(Math.min(180,yieldValue+resourceValue)),resourceFirstValue,resourceType:extracts?t.resource:null,resourceCategory:extracts?resource.category:null,resourceCopies:copies,foodNeed,foodGain:afterYield.food-beforeYield.food});
  }
  return projects;
}
function legalActionsInternal(g,p,{pathsForUnit,nativeRoutes=false,onlyUnit,includeNeutralAttacks=false}={}){
  if(!p.alive||g.winner)return [];
  const geoContext=geopoliticalContext(g,p,{cached:true}),actions=heritageActions(g,p),plan=developmentPlan(g,p),own=ownedCities(g,p),units=ownedUnits(g,p),known=new Set(p.explored),visible=new Set(p.visible);
  const posture=campaignPosture(g,p,plan),defenses=new Map(own.map(c=>[c.id,defenseSituation(g,p,c,visible)]));
  const domestic=domesticState(g,p,defenses),spaceBuilt=own.filter(c=>operationalSpaceport(g,p,c)).length,spacePending=own.filter(c=>c.production?.item==='spaceport').length;
  const guardUnit=u=>u.hp>=60&&!UNITS[u.type].civilian&&!UNITS[u.type].siege&&!UNITS[u.type].airOnly&&u.type!=='scout'&&(UNITS[u.type].domain||'land')==='land'&&!unitTransport(u,tileOf(g,u));
  const preparationCity=posture.stance==='peace'&&!domestic.invaded&&!domestic.threatened.length&&domestic.regional.risk>=.5?own.find(c=>c.id===domestic.regional.frontierCity):null;
  const preparingUnits=new Set();
  if(preparationCity){const guards=units.filter(guardUnit),near=guards.filter(u=>distance(g,tileOf(g,u),tileOf(g,preparationCity))<=2).length;for(const u of guards.filter(u=>!u.activity&&distance(g,tileOf(g,u),tileOf(g,preparationCity))>2).sort((a,b)=>distance(g,tileOf(g,a),tileOf(g,preparationCity))-distance(g,tileOf(g,b),tileOf(g,preparationCity))||a.id-b.id).slice(0,Math.max(0,2-near)))preparingUnits.add(u.id);}
  const spaceLimit=plan.goal==='science'&&own.length>=8&&p.spaceStage>0?2:1;
  const spaceCapacity=new Map(own.map(c=>[c.id,cityYields(g,c).production/(1+(defenses.get(c.id)?.urgency||0)*3)]));
  // A productive but fully built-up city must not monopolize the spaceport slot.
  // Rank real legal sites first, preserving the existing revealed-resource safeguard.
  const spaceSites=new Map(own.map(c=>[c.id,tilesInRange(g.map,tileOf(g,c),citySiteRadius(g)).filter(t=>buildable(g,p,c,'spaceport',t.id))]));
  const safeSpace=c=>spaceSites.get(c.id).some(t=>{const resource=RESOURCES[rememberedTile(p,t).resource];return resource?.category!=='strategic'||resource.tech&&!has(p,resource.tech);});
  const spaceCandidates=own.filter(c=>!operationalSpaceport(g,p,c)&&spaceSites.get(c.id).length).sort((a,b)=>Number(safeSpace(b))-Number(safeSpace(a))||spaceCapacity.get(b.id)-spaceCapacity.get(a.id)||a.id-b.id);
  // Aircraft fill a bounded independent role only when an actual visible mission is reachable.
  const fleetCarriers=units.filter(u=>UNITS[u.type].airCapacity),freeDecks=fleetCarriers.filter(c=>deckAvailable(g,c));
  const airBases=[...own.map(c=>tileOf(g,c)).filter(t=>citySlotFree(g,p,t)),...own.flatMap(c=>c.districts.filter(d=>airportSpace(g,p,g.map.tiles[d.tile])).map(d=>g.map.tiles[d.tile])),...freeDecks.map(c=>g.map.tiles[c.tile])];
  const airMissions=[...g.units.filter(u=>u.hp>0&&u.owner!==p.id&&atWar(g,p.id,u.owner)&&visible.has(u.tile)&&unitDetected(g,u,p.id)&&!UNITS[u.type].civilian).map(u=>g.map.tiles[u.tile]),...g.cities.filter(c=>c.owner!==p.id&&atWar(g,p.id,c.owner)&&visible.has(c.tile)&&(c.hp>0||c.walls>0)).map(c=>g.map.tiles[c.tile]),...Object.values(p.knownCities||{}).filter(c=>c.owner!==p.id&&atWar(g,p.id,c.owner)&&!visible.has(c.tile)).map(c=>g.map.tiles[c.tile]).filter(Boolean)];
  const airReach=new Map();
  const airTargetsFor=(type,c)=>{
    if(UNITS[type]?.domain!=='air')return 0;
    const spec=UNITS[type];if(!airReach.has(type))airReach.set(type,new Map(airBases.map(base=>[base.id,new Set(airMissions.filter(target=>distance(g,base,target)<=attackRange(g,{type,owner:p.id})&&flightAllowed(g,p,{type,owner:p.id,tile:base.id},target,true)).map(t=>t.id))])));
    const missions=new Set(),coverage=airReach.get(type);
    for(const from of airBases.filter(base=>base.district?.city===c.id))for(const base of airBases)if(from.id===base.id||distance(g,from,base)<=spec.rebaseRange+(p.ageEffects?.earthrise?4:0)&&flightAllowed(g,p,{type,owner:p.id,tile:from.id},base,true))for(const id of coverage.get(base.id))missions.add(id);
    return missions.size;
  };
  const finance=militaryFinance(g,p);
  const researchIncome=empireYields(g,p),bestLandStrength=Math.max(0,...units.filter(u=>!UNITS[u.type].civilian&&(UNITS[u.type].domain||'land')==='land').map(u=>Math.max(UNITS[u.type].strength||0,UNITS[u.type].ranged||0)));
  const researchUrgency=(item,civic)=>{
    if(!domestic.invaded&&!domestic.threatened.length)return 0;
    const income=civic?researchIncome.culture:researchIncome.science,cost=researchCost(g,item,civic,(civic?p.inspirations:p.boosts).includes(item)),progress=(civic?p.civicProgress:p.researchProgress)[item]||0;
    if((cost-progress)/Math.max(.01,income)>8)return 0;
    const supplies=playerResources(g,p),gain=Math.max(0,...Object.entries(UNITS).filter(([key,s])=>contentEligible(p,s)&&replacementFor(p,key)===key&&s[civic?'civic':'tech']===item&&!s.civilian&&(s.domain||'land')==='land'&&(!s.resource||supplies[s.resource]>0)).map(([,s])=>Math.max(s.strength||0,s.ranged||0)-bestLandStrength));
    return gain>0?Math.min(90,40+gain):0;
  };
  const bestAircraft=['swarmdrone','drone','stealthbomber','bomber'].filter(type=>{
    const spec=UNITS[type];
    if(!eligible(p,spec))return false;
    if(!spec.resource)return true;
    return stockRules(g)&&stockCost(type,p)?!stockShortfall(g,p,type,null,cachedCommittedStock(g,p)):!!playerResources(g,p)[spec.resource];
  }).sort((a,b)=>attackRange(g,{type:b,owner:p.id})-attackRange(g,{type:a,owner:p.id})||(UNITS[b].ranged-UNITS[a].ranged))[0]||null;
  const airportTargetsCache=new Map();
  const airportTargetsFor=base=>{if(!bestAircraft||!base)return 0;let hit=airportTargetsCache.get(base.id);if(hit===undefined){const r=attackRange(g,{type:bestAircraft,owner:p.id});hit=airMissions.filter(target=>distance(g,base,target)<=r&&flightAllowed(g,p,{type:bestAircraft,owner:p.id,tile:base.id},target,true)).length;airportTargetsCache.set(base.id,hit);}return hit;};
  // City parking extends transfers but cannot replace a production airport.
  const airBaseNeeded=!airBases.some(base=>base.cityId==null&&airportTargetsFor(base)>0);
  const airInfrastructurePending=own.filter(c=>c.production?.item==='airport'&&airportTargetsFor(g.map.tiles[c.production.tile])>0).length;
  // Recruitment routes use remembered water only; a disconnected lake is not an ocean mission.
  const seaEnemies=g.units.filter(u=>u.hp>0&&u.owner!==p.id&&atWar(g,p.id,u.owner)&&visible.has(u.tile)&&unitDetected(g,u,p.id)&&isWater(tileOf(g,u))&&!protectedEnvoy(u));
  const coastalEnemies=Object.values(p.knownCities||{}).filter(c=>c.owner!==p.id&&atWar(g,p.id,c.owner)&&neighbors(g.map,g.map.tiles[c.tile]).some(n=>isWater(p.knownTiles?.[n.id])));
  const navalReach=new Map();
  const navalTargetsFor=(type,c)=>{
    const spec=UNITS[type];if(spec?.domain!=='sea')return 0;
    const key=type+':'+c.id;if(navalReach.has(key))return navalReach.get(key);
    const nuclear=!!nuclearRange(type)&&(nuclearTotal(p)>0||own.some(city=>NUCLEAR_DEVICES.includes(city.production?.item)));
    const goals=[...seaEnemies.map(u=>({tile:u.tile,range:spec.range||1})),...(!spec.navalOnly||nuclear?coastalEnemies.map(city=>({tile:city.tile,range:spec.navalOnly?nuclearRange(type):spec.range||1})):[])];
    const route=routeGuidance(g,p,{type,owner:p.id,tile:c.tile},goals,{explore:false});
    const targets=route&&route.distance(c.tile)<18?goals.length:0;navalReach.set(key,targets);return targets;
  };
  const military=units.filter(u=>!UNITS[u.type].civilian),enemies=g.units.filter(u=>!protectedEnvoy(u)&&u.owner!==p.id&&atWar(g,p.id,u.owner)&&visible.has(u.tile)&&unitDetected(g,u,p.id));
  const resourceSites=strategicResourceSites(g,p,known).filter(t=>!enemies.some(e=>!UNITS[e.type].civilian&&!UNITS[e.type].airOnly&&!UNITS[e.type].navalOnly&&distance(g,t,tileOf(g,e))<=4)&&!g.cities.some(c=>c.owner!==p.id&&atWar(g,p.id,c.owner)&&visible.has(c.tile)&&c.walls>0&&distance(g,t,tileOf(g,c))<=2));
  const builders=units.filter(u=>u.type==='builder'),pendingBuilders=finance.cityCommitments.filter(c=>c.item==='builder').map(c=>own.find(city=>city.id===c.id)),manualWorkers=new Set((g.realtime?.queues?.[p.id]||[]).filter(q=>q.manual).map(q=>q.action.unit));
  // A worker on a disconnected island or without enough charges cannot supply this deposit.
  const uncoveredResources=new Set([...new Set(resourceSites.map(t=>t.resource))].filter(resource=>{
    const sites=resourceSites.filter(t=>t.resource===resource),route=routeGuidance(g,p,{type:'builder',owner:p.id,tile:own[0]?.tile},sites.map(t=>({tile:t.id})),{explore:false});
    const singleCharge=sites.filter(t=>!t.feature||improvementFor(p,t)||t.pillaged&&t.improvement===RESOURCES[resource].improvement),singleRoute=singleCharge.length===sites.length?route:singleCharge.length&&builders.some(u=>u.charges===1)?routeGuidance(g,p,{type:'builder',owner:p.id,tile:own[0]?.tile},singleCharge.map(t=>({tile:t.id})),{explore:false}):null;
    return !pendingBuilders.some(c=>c&&route?.distance(c.tile)<900)&&!builders.some(u=>u.charges>0&&!manualWorkers.has(u.id)&&(u.charges>=2?route:singleRoute)?.distance(u.tile)<900);
  }));
  const workerGoals=resourceSites.filter(t=>uncoveredResources.has(t.resource)).map(t=>({tile:t.id})),workerRoute=own.length&&workerGoals.length?routeGuidance(g,p,{type:'builder',owner:p.id,tile:own[0].tile},workerGoals,{explore:false}):null;
  const resourceWorkers=builders.length+pendingBuilders.length,resourceWorkerTarget=resourceWorkers+Math.min(3,uncoveredResources.size);
  const rescueCities=route=>route?own.filter(c=>route.distance(c.tile)<900&&defenses.get(c.id).urgency===0&&!c.production?.funded&&(!c.production||!UNITS[c.production.item]&&!WONDERS[c.production.item]&&!PROJECTS[c.production.item]?.stage&&c.production.item!=='spaceport'&&c.production.progress<orderCost(g,c)*.5)).sort((a,b)=>route.distance(a.tile)-route.distance(b.tile)||a.id-b.id):[];
  const resourceCities=rescueCities(workerRoute);
  const resourceRescue=resourceWorkers<resourceWorkerTarget?resourceCities[0]?.id:null;
  const projects=builderProjects(g,p,own,known,plan),economicProjects=resourceRescue!=null?[]:[...projects.values()].filter(project=>(project.resourceCategory==='luxury'&&project.resourceCopies===0||project.foodNeed&&project.foodGain>0)&&!enemies.some(e=>!UNITS[e.type].civilian&&!UNITS[e.type].airOnly&&!UNITS[e.type].navalOnly&&distance(g,g.map.tiles[project.tile],tileOf(g,e))<=4)&&!g.cities.some(c=>c.owner!==p.id&&atWar(g,p.id,c.owner)&&visible.has(c.tile)&&c.walls>0&&distance(g,g.map.tiles[project.tile],tileOf(g,c))<=2));
  const economicRoute=own.length&&economicProjects.length?routeGuidance(g,p,{type:'builder',owner:p.id,tile:own[0].tile},economicProjects.map(project=>({tile:project.tile})),{explore:false}):null;
  const singleChargeProjects=economicProjects.filter(project=>project.charges===1),economicSingleRoute=singleChargeProjects.length===economicProjects.length?economicRoute:singleChargeProjects.length&&builders.some(u=>u.charges===1)?routeGuidance(g,p,{type:'builder',owner:p.id,tile:own[0]?.tile},singleChargeProjects.map(project=>({tile:project.tile})),{explore:false}):null;
  const economicCovered=pendingBuilders.some(c=>economicRoute?.distance(c.tile)<900)||builders.some(u=>u.charges>0&&!manualWorkers.has(u.id)&&(u.charges>=2?economicRoute:economicSingleRoute)?.distance(u.tile)<900);
  const economicWorkerTarget=resourceWorkers+(economicRoute&&!economicCovered?1:0),economicRescue=economicWorkerTarget>resourceWorkers?rescueCities(economicRoute)[0]?.id:null;
  // Replan one unfinished development queue only while no guard is committed.
  // Preserve essential income, funded work and scientific completion projects.
  const reserveCommitments=finance.cityCommitments.filter(c=>UNITS[c.item]&&!UNITS[c.item].civilian&&(UNITS[c.item].domain||'land')==='land'&&!UNITS[c.item].siege&&!UNITS[c.item].airOnly&&c.item!=='scout').length;
  const readinessRescue=!p.manual&&preparationCity&&domestic.reserveReady+reserveCommitments<domestic.reserveTarget&&!reserveCommitments&&finance.arrears<=.01&&(finance.projectedNet>=0||p.gold>=Math.max(100,finance.reserve*5))&&!own.some(c=>!c.production)?own.filter(c=>!c.production.funded&&!UNITS[c.production.item]&&!WONDERS[c.production.item]&&!PROJECTS[c.production.item]?.stage&&!['spaceport','commercial','market','bank','exchange','harbor'].includes(c.production.item)&&c.production.progress<orderCost(g,c)*.4&&c.id!==resourceRescue&&c.id!==economicRescue).sort((a,b)=>distance(g,tileOf(g,a),tileOf(g,preparationCity))-distance(g,tileOf(g,b),tileOf(g,preparationCity))||productionRate(g,b)-productionRate(g,a)||a.id-b.id)[0]?.id:null;
  const wonderKeepers=new Map();
  for(const c of own)if(WONDERS[c.production?.item]&&!g.wonders[c.production.item]){const remaining=Math.max(0,orderCost(g,c)-c.production.progress)/Math.max(.01,productionRate(g,c)),old=wonderKeepers.get(c.production.item);if(!old||remaining<old.remaining||remaining===old.remaining&&c.id<old.city)wonderKeepers.set(c.production.item,{city:c.id,remaining});}
  if((p.leaderAbility?.readyAt||0)<=gameTime(g))actions.push({type:'leaderAbility',hint:{effects:leaderFor(p).effects,goal:plan.goal,utility:leaderAbilityUtility(g,p)}});
  for(const [item,spec] of Object.entries(TECHS))if(!p.techs.includes(item)&&spec.requires.every(k=>has(p,k)))actions.push({type:'research',item,hint:{strategicValue:researchRelevance(p,item,false,plan.weights,g),progress:p.researchProgress[item]||0,boosted:p.boosts.includes(item),cost:researchCost(g,item,false),effectiveCost:researchCost(g,item,false,p.boosts.includes(item)),urgentValue:researchUrgency(item,false),baseCost:spec.cost,era:spec.era}});
  for(const [item,spec] of Object.entries(CIVICS))if(!p.civics.includes(item)&&spec.requires.every(k=>has(p,k)))actions.push({type:'civic',item,hint:{strategicValue:researchRelevance(p,item,true,plan.weights,g),progress:p.civicProgress[item]||0,boosted:p.inspirations.includes(item),cost:researchCost(g,item,true),effectiveCost:researchCost(g,item,true,p.inspirations.includes(item)),urgentValue:researchUrgency(item,true),baseCost:spec.cost,era:spec.era}});
  actions.push(...politicalActions(g,p,politicsContext(g,p,plan,empireYields(g,p))),...congressActions(g,p,playerResources));
  if(!p.religion&&p.faith>=120&&independentReligions(g).length<religionCapacity(g)&&(own.some(c=>hasBuilding(c,'holy'))||operationalWonder(g,'stonehenge',p.id)))for(const item of Object.keys(RELIGIONS).filter(k=>!g.players.some(o=>o.religion===k)))actions.push({type:'religion',item,hint:{faithCost:120}});
  if(!p.religion&&p.faith>=120&&independentReligions(g).length>=religionCapacity(g)&&own.some(c=>operationalBuilding(g,c,'holy')))for(const parent of independentReligions(g).filter(o=>o.alive))actions.push({type:'affiliateReligion',player:parent.id,hint:{religionParent:parent.id,faithCost:120,utility:religionChoiceUtility(g,p,religionBelief(g,parent,'follower')||{})+religionChoiceUtility(g,p,religionBelief(g,parent,'worship')||{})}});
  const religious=affiliationStatus(g,p);if(religious?.canRevolt&&p.relations[religious.parent]?.status==='peace'&&truceRemaining(g,p.id,religious.parent)<=0)actions.push({type:'war',player:religious.parent,warKind:'religious',hint:{religiousIndependence:true}});
  actions.push(...religionActions(g,p));
  const breachedCities=g.cities.filter(c=>c.owner!==p.id&&atWar(g,p.id,c.owner)&&visible.has(c.tile)&&c.hp<=0&&c.walls<=0);
  const groundCapturers=units.filter(u=>u.hp>25&&occupationUnit(u.type)&&(UNITS[u.type].domain||'land')==='land'&&!unitTransport(u,tileOf(g,u)));
  const artifactRoom=hasArtifactRoom(g,p);
  let knownRuinsCount=0;for(const t of Object.values(p.knownTiles||{}))if(t.archaeology&&(t.owner===null||t.owner===p.id))knownRuinsCount++;
  const woundedCount=units.filter(u=>!UNITS[u.type].civilian&&UNITS[u.type].domain!=='air'&&u.hp<maxUnitHp(u.type)*.8).length;
  const nuclearLauncherCount=units.filter(unit=>nuclearRange(unit.type)).length+own.filter(city=>nuclearOrigin(g,city)!=null).length;
  const carrierAirReady=units.some(u=>UNITS[u.type].domain==='air'&&!UNITS[u.type].consumable);
  const carrierSlots=freeDecks.reduce((n,c)=>n+freeDeckSlots(g,c),0);
  const carrierTech=has(p,'combinedarms'),pers=personality(g,p),economicFoodNeed=economicProjects.some(project=>project.foodNeed&&project.foodGain>0);
  const spaceRankByCity=new Map(spaceCandidates.map((o,i)=>[o.id,i]));
  const enemyWalledCities=g.cities.filter(enemy=>enemy.owner!==p.id&&atWar(g,p.id,enemy.owner)&&visible.has(enemy.tile)&&unitDetected(g,enemy,p.id)&&enemy.walls>0);
  // A full general roster need not cancel the first field guns promised to a walled objective.
  const needsBattery=!p.manual&&p.aiState?.ops?.some(op=>op.members.length>=3&&p.relations[op.enemy]?.status==='war'&&
    p.cityAppearances?.[op.city]?.wallIntegrity>0)&&units.filter(u=>UNITS[u.type].siege&&(UNITS[u.type].domain||'land')==='land').length<2;
  const airEnemies=enemies.filter(enemy=>UNITS[enemy.type].domain==='air');
  const routeTradeCap=has(p,'trade')?tradeCapacity(g,p):0,ownRoutesCount=has(p,'trade')?g.routes.filter(r=>r.owner===p.id).length:0;
  const markets=routeTradeCap?tradeDestinations(g,p):[];
  const tradersReady=usesTraders(g)?units.filter(u=>restingTrader(u)&&!movementBlocked(g,u)&&(!g.realtime||(u.cooldownUntil||0)<=g.realtime.time)):[];
  // A toolbar request needs the empire's actual support and supply context,
  // but production menus and unrelated movement trees do not affect its orders.
  const selectedTrader=onlyUnit!==undefined&&tradersReady.some(u=>u.id===onlyUnit);
  if(onlyUnit===undefined||selectedTrader)for(const c of own){
    for(const target of nuclearTargets(g,p,c))actions.push({type:'nuke',city:c.id,...target});
    const defense=defenses.get(c.id),emergency=defense.urgency>=1;
    const captureTargets=breachedCities.filter(target=>distance(g,tileOf(g,c),tileOf(g,target))<=12&&!groundCapturers.some(u=>distance(g,tileOf(g,u),tileOf(g,target))<=8)&&!own.some(city=>occupationUnit(city.production?.item)&&(UNITS[city.production.item].domain||'land')==='land'&&distance(g,tileOf(g,city),tileOf(g,target))<=12)).map(target=>target.id);
    const captureNeeded=captureTargets.length>0;
    const currentUnit=UNITS[c.production?.item],recruitment=localRecruitment(g,c,domestic);
    const spaceRank=spaceRankByCity.get(c.id)??-1;
    const surplusSpace=c.production?.item==='spaceport'&&spaceRank>=Math.max(0,spaceLimit-spaceBuilt)||!!PROJECTS[c.production?.item]?.stage&&c.production.item!==nextSpaceProject(g,p)||!!PROJECTS[c.production?.item]?.accelerator&&!buildable(g,p,c,c.production.item);
    const unavailableNuclear=NUCLEAR_DEVICES.includes(c.production?.item)&&(nuclearCapacityUsed(g,p,c.production.item)>=3||c.production.progress>=orderCost(g,c)&&!buildable(g,p,c,c.production.item));
    const obsoleteWonder=!!WONDERS[c.production?.item]&&(!!g.wonders[c.production.item]||wonderKeepers.get(c.production.item)?.city!==c.id);
    const unavailableRecruitment=!!currentUnit&&(retiredUnit(p,c.production.item)||c.production.progress>=orderCost(g,c)&&!buildable(g,p,c,c.production.item,c.production.tile));
    const fieldBattery=needsBattery&&currentUnit?.siege&&(currentUnit.domain||'land')==='land';
    const surplusMilitary=!p.manual&&!!currentUnit&&!currentUnit.civilian&&!c.production.funded&&c.production.progress<orderCost(g,c)*.5&&(!fieldBattery&&domestic.ready>=domestic.target||finance.projectedNet<0&&(p.gold<Math.max(40,finance.reserve)||p.militaryArrears>0))&&defense.urgency===0&&!captureNeeded;
    const preparationSwitch=c.id===readinessRescue,militarySwitch=preparationSwitch||emergency&&!!c.production&&(!currentUnit||currentUnit.civilian)||captureNeeded&&!!c.production&&(!occupationUnit(c.production.item)||(currentUnit?.domain||'land')!=='land'),climateStalled=!!c.production&&(c.production.tile!=null&&coastalWorkBlocked(g,g.map.tiles[c.production.tile])||PROJECTS[c.production.item]?.stage&&c.districts.some(d=>d.item==='spaceport'&&coastalWorkBlocked(g,g.map.tiles[d.tile]))),switchOrder=militarySwitch||climateStalled||surplusSpace||obsoleteWonder||unavailableRecruitment||unavailableNuclear||surplusMilitary||!p.manual&&(c.id===resourceRescue||c.id===economicRescue)&&!captureNeeded;
    if(!c.production||switchOrder){
      const economicDistance=economicRoute?.distance(c.tile)??999,resourceDistance=workerRoute?.distance(c.tile)??999;
      const currentUpkeep=productionUpkeep(g,p,c.production?.item),cityNetFood=cityYields(g,c).netFood,cityHousing=housing(g,c);
      const ct=tileOf(g,c),submarineThreat=seaEnemies.some(e=>UNITS[e.type].submarine&&distance(g,tileOf(g,e),ct)<=18);
      const airThreat=airEnemies.some(enemy=>distance(g,tileOf(g,enemy),ct)<=24);
      for(const op of productionOptions(g,p,c)){const spec=PRODUCTION[op.item];if(militarySwitch&&(!UNITS[op.item]||spec.civilian||spec.domain==='sea'||spec.domain==='air'))continue;actions.push({type:'produce',city:c.id,item:op.item,...(op.tile!==undefined?{tile:op.tile}:{}),...(op.clearResource?{clearResource:op.clearResource}:{}),hint:{baseItem:baseItem(op.item),...(op.wallRepair?{wallRepair:op.wallRepair,cost:op.cost}:{}),...(op.item==='trader'?{tradeOpportunity:markets.some(target=>tradeQuote(g,p,c,target,known,true))}:{}),...(spec.accelerator?{spaceAccelerator:spec.accelerator,spaceRemaining:expeditionProgress(g,p).remaining,spaceSpeed:flightSpeed(p.spaceExpedition),spaceSupportSlots:remainingSupportSlots(p,spec.accelerator)}:{}),...stockHint(g,p,op.item,c),...parkAdvice(g,p,c,op),placementLoss:op.placementLoss||0,siteRisk:op.siteRisk||0,climateUtility:climateProductionUtility(g,c,op.item)+powerInvestment(g,p,c,op.item),...(spec.nationalLimit?{nationalLimit:spec.nationalLimit}:{}),...(WONDERS[op.item]?{wonderUtility:wonderAIUtility(g,p,c,op.item)}:{}),...(UNITS[op.item]?{unitPreference:unitPreference(pers,UNITS[op.item])}:{}),economicFoodNeed,economicWorkerTarget,economicDistance,resourceWorkerTarget,resourceDistance,strategicDeposit:!!op.strategicDeposit,emergency,captureNeeded,captureTargets,recruitment,militaryTarget:domestic.target,reserveTarget:domestic.reserveTarget,preparation:domestic.preparation,regionalRisk:domestic.regional.risk,preparationSwitch,surplusMilitary,spaceBuilt,spacePending,spaceLimit,spaceRank,scienceGoal:plan.goal==='science',homelandInvaded:domestic.invaded,defenseUrgency:defense.urgency,defenseShortfall:defense.shortfall,frontlineNeeded:defense.frontline===0,minDefenseStrength:defense.minStrength,switchOrder,upkeep:productionUpkeep(g,p,op.item),currentUpkeep,support:spec.support||'',civilian:!!spec.civilian,recon:!!spec.recon,...(spec.support&&spec.support!=='spotter'?{assaultSupport:enemyWalledCities.some(c=>siegeAidFits(spec.support,c))&&units.some(v=>v.hp>0&&siegeSupportEligible(v.type))}:{}),specialty:!!spec.support||!!spec.civilian&&!!spec.engineer||op.item==='archaeologist',knownRuins:knownRuinsCount,...(op.item==='archaeologist'?{artifactRoom}:{}),kind:spec.kind||'unit',strength:spec.strength||0,ranged:spec.ranged||0,siege:!!spec.siege,siegeTier:spec.siegeTier||0,medical:!!spec.medical,medicalTier:spec.medical||0,wounded:woundedCount,wallMatch:spec.siegeTier?enemyWalledCities.some(enemy=>siegeMatchesWall(op.item,enemy,p)):false,airfield:op.item==='airport'&&!!bestAircraft,canCapture:occupationUnit(op.item),domain:spec.domain||'land',nuclearLaunchers:nuclearLauncherCount,antiAir:!!spec.antiAir,airOnly:!!spec.airOnly,submarine:!!spec.submarine,antiSubmarine:spec.antiSubmarine||0,carrier:!!spec.airCapacity,carrierAirReady,carrierSlots,carrierTech,navalTargets:navalTargetsFor(op.item,c),submarineThreat,airThreat,airTargets:op.item==='airport'?airportTargetsFor(g.map.tiles[op.tile]):airTargetsFor(op.item,c),airBaseNeeded,airInfrastructurePending,military:!!UNITS[op.item]&&!spec.civilian,obsolete:op.obsolete,turns:op.turns,adjacency:op.adjacency||0,population:c.population,food:cityNetFood,housing:cityHousing}});}
    }
    const fort=fortressRecruitment(g,c).filter(f=>deploymentFree(g,f.tile,{owner:p.id,type:'warrior'})).sort((a,b)=>distance(g,g.map.tiles[a.tile],tileOf(g,c))-distance(g,g.map.tiles[b.tile],tileOf(g,c)))[0];
    if(fort)for(const action of actions.filter(a=>a.type==='produce'&&a.city===c.id&&a.hint.military&&a.hint.domain==='land'))actions.push({...action,fortress:fort.tile,hint:{...action.hint,fortressBonus:fort.bonus,turns:Math.ceil(Math.max(0,productionCost(g,action.item)-c.storedProduction)/productionRate(g,c,{item:action.item,fortress:fort.tile}))}});
    if(ownRoutesCount<routeTradeCap){
      const traders=usesTraders(g)?tradersReady.filter(u=>u.tradeHome===c.id):[null];
      if(traders.length)for(const target of markets){
        const trip=tradeQuote(g,p,c,target,known,true);if(!trip)continue;
        const foreign=target.owner!==p.id;
        const income=tradeLedger(g,p,c,target,{from:c.id,to:target.id,path:trip.path,routing:trip.aligned},{seen:tradeSight(g,p)});
        for(const trader of traders)actions.push({type:'trade',city:c.id,targetCity:target.id,...(trader?{unit:trader.id}:{}),hint:{foreign,...income,...(trip.aligned?{distance:trip.path.length-1,turns:newTradeDuration(g,trip.path),domain:trip.kind,...(trip.railGold?{railGold:trip.railGold}:{})}: {})}});
      }
    }
    if(c.walls>0&&!c.attacked)for(const u of g.units.filter(u=>canCityAttackUnit(g,p,c,u)))actions.push({type:'cityAttack',city:c.id,targetUnit:u.id,health:u.hp,hint:{expectedDamage:Math.round(combatDamage(...cityFireStrengths(g,p,c,u,p.id)))}});
  }
  if((onlyUnit===undefined||selectedTrader)&&tradersReady.length&&(p.manual||ownRoutesCount<routeTradeCap)){
    const available=new Map();
    for(const to of own)if(unitDeployment(g,p,to,'trader'))available.set(to.id,ownRoutesCount<routeTradeCap&&markets.some(target=>tradeQuote(g,p,to,target,known,true)));
    for(const u of tradersReady){
      const viable=actions.some(a=>a.type==='trade'&&a.unit===u.id);
      for(const [city,opportunity] of available)if(city!==u.tradeHome&&(p.manual||opportunity))actions.push({type:'relocateTrader',unit:u.id,city,hint:{utility:viable?25:90,tradeOpportunity:opportunity}});
    }
  }
  const religiousUnitCount=units.filter(u=>UNITS[u.type].religious).length,convertedCityCount=own.filter(city=>city.religion===p.id).length,ownCityCount=own.length;
  for(const c of own){
    const work=c.production,spawn=work&&UNITS[work.item]?unitDeployment(g,p,c,work.item):null;
    if(p.ageEffects?.monument||p.ageEffects?.postcard)for(const item of ['builder','settler','trader','archaeologist']){
      const cost=civilianFaithCost(g,p,item);
      if(cost===null||p.faith<cost||!buildable(g,p,c,item))continue;
      const spot=unitDeployment(g,p,c,item);
      if(spot)actions.push({type:'recruitFaith',item,city:c.id,hint:{...(nativeRoutes&&visible.has(spot.id)?{deploymentTile:spot.id}:{}),faithCost:cost,dedication:item==='archaeologist'?'g4_postcard':'g4_monument'}});
    }
    if(work&&buildable(g,p,c,work.item)&&!stockShortfall(g,p,work.item,null)&&!UNITS[work.item]?.religious&&!UNITS[work.item]?.faithOnly&&(UNITS[work.item]?!!spawn:BUILDINGS[work.item]?.kind==='building')&&p.gold>=goldPurchaseQuote(g,p,work.item,c).cost)actions.push({type:'purchase',city:c.id,item:work.item,hint:{...(nativeRoutes&&spawn&&UNITS[work.item].domain!=='air'&&visible.has(spawn.id)?{deploymentTile:spawn.id}:{}),baseItem:baseItem(work.item),...stockHint(g,p,work.item,null),domain:UNITS[work.item]?.domain||'land',canCapture:occupationUnit(work.item),siege:!!UNITS[work.item]?.siege,unit:!!UNITS[work.item],civilian:!!UNITS[work.item]?.civilian,upkeep:productionUpkeep(g,p,work.item),goldCost:goldPurchaseQuote(g,p,work.item,c).cost,remaining:Math.ceil(Math.max(0,orderCost(g,c)-work.progress)/Math.max(.01,productionRate(g,c))),defenseUrgency:defenses.get(c.id).urgency,military:!!UNITS[work.item]&&!UNITS[work.item].civilian}});
    for(const [item,spec]of Object.entries(UNITS)){
      if(!canRecruitReligious(g,p,item,c)||p.faith<religiousRecruitmentCost(g,p,item,c))continue;
      const faithSpawn=unitDeployment(g,p,c,item);
      if(faithSpawn)actions.push({type:'recruitFaith',city:c.id,item,hint:{...(nativeRoutes&&visible.has(faithSpawn.id)?{deploymentTile:faithSpawn.id}:{}),religionOwner:spec.religious?c.religion:p.id,faithOnly:!!spec.faithOnly,upkeep:productionUpkeep(g,p,item),defenseUrgency:defenses.get(c.id).urgency,faithCost:religiousRecruitmentCost(g,p,item,c),religiousUnits:religiousUnitCount,converted:convertedCityCount,cities:ownCityCount}});
    }
  }

  const capital=own.find(c=>c.id===p.capital);
  const unitsByTile=new Map();for(const unit of g.units){let bucket=unitsByTile.get(unit.tile);if(!bucket)unitsByTile.set(unit.tile,bucket=[]);bucket.push(unit);}
  const incomingEnvoy=capital&&g.units.some(v=>v.owner!==p.id&&protectedEnvoy(v)&&v.envoy.capital===capital.id&&visible.has(v.tile)&&unitDetected(g,v,p.id)&&distance(g,tileOf(g,capital),tileOf(g,v))<=2);
  const recruitmentThreats=enemies.filter(e=>!UNITS[e.type].civilian).map(e=>({tile:tileOf(g,e),range:Math.max(2,unitTransport(e,tileOf(g,e))?1:UNITS[e.type].range||1)}));
  for(const c of g.cities)if(c.owner!==p.id&&atWar(g,p.id,c.owner)&&visible.has(c.tile)&&c.walls>0)recruitmentThreats.push({tile:tileOf(g,c),range:2});
  const recruitmentThreatened=tile=>recruitmentThreats.some(threat=>distance(g,tile,threat.tile)<=threat.range);
  const blockedRecruitments=own.flatMap(c=>{
    const work=c.production,spec=UNITS[work?.item];
    if(!spec||(spec.domain||'land')!=='land'||work.progress<orderCost(g,c)||!buildable(g,p,c,work.item,work.tile))return [];
    const center=work.fortress!==undefined&&operationalFortress(g,c,work.fortress)?g.map.tiles[work.fortress]:tileOf(g,c);
    const cells=[center,...tilesInRange(g.map,center,2).filter(t=>t.owner===p.id)].filter(t=>!isWater(t)&&t.terrain!=='mountain');
    const entrant={owner:p.id,type:work.item};
    return cells.some(t=>deploymentFree(g,t.id,entrant))?[]:[new Set(cells.map(t=>t.id))];
  });
  const enemyCities=Object.values(p.knownCities||{}).filter(c=>c.owner!==p.id&&atWar(g,p.id,c.owner));
  const siegeCities=g.cities.filter(c=>c.owner!==p.id&&atWar(g,p.id,c.owner)&&visible.has(c.tile)),threatenedCities=own.filter(c=>enemies.some(e=>!UNITS[e.type].civilian&&distance(g,tileOf(g,e),tileOf(g,c))<=3));
  const incomingAt=incomingThreats(g,p,enemies,siegeCities);
  // Native home reserve (absent for human/API seats): reserve units keep home duty instead of joining expeditions.
  const posts=occupationPosts(g,p),homeReserveSet=reserveFor(g,p,posts),homeCovered=tile=>own.some(c=>distance(g,tile,tileOf(g,c))<=OPS.cityGuardRadius);
  const mainDrive=!p.manual&&p.aiState?.ops?.find(op=>op.state!=='gather'&&enemyCities.some(c=>c.id===op.city&&c.owner===op.enemy));
  const siteCache=new Map();
  const settlementSites=units.some(u=>(onlyUnit===undefined||u.id===onlyUnit)&&u.type==='settler'&&!u.acted)?g.map.tiles.filter(t=>known.has(t.id)).map(t=>rememberedTile(p,t)).filter(t=>canSettleRemembered(g,p,t)).map(t=>({t,score:settlementValue(g,p,t,known,true,siteCache)})):[];
  const claimedProjects=new Set(),plannedResources=new Set();
  for(const unit of units)if(unit.type==='builder'&&['improve','chop','repair','plantForest','clearMarsh'].includes(unit.activity?.action.type))claimedProjects.add(unit.tile);
  for(const entry of g.realtime?.queues?.[p.id]||[]){const unit=units.find(u=>u.id===entry.action.unit);if(unit?.type==='builder'&&['improve','chop','repair','plantForest','clearMarsh'].includes(entry.action.type))claimedProjects.add(unit.tile);}
  for(const id of claimedProjects)if(projects.get(id)?.resourceType)plannedResources.add(projects.get(id).resourceType);
  const committedResources=new Set(plannedResources);
  const projectHint=(id,type)=>{const project=projects.get(id),discount=committedResources.has(project?.resourceType)?project.resourceFirstValue:0;return project?{...project,resourceFirstValue:discount?0:project.resourceFirstValue,improvementValue:project.work&&project.work!==type||type==='chop'&&!project.requiresClear||type==='repair'&&!g.map.tiles[id].pillaged?0:project.value-discount}:{};};
  for(const u of units){
    if(onlyUnit!==undefined&&u.id!==onlyUnit)continue;
    if(u.type==='trader')continue;
    const actionStart=actions.length,post=posts.get(u.id),unitOp=post?null:operationFor(g,p,u.id);
    const network=(fieldUnit(u)||g.settings.fieldLogistics===1&&UNITS[u.type]?.engineer)&&supplyFor(g,p);
    const attached=unitOp&&['ram','tower'].includes(UNITS[u.type].support);
    const specialtyGoals=attached?[{tile:['gather','retreat'].includes(unitOp.state)?unitOp.rally:unitOp.tile,
      range:['gather','retreat'].includes(unitOp.state)?OPS.rallyRange:1,assaultSupport:true}]:civilianMissionGoals(g,p,u,{buildable,siegeCities});
    const specialtyRoute=specialtyGoals.length?routeGuidance(g,p,u,specialtyGoals,{explore:false,avoidOccupied:!!attached}):null;
    const rawSpec=UNITS[u.type],spec=rawSpec.rangedTech&&!unitHasRanged(p,u.type)?{...rawSpec,ranged:0,range:1}:rawSpec,t=tileOf(g,u),embarked=!!unitTransport(u,t),combatRange=embarked?1:attackRange(g,u);if(u.type==='envoy')actions.push({type:'recallEnvoy',unit:u.id,hint:{blockedEvacuation:protectedEnvoy(u)&&!u.acted&&u.moves>0&&(u.moveUntil||0)<=gameTime(g)&&own.some(c=>c.tile===u.tile&&c.hp<=0&&c.walls<=0)&&enemies.some(e=>!UNITS[e.type].civilian&&distance(g,t,tileOf(g,e))<=2)&&reachable(g,p,u).length===0}});if(u.acted||u.moves<=0||receivingTreatment(g,u))continue;
    for(const target of nuclearTargets(g,p,u))actions.push({type:'nuke',unit:u.id,...target});
    if(u.airPatrolCity!==undefined)actions.push({type:'cancelPatrol',unit:u.id});
    for(const city of patrolTargets(g,p,u))if(city.id!==u.airPatrolCity)actions.push({type:'patrol',unit:u.id,targetCity:city.id,hint:{currentlyPatrolling:own.some(c=>c.id===u.airPatrolCity),airThreat:enemies.some(e=>UNITS[e.type].domain==='air'&&distance(g,tileOf(g,e),tileOf(g,city))<=24),capital:city.id===p.capital}});
    const partner=linkedPartner(g,u);
    if(!partner){for(const v of units)if(canLinkUnits(g,u,v))actions.push({type:'linkUnits',unit:u.id,targetUnit:v.id,hint:{escort:true}});}
    else if(!partner.activity&&!receivingTreatment(g,partner)){actions.push({type:'unlinkUnits',unit:u.id});if(partner.tile===u.tile)for(const m of reachable(g,p,u,pathsForUnit===u.id,false)){
      if(m.tile===partner.tile||!visible.has(m.tile))continue;
      const {path,...step}=m;
      actions.push({type:'separate',unit:u.id,...step,...(path?.every(id=>visible.has(id))?{path}:{})});
    }}
    actions.push(...fieldActions(g,p,u).map(action=>({...action,hint:{...action.hint,...(action.type==='repair'?{...projectHint(t.id,'repair'),strategicResource:resourceSites.some(site=>site.id===t.id)}:{})}})));
    actions.push(...civilianMissionActions(g,p,u,{buildable}));
    if(t.fort)for(const target of fortReliefTargets(g,p,u))actions.push({type:'fortRelief',unit:u.id,...target});
    for(const target of healingTargets(g,p,u))actions.push({type:'heal',unit:u.id,targetUnit:target.targetUnit,hint:{healing:target.healing,health:target.health,seconds:2,danger:enemies.filter(e=>distance(g,t,tileOf(g,e))<=1).length}});
    if(t.owner===p.id&&!unitTransport(u,t)&&u.hp>0&&(spec.domain!=='air'||operationalAirBase(g,p,u)))for(const item of veteranChoices(u))actions.push({type:'trainVeteran',unit:u.id,item,hint:{seconds:VETERAN_TRAINING_SECONDS,ranged:!!spec.ranged,siege:!!spec.siege,health:u.hp,terrain:!!(t.hill||t.feature),danger:enemies.some(e=>distance(g,t,tileOf(g,e))<=(UNITS[e.type].range||1)),homeDefense:!!(t.cityId!==null||t.fort)&&p.strategy!=='adaptive'&&p.strategy!=='domination',strategy:p.strategy}});
    for(const base of rebaseTargets(g,p,u)){const enemiesInRange=siegeCities.filter(c=>c.hp+c.walls>0&&distance(g,g.map.tiles[base.tile],tileOf(g,c))<=attackRange(g,u)).length,currentTargets=siegeCities.filter(c=>c.hp+c.walls>0&&distance(g,t,tileOf(g,c))<=attackRange(g,u)).length;actions.push({type:'rebase',unit:u.id,tile:base.tile,...(base.carrier!==undefined?{carrier:base.carrier}:{}),hint:{slots:base.slots,capacity:base.capacity,distance:base.distance,carrierDeck:base.carrier!==undefined&&u.carrierId===undefined,carrierGroupReady:base.carrier!==undefined&&ownedUnits(g,p).some(ship=>ship.id!==base.carrier&&UNITS[ship.type].submarine),seconds:base.seconds,airTargets:enemiesInRange,airProgress:enemiesInRange-currentTargets,baseLost:!operationalAirBase(g,p,u),health:u.hp}});}
    if(u.type==='settler'&&canSettle(g,p,t))actions.push({type:'found',unit:u.id,hint:{settlement:settlementValue(g,p,t,known),first:own.length===0}});
    if(u.type==='builder'&&u.charges>0&&t.owner===p.id){const item=improvementFor(p,t);if(item)actions.push({type:'improve',unit:u.id,item,hint:{...projectHint(t.id,'improve'),strategicResource:resourceSites.some(site=>site.id===t.id),resource:!!RESOURCES[t.resource]&&(!RESOURCES[t.resource].tech||has(p,RESOURCES[t.resource].tech))}});
      for(const choice of patronSiteOptions(g,p,t))actions.push({type:'improve',unit:u.id,item:choice,hint:{...projectHint(t.id,'improve'),patron:PATRON_SITES[choice].state}});
      if(canChop(p,t)&&chopCity(g,p,t))actions.push({type:'chop',unit:u.id,hint:{...projectHint(t.id,'chop'),production:chopYield(g,p,t),city:chopCity(g,p,t).id,strategicResource:resourceSites.some(site=>site.id===t.id),unblocksImprovement:!!improvementFor(p,{...t,feature:null})}});}
    if(u.type==='builder'){const order=removalOrder(g,p,u)??harvestOrder(g,p,u);if(order)actions.push(order);}
    if(u.type==='builder'){
      const order=featureOrder(g,p,u);
      if(order)actions.push({...order,hint:projects.get(t.id)?.work===order.type?projectHint(t.id,order.type):{}});
    }
    for(const target of attackTargets(g,p,u))actions.push({type:'attack',unit:u.id,...target,hint:combatEstimate(g,p,u,target)});
    for(const c of religionTargets(g,p,u))actions.push({type:'spread',unit:u.id,targetCity:c.id,hint:{foreign:c.owner!==p.id,followers:c.followers?.[p.id]||0}});
    const settlementPlan=u.type==='settler'?settlementGuidance(g,p,u,settlementSites):null;
    const availableProjects=u.type==='builder'&&!manualWorkers.has(u.id)?[...projects.values()].filter(project=>project.charges<=u.charges&&!claimedProjects.has(project.tile)):[];
    const criticalGoals=resourceSites.filter(site=>availableProjects.some(project=>project.tile===site.id)).map(site=>({tile:site.id}));
    const criticalRoute=criticalGoals.length?routeGuidance(g,p,u,criticalGoals,{explore:false}):null;
    const resourceTarget=criticalRoute?.distance(u.tile)<900?resourceSites.find(site=>site.id===criticalRoute.target(u.tile)):null;
    const workerRouteForUnit=resourceTarget?criticalRoute:availableProjects.length?routeGuidance(g,p,u,availableProjects.map(project=>({tile:project.tile,cost:(180-project.value+(plannedResources.has(project.resourceType)?project.resourceFirstValue:0))/4})),{explore:false}):null;
    const selectedProject=workerRouteForUnit?.distance(u.tile)<900?projects.get(workerRouteForUnit.target(u.tile)):null;
    const discountedProject=plannedResources.has(selectedProject?.resourceType);
    const bestImprove=selectedProject?{...selectedProject,value:selectedProject.value-(discountedProject?selectedProject.resourceFirstValue:0),resourceFirstValue:discountedProject?0:selectedProject.resourceFirstValue}:null;
    if(bestImprove){claimedProjects.add(bestImprove.tile);if(bestImprove.resourceType)plannedResources.add(bestImprove.resourceType);}
    const targetEnemies=[...enemies.filter(e=>canTargetUnit(g,u,e)),...(!spec.navalOnly?enemyCities:[])];
    const trafficCity=!embarked&&!occupationUnit(u.type)?siegeCities.find(c=>c.hp<=0&&c.walls<=0&&distance(g,t,tileOf(g,c))<=1&&units.some(v=>v.hp>25&&occupationUnit(v.type)&&(UNITS[v.type].domain||'land')==='land'&&distance(g,tileOf(g,v),tileOf(g,c))<=3)):null;
    // Clear a completed recruitment cell only when a safe adjacent exit exists.
    const recruitmentExits=!recruitmentThreatened(t)?blockedRecruitments.filter(cells=>cells.has(u.tile)):[];
    const envoyEvacuation=protectedEnvoy(u)?own.find(c=>c.tile===u.tile&&c.hp<=40&&c.walls<=0&&enemies.some(e=>!UNITS[e.type].civilian&&distance(g,tileOf(g,e),t)<=2)):null;
    const envoyPassage=!!incomingEnvoy&&u.tile===capital.tile;
    const patients=spec.medical?military.filter(v=>v.hp<90&&!['air','sea'].includes(UNITS[v.type].domain)&&!unitTransport(v,tileOf(g,v))):[];
    const medicalGoal=patients.length?patients.reduce((best,v)=>{const d=distance(g,t,tileOf(g,v)),priority=d*7+v.hp*.2;return !best||priority<best.priority?{unit:v,distance:d,priority}:best;},null):null;
    const onReserve=!!homeReserveSet?.has(u.id)&&!unitOp;
    const reserveHome=onReserve?own.reduce((best,city)=>{
      const d=distance(g,t,tileOf(g,city));
      return !best||d<best.distance?{city,distance:d,station:true}:best;
    },null):null;
    // Free land reinforcements follow the primary axis. A visible secondary
    // city cannot silently replace an assigned objective still in the fog.
    const focus=unitOp?(['gather','retreat'].includes(unitOp.state)?null:unitOp):
      !onReserve&&!spec.civilian&&!spec.airOnly&&!embarked&&(spec.domain||'land')==='land'&&u.type!=='scout'&&mainDrive;
    const siegeTarget=!spec.civilian&&!spec.navalOnly?(onReserve?siegeCities.filter(c=>homeCovered(tileOf(g,c))):focus?siegeCities.filter(c=>c.id===focus.city):siegeCities).reduce((best,c)=>{const d=distance(g,t,tileOf(g,c)),priority=d*4+(!unitOp&&p.memory?.objectives?.[u.id]?.city===c.id&&p.memory.objectives[u.id].until>=g.turn?-12:0)+(c.hp<=0&&c.walls<=0?(occupationUnit(u.type)?-18:24):0)+(spec.siege&&c.walls>0?-8:0);return !best||priority<best.priority?{city:c,distance:d,priority}:best;},null):null,homeThreat=!spec.civilian?threatenedCities.reduce((best,c)=>{const d=distance(g,t,tileOf(g,c));return !best||d<best.distance?{city:c,distance:d}:best;},null):null;
    const holdSiege=siegeTarget?.distance<=2&&siegeSupportEligible(u.type)&&units.some(v=>v.hp>0&&UNITS[v.type].support&&siegeAidFits(UNITS[v.type].support,siegeTarget.city)&&!unitTransport(v,tileOf(g,v))&&distance(g,tileOf(g,v),tileOf(g,siegeTarget.city))<=3);
    const projectSiege=siegeTarget&&siegeTarget.distance<=movementAllowance(g,u)+1&&!onReserve&&!['gather','retreat'].includes(unitOp?.state)&&spec.domain!=='air'&&!spec.airOnly?siegeProjection(g,p,u,siegeTarget.city):null;
    const airDefenseCity=spec.airOnly&&spec.domain!=="air"?own.filter(city=>enemies.some(enemy=>UNITS[enemy.type].domain==="air"&&distance(g,tileOf(g,enemy),tileOf(g,city))<=24)).sort((a,b)=>Number(b.id===p.capital)-Number(a.id===p.capital)||distance(g,t,tileOf(g,a))-distance(g,t,tileOf(g,b)))[0]:null;
    const retreatCity=unitOp?.state==='retreat'?own.find(c=>c.tile===unitOp.rally):null;
    const defenseTarget=post?{city:post.city,station:true,distance:distance(g,t,tileOf(g,post.city))}:
      (retreatCity?{city:retreatCity,preparing:true}:airDefenseCity?{city:airDefenseCity}:preparingUnits.has(u.id)?{city:preparationCity,preparing:true}:homeThreat&&military.filter(v=>v.hp>25&&UNITS[v.type].domain!=='air').sort((a,b)=>(distance(g,tileOf(g,a),tileOf(g,homeThreat.city))+(UNITS[a.type].siege?4:0))-(distance(g,tileOf(g,b),tileOf(g,homeThreat.city))+(UNITS[b.type].siege?4:0))).slice(0,defenses.get(homeThreat.city.id).required).some(v=>v.id===u.id)?homeThreat:null)||reserveHome;
    // Embarked troops must reach remembered land before resuming a city assault.
    let siegeGoals=spec.navalOnly?(nuclearRange(u.type)&&nuclearTotal(p)>0?enemyCities.filter(c=>visible.has(c.tile)).map(c=>({tile:c.tile,range:nuclearRange(u.type)})):[]):embarked?enemyCities.flatMap(c=>neighbors(g.map,g.map.tiles[c.tile]).filter(n=>known.has(n.id)&&!isWater(rememberedTile(p,n))&&rememberedTile(p,n).terrain!=='mountain').map(n=>({tile:n.id,range:0}))):enemyCities.map(c=>({tile:c.tile,range:visible.has(c.tile)?combatRange:Math.min(combatRange,spec.vision||2)}));
    // Campaign operation: members gather at the rally city, then march on the single campaign target.
    // Reserve: only local counterattack goals inside home coverage; return-to-station goes through defenseTarget (reserveHome).
    if(onReserve){const local=siegeGoals.filter(s=>homeCovered(g.map.tiles[s.tile]));siegeGoals=local;}
    if((unitOp||focus)&&!spec.navalOnly&&!embarked){
      const goals=focus?siegeGoals.filter(s=>s.tile===focus.tile):[{tile:unitOp.rally,range:OPS.rallyRange}];
      if(goals.length)siegeGoals=goals;
    }
    const captureGoals=!post&&!embarked&&occupationUnit(u.type)?siegeCities.filter(c=>canOccupyCity(g,u,c)&&(!focus||c.id===focus.city)&&(!(onReserve||['gather','retreat'].includes(unitOp?.state))||homeCovered(tileOf(g,c)))).map(c=>({tile:c.tile,capture:true})):[],captureRoute=captureGoals.length?routeGuidance(g,p,u,captureGoals,{avoidOccupied:true}):null;
    let siegeRoute=!spec.civilian&&!spec.airOnly?routeGuidance(g,p,u,siegeGoals,{avoidOccupied:true}):null;
    // A temporarily occupied pass can isolate a whole column from a remembered
    // objective. Use terrain progress only as a fallback on already legal moves.
    if(unitOp&&siegeRoute&&siegeRoute.distance(u.tile)>=900)siegeRoute=routeGuidance(g,p,u,siegeGoals);
    // A reserve post stays relevant all the way to the city's inner ring.
    const quietHomeGuard=!!reserveHome&&defenseTarget===reserveHome&&!homeThreat&&
      !targetEnemies.some(enemy=>distance(g,t,tileOf(g,enemy))<=OPS.cityGuardRadius);
    const atReservePost=defenseTarget?.station&&defenseTarget.distance<=1;
    const homeRoute=defenseTarget&&!spec.navalOnly&&!atReservePost?routeGuidance(g,p,u,
      [{tile:defenseTarget.city.tile,range:defenseTarget.preparing?2:1}],
      defenseTarget.station?{explore:false,avoidOccupied:true}:undefined):null;
    const enemyRoute=!spec.civilian&&enemies.length&&!['gather','retreat'].includes(unitOp?.state)?routeGuidance(g,p,u,enemies.filter(e=>canTargetUnit(g,u,e)&&!UNITS[e.type].civilian&&(spec.ranged&&!embarked||(spec.domain==='sea'||embarked)===(UNITS[e.type].domain==='sea'||!!unitTransport(e,tileOf(g,e))))).map(e=>({tile:e.tile,range:combatRange}))):null;
    const envoyCity=u.type==='envoy'?p.knownCities?.[u.envoy?.capital]:null;
    const envoyRoute=envoyCity?routeGuidance(g,p,u,[{tile:envoyCity.tile}]):null;
    const settleRoute=settlementPlan?.route;
    const improveRoute=bestImprove?workerRouteForUnit:null;
    const patientRoute=medicalGoal?routeGuidance(g,p,u,[{tile:medicalGoal.unit.tile,range:1}]):null;
    const targetCity=enemyCities.find(c=>c.tile===siegeRoute?.target(u.tile)),observedTarget=targetCity&&visible.has(targetCity.tile)?g.cities.find(c=>c.id===targetCity.id):null;
    const missionaryTargets=spec.religious?g.cities.filter(c=>known.has(c.tile)&&!p.knownTiles?.[c.tile]?.surveyed&&(visible.has(c.tile)?c.religion!==unitReligionSource(g,u)?.id:true)&&(u.type!=='inquisitor'||c.owner===p.id)&&!atWar(g,p.id,c.owner)):[];const religionRoute=spec.religious?routeGuidance(g,p,u,missionaryTargets.map(c=>({tile:c.tile,range:1}))):null;
    for(const move of [...reachable(g,p,u,nativeRoutes||u.id===pathsForUnit),...jumpTargets(g,p,u).map(v=>({...v,cost:2,jump:true}))]){
      const dest=g.map.tiles[move.tile];if(!visible.has(dest.id))continue;
      // Reveal a preview only when every waypoint is currently visible.
      const clearRoute=move.path?.every(id=>visible.has(id));
      const preview=clearRoute&&u.id===pathsForUnit?{path:move.path,seconds:move.path.slice(1).reduce((s,id,i)=>s+Math.max(movementDuration(u.type,movementCost(g,p,u,g.map.tiles[move.path[i]],g.map.tiles[id]),partner?.tile===u.tile&&(spec.escortMovement||UNITS[partner.type].escortMovement)?movementAllowance(g,u):spec.moves),partner?.tile===u.tile?movementDuration(partner.type,movementCost(g,p,partner,g.map.tiles[move.path[i]],g.map.tiles[id]),spec.escortMovement||UNITS[partner.type].escortMovement?movementAllowance(g,partner):UNITS[partner.type].moves):0),0)}:{};
      if(nativeRoutes&&clearRoute){
        preview.transit=move.path;
        // A second mover can discover a new zone of control along this path.
        // Derive uncertainty solely from the seat's visibility, never enemy positions.
        if(move.path.length>2){
          const exposed=move.path.slice(1,-1).filter(id=>neighbors(g.map,g.map.tiles[id]).some(t=>!visible.has(t.id)));
          if(exposed.length)preview.exposedTransit=exposed;
        }
      }
      if(nativeRoutes&&visible.has(dest.id)){
        const captive=unitsByTile.get(dest.id)?.find(v=>canCaptureCivilian(g,u,v));
        if(captive)preview.captureUnit=captive.id;
      }
      const exploration=tilesInRange(g.map,dest,spec.vision||2).filter(n=>!known.has(n.id)).length;
      actions.push({type:move.jump?'jump':'move',unit:u.id,tile:dest.id,hint:{...(network&&network.seen(dest.id)?{supplyState:supplyRank(network,dest.id),supplyChange:supplyRank(network,dest.id)-supplyRank(network,u.tile)}:{}),hazardDamage:climateDanger(g,p,dest),captureCivilian:unitsByTile.get(dest.id)?.find(v=>canCaptureCivilian(g,u,v))?.type||'',specialty:!!spec.support||['guru','naturalist','archaeologist','rockband'].includes(u.type),...(specialtyGoals[0]?.assaultSupport?{assaultSupport:true}:{}),specialtyDistance:specialtyRoute?.distance(dest.id)??999,specialtyProgress:specialtyRoute?.progress(u.tile,dest.id)||0,siegeCity:siegeTarget?.city.id??-1,...projectSiege?.(dest),...(holdSiege?{holdSiege:true}:{}),carrierAwaitingAircraft:!!spec.airCapacity&&deckAircraft(g,u).length===0&&units.some(plane=>UNITS[plane.type].domain==='air'&&plane.carrierId===undefined&&distance(g,t,tileOf(g,plane))<=UNITS[plane.type].rebaseRange),fleetProgress:spec.domain==='sea'&&!spec.airCapacity&&['battleship','missilecruiser','destroyer','assaultship','submarine','nuclearsubmarine'].includes(u.type)&&fleetCarriers.length?Math.min(...fleetCarriers.map(c=>distance(g,t,tileOf(g,c))))-Math.min(...fleetCarriers.map(c=>distance(g,dest,tileOf(g,c)))):0,fleetDistance:fleetCarriers.length?Math.min(...fleetCarriers.map(c=>distance(g,dest,tileOf(g,c)))):999,fleetActive:!!groupFor(g,u,p.id),airDefenseDuty:!!airDefenseCity,landingCapturer:embarked&&occupationUnit(u.type)&&!isWater(dest),trafficYield:distance(g,t,dest)===1&&(recruitmentExits.some(cells=>!cells.has(dest.id))&&!recruitmentThreatened(dest)||!!(trafficCity||envoyEvacuation)&&(envoyEvacuation||distance(g,dest,tileOf(g,trafficCity))>1)),yieldWater:!!envoyEvacuation&&isWater(dest),temperature:posture.temperature,defenseDuty:!!defenseTarget,...(quietHomeGuard?{quietHomeGuard:true}:{}),routeProgress:enemyRoute?.progress(u.tile,dest.id)||0,envoyPassage:envoyPassage&&distance(g,t,dest)===1,...(incomingEnvoy&&dest.id===capital.tile?{blocksIncomingEnvoy:true}:{}),medical:!!spec.medical,patientDistance:patientRoute?.distance(dest.id)??50,patientProgress:patientRoute?.progress(u.tile,dest.id)||0,cost:move.cost,...preview,captureDistance:captureRoute?.distance(dest.id)??999,captureProgress:captureRoute?.progress(u.tile,dest.id)||0,captureCity:dest.cityId!==null&&canOccupyCity(g,u,g.cities.find(c=>c.id===dest.cityId))?dest.cityId:null,siegeDistance:siegeRoute?.distance(dest.id)??999,siegeProgress:siegeRoute?.progress(u.tile,dest.id)||0,siegeWalls:observedTarget?.walls||0,firingPosition:!!spec.ranged&&!spec.navalOnly&&!unitTransport(u,dest)&&!!observedTarget&&observedTarget.hp+observedTarget.walls>0&&distance(g,dest,tileOf(g,observedTarget))<=(spec.range||1),homeThreatDistance:homeRoute?.distance(dest.id)??50,homeDefenseProgress:homeRoute?.progress(u.tile,dest.id)||0,envoyDistance:envoyRoute?.distance(dest.id)??999,envoyProgress:envoyRoute?.progress(u.tile,dest.id)||0,exploration,ruin:dest.ruin||dest.village,village:!!dest.village,camp:dest.camp,settlement:canSettle(g,p,dest)?settlementValue(g,p,dest,known):-100,settleDistance:settleRoute?.distance(dest.id)??999,settleProgress:settleRoute?.progress(u.tile,dest.id)||0,settleExploring:!!settlementPlan?.exploring,improveTarget:bestImprove?.tile,improvementValue:bestImprove?.value||0,resourceCategory:bestImprove?.resourceCategory,resourceType:bestImprove?.resourceType,resourceFirstValue:bestImprove?.resourceFirstValue||0,improveDistance:improveRoute?Math.max(0,improveRoute.distance(dest.id)-(resourceTarget?0:(180-bestImprove.value)/4)):999,improveProgress:bestImprove?.tile===u.tile?0:improveRoute?.progress(u.tile,dest.id)||0,enemyDistance:targetEnemies.length?Math.min(...targetEnemies.map(e=>distance(g,dest,tileOf(g,e)))):50,religionDistance:religionRoute?.distance(dest.id)??999,religionProgress:religionRoute?.progress(u.tile,dest.id)||0,homeDistance:own.length?Math.min(...own.map(c=>distance(g,dest,tileOf(g,c)))):0,defenseBonus:(dest.hill?3:0)+(dest.feature==='marsh'?-2:dest.feature?3:0),rangedThreat:enemies.filter(e=>canTargetUnit(g,e,{...u,tile:dest.id})&&UNITS[e.type].ranged&&distance(g,dest,tileOf(g,e))<=(UNITS[e.type].range||2)).length,danger:enemies.filter(e=>distance(g,dest,tileOf(g,e))<=1).length,strategicResource:!!resourceTarget,strategicProgress:resourceTarget?(improveRoute?.progress(u.tile,dest.id)||0):0,improvable:dest.owner===p.id&&(u.type==='builder'?!!projects.get(dest.id)&&projects.get(dest.id).charges<=u.charges:!!(improvementFor(p,dest)||dest.pillaged||dest.roadPillaged||dest.fort&&dest.fort.hp<160))}});
    }
    if(p.manual){
      for(const other of units)if(canSwapUnits(g,p,u,other))actions.push({type:'swap',unit:u.id,targetUnit:other.id,tile:other.tile,hint:{cost:1}});
    }else if(post?.role==='reserve'&&post.guard&&post.guard.hp<.55*maxUnitHp(post.guard.type)&&u.hp>=.75*maxUnitHp(u.type)&&
      canSwapUnits(g,p,u,post.guard)&&!visibleIncomingDamage(g,p,post.guard,t,incomingAt)){
      actions.push({type:'swap',unit:u.id,targetUnit:post.guard.id,tile:post.city.tile,hint:{cost:1,guardRelief:true}});
    }
    for(const other of units)if(canMergeCorps(g,p,u,other))actions.push({type:'mergeCorps',unit:u.id,targetUnit:other.id,tile:other.tile,hint:{nextFormation:(u.formation==='corps'||other.formation==='corps')?'army':'corps',utility:120}});
    for(const op of unitUpgradeOptions(g,p,u).filter(op=>op.available))actions.push({type:'upgrade',unit:u.id,item:op.item,hint:{...stockHint(g,p,op.item,null),upkeepDelta:unitUpkeep(op.item,p,g).total-unitUpkeep(u.type,p,g).total,goldCost:op.goldCost,strengthGain:op.strengthGain,healingGain:op.healingGain,wallMatch:UNITS[op.item].siegeTier?siegeCities.some(c=>c.walls>0&&siegeMatchesWall(op.item,c,p)):false,oldWallMatch:spec.siegeTier?siegeCities.some(c=>c.walls>0&&siegeMatchesWall(u.type,c,p)):false,defenseDuty:!!defenseTarget,danger:enemies.some(e=>distance(g,t,tileOf(g,e))<=2)}});
    if((spec.domain!=='air'||operationalAirBase(g,p,u))&&(!g.realtime||(u.healUntil||0)<=g.realtime.time))actions.push({type:'fortify',unit:u.id,hint:{health:u.hp,...(holdSiege?{holdSiege:true}:{}),siegeStation:!!siegeTarget&&siegeTarget.distance<=(spec.range||1),temperature:posture.temperature,defenseDuty:!!defenseTarget,...(quietHomeGuard?{quietHomeGuard:true}:{}),danger:enemies.some(e=>distance(g,t,tileOf(g,e))<=2)}});
    if(!spec.civilian){const currentIncomingDamage=visibleIncomingDamage(g,p,u,t,incomingAt),localCombat=enemies.some(e=>!UNITS[e.type].civilian&&distance(g,t,tileOf(g,e))<=4&&(tileOf(g,e).owner===p.id||currentIncomingDamage>0));
      const exposure=new Map([[t.id,currentIncomingDamage]]);
      for(let i=actionStart;i<actions.length;i++){const a=actions[i];if(a.unit!==u.id)continue;const destination=a.type==='move'?g.map.tiles[a.tile]:t;if(!exposure.has(destination.id))exposure.set(destination.id,visibleIncomingDamage(g,p,u,destination,incomingAt));a.hint={...a.hint,currentIncomingDamage,incomingDamage:exposure.get(destination.id),localCombat,homeTerritory:t.owner===p.id};
        if(post)Object.assign(a.hint,postPosition(g.map,post,t,destination,a.hint.homeDefenseProgress||0));
        if(a.type==='move'){
          const projected={...u,tile:destination.id,fortified:false};
          // Forecast only a fully observed shot. Unknown intervening terrain gives no firing bonus.
          if(unitOp&&spec.ranged&&observedTarget&&observedTarget.id===unitOp.city&&!unitTransport(u,destination)){
            const center=tileOf(g,observedTarget),range=distance(g,destination,center);
            a.hint.firingPosition=observedTarget.hp+observedTarget.walls>0&&range<=combatRange&&(!terrainSightEnabled(g)||
              tilesInRange(g.map,destination,range-1).every(cell=>visible.has(cell.id)||distance(g,destination,cell)+distance(g,cell,center)!==range)&&
              clearFiringLine(g,projected,center,p.id));
          }
          a.hint.defenseBonus=groundDomain(u)==='land'&&!isWater(destination)?(destination.hill?3:0)+(destination.feature==='marsh'?-2:['forest','jungle'].includes(destination.feature)?3:0)+(destination.fort?.owner===p.id&&destination.fort.hp>0?6:0):0;
          a.hint.flankingGain=!spec.ranged&&!embarked?Math.max(0,...enemies.filter(e=>fieldMilitary(g,e)&&groundDomain(e)===groundDomain(u)&&distance(g,destination,tileOf(g,e))===1).map(e=>formationBonus(g,projected,tileOf(g,e),true,p.id)-(distance(g,t,tileOf(g,e))===1?formationBonus(g,u,tileOf(g,e),true,p.id):0))):0;
          a.hint.supportGain=localCombat?formationBonus(g,projected,destination,false,p.id)-formationBonus(g,u,t,false,p.id):0;
        }
      }
    }
  }
  for(const id of p.met){const other=g.players[id];if(!other?.alive)continue;const relation=p.relations[id];const assessment=knownMilitaryAssessment(g,p,other);
    const publicVictory=victoryProgress(g,other),aVictoryThreat=Math.max(publicVictory.science.stage/3,publicVictory.culture.tourism/Math.max(1,publicVictory.culture.target),publicVictory.religion.converted/Math.max(1,publicVictory.religion.total));
    const diplomacy=diplomaticSummary(g,p,other,geoContext),hint={...assessment,...diplomacy,...strategicBalance(g,p,other),duration:g.turn-relation.since,turn:g.turn,warPlan:warHint(g,p,other.id),opinion:opinionHint(g,p,other.id),peaceIntent:peaceHint(g,p,other.id)};if(relation.status==='alliance')actions.push({type:'endAlliance',player:other.id,hint});
    if(relation.status==='peace'&&!isFriend(g,p.id,id)&&truceRemaining(g,p.id,id)===0){
      if(!hint.colonialEligible&&g.turn-relation.since>=4)actions.push({type:'war',player:id,declaration:(relation.denouncedUntil||0)>gameTime(g)&&gameTime(g)-(relation.denouncedAt??gameTime(g))>=100?'formalWar':'surpriseWar',hint});
      // Implicit map strikes take the last applicable cause, the least costly one.
      for(const cause of warCauses(g,p,other).reverse())actions.push({type:'war',player:id,warKind:cause.kind,hint});
    }
    if(relation.status==='war'){
      if(diplomacy.envoyBudget.cooldown===0&&!envoyDispatch(g,p,id,undefined,diplomacy.envoyBudget).reason)actions.push({type:'sendEnvoy',player:id,hint});
    }
    if(relation.status==='peace'&&!g.diplomacy?.proposals.some(o=>o.from===p.id&&o.to===id&&o.status==='pending')){
      if(!relation.openBorders)actions.push({type:'openBorders',player:id,hint});

    }
    if(other.relations[p.id]?.openBorders&&relation.status==='peace')actions.push({type:'closeBorders',player:id,hint});
  }
  const aidRequests=aidMissionOptions(g,p),aidTerms=aidRequests.length?recommendedAidTerms(g,p):null;
  for(const request of aidRequests){const enemy=g.players[request.enemy],helper=g.players[request.to],balance=strategicBalance(g,p,enemy),assistance=strategicBalance(g,p,helper),capital=envoyDestination(g,p,helper.id),aidDistance=own.length&&capital?Math.min(...own.map(c=>distance(g,tileOf(g,c),g.map.tiles[capital.tile]))):99;
    if(aidDistance>40)continue;
    const invasion=g.units.filter(u=>u.owner===enemy.id&&p.visible.includes(u.tile)&&unitDetected(g,u,p.id)&&!UNITS[u.type].civilian&&own.some(c=>distance(g,tileOf(g,c),tileOf(g,u))<=4)).length;
    actions.push({type:'sendEnvoy',player:helper.id,enemy:enemy.id,terms:aidTerms,hint:{jointWar:true,needAid:balance.powerRatio<1.1||invasion>0,aidPriority:Math.max(0,1.2-balance.powerRatio)*45+Math.min(45,invasion*15)+Math.min(25,assistance.estimatedPower/balance.estimatedPower*15)+(p.relations[helper.id].status==='alliance'?20:0)-aidDistance*.4,helperEstimate:assistance.estimatedPower,warWeariness:p.warWeariness||0,goldCost:10+aidTerms.gold}});
  }
  actions.push(...cityDispositionOptions(g,p).flatMap(o=>[{type:'keepCity',city:o.city},...(o.canRaze?[{type:'razeCity',city:o.city}]:[]),...(o.canLiberate?[{type:'liberateCity',city:o.city}]:[])]));
  for(const c of own)if(c.occupationPlan)for(const option of occupationOptions(g,c)){
    if(option.goldCost<=p.gold)actions.push({type:'governCity',city:c.id,item:option.item,expectedCost:option.goldCost,hint:option});
  }
  actions.push(...courtActions(g,p),...governorActions(g,p),...cityStateActions(g,p,playerResources(g,p)),...spyActions(g,p),...cyberActions(g,p));
  if(onlyUnit!==undefined)for(const action of actions){
    if(action.type!=='attackCityState'||action.unit!==onlyUnit)continue;
    const u=units.find(u=>u.id===onlyUnit),state=g.cityStates.states.find(s=>s.id===action.state);
    const ranged=!unitTransport(u,tileOf(g,u))&&unitHasRanged(p,u.type);
    const profile=unitCombatProfile(g,u,false,{owner:cityStateOwner(state.id),tile:state.tile},{ranged,viewer:p.id}),defense=stateDefense(g);
    const strength=profile.strength*(UNITS[u.type].consumable?1.5:1);
    const attackModifiers=strength===profile.strength?profile.modifiers:[...profile.modifiers,{key:'consumable',value:strength-profile.strength}];
    Object.assign(action.hint,{strength,defense,ranged,attackModifiers,expectedDamage:combatDamage(strength,defense),retaliation:ranged?0:combatDamage(defense,strength),cityHp:state.hp});
  }
  for(const unit of units)if(onlyUnit===undefined||unit.id===onlyUnit)actions.push(...plunderOptions(g,p,unit));
  for(const offer of g.court?.offers||[])if(offer.to===p.id&&offer.status==='pending'&&offer.expiresAt>gameTime(g))for(const type of ['acceptCourt','rejectCourt'])actions.push({type,offer:offer.id});
  for(const offer of g.diplomacy?.proposals||[])if(offer.to===p.id&&offer.status==='pending'&&offer.expiresAt>=gameTime(g)){const hint=offer.kind==='jointWar'?jointWarAssessment(g,p,offer,militaryFinance(g,p)):undefined;actions.push({type:'rejectDiplomacy',proposal:offer.id,hint});if(offer.kind==='jointWar'?jointWarAllowed(g,offer.from,p.id,offer.enemy,offer.warId):offer.kind!=='peace'||peaceRemaining(g,p.id,offer.from)===0)actions.push({type:'acceptDiplomacy',proposal:offer.id,hint});}
  actions.push(...disasterReliefActions(g,p,{native:nativeRoutes&&!p.manual}));
  for(const agenda of g.diplomacy?.agendas||[])if(agenda.status==='voting'&&gameTime(g)<agenda.endsAt&&p.id!==agenda.attacker&&p.id!==agenda.defender&&!agenda.votes[p.id]&&p.met.includes(agenda.attacker)&&p.met.includes(agenda.defender))for(const choice of ['observe',...(p.gold>=30&&g.players[agenda.defender].alive?['aid']:[]),...(p.relations[agenda.attacker]?.status==='peace'&&truceRemaining(g,p.id,agenda.attacker)===0&&!isFriend(g,p.id,agenda.attacker)?['join']:[])])actions.push({type:'voteAid',agenda:agenda.id,choice,hint:aidAssessment(g,p,agenda)});
  if(p.manual&&onlyUnit===undefined){
    for(const c of own)for(const focus of ['auto',...Object.keys(CITY_WORK_FOCUS)])if(focus!==(c.workFocus||'auto'))actions.push({type:'setCityWorkFocus',city:c.id,focus});
    for(const c of own)for(const t of tilesInRange(g.map,tileOf(g,c),3))if(canBuyTile(g,p,c,t)){const goldCost=tilePurchaseCost(g,p,c,t);if(p.gold>=goldCost)actions.push({type:'buyTile',city:c.id,tile:t.id,hint:{goldCost}});}
  }
  for(const u of units.filter(u=>u.greatPerson)){const goals=heritageDestinations(g,p,u),guide=goals.length?routeGuidance(g,p,u,goals,{explore:false}):null;for(const action of actions.filter(a=>a.type==='move'&&a.unit===u.id)){action.hint??={};action.hint.greatPersonProgress=guide?.progress(u.tile,action.tile)||0;}}
  const submergedWorkers=new Set(units.filter(unit=>coastalWorkBlocked(g,tileOf(g,unit))).map(unit=>unit.id));
  const weatherExposure=new Map(units.map(unit=>[unit.id,climateDanger(g,p,tileOf(g,unit))]));
  for(const action of actions){const current=weatherExposure.get(action.unit)||0,travel=['move','separate','jump','rebase'].includes(action.type)&&g.map.tiles[action.tile],destination=travel?climateDanger(g,p,travel):0;if(!current&&!destination)continue;action.hint??={};action.hint.currentHazardDamage=current;action.hint.currentIncomingDamage=(action.hint.currentIncomingDamage||0)+current;if(travel){action.hint.hazardDamage=destination;action.hint.incomingDamage=(action.hint.incomingDamage||0)+destination;}}
  if(g.settings.fieldLogistics===1&&(p.techs.includes('apprenticeship')||units.some(u=>UNITS[u.type].engineer)))
    engineerPlan(g,p,{units,own,actions,enemies,enemyCities,finance,network:supplyFor(g,p)});
  const quests=cityStateQuestHints(g,p);
  const campGuards=quests.camps.size?new Map(g.units.filter(u=>u.owner===-1&&!u.mutiny&&quests.camps.has(u.tile)).map(u=>[u.id,quests.camps.get(u.tile)])):null;
  if(quests.production.size||campGuards?.size||quests.markets.size||quests.actions.size)for(const action of actions){
    const bonus=action.type==='produce'?quests.production.get(baseItem(action.item)):action.type==='attack'?campGuards?.get(action.targetUnit):
      action.type==='trade'?quests.markets.get(action.targetCity):quests.actions.get(action.type);
    if(bonus)action.hint={...action.hint,cityStateQuest:bonus};
  }
  // Only the map requests these. Ordinary attacks and AI orders never imply a declaration.
  if(includeNeutralAttacks&&p.manual&&pathsForUnit!==undefined){
    const u=units.find(v=>v.id===pathsForUnit);
    if(u&&!u.activity&&!attackAvailability(g,p,u)&&(u.cooldownUntil||0)<=gameTime(g)){
      const declarations=openingDeclarations(actions);
      for(const target of g.units){
        if(!visible.has(target.tile)||!declarations.has(target.owner))continue;
        const command={type:'attack',unit:u.id,targetUnit:target.id,declareAgainst:target.owner,tile:target.tile};
        const projected=openingPosition(g,p,u,target,declarations.get(target.owner));
        if(projected)actions.push({...command,hint:combatEstimate(projected,projected.players[p.id],u,command)});
      }
    }
  }
  return actions.filter(action=>(onlyUnit===undefined||action.unit===onlyUnit)&&(!submergedWorkers.has(action.unit)||!['repair','improve','chop','plantForest','clearMarsh'].includes(action.type)));
}

export function moveFailureReason(g,p,u,tileId){return diagnoseMoveFailure(g,p,u,tileId);}
function diagnoseMoveFailure(g,p,u,tileId){
  if(!Number.isInteger(tileId)||!g.map.tiles[tileId])return '目的地不可到达。目标地块无效。';
  if(!p.explored.includes(tileId))return '目的地不可到达。目标地块尚未探索。';
  const to=g.map.tiles[tileId],from=tileOf(g,u),d=dist(from,to,g.map),partner=linkedPartner(g,u),occupant=g.units.find(x=>x.id!==u.id&&x.id!==partner?.id&&x.tile===to.id&&x.hp>0&&!cityAircraft(to,x)&&!canShareUnitTile(u,x));
  if(partner?.tile===u.tile&&(partner.activity||partner.acted||partner.moves<=0))return `目的地不可到达。编队伙伴（#${partner.id}）本回合已行动或移动力耗尽，编队无法移动。`;
  if(d>1&&occupant&&!canCaptureCivilian(g,u,occupant))return occupant.owner===u.owner?`目的地不可到达。目标地块已有己方单位（#${occupant.id}）。`:`目的地不可到达。目标地块被其他单位（#${occupant.id}）占据。`;
  if(d>1){
    if(to.terrain==='mountain')return '目的地不可到达。目标为不可通行山脉。';
    if(!canEnterTerritory(g,u,to))return '目的地不可到达。未开放边境或无法进入该领地。';
    const limit=Math.min(movementAllowance(g,u),partner?.tile===u.tile?movementAllowance(g,partner):Infinity);
    if(d>limit)return '目的地不可到达。超出单回合移动范围（若需跨回合行军，请使用 route 命令或 game_preview(kind:"route")）。';
    return '目的地不可到达。当前通路受阻或剩余移动力不足。';
  }
  if(movementBlocked(g,u))return '目的地不可到达。单位受敌方控制区阻滞。';
  if(to.terrain==='mountain')return '目的地不可到达。山脉不可通行。';
  if(!canEnterTerritory(g,u,to))return '目的地不可到达。目标领地未开放边境。';
  const spec=UNITS[u.type];
  if(spec.domain==='sea'&&!navalTile(g,to))return '目的地不可到达。海军单位无法驶入内陆。';
  if(spec.domain==='sea'&&distance(g,from,to)===1&&!navalStepAllowed(g,from,to))return '目的地不可到达。船只需要从运河的入口通行。';
  if(spec.domain!=='sea'&&isWater(to)&&!(to.district?.item==='golden_gate'&&!to.pillaged)&&!canEmbark(p,u.type,g))return civ6Rules(g)?(baseItem(u.type)==='builder'?'目的地不可到达。建造者登船需要航海术。':'目的地不可到达。陆地单位登船需要造船科技。'):'目的地不可到达。尚未解锁下水登船科技。';
  if(to.terrain==='ocean'&&!has(p,oceanTech(g)))return '目的地不可到达。进入远洋需要'+TECHS[oceanTech(g)].name+'科技。';
  const blocker=occupant;
  if(blocker)return blocker.owner===u.owner?`目的地不可到达。目标地块已有己方单位（#${blocker.id}）。`:`目的地不可到达。目标地块被其他单位（#${blocker.id}）占据。`;
  if(u.moves<movementCost(g,p,u,from,to))return '目的地不可到达。剩余移动力不足以进入该地块（地形或渡河消耗较高）。';
  return '目的地不可到达。';
}
export function applyAction(g,p,action,{presentation=true,nuclearReserved=false}={}){migrateLegacyAges(g);
  if(action?.type==='separate')action={...action,type:'move',detach:true};
  if(action?.type==='move'&&action.detach&&!p.visible.includes(action.tile))throw Error('编队分离须选择当前可见的目的地。');
  const builderWork=presentation&&['buildRoad','buildFort','repair','buildDepot','buildRailroad','buildTunnel',
    'pillage','plunderTrade','destroyRoad','destroyFort','trainVeteran'].includes(action?.type);
  const stateTarget=action?.type==='attackCityState'?g.cityStates?.states.find(s=>s.id===action.state):null;
  const relevant=builderWork||!!stateTarget||['activateGreatPerson','excavate','establishPark','concert','theologicalDuel','religiousHeal','report','move','attack','cityAttack','found','improve','chop','plantForest','clearMarsh','harvestResource','removeImprovement','fortify','upgrade','spread','heal'].includes(action?.type);
  const moveActor=action?.type==='move'?g.units.find(u=>u.id===action.unit):null,movePartner=moveActor&&!action.detach?linkedPartner(g,moveActor):null;
  const combat=['attack','cityAttack','theologicalDuel'].includes(action?.type),references=new Map(relevant?g.units.filter(u=>combat||u.id===action?.unit||movePartner&&u.id===movePartner.id||action.type==='move'&&g.map.tiles[action.tile]?.cityId!=null&&u.tile===action.tile).map(u=>[u.id,u]):[]),before=[...references.values()].map(u=>({...u})),actor=before.find(u=>u.id===action?.unit),partnerBefore=movePartner?before.find(u=>u.id===movePartner.id):null,target=before.find(u=>u.id===action?.targetUnit)||g.cities.filter(c=>c.id===action?.targetCity).map(c=>({...c}))[0];
  const move=action?.type==='move'&&actor?reachable(g,p,actor,true,!action.detach).find(move=>move.tile===action.tile):undefined,path=move?.path;
  const result=applyActionInternal(g,p,action,move,{nuclearReserved});
  reconcileIdleTraders(g);
  clearBrokenLinks(g);
  if(evacuateGreatPeople(g))refreshVisibility(g);clearBrokenLinks(g);reconcileHeritagePolicies(g);if(!relevant)return result;
  const after=new Map(g.units.filter(u=>references.has(u.id)).map(u=>[u.id,u]));
  if(stateTarget&&actor&&presentation){
    visual(g,'attack',actor,{target:{id:cityStateOwner(stateTarget.id),type:'city',owner:cityStateOwner(stateTarget.id),tile:stateTarget.tile}});
  }else if(['attack','cityAttack','theologicalDuel'].includes(action.type)){
    const source=actor||{...g.cities.find(c=>c.id===action.city),type:'city'};
    if(target&&presentation)visual(g,'attack',source,{target:{...target}});
    for(const old of before){const next=after.get(old.id),damaged=next||references.get(old.id);if(damaged.hp<old.hp)visual(g,'hurt',damaged,{damage:old.hp-damaged.hp});if(!next)visual(g,'death',old);}
  }else if(actor){
    const next=after.get(actor.id);
    if(presentation){if(action.type==='move'&&next&&actor.returnSequence===next.returnSequence){
      visual(g,'move',next,{from:actor.tile,path});
      const partnerAfter=partnerBefore?after.get(partnerBefore.id):null;
      if(partnerAfter&&partnerAfter.tile!==partnerBefore.tile&&partnerBefore.returnSequence===partnerAfter.returnSequence)visual(g,'move',partnerAfter,{from:partnerBefore.tile,path,linkedWith:next.id});
    }else visual(g,'work',next||actor,{action:action.type,retired:!next,...(action.type==='heal'?{target:{...g.units.find(u=>u.id===action.targetUnit)},duration:2}:{})});}
  }
  return result;
}
// Track signed longitude per ship. Reversing direction cancels progress; relocations start a new log.
function recordVoyage(g,p,u,dest){
  if(!g.map.wrapX||g.firstVoyage||p.id<0||UNITS[u.type]?.domain!=='sea')return;
  const from=g.map.tiles[u.tile],to=g.map.tiles[dest],width=g.map.width;
  const dx=to.col-from.col,delta=dx-Math.round(dx/width)*width;
  const previous=u.voyage?.tile===u.tile&&u.voyage?.owner===p.id&&Number.isSafeInteger(u.voyage.delta)?u.voyage.delta:0;
  u.voyage={tile:dest,owner:p.id,delta:previous+delta};
  if(Math.abs(u.voyage.delta)<width)return;
  g.firstVoyage=true;
  ageExploration(g,p,'voyage');
  event(g,'exploration',p.short+' 的'+UNITS[u.type].name+'首次完成环球航行。',p.id,dest);
}
function applyActionInternal(g,p,action,plannedMove,{nuclearReserved=false}={}){
  if(!p.alive||g.winner)throw new Error('本局已结束或文明已覆灭。');
  if(!action||typeof action!=='object'||typeof action.type!=='string')throw new Error('行动格式无效。');
  const heritageContext={addUnit,deckAvailable,airportSpace,event,boost,inspire,updateFollowers,refreshVisibility,expandLavra};
  if(['keepCity','razeCity','liberateCity'].includes(action.type))return resolveCityDisposition(g,p,action);
  if(action.type==='governCity')return governCity(g,p,action);
  if(action.type==='ageBonus')return chooseAgeBonus(g,p,action.items,{boost,addUnit,unitDeployment,allowBorderExit});
  if(action.type==='recruitGreatPerson'||action.type==='patronizeGreatPerson'){
    const result=recruitGreatPerson(g,p,action.item,action.type==='recruitGreatPerson'?null:action.currency,heritageContext);
    creditCityStateQuest(g,p,{kind:'greatPerson'},event);
    return result;
  }
  if(action.type==='passGreatPerson')return passGreatPerson(g,p,action.item);
  if(action.type==='repairWonder')return repairWonder(g,p,action);
  if(action.type==='moveGreatWork')return moveGreatWork(g,p,action.work,action.slot);
  if(action.type==='activateGreatPerson'){const unit=g.units.find(v=>v.id===action.unit),key=unit?.greatPerson,result=activateGreatPerson(g,p,action,heritageContext),person=GREAT_PEOPLE.find(v=>v.key===key);if(['artist','writer','musician'].includes(person?.classKey))ageRecord(g,p,['artist'],'artist:'+key);if(person?.epoch)registerLegacy(g,p,'gp:'+key,epochCtx,person.name);epochEvent(g,p,'greatPerson',{item:person?.classKey,unit},epochCtx);return result;}
  const {type,item}=action,u=g.units.find(x=>x.id===action.unit&&x.owner===p.id),c=g.cities.find(x=>x.id===action.city&&x.owner===p.id);
  if(u?.type==='trader'&&!['trade','relocateTrader'].includes(type))throw Error('商人只能更换驻地或建立商路。');
  const checkUnit=()=>{
    if(!u)throw new Error('单位不存在或已阵亡。');
    if(u.hp<=0)throw new Error('此单位已阵亡。');
    if(u.acted)throw new Error('此单位本回合已行动。');
    if(u.moves<=0)throw new Error('此单位本回合移动力已耗尽。');
    if(UNITS[u.type].civilian&&movementBlocked(g,u))throw new Error('此平民单位本回合受敌方控制区阻滞，无法行动。');
    if(g.realtime&&(u.cooldownUntil||0)>gameTime(g))throw new Error(`此单位仍在冷却中，剩余 ${Math.ceil(u.cooldownUntil-gameTime(g))} 秒。`);
  };
  const checkCity=()=>{if(!c)throw new Error('城市不属于此玩家。');};
  if(type==='cancelPatrol'){if(!u)throw Error('战斗机不存在。');delete u.airPatrolCity;return;}
  if(type==='patrol'){checkUnit();if(!patrolTargets(g,p,u).some(city=>city.id===action.targetCity))throw Error('城市不在战斗机巡逻范围内。');const city=g.cities.find(c=>c.id===action.targetCity);if(!flightAllowed(g,p,u,tileOf(g,city)))throw Error('巡逻路线经过未开放领空。');u.airPatrolCity=action.targetCity;return;}
  if(type==='nuke'){
    const carrier=u||c,device=action.item===undefined?'atomicbomb':action.item;if(u)checkUnit();else checkCity();
    if(!NUCLEAR_DEVICES.includes(device))throw Error('无效的弹种。');
    if(nuclearReserved){const origin=nuclearOrigin(g,carrier),range=nuclearRange(u?.type||'missilesilo'),target=g.map.tiles[action.tile];if(origin==null||!range||!target||distance(g,g.map.tiles[origin],target)>range||(carrier.attackUntil||0)>gameTime(g))throw Error('核弹载具或固定目标坐标无效。');}
    else if(!nuclearTargets(g,p,carrier,{item:device}).some(t=>t.tile===action.tile))throw Error('核弹库存、载具或目标无效。');
    if(u&&UNITS[u.type].domain==='air'&&!flightAllowed(g,p,u,g.map.tiles[action.tile]))throw Error('飞行路线经过未开放领空。');
    const footprint=new Set(nuclearFootprint(g,action.tile,device));if([...g.cities,...g.units.filter(unit=>UNITS[unit.type].domain!=='air'&&!protectedEnvoy(unit)),...g.map.tiles.filter(t=>t.improvement||t.district||t.fort).map(t=>({owner:t.owner,tile:t.id}))].some(entity=>footprint.has(entity.tile)&&entity.owner>=0&&entity.owner!==p.id&&!atWar(g,p.id,entity.owner)))throw Error('核打击范围涉及未交战国家。');
    if(!nuclearReserved)p[nuclearKey(device)]=nuclearStock(p,device)-1;
    resolveNuclear(g,p,carrier,action.tile,device);if(u){u.moves=0;u.acted=true;}else c.attacked=true;carrier.attackUntil=gameTime(g)+20;return;
  }
  if(type==='linkUnits'){checkUnit();const v=g.units.find(v=>v.id===action.targetUnit);if(!canLinkUnits(g,u,v))throw Error(v?linkFailureReason(g,u,v):'编队伙伴已不存在。');u.linkedUnit=v.id;v.linkedUnit=u.id;return;}
  if(type==='unlinkUnits'){checkUnit();const v=linkedPartner(g,u);if(!v||v.activity||receivingTreatment(g,v))throw Error('编队伙伴暂时无法解除链接。');delete u.linkedUnit;delete v.linkedUnit;return;}
  if(type==='swap'){checkUnit();const v=g.units.find(x=>x.id===action.targetUnit&&x.owner===p.id);if(!canSwapUnits(g,p,u,v))throw Error('这两个相邻己方单位当前无法互换位置。');const fromU=u.tile,fromV=v.tile;u.tile=fromV;v.tile=fromU;u.moves=Math.max(0,u.moves-1);v.moves=Math.max(0,v.moves-1);u.acted=u.moves<=0;v.acted=v.moves<=0;u.fortified=false;v.fortified=false;delete u.moveOrder;delete v.moveOrder;delete u.stance;delete v.stance;visual(g,'move',u,{from:fromU,path:[fromU,fromV]});visual(g,'move',v,{from:fromV,path:[fromV,fromU],linkedWith:u.id});refreshVisibility(g);return;}
  if(type==='fortRelief'){
    checkUnit();
    const route=fortReliefTargets(g,p,u,true).find(x=>x.targetUnit===action.targetUnit);
    if(!route)throw Error('当前无法换防，请检查堡垒冷却、道路与双方部队状态。');
    const v=g.units.find(x=>x.id===route.targetUnit),start=tileOf(g,u),path=route.hint.path;
    const realtime=g.realtime&&!g.turnOrder&&g.settings.playMode!=='turns';
    // The cooldown belongs to this site, even after a repair or rebuild.
    start.fortRelief=realtime?{reliefUntilTime:gameTime(g)+FORT_RELIEF.seconds}:{reliefUntilTurn:g.turn+FORT_RELIEF.turns};
    u.tile=v.tile;v.tile=start.id;
    for(const actor of [u,v]){
      actor.moves=0;actor.acted=true;actor.fortified=false;
      if(realtime)actor.cooldownUntil=gameTime(g)+unitCooldown(actor.type,type);
    }
    visual(g,'move',u,{from:start.id,path});
    visual(g,'move',v,{from:u.tile,path:[...path].reverse(),linkedWith:u.id});
    refreshVisibility(g);return;
  }
  if(type==='mergeCorps'){
    checkUnit();const v=g.units.find(x=>x.id===action.targetUnit&&x.owner===p.id);
    if(!canMergeCorps(g,p,u,v))throw Error('这两个相邻同类部队当前无法整编为军团/军队。');
    const nextTier=(u.formation==='corps'||v.formation==='corps')?'army':'corps',maxHp=maxUnitHp(u.type);
    ageRecord(g,p,['formation'],'formation:'+u.id+':'+nextTier);
    u.formation=nextTier;u.level=Math.max(u.level||0,v.level||0);u.xp=Math.max(u.xp||0,v.xp||0);
    // Preserve the existing unit's training order; fill only the actual slots after consolidation.
    const {kept,omitted}=mergedTraining(u,v);
    if(u.veteranTraits!==undefined||kept.length)u.veteranTraits=kept;
    u.hp=Math.min(maxHp,Math.max(u.hp,v.hp,Math.round((u.hp+v.hp)*.65)));u.training=Math.max(u.training||0,v.training||0);
    u.moves=0;u.acted=true;u.fortified=false;delete u.moveOrder;
    if(UNITS[v.type].airCapacity)for(const plane of deckAircraft(g,v)){plane.carrierId=u.id;plane.tile=u.tile;}
    g.units=g.units.filter(x=>x.id!==v.id);
    const label=UNITS[u.type].domain==='sea'?(nextTier==='army'?'无敌舰队':'舰队'):(nextTier==='army'?'军队':'军团');
    event(g,'military',`${p.short} 将两支 ${UNITS[u.type].name} 整编为${label}（战斗力 +${nextTier==='army'?17:10}）。${omitted?`专长名额已满，${omitted} 项专长未继承。`:''}`,p.id,u.tile);
    refreshVisibility(g);return;
  }
  if(type==='buyTile'){
    checkCity();
    const t=Number.isInteger(action.tile)&&g.map.tiles[action.tile];
    if(!t||!visibleSet(p).has(t.id))throw Error('地块报价已变化，请重新选择。');
    const quote=purchaseQuote(g,p,c,t);
    if(!quote||quote.via!==undefined&&action.via===undefined)throw Error('此地块不可购入（需为城市 3 格内、与本城领土相邻的无主地块）。');
    const {cost,via}=quote;
    if(action.via!==via||((via!==undefined||action.expectedCost!==undefined)&&action.expectedCost!==cost))throw Error('地块报价已变化，请重新选择。');
    if(p.gold<cost)throw Error('金币不足：购入此地块需要 '+cost+' 金币。');
    p.gold-=cost;
    if(via!==undefined)claimCityTile(g,g.map.tiles[via],c);
    claimCityTile(g,t,c);refreshVisibility(g);
    event(g,'city',`${p.short} 花费 ${cost} 金币为 ${c.name} 购入新领土。`,p.id,t.id);return;
  }
  if(['buildFort','buildRoad','buildDepot','buildRailroad','buildTunnel','repair','pillage','destroyRoad','destroyFort'].includes(type)){checkUnit();if(tileOf(g,u).naturalWonder)throw Error('自然奇观不能开发或破坏。');if(type==='repair'&&coastalWorkBlocked(g,tileOf(g,u)))throw Error('需要防洪屏障才能修复受淹地块。');applyFieldAction(g,p,u,type,event);refreshVisibility(g);return;}
  if(type==='setSpecialists'){setSpecialists(g,p,action);return;}
  if(type==='setCityWorkTile'){
    checkCity();const t=g.map.tiles[action.tile],mode=action.mode;
    if(!Number.isInteger(action.tile)||!['lock','unlock','swap'].includes(mode))throw Error('工作地块指令无效。');
    if(mode==='unlock'){
      if(!(c.workLocks||[]).includes(action.tile))return;
      c.workLocks=c.workLocks.filter(id=>id!==action.tile);if(!c.workLocks.length)delete c.workLocks;
    }else{
      if(!workableCitizenTile(g,c,t))throw Error('只能调整本国、城市三格内的可工作地块。');
      const prior=t.territoryCity===c.id?null:g.cities.find(o=>o.id===t.territoryCity&&o.owner===p.id);
      if(mode==='lock'&&t.territoryCity!==c.id)throw Error('该地块尚未划给本城。');
      if(mode==='swap'){
        if(!prior||t.fort||g.cities.some(o=>o.production?.tile===t.id||o.productionQueue?.items?.some(v=>v.tile===t.id)))throw Error('当前地块不能在城市间换归。');
        t.territoryCity=c.id;t.workCityPinned=true;
        if(prior.workLocks){prior.workLocks=prior.workLocks.filter(id=>id!==t.id);if(!prior.workLocks.length)delete prior.workLocks;}
        if(prior.worked)prior.worked=prior.worked.filter(id=>id!==t.id);
        delete prior.loyaltyStatus;
      }else{
        const locks=cityTileLocks(g,c);if(locks.includes(t.id))return;
        if(locks.length>=c.population)throw Error('锁定数已达可工作人口。');
        c.workLocks=[...locks,t.id];
      }
    }
    delete c.loyaltyStatus;p.planRevision++;return;
  }
  if(type==='setCityWorkFocus'){
    checkCity();const {focus}=action;
    if(focus!=='auto'&&!validWorkFocus(focus))throw Error('市民侧重无效。');
    if(focus===(c.workFocus||'auto'))return;
    if(focus==='auto')delete c.workFocus;
    else if(typeof focus==='string')c.workFocus=focus;
    else {
      const keys=Object.keys(CITY_WORK_FOCUS).filter(k=>Object.hasOwn(focus,k));
      c.workFocus=keys.length===1&&focus[keys[0]]===1?keys[0]:Object.fromEntries(keys.map(k=>[k,focus[k]]));
    }
    delete c.loyaltyStatus;p.planRevision++;
    return;
  }
  if(type==='plunderTrade'){checkUnit();plunderTrade(g,p,action,event);return;}
  if(applyGovernorAction(g,p,action,event)||applySpyAction(g,p,action,event)||applyCyberAction(g,p,action,event)){refreshVisibility(g);return;}
  if(applyCityStateAction(g,p,action,{addUnit,deploymentFree,event,damage,heritageDamage,gainExperience,unitCombatProfile,annex:s=>annexCityState(g,p,s),liberate:s=>liberateCityState(g,p,s)})){refreshVisibility(g);return;}
  if(applyCourtAction(g,p,action,{emit:event,beginWar,allowBorderExit})){refreshVisibility(g);return;}
  if(type==='recallEnvoy'){if(!u||u.type!=='envoy')throw new Error('来使不存在。');for(const offer of g.diplomacy.proposals)if(offer.envoy===u.id&&offer.status==='pending'){offer.status='expired';offer.reason='recalled';}g.units=g.units.filter(x=>x!==u);p.planRevision++;refreshVisibility(g);event(g,'diplomacy',p.short+' 撤回了和谈使团。',p.id);return;}
  if(type==='sendEnvoy'||type==='peace'){if(type==='peace'&&action.enemy!==undefined)throw Error('求援必须使用派遣来使行动。');if(type==='peace'&&peaceRemaining(g,p.id,action.player)>0)throw new Error('战争尚未满八个经济周期。');sendEnvoy(g,p,action.player,addUnit,event,action.terms,action.enemy);refreshVisibility(g);return;}
  if(type==='acceptDiplomacy'||type==='rejectDiplomacy'){answerProposal(g,p,action.proposal,type==='acceptDiplomacy',event);refreshVisibility(g);return;}
  if(applyDisasterRelief(g,p,action,event))return;
  if(type==='voteAid'){voteAid(g,p,action.agenda,action.choice,event);return;}
  if(type==='endAlliance'){const r=p.relations[action.player],other=g.players[action.player];if(!r||r.status!=='alliance')throw new Error('双方没有联盟。');
    if(r.alliancePoints>=30)p.relations[other.id].betrayalUntil=g.turn+30;
    for(const [a,b]of [[p,other],[other,p]]){Object.assign(a.relations[b.id],{status:'peace',openBorders:a.relations[b.id].tradeBorderUntil>gameTime(g),since:g.turn,truceUntil:Math.max(a.relations[b.id].truceUntil||0,b.relations[a.id].truceUntil||0,gameTime(g)+WAR_RULES.allianceBreakSeconds)});a.planRevision++;if(!a.relations[b.id].openBorders)allowBorderExit(g,a.id,b.id);}other.relations[p.id].allianceEndedBy=p.id;other.relations[p.id].grievances=Math.min(200,other.relations[p.id].grievances+15);event(g,'diplomacy',p.short+' 解除与 '+other.short+' 的联盟，双方进入 80 秒停战保护。',null);return;}
  if(type==='closeBorders'){
    const other=g.players[action.player],own=p.relations[action.player],visitor=other?.relations[p.id];
    if(own?.status!=='peace'||!visitor?.openBorders)throw Error('没有可撤销的开放边界协议。');
    // A bilateral treaty closes both directions. Independent one-way grants do not.
    if(visitor.tradeBorderUntil===undefined&&own.tradeBorderUntil===undefined){own.openBorders=false;allowBorderExit(g,p.id,other.id);}
    visitor.openBorders=false;delete visitor.tradeBorderUntil;allowBorderExit(g,other.id,p.id);
    p.planRevision++;other.planRevision++;return;
  }
  if(type==='leaderAbility'){
    const time=gameTime(g);if((p.leaderAbility?.readyAt||0)>time)throw new Error('领袖技能仍在冷却。');
    const leader=leaderFor(p);
    // Realtime refreshes allowances each tick. Turn play stores the remainder,
    // so grant only the change and never re-open an already spent action.
    const movement=g.settings.playMode==='turns'&&(leader.effects.landMove||leader.effects.cavalryMove||leader.effects.navalMove)
      ?g.units.filter(u=>u.owner===p.id&&u.hp>0&&!u.acted&&!u.activity&&u.moves>0).map(u=>[u,movementAllowance(g,u)]):[];
    p.leaderAbility={activeUntil:time+(leader.duration||40),readyAt:time+(leader.cooldown||120)};
    for(const [u,before]of movement)u.moves+=Math.max(0,movementAllowance(g,u)-before);
    const instant=leader.active?.instant;leaderInstant(g,p,instant,cityYields,orderCost);
    event(g,'leader',`${p.short} 的 ${leaderFor(p).name} 发动了「${leaderFor(p).skill}」。`,p.id);return;
  }
  if(type==='research'||type==='civic'){
    const catalog=type==='research'?TECHS:CIVICS,done=type==='research'?p.techs:p.civics,queueKey=RESEARCH_QUEUES[type],ready=k=>catalog[k].requires.every(r=>has(p,r));
    if(!catalog[item]||done.includes(item))throw new Error('研究项目尚未解锁。');
    if(ready(item)){p[type]=item;delete p[queueKey];return;}
    // Civ6-style path: a locked target queues its unfinished prerequisites; the current item is kept when it is on the way.
    const path=researchPath(catalog,done,item),first=path.find(ready);
    if(!first||path.some(k=>catalog[k].requires.some(r=>!catalog[r]&&!has(p,r))))throw new Error('研究项目尚未解锁。');
    const head=p[type]&&path.includes(p[type])?p[type]:first;p[type]=head;p[queueKey]=path.filter(k=>k!==head);return;
  }
  if(type==='dequeue'){checkCity();const items=c.productionQueue?.owner===p.id?c.productionQueue.items.slice():[];if(!Number.isInteger(action.index)||action.index<0||action.index>=items.length)throw Error('生产队列中没有这一项。');items.splice(action.index,1);if(items.length)c.productionQueue={owner:p.id,items};else delete c.productionQueue;return;}
  if(type==='government'||type==='policies'){changePolitics(g,p,action,event);if(action.items)p.politics.suspendedCards=[];return;}
  if(type==='voteCongress'){castCongressVote(g,p,action);return;}
  if(['excavate','establishPark','concert','theologicalDuel','religiousHeal','report'].includes(type)){checkUnit();applyCivilianMission(g,p,action,{buildable,completeProduction,event});cleanUnits(g);refreshVisibility(g);return;}
  if(type==='produce'||type==='purchase'){
    if(action.repeat!==undefined){
      checkCity();
      if(type!=='produce'||!PROJECTS[item]?.repeatable||typeof action.repeat!=='boolean'||action.queue===true||action.tile!=null||action.fortress!==undefined||action.clearResource!==undefined)throw Error('这项指令不支持重复项目。');
      if(!action.repeat){
        if(c.production?.item!==item)throw Error('该项目不再是当前生产。');
        delete c.production.repeat;return;
      }
    }
    if(item==='trader'&&action.queue&&traderSlotsUsed(g,p)>=tradeCapacity(g,p))throw Error('商人名额已满。');
    checkCity();if(!buildable(g,p,c,item,action.tile)){
      if(item===WALL_REPAIR)throw Error(wallRepairStatus(g,c)?.reason||'本城无需修复外防或指令无效。');
      const launch=PROJECTS[item]?.stage&&spaceReservation(g,p,c,item);
      if(launch)throw Error('本国的「'+launch.name+'」已预留此航天阶段（在建或已排队）。');
      const holder=rivalCityReservation(g,p,c,item);
      if(holder)throw Error(`本国的「${holder.name}」已预留此奇观（在建或已排队）。`);
      const spec=PRODUCTION[item],reason=spec?.tech&&!has(p,spec.tech)?'需要科技：'+TECHS[spec.tech].name:spec?.civic&&!has(p,spec.civic)?'需要市政：'+CIVICS[spec.civic].name:spec?.building&&!hasBuilding(c,spec.building)?'需要前置建筑：'+(BUILDINGS[spec.building]?.name||spec.building):stockShortfall(g,p,item,c)||climateBuildReason(g,p,c,item)||waterworkReason(g,p,c,item,g.map.tiles[action.tile],true)||'请重新查询该城市的可生产项目与合法选址。';
      throw new Error('此城市无法生产该项目。'+reason);
    }
    if(action.fortress!==undefined&&(!Number.isInteger(action.fortress)||!operationalFortress(g,c,action.fortress)||!UNITS[item]||UNITS[item].civilian||(UNITS[item].domain||'land')!=='land'))throw Error('堡垒只能使用所属城市的队列训练陆军，且必须完好并属于本国。');
    const same=c.production?.item===item&&c.production.tile===(action.tile??null);
    const isSite=['district','wonder'].includes(PRODUCTION[item].kind);
    if(type==='produce'&&isSite&&!same&&!siteConsentValid(p,g.map.tiles[action.tile],action.clearResource)){
      const deposit=removableSiteResource(p,g.map.tiles[action.tile]);
      throw Error(deposit?'此处将移除'+RESOURCES[deposit].name+'，请重新确认选址。':'地块资源已变化，请重新确认选址。');
    }
    if(action.clearResource!==undefined&&(!isSite||type!=='produce'||same))throw Error('这项生产不需要移除资源。');
    // A consent given for a future queue slot must not silently become immediate destruction
    // if another controller or a production tick just emptied the city.
    if(type==='produce'&&action.queue===true&&action.clearResource&&!c.production)throw Error('城市已空闲；资源尚未移除，请确认立即开工。');
    // Civ6 production queue: queue:true appends behind the current order (up to five); an idle city starts it at once.
    if(type==='produce'&&action.queue===true&&c.production){
      const rival=item==='waterpark'?'entertainment':item==='entertainment'?'waterpark':null;
      if(rival&&(c.production.item===rival||c.productionQueue?.items.some(o=>o.item===rival)))throw Error('水上乐园与娱乐中心不能在同城建造。');
      if(productionQueueConflict(c,item))throw Error('此项目已在建或已加入生产队列，不能重复排队。');
      const items=c.productionQueue?.owner===p.id?c.productionQueue.items.slice():[];if(items.length>=PRODUCTION_QUEUE_LIMIT)throw Error('生产队列已满（最多 '+PRODUCTION_QUEUE_LIMIT+' 项）。');
      if(action.tile!=null&&['district','wonder'].includes(PRODUCTION[item].kind)&&queuedPlotIds(g,p,c).has(action.tile))throw Error(QUEUED_SITE_IN_USE);
      items.push({item,...(waterworkItem(item)?{waterworksRules:WATERWORKS_RULES}:{}),...(action.tile!=null?{tile:action.tile}:{}),...(action.clearResource?{clearResource:action.clearResource}:{}),...(action.fortress!==undefined?{fortress:action.fortress}:{})});c.productionQueue={owner:p.id,items};return;
    }
    if(type==='purchase'){
      if(!UNITS[item]&&!BUILDINGS[item]||BUILDINGS[item]?.kind==='district'||UNITS[item]?.religious||UNITS[item]?.faithOnly)throw new Error('只能用金币购买非宗教单位和普通建筑。');
      if(action.fortress!==undefined)throw Error('金币购买从城市部署。');
      const {cost}=goldPurchaseQuote(g,p,item,c);if(p.gold<cost)throw new Error('金币不足。');const short=stockShortfall(g,p,item,null);if(short)throw new Error(short);
      if(!completeProduction(g,p,c,{item,tile:null,goldPurchase:true}))throw new Error('没有合法部署空间或建造条件已变化，未扣除金币。');
      p.gold-=cost;if(!monumentUnit(p,item))recordPurchaseTempo(g,p,item,'gold');if((BUILDINGS[item]||item==='trader')&&same)advanceCityProduction(g,p,c,c.production.progress);
      refreshVisibility(g);return;
    }
    // Starting a planned district/wonder now consumes that plan, even if a different legal site was chosen.
    if((item===WALL_REPAIR||['district','wonder'].includes(PRODUCTION[item].kind))&&c.productionQueue?.owner===p.id){
      const rest=c.productionQueue.items.filter(next=>next.item!==item);
      if(rest.length!==c.productionQueue.items.length){if(rest.length)c.productionQueue={owner:p.id,items:rest};else delete c.productionQueue;}
    }
    if(same){if(action.repeat===true)c.production.repeat=true;if(action.fortress!==undefined)c.production.fortress=action.fortress;else delete c.production.fortress;return;}
    if(!same){delete g.heritage?.legacyOrders?.[c.id];const tile=action.tile??null;let resumed=0;
      if(isSite)openConstructionSite(g,p,c,item,tile,action.clearResource);
      // Civ6 ruleset: the old item keeps its full progress on the shelf and a shelved item resumes where it stopped.
      if(civ6Rules(g)){if(c.production)shelveProduction(c);resumed=takeShelvedProduction(c,item,tile);}else if(c.production)c.storedProduction+=c.production.progress*.5;
      c.production={item,tile,progress:c.storedProduction+resumed,cost:productionCost(g,item,p,c),...(waterworkItem(item)?{waterworksRules:WATERWORKS_RULES}:{})};c.storedProduction=0;}
    if(action.fortress!==undefined)c.production.fortress=action.fortress;
    if(action.repeat===true)c.production.repeat=true;
    return;
  }
  if(type==='found'){checkUnit();const city=foundCity(g,p,u);refreshVisibility(g);noticeSettlement(g,p,city,event);return;}
  if(type==='move'){
    checkUnit();const move=plannedMove;if(!move)throw new Error(diagnoseMoveFailure(g,p,u,action.tile));const partner=linkedPartner(g,u),escort=partner?.tile===u.tile&&!action.detach;if(action.detach&&(!partner||partner.activity||move.tile===partner.tile))throw Error('编队无法在此处分离。');
    if(escort){if(partner.acted||partner.activity||receivingTreatment(g,partner)||!reachable(g,p,partner,true).some(m=>m.tile===move.tile))throw Error('编队成员尚未就绪。');partner.tile=move.tile;partner.moves=Math.max(0,partner.moves-move.cost);partner.fortified=false;partner.acted=true;}
    const captive=g.units.find(v=>v.tile===move.tile&&canCaptureCivilian(g,u,v));if(captive)captureCivilian(g,p,u,captive);
    const deck=UNITS[u.type].airCapacity?deckAircraft(g,u):[];
    if(UNITS[u.type].airCapacity&&carrierBusy(g,u))throw Error('舰载机正在出击或转场，请等待甲板空闲。');
    recordVoyage(g,p,u,move.tile);
    u.tile=move.tile;if(captive)u.moves=move.cost;for(const plane of deck)plane.tile=u.tile;if(action.detach){delete u.linkedUnit;delete partner.linkedUnit;}if(g.map.tiles[u.tile].owner!==u.borderExitOwner)delete u.borderExitOwner;u.moves-=move.cost;u.fortified=false;u.acted=true;stopInZoc(g,u);if(escort)stopInZoc(g,partner);
    const tile=tileOf(g,u),city=g.cities.find(c=>c.tile===u.tile&&c.owner!==p.id);if(city&&occupyCity(g,p,u,city))u.moves=0;envoyArrival(g,u,event);
    // Only traverse validated waypoints, after resolving hostile occupants.
    if(p.id>=0)for(let i=1;i<move.path.length-1;i++){
      const id=move.path[i];if(g.map.tiles[id].village)visitVillageWithVeterans(g,p,u,id);
    }
    if(tile.ruin&&p.id>=0&&u.type!=='archaeologist'){tile.ruin=false;ageExploration(g,p,'ruin');const reward=Math.floor(gameRandom(g)*3);if(reward===0){p.gold+=45;event(g,'explore',`${p.short} 探索遗迹，获得 45 金币。`,p.id,tile.id);}else if(reward===1){if(p.research)p.researchProgress[p.research]=(p.researchProgress[p.research]||0)+20;else p.scienceBank=(p.scienceBank||0)+20;event(g,'explore',`${p.short} 从遗迹中发现古老知识。`,p.id,tile.id);}else{p.faith+=30;event(g,'explore',`${p.short} 在遗迹中获得 30 信仰。`,p.id,tile.id);}}
    visitVillageWithVeterans(g,p,u);clearEmptyCamps(g,{event});
    refreshVisibility(g);return;
  }
  if(type==='jump'){
    checkUnit();
    const target=jumpTargets(g,p,u).find(t=>t.tile===action.tile);
    if(!target)throw Error(UNITS[u.type].dropRange?'空投起点、移动力或落点不符合要求。':'动力跳跃未解锁、移动力不足或落点不合法。');
    if(UNITS[u.type].dropRange&&!flightAllowed(g,p,u,g.map.tiles[target.tile]))throw Error('空投路线经过未开放领空。');
    const from=u.tile,captive=g.units.find(v=>v.tile===target.tile&&canCaptureCivilian(g,u,v));if(captive)captureCivilian(g,p,u,captive);u.tile=target.tile;u.moves-=2;u.acted=u.moves<=0;u.fortified=false;stopInZoc(g,u);visitVillageWithVeterans(g,p,u);clearEmptyCamps(g,{event});refreshVisibility(g);if(g.map.tiles[u.tile].owner!==u.borderExitOwner)delete u.borderExitOwner;visual(g,'move',u,{from,path:[from,u.tile],jump:true,duration:1.1});return;}
  if(type==='rebase'){checkUnit();const base=rebaseTargets(g,p,u).find(t=>t.tile===action.tile&&t.carrier===action.carrier);if(!base||!flightAllowed(g,p,u,g.map.tiles[action.tile]))throw new Error('基地不可用、机位已满或超出转场距离。');u.tile=action.tile;delete u.carrierId;if(base.carrier!==undefined)u.carrierId=base.carrier;delete u.airPatrolCity;u.acted=true;u.moves=0;u.fortified=false;refreshVisibility(g);return;}
  if(type==='trainVeteran'){checkUnit();const t=tileOf(g,u);if(!canTrainVeteran(g,p,u,item))throw new Error('训练需要可用专长名额、空闲部队及本国领土。');u.veteranTraits=[...(u.veteranTraits||[]),item];u.acted=true;u.moves=0;event(g,'military',`${p.short} 的 ${UNITS[u.type].name} 完成${VETERAN_TRAITS[item].name}。`,p.id,u.tile);return;}
  if(type==='heal'){checkUnit();const target=healingTargets(g,p,u).find(v=>v.targetUnit===action.targetUnit);if(!target)throw new Error('需要相邻、空闲且可接受治疗的己方陆军。');const patient=g.units.find(v=>v.id===target.targetUnit);patient.hp=Math.min(100,patient.hp+target.healing);patient.medicalUntil=gameTime(g)+12;u.supportUntil=gameTime(g)+12;u.acted=true;u.moves=0;event(g,'military',`${UNITS[u.type].name} 为 ${UNITS[patient.type].name} 恢复 ${target.healing} 生命。`,p.id,patient.tile);return;}
  if(type==='fortify'){checkUnit();if(UNITS[u.type].domain==='air'&&!operationalAirBase(g,p,u))throw new Error('需要可用的航空基地维修飞机。');u.fortified=true;u.acted=true;u.moves=0;if(p.ageEffects?.dusk&&tileOf(g,u).owner!==p.id)return;u.hp=Math.min(maxUnitHp(u.type),u.hp+(tileOf(g,u).owner===p.id?18:10)+(!unitTransport(u,tileOf(g,u))&&u.veteranTraits?.includes('medicine')?6:0));return;}
  if(type==='improve'){
    checkUnit();if(coastalWorkBlocked(g,tileOf(g,u)))throw Error('需要防洪屏障才能改良受淹地块。');const tile=tileOf(g,u);if(u.type!=='builder'||u.charges<=0||tile.owner!==p.id||!item||improvementFor(p,tile)!==item&&!patronSiteOptions(g,p,tile).includes(item))throw new Error('无法在此改良地块。请检查资源、地貌与所需科技。');tile.improvement=item;ageRecord(g,p,['improvement',item],`improvement:${tile.id}`);u.charges--;u.acted=true;u.moves=0;
    if(tile.resource==='horses'&&resourceRevealed(tile.resource,p))boost(g,p,'horseback');if(tile.resource==='iron'&&resourceRevealed(tile.resource,p))boost(g,p,'ironwork');
    if(u.charges===0){g.units=g.units.filter(x=>x.id!==u.id);event(g,'build',p.short+' 的建造者次数用尽，已完成任务并退役。',p.id,tile.id);}event(g,'build',`${p.short} 完成了 ${improvementName(tile,item)}。`,p.id,tile.id);return;
  }
  if(type==='removeImprovement'){
    checkUnit();
    validateRemoval(g,p,u,action);
    const t=tileOf(g,u);
    t.improvement=null;t.pillaged=false;
    u.acted=true;u.moves=0;
    refreshVisibility(g);
    event(g,'build',`${p.short} 拆除了${IMPROVEMENTS[item].name}。`,p.id,t.id);
    return;
  }
  if(type==='plantForest'||type==='clearMarsh'){
    checkUnit();
    const quote=validateFeatureOrder(g,p,u,action),tile=tileOf(g,u),plant=type==='plantForest';
    setTerrainFeature(g,tile,plant?'forest':null);
    if(!plant)c.food+=quote.amount;
    u.charges--;u.acted=true;u.moves=0;
    if(!u.charges)g.units=g.units.filter(v=>v.id!==u.id);
    refreshVisibility(g);
    event(g,'build',plant?`${c.name} 完成人工植林。`:`${c.name} 清除沼泽，获得 ${quote.amount} 食物。`,p.id,tile.id);
    return;
  }
  if(type==='harvestResource'){
    checkUnit();
    const quote=harvestOrder(g,p,u);
    if(!quote||action.tile!==quote.tile||action.city!==quote.city||item!==quote.item||action.amount!==quote.amount)
      throw Error('资源或收益已变化，请重新选择。');
    const {amount,hint}=quote,t=tileOf(g,u);
    consumeDeposit(g,t);
    u.charges--;u.acted=true;u.moves=0;
    if(!u.charges)g.units=g.units.filter(v=>v.id!==u.id);
    if(hint.yield==='food')c.food+=amount;
    else if(hint.yield==='gold')p.gold+=amount;
    else if(c.production&&(c.production.item!==WALL_REPAIR||wallRepairStatus(g,c)?.ready)){c.production.progress+=amount;finishCurrentProduction(g,p,c);}
    else c.storedProduction+=amount;
    refreshVisibility(g);
    event(g,'build',`${c.name} 收获${RESOURCES[item].name}，获得 ${amount} ${{food:'食物',production:'生产力',gold:'金币'}[hint.yield]}。`,p.id,t.id);
    return;
  }
  if(type==='chop'){
    checkUnit();if(coastalWorkBlocked(g,tileOf(g,u)))throw Error('需要防洪屏障才能开发受淹地块。');const tile=tileOf(g,u),city=chopCity(g,p,tile);
    if(u.type!=='builder'||u.charges<=0||tile.owner!==p.id||!canChop(p,tile)||!city)throw new Error('此地无法砍伐，或所需科技尚未解锁。森林需要采矿业，雨林需要青铜铸造。');
    const label=tile.plantedForest?'人工林':tile.feature==='forest'?'森林':'雨林',production=chopYield(g,p,tile);recordDeforestation(g,p,tile.feature);clearTerrainFeature(g,tile);u.charges--;u.acted=true;u.moves=0;
    if(production&&city.production&&(city.production.item!==WALL_REPAIR||wallRepairStatus(g,city)?.ready)){city.production.progress+=production;finishCurrentProduction(g,p,city);}
    else city.storedProduction+=production;
    if(u.charges===0)g.units=g.units.filter(x=>x.id!==u.id);refreshVisibility(g);event(g,'build',`${p.short} 清理了${label}，为 ${city.name} 提供 ${production} 生产力。地块尚未建造改良设施。`,p.id,tile.id);return;
  }
  if(type==='upgrade'){
    checkUnit();const op=unitUpgradeOptions(g,p,u).find(o=>o.item===item);if(!op?.available)throw new Error(op?.reasons.join('；')||'不能跳级或跨兵种路线升级。');if(action.expectedCost!==undefined&&action.expectedCost!==op.goldCost)throw Error('升级价格已变化，请重新选择。');p.gold-=op.goldCost;spendStock(g,p,item);
    // Refit carries existing innate traits without opening slots from the replacement model.
    const previousTraits=UNITS[u.type].initialTraits;
    if(u.innateTraits===undefined&&(previousTraits||UNITS[item].initialTraits)){
      u.innateTraits=(previousTraits||[]).filter(trait=>u.veteranTraits?.includes(trait));
    }
    u.type=item;
    const capacity=veteranCapacity(u);
    if(u.veteranTraits?.length>capacity)u.veteranTraits=u.veteranTraits.slice(0,capacity);
    delete u.supplyShortage;
    ageRecord(g,p,['upgrade'],`upgrade:${u.id}:${item}`);u.fortified=false;u.moves=0;u.acted=true;event(g,'military',`${p.short} 的部队升级为 ${UNITS[item].name}（${op.goldCost} 金币）。`,p.id,u.tile);return;
  }
  if(type==='attack'){
    checkUnit();
    if(action.declareAgainst!==undefined)applyAction(g,p,openingDeclaration(g,p,u,action));
    const {target:impactTarget,city,failure}=resolveAttackTarget(g,p,u,action);
    if(failure){const {reason,code}=describeAttackFailure(failure);throw Object.assign(new Error(reason),{code});}
    if(!city&&!atWar(g,p.id,impactTarget.owner)){
      impactTarget.hp=0;u.moves=0;u.acted=true;
      event(g,'congress',`${p.short} 依据宗教公议驱逐了一支传教团。`,p.id,impactTarget.tile,[impactTarget.owner]);
      cleanUnits(g);refreshVisibility(g);return;
    }
    const spec=UNITS[u.type];if(spec.domain==='air'&&!flightAllowed(g,p,u,tileOf(g,impactTarget)))throw Object.assign(new Error('飞行路线经过未开放的中立领空。'),{code:'attack.airspace'});if(spec.domain==='air'&&interceptAir(g,p,u,tileOf(g,impactTarget))){cleanUnits(g);refreshVisibility(g);return;}if(spec.submarine)u.revealedUntil=gameTime(g)+20;const pair=combatStrengths(g,u,impactTarget),ranged=pair.ranged,strength=pair.attack.strength,defense=pair.defense.strength;
    if(!city){const enemy=impactTarget;if(!ranged&&canCaptureCivilian(g,u,enemy)){captureCivilian(g,p,u,enemy);u.moves=0;u.acted=true;refreshVisibility(g);return;}const enemyStart=enemy.tile;const dealt=heritageDamage(g,enemy,damage(g,strength,Math.max(8,defense))*(spec.consumable?1.5:1),u);
      if(!ranged&&enemy.owner!==u.owner&&enemy.tile===enemyStart&&!UNITS[enemy.type].civilian)heritageDamage(g,u,damage(g,defense,strength),enemy);
      if(enemy.hp<=0)recordCombatLoss(g,enemy,u);
      if(u.hp<=0&&!ranged)recordCombatLoss(g,u,enemy);
      gainExperience(g,u,enemy.hp<=0?12:Math.min(6,dealt),{attack:true});
      if(enemy.owner!==u.owner)defenseExperience(g,enemy,dealt,!ranged&&u.hp<=0);
      const enemyInvolved=enemy.owner>=0?[enemy.owner]:null;
      if(enemy.hp<=0){envoyKilled(g,enemy,p.id,event);if(!UNITS[enemy.type].civilian){killEffects(g,p,u,enemy);awardEpochKill(g,p,enemy,u);heritageKillReward(g,p,u,enemy);p.faith+=Math.floor(Math.max(UNITS[enemy.type].strength||0,UNITS[enemy.type].ranged||0)*(pantheonEffect(p).killFaithRatio||0));}if(!ranged&&u.hp>0){const city=g.cities.find(c=>c.tile===enemy.tile&&c.owner!==p.id);if(city)occupyCity(g,p,u,city);else if(Number.isFinite(movementCost(g,p,u,tileOf(g,u),tileOf(g,enemy)))){const captive=g.units.find(v=>v.hp>0&&v.tile===enemy.tile&&canCaptureCivilian(g,u,v));if(captive)captureCivilian(g,p,u,captive);else u.tile=enemy.tile;}}event(g,'battle',`${p.short} 的 ${spec.name} 击败了 ${stateForOwner(g,enemy.owner)?.name||(enemy.owner<0?'蛮族':g.players[enemy.owner].short)} 的 ${UNITS[enemy.type].name}。`,p.id,enemy.tile,enemyInvolved);}else event(g,'battle',`${p.short} 的 ${spec.name} 造成 ${dealt} 点伤害。`,p.id,enemy.tile,enemyInvolved);
      if(!ranged&&u.hp<=0){awardEpochKill(g,g.players[enemy.owner],u,enemy);event(g,'battle',`${p.short} 的 ${spec.name}（#${u.id}）在进攻时被反击击败。`,enemy.owner>=0?enemy.owner:p.id,u.tile,[p.id]);}
    }else {
      const enemy=impactTarget,alreadyBreached=cityEntryOpen(g,u,enemy),context=wallAttackContext(g,u,enemy,ranged);
      const hit=cityAttackDamage(u.type,enemy,damage(g,strength,defense),p,context);
      enemy.walls-=hit.wallDamage;enemy.hp-=hit.cityDamage;let dealt=hit.total;
      if(spec.consumable){
        const secondary=cityAttackDamage(u.type,enemy,Math.round(damage(g,strength,defense)*.5),p,context);
        enemy.walls-=secondary.wallDamage;enemy.hp-=secondary.cityDamage;dealt+=secondary.total;
      }
      cityAttacked(g,p.id,enemy,event);enemy.hp=Math.max(u.owner<0&&enemy.isCapital?1:0,enemy.hp);recordCityHit(g,enemy);if(!ranged&&!alreadyBreached)heritageDamage(g,u,damage(g,defense,strength),enemy);if(u.hp>0&&dealt>1)gainExperience(g,u,8,{attack:true});
      if(dealt>0&&(enemy.isCapital||g.players[enemy.owner]?.capital===enemy.id))recordBattlefield(g,'capital',enemy.tile,[p.id,enemy.owner]);
      if(u.hp<=0&&!ranged)recordCombatLoss(g,u,enemy);
      if((ranged||distance(g,tileOf(g,u),tileOf(g,enemy))>1||!occupyCity(g,p,u,enemy)))event(g,'battle',`${p.short} 攻击 ${enemy.name}，造成 ${dealt} 点城市伤害。`,p.id,enemy.tile,enemy.owner>=0?[enemy.owner]:null);
      if(!ranged&&u.hp<=0){awardEpochKill(g,g.players[enemy.owner],u);event(g,'battle',`${p.short} 的 ${spec.name}（#${u.id}）在攻打 ${enemy.name} 时被城防反击击败。`,enemy.owner,u.tile,[p.id]);}
    }
    if(spec.consumable){u.hp=0;event(g,'battle','无人机投弹后自爆，造成二次伤害。',p.id,impactTarget.tile);}u.moves=0;u.acted=true;u.fortified=false;cleanUnits(g,p.id);if(u.hp>0)visitVillageWithVeterans(g,p,u);refreshVisibility(g);return;
  }
  if(type==='cityAttack'){
    checkCity();const enemy=g.units.find(e=>e.id===action.targetUnit);if(!canCityAttackUnit(g,p,c,enemy))throw new Error('城市无法攻击此目标。');
    const dealt=heritageDamage(g,enemy,damage(g,...cityFireStrengths(g,p,c,enemy)),c);defenseExperience(g,enemy,dealt);c.attacked=true;if(enemy.hp<=0)recordCombatLoss(g,enemy,c);const victimOwner=enemy.owner,victimLabel=stateForOwner(g,victimOwner)?.name||(victimOwner<0?'蛮族':g.players[victimOwner].short);if(enemy.hp<=0){envoyKilled(g,enemy,p.id,event);awardEpochKill(g,p,enemy);event(g,'battle',`${p.short} 的城市 ${c.name} 炮击击败了 ${victimLabel} 的 ${UNITS[enemy.type].name}（#${enemy.id}，造成 ${dealt} 点伤害）。`,p.id,enemy.tile,victimOwner>=0?[victimOwner]:null);}else event(g,'battle',`${p.short} 的城市 ${c.name} 炮击了 ${victimLabel} 的 ${UNITS[enemy.type].name}（#${enemy.id}），造成 ${dealt} 点伤害。`,p.id,enemy.tile,victimOwner>=0?[victimOwner]:null);cleanUnits(g,p.id);refreshVisibility(g);return;
  }
  if(type==='relocateTrader'){
    checkUnit();const dest=g.cities.find(city=>city.id===action.city&&city.owner===p.id);
    if(!usesTraders(g)||!restingTrader(u)||!dest||dest.id===u.tradeHome)throw Error('需要空闲商人与另一座本国城市。');
    const spawn=unitDeployment(g,p,dest,'trader');if(!spawn)throw Error('目标城市没有空闲部署位。');
    u.tradeHome=dest.id;u.tile=spawn.id;u.moves=0;u.acted=true;
    if(g.realtime&&!g.turnOrder)u.cooldownUntil=g.realtime.nextEconomy;
    p.planRevision++;refreshVisibility(g);return;
  }
  if(type==='trade'){
    checkCity();
    const target=tradeDestination(g,action.targetCity),controlled=usesTraders(g);
    if(controlled&&(!restingTrader(u)||u.tradeHome!==c.id))throw Error('必须由此城所属的空闲商人建立商路。');
    if(controlled)checkUnit();
    if(controlled&&routeConflict(g,routesByFrom(g).get(c.id),action.targetCity))throw Error('两城之间已有同向商路，请改选目的地或更换商人驻地。');
    const trip=target&&tradeQuote(g,p,c,target);
    if(!trip)throw Error('无贸易容量，或已知地图上没有通往目的地的商路。');
    const route={id:g.nextId++,owner:p.id,from:c.id,to:target.id,remaining:trip.aligned?newTradeDuration(g,trip.path):25,path:trip.path,...(trip.aligned?{routing:1}: {}),...(controlled?{trader:u.id,destinationOwner:target.owner}:{})};
    if(controlled)g.units=g.units.filter(v=>v!==u);
    g.routes.push(route);
    if(target.state)creditCityStateQuest(g,p,{kind:'tradeRoute',state:target.state.id},event);
    recordRoutePairs(g,p);ageRecord(g,p,['route',...(target.owner!==p.id?['foreignRoute']:[])],`route:${route.id}`);if(!trip.aligned)connectRoad(g,c.tile,target.tile,p.id);boost(g,p,'currency');epochEvent(g,p,'tradeRoute',recordTradeRoute(g,p,route),epochCtx);event(g,'trade',`${c.name} 与 ${target.name} 建立贸易航路。`,p.id,target.state?null:c.tile);refreshVisibility(g);return;
  }
  if(['war','peace','alliance','openBorders'].includes(type)){
    const remaining=type==='war'?truceRemaining(g,p.id,action.player):0;
    if(remaining>0)throw new Error(`双方处于停战保护期，还需 ${Math.ceil(remaining/20)} 周期（${Math.ceil(remaining)} 游戏秒）。`);
    const other=g.players[action.player];
    const kind=action.warKind==='standard'?undefined:action.warKind;
    if(!other||!legalActions(g,p).some(a=>a.type===type&&a.player===other.id&&
       (type!=='war'||a.warKind===kind)))throw new Error('此外交行动当前不可用。');
    if(type==='war'){
      if(action.warKind&&action.declaration)throw Error('请选择一个宣战理由。');
      if(action.declaration&&!['formalWar','surpriseWar'].includes(action.declaration))throw Error('无效的宣战方式。');
      if(['formalWar','surpriseWar'].includes(action.declaration))applyCourtAction(g,p,{type:action.declaration,player:other.id},{emit:event,beginWar,allowBorderExit});else beginWar(g,p,other,event,{kind:action.warKind||'standard'});const cb=!p.manual&&p.attitudes?.[other.id]?.casusBelli;if(cb)event(g,'diplomacy',`${p.short} 对 ${other.short} 的宣战理由：${cb}。`,null,null,null,[p.id,other.id]);}else propose(g,p,other.id,type,event);return;
  }
  if(type==='recruitFaith'&&civilianFaithCost(g,p,item)!==null){
    checkCity();
    const cost=civilianFaithCost(g,p,item);
    if(p.faith<cost||!buildable(g,p,c,item)||!completeProduction(g,p,c,{item,tile:null,goldPurchase:true}))throw Error('无法用信仰招募该单位。');
    p.faith-=cost;
    if(item==='trader'&&c.production?.item===item)advanceCityProduction(g,p,c,c.production.progress);
    refreshVisibility(g);return;
  }
  if(type==='recruitFaith'){checkCity();const cost=religiousRecruitmentCost(g,p,item,c),spec=UNITS[item];if(!canRecruitReligious(g,p,item,c)||p.faith<cost)throw Error('Faith recruitment unavailable.');const spawn=unitDeployment(g,p,c,item);if(!spawn||g.units.length>=2000)throw Error('No religious recruitment space.');p.faith-=cost;p.faithOrders++;p.faithOrdersByType[item]=(p.faithOrdersByType[item]||0)+1;const unit=addUnit(g,p.id,item,spawn.id);if(spec.religious)unit.religionOwner=c.religion;if(governorHas(g,c,'gov_theologian','b')&&['missionary','apostle'].includes(item))unit.charges++;if(['missionary','apostle'].includes(item)&&worshipOperational(g,c)&&c.worship==='mosque')unit.charges++;recordPurchaseTempo(g,p,item,'faith');return;}
  if(['pantheon','belief','worship','faithBuilding'].includes(type)){applyReligionAction(g,p,action,{addUnit,refreshVisibility,completeProduction});if(type==='faithBuilding'&&c&&!c.production)startQueuedProduction(g,p,c);return;}
  if(type==='affiliateReligion'){const city=ownedCities(g,p).find(c=>operationalBuilding(g,c,'holy'));affiliateReligion(g,p,action.player,city);event(g,'religion',`${p.short} 创立了 ${RELIGIONS[g.players[action.player].religion].name} 的支派。`,p.id,city.tile);refreshVisibility(g);return;}
  if(type==='religion'){const hasHolyOrHenge=ownedCities(g,p).some(c=>hasBuilding(c,'holy'))||operationalWonder(g,'stonehenge',p.id);if(p.religion||g.players.some(o=>o.religion===item)||independentReligions(g).length>=religionCapacity(g)||p.faith<120||!RELIGIONS[item]||!hasHolyOrHenge)throw new Error('创立信条需要圣地（或巨石阵）和 120 信仰。');p.faith-=120;p.religion=item;const capital=ownedCities(g,p).find(c=>hasBuilding(c,'holy'))||g.cities.find(c=>c.id===g.wonders.stonehenge?.city&&c.owner===p.id);capital.faithPressure={secular:30,[p.id]:Math.max(180,capital.population*80)};updateFollowers(g,capital);event(g,'religion',`${p.short} 创立了 ${RELIGIONS[item].name}。`,p.id,capital.tile);return;}
  if(type==='spread'){checkUnit();const target=g.cities.find(c=>c.id===action.targetCity);if(!target||!religionTargets(g,p,u).some(c=>c.id===target.id))throw new Error('无法在此传播信条。');const oldFaith=target.religion;spreadReligion(g,p,u,target);u.charges--;u.moves=0;u.acted=true;if(u.charges===0)g.units=g.units.filter(x=>x.id!==u.id);const source=unitReligionSource(g,u);
    const relation=g.players[target.owner]?.relations[p.id];
    if(relation&&target.owner!==p.id&&target.religion!==oldFaith&&target.religion===source?.id)relation.convertedByTurn=g.turn;
    if(target.owner!==p.id)promiseIncident(g,target.owner,p.id,'conversion',event);
    if(source?.id===p.id)creditCityStateQuest(g,p,{kind:'spread'},event);
    event(g,'religion',`${target.name} 获得 ${RELIGIONS[source.religion].name} 的传播压力，信众 ${target.followers[source.id]||0} / ${target.population}。`,p.id,target.tile);return;}
  throw new Error(`未知行动：${type}`);
}

export function applyOrders(g,p,orders){
  if(!Array.isArray(orders))return {accepted:0,rejected:[{reason:'orders must be an array'}]};
  const report={accepted:0,rejected:[]};for(const order of orders.slice(0,128)){try{applyAction(g,p,order);report.accepted++;}catch(e){report.rejected.push({type:order?.type,reason:e.message});}}
  g.lastActions.push({turn:g.turn,player:p.id,...report});g.lastActions=g.lastActions.slice(-32);return report;
}

// Reprice other cities only when this completion affects production costs.
function countTrainedUnit(g,p,item,completedWork){
  const base=baseItem(item);if(!civ6Rules(g)||!UNIT_ESCALATION[base])return;
  if(base==='builder'&&completedWork.goldPurchase){p.buildersPurchased=(p.buildersPurchased||0)+1;return;}
  p.unitsTrained={...p.unitsTrained,[base]:(p.unitsTrained?.[base]||0)+1};
  for(const c of ownedCities(g,p))if(c.production&&c.production!==completedWork&&baseItem(c.production.item)===base&&!c.production.funded)c.production.cost=productionCost(g,c.production.item,p);
}
function sponsoredExpansion(g,p,c,t){
  // Leave occupied sites, reserved works, fortifications and independent markets intact.
  const reserved=new Set(g.cities.flatMap(o=>[o.production,...(o.productionQueue?.items||[])].map(w=>w?.tile)));
  for(const n of neighbors(g.map,t)){
    if(n.owner===p.id||n.cityId!=null||n.cityState||n.cityStateTerritory||n.fort||n.district||reserved.has(n.id))continue;
    if(n.owner!=null&&g.players[n.owner]){
      const r=g.players[n.owner].relations[p.id];
      if(r)r.grievances=Math.min(200,(r.grievances||0)+5);
    }
    claimCityTile(g,n,c);
  }
}
function completeProduction(g,p,c,work,powerDispatch){
  if(!work.repair&&blockedByCongress(g,p,work.item))return false;
  const {item}=work,spec=PRODUCTION[item];
  if(work.tile!==null&&work.tile!==undefined&&g.map.tiles[work.tile]&&coastalWorkBlocked(g,g.map.tiles[work.tile])&&(spec.kind==='district'||spec.kind==='wonder'))return false;
  if(work.repair&&WONDERS[item])return false;
  if(UNITS[item]){
    if(UNITS[item].domain==='sea'&&operationalWonder(g,'venetian_arsenal',p.id)&&(g.heritage.pendingGrants?.length||0)>=64)return false;
    if(!buildable(g,p,c,item,work.tile))return false;
    const spawn=unitDeployment(g,p,c,item,work);
    if(!spawn)return false;
    if(item==='settler'){if(c.population<2)return false;if(!governorHas(g,c,'gov_agrarian','b'))c.population--;}
    if(work!==c.production&&stockShortfall(g,p,item,null))return false;
    const u=addUnit(g,p.id,item,spawn.id);if(item==='trader')u.tradeHome=c.id;spendStock(g,p,item);countTrainedUnit(g,p,item,work);governorTrained(g,p,c,u);if(!spec.civilian&&!['sea','air'].includes(spec.domain)&&operationalBuilding(g,c,'barracks'))u.training=3;unitProduced(g,p,c,u);if(!spec.civilian)epochEvent(g,p,'unitTrained',{city:c,item,unit:u},epochCtx);if(!spec.civilian&&!['sea','air'].includes(spec.domain)&&operationalBuilding(g,c,'barracks'))addUnitExperience(u,(heritageEffects(g,p).barracksInitialXp||0)+(heritageEffects(g,c).barracksInitialXp||0)+(!spec.ranged&&!spec.siege&&spec.class!=='cavalry'?heritageEffects(g,c).infantryInitialXp||0:0));duplicateHeritageNavy(g,p,c,u,{addUnit});u.moves=0;u.acted=true;
  }else if(PROJECTS[item]){
    if(item===WALL_REPAIR){
      if(!wallRepairStatus(g,c)?.ready)return false;
      c.walls=wallCapacity(c);
    }
    if(spec.accelerator){
      if(!eligible(p,spec)||!accelerationSite(g,p,c,item,powerDispatch)||stockShortfall(g,p,item,work===c.production?c:null)||!accelerateExpedition(g,p,spec.accelerator,event))return false;
      spendStock(g,p,item);
    }
    if(spec.nationalProgram){
      if(!buildable(g,p,c,item))return false;
      (p.nuclearProjects??=[]).push(item);
    }
    if(NUCLEAR_DEVICES.includes(item)){
      if(!buildable(g,p,c,item)||work!==c.production&&stockShortfall(g,p,item,null))return false;
      spendStock(g,p,item);p[nuclearKey(item)]=nuclearStock(p,item)+1;
      if(item==='atomicbomb')markWorldFirst(g,item,p);
    }
    if(item==='carbonrecapture'){if(!buildable(g,p,c,item))return false;recaptureCarbon(g,p);}
    if(item==='research')p.scienceBank=(p.scienceBank||0)+45;
    if(item==='research'&&governorHas(g,c,'gov_educator','bb'))p.scienceBank=(p.scienceBank||0)+25;
    if(item==='festival'&&governorHas(g,c,'gov_curator','aa')){p.cultureBank=(p.cultureBank||0)+25;p.tourism+=20;p.gold+=60;}
    if(item==='festival'){p.cultureBank=(p.cultureBank||0)+40;p.tourism+=25;}
    if(item==='prayer')p.faith+=65;
    if(PROJECTS[item].stage){
      if(!eligible(p,spec)||!readySpaceMilestone(g,p,c,item))return false;
      if(item==='satellite'||item==='moon')markWorldFirst(g,item,p);
      p.spaceStage++;
      if(item==='satellite'&&surveyGeography(g,p))routeKnowledgeChanged(g,p);
      // Repay previously paused copies in other domestic cities without touching other nations.
      for(const other of ownedCities(g,p)){
        const invested=takeShelvedProduction(other,item,null);
        if(invested)other.storedProduction=(other.storedProduction||0)+invested;
      }
      ageRecord(g,p,['space'],`space:${p.spaceStage}`);
      const launchTile=c.districts.find(d=>d.item==='spaceport')?.tile??c.tile;
      const flight=item===lastSpaceProject(g)&&launchExpedition(g,p,event);
      const firstLaunch=!p.spaceLaunchDone;
      if(firstLaunch||flight||item==='mars_colony'){p.spaceLaunchDone=true;visual(g,'launch',{id:c.id,owner:p.id,type:'spaceport',tile:launchTile},{project:item,duration:12});}
      if(!flight)event(g,firstLaunch?'space':'science',`${p.short} 完成 ${spec.name}${firstLaunch?'，火箭升空！':'。'}`,null,null,null,[p.id]);
      if(item==='moon')boost(g,p,'nanotech');
    }
  }else if(WONDERS[item]){
    if(g.wonders[item]){work.raceRefund=true;delete g.heritage.legacyOrders?.[c.id];event(g,'wonder',`${c.name} 的 ${spec.name} 竞建失败，生产投入全额返还为城市储备。`,p.id,c.tile);return true;}
    const t=g.map.tiles[work.tile];if(!validWonderPlacement(g,p,c,item,t)&&!legacyWonderOrder(g,p,c,item,work.tile))return false;delete g.heritage.legacyOrders?.[c.id];
    recordDeforestation(g,p,t.feature);t.territoryCity=c.id;t.district={item,city:c.id,kind:'wonder'};t.pillaged=false;t.improvement=null;clearTerrainFeature(g,t);c.buildings.push(item);if(governorHas(g,c,'gov_engineer','a'))p.cultureBank=(p.cultureBank||0)+productionCost(g,item)*.25;g.wonders[item]={item,owner:p.id,city:c.id,tile:t.id};releaseShelvedWonder(g,item);
    event(g,'wonder',`${p.short} 在 ${c.name} 建成了世界奇观：${spec.name}！`,p.id,t.id);
  }else if(BUILDINGS[item]){
    if(climateBuildReason(g,p,c,item))return false;
    if(hasBuilding(c,item))return true;
    if(spec.kind==='district'&&!(item==='dam'&&work.tile==null&&legacyWaterwork(g,c,item,work.tile))){
      const t=g.map.tiles[work.tile];if(!t||t.owner!==p.id||t.district||t.cityId!==null)return false;
      const placementIssue=!legacyWaterwork(g,c,item,work.tile)&&waterworkReason(g,p,c,item,t,false,true);
      if(placementIssue){work.raceRefund=true;event(g,'production',c.name+' 的'+spec.name+'选址失效，生产投入已返还。'+placementIssue,p.id,t.id);return true;}
      const mouths=item==='canal'?canalPorts(g.map,t):null,bank=item==='dam'?damSite(g.map,t):null;
      recordDeforestation(g,p,t.feature);t.territoryCity=c.id;t.district={item,city:c.id,kind:'district',...(mouths?{canalPorts:mouths}:{}),...(bank?{damEdges:bank.edges}:{})};t.improvement=null;clearTerrainFeature(g,t);c.districts.push({item,tile:t.id});connectRoad(g,c.tile,t.id,p.id);
      if(accord(g,'patronage',baseItem(item))>0)sponsoredExpansion(g,p,c,t);
      if(g.settings.districtRules===1&&!work.repair){
        const variant=districtVariant(p,item,g);
        if(variant?.id==='acropolis'&&p.envoys<100){
          p.envoys++;
          event(g,'production',c.name+' 的卫城落成，获得 1 名使节。',p.id,t.id);
        }
        if(variant?.id==='chidao')for(const n of neighbors(g.map,t)){
          if(n.owner!==p.id||n.road||isWater(n)||n.terrain==='mountain'||!canBuildTransportOn(n))continue;
          n.road=true;n.roadPillaged=false;
        }
      }
    }
    const priorLoss=g.settings.wallRepair===1&&spec.defense?Math.max(0,wallCapacity(c)-c.walls):0;
    c.buildings.push(item);if(item==='govplaza')grantGovernorPlazaTitle(g,p,c);if(spec.defense)c.walls=wallCapacity(c)-priorLoss;if(baseItem(item)==='walls')boost(g,p,'engineering');if(baseItem(item)==='workshop')boost(g,p,'gunpowder');if(item==='harbor')boost(g,p,'steam');if(item==='lab')boost(g,p,'rocketry');
    if(item==='campus'&&work.tile!==null&&neighbors(g.map,g.map.tiles[work.tile]).some(t=>t.terrain==='mountain'))boost(g,p,'astronomy');
  }
  if(!work.repair){
    const id=UNITS[item]?'unit:'+g.nextId:PROJECTS[item]?'project:'+c.id+':'+g.turn+':'+item:'building:'+c.id+':'+baseItem(item);
    if(p.age?.bonuses[0]?.startsWith('n4_'))ageBuild(g,p,c,item,id);
    else ageRecord(g,p,UNITS[item]?(UNITS[item].civilian?[]:['military',...(UNITS[item].domain==='sea'?['naval']:[])]):BUILDINGS[item]?['building',...(spec.kind==='district'?['district']:[]),baseItem(item)]:PROJECTS[item]?['project']:[],id);
    if(item==='carbonrecapture'&&p.ageEffects?.ark){p.tourism+=30;p.diplomaticFavor=Math.min(1e7,(p.diplomaticFavor||0)+5);}
  }
  if(!work.repair){
    if(UNITS[item])creditCityStateQuest(g,p,{kind:'train',item},event);
    else if(BUILDINGS[item])creditCityStateQuest(g,p,{kind:'build',item},event);
  }
  if(!work.repair&&(UNITS[item]||BUILDINGS[item]||WONDERS[item]||spec.nationalProgram||NUCLEAR_DEVICES.includes(item))){
    const category=UNITS[item]?(spec.domain==='sea'?'keel':'recruit'):spec.kind==='district'||WONDERS[item]?'district':'building';
    visual(g,'site',{type:'city',id:c.id,tile:work.tile??c.tile,owner:p.id},{action:'complete',category});
  }
  productionCompleted(g,p,c,item);heritageCompleted(g,p,c,item,{addUnit,deckAvailable,airportSpace,event,boost,inspire});
  if(WONDERS[item]){refreshEpoch(g,p);epochEvent(g,p,'wonderBuilt',{city:c,item},epochCtx);}else if(BUILDINGS[item])epochEvent(g,p,spec.kind==='district'?'districtBuilt':'buildingBuilt',{city:c,item},epochCtx);
  if(!WONDERS[item]&&!PROJECTS[item]?.stage)event(g,'production',`${c.name} 完成 ${districtVariant(p,item,g)?.name||spec.name}。`,p.id,c.tile);return true;
}
function progressResearch(g,p,type,income){
  // A planned step granted by another source (great person, encounter) hands over to the next queued step.
  if(p[RESEARCH_QUEUES[type]]&&p[type]&&(type==='research'?p.techs:p.civics).includes(p[type])){p[type]=null;advanceResearchQueue(p,type);}
  const catalog=type==='research'?TECHS:CIVICS,progress=type==='research'?p.researchProgress:p.civicProgress,done=type==='research'?p.techs:p.civics,boosts=type==='research'?p.boosts:p.inspirations,bank=type==='research'?'scienceBank':'cultureBank',key=p[type];
  const amount=income+(p[bank]||0);p[bank]=0;
  if(!key||!catalog[key]||done.includes(key)){p[bank]=gamePace(g).legacy?amount:Math.min(amount,income*2);return;}
  const reserve=type==='research'?'heritageScienceReserve':'heritageCultureReserve',credit=p[reserve]||0,cost=researchCost(g,key,type==='civic',boosts.includes(key)),used=Math.min(credit,Math.max(0,cost-(progress[key]||0)-amount));p[reserve]=credit-used;
  progress[key]=(progress[key]||0)+amount+used;
  if(progress[key]>=cost){p[bank]=gamePace(g).legacy?progress[key]-cost:Math.min(progress[key]-cost,cost*.5);progress[key]=cost;done.push(key);{const era=catalog[key].era;refreshEpoch(g,p);epochEvent(g,p,type==='research'?'researchComplete':'civicComplete',{item:key,firstOfEra:done.filter(k=>catalog[k]?.era===era).length===1},epochCtx);}if(key===DIPLOMATIC_RESEARCH[type])awardDiplomaticPoints(g,p,1,type+':'+p.id+':'+key,catalog[key].name);ageRecord(g,p,[type==='research'?'ownTech':'ownCivic'],`${type}:${key}`);p[type]=null;advanceResearchQueue(p,type);if(type==='civic'){if(key==='empire')for(const other of g.players)if(other.id!==p.id)allowBorderExit(g,other.id,p.id);initializePolitics(g,p);p.politics.freeTurn=g.turn+1;}event(g,type==='research'?'science':'culture',`${p.short} 完成了 ${type==='research'?'科技':'市政'}：${catalog[key].name}。`,p.id);}
}
const RESEARCH_QUEUES={research:'researchQueue',civic:'civicQueue'},PRODUCTION_SHELF=6,PRODUCTION_QUEUE_LIMIT=5;
// Both turn production and an instant chop settle the same order once, at the pre-completion quote.
function finishCurrentProduction(g,p,c,powerDispatch){
  const work=c.production,cost=orderCost(g,c,work);
  if(work.item==='settler'&&p.ageEffects?.gate||!work.repair&&blockedByCongress(g,p,work.item))return;
  // Old saves can have parallel or already completed milestones and blocked district sites.
  const stageDone=PROJECTS[work.item]?.stage&&spaceProjects(g).slice(0,p.spaceStage).includes(work.item);
  const siteLost=PRODUCTION[work.item]?.kind==='district'&&work.tile!=null&&g.map.tiles[work.tile]?.district;
  if(stageDone||siteLost){
    advanceCityProduction(g,p,c,work.progress);
    event(g,'production',c.name+' 的'+PRODUCTION[work.item].name+'已失效，生产投入已返还。',p.id,c.tile);
    return;
  }
  if(work.item===WALL_REPAIR){
    const repair=wallRepairStatus(g,c);
    // Another effect may have completed the repairs. Preserve the entire investment.
    if(!repair){advanceCityProduction(g,p,c,work.progress);return;}
    work.cost=cost;
    if(!repair.ready)return;
  }
  // Repeat stays attached to the running order, never to the city or its shelf.
  // If prerequisites disappear, stop the repeat and keep the investment without granting its reward.
  if(work.repeat&&!buildable(g,p,c,work.item,work.tile)){
    advanceCityProduction(g,p,c,work.progress);
    event(g,'production',c.name+' 的'+PRODUCTION[work.item].name+'已停止重复：前置条件不再满足。',p.id,c.tile);
    return;
  }
  if(!(work.progress>=cost)||!completeProduction(g,p,c,work,powerDispatch))return;
  advanceCityProduction(g,p,c,(work.raceRefund?cost:0)+Math.max(0,work.progress-cost));
  // A normal queued order takes precedence. Never finish the next copy in this same tick.
  if(work.repeat&&!c.production&&buildable(g,p,c,work.item)){
    c.production={item:work.item,tile:null,progress:c.storedProduction,cost:productionCost(g,work.item,p),repeat:true};
    c.storedProduction=0;
  }
}
function advanceCityProduction(g,p,c,carry){
  c.storedProduction=(c.storedProduction||0)+carry;c.production=null;startQueuedProduction(g,p,c);
}
// Starts the first queued order that is still legal (stale entries are dropped). A captured city drops the old owner's queue.
function startQueuedProduction(g,p,c){
  const queue=c.productionQueue;if(!queue)return;if(queue.owner!==c.owner||c.owner!==p.id){delete c.productionQueue;return;}
  const items=queue.items.slice();
  while(items.length&&!c.production){const next=items.shift(),tile=next.tile??null;
    if(next.item==='trader'){if(items.length)c.productionQueue={owner:queue.owner,items:[...items]};else delete c.productionQueue;}
    const oldDam=!waterworksEnabled(g)&&next.item==='dam'&&tile===null&&!next.waterworksRules;
    if(oldDam?!buildableItem(g,p,c,next.item):!buildable(g,p,c,next.item,next.tile)){
      if(next.item===WALL_REPAIR)event(g,'production',c.name+' 已跳过修复外防。'+(wallRepairStatus(g,c)?.reason||'城墙已完好。'),p.id,null);
      continue;
    }
    if(!oldDam&&['district','wonder'].includes(PRODUCTION[next.item].kind)){
      if(!siteConsentValid(p,g.map.tiles[tile],next.clearResource)){
        event(g,'production',c.name+' 的'+PRODUCTION[next.item].name+'排队选址已变化，未清除资源；请重新选址。',p.id,null);continue;
      }
      openConstructionSite(g,p,c,next.item,tile,next.clearResource);
    }
    const resumed=civ6Rules(g)?takeShelvedProduction(c,next.item,tile):0;c.production={item:next.item,tile,progress:c.storedProduction+resumed,cost:productionCost(g,next.item,p,c),...(next.waterworksRules?{waterworksRules:next.waterworksRules}:{})};c.storedProduction=0;if(next.fortress!==undefined&&operationalFortress(g,c,next.fortress)&&UNITS[next.item]&&!UNITS[next.item].civilian&&(UNITS[next.item].domain||'land')==='land')c.production.fortress=next.fortress;}
  if(items.length)c.productionQueue={owner:queue.owner,items};else delete c.productionQueue;
}
const shelfKey=(item,tile)=>item+':'+(tile??'');
export function shelvedProgress(c,item,tile=null){return c.partialProduction?.[shelfKey(item,tile)]||0;}
function shelveProduction(c){const work=c.production;if(!work||!(work.progress>0))return;const shelf={...c.partialProduction};delete shelf[shelfKey(work.item,work.tile)];shelf[shelfKey(work.item,work.tile)]=work.progress;const keys=Object.keys(shelf);for(const k of keys.slice(0,Math.max(0,keys.length-PRODUCTION_SHELF)))delete shelf[k];c.partialProduction=shelf;}
function takeShelvedProduction(c,item,tile){const key=shelfKey(item,tile),value=c.partialProduction?.[key]||0;if(!value)return 0;const shelf={...c.partialProduction};delete shelf[key];if(Object.keys(shelf).length)c.partialProduction=shelf;else delete c.partialProduction;return value;}
// A wonder finished anywhere returns every shelved copy of it to the owning city's reserve.
function releaseShelvedWonder(g,item){for(const c of g.cities){if(!c.partialProduction)continue;for(const [k,n]of Object.entries(c.partialProduction))if(k.startsWith(item+':')){c.storedProduction+=n;delete c.partialProduction[k];}if(!Object.keys(c.partialProduction).length)delete c.partialProduction;}}
// Starts the next queued step whose prerequisites are finished. The queue field exists only while a path is planned.
function advanceResearchQueue(p,type){
  const queueKey=RESEARCH_QUEUES[type];if(!Array.isArray(p[queueKey]))return;
  const catalog=type==='research'?TECHS:CIVICS,done=type==='research'?p.techs:p.civics,queue=p[queueKey].filter(k=>catalog[k]&&!done.includes(k)),next=queue.find(k=>catalog[k].requires.every(r=>has(p,r)));
  if(next&&!p[type]){p[type]=next;queue.splice(queue.indexOf(next),1);}
  if(queue.length)p[queueKey]=queue;else delete p[queueKey];
}
const epochCtx={gainExperience,event:(...a)=>event(...a),boost:(...a)=>boost(...a),inspire:(...a)=>inspire(...a)};
epochHooks.fire=(g,id,type,payload={},ctx={})=>{const p=g.players[id];if(p)epochEvent(g,p,type,payload,{...epochCtx,...ctx});};
epochHooks.refreshWonders=(g,id)=>refreshEpoch(g,g.players[id]);
const encounterContext={addUnit,deploymentFree,event,boost,inspire,gainExperience,maxUnitHp,updateFollowers,ageRecord,
 freeUpgrades:(g,p,u)=>successorsFor(p,u.type).filter(key=>{const spec=UNITS[key];return spec&&!spec.civilian&&eligible(p,spec)&&(spec.domain||'land')===(UNITS[u.type].domain||'land')&&(!spec.resource||playerResources(g,p)[spec.resource]||stockRules(g)&&stockCost(key,p)&&!stockShortfall(g,p,key,null));})};
function visitVillageWithVeterans(g,p,u,tile=u.tile){
  const previousType=u.type;
  const reward=visitVillage(g,p,u,encounterContext,tile);
  if(reward)visual(g,'village',{id:u.id,owner:p.id,type:u.type,tile},{detail:reward.detail,points:reward.points});
  if(u.type!==previousType)preserveInnateVeteranTraining(u,previousType);
}
function spawnBarbarians(g){encountersTurn(g,encounterContext);}
function barbarianTurn(g){
  if(!g.settings.barbarians&&!g.units.some(u=>u.owner===-1&&u.mutiny))return;
  spawnBarbarians(g);
  for(const u of g.units.filter(u=>u.owner===-1&&(g.settings.barbarians||u.mutiny))){
    if(u.hp<=0||UNITS[u.type].civilian)continue;u.moves=movementAllowance(g,u);u.acted=false;
    const p=barbarianPlayer(g,u),here=tileOf(g,u),targets=attackTargets(g,p,u);
    if(targets.length){const target=targets.sort((a,b)=>a.health-b.health)[0];applyAction(g,p,{type:'attack',unit:u.id,...target});}
    else{const plunder=plunderOptions(g,p,u);if(plunder.length)plunderTrade(g,p,plunder[0],event);else if(!isCampGuard(g,u)){const prey=g.units.filter(t=>!t.greatPerson&&!protectedEnvoy(t)&&t.owner>=0&&distance(g,here,tileOf(g,t))<=6),moves=reachable(g,p,u,true);if(moves.length){moves.sort((a,b)=>{const score=t=>prey.length?Math.min(...prey.map(e=>distance(g,g.map.tiles[t.tile],tileOf(g,e)))):distance(g,g.map.tiles[t.tile],here)+Math.sin(g.turn+t.tile);return score(a)-score(b);});u.tile=moves[0].tile;visual(g,'move',u,{from:here.id,path:moves[0].path});}}}

  }
  cleanUnits(g);
}
export function score(g,p){return publicEmpireScore(g,p);}
export function victoryProgress(g,p){
  const capitals=g.players.filter(o=>(o.originalCapital??o.capital)!==null).map(o=>g.cities.find(c=>c.id===(o.originalCapital??o.capital)));
  const converted=g.players.filter(o=>o.alive&&ownedCities(g,o).length&&ownedCities(g,o).filter(c=>c.religion===p.id).length>ownedCities(g,o).length/2).length;
  return {domination:{owned:capitals.filter(c=>c?.owner===p.id).length,total:g.players.length},science:{stage:p.spaceStage,total:spaceProjects(g).length,...(p.spaceExpedition?{expedition:expeditionProgress(g,p)}:{})},culture:{tourism:visitingTourists(p),target:Math.max(1,...g.players.filter(o=>o.id!==p.id&&o.alive).map(o=>domesticTourists(o,g)+1)),influence:Math.floor(p.tourism)},religion:{converted,total:g.players.filter(o=>o.alive).length},diplomacy:diplomaticProgress(g,p),score:score(g,p),scoreDetails:scoreBreakdown(g,p),scoreLimit:{enabled:victoryEnabled(g,'score'),completedRounds:Math.max(0,g.turn-1),limit:g.maxTurns,remaining:Math.max(0,g.maxTurns-g.turn+1)}};
}
function checkVictory(g){
  if(g.winner)return;
  const candidates=g.players.filter(p=>p.alive),completed=Math.max(0,g.turn-1);
  const scienceFinisher=hasSpaceRace(g)?candidates.filter(p=>scienceComplete(g,p)).sort((a,b)=>
    a.spaceExpedition.launchedRound-b.spaceExpedition.launchedRound||compareEmpireScore(g,a,b))[0]:null;
  // Rank all eligible diplomats after settlement, including leadership deductions.
  const diplomaticFinisher=victoryEnabled(g,'diplomacy')&&g.players.length>1
    ?candidates.filter(p=>p.diplomaticPoints>=DIPLOMATIC_TARGET)
      .sort((a,b)=>b.diplomaticPoints-a.diplomaticPoints||compareEmpireScore(g,a,b))[0]:null;
  for(const p of candidates){const v=victoryProgress(g,p);let type=null;
    if(victoryEnabled(g,'science')&&(hasSpaceRace(g)?p===scienceFinisher:scienceComplete(g,p)))type='science';
    else if(victoryEnabled(g,'domination')&&g.players.length>1&&g.players.every(o=>(o.originalCapital??o.capital)!==null)&&v.domination.owned===g.players.length)type='domination';
    else if(victoryEnabled(g,'culture')&&victoryWindowOpen('culture',g.turn,developmentFactor(g,0))&&g.players.length>1&&v.culture.tourism>=v.culture.target)type='culture';
    else if(victoryEnabled(g,'religion')&&victoryWindowOpen('religion',g.turn,developmentFactor(g,0))&&g.players.length>1&&p.religion&&v.religion.total>0&&v.religion.converted===v.religion.total)type='religion';
    else if(p===diplomaticFinisher)type='diplomacy';
    if(type){g.winner={player:p.id,type,turn:completed,score:score(g,p)};break;}
  }
  if(!g.winner&&victoryEnabled(g,'domination')&&g.players.length>1&&candidates.length===1&&g.turn>4)g.winner={player:candidates[0].id,type:'domination',turn:completed,score:score(g,candidates[0])};
  if(!g.winner&&victoryEnabled(g,'score')&&completed>=g.maxTurns&&candidates.length){const best=[...candidates].sort((a,b)=>compareEmpireScore(g,a,b))[0];g.winner={player:best.id,type:'score',turn:completed,score:score(g,best)};}
  if(g.winner)event(g,'victory',`${g.players[g.winner.player].name} 赢得了 ${VICTORY_NAMES[g.winner.type]}！`,g.winner.player);
}
// A city that changes allegiance must not keep hostile pieces occupying its
// centre (including aircraft whose old base lost jurisdiction).
function evictFreeCityOccupants(g,c,owner){
  const center=tileOf(g,c),all=g.units.filter(u=>u.hp>0&&u.tile===c.tile&&u.owner!==owner);
  for(const u of all){
    const spec=UNITS[u.type],p=g.players[u.owner],domain=spec.domain||'land';
    if(domain==='air'){
      if(carrierFor(g,u))continue;
      const base=p&&g.map.tiles.filter(t=>(citySlotFree(g,p,t)||airportSpace(g,p,t))&&flightAllowed(g,p,u,t)).sort((a,b)=>distance(g,center,a)-distance(g,center,b)||a.id-b.id)[0];
      if(!base){u.hp=0;continue;}
      u.tile=base.id;delete u.airPatrolCity;
    }else {
      const cells=u.greatPerson&&p?ownedCities(g,p).map(home=>tileOf(g,home)):tilesInRange(g.map,center,3).filter(t=>t.cityId==null);
      const safe=t=>u.greatPerson&&t.owner===u.owner||deploymentFree(g,t.id,u)&&canEnterTerritory(g,u,t)&&(domain==='sea'?isWater(t):!isWater(t)&&t.terrain!=='mountain');
      const cell=cells.filter(t=>t.id!==center.id&&safe(t)).sort((a,b)=>distance(g,center,a)-distance(g,center,b)||a.id-b.id)[0];
      if(!cell){if(!u.greatPerson)u.hp=0;continue;} // Great-Person dispersal uses the shared ledger cleanup.
      u.tile=cell.id;if(u.greatPerson)u.returnSequence=(u.returnSequence||0)+1;
    }
    unlinkUnit(g,u);u.acted=true;u.moves=0;
    delete u.activity;delete u.moveOrder;delete u.stance;delete u.borderExitOwner;
  }
}
const freeCityContext={event,updateFollowers,knowledgeChanged:routeKnowledgeChanged,evict:evictFreeCityOccupants,sheltered:(g,u)=>citySheltersUnit(g,u)||protectedEnvoy(u),
  visibleShot:(g,from,to)=>!terrainSightEnabled(g)||clearTerrainSight(g.map,from,to),
  fire(g,c,u,strength){
    const defender={...u},amount=heritageDamage(g,u,damage(g,strength,unitStrength(g,u,true,c)),null);
    defenseExperience(g,u,amount);
    visual(g,'attack',{id:c.id,owner:c.owner,tile:c.tile,type:'city'},{target:defender});
    if(amount)visual(g,'hurt',u,{damage:amount});if(u.hp<=0)visual(g,'death',defender);
    event(g,'battle',c.name+' 的守军击中了 '+UNITS[u.type].name+'。',u.owner,u.tile);
  }
};
export function finishTurn(g,{actions=true}={}){migrateLegacyAges(g);
  if(g.winner)return;
  reconcileHeritagePolicies(g);heritagePeriod(g,{addUnit,deckAvailable,airportSpace});evacuateGreatPeople(g);
  if(actions)barbarianTurn(g);else spawnBarbarians(g);
  const baseYields=evaluate(g,()=>new Map(g.players.filter(p=>p.alive).map(p=>[p.id,empireYieldsInternal(g,p)])));
  const settlements=new Map(g.players.filter(p=>p.alive).map(p=>[p.id,leagueIncome(g,p,baseYields.get(p.id),ally=>baseYields.get(ally.id))]));
  const stockSupplies=stockRules(g)?evaluate(g,()=>new Map(g.players.filter(p=>p.alive).map(p=>[p.id,{...playerResources(g,p)}]))):null;
  const pressures=citizenPressures(g),revolts=[];
  const gridFuelByCity=usesPowerGrid(g)?new Map():null;
  for(const p of g.players)for(const r of Object.values(p.relations))r.loyaltyPressure=0;
  for(const p of g.players){if(!p.alive)continue;
    const invasion=domesticSituation(g,p);for(const u of invasion.invaders)if(p.relations[u.owner])p.relations[u.owner].lastInvasionAt=gameTime(g);
    const yields=settlements.get(p.id);settleMilitaryPay(g,p,yields,{event,visual,unlink:unlinkUnit});cleanUnits(g);p.faith=round(p.faith+yields.faith);p.scienceTotal+=yields.science;p.cultureTotal+=yields.culture;p.tourism+=yields.tourism;
    uniquePeriod(g,p);progressResearch(g,p,'research',yields.science);progressResearch(g,p,'civic',yields.culture);if(stockSupplies){settleStock(g,p,stockSupplies.get(p.id));settleUnitMaintenance(g,p,event);}
    const grid=gridFuelByCity?powerGridFor(g,p,{afterStock:true}):null;
    if(grid){
      for(const [city,use] of grid.fuelByCity)gridFuelByCity.set(city,use);
      if(stockSupplies)for(const [res,n] of Object.entries(grid.usedFuel))p.strategicStock[res]-=n;
    }
    const cities=ownedCities(g,p);
    let utopia=p.age?.bonuses[0]==='n4_ark'&&cities.length>0;
    for(const c of cities){
      const powerDispatch=grid?.cities.get(c.id);
      const y=cityYields(g,c,powerDispatch),status=cityGrowth(g,c,y),growth=status.capacity;c.food+=Math.max(-c.food,status.rate);
      if(utopia&&(y.amenities<2||!(powerDispatch||cityPower(g,c)).powered))utopia=false;
      if(c.food>=growth&&!p.ageEffects?.eye){c.food-=growth*(governorHas(g,c,'gov_agrarian')?.7:1);c.population++;event(g,'growth',`${c.name} 人口增长至 ${c.population}。`,p.id,c.tile);epochEvent(g,p,'cityGrown',{city:c},epochCtx);}
      else if(c.food<=0&&y.netFood<0&&c.population>1){c.population--;c.food=5;}
      // Repair an idle same-owner queue from an older interrupted completion.
      if(!c.production&&c.productionQueue)startQueuedProduction(g,p,c);
      if(c.production){c.production.progress+=productionRate(g,c,c.production,y.production);finishCurrentProduction(g,p,c,powerDispatch);}
      c.culture+=y.culture;
      const {next,threshold}=borderGrowth(g,p,c);
      if(next){claimCityTile(g,next,c);c.culture-=threshold;}
      const natCity=naturalCityBonuses(g,p,c);
      if(!cityUnderSiege(g,c)){
        c.hp=Math.min(CITY_MAX_HP,c.hp+10+natCity.cityHeal);
        if(g.settings.wallRepair!==1&&hasBuilding(c,'walls')&&(c.lastAttackedAt===undefined||gameTime(g)-c.lastAttackedAt>=20))c.walls=Math.min(wallCapacity(c),c.walls+5);
      }
      if(actions)c.attacked=false;
      if(!c.occupationPlan&&c.occupation>0)c.occupation--;
      c.loyaltyStatus=loyaltyStatus(g,c,y,pressures.get(c.id));
      if(c.loyaltyStatus.change<0&&c.loyaltyStatus.foreign>0){
        const contributions=(c.loyaltyStatus.foreignPressures||[]).filter(x=>p.met.includes(x.owner)&&g.players[x.owner]?.alive),total=contributions.reduce((n,x)=>n+x.pressure,0);
        for(const x of contributions){const r=p.relations[x.owner];if(!r)continue;const amount=Math.min(Math.max(0,8-r.loyaltyPressure),(.5+Math.min(4,-c.loyaltyStatus.change*.25))*x.pressure/Math.max(1,total));if(amount>0){r.loyaltyPressure+=amount;r.loyaltyGrievances=Math.min(200,(r.loyaltyGrievances||0)+amount);r.grievances=Math.min(200,r.grievances+amount);}}
      }
      c.loyalty=loyaltyStep(g,c,c.loyaltyStatus,natCity.loyalty).next;
      if(c.loyalty===0)revolts.push(c);
      if(c.occupationPlan){
        if(c.occupation>0)c.occupation--;
        if(--c.occupationPlan.remaining===0){delete c.occupationPlan;delete c.loyaltyStatus;}
      }
      if(stockRules(g)){
        const topPlant=!grid&&[...POWER_PLANTS].reverse().find(k=>operationalBuilding(g,c,k));
        const fuel=topPlant&&PLANT_FUEL[topPlant];
        if(fuel&&p.strategicStock&&(p.strategicStock[fuel]||0)>0)p.strategicStock[fuel]=Math.max(0,p.strategicStock[fuel]-1);
      }
    }
    if(utopia)ageRecord(g,p,['utopia'],'utopia');
    for(const route of g.routes)if(route.owner===p.id&&Array.isArray(route.path)&&route.path.length>1){
      const len=route.path.length-1;route.step=((route.step||0)+1)%(route.routing?2*len:len+1);
      const rt=g.map.tiles[tradeTraderTile(route)];
      if(canBuildTransportOn(rt)&&!isWater(rt)&&rt.terrain!=='mountain'&&!rt.road){rt.road=true;rt.roadPillaged=false;}
    }
    const own=ownedCities(g,p),units=ownedUnits(g,p);
    // 纪元律典: every eureka and inspiration is a data-driven condition (rules.mjs TECHS/CIVICS .boost).
    epochPeriod(g,p,epochCtx,yields);
    if(!own.length&&!units.some(u=>u.type==='settler')){p.alive=false;g.units=g.units.filter(u=>u.owner!==p.id);retireEliminatedDiplomacy(g);event(g,'eliminated',`${p.name} 已退出历史舞台。`,p.id);}
  }
  if(revolts.length)initializeTerritories(g);
  for(const c of revolts){const floor=heritageLoyaltyFloor(g,c);if(floor){c.loyalty=Math.max(c.loyalty,floor);continue;}secedeCity(g,c,freeCityContext);}
  settleFreeCities(g,pressures,freeCityContext);if(revolts.length)evacuateGreatPeople(g);cleanUnits(g);
  epochWorldPeriod(g,epochCtx);
  advanceTradeRoutes(g,event,atWar);reconcileIdleTraders(g);returnTraders(g,unitDeployment,event);
  spendVillageReserves(g);g.turn++;
  for(const player of g.players)if(surveyGeography(g,player))routeKnowledgeChanged(g,player);
  settleClimate(g,{event,gridFuelByCity});cleanUnits(g);
  const fieldRecovery=settleSupply(g);
  for(const u of aliveUnits(g)){if(u.zocUntil!==undefined&&u.zocUntil<=gameTime(g))delete u.zocUntil;if(actions){u.moves=movementAllowance(g,u);u.acted=false;}if(g.players[u.owner]?.ageEffects?.dusk&&tileOf(g,u).owner!==u.owner)continue;if(u.owner>=0&&!UNITS[u.type].civilian&&tileOf(g,u).owner===u.owner){const extra=nationalEffects(g.players[u.owner],gameTime(g)).homeHeal||0;if(extra)u.hp=Math.min(maxUnitHp(u.type),u.hp+extra);}if(u.owner>=0&&!UNITS[u.type].civilian){const natHeal=naturalUnitHeal(g,u);if(natHeal)u.hp=Math.min(maxUnitHp(u.type),u.hp+natHeal);}if(u.fortified&&(UNITS[u.type].domain!=='air'||operationalAirBase(g,g.players[u.owner],u)))u.hp=Math.min(maxUnitHp(u.type),u.hp+(fieldRecovery?.get(u.id)??5)+(!unitTransport(u,tileOf(g,u))&&u.veteranTraits?.includes('medicine')?3:0));}
  if(actions)maintainFortresses(g,20);
  governorsTurn(g,event);cityStatesTurn(g,{addUnit,defenseExperience,deploymentFree,event,damage,heritageDamage,unitStrength,applyAction,attackTargets,reachable,movementAllowance,visual,canQueueQuest:(p,item)=>questQueueItem(g,p,item)});cleanUnits(g);espionageTurn(g,event);advanceExpeditions(g);tourismTurn(g);religionTurn(g);courtTurn(g,event,{allowBorderExit,boost});diplomacyTurn(g,event,{finance:p=>militaryFinance(g,p)});evaluate(g,()=>{const pc=new Map(),pl=new Map(),yc=new Map(),fc=new Map(),sc=new Map(),vc=new Map();const yieldsOf=p=>{let v=yc.get(p.id);if(!v)yc.set(p.id,v=empireYields(g,p));return v;};const financeOf=p=>{let v=fc.get(p.id);if(!v)fc.set(p.id,v=financeState(g,p,yieldsOf(p)));return v;};const scoreOf=(_g,o)=>{let v=sc.get(o.id);if(v===undefined)sc.set(o.id,v=score(g,o));return v;};const victoryOf=o=>{let v=vc.get(o.id);if(!v)vc.set(o.id,v=victoryProgress(g,o));return v;};attitudeTurn(g,{emit:event,score:scoreOf,finance:financeOf,personality:p=>{if(!pc.has(p.id))pc.set(p.id,personality(g,p));return pc.get(p.id);},plan:p=>{if(!pl.has(p.id))pl.set(p.id,developmentPlan(g,p));return pl.get(p.id);},assess:(p,o)=>knownMilitaryAssessment(g,p,o),victory:victoryOf,yields:yieldsOf});});settleDiplomaticMilestones(g);settleDiplomaticFavor(g,suzerain);congressTurn(g,event,ageRecord,playerResources);refreshVisibility(g);ageTurn(g,{event,boost,addUnit,unitDeployment,allowBorderExit});evaluate(g,()=>{checkVictory(g);recordHistory(g);});
}
function recordHistory(g){evaluate(g,()=>{
  const extra=extraReviewDue(g),review=[];
  const routes=new Map(),recruits=new Map(),religion=new Map();
  const cityGroups=g.players.map(p=>ownedCities(g,p));
  if(extra){
    for(const r of g.routes)routes.set(r.owner,(routes.get(r.owner)||0)+1);
    for(const r of Object.values(g.heritage.recruited))recruits.set(r.owner,(recruits.get(r.owner)||0)+1);
    for(const o of g.players)if(o.alive){
      const counts=new Map(),own=cityGroups[o.id];
      for(const c of own)if(g.players[c.religion])counts.set(c.religion,(counts.get(c.religion)||0)+1);
      for(const [id,n] of counts)if(n>own.length/2)religion.set(id,(religion.get(id)||0)+1);
    }
  }
  const players=g.players.map(p=>{
    const cities=cityGroups[p.id],y=empireYields(g,p);
    if(extra){
      let districts=0,buildings=0,wonders=0;
      for(const c of cities){districts+=c.districts.length;for(const key of c.buildings){if(WONDERS[key])wonders++;else buildings++;}}
      review.push([y.food,y.production,y.faith,y.gold,round(p.faith),p.techs.length,p.civics.length,districts,buildings,wonders,
        routes.get(p.id)||0,y.tourism,domesticTourists(p,g),visitingTourists(p),p.diplomaticPoints||0,p.spaceStage||0,
        g.players.filter(o=>o.id!==p.id&&o.alive&&p.relations[o.id]?.status==='war').length,eraScore(p),
        recruits.get(p.id)||0,Object.keys(p.governors.roster).length,religion.get(p.id)||0]);
    }
    return {id:p.id,score:score(g,p),cities:cities.length,population:sum(cities,'population'),science:y.science,culture:y.culture,gold:Math.round(p.gold),military:ownedUnits(g,p).filter(u=>!UNITS[u.type].civilian).length,alive:p.alive};
  });
  g.history.push({turn:g.turn,players});
  if(extra)recordExtraReview(g,review);
});}

function projectUnit(g,u,view=-1){
  const safe={...u,...heritageUnitIdentity(u)};if(safe.zocUntil!==undefined){if(safe.zocUntil<=gameTime(g))delete safe.zocUntil;else safe.zocActive=true;}if(view>=0&&u.owner!==view)delete safe.moveOrder;if(view>=0&&u.owner!==view){delete safe.recruitmentCity;delete safe.supplyShortage;delete safe.supplyDebt;delete safe.voyage;delete safe.tradeHome;delete safe.concertHistory;}if(view>=0&&u.owner!==view)delete safe.heritageEffects;if(view>=0&&u.owner!==view)delete safe.airPatrolCity;if(view>=0&&u.owner!==view&&u.linkedUnit!==undefined&&!visibleSet(g.players[view]).has(linkedPartner(g,u)?.tile))delete safe.linkedUnit;if(view>=0&&u.owner!==view&&u.envoy)safe.envoy={protected:u.envoy.protected,state:u.envoy.state};const activity=u.activity;if(!activity||view<0||u.owner===view)return safe;
  const visible=visibleSet(g.players[view]);
  if(['move','rebase'].includes(activity.action.type))return {...safe,activity:visible.has(activity.from)&&visible.has(activity.to)?{action:{type:activity.action.type},from:activity.from,to:activity.to,started:activity.started,ends:activity.ends}:null};
  return {...safe,activity:null};
}
const transportStatus=(g,u)=>{const transport=unitTransport(u,tileOf(g,u));return {embarked:!!transport,transport};};
export function observation(g,p,options={}){return withObservedEpochSpecs(()=>evaluate(g,()=>{
  if(options.onlyUnit!==undefined){
    const legalActions=legalActionsInternal(g,p,options);
    const airCells=options.includeNeutralAttacks?airStrikeCells(g,p,g.units.find(u=>u.id===options.onlyUnit)):undefined;
    return airCells?{legalActions,airCells}:{legalActions};
  }
  const obs=observationInternal(g,p,{nativeRoutes:true,...options});
  // A dispatched envoy immediately occupies its spawn, just like a purchased unit.
  if(!p.manual&&options.nativeRoutes!==false){
    for(const action of obs.legalActions){
      if(action.type!=='sendEnvoy'&&action.type!=='peace')continue;
      const {spawn}=envoyDispatch(g,p,action.player,action.enemy);
      if(spawn&&p.visible.includes(spawn.id))action.hint={...action.hint,deploymentTile:spawn.id};
    }
  }
  // A relief project is conditional, never a legal standalone command. Do not
  // expose it to manual clients or waive a reservation held by a queued order.
  if(!p.manual&&options.nativeRoutes!==false&&p.spaceStage!=null){
    const item=nextSpaceProject(g,p);
    const home=item&&ownedCities(g,p).find(c=>c.production?.item===item);
    const choices=home&&obs.legalActions.filter(a=>a.type==='produce');
    if(home&&choices.some(a=>a.city===home.id&&a.hint.emergency&&a.hint.military)){
      const relief=[];
      for(const c of ownedCities(g,p)){
        if(c===home||c.production||!choices.some(a=>a.city===c.id&&!a.hint.emergency&&!a.hint.captureNeeded))continue;
        if(!itemReady(g,p,c,item,home))continue;
        const turns=Math.ceil(Math.max(0,productionCost(g,item,p,c)-c.storedProduction-shelvedProgress(c,item,null))/Math.max(.01,productionRate(g,c,{item})));
        relief.push({type:'produce',city:c.id,item,hint:{kind:'project',scienceGoal:true,turns:Math.max(1,turns),releaseCity:home.id}});
      }
      if(relief.length)obs.spaceRelief=relief;
    }
  }
  contactExploration(g,p,obs);
  showSupply(g,obs.units,p.id,false);
  // Only the native seat gets its own assignments. Exclude forecasts, enemy records and stale objectives.
  if(!p.manual&&p.aiState?.ops?.length){
    const troops=new Map(obs.units.map(u=>[u.id,u]));
    obs.operations=p.aiState.ops.filter(op=>p.relations[op.enemy]?.status==='war'&&p.knownCities?.[op.city]?.owner===op.enemy&&
      p.knownCities[op.city].tile===op.tile&&obs.cities.some(c=>c.tile===op.rally)).map(({city,tile,rally,state,members,support})=>{
      const ids=members.filter(id=>troops.has(id));
      const center=state==='gather'?rally:marchCenter(g.map,ids.map(id=>troops.get(id)),tile);
      return {city,tile,rally,state,center,members:ids,...(troops.has(support)?{support,infantry:ids.filter(id=>siegeSupportEligible(troops.get(id).type))}:{})};
    });
  }
  return obs;
}));}
function committedUpgradeGold(g,p){
  const pending=new Map();
  for(const u of ownedUnits(g,p))if(u.activity?.action.type==='upgrade')pending.set(u.id,u.activity.action);
  for(const entry of g.realtime?.queues?.[p.id]||[])if(entry.action.type==='upgrade'&&!pending.has(entry.action.unit))pending.set(entry.action.unit,entry.action);
  let total=0;for(const [id,a]of pending){const u=g.units.find(u=>u.id===id&&u.owner===p.id);if(u&&successorsFor(p,u.type).includes(a.item))total+=unitUpgradeCost(g,u.type,a.item,p);}
  return total;
}
function committedDiplomacyGold(g,p){
  // Reserve voluntary outgoing quotes, never an unaccepted foreign demand.
  const envoys=new Map(ownedUnits(g,p).filter(u=>u.type==='envoy'&&u.hp>0).map(u=>[u.id,u])),counted=new Set();
  const quote=terms=>['concession','surrender'].includes(terms?.mode)&&Number.isFinite(terms.gold)?Math.max(0,terms.gold):0;
  const valid=u=>{
    const e=u?.envoy,opponent=e?.purpose==='jointWar'?e.enemy:e?.target,capital=g.cities.find(c=>c.id===e?.capital);
    return e&&g.players[e.target]?.alive&&capital?.owner===e.target&&campaignFor(g,p.id,opponent)?.id===e.warId&&(e.purpose==='jointWar'?jointWarAllowed(g,p.id,e.target,e.enemy,e.warId):p.relations[e.target]?.status==='war');
  };
  let total=0;
  for(const offer of g.diplomacy?.proposals||[]){
    const u=envoys.get(offer.envoy);
    if(offer.from!==p.id||offer.status!=='pending'||offer.expiresAt<gameTime(g)||!u||counted.has(u.id)||u.envoy?.state!=='arrived'||u.envoy.target!==offer.to||u.tile!==g.cities.find(c=>c.id===u.envoy.capital)?.tile||!valid(u))continue;
    total+=quote(offer.terms);counted.add(u.id);
  }
  for(const u of envoys.values())if(valid(u)&&!counted.has(u.id)&&(u.envoy?.state==='travelling'||u.envoy?.state==='arrived'&&!u.envoy.proposal&&u.tile===g.cities.find(c=>c.id===u.envoy.capital)?.tile))total+=quote(u.envoy.terms);
  for(const {action:a}of g.realtime?.queues?.[p.id]||[]){
    if(!['sendEnvoy','peace'].includes(a.type))continue;
    const other=g.players[a.player],opponent=a.enemy??a.player,budget=envoyBudget(g,p.id,opponent);
    if(!other?.alive||budget.cooldown>0||envoyDispatch(g,p,a.player,a.enemy,budget).reason)continue;
    try{total+=10+quote(normalizeTerms(a.terms??(a.enemy===undefined?recommendedTerms(g,p,a.player):recommendedAidTerms(g,p))));}catch{}
  }
  return total;
}
function observationInternal(g,p,options){
  const visible=new Set(p.visible),known=new Set(p.explored);
  return {freeCities:g.cities.filter(c=>isFreeCity(c)&&visible.has(c.tile)).map(c=>({id:c.id,name:c.name,tile:c.tile,owner:c.owner,population:c.population,hp:c.hp,walls:c.walls,...freeCityView(g,c,p.id)})),scienceRace:spaceRaceView(g,p.id),naturalWonders:naturalWonderView(g,p.id),climate:climateView(g,p.id,usesPowerGrid(g)?powerGridFor(g,p).fuelByCity:null),greatPeople:heritageView(g,p),congress:congressView(g,p.id,()=>powerGridFor(g,p).fuelByCity),governors:governorView(g,p.id),cityStates:cityStatesView(g,p.id),espionage:espionageView(g,p.id),cyber:cyberView(g,p.id),epoch:epochView(g,p),opinion:opinionView(g,p.id),tourism:tourismView(g,p.id),court:courtView(g,p.id),diplomacy:publicDiplomacy(g,p.id),fortresses:fortressStatus(g,p),playMode:g.settings?.playMode??(g.realtime?'realtime':'turns'),realtime:g.realtime?{time:g.realtime.time,period:g.realtime.period,nextEconomy:g.realtime.nextEconomy}:undefined,religions:religionView(g),religionIntelligence:religionIntelligence(g,p?.id??-1,{cityYields,empireYields,resources:playerResources,finance:militaryFinance}),protocol:VERSION,turn:g.turn,maxTurns:g.maxTurns,seed:g.seed,world:{width:g.map.width,height:g.map.height,wrapX:!!g.map.wrapX},player:{id:p.id,naturalDiscoveries:p.naturalDiscoveries,name:p.name,diplomaticFavor:p.diplomaticFavor,diplomaticFavorIncome:diplomaticFavorIncome(g,p,suzerain),diplomaticLedger:diplomaticLedger(g,p),aiAlgorithm:g.settings.aiAlgorithm,eraScore:eraScore(p),focus:p.focus,leaderKey:leaderFor(p).key,leaderRulesVersion:p.leaderRulesVersion,leaderAbility:p.leaderAbility,doctrine:p.doctrine||'balanced',strategy:p.strategy||'adaptive',plan:{...developmentPlan(g,p),campaign:campaignPosture(g,p,developmentPlan(g,p))},gold:p.gold,finance:militaryFinance(g,p),committedGold:committedUpgradeGold(g,p)+committedDiplomacyGold(g,p),faith:p.faith,techs:p.techs,civics:p.civics,research:p.research,researchProgress:p.researchProgress,civic:p.civic,civicProgress:p.civicProgress,...(p.researchQueue?{researchQueue:p.researchQueue}:{}),...(p.civicQueue?{civicQueue:p.civicQueue}:{}),government:p.government,policies:p.policies,politics:politicalStatus(g,p),resources:playerResources(g,p),strategicStock:stockSummary(g,p,playerResources(g,p),cachedCommittedStock(g,p)),villageResources:{...p.villageResources},pantheon:p.pantheon,beliefs:p.beliefs,religion:p.religion,religionParent:p.religionParent,affiliation:affiliationStatus(g,p),spaceStage:p.spaceStage,victory:victoryProgress(g,p),nuclearStockpile:nuclearStock(p),thermonuclearStockpile:nuclearStock(p,'hydrogenbomb'),nuclearProjects:p.nuclearProjects||[],pendingNuclearCells:committedNuclearCells(g,p),committedNukes:(g.realtime?.queues?.[p.id]||[]).filter(q=>q.action.type==="nuke"&&q.action.item!=='hydrogenbomb').length,committedFusion:(g.realtime?.queues?.[p.id]||[]).filter(q=>q.action.type==='nuke'&&q.action.item==='hydrogenbomb').length,tradeCapacity:tradeCapacity(g,p),...(usesTraders(g)?{traderSlots:traderSlotsUsed(g,p),tradingPosts:p.tradingPosts||[]}:{}),tradeRoutes:g.routes.filter(r=>r.owner===p.id).length,...(usesStateTrade(g)?{routes:ownTradeRoutes(g,p.id)}:{}),yields:empireYields(g,p)},cities:ownedCities(g,p).map(c=>{const yields=cityYields(g,c),wallRepair=wallRepairStatus(g,c);return {...c,...(wallRepair?{wallRepair}:{}),underSiege:cityUnderSiege(g,c),opinion:projectCityOpinion(g,c,p.id),growthStatus:cityGrowth(g,c,yields),loyaltyStatus:currentLoyaltyView(g,c,p.id),yields,productionBaseItem:baseItem(c.production?.item),productionMilitary:!!UNITS[c.production?.item]&&!UNITS[c.production.item].civilian,productionCapture:!!UNITS[c.production?.item]&&occupationUnit(c.production.item),productionDomain:UNITS[c.production?.item]?.domain||'land',productionSiege:!!UNITS[c.production?.item]?.siege};}),units:ownedUnits(g,p).map(u=>({...u,baseItem:baseItem(u.type),citySheltered:citySheltersUnit(g,u),garrisonThreat:citySheltersUnit(g,u)&&g.units.some(e=>e.owner!==u.owner&&visible.has(e.tile)&&atWar(g,p.id,e.owner)&&!UNITS[e.type].civilian&&distance(g,tileOf(g,u),tileOf(g,e))<=3),...transportStatus(g,u),domain:UNITS[u.type].domain||'land',civilian:!!UNITS[u.type].civilian,ranged:unitHasRanged(p,u.type)&&!unitTransport(u,tileOf(g,u)),movementAllowance:movementAllowance(g,u),siege:!!UNITS[u.type].siege,siegeTier:UNITS[u.type].siegeTier||0,range:unitTransport(u,tileOf(g,u))?1:attackRange(g,u),maxHp:maxUnitHp(u.type),canCapture:occupationUnit(u.type)&&!unitTransport(u,tileOf(g,u)),fleet:fleetStatus(g,u,p.id),airCapacity:carrierCapacity(u)||undefined,deck:UNITS[u.type].airCapacity?deckAircraft(g,u).map(v=>v.id):undefined,strength:unitStrength(g,u)})),tiles:g.map.tiles.filter(t=>known.has(t.id)).map(real=>{const t=rememberedTile(p,real),projected={...publicEncounterTile(t,p.id),...naturalTileProjection(g,p,t),archaeology:archaeologyAt(g,p,t,{live:visible.has(t.id)}),battlefield:battlefieldAt(g,p,t,{live:visible.has(t.id)}),weather:visible.has(t.id)?climateTileState(g,real):undefined};return {...projected,resource:resourceRevealed(t.resource,p)?t.resource:null,visible:visible.has(t.id),yields:tileYield(projected,p,g)};}),opponents:g.players.filter(o=>p.met.includes(o.id)).map(o=>({id:o.id,name:o.name,alive:o.alive,score:score(g,o),victory:victoryProgress(g,o),eraScore:eraScore(o),era:civilizationEra(o),relation:p.relations[o.id],cities:g.cities.filter(c=>c.owner===o.id&&visible.has(c.tile)).map(c=>({id:c.id,name:c.name,tile:c.tile,population:c.population,hp:c.hp,walls:c.walls,wallLevel:WALL_TIERS.indexOf(cityWallTier(c)),wallMax:wallCapacity(c)}))})),rememberedCities:Object.values(p.knownCities||{}).map(c=>({...c,...(p.cityAppearances?.[c.id]?{appearance:{...p.cityAppearances[c.id]}}:{})})),enemies:g.units.filter(u=>u.owner!==p.id&&visible.has(u.tile)&&unitDetected(g,u,p.id)).map(u=>({...projectUnit(g,u,p.id),...transportStatus(g,u),canCapture:occupationUnit(u.type)&&!unitTransport(u,tileOf(g,u)),strength:unitCombatProfile(g,u,true,null,{viewer:p.id}).strength})),legalActions:legalActions(g,p,options),memory:p.memory};
}
function relationViews(g,p){const context=geopoliticalContext(g,p,{cached:true});return Object.fromEntries(Object.entries(p.relations).map(([id,r])=>[id,p.met.includes(+id)&&g.players[id]?.alive?{...r,bordersClosed:g.players[id].civics.includes('empire'),...diplomaticSummary(g,p,g.players[id],context)}:{...r}]));}
function publicCapital(g,viewer,other){
  const known=viewer&&viewer.id!==other.id?(Object.values(viewer.knownCities||{}).find(c=>c.owner===other.id&&c.isCapital)||viewer.knownCities?.[other.capital]):g.cities.find(c=>c.id===other.capital);
  return known?{tile:known.tile,name:known.name,owner:known.owner}:null;
}
function visibleDistrict(g,district){
  if(!district)return district;
  const city=citiesById(g).get(district.city),variant=districtVariant(g.players[city?.owner],district.item,g);
  return {...district,stage:districtStage(district.item,city),...(variant?{variant:variant.id}:{})};
}
// Only physical, visible building stages are public; costs and queues stay private.
function activeConstructionTiles(g){
 const result=new Map();if(g.winner)return result;
 for(const c of g.cities){const work=c.production,t=work&&g.map.tiles[work.tile];const kind=PRODUCTION[work?.item]?.kind;if(!work||work.repair||(kind!=='wonder'&&kind!=='district')||g.wonders[work.item]||!Number.isInteger(work.tile)||!t||t.owner!==c.owner||t.district)continue;
  const variant=kind==='district'&&districtVariant(g.players[c.owner],work.item,g)?.id;
  result.set(t.id,{item:work.item,city:c.id,kind,...(variant?{variant}:{}),stage:work.progress/Math.max(1,work.cost)<.25?'started':'building'});
 }
 return result;
}
export function snapshot(g,view=-1,options={}){
  // Evaluation may update derived city data. When isolateWorld is requested, run in
  // zero-mutation readOnly mode so the live world stays untouched without JSON round-trip.
  return evaluate(g,()=>{
    const state=snapshotInternal(g,view,options,visualJournal(g));
    // Map metadata is immutable in StateTransport. Exploration changes this field.
    state.geography=visibleGeography(g,view,state.map.tiles);
    if(view>=0)state.worldFirsts=state.worldFirsts.filter(item=>Array.isArray(g.firstAudience?.[item])&&g.firstAudience[item].includes(view));
    // Retain seat indexes for turn handoffs, without identifying anybody through
    // auxiliary panels or tooltips before contact. The finished-game review is public.
    if(view>=0&&!g.winner){
      const known=new Set([view,...g.players[view].met]);
      state.players=state.players.map(o=>known.has(o.id)?o:{
        id:o.id,alive:o.alive,manual:o.manual,name:'未相遇文明',short:'未相遇文明',symbol:'?',color:'#869292'
      });
      for(const r of state.religions.religions)if(!known.has(r.founder)&&r.parent!=null)r.name=RELIGIONS[r.key].name+' · 支派';
    }
    showSupply(g,state.units,view,true);
    if(g.settings.fieldLogistics===1)for(const t of state.map.tiles)if(t.depot&&!t.hidden&&t.visible!==false&&(view<0||t.depot.owner===view)){
      t.depotOnline=!!supplyFor(g,g.players[t.depot.owner])?.active.includes(t.id);
    }
    // Keep the owner's visible quotes outside the city memo shared across views.
    const buyer=g.players[view];
    if(buyer?.manual)for(const city of state.cities)if(city.owner===view){
      city.tilePurchases=[];city.tilePurchaseRoutes=[];
      for(const t of tilesInRange(g.map,tileOf(g,city),3)){
        if(!state.map.tiles[t.id]?.visible||state.map.tiles[t.id].hidden)continue;
        const quote=purchaseQuote(g,buyer,city,t);
        if(quote)(quote.via===undefined?city.tilePurchases:city.tilePurchaseRoutes).push(quote);
      }
      const {next,threshold}=borderGrowth(g,buyer,city,true),rate=city.yields?.culture;
      city.tileGrowth=next&&state.map.tiles[next.id]?.visible&&rate>0?
        {tile:next.id,turns:Math.max(1,Math.ceil((threshold-city.culture)/rate))}:null;
    }
    // Send null explicitly: a state delta cannot remove an omitted field.
    if(view>=0)state.victoryThreat=victoryThreatFor(state,view,developmentFactor(g,0));
    const outcome=victoryOutcomeFor(state,view);
    if(outcome)state.victoryOutcome=outcome;
    // Only the owner (or an omniscient observer) may see an unannounced queued wonder.
    for(const player of state.players)if(view<0||player.id===view){
      const claims=wonderReservations(g,g.players[player.id]);
      if(claims.size)player.wonderReservations=Object.fromEntries(Array.from(claims,([item,city])=>[item,city.id]));
    }
    return state;
  },{readOnly:!!options.isolateWorld});
}
// Only the owner and observers get the workshop rows. Quote one more copy
// at today's rates without mutating the player, their queue or their balance.
function previewRecruitment(g,p,c,rows){
  if(!civ6Rules(g))return rows;
  for(const row of rows){
    const {item,currency}=row;
    if(item!=='settler'&&item!=='builder')continue;
    if(item==='builder'&&currency==='faith'&&g.settings.openingPace!==1)continue;
    const separate=item==='builder'&&!!currency;
    const count=(separate?p.buildersPurchased:p.unitsTrained?.[item])||0;
    const next=separate?{...p,buildersPurchased:count+1}:{...p,unitsTrained:{...p.unitsTrained,[item]:count+1}};
    const nextCost=currency==='gold'?goldPurchaseQuote(g,next,item,c).cost:
      currency==='faith'?civilianFaithCost(g,next,item):orderCost(g,c,{item,cost:productionCost(g,item,next,c)});
    row.recruitment={count,nextCost};
    if(!currency&&c.production?.item===item)row.cost=orderCost(g,c);
  }
  return rows;
}
function snapshotInternal(g,view,{manualOptionsOnly=false,memo=null},journal){
  const M=(key,fn)=>{if(!memo)return fn();if(memo.has(key))return memo.get(key);const value=fn();memo.set(key,value);return value;};
  const cache=evaluationCaches.get(g);
  // Yield evaluation assigns worked tiles; capture both after evaluation, including on memo hits.
  const cityDetails=(c,wallRepair=wallRepairStatus(g,c))=>isFreeCity(c)?{yields:freeCityEconomy(g,c),power:cityPower(g,c),worked:[],options:[]}:M('city:'+c.id+':'+c.owner+':'+(c.production?.item??'')+':'+!!c.production?.funded+(wallRepair?':'+wallRepair.damage+':'+wallRepair.seconds+':'+wallRepair.underSiege:''),()=>{
    const paused=c.production?.item===WALL_REPAIR&&!wallRepair?.ready;
    const yields=cityYields(g,c),worked=[...(cityWorked(g,c)||[])],specAssigned=cache?.readOnly&&cache.specialistsByCity.has(c.id)?cache.specialistsByCity.get(c.id):undefined;
    return {yields,worked,...(wallRepair?{wallRepair}:{}),...(specAssigned!==undefined?{specialistsAssigned:specAssigned}:{}),power:cityPower(g,c),themed:cityMuseumThemed(g,c),cityStateYields:cityStateBonuses(g,c),stockBlocked:manualOptionsOnly&&!g.players[c.owner].manual?undefined:stockBlocked(g,g.players[c.owner],c),growthStatus:cityGrowth(g,c,yields),options:manualOptionsOnly&&!g.players[c.owner].manual?[]:previewRecruitment(g,g.players[c.owner],c,productionOptions(g,g.players[c.owner],c,{allSites:true})),purchases:manualOptionsOnly&&!g.players[c.owner].manual?[]:previewRecruitment(g,g.players[c.owner],c,cityPurchases(g,g.players[c.owner],c)),productionStatus:c.production?{cost:orderCost(g,c),rate:productionRate(g,c),funded:!!c.production.funded,...(paused?{paused:true}:{}),turns:paused?null:Math.max(1,Math.ceil(Math.max(0,orderCost(g,c)-c.production.progress)/Math.max(.01,productionRate(g,c))))}:null};
  });
  const p=g.players[view],visible=p?new Set(p.visible):null,known=p?new Set(p.explored):null,constructions=activeConstructionTiles(g);
  const resourceViewer=p||{techs:[...new Set(g.players.flatMap(player=>player.techs))]};
  const projectTile=t=>{
    if(p&&!known.has(t.id))return {id:t.id,q:t.q,r:t.r,col:t.col,row:t.row,hidden:true};
    const seen=!p||visible.has(t.id),memory=p?rememberedTile(p,t):t;
    // publicEncounterTile yields a fresh record. Extend it directly rather
    // than copying the whole tile a second time on every rendered update.
    const tile=Object.assign(publicEncounterTile(memory,p?.id),naturalTileProjection(g,p||null,memory));
    tile.archaeology=p?archaeologyAt(g,p,memory,{live:seen}):archaeologyAt(g,null,t);
    if(!p)tile.resource=resourceRevealed(t.resource,resourceViewer)?t.resource:null;
    tile.weather=seen?climateTileState(g,t):undefined;
    if(p)tile.construction=seen?constructions.get(t.id):undefined;
    tile.district=seen?visibleDistrict(g,memory.district):memory.district;
    if(p){
      tile.resource=resourceRevealed(memory.resource,p)?memory.resource:null;
      tile.visible=seen;
    }else tile.construction=constructions.get(t.id);
    return tile;
  };
  const rememberedCities=p?Object.values(p.knownCities||{}).filter(c=>Number.isInteger(c.tile)&&g.map.tiles[c.tile]&&c.owner!==view&&!visible.has(c.tile)).map(c=>({id:c.id,name:c.name,owner:c.owner,tile:c.tile,isCapital:!!c.isCapital,remembered:true,...(p.cityAppearances?.[c.id]?{appearance:{...p.cityAppearances[c.id]}}:{})})):[];
  return {freeCityFaction:FREE_CITY_FACTION,worldFirsts:g.worldFirsts?.slice()||[],scienceRace:spaceRaceView(g,view),naturalWonders:naturalWonderView(g,view),climate:climateView(g,view,view>=0&&usesPowerGrid(g)?powerGridFor(g,g.players[view]).fuelByCity:null),ages:agesView(g),greatPeople:p?heritageView(g,p,true):{catalogue:heritageView(g,g.players[0],true).catalogue},rememberedCities,congress:congressView(g,view,()=>powerGridFor(g,p).fuelByCity),governors:governorView(g,view),cityStates:cityStatesView(g,view),espionage:espionageView(g,view),cyber:cyberView(g,view),opinion:opinionView(g,view),tourism:tourismView(g,view),tradeRoutes:visibleTradeRoutes(g,view),court:courtView(g,view),diplomacy:publicDiplomacy(g,view),realtime:g.realtime?{version:1,time:g.realtime.time,period:g.realtime.period,nextEconomy:g.realtime.nextEconomy}:undefined,religions:religionView(g),religionIntelligence:religionIntelligence(g,p?.id??-1,{cityYields,empireYields,resources:playerResources,finance:militaryFinance}),visuals:visualSnapshot(g,view,visible,journal),version:g.version,id:g.id,seed:g.seed,turn:g.turn,maxTurns:g.maxTurns,winner:g.winner,map:{roadRules:g.map.roadRules,width:g.map.width,height:g.map.height,type:g.map.type,riverVersion:g.map.riverVersion,wrapX:g.map.wrapX,tiles:g.map.tiles.map(t=>!p?{...publicEncounterTile(t),...naturalTileProjection(g,null,t),archaeology:archaeologyAt(g,null,t),battlefield:battlefieldAt(g,null,t),resource:resourceRevealed(t.resource,resourceViewer)?t.resource:null,weather:climateTileState(g,t),district:visibleDistrict(g,t.district),construction:constructions.get(t.id)}:!known.has(t.id)?{id:t.id,q:t.q,r:t.r,col:t.col,row:t.row,hidden:true}:((memory=>({...publicEncounterTile(memory,p?.id),...naturalTileProjection(g,p,memory),archaeology:archaeologyAt(g,p,memory,{live:visible.has(t.id)}),battlefield:battlefieldAt(g,p,memory,{live:visible.has(t.id)}),weather:visible.has(t.id)?climateTileState(g,t):undefined,construction:visible.has(t.id)?constructions.get(t.id):undefined,district:visible.has(t.id)?visibleDistrict(g,memory.district):memory.district,resource:resourceRevealed(memory.resource,p)?memory.resource:null,visible:visible.has(t.id)}))(rememberedTile(p,t))))},players:g.players.map(o=>({id:o.id,name:o.name,short:o.short,leader:leaderFor(o).name,leaderKey:leaderFor(o).key,leaderRulesVersion:o.leaderRulesVersion,color:o.color,secondaryColor:o.secondaryColor||deriveSecondary(o.color),symbol:o.symbol,trait:o.trait,description:o.description,focus:o.focus,alive:o.alive,...(!p||o.id===view||p.met.includes(o.id)?{publicProgress:M('progress:'+o.id,()=>{const y=empireYields(g,o);return {science:y.science,culture:y.culture,techs:o.techs.length,civics:o.civics.length};}),score:M('score:'+o.id,()=>score(g,o)),victory:M('victory:'+o.id,()=>victoryProgress(g,o)),eraScore:eraScore(o),era:civilizationEra(o),age:ageView(o,!p||o.id===view),capitalIntelligence:M('capital:'+o.id,()=>publicCapital(g,p,o))}:{}),...(!p||o.id===view?{fortresses:M('forts:'+o.id,()=>fortressStatus(g,o)),tradeCapacity:M('tradecap:'+o.id,()=>tradeCapacity(g,o)),...(usesTraders(g)?{traderSlots:traderSlotsUsed(g,o),tradingPosts:o.tradingPosts||[]}:{}),warWeariness:o.warWeariness||0,envoyReadyAt:o.envoyReadyAt||0,greatPeople:heritageView(g,o),heritageEffects:o.heritageEffects,diplomaticFavor:o.diplomaticFavor,diplomaticFavorIncome:diplomaticFavorIncome(g,o,suzerain),diplomaticLedger:diplomaticLedger(g,o).filter(a=>p||!a.source.startsWith('congress:')||a.source.endsWith(':target')),leaderAbility:o.leaderAbility,doctrineReadyAt:o.doctrineReadyAt||0,doctrine:o.doctrine||'balanced',strategy:o.strategy||'adaptive',plan:M('plan:'+o.id,()=>({...developmentPlan(g,o),campaign:campaignPosture(g,o,developmentPlan(g,o))})),naturalDiscoveries:o.naturalDiscoveries,gold:o.gold,finance:M('finance:'+o.id,()=>militaryFinance(g,o)),spaceStage:o.spaceStage,spaceLaunchDone:o.spaceLaunchDone,nuclearStockpile:nuclearStock(o),thermonuclearStockpile:nuclearStock(o,'hydrogenbomb'),nuclearProjects:o.nuclearProjects||[],faith:o.faith,techs:o.techs,civics:o.civics,research:o.research,researchProgress:o.researchProgress,civic:o.civic,civicProgress:o.civicProgress,...(o.researchQueue?{researchQueue:o.researchQueue}:{}),...(o.civicQueue?{civicQueue:o.civicQueue}:{}),scienceBank:(o.scienceBank||0)+(o.heritageScienceReserve||0),cultureBank:(o.cultureBank||0)+(o.heritageCultureReserve||0),boosts:o.boosts,inspirations:o.inspirations,government:o.government,policies:o.policies,epochState:o.epochState?{legacies:o.epochState.legacies,buffs:o.epochState.buffs}:undefined,epochWonder:o.epochWonder,epoch:M('epoch:'+o.id,()=>epochView(g,o)),politics:M('politics:'+o.id,()=>politicalStatus(g,o)),met:o.met,relations:M('relations:'+o.id,()=>relationViews(g,o)),pantheon:o.pantheon,beliefs:o.beliefs,religion:o.religion,religionParent:o.religionParent,affiliation:affiliationStatus(g,o),yields:M('yields:'+o.id,()=>empireYields(g,o)),resources:M('resources:'+o.id,()=>playerResources(g,o)),strategicStock:stockRules(g)?M('stock:'+o.id,()=>stockLedger(g,o,playerResources(g,o),supplyTrace(g,o),cachedCityStateSupplies(g,o),cachedCommittedStock(g,o))):undefined,...(o.intel?{intel:intelView(g,o)}:{})}:{}),driver:o.driver,manual:o.manual,...(p&&o.id!==view&&o.attitudes?.[view]?{attitudeToward:attitudeView(g,o,view)}:{}),explored:p&&o.id!==view?undefined:o.explored,visible:p&&o.id!==view?undefined:o.visible})),cities:g.cities.filter(c=>!p||c.owner===view||visible.has(c.tile)).map(c=>({...c,...(isFreeCity(c)?{freeCity:freeCityView(g,c,view),originalOwner:!p||c.originalOwner===view||p.met.includes(c.originalOwner)?c.originalOwner:undefined}:{}),...(!p||c.owner===view?{underSiege:cityUnderSiege(g,c)}:{}),opinion:projectCityOpinion(g,c,view),specialistSlots:!isFreeCity(c)&&(!p||c.owner===view)?specialistSlots(g,c):undefined,loyaltyStatus:M('loyalty:'+c.id+':'+c.owner,()=>currentLoyaltyView(g,c,view)),fortressRecruitment:!isFreeCity(c)&&(!p||c.owner===view)?M('recruit:'+c.id+':'+c.owner,()=>fortressRecruitment(g,c)):[],visualEra:c.freeCity?.era??civilizationEra(g.players[c.owner]),wallLevel:Math.max(0,WALL_TIERS.indexOf(cityWallTier(c))),wallMax:wallCapacity(c),...(!p||c.owner===view?cityDetails(c):{production:null,partialProduction:undefined,productionQueue:undefined,occupationPlan:undefined,heritageEffects:undefined,workFocus:undefined,workLocks:undefined,buildings:[],districts:[],worked:[],food:null,culture:null,activity:null})})),units:g.units.filter(u=>!p||u.owner===view||visible.has(u.tile)&&unitDetected(g,u,p.id)).map(u=>({...projectUnit(g,u,view),ranged:unitHasRanged(g.players[u.owner],u.type),...transportStatus(g,u),receivingTreatment:view<0||u.owner===view?receivingTreatment(g,u):undefined,...(view<0||u.owner===view?{upgradeOptions:unitUpgradeOptions(g,g.players[u.owner],u),...(u.owner>=0&&UNITS[u.type].domain==='air'?{airTrainingBase:operationalAirBase(g,g.players[u.owner],u)}:{})}:{}),maxHp:maxUnitHp(u.type),movementAllowance:u.owner===view||view<0?movementAllowance(g,u):undefined,range:fleetRange(g,u,view<0?null:view),fleet:fleetStatus(g,u,view<0?null:view),airCapacity:view<0||u.owner===view?carrierCapacity(u)||undefined:undefined,deck:UNITS[u.type].airCapacity?(view<0||u.owner===view?deckAircraft(g,u).map(v=>v.id):undefined):undefined,strength:unitCombatProfile(g,u,false,null,{viewer:view<0?null:view}).strength})),routes:ownTradeRoutes(g,view),wonders:!p?g.wonders:Object.fromEntries(Object.entries(g.wonders).filter(([key,w])=>visible.has(w.tile)||known.has(w.tile)&&rememberedTile(p,g.map.tiles[w.tile]).district?.item===key).map(([key,w])=>[key,visible.has(w.tile)?{...w,owner:g.cities.find(c=>c.id===w.city)?.owner??w.owner}:{...w,owner:rememberedTile(p,g.map.tiles[w.tile]).owner}])),events:visibleEvents(g,p,visible),history:p?g.history.map(h=>({turn:h.turn,players:h.players.filter(o=>o.id===view)})):g.history,reviewTimeline:matchHistoryView(g),settings:g.settings,lastActions:!p?g.lastActions:g.lastActions.filter(a=>a.player===view)};
}
export function serialize(g,{omitReviewMetrics=false}={}){const {index,...map}=g.map,world={...g};if(omitReviewMetrics)delete world.reviewMetrics;return JSON.stringify({...world,map,cities:g.cities.map(c=>{if(!Object.hasOwn(c,'loyaltyStatus'))return c;const {loyaltyStatus,...rest}=c;return rest;})});}
export function serializeLegacy(g){const {index,...map}=g.map;return JSON.stringify({...g,map},(key,value)=>key==='loyaltyStatus'?undefined:value);}
function restoreVeteranTraining(g){
  const legacy=g.settings.veteranFormationRules===undefined;
  if(!legacy&&g.settings.veteranFormationRules!==VETERAN_FORMATION_RULES)throw Error('Invalid veteran formation rules.');
  for(const u of g.units){
    const traits=u.veteranTraits;
    if(traits===undefined)continue;
    const spec=Object.hasOwn(UNITS,u.type)?UNITS[u.type]:null,domain=spec?.domain||'land';
    if(!Array.isArray(traits)||traits.length>3||new Set(traits).size!==traits.length||traits.some(key=>
      typeof key!=='string'||!Object.hasOwn(VETERAN_TRAITS,key)||(key==='terrain'&&domain!=='land')))throw Error('Invalid veteran training.');
    if(traits.some(key=>VETERAN_TRAITS[key].deckSlot&&(!spec?.airCapacity||
      VETERAN_TRAITS[key].requires&&!traits.includes(VETERAN_TRAITS[key].requires))))throw Error('Invalid carrier promotion.');
    // Returned levies and mutineers retain training although they cannot choose new specializations.
    const capacity=veteranCapacity(u.owner<0?{...u,owner:0}:u);
    if(traits.length<=capacity)continue;
    // The old merge kept the first three unique traits, regardless of actual slots. Do not repair
    // other malformed saves: require real formation/owner, legitimate trait domains and a real rank.
    const ownerValid=Number.isInteger(u.owner)&&(u.owner>=0?g.players[u.owner]?.id===u.owner:
      u.owner===-1?u.mutiny===true:Array.isArray(g.cityStates?.states)&&g.cityStates.states.some(s=>s.id===u.cityState&&cityStateOwner(s.id)===u.owner));
    const wrongDomain=traits.some(key=>{
      const roles=VETERAN_TRAITS[key].roles;
      return roles&&(domain==='sea'?!roles.includes('naval'):!roles.some(role=>role!=='naval'&&role!=='air'));
    });
    if(!legacy||!u.formation||!spec||spec.civilian||spec.consumable||domain==='air'||!ownerValid||
      !Number.isSafeInteger(u.level)||u.level<0||wrongDomain)throw Error('Invalid veteran training.');
    u.veteranTraits=traits.slice(0,capacity);
  }
  g.settings.veteranFormationRules=VETERAN_FORMATION_RULES;
}

// Ordered public milestones survive event-log rotation. No attribution or
// coordinates: the announcing player need not have met the first finisher.
const WORLD_FIRSTS=['atomicbomb','satellite','moon'];
function markWorldFirst(g,item,actor){
  const completed=g.worldFirsts??=[];
  if(completed.includes(item))return;
  completed.push(item);
  if(actor)(g.firstAudience??={})[item]=newsAudience(g,[actor.id]);
}
function restoreWorldFirsts(g){
  if(g.worldFirsts===undefined){
    // Older saves kept the stockpile and flight progress only. A completed
    // Manhattan Project by itself does not mean a device was built.
    if(g.nuclearDebut||g.players.some(p=>p.nuclearStockpile>0)||
       [...g.units,...g.cities].some(o=>o.activity?.nuclearReserved&&(o.activity.action?.item??'atomicbomb')==='atomicbomb'))markWorldFirst(g,'atomicbomb');
    if(g.players.some(p=>p.spaceStage>=1||p.spaceLaunchDone))markWorldFirst(g,'satellite');
    if(g.players.some(p=>p.spaceStage>=2))markWorldFirst(g,'moon');
    return;
  }
  const list=g.worldFirsts;
  if(!Array.isArray(list)||list.length>WORLD_FIRSTS.length||new Set(list).size!==list.length||
     list.some(k=>!WORLD_FIRSTS.includes(k)))throw new Error('Invalid world milestones.');
}
export function restore(text){
  const g=JSON.parse(text);if(g.version!==VERSION||!Array.isArray(g.players)||!g.players.length||g.players.length>MAX_CIVILIZATIONS||!Array.isArray(g.map?.tiles)||g.map.tiles.length>12000||!Array.isArray(g.units)||!Array.isArray(g.cities)||!Number.isFinite(g.turn))throw new Error('存档格式不受支持。');
  if(!Number.isInteger(g.map.width)||!Number.isInteger(g.map.height)||g.map.width<1||g.map.width>150||g.map.height<1||g.map.height>100||g.map.width*g.map.height!==g.map.tiles.length)throw new Error('存档地图大小无效。');
  if(!g.history||!Array.isArray(g.history)||!Array.isArray(g.events)||!g.settings||!Number.isFinite(g.rngState)||g.units.length>2000||g.cities.length>320)throw new Error('存档缺少必要字段。');
  validateExtraReview(g);
  for(const [key,table]of [['rainfall',WORLD_RAINFALL],['resourceAbundance',RESOURCE_ABUNDANCE]])if(g.settings[key]!==undefined&&(typeof g.settings[key]!=='string'||!Object.hasOwn(table,g.settings[key])))throw Error('Invalid saved world generation setting: '+key);
  if(g.settings.nativeTurns!==undefined&&(typeof g.settings.nativeTurns!=='boolean'||g.settings.nativeTurns&&g.settings.playMode!=='turns'))throw Error('Invalid saved native turn mode.');
  if(g.settings.cityPlanningRules!==undefined&&g.settings.cityPlanningRules!==1)throw Error('Invalid city planning rules.');
  if(g.settings.wallRepair!==undefined&&g.settings.wallRepair!==1)throw Error('Invalid wall repair rules.');
  if(g.settings.occupationRules!==undefined&&g.settings.occupationRules!==1)throw Error('Invalid occupation rules.');
  for(const c of g.cities)if(c.occupationPlan!==undefined){
    const plan=c.occupationPlan;
    if(g.settings.occupationRules!==1||!g.players[c.owner]||!Number.isInteger(plan?.remaining)||plan.remaining<1||plan.remaining>OCCUPATION_PERIODS||
       !(plan.policy===null||!c.capturePending&&typeof plan.policy==='string'&&Object.hasOwn(OCCUPATION_POLICIES,plan.policy))||
       !Number.isInteger(c.occupation)||c.occupation<0||c.occupation>3)throw Error('Invalid occupation plan.');
  }
  if(g.settings.barbarians!==undefined&&typeof g.settings.barbarians!=='boolean')throw Error('Invalid saved barbarian setting.');
  if(g.settings.leaderRulesVersion!==undefined&&![1,2].includes(g.settings.leaderRulesVersion))throw Error('Invalid leader rules version.');g.settings.leaderRulesVersion??=1;
  if(g.settings.agendaRules!==undefined&&g.settings.agendaRules!==2)throw Error('Invalid agenda rules version.');
  if(g.settings.districtRules!==undefined&&g.settings.districtRules!==1)throw Error('Invalid district rules version.');
  for(const p of g.players)if(Array.isArray(p.policies))p.policies=p.policies.map(k=>Object.hasOwn(RETIRED_POLICIES,k)?RETIRED_POLICIES[k]:k).filter(k=>k&&POLICIES[k]);
  reconcileHeritagePolicies(g);validatePolitics(g);validateCongress(g);validateCityAppearances(g);
  validateDecks(g);validateClimate(g);
  const validTile=id=>Number.isInteger(id)&&id>=0&&id<g.map.tiles.length;
  for(const u of g.units)if(['zocUntil','revealedUntil'].some(k=>u[k]!==undefined&&(!Number.isFinite(u[k])||u[k]<0||u[k]>gameTime(g)+20.1)))throw Error('Invalid tactical movement expiry.');
  const validCaptureOwner=id=>Number.isInteger(id)&&(id===-1||id>=0&&!!g.players[id]||id<=-2&&g.cityStates?.states.some(s=>cityStateOwner(s.id)===id));
  for(const u of g.units)if(u.capturedFrom!==undefined&&(!validCaptureOwner(u.capturedFrom)||!Number.isInteger(u.captureTurn)||u.captureTurn<1||u.captureTurn>g.turn))throw Error('Invalid civilian capture record.');
  validateDepots(g);
  for(const tile of g.map.tiles)if(tile.fortRelief!==undefined){
    const deadline=tile.fortRelief,turn=deadline?.reliefUntilTurn,time=deadline?.reliefUntilTime;
    const valid=Number.isSafeInteger(turn)&&turn>=0&&turn<=g.turn+FORT_RELIEF.turns||
      Number.isFinite(time)&&time>=0&&time<=gameTime(g)+FORT_RELIEF.seconds;
    if(!valid||Object.keys(deadline).length!==1)throw Error('Invalid fortress relief cooldown.');
  }
  if(g.settings.supplyLines!==undefined&&g.settings.supplyLines!==1)throw Error('Invalid field supply rules.');
  for(const u of g.units)if(u.supplyDebt!==undefined&&(g.settings.supplyLines!==1||u.owner<0||!Number.isInteger(u.supplyDebt)||u.supplyDebt<1||u.supplyDebt>3))throw Error('Invalid field supply debt.');
  for(const u of g.units)if(u.supplyShortage!==undefined&&(u.supplyShortage!==true||!stockRules(g)||u.owner<0||!maintenanceResource(u.type)))throw Error('Invalid unit supply shortage.');
  for(const u of g.units)if(u.concertHistory!==undefined&&(u.type!=='rockband'||!Array.isArray(u.concertHistory)||u.concertHistory.length>3||new Set(u.concertHistory).size!==u.concertHistory.length||u.concertHistory.some(id=>!Number.isInteger(id)||!g.map.tiles[id]))||u.concertLevel!==undefined&&(u.type!=='rockband'||!Number.isInteger(u.concertLevel)||u.concertLevel<0||u.concertLevel>2))throw Error('Invalid concert history.');
  for(const u of g.units)if(u.stance!==undefined&&!['alert','sleep','recover','explore'].includes(u.stance))throw Error('Invalid unit stance.');
  for(const u of g.units)if(u.formation!==undefined&&!['corps','army'].includes(u.formation))throw Error('Invalid unit formation.');
  for(const u of g.units)if(u.moveOrder&&(!g.settings||g.settings.playMode!=='turns'||!validTile(u.moveOrder.destination)||!Number.isInteger(u.moveOrder.issuedTurn)||u.moveOrder.issuedTurn<1||u.moveOrder.issuedTurn>g.turn))throw Error('Invalid saved movement order.');
  for(const u of g.units)if(u.moveOrder?.explore===true&&u.stance!=='explore')delete u.moveOrder;
  for(const u of g.units)if(u.innateTraits!==undefined&&(!Array.isArray(u.innateTraits)||u.innateTraits.length>2||new Set(u.innateTraits).size!==u.innateTraits.length||u.innateTraits.some(k=>!['assault','terrain'].includes(k))))throw Error('Invalid innate veteran traits.');
  for(const u of g.units)if(u.trainedTrait!==undefined&&u.trainedTrait!=='terrain')throw Error('Invalid granted veteran trait.');
  for(const u of g.units)if(u.movementBonus!==undefined&&(!Number.isInteger(u.movementBonus)||u.movementBonus<0||u.movementBonus>1))throw Error('Invalid trained movement bonus.');
  for(const u of g.units)if(u.mutiny!==undefined&&(u.mutiny!==true||u.owner!==-1||UNITS[u.type]?.civilian||(UNITS[u.type]?.domain||'land')!=='land'||UNITS[u.type]?.ranged))throw Error('Invalid military mutiny.');
  restoreVeteranTraining(g);
  // Older recruits could receive barracks XP after their rank was calculated.
  // Validate saved traits first, then repair earned ranks without granting a heal.
  for(const u of g.units)if(u.hp>0&&UNITS[u.type]&&!UNITS[u.type].civilian&&!UNITS[u.type].consumable&&
    Number.isSafeInteger(u.level)&&u.level>=0&&Number.isSafeInteger(u.xp)&&u.xp>=(u.level+1)*VETERAN_RANK_XP)addUnitExperience(u,0);
  validatePurchaseTempo(g);
  if(g.map.tiles.some((t,i)=>t.id!==i||!Number.isFinite(t.q)||!Number.isFinite(t.r))||g.players.some((p,i)=>p.id!==i||!Array.isArray(p.techs)||!Array.isArray(p.civics)||!Array.isArray(p.policies)||!p.driver)||g.units.some(u=>!UNITS[u.type]||!validTile(u.tile)||!Number.isFinite(u.hp))||g.cities.some(c=>!validTile(c.tile)||!g.players[c.owner]&&!isFreeCity(c)||!Array.isArray(c.buildings)||!Array.isArray(c.districts)))throw new Error('存档实体数据无效。');
  validateFreeCities(g);
  for(const c of g.cities){if(c.production){if(c.production.repeat!==undefined&&(c.production.repeat!==true||!PROJECTS[c.production.item]?.repeatable||c.production.tile!=null))throw Error('Invalid repeating project.');c.production.cost??=productionCost(g,c.production.item);if(c.production.fortress!==undefined&&(!validTile(c.production.fortress)||!UNITS[c.production.item]||UNITS[c.production.item].civilian||(UNITS[c.production.item].domain||'land')!=='land'))throw Error('Invalid fortress recruitment order.');if(!Number.isFinite(c.production.progress)||c.production.progress<0)throw Error('Invalid production progress.');if(!Number.isFinite(c.production.cost)||c.production.cost<=0||c.production.cost>1e7)throw Error('Invalid locked production cost.');}}
  validateTraders(g);
  for(const route of g.routes)if(route.routing!==undefined&&(route.routing!==1||!Array.isArray(route.path)||route.path.length<2||route.path.length>(route.trader?70:40)||route.path.some((id,i)=>!validTile(id)||(i>0&&dist(g.map.tiles[id],g.map.tiles[route.path[i-1]],g.map)!==1))||!Number.isInteger(route.remaining)||route.remaining<1||route.remaining>350||route.step!==undefined&&(!Number.isInteger(route.step)||route.step<0||route.step>=2*(route.path.length-1))))throw Error('Invalid planned trade route.');
  for(const c of g.cities)if(c.workLocks!==undefined&&(!Array.isArray(c.workLocks)||!c.workLocks.length||c.workLocks.length>36||new Set(c.workLocks).size!==c.workLocks.length||c.workLocks.some(id=>!validTile(id))))throw Error('Invalid locked city tiles.');
  for(const c of g.cities)if(c.workFocus!==undefined&&!validWorkFocus(c.workFocus))throw Error('Invalid city work focus.');
  for(const c of g.cities)if(c.capturePending&&((c.capturePending.previousOwner===null?!(c.cityStateOrigin===c.capturePending.previousState&&g.cityStates?.states.some(s=>s.id===c.cityStateOrigin&&s.capturedBy===c.owner)):c.capturePending.previousOwner===FREE_CITY_OWNER?!Number.isInteger(c.capturePending.previousFreeOwner)||!g.players[c.capturePending.previousFreeOwner]:!g.players[c.capturePending.previousOwner])||!Number.isInteger(c.capturePending.turn)||c.capturePending.turn<1||c.capturePending.turn>g.turn||c.capturePending.previousOwner===c.owner))throw Error('Invalid city capture decision.');
  for(const c of g.cities)if(c.productionQueue!==undefined&&(!c.productionQueue||!Number.isInteger(c.productionQueue.owner)||!g.players[c.productionQueue.owner]||!Array.isArray(c.productionQueue.items)||!c.productionQueue.items.length||c.productionQueue.items.length>PRODUCTION_QUEUE_LIMIT||c.productionQueue.items.some(e=>!e||!PRODUCTION[e.item]||e.tile!==undefined&&!validTile(e.tile)||e.fortress!==undefined&&!validTile(e.fortress)||e.clearResource!==undefined&&(!['district','wonder'].includes(PRODUCTION[e.item].kind)||!validTile(e.tile)||RESOURCES[e.clearResource]?.category!=='bonus'))))throw Error('Invalid production queue.');
  for(const c of g.cities)if(c.partialProduction!==undefined&&(typeof c.partialProduction!=='object'||c.partialProduction===null||Array.isArray(c.partialProduction)||Object.keys(c.partialProduction).length>PRODUCTION_SHELF||Object.entries(c.partialProduction).some(([k,n])=>!PRODUCTION[k.split(':')[0]]||!Number.isFinite(n)||n<=0||n>1e7)))throw Error('Invalid shelved production.');
  // A mismatched queue marks an old transfer that left the former owner's private plans behind.
  for(const c of g.cities)if(c.productionQueue&&c.productionQueue.owner!==c.owner){delete c.productionQueue;delete c.partialProduction;}
  for(const c of g.cities)if(!Number.isFinite(c.loyalty)||c.loyalty<0||c.loyalty>100||!Number.isInteger(c.population)||c.population<1||!Number.isFinite(c.hp)||c.hp<0||c.hp>CITY_MAX_HP||!Number.isFinite(c.walls)||c.walls<0||c.lastAttackedAt!==undefined&&(!Number.isFinite(c.lastAttackedAt)||c.lastAttackedAt<0))throw Error('Invalid city population or defense state.');
  for(const unit of g.units){if(unit.airPatrolCity!==undefined&&(!Number.isInteger(unit.airPatrolCity)||!UNITS[unit.type].airOnly||UNITS[unit.type].domain!=='air'))throw Error('Invalid air patrol.');if(unit.type==='drone')unit.hp=Math.min(maxUnitHp(unit.type),unit.hp);}
  if(g.settings.supplyOrder!==undefined&&g.settings.supplyOrder!==1)throw Error('Invalid supply rules.');
  for(const player of g.players)stockMaintenance.checkSupplyOrder(g,player.supplyOrder);
  for(const key of ['researchCeiling','combinedArms'])if(g.settings[key]!==undefined&&g.settings[key]!==1)throw Error('Invalid balance rules.');
  if(g.settings.unitEmissions!==undefined&&g.settings.unitEmissions!==1)throw Error('Invalid fuel emission rules.');
  if(g.settings.waterworksRules!==undefined&&g.settings.waterworksRules!==WATERWORKS_RULES)throw Error('Invalid waterworks rules.');
  for(const c of g.cities){
    const repairs=[c.production,...(c.productionQueue?.items||[])].filter(job=>job?.item===WALL_REPAIR);
    if(!repairs.length)continue;
    if(g.settings.wallRepair!==1||repairs.length>1||!wallCapacity(c)||repairs.some(job=>job.tile!=null||job.repeat!==undefined||job.fortress!==undefined||job.funded||job.repair))throw Error('Invalid wall repair order.');
    if(c.production?.item===WALL_REPAIR)c.production.cost=orderCost(g,c);
  }
  if(g.map.tiles.some(t=>t.district?.damEdges!==undefined&&(t.district.item!=='dam'||!validDamEdges(t.district.damEdges))))throw Error('Invalid dam connections.');
  if(g.map.tiles.some(t=>t.district?.canalPorts!==undefined&&(t.district.item!=='canal'||!validCanalPorts(t.district.canalPorts))))throw Error('Invalid canal connections.');
  for(const c of g.cities)for(const job of [c.production,...(c.productionQueue?.items||[])])if(job?.waterworksRules!==undefined&&(job.waterworksRules!==WATERWORKS_RULES||!waterworkItem(job.item)))throw Error('Invalid waterworks order.');
  if(g.settings.tacticalSightRules!==undefined&&g.settings.tacticalSightRules!==TACTICAL_SIGHT_RULES)throw Error('Invalid tactical sight rules.');
  if(g.settings.strategicStock!==undefined&&g.settings.strategicStock!==1)throw Error('Invalid strategic stockpile rules.');
  if(g.settings.openingPace!==undefined&&g.settings.openingPace!==1)throw Error('Invalid opening pace.');
  if(g.settings.civ6Rules!==undefined&&g.settings.civ6Rules!==1)throw Error('Invalid Civ6 ruleset.');
  for(const p of g.players){
    if(p.uniqueTradeBonus!==undefined&&(!Number.isInteger(p.uniqueTradeBonus)||p.uniqueTradeBonus<0||p.uniqueTradeBonus>1))throw Error('Invalid unique trade capacity.');
    if(p.militaryArrears!==undefined&&(!Number.isFinite(p.militaryArrears)||p.militaryArrears<0)||p.unpaidPeriods!==undefined&&(!Number.isSafeInteger(p.unpaidPeriods)||p.unpaidPeriods<0))throw Error('Invalid military pay state.');
    if(p.strategicStock!==undefined&&(typeof p.strategicStock!=='object'||p.strategicStock===null||Array.isArray(p.strategicStock)||Object.entries(p.strategicStock).some(([k,n])=>!STRATEGIC_KEYS.includes(k)||!Number.isFinite(n)||n<0||n>1e6)))throw Error('Invalid strategic stockpile.');
    if(p.buildersPurchased!==undefined&&(!Number.isSafeInteger(p.buildersPurchased)||p.buildersPurchased<0))throw Error('Invalid builder purchase counter.');
    if(p.unitsTrained!==undefined&&(typeof p.unitsTrained!=='object'||p.unitsTrained===null||Array.isArray(p.unitsTrained)||Object.entries(p.unitsTrained).some(([k,n])=>!UNIT_ESCALATION[k]||!Number.isSafeInteger(n)||n<0)))throw Error('Invalid trained unit counters.');
    for(const [key,cat]of [['researchQueue',TECHS],['civicQueue',CIVICS]])if(p[key]!==undefined&&(!Array.isArray(p[key])||!p[key].length||p[key].length>Object.keys(cat).length||p[key].some(k=>typeof k!=='string'||!Object.hasOwn(cat,k))))throw Error('Invalid research queue.');
    for(const item of NUCLEAR_DEVICES){
      const stock=p[nuclearKey(item)];
      if(stock!==undefined&&(!Number.isInteger(stock)||stock<0||stock>3))throw Error('Invalid nuclear stockpile.');
    }
    // Grandfather an existing arsenal or an order already in progress.
    if(p.nuclearProjects===undefined&&(p.nuclearStockpile||g.cities.some(c=>c.owner===p.id&&c.production?.item==='atomicbomb')))p.nuclearProjects=['manhattan'];
    if(p.nuclearProjects!==undefined&&(!Array.isArray(p.nuclearProjects)||!['','manhattan','manhattan,ivy'].includes(p.nuclearProjects.join(','))||p.nuclearProjects.some(k=>typeof k!=='string'||!PROJECTS[k]?.nationalProgram)))throw Error('Invalid nuclear projects.');
    if(p.spaceLaunchDone!==undefined&&typeof p.spaceLaunchDone!=='boolean'||p.contacts!==undefined&&(typeof p.contacts!=='object'||Array.isArray(p.contacts)||p.contacts===null||Object.entries(p.contacts).some(([id,t])=>!g.players[id]||+id===p.id||!Number.isInteger(t)||t<1||t>g.turn)))throw Error('Invalid public intelligence or space launch state.');
    if(p.originalCapital!==undefined&&p.originalCapital!==null&&!Number.isInteger(p.originalCapital))throw Error('Invalid original capital.');
    if(p.leaderRulesVersion!==undefined&&p.leaderRulesVersion!==g.settings.leaderRulesVersion)throw Error('Mismatched player leader rules version.');p.leaderRulesVersion=g.settings.leaderRulesVersion;
    if(!/^#[0-9a-f]{6}$/i.test(p.secondaryColor||''))p.secondaryColor=deriveSecondary(p.color);
    migrateController(p);migrateAiState(p);initializePolitics(g,p);p.leaderKey??=LEGACY_LEADERS[p.id%8].key;Object.assign(p,historicalIdentity(p.leaderKey,traditionIndex(p)));if(uniqueEnabled(p))p.description=CIVS[traditionIndex(p)].description.replace('战斗力 +4','战斗力 +2').replace('军事单位生产 +20%','军事单位生产 +10%');p.strategy??='adaptive';p.doctrine??='balanced';p.planRevision??=0;
    if((!LEADERS.some(l=>l.key===p.leaderKey)&&p.leaderKey!==LEGACY_LEADERS[p.id%8].key)||!Object.hasOwn(NATIONAL_POLICIES,p.doctrine)||!Object.hasOwn(NATIONAL_STRATEGIES,p.strategy)||!Number.isInteger(p.planRevision)||p.planRevision<0)throw new Error('Invalid national strategy or leader.');
    if(p.leaderAbility&&(['activeUntil','readyAt'].some(k=>!Number.isFinite(p.leaderAbility[k])||p.leaderAbility[k]<0)||p.leaderAbility.readyAt<p.leaderAbility.activeUntil))throw new Error('Invalid leader cooldown.');
    if(p.doctrineReadyAt!==undefined&&(!Number.isFinite(p.doctrineReadyAt)||p.doctrineReadyAt<0))throw new Error('Invalid national policy cooldown.');
  }
  if(new Set(g.players.map(p=>p.leaderKey)).size!==g.players.length)throw new Error('Duplicate leader identities.');
  g.settings.aiAlgorithm=normalizeAiAlgorithm(g.settings.aiAlgorithm);
  if(g.settings.autosaveEnabled!==undefined&&typeof g.settings.autosaveEnabled!=='boolean'||g.settings.autosaveEvery!==undefined&&![3,5,10].includes(g.settings.autosaveEvery))throw new Error('Invalid autosave settings.');
  for(const u of g.units)if(u.linkedUnit!==undefined&&(!Number.isInteger(u.linkedUnit)||!linkedPartner(g,u)||u.id===u.linkedUnit||!!UNITS[u.type].civilian===!!UNITS[linkedPartner(g,u).type].civilian||[u,linkedPartner(g,u)].some(v=>['sea','air'].includes(UNITS[v.type].domain)||v.type==='envoy')))throw Error('Invalid linked formation.');
  restoreWorldFirsts(g);
  validatePowerGrid(g);initializeCongress(g);if(g.map.wrapX===undefined)g.map.wrapX=true;if(typeof g.map.wrapX!=='boolean')throw new Error('Invalid world topology.');indexMap(g.map);validateNaturalWonders(g);if(!g.naturalWonders)initializeNaturalWonders(g,{legacy:true});if((g.settings.balanceVersion||0)<2){const previous={standard:500,epic:750,marathon:1500}[g.settings.gameSpeed];if(previous===g.maxTurns)g.maxTurns=GAME_SPEEDS[g.settings.gameSpeed].maxTurns;}g.settings.balanceVersion=2;initializeTerritories(g);for(const p of g.players){if(p.originalCapital===undefined)p.originalCapital=g.cities.find(c=>c.isCapital&&c.originalOwner===p.id)?.id??p.capital;relocateCapital(g,p.id);}initializeReligion(g);for(const p of g.players)p.spaceLaunchDone??=p.spaceStage>0;initializeWarfare(g);initializeCourt(g);for(const u of g.units){const t=g.map.tiles[u.tile];if(Number.isInteger(t.owner)&&t.owner>=0&&t.owner!==u.owner&&!canEnterTerritory(g,u,t))u.borderExitOwner=t.owner;}if(!g.map.roadRules){for(const c of g.cities)for(const d of c.districts)connectRoad(g,c.tile,d.tile,c.owner);for(const r of g.routes){const a=g.cities.find(c=>c.id===r.from),b=g.cities.find(c=>c.id===r.to);if(a&&b)connectRoad(g,a.tile,b.tile,r.owner);}g.map.roadRules=1;}validateHeritage(g);normalizeWonderState(g);validateAges(g);validateEncounters(g);initializeGovernors(g);initializeTourism(g);initializeEspionage(g);initializeCityStates(g,{seed:true});initializeEncounters(g,{populate:true,preserveCamps:true});repairCongressContacts(g);initializeVictoryRules(g);validateSpaceRace(g);initializeClimate(g);initializeArchaeology(g);validateEpoch(g);refreshAllEpoch(g,{restored:true});refreshVisibility(g);return g;
}
