"use strict";

var assert = require("assert");
var path = require("path");
var RunEngine = require(path.join(__dirname, "..", "run.js"));
var Combat = require(path.join(__dirname, "..", "combat.js"));
var DATA = require(path.join(__dirname, "..", "data", "cw-4.6.js"));

function playRun(seed, extended) {
  var run = RunEngine.createRun({ seed: seed });
  var state = run.getState();
  run.chooseEnvironment(state.environmentOffer[0].id);
  var guard = 0;

  while (run.getState().phase !== "ended" && guard < 200) {
    guard++;
    state = run.getState();

    if (state.phase === "map") {
      run.enterNode();
    } else if (state.phase === "encounter") {
      run.chooseEncounterDifficulty("easy");
    } else if (state.phase === "battle") {
      var battle = Combat.createBattle(state.battleConfig);
      var battleState = battle.runAuto();
      run.finishBattle({
        victory: battleState.status === "victory",
        elapsedAV: battleState.elapsedAV,
        turnLimit: battleState.turnLimitAV,
        allyDefeated: !!battleState.allyDefeated
      });
    } else if (state.phase === "reward") {
      run.continueNode();
    } else if (state.phase === "supply") {
      run.chooseSupply(state.supplyOffer[0].id);
    } else if (state.phase === "strategy") {
      if (extended && state.strategyRefreshes > 0) {
        assert(run.refreshStrategies());
        state = run.getState();
      }
      var index = extended ? (seed + guard) % state.strategyOffer.length : 0;
      assert(run.chooseStrategy(state.strategyOffer[index].id));
    } else if (state.phase === "grail") {
      run.chooseGrailWish(state.grailOffer[0].id);
    } else if (state.phase === "divination") {
      run.chooseDivinationCard(state.divinationOffer[0].id) ||
        run.leaveDivinationRoom();
    } else {
      throw new Error("Run stalled in phase " + state.phase);
    }
  }

  assert(guard < 200, "run should not hit the guard limit");
  return run.getState();
}

(function testSeededRunsComplete() {
  var extended = process.argv.includes("--extended");
  var seeds = extended ? Array.from({ length: 100 }, function (_, i) { return i + 1; }) : [1, 2, 123];
  var chosen = new Set();
  seeds.forEach(function (seed) {
    var state = playRun(seed, extended);
    state.strategies.forEach(function (card) { chosen.add(card.id); });
    assert.strictEqual(state.strategyDifficulty, state.strategies.reduce(function (sum, card) {
      return sum + card.difficulty;
    }, 0));
    assert.strictEqual(state.phase, "ended", "seed " + seed + " should end");
    assert(["victory", "defeat"].indexOf(state.outcome) !== -1, "seed " + seed + " should have an outcome");
    assert(state.rating, "seed " + seed + " should have a rating");
    assert(state.units.length > 0, "seed " + seed + " should keep its units");
    assert(state.squadHp >= 0 && state.squadHp <= state.maxSquadHp, "Squad HP must stay in bounds");
  });
  if (extended) {
    console.log("Completed " + seeds.length + " seeded runs, picked " + chosen.size + " distinct strategies.");
    DATA.strategies.filter(function (s) { return s.implemented; }).forEach(function (s) {
      assert(chosen.has(s.id), "No full run exercised " + s.id);
    });
  }
})();

(function testMerge() {
  var run = RunEngine.createRun({ seed: 5 });
  run.chooseEnvironment(run.getState().environmentOffer[0].id);
  run.units = [];
  run.deployment = {};
  var a = run.addUnit("herta", 1);
  run.addUnit("herta", 1);
  run.addUnit("herta", 1);
  run.tryMerge();
  var merged = run.units.filter(function (unit) {
    return unit.id === "herta" && unit.star === 2;
  });
  assert.strictEqual(merged.length, 1, "three 1-star copies should merge into one 2-star");
  assert.strictEqual(run.units.length, 1, "merge should consume the copies");
})();

(function testInterestCap() {
  var run = RunEngine.createRun({ seed: 6 });
  run.gold = 12;
  assert.strictEqual(run.interest(), 1, "12 Gold should give 1 interest");
  run.gold = 30;
  assert.strictEqual(run.interest(), 3, "30 Gold should give 3 interest");
  run.gold = 100;
  assert.strictEqual(run.interest(), 5, "interest should cap at 5");
})();

(function testExperiencePurchase() {
  var run = RunEngine.createRun({ seed: 11 });
  run.chooseEnvironment(run.getState().environmentOffer[0].id);
  run.phase = "map";
  run.level = 3;
  run.xp = 0;
  run.gold = 4;
  assert.strictEqual(run.xpToNext(), 4,
    "Level 3 should need 4 XP to level up");
  assert.strictEqual(run.buyXp(), true,
    "4 Gold should buy one Experience purchase");
  assert.strictEqual(run.gold, 0,
    "One Experience purchase should cost 4 Gold, not 4 payments");
  assert.strictEqual(run.level, 4,
    "One 4-XP purchase should fill the 0/4 level-3 bar");
  assert.strictEqual(run.xp, 0,
    "The level-3 purchase should leave no leftover XP");

  run.level = 4;
  run.xp = 0;
  run.gold = 8;
  assert.strictEqual(run.buyXp(), true, "First level-4 purchase should succeed");
  assert.strictEqual(run.gold, 4, "Each purchase should charge 4 Gold");
  assert.strictEqual(run.xp, 4, "Each purchase should grant 4 XP");
  assert.strictEqual(run.level, 4, "4/6 XP should not level up");
  assert.strictEqual(run.buyXp(), true, "Second level-4 purchase should succeed");
  assert.strictEqual(run.gold, 0, "Two purchases should cost 8 Gold total");
  assert.strictEqual(run.level, 5, "8 XP should cross the 6-XP level-4 threshold");
  assert.strictEqual(run.xp, 2, "The level-4 purchase pair should carry 2 XP over");
})();

(function testDeploymentRules() {
  var run = RunEngine.createRun({ seed: 7 });
  run.chooseEnvironment(run.getState().environmentOffer[0].id);
  run.units = [];
  run.deployment = {};
  var onUnit = run.addUnit("aglaea", 1);
  var offUnit = run.addUnit("huohuo", 1);
  var benchUnit = run.addUnit("qingque", 1);
  var extraUnit = run.addUnit("asta", 1);

  assert.strictEqual(run.deployUnit(onUnit.uid, "off"), false, "On-Field-only units cannot go Off-Field");
  assert.strictEqual(run.deployUnit(offUnit.uid, "on"), false, "Off-Field-only units cannot go On-Field");
  assert.strictEqual(run.deployUnit(onUnit.uid, "on"), true, "On-Field unit should deploy");
  assert.strictEqual(run.deployUnit(offUnit.uid, "off"), true, "Off-Field unit should deploy");
  assert.strictEqual(run.deployUnit(benchUnit.uid, "on"), true, "third unit should fill team size 3");
  assert.strictEqual(run.deployUnit(extraUnit.uid, "off"), false, "team size 3 should be full");
  assert.strictEqual(run.benchUnit(onUnit.uid), true, "bench should work");
  assert.strictEqual(run.deployUnit(extraUnit.uid, "off"), true, "a free slot should deploy");
})();

(function testBattleConfigAndBonds() {
  var run = RunEngine.createRun({ seed: 8 });
  run.chooseEnvironment(run.getState().environmentOffer[0].id);
  run.units = [];
  run.deployment = {};
  var aglaea = run.addUnit("aglaea", 1);
  var tribbie = run.addUnit("tribbie", 1);
  var huohuo = run.addUnit("huohuo", 1);
  run.deployUnit(aglaea.uid, "on");
  run.deployUnit(tribbie.uid, "on");
  run.deployUnit(huohuo.uid, "off");

  var bonds = run.activeBonds();
  var dayDemigod = bonds.filter(function (bond) { return bond.id === "day_demigod"; })[0];
  var energy = bonds.filter(function (bond) { return bond.id === "energy"; })[0];
  var heal = bonds.filter(function (bond) { return bond.id === "heal"; })[0];
  assert(dayDemigod && dayDemigod.level > 0, "Day Demigod should activate");
  assert(dayDemigod.icon, "Active bonds should expose an icon to the run UI");
  assert(energy && energy.level > 0, "Energy should activate");
  assert(heal && heal.count > 0, "Heal should track its member");

  run.phase = "map";
  run.activeNode = { plane: 0, index: 1, type: "battle" };
  var config = run.startBattle(null);
  assert.strictEqual(config.roster.length, 3, "battle roster should include deployed units");
  assert(config.bonds.length >= 1, "battle config should pass implemented bonds");
  assert(config.roster.some(function (unit) { return unit.position === "off"; }), "battle roster should include off-field units");
})();

(function testEquipmentApplication() {
  var run = RunEngine.createRun({ seed: 9 });
  run.chooseEnvironment(run.getState().environmentOffer[0].id);
  run.units = [];
  run.deployment = {};
  var aglaea = run.addUnit("aglaea", 1);
  run.deployment[aglaea.uid] = "on";
  run.inventory = ["photon_cell", "roller_skates"];
  assert.strictEqual(run.equip(aglaea.uid, "photon_cell"), true, "equip should succeed");
  assert.strictEqual(run.equip(aglaea.uid, "roller_skates"), true, "equip should succeed");

  run.activeNode = { plane: 0, index: 1, type: "battle" };
  var config = run.startBattle(null);
  var battle = Combat.createBattle(config);
  var player = battle.players[0];
  assert.strictEqual(player.energy, 175 + 15, "Photon Cell should add 15 starting Energy");
  assert(player.base.spd > 112, "Roller Skates should raise SPD");
})();

(function testStarScaling() {
  var run = RunEngine.createRun({ seed: 10 });
  run.chooseEnvironment(run.getState().environmentOffer[0].id);
  run.units = [];
  run.deployment = {};
  var one = run.addUnit("aglaea", 1);
  var two = run.addUnit("aglaea", 2);
  run.deployment[one.uid] = "on";
  run.deployment[two.uid] = "on";
  run.activeNode = { plane: 0, index: 1, type: "battle" };
  var config = run.startBattle(null);
  var battle = Combat.createBattle(config);
  var onePlayer = battle.players.filter(function (p) { return p.star === 1; })[0];
  var twoPlayer = battle.players.filter(function (p) { return p.star === 2; })[0];
  assert(twoPlayer.maxHp > onePlayer.maxHp, "2-star units should have higher HP");
})();


(function testShopLockAndOdds() {
  var run = RunEngine.createRun({ seed: 11 });
  run.chooseEnvironment(run.getState().environmentOffer[0].id);
  var before = run.getState().shop.map(function (slot) { return slot ? slot.id : null; });
  assert.strictEqual(run.getState().shopOdds.length, 5, "shop odds should expose five cost tiers");
  run.toggleShopLock();
  run.rollShop();
  var after = run.getState().shop.map(function (slot) { return slot ? slot.id : null; });
  assert.deepStrictEqual(after, before, "locked shop should not reroll");
  run.toggleShopLock();
})();

(function testBattleConfigMetadata() {
  var run = RunEngine.createRun({ seed: 12 });
  run.chooseEnvironment(run.getState().environmentOffer[0].id);
  run.activeNode = { plane: 0, index: 1, type: "battle" };
  var config = run.startBattle(null);
  assert.strictEqual(config.label, "1-2", "battle label should be plane-node");
  assert.strictEqual(config.nodeType, "battle", "battle config should record the node type");
  assert.strictEqual(typeof config.squadHp, "number", "battle config should expose Squad HP");
  assert.strictEqual(typeof config.gold, "number", "battle config should expose Gold");
})();


(function testDuplicateCharacterAndReplacement() {
  var run = RunEngine.createRun({ seed: 13 });
  run.chooseEnvironment(run.getState().environmentOffer[0].id);
  run.units = [];
  run.deployment = {};
  var tribbieA = run.addUnit("tribbie", 1);
  var tribbieB = run.addUnit("tribbie", 1);
  assert.strictEqual(run.deployUnit(tribbieA.uid, "on"), true, "first copy should deploy");
  assert.strictEqual(run.deployUnit(tribbieB.uid, "off"), false, "second copy of the same character must not deploy");

  var aglaea = run.addUnit("aglaea", 1);
  var qingque = run.addUnit("qingque", 1);
  run.benchUnit(tribbieA.uid);
  run.deployUnit(aglaea.uid, "on");
  assert.strictEqual(run.deployUnit(qingque.uid, "on", aglaea.uid), true, "dropping onto an occupied slot should replace it");
  assert.strictEqual(run.deployment[qingque.uid], "on", "replacement should take the slot");
  assert.strictEqual(run.deployment[aglaea.uid], undefined, "replaced unit should return to the bench");
})();

(function testSellValue() {
  var run = RunEngine.createRun({ seed: 14 });
  run.chooseEnvironment(run.getState().environmentOffer[0].id);
  run.units = [];
  run.deployment = {};
  var one = run.addUnit("aglaea", 1);
  var two = run.addUnit("aglaea", 2);
  var three = run.addUnit("aglaea", 3);
  var gold = run.addUnit("firefly", 2);
  assert.strictEqual(run.sellPrice(one), 1, "1-star cost-1 should sell for 1");
  assert.strictEqual(run.sellPrice(two), 2, "2-star cost-1 total value 3 minus 1");
  assert.strictEqual(run.sellPrice(three), 8, "3-star cost-1 total value 9 minus 1");
  assert.strictEqual(run.sellPrice(gold), 14, "2-star cost-5 total value 15 minus 1");
  var before = run.gold;
  run.sellUnit(two.uid);
  assert.strictEqual(run.gold, before + 2, "selling should grant the depreciated value");
  assert.strictEqual(run.unitByUid(two.uid), null, "sold unit should be removed");
})();


(function testSwapRespectsPositionLocks() {
  var run = RunEngine.createRun({ seed: 15 });
  run.chooseEnvironment(run.getState().environmentOffer[0].id);
  run.units = [];
  run.deployment = {};
  var tribbie = run.addUnit("tribbie", 1);
  var aglaea = run.addUnit("aglaea", 1);
  run.deployUnit(tribbie.uid, "off");
  run.deployUnit(aglaea.uid, "on");
  assert.strictEqual(run.deployUnit(tribbie.uid, "on", aglaea.uid), true, "move should replace the target");
  assert.strictEqual(run.deployment[tribbie.uid], "on", "dragged unit should take the slot");
  assert.strictEqual(run.deployment[aglaea.uid], undefined, "On-Field-only target cannot be swapped Off-Field");
})();

(function testAutoDeployAvoidsDuplicates() {
  var run = RunEngine.createRun({ seed: 16 });
  run.chooseEnvironment(run.getState().environmentOffer[0].id);
  run.units = [];
  run.deployment = {};
  run.addUnit("aglaea", 1);
  run.addUnit("aglaea", 2);
  run.addUnit("huohuo", 1);
  run.autoDeploy();
  var ids = {};
  var duplicates = 0;
  run.deployedUnits().forEach(function (unit) {
    if (ids[unit.id]) {
      duplicates++;
    }
    ids[unit.id] = true;
  });
  assert.strictEqual(duplicates, 0, "auto-deploy must not field duplicate characters");
})();

(function testSlotBonuses() {
  var run = RunEngine.createRun({ seed: 17 });
  run.chooseEnvironment(run.getState().environmentOffer[0].id);
  assert.strictEqual(run.getState().maxOffField, 6, "base Off-Field cap should be 6");
  assert.strictEqual(run.getState().teamSize, 3, "base team size should match level 3");

  run.offFieldBonus = 3;
  run.teamSizeBonus = 2;
  assert.strictEqual(run.maxOffFieldSlots(), 9, "offFieldBonus should raise the Off-Field cap");
  assert.strictEqual(run.getState().maxOffField, 9, "getState should expose the raised Off-Field cap");
  assert.strictEqual(run.getState().teamSize, 5, "teamSizeBonus should raise team size");
})();

(function testBattleBonusGoldCarriesIntoRun() {
  function finishWithBonus(bonus) {
    var run = RunEngine.createRun({ seed: 18 });
    run.chooseEnvironment(run.getState().environmentOffer[0].id);
    run.phase = "battle";
    run.activeNode = { plane: 0, index: 1, type: "battle" };
    run.gold = 0;
    run.finishBattle({
      victory: true,
      elapsedAV: 0,
      turnLimit: 100,
      bonusGold: bonus
    });
    return run.getState();
  }
  var base = finishWithBonus(0);
  var withBonus = finishWithBonus(7);
  assert.strictEqual(withBonus.lastBattle.bonusGold, 7,
    "Run state should record battle bonus Gold");
  assert(withBonus.gold - base.gold >= 7,
    "Battle bonus Gold should carry into run Gold on victory");
})();

(function testHolyGrailWishOfferAndProgress() {
  var run = RunEngine.createRun({ seed: 19 });
  run.chooseEnvironment(run.getState().environmentOffer[0].id);
  run.units = [];
  run.deployment = {};
  run.addUnit("saber", 1);
  run.addUnit("gilgamesh", 1);
  run.deployUnit(run.units[0].uid, "on");
  run.deployUnit(run.units[1].uid, "on");
  var state = run.getState();
  assert.strictEqual(state.phase, "grail",
    "A Holy Grail bond level-up should open a Wish");
  assert.strictEqual(state.grailOffer.length, 2,
    "A Holy Grail Wish should offer two missions");
  var chosen = run.chooseGrailWish(state.grailOffer[0].id);
  assert(chosen, "A Grail mission should be selectable");
  assert.strictEqual(run.getState().phase, "map",
    "Choosing a Grail mission should return to the map");

  run.grailMission = {
    id: "test_mission",
    name: "Test Wish",
    description: "Win one battle.",
    condition: "win_battles",
    target: 1,
    gold: 7,
    reward: "gold",
    level: 1,
    progress: 0
  };
  var goldBefore = run.gold;
  run.progressGrailMission({ victory: true, allyDefeated: false });
  assert.strictEqual(run.grailMission, null,
    "Completed Grail mission should clear");
  assert.strictEqual(run.gold, goldBefore + 7,
    "Completed Grail mission should pay its Gold reward");
  assert.strictEqual(run.grailCompleted, 1,
    "Completed Grail mission should increment the wish counter");
})();

(function testDivinationRoomAndBattleFlags() {
  var run = RunEngine.createRun({ seed: 20 });
  run.chooseEnvironment(run.getState().environmentOffer[0].id);
  run.units = [];
  run.deployment = {};
  run.addUnit("blackswan", 1);
  run.deployUnit(run.units[0].uid, "off");
  var state = run.getState();
  assert.strictEqual(state.phase, "divination",
    "First deploying Black Swan should open the Divination Room");
  assert.strictEqual(state.divinationOffer.length, 3,
    "The Divination Room should offer three Revelation Cards");
  run.gold = 100;
  var chosen = run.chooseDivinationCard(state.divinationOffer[0].id);
  assert(chosen, "A Revelation Card should be purchasable");
  assert.strictEqual(run.getState().phase, "map",
    "Buying a card should return to the map");
  assert(run.divinationCards[state.divinationOffer[0].id],
    "The purchased card should be recorded");

  run.divinationCards = {
    assertion: true,
    deep_arcana: true,
    original_arcana: true,
    agile: true,
    lucky: true,
    blank_card: true
  };
  run.phase = "map";
  run.activeNode = { plane: 0, index: 1, type: "battle" };
  var config = run.startBattle(null);
  assert(config.divination.assertion && config.divination.deepArcana &&
    config.divination.originalArcana && config.divination.blankCard,
    "Divination flags should be passed into the battle config");
  assert.strictEqual(config.runSpdBonus, 0.16,
    "Agility should pass a 16% squad SPD bonus into the battle");
})();

(function testBronyaFormSelection() {
  var run = RunEngine.createRun({ seed: 21 });
  run.chooseEnvironment(run.getState().environmentOffer[0].id);
  run.units = [];
  run.deployment = {};
  run.addUnit("bronya", 1);
  run.addUnit("jingliu", 1);
  run.deployUnit(run.units[0].uid, "on");
  run.deployUnit(run.units[1].uid, "off");
  run.phase = "map";
  run.activeNode = { plane: 0, index: 1, type: "battle" };
  var config = run.startBattle(null);
  assert.strictEqual(config.bronyaForm, "bloodflame",
    "Bloodflame at a higher bond level should select Bronya's Bloodflame form");
})();

(function testEquipmentMergeRecipes() {
  var run = RunEngine.createRun({ seed: 22 });
  run.inventory = [];
  run.addEquipment("folding_knife");
  run.addEquipment("lucky_star");
  var merged = run.mergeEquipment("folding_knife", "lucky_star");
  assert.strictEqual(merged, "chainsaw",
    "Folding Knife + Lucky Star should merge into High-frequency Chainsaw");
  assert.strictEqual(run.inventory.length, 1,
    "Merging should replace two ingredients with one result");
  assert.strictEqual(run.inventory[0], "chainsaw",
    "The merged advanced item should be added to the inventory");

  run.addEquipment("flower_of_life");
  run.addEquipment("flower_of_life");
  var ring = run.mergeEquipment("flower_of_life", "flower_of_life");
  assert.strictEqual(ring, "ring_of_life",
    "Two Flowers of Life should merge into Ring of Life");
  assert.strictEqual(run.mergeEquipment("folding_knife", "photon_cell"), null,
    "An unknown pair should not merge");
})();

(function testWealthGemTeamSize() {
  var run = RunEngine.createRun({ seed: 24 });
  run.inventory = [];
  run.addEquipment("red_gem");
  run.addEquipment("blue_gem");
  var merged = run.mergeEquipment("red_gem", "blue_gem");
  assert.strictEqual(merged, "wealth_gem",
    "Red Gem + Blue Gem should merge into a Wealth Gem");
  var before = run.teamSize();
  var unit = run.units[0];
  assert(run.equip(unit.uid, "wealth_gem"), "Wealth Gem should be equippable");
  assert.strictEqual(run.teamSize(), before + 1,
    "An equipped Wealth Gem should increase the team size limit by one");
  assert.strictEqual(run.wealthGemCount(), 1,
    "The run should count equipped Wealth Gems");
})();

(function testBondEmblemMembership() {
  var run = RunEngine.createRun({ seed: 26 });
  var unit = run.units[0];
  run.inventory = [];
  run.addEquipment("red_gem");
  run.addEquipment("roller_skates");
  var emblem = run.mergeEquipment("red_gem", "roller_skates");
  assert.strictEqual(emblem, "emblem_day_demigod",
    "Red Gem + Roller Skates should craft the Day Demigod Emblem");
  assert(run.equip(unit.uid, "emblem_day_demigod"),
    "The Bond Emblem should be equippable");
  run.deployUnit(unit.uid, "on");
  assert(run.unitBonds(unit).indexOf("Day Demigod") !== -1,
    "An equipped Bond Emblem should add its bond to the wearer");
  assert(run.activeBonds().some(function (bond) {
    return bond.id === "day_demigod";
  }), "The wearer's emblem bond should appear in activeBonds");
  run.phase = "map";
  run.activeNode = { plane: 0, index: 1, type: "battle" };
  var config = run.startBattle(null);
  assert(config.roster.some(function (spec) {
    return spec.bonds && spec.bonds.indexOf("Day Demigod") !== -1;
  }), "The emblem bond should be passed into the battle roster");
})();

(function testPlanetSuperstarSelection() {
  var run = RunEngine.createRun({ seed: 28 });
  run.deployment = {};
  var blackSwan = run.addUnit("blackswan");
  var robin = run.addUnit("robin");
  run.deployUnit(blackSwan.uid, "off");
  run.deployUnit(robin.uid, "off");
  assert(run.activeBonds().some(function (bond) {
    return bond.id === "planet_of_festivities" && bond.level > 0;
  }), "Black Swan + Robin should activate Planet of Festivities");
  assert.strictEqual(run.planetSuperstarCandidates().length, 2,
    "Both active Planet members should be Superstar candidates");
  assert(run.choosePlanetSuperstar("Robin"),
    "A valid Planet member should be selectable as Superstar");
  assert.strictEqual(run.planetSuperstar, "Robin");
  run.benchUnit(robin.uid);
  assert.strictEqual(run.getState().planetSuperstar, null);
  run.deployUnit(robin.uid, "off");
  assert.strictEqual(run.getState().planetSuperstar, "Robin",
    "Redeploying an eligible member should restore the preference");
  run.phase = "map";
  run.activeNode = { plane: 0, index: 1, type: "battle" };
  var config = run.startBattle(null);
  assert.strictEqual(config.planetSuperstar, "Robin",
    "The selected Superstar should be passed to the battle");
  assert.strictEqual(Combat.createBattle(config).getState().planetSuperstar, "Robin");
  run.benchUnit(robin.uid);
  config = run.startBattle(null);
  assert.strictEqual(config.planetSuperstar, null);
  config.planetSuperstar = "Robin";
  assert.strictEqual(Combat.createBattle(config).getState().planetSuperstar, null,
    "An inactive bond should ignore stale preferences from older configs");
})();

(function testRandomDiceNodeEquipment() {
  var run = RunEngine.createRun({ seed: 25 });
  var unit = run.units[0];
  run.deployUnit(unit.uid, "on");
  run.inventory = [];
  run.addEquipment("random_dice");
  run.equip(unit.uid, "random_dice");
  var before = run.inventory.length;
  run.phase = "map";
  run.enterNode();
  assert(run.inventory.length >= before + 2,
    "Random Dice should add two random equipment pieces when entering a node");
})();

(function testCompleteEquipmentCatalog() {
  assert.strictEqual(DATA.equipment.basic.length, 10,
    "The catalog should include ten basic equipment items, including both gems");
  assert.strictEqual(DATA.equipment.advanced.length, 36,
    "The catalog should include all 36 advanced equipment items");
  DATA.equipment.advanced.forEach(function (item) {
    assert(item.icon, item.name + " should have an icon");
    assert(item.ingredients && item.ingredients.length === 2,
      item.name + " should have a two-item recipe");
    var run = RunEngine.createRun({ seed: 23 });
    run.inventory = [];
    item.ingredients.forEach(function (ingredient) {
      run.addEquipment(ingredient);
    });
    var merged = run.mergeEquipment(item.ingredients[0], item.ingredients[1]);
    assert.strictEqual(merged, item.id,
      item.name + " should merge from " + item.ingredients.join(" + "));
  });
  var craftableSpecials = DATA.equipment.special.filter(function (item) {
    return item.ingredients && item.ingredients.length === 2;
  });
  assert.strictEqual(craftableSpecials.length, 17,
    "The special catalog should contain the Wealth Gem and 16 Bond Emblems");
  craftableSpecials.forEach(function (item) {
    var run = RunEngine.createRun({ seed: 27 });
    run.inventory = [];
    item.ingredients.forEach(function (ingredient) {
      run.addEquipment(ingredient);
    });
    assert.strictEqual(run.mergeEquipment(item.ingredients[0], item.ingredients[1]),
      item.id, item.name + " should craft from its ingredients");
  });
})();

function environmentRun(id, seed) {
  var run = RunEngine.createRun({ seed: seed });
  run.environmentOffer = [id];
  assert(run.chooseEnvironment(id));
  assert.strictEqual(run.chooseEnvironment(id), false);
  return run;
}

(function testGrailInvitation() {
  var run = environmentRun("grail_invitation", 1);
  assert.deepStrictEqual(run.inventory, ["emblem_holy_grail"]);
  run.deployment = {};
  var wearer = run.units[0];
  var rin = run.addUnit("rin", 1);
  assert(run.deployUnit(rin.uid, "on"));
  assert(run.deployUnit(wearer.uid, "on"));
  assert(run.equip(wearer.uid, "emblem_holy_grail"));
  assert.strictEqual(run.getState().phase, "grail");
  assert(run.chooseGrailWish(run.grailOffer[0].id));
  assert(run.unequip(wearer.uid, "emblem_holy_grail"));
  assert.strictEqual(run.progressGrailMission({ victory: true }), false);
  assert(run.equip(rin.uid, "emblem_holy_grail"));
  assert.strictEqual(run.bondLevel("holy_grail"), 0, "Native membership cannot count twice");
  run.unequip(rin.uid, "emblem_holy_grail");
  run.equip(wearer.uid, "emblem_holy_grail");
  assert(run.progressGrailMission({ victory: true }));
})();

(function testGrailContract() {
  var run = environmentRun("grail_contract", 4);
  assert.deepStrictEqual(run.units.slice(-2).map(function (unit) { return unit.id; }),
    ["rin", "gilgamesh"]);
  run.deployment = {};
  run.level = 4;
  var starting = run.units.slice(-2);
  starting.forEach(function (unit) { assert(run.deployUnit(unit.uid, "on")); });
  function completeWish(level) {
    var state = run.getState();
    assert.strictEqual(state.phase, "grail");
    var wish = state.grailOffer.find(function (offer) { return offer.reward === "gold"; });
    assert.strictEqual(wish.level, level);
    assert(run.chooseGrailWish(wish.id));
    assert.strictEqual(run.progressGrailMission({ victory: false }), false);
    for (var i = 0; i < wish.target; i++) {
      assert(run.progressGrailMission({ victory: true }));
    }
    assert.strictEqual(run.grailCompleted, level);
  }
  completeWish(1);
  assert(!run.hasUnit("archer"));
  assert(run.deployUnit(run.addUnit("saber", 1).uid, "off"));
  assert(run.deployUnit(run.addUnit("archer", 1).uid, "on"));
  completeWish(2);
  assert.strictEqual(run.progressGrailMission({ victory: true }), false);
  assert.strictEqual(run.units.filter(function (u) { return u.id === "archer"; }).length, 2);
})();

function strategyRun(id, seed) {
  var run = environmentRun("long_term_gains", seed);
  run.phase = "strategy";
  run.strategyOffer = [{ id: id }];
  assert(run.chooseStrategy(id));
  return run;
}

(function testTwinStars() {
  var results = new Set();
  var offered = false;
  for (var seed = 1; seed <= 30; seed++) {
    var run = strategyRun("twin_stars", seed);
    var gifts = run.inventory.slice();
    assert.strictEqual(gifts.length, 2);
    assert.deepStrictEqual(gifts, strategyRun("twin_stars", seed).inventory);
    results.add(gifts.join(","));
    assert.strictEqual(run.chooseStrategy("twin_stars"), false);
    assert.deepStrictEqual(run.inventory, gifts);
    gifts.forEach(function (id) {
      var item = DATA.equipmentById(id);
      assert(!item.environmentOnly);
      var bond = DATA.bondById(item.bond);
      assert(bond);
      assert(run.equip(run.units[0].uid, id));
      assert(run.unitBonds(run.units[0]).includes(bond.name));
    });
    var fresh = RunEngine.createRun({ seed: seed });
    fresh.rollStrategyOffer();
    offered = offered || fresh.strategyOffer.some(function (s) { return s.id === "twin_stars"; });
  }
  assert(offered, "Twin Stars should enter the normal strategy pool");
  assert(results.size > 1, "Different seeds should vary the rewards");
})();

(function testScaleManagement() {
  var run = environmentRun("long_term_gains", 90);
  var gold = run.gold;
  var size = run.teamSize();
  run.phase = "strategy";
  run.strategyOffer = [{ id: "scale_management" }];
  assert(run.chooseStrategy("scale_management"));
  assert.strictEqual(run.gold, gold + 40);
  assert.deepStrictEqual(run.inventory, ["wealth_gem"]);
  assert.strictEqual(run.teamSize(), size);
  assert(run.equip(run.units[0].uid, "wealth_gem"));
  assert.strictEqual(run.teamSize(), size + 1);
  run.level = 10;
  assert.strictEqual(run.buyXp(), false, "No purchase without a documented next threshold");
  assert.strictEqual(run.gold, gold + 40);
})();

(function testStruggleProtocol() {
  var run = strategyRun("struggle_protocol", 91);
  run.gold = 0;
  run.squadHp = 7;
  assert.deepStrictEqual(run.getState().xpPurchase,
    { amount: 4, cost: 6, currency: "Squad HP", available: true });
  assert(run.buyXp());
  assert.strictEqual(run.squadHp, 1);
  assert.strictEqual(run.gold, 0);
  run.squadHp = 6;
  run.gold = 100;
  assert.strictEqual(run.getState().xpPurchase.available, false);
  assert.strictEqual(run.buyXp(), false);
  assert.strictEqual(run.squadHp, 6);
  assert.strictEqual(run.gold, 100);
})();

(function testSpecialOpsFundOnEntry() {
  ["reward", "battle", "supply", "encounter", "boss"].forEach(function (type, index) {
    var run = strategyRun("special_ops_fund", 42);
    var control = strategyRun("special_ops_fund", 42);
    control.strategies = [];
    run.nodeIndex = control.nodeIndex = index;
    assert.strictEqual(run.currentNode().type, type);
    assert.strictEqual(run.nodeGold(type), control.nodeGold(type));
    run.enterNode();
    control.enterNode();
    assert.strictEqual(run.gold, control.gold + 7, type + " pays immediately");
    assert.strictEqual(run.enterNode(), null);
    assert.strictEqual(run.gold, control.gold + 7, "No repeat payout");
    if (type === "battle") {
      assert.strictEqual(run.battleConfig.gold, run.gold);
      run.finishBattle({ victory: false });
      control.finishBattle({ victory: false });
      assert.strictEqual(run.gold, control.gold + 7, "Defeat preserves entry Gold");
    }
  });
})();

(function testVictoryStrategyRewards() {
  [0, 29, 30, 59, 60, 90, 120, 300].forEach(function (remaining) {
    var run = strategyRun("surplus_value", 44);
    var control = strategyRun("surplus_value", 44);
    control.strategies = [];
    [run, control].forEach(function (game) {
      game.nodeIndex = 1;
      game.enterNode();
      game.finishBattle({ victory: true, elapsedAV: 300 - remaining, turnLimit: 300 });
    });
    assert.strictEqual(run.gold - control.gold, Math.min(4, Math.floor(remaining / 30)));
  });
  [10, 90].forEach(function (hp) {
    var run = strategyRun("struggle_protocol", 45);
    run.squadHp = hp;
    run.nodeIndex = 4;
    run.enterNode();
    run.finishBattle({ victory: true });
    assert.strictEqual(run.squadHp, Math.min(hp + 50, run.maxSquadHp));
  });
})();

console.log("Run tests passed.");



