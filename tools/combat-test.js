"use strict";

var assert = require("assert");

global.window = global;
require("../characters.js");

var Combat = require("../combat.js");

function runAutoBattle(options) {
  var battle = Combat.createBattle(options);
  return battle.runAuto();
}

(function testVictoryAndCoreMechanics() {
  var state = runAutoBattle({ seed: 1 });
  assert.strictEqual(state.status, "victory", "default auto battle should end in victory");
  assert(state.log.some(function (entry) {
    return entry.text.indexOf("Weakness-Broken") !== -1;
  }), "battle should trigger Weakness Break");
  assert(state.log.some(function (entry) {
    return entry.text.indexOf("Garmentmaker uses Thorned Snare") !== -1;
  }), "Garmentmaker should attack with Thorned Snare");
  assert(state.sp >= 0 && state.sp <= state.maxSp, "Skill Points must stay in bounds");
  assert(state.units.filter(function (unit) {
    return unit.side === "player";
  }).every(function (unit) {
    return unit.energy >= 0 && unit.energy <= unit.maxEnergy;
  }), "Energy must stay in bounds");
})();

(function testTurnLimitDefeat() {
  var battle = Combat.createBattle({
    seed: 1,
    turnLimitAV: 1
  });
  assert.strictEqual(battle.getState().status, "defeat", "1 AV limit should end in defeat");
})();

(function testSkillPointGate() {
  var battle = Combat.createBattle({
    seed: 1,
    startSp: 0
  });
  var state = battle.getState();
  var skill = state.actions.filter(function (action) {
    return action.id === "skill";
  })[0];
  assert.strictEqual(skill.available, false, "Skill should be unavailable at 0 SP");
  var basic = state.actions.filter(function (action) {
    return action.id === "basic";
  })[0];
  assert.strictEqual(basic.available, true, "Basic ATK should always be available");
})();

(function testRevive() {
  var battle = Combat.createBattle({ seed: 1 });
  var player = battle.players[0];
  player.hp = 10;
  battle.damagePlayer(player, 999, battle.enemies[0]);
  assert(player.hp > 0, "player should revive instead of staying at 0 HP");
  assert.strictEqual(player.revives, 1, "revive count should increment");
  assert(battle.elapsedAV >= 200, "revive should add 200 AV");
})();

(function testFourPlayerPartyAndFreeUltimate() {
  var battle = Combat.createBattle({
    party: ["aglaea", "firefly", "feixiao", "qingque"],
    enemies: ["debtCollector", "debtCollector", "debtCollector"],
    seed: 2,
    turnLimitAV: 2500
  });
  var state = battle.getState();
  assert.strictEqual(state.units.filter(function (unit) {
    return unit.side === "player";
  }).length, 4, "four-player party should construct");

  var qingque = battle.players.filter(function (player) {
    return player.characterId === "qingque";
  })[0];
  qingque.energy = qingque.maxEnergy;
  var waitingBefore = battle.waitingForPlayer ? battle.waitingForPlayer.uid : null;
  var after = battle.useUltimateFree(qingque.uid, null);
  var qingqueState = after.units.filter(function (unit) {
    return unit.characterId === "qingque";
  })[0];

  assert.strictEqual(after.waitingForPlayer, waitingBefore, "free Ultimate should not consume the active turn");
  assert.strictEqual(qingqueState.energy, 0, "free Ultimate should spend Energy");
  assert(qingqueState.tiles >= 1, "Qingque Ultimate should grant a Tile");
})();

(function testQingqueTemporarySkillPoint() {
  var battle = Combat.createBattle({
    party: ["qingque"],
    enemies: ["debtCollector"],
    seed: 3,
    startSp: 0
  });
  var qingque = battle.players[0];
  var enemy = battle.enemies[0];
  var skill = battle.getAvailableActions().filter(function (action) {
    return action.id === "skill";
  })[0];
  assert.strictEqual(skill.available, true, "Qingque Skill should be available with temporary SP");

  var tilesBefore = qingque.tiles;
  battle.performAction("skill", enemy.uid, { autoStep: false });
  assert.strictEqual(battle.waitingForPlayer && battle.waitingForPlayer.uid, qingque.uid, "Qingque's Skill should not end her turn");
  assert.strictEqual(battle.sp, 0, "temporary SP should not change team SP");
  assert.strictEqual(qingque.tempSp, 1, "Qingque should spend one temporary SP");
  assert.strictEqual(qingque.tiles, Math.min(4, tilesBefore + 2), "Qingque Skill should draw two Tiles");
})();

(function testFireflyCompleteCombustion() {
  var battle = Combat.createBattle({
    party: ["firefly"],
    enemies: ["debtCollector"],
    seed: 4,
    startSp: 5,
    turnLimitAV: 5000
  });
  var firefly = battle.players[0];
  var enemy = battle.enemies[0];
  enemy.hp = 99999;
  enemy.maxHp = 99999;
  firefly.energy = firefly.maxEnergy;
  var speedBefore = battle.getSpd(firefly);
  battle.useUltimateFree(firefly.uid, enemy.uid);
  assert.strictEqual(firefly.completeCombustion, true, "Ultimate should enter Complete Combustion");
  assert.strictEqual(firefly.av, 0, "Ultimate should advance Firefly's action by 100%");
  assert(battle.units.some(function (unit) {
    return unit.isCountdown && unit.countdownKind === "completeCombustion";
  }), "Complete Combustion should add its countdown");
  assert(battle.getSpd(firefly) >= speedBefore + 60, "Complete Combustion should grant +60 SPD");

  firefly.hp = Math.floor(firefly.maxHp * 0.5);
  var hpBefore = firefly.hp;
  battle.useBasic(firefly, enemy);
  assert(firefly.hp > hpBefore, "Enhanced Basic should restore HP");

  enemy.weakness = ["Ice"];
  battle.useSkill(firefly, enemy);
  assert(battle.hasStatus(enemy, "weakness_fire"), "Enhanced Skill should implant Fire Weakness");

  firefly.energy = firefly.maxEnergy;
  assert.strictEqual(battle.canUseUltimate(firefly), false,
    "Ultimate should be locked while Complete Combustion is active");

  var countdown = battle.units.filter(function (unit) {
    return unit.isCountdown && unit.countdownKind === "completeCombustion";
  })[0];
  battle.waitingForPlayer = null;
  battle.units.forEach(function (unit) {
    if (unit !== countdown) {
      unit.av = 9999;
    }
  });
  countdown.av = 0;
  battle.stepOnce();
  assert.strictEqual(firefly.completeCombustion, false, "Countdown should end Complete Combustion");
})();

(function testFeixiaoFlyingAureusAndThunderhunt() {
  var battle = Combat.createBattle({
    party: ["aglaea", "feixiao"],
    enemies: ["debtCollector"],
    seed: 5,
    turnLimitAV: 5000
  });
  var aglaea = battle.players.filter(function (player) {
    return player.characterId === "aglaea";
  })[0];
  var feixiao = battle.players.filter(function (player) {
    return player.characterId === "feixiao";
  })[0];
  var enemy = battle.enemies[0];
  enemy.hp = 99999;
  enemy.maxHp = 99999;

  battle.useSkill(feixiao, enemy);
  assert(battle.log.some(function (entry) {
    return entry.text.indexOf("Thunderhunt") !== -1;
  }), "Feixiao Skill should launch Thunderhunt");
  assert(feixiao.followUps >= 1, "the Skill follow-up should count");
  var followUpsAfterSkill = feixiao.followUps;

  battle.useBasic(aglaea, enemy);
  assert.strictEqual(feixiao.resources.flyingAureus, 0, "one ally attack should not grant Flying Aureus yet");
  assert(feixiao.followUps > followUpsAfterSkill,
    "an ally attack should trigger the once-per-turn Thunderhunt follow-up");
  var followUpsAfterAlly = feixiao.followUps;

  battle.useBasic(aglaea, enemy);
  assert.strictEqual(feixiao.resources.flyingAureus, 1, "two ally attacks should grant 1 Flying Aureus");
  assert.strictEqual(feixiao.followUps, followUpsAfterAlly,
    "the talent follow-up should only trigger once per turn");

  var hpBefore = enemy.hp;
  feixiao.resources.flyingAureus = 6;
  battle.useUltimateFree(feixiao.uid, enemy.uid);
  assert.strictEqual(feixiao.resources.flyingAureus, 0, "Terrasplit should consume 6 Flying Aureus");
  assert(enemy.hp < hpBefore, "Terrasplit should deal damage");
})();

(function testTurnOrderForecast() {
  var battle = Combat.createBattle({
    party: ["aglaea", "firefly"],
    enemies: ["debtCollector", "debtCollector"],
    seed: 6
  });
  var state = battle.getState();
  assert(state.turnOrder.length > 0, "turn order should be populated");
  assert.strictEqual(state.turnOrder[0].uid, state.waitingForPlayer, "the waiting player should be first");
  assert(state.turnOrder.every(function (entry) {
    return entry.av >= 0 && entry.initials;
  }), "turn order entries should include AV and initials");
})();

(function testAglaeaMemospriteAndSupremeStance() {
  var battle = Combat.createBattle({
    party: ["aglaea"],
    enemies: ["debtCollector"],
    seed: 7,
    turnLimitAV: 5000
  });
  var aglaea = battle.players[0];
  var enemy = battle.enemies[0];

  battle.performAction("skill", enemy.uid, { autoStep: false });
  assert.strictEqual(battle.summons.length, 1, "Aglaea Skill should summon Garmentmaker");
  var garmentmaker = battle.summons[0];
  assert.strictEqual(garmentmaker.maxHp, 1446, "Garmentmaker max HP should use 66% + 720");
  assert(Math.abs(garmentmaker.base.spd - 39.2) < 0.1, "Garmentmaker SPD should be 35% of Aglaea's SPD");
  assert.strictEqual(garmentmaker.av, 0, "Garmentmaker should be action-advanced when summoned");

  battle.step();
  aglaea.energy = 350;
  battle.useUltimateFree(aglaea.uid, enemy.uid);
  var state = battle.getState();
  var basic = state.actions.filter(function (action) { return action.id === "basic"; })[0];
  var skill = state.actions.filter(function (action) { return action.id === "skill"; })[0];
  assert.strictEqual(aglaea.supremeStance, true, "Ultimate should enter Supreme Stance");
  assert.strictEqual(basic.name, "Slash by a Thousandfold Kiss", "Basic should be enhanced in Supreme Stance");
  assert.strictEqual(skill.available, false, "Skill should be locked in Supreme Stance");
  assert(state.units.some(function (unit) { return unit.isCountdown; }), "Supreme Stance should add a countdown");

  battle.useBasic(aglaea, enemy);
  state = battle.getState();
  assert(state.log.some(function (entry) {
    return entry.text.indexOf("Slash by a Thousandfold Kiss") !== -1;
  }), "Supreme Stance Basic should be a Joint ATK");
})();

(function testSupremeStanceCountdown() {
  var battle = Combat.createBattle({
    party: ["aglaea"],
    enemies: ["debtCollector", "debtCollector", "debtCollector"],
    seed: 8,
    turnLimitAV: 5000
  });
  var aglaea = battle.players[0];
  aglaea.energy = 350;
  battle.useUltimateFree(aglaea.uid, null);
  assert.strictEqual(aglaea.supremeStance, true, "Ultimate should start Supreme Stance");
  assert.strictEqual(battle.summons.length, 1, "Ultimate should summon Garmentmaker");

  battle.performAction("basic", battle.enemies[0].uid, { autoStep: false });
  var countdown = battle.units.filter(function (unit) { return unit.isCountdown; })[0];
  assert(countdown, "Supreme Stance countdown should exist");
  battle.units.forEach(function (unit) {
    if (unit !== countdown) {
      unit.av = 9999;
    }
  });
  countdown.av = 0;
  battle.stepOnce();

  assert.strictEqual(aglaea.supremeStance, false, "Countdown should end Supreme Stance");
  assert.strictEqual(battle.summons.length, 0, "Countdown should remove Garmentmaker");
})();

(function testInfiniteEnemyHp() {
  var battle = Combat.createBattle({
    party: ["aglaea"],
    enemies: ["debtCollector"],
    seed: 9,
    turnLimitAV: 150,
    infiniteEnemyHp: true
  });
  var enemy = battle.enemies[0];
  assert.strictEqual(enemy.hp, Infinity, "infinite enemy HP should be Infinity");
  battle.performAction("basic", enemy.uid, { autoStep: false });
  assert.strictEqual(enemy.hp, Infinity, "infinite enemy should remain at Infinity HP");
  assert(enemy.damageVersion > 0, "infinite enemy should still register damage for flash effects");

  var state = battle.runAuto();
  assert.strictEqual(state.status, "defeat", "infinite-HP run should end at the AV limit");
  assert.strictEqual(state.elapsedAV, 150, "elapsed AV should be capped at 150");
})();

(function testCritAndLuckyStrike() {
  var battle = Combat.createBattle({
    party: ["aglaea"],
    enemies: ["debtCollector"],
    seed: 10
  });
  var aglaea = battle.players[0];
  aglaea.critRate = 1;
  aglaea.critDmg = 0.5;
  aglaea.luckyRate = 1;
  aglaea.luckyDmg = 0.5;

  battle.useBasic(aglaea, battle.enemies[0]);
  var event = battle.damageEvents[battle.damageEvents.length - 1];
  assert(event, "damage event should be recorded");
  assert.strictEqual(event.crit, true, "guaranteed CRIT should roll true");
  assert.strictEqual(event.lucky, true, "guaranteed Lucky Strike should roll true");
  assert(event.amount > 0, "damage event should have an amount");
})();


(function testOffFieldAutomation() {
  var battle = Combat.createBattle({
    roster: [
      { id: "aglaea", position: "on" },
      { id: "kafka", position: "off" }
    ],
    enemies: ["debtCollector", "debtCollector"],
    bonds: [{ id: "dot", level: 2 }],
    seed: 11,
    turnLimitAV: 1500
  });
  var kafka = battle.players.filter(function (player) { return player.characterId === "kafka"; })[0];
  var aglaea = battle.players.filter(function (player) { return player.characterId === "aglaea"; })[0];
  assert(kafka, "off-field Kafka should construct");
  assert.strictEqual(kafka.position, "off", "Kafka should be Off-Field");
  assert(battle.getTargetableAllies().every(function (unit) {
    return unit.uid !== kafka.uid;
  }), "Off-Field units should not be targetable");

  battle.waitingForPlayer = null;
  battle.units.forEach(function (unit) {
    unit.av = unit.uid === kafka.uid ? 0 : 9999;
  });
  battle.stepOnce();
  assert(battle.log.some(function (entry) {
    return entry.text.indexOf("hexes") !== -1 || entry.text.indexOf("support") !== -1;
  }), "off-field unit should act automatically");
})();

(function testBondAndEquipmentModifiers() {
  var plain = Combat.createBattle({
    roster: [{ id: "aglaea", position: "on" }],
    enemies: ["debtCollector"],
    seed: 12
  });
  var bonded = Combat.createBattle({
    roster: [{ id: "aglaea", position: "on" }],
    enemies: ["debtCollector"],
    bonds: [{ id: "energy", level: 2 }, { id: "day_demigod", level: 2 }],
    seed: 12
  });
  assert(bonded.players[0].energy > plain.players[0].energy, "Energy bond should raise starting Energy");
  assert(bonded.getSpd(bonded.players[0]) > plain.getSpd(plain.players[0]), "Day Demigod should raise SPD");

  var equipped = Combat.createBattle({
    roster: [{ id: "aglaea", position: "on", equipment: ["photon_cell", "roller_skates"] }],
    enemies: ["debtCollector"],
    seed: 12
  });
  assert.strictEqual(equipped.players[0].energy, plain.players[0].energy + 15, "Photon Cell should add 15 starting Energy");
  assert(equipped.getSpd(equipped.players[0]) > plain.getSpd(plain.players[0]), "Roller Skates should raise SPD");
})();

(function testStarScalingAndEnemySkill() {
  var battle = Combat.createBattle({
    roster: [{ id: "aglaea", position: "on", star: 2 }],
    enemies: ["rivalBroker"],
    seed: 13,
    turnLimitAV: 1500
  });
  var aglaea = battle.players[0];
  var plain = Combat.createBattle({
    roster: [{ id: "aglaea", position: "on" }],
    enemies: ["debtCollector"],
    seed: 13
  });
  assert(aglaea.maxHp > plain.players[0].maxHp, "2-star units should have higher HP");

  var enemy = battle.enemies[0];
  enemy.turnCount = 1;
  battle.enemyTurn(enemy);
  assert(battle.log.some(function (entry) {
    return entry.text.indexOf("Short Sell") !== -1;
  }), "rivalBroker should use its every-2-turns skill");
})();


(function testBondDamagePanelData() {
  var battle = Combat.createBattle({
    roster: [{ id: "aglaea", position: "on" }],
    enemies: ["debtCollector"],
    bonds: [{ id: "energy", level: 2 }],
    seed: 14
  });
  var initial = battle.getState().bondDamage;
  assert(initial.some(function (entry) { return entry.id === "energy" && entry.amount === 0; }),
    "active bonds should appear with zero damage before combat");
  battle.useBasic(battle.players[0], battle.enemies[0]);
  var after = battle.getState().bondDamage.filter(function (entry) {
    return entry.id === "energy";
  })[0];
  assert(after && after.amount > 0, "Bond DMG should accumulate from player damage");
})();

(function testEnemyNumbering() {
  var battle = Combat.createBattle({
    party: ["aglaea"],
    enemies: ["debtCollector", "debtCollector", "ipcEnforcer"],
    seed: 15
  });
  assert.strictEqual(battle.enemies[0].name, "Debt Collector", "first enemy should have no suffix");
  assert.strictEqual(battle.enemies[1].name, "Debt Collector 2", "duplicate enemies should be numbered");
  assert.strictEqual(battle.enemies[2].name, "IPC Enforcer", "unique enemies should not be numbered");
})();

(function testEventBusAndKitHooks() {
  var Chars = require("../characters.js");
  var aglaea = Chars.byId("aglaea");
  var previousHooks = aglaea.combat.hooks;
  var started = 0;
  aglaea.combat.hooks = {
    battleStart: function (ctx) {
      started++;
      assert(ctx.self.characterId === "aglaea", "hook context should identify its owner");
    }
  };

  var battle;
  try {
    battle = Combat.createBattle({
      party: ["aglaea"],
      enemies: ["debtCollector"],
      seed: 20
    });
  } finally {
    aglaea.combat.hooks = previousHooks;
  }
  assert.strictEqual(started, 1, "battleStart hook should fire once during setup");

  var hits = [];
  var allyActions = [];
  var offHit = battle.on("afterHit", function (ctx) {
    hits.push(ctx.target.name);
  });
  battle.on("allyAction", function (ctx) {
    allyActions.push(ctx.actionId);
  });
  assert(battle.waitingForPlayer, "Aglaea should be waiting for a player action");
  battle.performAction("basic", battle.enemies[0].uid, { autoStep: false });
  assert(hits.length >= 1, "afterHit should fire for a player attack");
  assert(allyActions.indexOf("basic") !== -1, "allyAction should fire for a basic attack");
  offHit();
  var before = hits.length;
  battle.useBasic(battle.players[0], battle.enemies[0]);
  assert.strictEqual(hits.length, before, "off() should remove a listener");
})();

(function testStatusLifecycle() {
  var battle = Combat.createBattle({
    party: ["aglaea"],
    enemies: ["debtCollector"],
    seed: 21
  });
  var unit = battle.players[0];
  var status = battle.applyStatus(unit, {
    id: "test_mark",
    name: "Test Mark",
    kind: "mark",
    stacks: 2,
    maxStacks: 3,
    turns: 2
  });
  assert(status && battle.hasStatus(unit, "test_mark"), "status should be applied");
  assert.strictEqual(status.stacks, 2, "initial stacks should apply");

  var exposed = battle.getState().units.filter(function (candidate) {
    return candidate.uid === unit.uid;
  })[0];
  assert(exposed.statuses.some(function (candidate) {
    return candidate.id === "test_mark" && candidate.stacks === 2;
  }), "getState should expose statuses");

  battle.applyStatus(unit, { id: "test_mark", maxStacks: 3, stacks: 2 });
  assert.strictEqual(battle.getStatus(unit, "test_mark").stacks, 3, "stacks should cap at maxStacks");
  battle.tickStatuses(unit);
  assert.strictEqual(battle.getStatus(unit, "test_mark").turns, 1, "status turns should decrement");
  battle.tickStatuses(unit);
  assert.strictEqual(battle.hasStatus(unit, "test_mark"), false, "status should expire at zero turns");
})();

(function testTimedStatusTicksOnTurnEnd() {
  var battle = Combat.createBattle({
    party: ["aglaea"],
    enemies: ["debtCollector"],
    seed: 22
  });
  var aglaea = battle.players[0];
  battle.applyStatus(aglaea, { id: "one_turn", name: "One Turn", turns: 1 });
  battle.performAction("basic", battle.enemies[0].uid, { autoStep: false });
  assert.strictEqual(battle.hasStatus(aglaea, "one_turn"), false,
    "a one-turn status should expire when the owner's turn ends");
})();

(function testBuffStatCoverage() {
  var battle = Combat.createBattle({
    roster: [{ id: "ruanmei", position: "on" }],
    enemies: ["debtCollector"],
    seed: 23,
    startSp: 5
  });
  var ruanMei = battle.players[0];
  var enemy = battle.enemies[0];
  battle.useSkill(ruanMei, null);
  var breakBuff = ruanMei.buffs.filter(function (buff) {
    return buff.stat === "breakEffect";
  })[0];
  assert(breakBuff && Math.abs(breakBuff.amount - 0.1) < 0.001,
    "Ruan Mei's Skill should grant a Break Effect buff");
  var efficiencyBuff = ruanMei.buffs.filter(function (buff) {
    return buff.stat === "breakEfficiency";
  })[0];
  assert(efficiencyBuff && Math.abs(efficiencyBuff.amount - 0.1) < 0.001,
    "Ruan Mei's empowerment should add Break Efficiency to her buffs");

  enemy.toughness = 40;
  battle.applyToughnessDamage(enemy, 20, ruanMei);
  assert(Math.abs(enemy.toughness - 18) < 0.001,
    "Break Efficiency should raise Toughness damage");
})();

(function testDeterministicSeededBattle() {
  var options = {
    party: ["aglaea", "firefly"],
    enemies: ["debtCollector", "debtCollector"],
    seed: 42,
    turnLimitAV: 2500
  };
  var first = runAutoBattle(options);
  var second = runAutoBattle(options);
  assert.strictEqual(first.status, second.status, "same seed should produce the same result");
  assert.strictEqual(first.elapsedAV, second.elapsedAV, "same seed should spend the same AV");
  assert.deepStrictEqual(first.log, second.log, "same seed should produce the same log");
  assert.deepStrictEqual(first.damageEvents, second.damageEvents, "same seed should produce the same damage events");
  assert.deepStrictEqual(first.bondDamage, second.bondDamage, "same seed should produce the same bond damage");
})();

(function testFireflyBreakCounter() {
  var battle = Combat.createBattle({
    roster: [{ id: "firefly", position: "on" }],
    enemies: ["debtCollector", "debtCollector", "debtCollector"],
    seed: 27,
    turnLimitAV: 5000
  });
  var firefly = battle.players[0];
  battle.enemies.forEach(function (enemy) {
    enemy.toughness = 10;
    battle.applyToughnessDamage(enemy, 20, firefly);
  });
  assert(battle.log.some(function (entry) {
    return entry.text.indexOf("Supernova Overload") !== -1;
  }), "three Weakness Breaks should trigger Firefly's Supernova Overload");
  assert.strictEqual(firefly.autoUltCount, 0, "the break counter should reset after the auto attack");
})();

(function testKafkaShockSpread() {
  var battle = Combat.createBattle({
    roster: [{ id: "kafka", position: "on" }],
    enemies: ["debtCollector", "debtCollector"],
    seed: 28
  });
  var kafka = battle.players[0];
  var enemies = battle.enemies;
  battle.useSkill(kafka, enemies[0]);
  assert(enemies[0].dots.length > 0, "Kafka Skill should apply Shock");
  assert.strictEqual(enemies[0].dots[0].sourceUid, kafka.uid, "DoT should remember its source");
  battle.emit("turnStart", { unit: enemies[0] });
  assert(enemies[1].dots.some(function (dot) {
    return dot.type === "Shock";
  }), "Shock should spread to an adjacent enemy when a shocked enemy acts");
})();

(function testRuanMeiBrokenExtraTurn() {
  var battle = Combat.createBattle({
    roster: [{ id: "ruanmei", position: "on" }],
    enemies: ["debtCollector"],
    seed: 29
  });
  var ruanMei = battle.players[0];
  var enemy = battle.enemies[0];
  enemy.toughness = 10;
  battle.applyToughnessDamage(enemy, 20, ruanMei);
  assert.strictEqual(enemy.broken, true, "enemy should be Broken");
  assert.strictEqual(enemy.brokenTurns, 2, "Ruan Mei should add one Broken turn");
  battle.enemyTurn(enemy);
  assert.strictEqual(enemy.broken, true, "enemy should remain Broken after the extra turn");
  battle.enemyTurn(enemy);
  assert.strictEqual(enemy.broken, false, "enemy should recover after the extra turn");
})();

(function testAventurineFollowUpAndShield() {
  var battle = Combat.createBattle({
    roster: [
      { id: "aventurine", position: "on" },
      { id: "aglaea", position: "on" }
    ],
    enemies: ["debtCollector"],
    seed: 30,
    turnLimitAV: 5000
  });
  var aventurine = battle.players.filter(function (player) {
    return player.characterId === "aventurine";
  })[0];
  var aglaea = battle.players.filter(function (player) {
    return player.characterId === "aglaea";
  })[0];
  var enemy = battle.enemies[0];

  var expectedShield = Math.floor(battle.getDef(aventurine) * 0.2);
  battle.useSkill(aventurine, null);
  assert(battle.players.every(function (ally) {
    return ally.shield >= expectedShield;
  }), "Aventurine Skill should shield the squad based on DEF");
  battle.players.forEach(function (ally) {
    ally.shield = 0;
  });

  battle.useBasic(aglaea, enemy);
  battle.useBasic(aglaea, enemy);
  battle.useBasic(aglaea, enemy);
  assert(battle.log.some(function (entry) {
    return entry.text.indexOf("launches a follow-up attack") !== -1;
  }), "three ally attacks should trigger Aventurine's follow-up");
  assert(battle.players.every(function (ally) {
    return ally.shield > 0;
  }), "Aventurine's follow-up should grant the squad a Shield");

  var shieldBefore = aglaea.shield;
  battle.damagePlayer(aglaea, 100, enemy);
  assert.strictEqual(shieldBefore - aglaea.shield, 90,
    "shielded allies should take 10% less DMG while Aventurine is on the field");
})();

(function testSparkleSkillPointRefund() {
  var battle = Combat.createBattle({
    roster: [{ id: "sparkle", position: "on" }],
    enemies: ["debtCollector"],
    seed: 31,
    startSp: 3
  });
  var sparkle = battle.players[0];
  battle.rng.next = function () { return 0; };
  battle.spendSkillPoints(sparkle, 1);
  assert.strictEqual(battle.sp, 3, "a successful refund should restore the spent Skill Point");
  assert(sparkle.buffs.some(function (buff) {
    return buff.stat === "dmgPct";
  }), "an SP-bond prize draw should grant a prize when the roll succeeds");
})();

(function testSparkleSkillTargetsHighestAtk() {
  var battle = Combat.createBattle({
    roster: [
      { id: "sparkle", position: "on" },
      { id: "aglaea", position: "on" }
    ],
    enemies: ["debtCollector"],
    seed: 36,
    startSp: 3
  });
  var sparkle = battle.players.filter(function (player) {
    return player.characterId === "sparkle";
  })[0];
  var aglaea = battle.players.filter(function (player) {
    return player.characterId === "aglaea";
  })[0];
  battle.useSkill(sparkle, null);
  assert(aglaea.buffs.some(function (buff) {
    return buff.stat === "critDmg";
  }), "Sparkle Skill should buff the highest-ATK ally");
  assert(!sparkle.buffs.some(function (buff) {
    return buff.stat === "critDmg";
  }), "Sparkle Skill should not buff herself");
})();

(function testPelaExposedDebuff() {
  var battle = Combat.createBattle({
    roster: [{ id: "pela", position: "on" }],
    enemies: ["debtCollector"],
    seed: 32,
    startSp: 3
  });
  var pela = battle.players[0];
  var enemy = battle.enemies[0];
  pela.critRate = 0;
  pela.luckyRate = 0;
  var before = battle.calculateDamage(pela, enemy, 1, "Ice").amount;
  battle.useSkill(pela, enemy);
  assert(battle.hasStatus(enemy, "exposed"), "Pela's Exposed should apply a debuff status");
  var after = battle.calculateDamage(pela, enemy, 1, "Ice").amount;
  assert(after > before, "Exposed should lower DEF and raise damage taken");
})();

(function testAglaeaSeamStitchAndSummonSpeed() {
  var battle = Combat.createBattle({
    roster: [{ id: "aglaea", position: "on" }],
    enemies: ["debtCollector"],
    seed: 33,
    turnLimitAV: 5000
  });
  var aglaea = battle.players[0];
  var enemy = battle.enemies[0];
  battle.useSkill(aglaea, enemy);
  assert.strictEqual(battle.summons.length, 1, "Aglaea Skill should summon Garmentmaker");
  var summon = battle.summons[0];

  battle.useBasic(aglaea, enemy);
  assert(battle.hasStatus(enemy, "seam_stitch"), "Aglaea should apply Seam Stitch while Garmentmaker is alive");
  var logBefore = battle.log.length;
  battle.useBasic(aglaea, enemy);
  assert(battle.log.slice(logBefore).some(function (entry) {
    return entry.text.indexOf("Seam Stitch deals") !== -1;
  }), "attacking a Seam Stitch target should deal extra Lightning DMG");

  var speedBefore = battle.getSpd(summon);
  battle.summonTurn(summon);
  assert(summon.spdStacks >= 1, "Garmentmaker should gain a SPD stack against a Seam Stitch target");
  assert(battle.getSpd(summon) > speedBefore, "Garmentmaker's SPD stack should raise its SPD");
})();

(function testQingqueHiddenHand() {
  var battle = Combat.createBattle({
    roster: [{ id: "qingque", position: "on" }],
    enemies: ["debtCollector", "debtCollector"],
    seed: 34,
    turnLimitAV: 5000
  });
  var qingque = battle.players[0];
  var enemy = battle.enemies[0];
  battle.clearTiles(qingque);
  battle.drawTiles(qingque, 4, 1);
  battle.emit("turnStart", { unit: qingque });
  assert.strictEqual(qingque.hiddenHand, true, "four matching tiles should enter Hidden Hand");
  assert.strictEqual(qingque.tiles, 0, "Hidden Hand should consume the tiles");

  var logBefore = battle.log.length;
  battle.useBasic(qingque, enemy);
  assert(battle.log.slice(logBefore).some(function (entry) {
    return entry.text.indexOf("Cherry on Top!") !== -1;
  }), "Hidden Hand should turn Flower Pick into Cherry on Top!");
  assert.strictEqual(qingque.hiddenHand, false, "Hidden Hand should end after Cherry on Top!");
})();

(function testQingqueUltimateTiles() {
  var battle = Combat.createBattle({
    roster: [{ id: "qingque", position: "on" }],
    enemies: ["debtCollector"],
    seed: 35,
    turnLimitAV: 5000
  });
  var qingque = battle.players[0];
  battle.enemies[0].hp = 99999;
  battle.enemies[0].maxHp = 99999;
  qingque.energy = qingque.maxEnergy;
  battle.useUltimateFree(qingque.uid, null);
  assert.strictEqual(qingque.tileSuits.length, 4, "Qingque Ultimate should grant four tiles");
  assert(qingque.tileSuits.every(function (suit) {
    return suit === qingque.tileSuits[0];
  }), "Qingque Ultimate tiles should all share a suit");
})();

(function testDanHengImbibitorLunae() {
  var battle = Combat.createBattle({
    roster: [{ id: "danhengil", position: "on" }],
    enemies: ["debtCollector", "debtCollector"],
    seed: 37,
    startSp: 5,
    turnLimitAV: 5000
  });
  var dhil = battle.players[0];
  var enemy = battle.enemies[0];
  battle.enemies.forEach(function (target) {
    target.hp = 99999;
    target.maxHp = 99999;
  });

  assert(battle.waitingForPlayer && battle.waitingForPlayer.uid === dhil.uid,
    "DHIL should be waiting for a player action");
  battle.performAction("skill", enemy.uid, { autoStep: false });
  assert.strictEqual(dhil.resources.squama, 1, "Fulgurant Leap should grant 1 Squama Sacrosancta");

  dhil.resources.squama = 4;
  var logBefore = battle.log.length;
  battle.useBasic(dhil, enemy);
  assert(battle.log.slice(logBefore).some(function (entry) {
    return entry.text.indexOf("Fulgurant Leap") !== -1;
  }), "4 Squama should turn the Basic ATK into Fulgurant Leap");
  assert.strictEqual(dhil.resources.squama, 0, "the Enhanced Basic should consume 4 Squama");

  dhil.energy = dhil.maxEnergy;
  battle.useUltimateFree(dhil.uid, enemy.uid);
  assert.strictEqual(dhil.resources.squama, 1, "Azure's Sanctuary should grant 1 Squama");
})();

(function testDanHengAllySkillPointTalent() {
  var battle = Combat.createBattle({
    party: ["danhengil", "qingque"],
    enemies: ["debtCollector"],
    seed: 38,
    startSp: 5
  });
  var dhil = battle.players.filter(function (player) {
    return player.characterId === "danhengil";
  })[0];
  var qingque = battle.players.filter(function (player) {
    return player.characterId === "qingque";
  })[0];
  battle.rng.next = function () { return 0; };
  battle.spendSkillPoints(qingque, 1);
  assert.strictEqual(dhil.resources.squama, 1,
    "another ally's Skill Point spend should be able to grant Squama");
})();

(function testPositionSpecificCombatKits() {
  var Chars = require("../characters.js");
  var ruanmei = Chars.byId("ruanmei");
  var original = ruanmei.combat;
  var onKit = JSON.parse(JSON.stringify(original));
  var offKit = JSON.parse(JSON.stringify(original));
  onKit.positionTagForTest = "on";
  offKit.positionTagForTest = "off";
  ruanmei.combat = { on: onKit, off: offKit };
  var onBattle;
  var offBattle;
  try {
    onBattle = Combat.createBattle({
      roster: [{ id: "ruanmei", position: "on" }],
      enemies: ["debtCollector"],
      seed: 39
    });
    offBattle = Combat.createBattle({
      roster: [{ id: "ruanmei", position: "off" }],
      enemies: ["debtCollector"],
      seed: 39
    });
  } finally {
    ruanmei.combat = original;
  }
  assert.strictEqual(onBattle.players[0].kit.positionTagForTest, "on",
    "On-Field should select combat.on");
  assert.strictEqual(offBattle.players[0].kit.positionTagForTest, "off",
    "Off-Field should select combat.off");
})();

(function testMultiSkillPointSpend() {
  var battle = Combat.createBattle({
    party: ["qingque"],
    enemies: ["debtCollector"],
    seed: 40,
    startSp: 1
  });
  var qingque = battle.players[0];
  battle.sp = 1;
  qingque.tempSp = 2;
  var spent = battle.spendSkillPoints(qingque, 2);
  assert.strictEqual(spent, 2, "the full multi-SP cost should be spent");
  assert.strictEqual(battle.sp, 0, "team SP should be consumed first");
  assert.strictEqual(qingque.tempSp, 1, "remaining cost should come from temporary SP");
})();

(function testMemospriteFlag() {
  var battle = Combat.createBattle({
    roster: [{ id: "aglaea", position: "on" }],
    enemies: ["debtCollector"],
    seed: 44,
    turnLimitAV: 5000
  });
  var aglaea = battle.players[0];
  battle.useSkill(aglaea, battle.enemies[0]);
  var garmentmaker = battle.summons[0];
  assert.strictEqual(garmentmaker.summonKind, "memosprite",
    "Garmentmaker should be tagged as a memosprite");
  assert(battle.getTargetableAllies().some(function (unit) {
    return unit.uid === garmentmaker.uid;
  }), "memosprites have their own HP and are targetable");
})();

(function testLingshaFuyuanActions() {
  var battle = Combat.createBattle({
    roster: [{ id: "lingsha", position: "on" }],
    enemies: ["debtCollector", "debtCollector"],
    seed: 41,
    startSp: 5,
    turnLimitAV: 5000
  });
  var lingsha = battle.players[0];
  var enemy = battle.enemies[0];
  assert(battle.waitingForPlayer && battle.waitingForPlayer.uid === lingsha.uid,
    "Lingsha should act first");
  battle.performAction("skill", enemy.uid, { autoStep: false });
  assert.strictEqual(battle.puppets.length, 1, "Skill should summon one Fuyuan");
  var fuyuan = battle.puppets[0];
  assert.strictEqual(fuyuan.side, "puppet", "Fuyuan should be an extra action, not a memosprite unit");
  assert.strictEqual(fuyuan.maxHp, 0, "Fuyuan should have no HP of its own");
  assert.strictEqual(battle.getTargetableAllies().indexOf(fuyuan), -1,
    "Fuyuan should not be targetable");
  assert.strictEqual(battle.summons.length, 0, "Fuyuan should not be in the memosprite list");

  battle.waitingForPlayer = null;
  battle.units.forEach(function (unit) {
    unit.av = 9999;
  });
  fuyuan.av = 0;
  var actionsBefore = fuyuan.actionsRemaining;
  lingsha.hp = 100;
  var energyBefore = lingsha.energy;
  battle.stepOnce();
  assert.strictEqual(fuyuan.actionsRemaining, actionsBefore - 1,
    "a Fuyuan turn should consume one action");
  assert(lingsha.hp > 100, "Fuyuan should heal the squad");
  assert(lingsha.energy >= energyBefore, "Fuyuan should restore Energy");
})();

(function testLingshaTeamBuff() {
  var withPuppet = Combat.createBattle({
    roster: [
      { id: "lingsha", position: "on" },
      { id: "aglaea", position: "on" }
    ],
    enemies: ["debtCollector"],
    seed: 42,
    startSp: 5
  });
  var lingsha = withPuppet.players.filter(function (player) {
    return player.characterId === "lingsha";
  })[0];
  var aglaea = withPuppet.players.filter(function (player) {
    return player.characterId === "aglaea";
  })[0];
  withPuppet.summonPuppet(lingsha, true);
  aglaea.critRate = 0;
  aglaea.luckyRate = 0;
  var boosted = withPuppet.calculateDamage(aglaea, withPuppet.enemies[0], 1, "Lightning").amount;

  var plain = Combat.createBattle({
    roster: [
      { id: "lingsha", position: "on" },
      { id: "aglaea", position: "on" }
    ],
    enemies: ["debtCollector"],
    seed: 42,
    startSp: 5
  });
  var plainAglaea = plain.players.filter(function (player) {
    return player.characterId === "aglaea";
  })[0];
  plainAglaea.critRate = 0;
  plainAglaea.luckyRate = 0;
  var normal = plain.calculateDamage(plainAglaea, plain.enemies[0], 1, "Lightning").amount;
  assert(boosted > normal, "a living Fuyuan should raise squad damage");
})();

(function testLingshaEmergencyFuyuan() {
  var battle = Combat.createBattle({
    roster: [{ id: "lingsha", position: "on" }],
    enemies: ["debtCollector"],
    seed: 43,
    startSp: 5,
    turnLimitAV: 5000
  });
  var lingsha = battle.players[0];
  battle.performAction("skill", battle.enemies[0].uid, { autoStep: false });
  var fuyuan = battle.puppets[0];
  lingsha.hp = Math.floor(lingsha.maxHp * 0.3);
  var actionsBefore = fuyuan.actionsRemaining;
  battle.damagePlayer(lingsha, 10, battle.enemies[0]);
  assert.strictEqual(fuyuan.actionsRemaining, actionsBefore - 1,
    "Fuyuan should act immediately when an On-Field ally drops below 50% HP");
  assert.strictEqual(lingsha.puppetEmergencyUses, 1,
    "the emergency trigger should consume one use");
})();

(function testArgentiUpliftAndTieredUltimate() {
  var battle = Combat.createBattle({
    roster: [{ id: "argenti", position: "on" }],
    enemies: ["debtCollector", "debtCollector"],
    seed: 45,
    startSp: 5,
    turnLimitAV: 5000
  });
  var argenti = battle.players[0];
  var enemy = battle.enemies[0];
  battle.enemies.forEach(function (target) {
    target.hp = 99999;
    target.maxHp = 99999;
  });

  battle.useBasic(argenti, enemy);
  var uplift = battle.getStatus(argenti, "uplift");
  assert(uplift && uplift.stacks >= 1, "Argenti's hits should grant Uplift");
  assert(argenti.energy > 90, "Argenti's hits should restore Energy");

  argenti.energy = 90;
  var logBefore = battle.log.length;
  battle.useUltimateFree(argenti.uid, enemy.uid);
  assert(battle.log.slice(logBefore).some(function (entry) {
    return entry.text.indexOf("Reside in the Garden, Bestow All Beauty") !== -1;
  }), "90 Energy should cast the base Ultimate");

  argenti.energy = 180;
  logBefore = battle.log.length;
  battle.useUltimateFree(argenti.uid, enemy.uid);
  assert(battle.log.slice(logBefore).some(function (entry) {
    return entry.text.indexOf("Reside in 'My' Garden, Grant Supreme Merit") !== -1;
  }), "180 Energy should cast the enhanced Ultimate");
})();

(function testArgentiOffFieldAutoAction() {
  var battle = Combat.createBattle({
    roster: [
      { id: "aglaea", position: "on" },
      { id: "argenti", position: "off" }
    ],
    enemies: ["debtCollector"],
    seed: 46,
    turnLimitAV: 5000,
    infiniteEnemyHp: true
  });
  var argenti = battle.players.filter(function (player) {
    return player.characterId === "argenti";
  })[0];
  assert(battle.getSpd(argenti) > argenti.base.spd, "off-field Argenti should use off-field action speed");

  battle.waitingForPlayer = null;
  argenti.energy = 0;
  battle.units.forEach(function (unit) {
    unit.av = 9999;
  });
  argenti.av = 0;
  var logBefore = battle.log.length;
  battle.stepOnce();
  assert(battle.log.slice(logBefore).some(function (entry) {
    return entry.text.indexOf("Justice, Blooms Here") !== -1;
  }), "off-field Argenti should act with his off-field skill");
})();

(function testArgentiOffFieldLuckyUltimate() {
  var battle = Combat.createBattle({
    roster: [
      { id: "aglaea", position: "on" },
      { id: "argenti", position: "off" }
    ],
    enemies: ["debtCollector"],
    seed: 47,
    turnLimitAV: 5000,
    infiniteEnemyHp: true
  });
  var argenti = battle.players.filter(function (player) {
    return player.characterId === "argenti";
  })[0];
  battle.waitingForPlayer = null;
  argenti.energy = 90;
  battle.rng.next = function () { return 0; };
  battle.units.forEach(function (unit) {
    unit.av = 9999;
  });
  argenti.av = 0;
  var logBefore = battle.log.length;
  battle.stepOnce();
  assert(battle.log.slice(logBefore).some(function (entry) {
    return entry.text.indexOf("Reside in 'My' Garden, Grant Supreme Merit") !== -1;
  }), "off-field Argenti's Lucky Strike roll should upgrade the Ultimate");
})();

(function testPunchlineSharedPool() {
  var battle = Combat.createBattle({
    roster: [
      { id: "aglaea", position: "on" },
      { id: "yaoguang", position: "off" }
    ],
    enemies: ["debtCollector"],
    seed: 48,
    turnLimitAV: 5000,
    infiniteEnemyHp: true
  });
  var yaoGuang = battle.players.filter(function (player) {
    return player.characterId === "yaoguang";
  })[0];
  var aglaea = battle.players.filter(function (player) {
    return player.characterId === "aglaea";
  })[0];
  battle.punchline = 0;
  yaoGuang.punchlineActionCounter = 0;

  assert(battle.isElationUnit(yaoGuang), "Yao Guang should be recognised as an Elation unit");
  assert(!battle.isElationUnit(aglaea), "Aglaea is not an Elation unit");
  battle.gainPunchline(yaoGuang, 20);
  assert.strictEqual(battle.punchline, 20, "Elation units should add to the shared Punchline pool");
  assert.strictEqual(battle.getState().punchline, 20, "getState should expose Punchline");
  assert.strictEqual(battle.getState().punchlineActive, true, "an Elation unit should activate the pool");

  battle.gainPunchline(aglaea, 20);
  assert.strictEqual(battle.punchline, 20, "non-Elation units should not generate Punchline");
  assert.strictEqual(battle.spendPunchline(yaoGuang, 20), true,
    "Elation units should spend shared Punchline");
  assert.strictEqual(battle.punchline, 0, "Punchline should decrease after spending");
})();



(function testOffFieldSpeedRule() {
  var battle = Combat.createBattle({
    roster: [
      { id: "aglaea", position: "on" },
      { id: "kafka", position: "off" }
    ],
    enemies: ["debtCollector"],
    seed: 50
  });
  var kafka = battle.players.filter(function (player) {
    return player.characterId === "kafka";
  })[0];
  assert(battle.getSpd(kafka) >= kafka.base.spd * 2,
    "1-star off-field units should use the 200% off-field speed multiplier");
})();

(function testHyacineLittleIca() {
  var battle = Combat.createBattle({
    roster: [{ id: "hyacine", position: "on" }],
    enemies: ["debtCollector", "debtCollector"],
    seed: 51,
    turnLimitAV: 5000
  });
  var hyacine = battle.players[0];
  battle.enemies.forEach(function (target) {
    target.hp = 99999;
    target.maxHp = 99999;
  });
  hyacine.hp = 100;
  battle.useSkill(hyacine, null);
  assert.strictEqual(battle.summons.length, 1, "Hyacine Skill should summon Little Ica");
  var ica = battle.summons[0];
  assert.strictEqual(ica.summonKind, "memosprite", "Ica should be a memosprite");
  assert(ica.maxHp > 0, "Ica should have her own HP");
  assert(battle.getTargetableAllies().some(function (unit) {
    return unit.uid === ica.uid;
  }), "Ica should be targetable");
  assert(hyacine.hp > 100, "Hyacine Skill should heal the squad");
  assert(battle.healingTally > 0, "healing should be recorded in the tally");

  battle.healingTally = 1000;
  var enemy = battle.enemies[0];
  var hpBefore = enemy.hp;
  battle.summonTurn(ica);
  assert(enemy.hp < hpBefore, "Ica should damage enemies when she acts");
  assert(Math.abs(battle.healingTally - 880) < 0.001,
    "Ica should clear 12% of the healing tally after acting");
  var lastDamageEvent = battle.damageEvents[battle.damageEvents.length - 1];
  assert.strictEqual(lastDamageEvent.sourceCharacterId, "hyacine",
    "memosprite damage should resolve to its owner for SFX");

  hyacine.energy = hyacine.maxEnergy;
  var logBefore = battle.log.length;
  battle.useUltimateFree(hyacine.uid, enemy.uid);
  assert(battle.log.slice(logBefore).some(function (entry) {
    return entry.text.indexOf("Little Ica uses O Sky, Heed My Plea") !== -1;
  }), "Hyacine Ultimate should make Little Ica act immediately");
})();









(function testMortenaxBladeZone() {
  var battle = Combat.createBattle({
    roster: [
      { id: "aglaea", position: "on" },
      { id: "mortenaxblade", position: "off" }
    ],
    enemies: ["debtCollector", "debtCollector"],
    seed: 56,
    infiniteEnemyHp: true,
    turnLimitAV: 5000
  });
  var blade = battle.players.filter(function (player) {
    return player.characterId === "mortenaxblade";
  })[0];
  assert(battle.hasStatus(blade, "blade_zone"),
    "Mortenax Blade should deploy the Zone at battle start");
  assert(battle.hasStatus(battle.enemies[0], "balefire_bind"),
    "Zone deployment should apply Balefire Bind");
  var bind = battle.getStatus(battle.enemies[0], "balefire_bind");
  assert.strictEqual(bind.data.defReduction, 0.2,
    "Balefire Bind should reduce DEF by 20%");
  assert.strictEqual(bind.data.dmgTakenPct, 0.3,
    "Balefire Bind should increase DMG taken by 30%");
  assert(Math.abs(battle.getZoneDamageBonus(blade) - 1.0) < 0.001,
    "1-star Zone should give +40% team DMG and +60% self DMG");
  assert(Math.abs(battle.getZoneUltimateDamageBonus(blade) - 0.6) < 0.001,
    "1-star Zone should give +60% Ultimate DMG");
  assert(battle.log.some(function (entry) {
    return entry.text.indexOf("A Rain of Blades Seals Fate") !== -1;
  }), "Off-field Mortenax Blade should act with his Skill");
})();

(function testMortenaxBladeChargeFollowUp() {
  var battle = Combat.createBattle({
    roster: [
      { id: "aglaea", position: "on" },
      { id: "mortenaxblade", position: "off" }
    ],
    enemies: ["debtCollector"],
    seed: 57,
    infiniteEnemyHp: true,
    turnLimitAV: 5000
  });
  var blade = battle.players.filter(function (player) {
    return player.characterId === "mortenaxblade";
  })[0];
  var aglaea = battle.players.filter(function (player) {
    return player.characterId === "aglaea";
  })[0];
  blade.bladeCharge = 0;
  var logBefore = battle.log.length;
  for (var i = 0; i < 9; i++) {
    battle.emit("allyAction", {
      actor: aglaea,
      actionId: "basic",
      target: battle.enemies[0]
    });
  }
  assert.strictEqual(blade.bladeCharge, 0,
    "Nine ally attacks should consume the Charge and trigger the follow-up");
  assert(battle.log.slice(logBefore).some(function (entry) {
    return entry.text.indexOf("uses an extra Skill as a Follow-Up ATK") !== -1;
  }), "Mortenax Blade should use an extra Skill at 9 Charge");
})();

(function testMortenaxBladeSkillHpRules() {
  var battle = Combat.createBattle({
    roster: [
      { id: "aglaea", position: "on" },
      { id: "mortenaxblade", position: "off" }
    ],
    enemies: ["debtCollector"],
    seed: 58,
    infiniteEnemyHp: true,
    turnLimitAV: 5000
  });
  var blade = battle.players.filter(function (player) {
    return player.characterId === "mortenaxblade";
  })[0];
  blade.hp = 1;
  var logBefore = battle.log.length;
  battle.useSkill(blade, battle.enemies[0]);
  assert(battle.log.slice(logBefore).some(function (entry) {
    return entry.text.indexOf("cannot use A Rain of Blades Seals Fate") !== -1;
  }), "Mortenax Blade cannot use his Skill at 1 HP");
  assert.strictEqual(blade.hp, 1, "The failed Skill should not consume HP");

  blade.hp = blade.maxHp;
  battle.useSkill(blade, battle.enemies[0]);
  assert.strictEqual(blade.hp, blade.maxHp - Math.floor(blade.maxHp * 0.15),
    "The Skill should consume 15% of max HP");
})();

(function testPermansorTerraeSouldragon() {
  var battle = Combat.createBattle({
    roster: [
      { id: "aglaea", position: "on" },
      { id: "danhengpt", position: "off" }
    ],
    enemies: ["debtCollector", "debtCollector"],
    seed: 59,
    turnLimitAV: 5000
  });
  var aglaea = battle.players.filter(function (player) {
    return player.characterId === "aglaea";
  })[0];
  var permansor = battle.players.filter(function (player) {
    return player.characterId === "danhengpt";
  })[0];
  var state = battle.getState();
  var permansorState = state.units.filter(function (unit) {
    return unit.characterId === "danhengpt";
  })[0];
  assert.strictEqual(permansorState.hasUltimate, false,
    "Permansor Terrae's skill-only kit should not show an Ultimate/Energy bar");
  assert.strictEqual(battle.getSpd(permansor), 194,
    "Off-field permansor speed should use the 200%/250%/300%/300% scale");

  var spirit = battle.summons.filter(function (summon) {
    return summon.summonKind === "spirit" && summon.name === "Souldragon";
  })[0];
  assert(spirit, "the Skill should summon Souldragon for the Bondmate");
  assert.strictEqual(spirit.ownerUid, permansor.uid,
    "Souldragon should be owned/scaled by Dan Heng");
  assert.strictEqual(spirit.hostUid, aglaea.uid,
    "Souldragon should be hosted by the Bondmate");
  assert.strictEqual(spirit.targetable, false,
    "Souldragon should be untargetable");
  assert.strictEqual(spirit.hasHp, false, "Souldragon should have no HP");
  assert.strictEqual(spirit.base.spd, 220,
    "1-star Souldragon should have 220 SPD");
  assert.strictEqual(battle.getTargetableAllies().indexOf(spirit), -1,
    "Souldragon should be excluded from targeted ally pools");
  assert(battle.hasStatus(aglaea, "souldragon_bond"),
    "the highest-ATK front-line ally should become the Bondmate");
  assert(battle.hasStatus(aglaea, "souldragon_bond") &&
    battle.getStatus(aglaea, "souldragon_bond").data.atkFlat > 0,
    "the Bondmate should gain flat ATK from Dan Heng");
  assert(aglaea.shield > 0, "the Skill should shield front-line allies");
  assert.strictEqual(permansor.shield, 0,
    "the off-field Dan Heng should not receive his own front-line Shield");
})();

(function testSouldragonAction() {
  var battle = Combat.createBattle({
    roster: [
      { id: "aglaea", position: "on" },
      { id: "danhengpt", position: "off" }
    ],
    enemies: ["debtCollector", "debtCollector"],
    seed: 60,
    turnLimitAV: 5000
  });
  var aglaea = battle.players.filter(function (player) {
    return player.characterId === "aglaea";
  })[0];
  var spirit = battle.summons.filter(function (summon) {
    return summon.summonKind === "spirit";
  })[0];
  battle.enemies.forEach(function (enemy) {
    enemy.hp = 99999;
    enemy.maxHp = 99999;
  });
  aglaea.shield = 0;
  battle.applyStatus(aglaea, {
    id: "test_debuff",
    name: "Test Debuff",
    kind: "debuff",
    turns: 2
  });
  var damageBefore = battle.damageEvents.length;
  var logBefore = battle.log.length;
  battle.spiritTurn(spirit);

  assert(!battle.hasStatus(aglaea, "test_debuff"),
    "Souldragon should cleanse one debuff from front-line allies");
  assert(aglaea.shield > 0, "Souldragon should shield front-line allies");
  assert(battle.log.slice(logBefore).some(function (entry) {
    return entry.text.indexOf("Souldragon launches a follow-up attack") !== -1;
  }), "Souldragon should launch a follow-up attack");
  var newEvents = battle.damageEvents.slice(damageBefore);
  assert(newEvents.some(function (event) {
    return event.sourceCharacterId === "danhengpt";
  }), "the Souldragon physical hit should use Dan Heng as its source");
  assert(newEvents.some(function (event) {
    return event.sourceCharacterId === "aglaea";
  }), "the Souldragon extra hit should use the Bondmate as its source");
})();

(function testAshveilBaitAndDefReduction() {
  var battle = Combat.createBattle({
    roster: [
      { id: "aglaea", position: "on" },
      { id: "ashveil", position: "off" }
    ],
    enemies: ["debtCollector", "debtCollector"],
    seed: 61,
    infiniteEnemyHp: true,
    turnLimitAV: 5000
  });
  var ashveil = battle.players.filter(function (player) {
    return player.characterId === "ashveil";
  })[0];
  var aglaea = battle.players.filter(function (player) {
    return player.characterId === "aglaea";
  })[0];
  var baited = battle.enemies.filter(function (enemy) {
    return battle.hasStatus(enemy, "ashveil_bait");
  });
  assert.strictEqual(baited.length, 1, "Ashveil should keep exactly one Bait target");
  assert(Math.abs(battle.getBaitDefReduction() - 0.30) < 0.001,
    "1-star Bait should reduce all enemy DEF by 30%");
  assert.strictEqual(ashveil.ashveilCharge, 2,
    "Ashveil should start with 2 Charge");
  assert(battle.getStatus(aglaea, "ashveil_team_crit"),
    "Ashveil should apply the team CRIT DMG buff at battle start");
})();

(function testAshveilBaitFollowUp() {
  var battle = Combat.createBattle({
    roster: [
      { id: "aglaea", position: "on" },
      { id: "ashveil", position: "off" }
    ],
    enemies: ["debtCollector", "debtCollector"],
    seed: 62,
    infiniteEnemyHp: true,
    turnLimitAV: 5000
  });
  var ashveil = battle.players.filter(function (player) {
    return player.characterId === "ashveil";
  })[0];
  battle.enemies.forEach(function (enemy) {
    enemy.infiniteHp = false;
    enemy.hp = 99999;
    enemy.maxHp = 99999;
  });
  var bait = battle.getAshveilBaitTarget();
  assert(bait, "a Bait target should exist before the follow-up test");
  ashveil.energy = 0;
  ashveil.ashveilCharge = 2;
  ashveil.gluttony = 0;
  ashveil.ashveilBaitAction = -1;
  battle.performAction("basic", bait.uid, { autoStep: false });
  assert.strictEqual(ashveil.ashveilCharge, 1,
    "A front-line ally attacking Bait should consume 1 Charge");
  assert.strictEqual(ashveil.gluttony, 2,
    "The Bait follow-up should grant 2 Gluttony");
  assert.strictEqual(ashveil.energy, 13,
    "Bait attack and follow-up should restore 8 + 5 Energy");
})();

(function testAshveilUltimateEnhancedFollowUp() {
  var battle = Combat.createBattle({
    roster: [{ id: "ashveil", position: "on" }],
    enemies: ["debtCollector", "debtCollector"],
    seed: 63,
    turnLimitAV: 5000
  });
  var ashveil = battle.players[0];
  battle.enemies.forEach(function (enemy) {
    enemy.hp = 99999;
    enemy.maxHp = 99999;
  });
  var bait = battle.getAshveilBaitTarget();
  assert(bait, "Battle start should mark a Bait target");
  ashveil.energy = 150;
  ashveil.ashveilCharge = 0;
  ashveil.gluttony = 8;
  var logBefore = battle.log.length;
  battle.useUltimateFree(ashveil.uid, bait.uid);
  var newLogs = battle.log.slice(logBefore).map(function (entry) {
    return entry.text;
  }).join("\n");
  assert(newLogs.indexOf("launches an enhanced follow-up attack") !== -1,
    "Ashveil's Ultimate should launch an enhanced follow-up");
  assert.strictEqual(ashveil.ashveilCharge, 3,
    "Ashveil's Ultimate should grant 3 Charge");
  assert.strictEqual(ashveil.gluttony, 0,
    "Enhanced follow-up extra hits should consume 4 Gluttony each");
  assert.strictEqual(ashveil.energy, 5,
    "The enhanced follow-up should restore 5 Energy");
})();

(function testGilgameshTeamBuffsAndInterest() {
  var battle = Combat.createBattle({
    roster: [
      { id: "aglaea", position: "on", equipment: ["gear-a", "gear-b"] },
      { id: "gilgamesh", position: "off", equipment: ["gear-c"] }
    ],
    enemies: ["debtCollector", "debtCollector"],
    seed: 64,
    infiniteEnemyHp: true,
    turnLimitAV: 5000
  });
  var aglaea = battle.players.filter(function (player) {
    return player.characterId === "aglaea";
  })[0];
  var gilgamesh = battle.players.filter(function (player) {
    return player.characterId === "gilgamesh";
  })[0];

  var aura = battle.getStatus(aglaea, "gilgamesh_aura");
  assert(aura, "Gilgamesh should apply his team ATK/CRIT DMG aura at battle start");
  assert(Math.abs(aura.data.atkPct - 0.90) < 0.001,
    "A 350 Max Energy ally should receive +30% plus +60% from Gilgamesh's aura");
  assert(Math.abs(aura.data.critDmg - 0.90) < 0.001,
    "The aura should also grant CRIT DMG");

  var teamLucky = battle.getStatus(aglaea, "gilgamesh_lucky");
  var selfLucky = battle.getStatus(gilgamesh, "gilgamesh_lucky");
  assert(teamLucky && Math.abs(teamLucky.data.luckyDmg - 0.06) < 0.001,
    "Three squad equipment should give the team +6% Lucky Strike DMG");
  assert(selfLucky && Math.abs(selfLucky.data.luckyDmg - 0.12) < 0.001,
    "1-star Gilgamesh should receive 200% of the equipment Lucky Strike effect");
  assert.strictEqual(gilgamesh.interest, 3,
    "Gilgamesh should start with 3 Interest at 1 star");
  assert(battle.hasStatus(gilgamesh, "gilgamesh_interest_crit"),
    "Starting Interest should grant the CRIT DMG status");

  var spdBefore = battle.getSpd(gilgamesh);
  battle.addInterest(gilgamesh, 1);
  assert.strictEqual(gilgamesh.interest, 4, "Interest should increase by 1");
  assert(battle.getSpd(gilgamesh) > spdBefore,
    "Each Interest should increase Gilgamesh's SPD by 5%");

  battle.useSkill(gilgamesh, battle.enemies[0]);
  var recognition = battle.getStatus(gilgamesh, "gilgamesh_king");
  assert(recognition && Math.abs(recognition.data.defIgnore - 0.30) < 0.001,
    "Gate of Babylon should grant 30% DEF ignore for 3 turns");
})();

(function testGilgameshUltimateInterest() {
  var battle = Combat.createBattle({
    roster: [
      { id: "aglaea", position: "on" },
      { id: "gilgamesh", position: "off" }
    ],
    enemies: ["debtCollector"],
    seed: 65,
    infiniteEnemyHp: true,
    turnLimitAV: 5000
  });
  var aglaea = battle.players.filter(function (player) {
    return player.characterId === "aglaea";
  })[0];
  var gilgamesh = battle.players.filter(function (player) {
    return player.characterId === "gilgamesh";
  })[0];
  gilgamesh.energy = 0;
  gilgamesh.interest = 0;
  aglaea.energy = aglaea.maxEnergy;
  battle.useUltimateFree(aglaea.uid, battle.enemies[0].uid);
  assert.strictEqual(gilgamesh.interest, 4,
    "An allied Ultimate should grant 3 Interest plus the action's 1 Interest");
  assert.strictEqual(gilgamesh.energy, 105,
    "An allied 350-cost Ultimate should restore 30% of its energy to Gilgamesh");
  assert(battle.hasStatus(gilgamesh, "gilgamesh_ultimate_buff"),
    "An allied Ultimate should grant Gilgamesh the Ultimate DMG buff");

  gilgamesh.energy = gilgamesh.maxEnergy;
  gilgamesh.interest = 0;
  battle.useUltimateFree(gilgamesh.uid, battle.enemies[0].uid);
  assert.strictEqual(gilgamesh.interest, 2,
    "Gilgamesh's own Ultimate should grant 2 Interest");
})();

(function testSeeleExecuteAndExtraTurn() {
  var battle = Combat.createBattle({
    roster: [{ id: "seele", position: "on" }],
    enemies: ["debtCollector", "debtCollector"],
    seed: 66,
    turnLimitAV: 5000
  });
  var seele = battle.players[0];
  var target = battle.enemies[0];
  target.infiniteHp = false;
  target.maxHp = 1000000;
  target.hp = 80000;
  assert(battle.waitingForPlayer && battle.waitingForPlayer.uid === seele.uid,
    "Seele should be the first waiting player in this test");
  battle.performAction("skill", target.uid, { autoStep: false });

  assert(!target.alive, "Execution should execute a target below the threshold");
  var executeEvents = battle.damageEvents.filter(function (event) {
    return event.kind === "execute";
  });
  assert(executeEvents.length >= 1, "The execute should be recorded as execute DMG");
  assert(seele.extraTurnActive, "An attack kill should grant Seele an extra turn");
  assert(battle.hasStatus(seele, "seele_amplified"),
    "A kill should grant Seele Amplified");
  assert(Math.abs(battle.getStatus(seele, "seele_amplified").data.dmgPct - 0.80) < 0.001,
    "Amplified should grant +80% DMG");
})();

(function testSeeleAutoSkill() {
  var battle = Combat.createBattle({
    roster: [
      { id: "seele", position: "on" },
      { id: "herta", position: "off" }
    ],
    enemies: ["debtCollector"],
    seed: 67,
    turnLimitAV: 5000
  });
  var seele = battle.players.filter(function (player) {
    return player.characterId === "seele";
  })[0];
  var herta = battle.players.filter(function (player) {
    return player.characterId === "herta";
  })[0];
  var target = battle.enemies[0];
  target.infiniteHp = false;
  target.maxHp = 1000000;
  target.hp = 600000;
  seele.seeleAutoSkillAction = -1;
  seele.seeleAutoSkillGuard = false;
  var spBefore = battle.sp;
  var energyBefore = seele.energy;
  var hpBefore = target.hp;
  var logBefore = battle.log.length;

  battle.emit("afterHit", {
    attacker: herta,
    target: target,
    amount: 0,
    hit: {},
    wasBroken: false
  });

  assert(target.hp < hpBefore,
    "Seele should automatically cast Skill when an ally leaves the target at 70% HP or less");
  assert(battle.log.slice(logBefore).some(function (entry) {
    return entry.text.indexOf("Seele uses Returning Blade") !== -1;
  }), "The automatic action should be Seele's Skill");
  assert.strictEqual(battle.sp, spBefore,
    "Seele's automatic Skill should not spend Skill Points");
  assert.strictEqual(seele.energy, energyBefore,
    "Seele's automatic Skill should not restore Energy");
  assert(seele.buffs.some(function (buff) {
    return buff.stat === "spd" && Math.abs(buff.amount - 0.25) < 0.001;
  }), "Seele's Skill should apply its SPD buff");
})();

(function testNatashaPassiveEnergyAndGift() {
  var battle = Combat.createBattle({
    roster: [
      { id: "aglaea", position: "on" },
      { id: "natasha", position: "off" },
      { id: "kafka", position: "off" }
    ],
    enemies: ["debtCollector"],
    seed: 68,
    infiniteEnemyHp: true,
    turnLimitAV: 5000
  });
  var aglaea = battle.players.filter(function (player) {
    return player.characterId === "aglaea";
  })[0];
  var natasha = battle.players.filter(function (player) {
    return player.characterId === "natasha";
  })[0];
  var kafka = battle.players.filter(function (player) {
    return player.characterId === "kafka";
  })[0];
  var enemy = battle.enemies[0];

  assert(natasha.passive, "Natasha should be a passive unit");
  assert(!battle.getTurnOrder(10).some(function (unit) {
    return unit.uid === natasha.uid;
  }), "Natasha should not appear in the turn order");
  var stateNatasha = battle.getState().units.filter(function (unit) {
    return unit.uid === natasha.uid;
  })[0];
  assert(stateNatasha && stateNatasha.passive === true,
    "Passive state should be exposed to the UI");

  natasha.energy = 45;
  natasha.natashaEnergyAction = -1;
  aglaea.hp = 100;
  for (var i = 0; i < 3; i++) {
    battle.actionCount++;
    battle.emit("playerDamaged", {
      target: aglaea,
      amount: 0,
      attacker: enemy
    });
  }
  assert.strictEqual(natasha.energy, 0,
    "Reaching 90 Energy should automatically cast and consume Natasha's Ultimate");
  assert(battle.hasStatus(aglaea, "natasha_gift"),
    "Natasha's Ultimate should grant Gift to front-line allies");
  assert(!battle.hasStatus(kafka, "natasha_gift"),
    "Gift should not be granted to off-field allies");
  var gift = battle.getStatus(aglaea, "natasha_gift");
  assert(gift.stacks >= 1 && gift.stacks <= 3,
    "Gift should grant 1-3 stacks");
  assert(Math.abs(gift.data.dmgPct - 0.20) < 0.001 &&
    Math.abs(gift.data.healPct - 0.06) < 0.001 &&
    gift.data.healFlat === 120,
    "Off-field Gift should expose the star-1 damage and heal values");
  assert(aglaea.hp > 100, "Natasha's Ultimate should heal front-line allies");

  aglaea.hp = 500;
  battle.emit("turnStart", { unit: aglaea });
  assert(aglaea.hp > 500, "Gift should heal its holder at turn start");

  var energyBefore = natasha.energy;
  natasha.natashaEnergyAction = -1;
  battle.actionCount++;
  battle.emit("playerDamaged", { target: aglaea, amount: 0, attacker: enemy });
  battle.emit("playerDamaged", { target: aglaea, amount: 0, attacker: enemy });
  assert.strictEqual(natasha.energy, energyBefore + 15,
    "Enemy attacks should restore 15 Energy once per enemy action");
})();

(function testJingliuSkillBloodflameAndForm() {
  var battle = Combat.createBattle({
    roster: [
      { id: "aglaea", position: "on" },
      { id: "jingliu", position: "off" },
      { id: "mortenaxblade", position: "off" }
    ],
    enemies: ["debtCollector"],
    seed: 69,
    infiniteEnemyHp: true,
    turnLimitAV: 5000
  });
  var aglaea = battle.players.filter(function (player) {
    return player.characterId === "aglaea";
  })[0];
  var jingliu = battle.players.filter(function (player) {
    return player.characterId === "jingliu";
  })[0];
  var stateJingliu = battle.getState().units.filter(function (unit) {
    return unit.uid === jingliu.uid;
  })[0];
  assert(stateJingliu.hasUltimate === false,
    "A low-HP trigger Ultimate should not show an Energy bar");
  assert(stateJingliu.ultimateTrigger === "lowHp",
    "The UI should know Jingliu's Ultimate trigger");

  battle.removeStatus(jingliu, "jingliu_form");
  jingliu.jingliuForm = false;
  aglaea.hp = aglaea.maxHp;
  jingliu.hp = jingliu.maxHp;
  battle.useSkill(jingliu, battle.enemies[0]);

  var form = battle.getStatus(jingliu, "jingliu_form");
  assert(form && Math.abs(form.data.critRate - 0.50) < 0.001 &&
    Math.abs(form.data.critDmg - 2.20) < 0.001,
    "The first Skill should enter Frostbane with +50% CRIT Rate and +220% CRIT DMG at 1 star");
  var coldMoon = battle.getStatus(aglaea, "jingliu_coldmoon");
  assert(coldMoon && Math.abs(coldMoon.data.critDmg - 0.60) < 0.001,
    "The Skill should grant the squad +60% CRIT DMG at 1 star");
  assert.strictEqual(jingliu.hp,
    jingliu.maxHp - Math.floor(jingliu.maxHp * 0.33),
    "The Skill should consume 33% of Jingliu's Max HP");
  assert.strictEqual(aglaea.hp,
    aglaea.maxHp - Math.floor(aglaea.maxHp * 0.02 * 2),
    "Two Bloodflame members should drain 4% of each front-line ally's Max HP");
})();

(function testJingliuLowHpUltimateTrigger() {
  var battle = Combat.createBattle({
    roster: [
      { id: "aglaea", position: "on" },
      { id: "jingliu", position: "off" }
    ],
    enemies: ["debtCollector"],
    seed: 70,
    infiniteEnemyHp: true,
    turnLimitAV: 5000
  });
  var aglaea = battle.players.filter(function (player) {
    return player.characterId === "aglaea";
  })[0];
  var jingliu = battle.players.filter(function (player) {
    return player.characterId === "jingliu";
  })[0];
  battle.waitingForPlayer = null;
  jingliu.av = 0;
  jingliu.hp = Math.floor(jingliu.maxHp * 0.30);
  aglaea.av = 1;
  battle.enemies[0].av = 99999;
  battle.step();

  assert.strictEqual(jingliu.hp, jingliu.maxHp,
    "Jingliu should auto-cast her low-HP Ultimate, heal 100%, and end above the threshold");
  assert(battle.log.some(function (entry) {
    return entry.text.indexOf("Jingliu uses Ephemeral Blossom, Dream of the Heavenly River") !== -1;
  }), "The low-HP Ultimate should appear in the battle log");
})();

(function testHimekoChargeFollowUpAndVulnerability() {
  var battle = Combat.createBattle({
    roster: [
      { id: "aglaea", position: "on" },
      { id: "himeko", position: "off" }
    ],
    enemies: ["debtCollector", "debtCollector"],
    seed: 71,
    infiniteEnemyHp: true,
    turnLimitAV: 5000
  });
  var aglaea = battle.players.filter(function (player) {
    return player.characterId === "aglaea";
  })[0];
  var himeko = battle.players.filter(function (player) {
    return player.characterId === "himeko";
  })[0];
  var stateHimeko = battle.getState().units.filter(function (unit) {
    return unit.uid === himeko.uid;
  })[0];
  assert(stateHimeko.hasUltimate === false,
    "Skill-only Himeko should not show an Energy bar");
  assert(himeko.himekoCharge === 1,
    "Himeko should start with 1 Charge");

  himeko.himekoCharge = 1;
  battle.emit("afterBreak", { target: battle.enemies[0], attacker: aglaea });
  battle.emit("afterBreak", { target: battle.enemies[0], attacker: aglaea });
  battle.emit("afterBreak", { target: battle.enemies[0], attacker: aglaea });
  assert.strictEqual(himeko.himekoCharge, 3,
    "Enemy Weakness Breaks should raise Himeko's Charge, capped at 3");

  himeko.himekoCharge = 3;
  himeko.himekoFollowUpAction = -1;
  himeko.himekoAttackAction = -1;
  battle.enemies.forEach(function (enemy) {
    enemy.toughness = enemy.maxToughness;
    enemy.broken = false;
  });
  battle.actionCount++;
  battle.emit("afterHit", {
    attacker: aglaea,
    target: battle.enemies[0],
    amount: 0,
    hit: {},
    wasBroken: false
  });
  battle.emit("allyAction", {
    actor: aglaea,
    actionId: "basic",
    target: battle.enemies[0]
  });

  assert.strictEqual(himeko.himekoCharge, 0,
    "The 3-Charge follow-up should consume all Charge");
  battle.enemies.forEach(function (enemy) {
    var mark = battle.getStatus(enemy, "himeko_vulnerability");
    assert(mark && Math.abs(mark.data.dmgTakenPct - 0.10) < 0.001,
      "Himeko's follow-up should apply +10% DMG taken at 1 star");
  });
})();

(function testHimekoBreakEffectScaling() {
  var battle = Combat.createBattle({
    roster: [
      { id: "aglaea", position: "on" },
      { id: "himeko", position: "off" }
    ],
    enemies: ["debtCollector"],
    seed: 72,
    infiniteEnemyHp: true,
    turnLimitAV: 5000
  });
  var himeko = battle.players.filter(function (player) {
    return player.characterId === "himeko";
  })[0];
  var enemy = battle.enemies[0];
  enemy.infiniteHp = false;
  enemy.maxHp = 10000;
  enemy.hp = 10000;
  enemy.toughness = 10;
  enemy.broken = false;

  battle.applyToughnessDamage(enemy, 10, himeko);
  var breakEvents = battle.damageEvents.filter(function (event) {
    return event.kind === "break" && event.sourceUid === himeko.uid;
  });
  assert(breakEvents.length >= 1, "Breaking the enemy should record Break DMG");
  assert.strictEqual(breakEvents[breakEvents.length - 1].amount, 2000,
    "Himeko's 1-star +100% Break Effect should double a 10% Max HP Break");
})();

(function testSaberOnFieldStart() {
  var battle = Combat.createBattle({
    roster: [{ id: "saber", position: "on" }],
    enemies: ["debtCollector"],
    seed: 76,
    infiniteEnemyHp: true,
    turnLimitAV: 5000
  });
  var saber = battle.players[0];
  assert(battle.waitingForPlayer && battle.waitingForPlayer.uid === saber.uid,
    "On-field Saber should become the waiting player");
  assert.strictEqual(saber.energy, 180,
    "Saber should start at 180 of 360 Energy");
  assert.strictEqual(saber.saberStacks, 1,
    "Saber should start with 1 Core Resonance");
  var king = battle.getStatus(saber, "saber_king");
  assert(king && Math.abs(king.data.critDmg - 0.88) < 0.001,
    "Saber's starting talent should grant +88% CRIT DMG at 1 star");
  var actionIds = battle.getState().actions.map(function (action) {
    return action.id;
  });
  assert(actionIds.indexOf("basic") !== -1 && actionIds.indexOf("ultimate") !== -1 &&
    actionIds.indexOf("skill") === -1,
    "A skill-less on-field kit should expose only Basic and Ultimate");
})();

(function testSaberBasicAndOverflow() {
  var battle = Combat.createBattle({
    roster: [
      { id: "aglaea", position: "on" },
      { id: "saber", position: "off" }
    ],
    enemies: ["debtCollector", "debtCollector"],
    seed: 77,
    infiniteEnemyHp: true,
    turnLimitAV: 5000
  });
  var saber = battle.players.filter(function (player) {
    return player.characterId === "saber";
  })[0];
  saber.energy = 0;
  saber.saberStacks = 3;
  saber.saberOverflow = 0;
  var before = battle.damageEvents.filter(function (event) {
    return event.sourceUid === saber.uid;
  }).length;
  battle.useBasic(saber, battle.enemies[0]);
  var after = battle.damageEvents.filter(function (event) {
    return event.sourceUid === saber.uid;
  }).length;
  assert.strictEqual(after - before, 4,
    "Against two enemies, Saber's Basic should hit twice per enemy");
  assert.strictEqual(saber.saberStacks, 0,
    "Saber's Basic should remove all Core Resonance");
  assert.strictEqual(saber.energy, 50,
    "The Basic should grant 20 Energy plus 10 per removed Core Resonance");

  saber.energy = 350;
  saber.saberOverflow = 0;
  battle.gainEnergy(saber, 50);
  assert.strictEqual(saber.energy, 360,
    "Energy gained at the cap should fill Energy");
  assert.strictEqual(saber.saberOverflow, 40,
    "Excess Energy should enter the overflow pool");
  battle.gainEnergy(saber, 100);
  assert.strictEqual(saber.saberOverflow, 120,
    "Overflow Energy should be capped at 120");

  var oneEnemyBattle = Combat.createBattle({
    roster: [
      { id: "aglaea", position: "on" },
      { id: "saber", position: "off" }
    ],
    enemies: ["debtCollector"],
    seed: 79,
    infiniteEnemyHp: true,
    turnLimitAV: 5000
  });
  var oneEnemySaber = oneEnemyBattle.players.filter(function (player) {
    return player.characterId === "saber";
  })[0];
  oneEnemySaber.energy = 0;
  oneEnemySaber.saberStacks = 0;
  oneEnemySaber.saberOverflow = 0;
  var oneBefore = oneEnemyBattle.damageEvents.filter(function (event) {
    return event.sourceUid === oneEnemySaber.uid;
  }).length;
  oneEnemyBattle.useBasic(oneEnemySaber, oneEnemyBattle.enemies[0]);
  var oneAfter = oneEnemyBattle.damageEvents.filter(function (event) {
    return event.sourceUid === oneEnemySaber.uid;
  }).length;
  assert.strictEqual(oneAfter - oneBefore, 2,
    "Against one enemy, Saber's Basic should add a second full hit");
})();

(function testSaberUltimateAndAllyUltTalent() {
  var battle = Combat.createBattle({
    roster: [
      { id: "aglaea", position: "on" },
      { id: "saber", position: "off" }
    ],
    enemies: ["debtCollector", "debtCollector"],
    seed: 78,
    infiniteEnemyHp: true,
    turnLimitAV: 5000
  });
  var aglaea = battle.players.filter(function (player) {
    return player.characterId === "aglaea";
  })[0];
  var saber = battle.players.filter(function (player) {
    return player.characterId === "saber";
  })[0];
  saber.energy = 360;
  saber.saberStacks = 3;
  saber.saberBonusHits = 5;
  saber.saberOverflow = 50;
  var before = battle.damageEvents.filter(function (event) {
    return event.sourceUid === saber.uid;
  }).length;
  battle.useUltimateFree(saber.uid, battle.enemies[0].uid);
  var after = battle.damageEvents.filter(function (event) {
    return event.sourceUid === saber.uid;
  }).length;
  assert.strictEqual(after - before, 17,
    "The Ultimate should hit all enemies plus 10 base and 5 bonus random hits");
  assert.strictEqual(saber.energy, 80,
    "The Ultimate should restore 30 Energy from Core Resonance and 50 overflow");
  assert.strictEqual(saber.saberStacks, 0,
    "The Ultimate should remove all Core Resonance");
  assert.strictEqual(saber.saberBonusHits, 5,
    "The bonus hit count should persist after the Ultimate");
  assert.strictEqual(saber.saberOverflow, 0,
    "The overflow pool should be cleared after the Ultimate");

  saber.saberStacks = 0;
  saber.saberBonusHits = 0;
  battle.emit("afterUltimate", {
    unit: aglaea,
    ultimate: aglaea.kit.ultimate,
    target: battle.enemies[0]
  });
  assert.strictEqual(saber.saberStacks, 5,
    "An allied Ultimate should grant 5 Core Resonance at 1 star");
  assert.strictEqual(saber.saberBonusHits, 1,
    "An allied Ultimate should grant one bonus Ultimate hit at 1 star");

  saber.saberBonusHits = 4;
  battle.emit("afterUltimate", {
    unit: aglaea,
    ultimate: aglaea.kit.ultimate,
    target: battle.enemies[0]
  });
  assert.strictEqual(saber.saberBonusHits, 4,
    "Saber's bonus Ultimate hits should be capped");
})();

(function testAnaxaWeaknessExposureAndExtraSkill() {
  var battle = Combat.createBattle({
    roster: [
      { id: "aglaea", position: "on" },
      { id: "anaxa", position: "off" }
    ],
    enemies: ["debtCollector"],
    seed: 81,
    infiniteEnemyHp: true,
    turnLimitAV: 5000
  });
  var aglaea = battle.players.filter(function (player) {
    return player.characterId === "aglaea";
  })[0];
  var anaxa = battle.players.filter(function (player) {
    return player.characterId === "anaxa";
  })[0];
  var enemy = battle.enemies[0];
  var stateAnaxa = battle.getState().units.filter(function (unit) {
    return unit.uid === anaxa.uid;
  })[0];
  assert(stateAnaxa.hasUltimate === false,
    "Skill-only Anaxa should not show an Energy bar");
  var baseBuff = battle.getStatus(aglaea, "anaxa_lecture");
  var bondBuff = battle.getStatus(aglaea, "anaxa_lecture_bond");
  assert(baseBuff && bondBuff &&
    Math.abs(baseBuff.data.dmgPct - 0.25) < 0.001 &&
    Math.abs(bondBuff.data.dmgPct - 0.25) < 0.001,
    "Aglaea should receive the base and shared-bond team DMG buffs");
  var insight = battle.getStatus(anaxa, "anaxa_insight");
  assert(insight && Math.abs(insight.data.critDmg - 1.40) < 0.001,
    "Anaxa should start with +140% CRIT DMG at 1 star");

  enemy.weakness = [];
  enemy.statuses = enemy.statuses.filter(function (status) {
    return status.kind !== "weakness";
  });
  anaxa.tempDmgPct = 0;
  var before = battle.damageEvents.filter(function (event) {
    return event.sourceUid === anaxa.uid;
  }).length;
  var logBefore = battle.log.length;
  battle.useSkill(anaxa, enemy);
  var after = battle.damageEvents.filter(function (event) {
    return event.sourceUid === anaxa.uid;
  }).length;
  assert.strictEqual(after - before, 10,
    "Anaxa's 5-hit Skill should hit again with an extra Skill once the target reaches 5 Weaknesses");
  assert.strictEqual(battle.getDistinctWeaknesses(enemy).length, 7,
    "Repeated hits should eventually add all seven Weaknesses");
  assert(battle.log.slice(logBefore).some(function (entry) {
    return entry.text.indexOf("casts an extra Skill") !== -1;
  }), "Reaching 5 Weaknesses should trigger the extra Skill");
})();

(function testAnaxaExposureDamageBonus() {
  var battle = Combat.createBattle({
    roster: [
      { id: "aglaea", position: "on" },
      { id: "anaxa", position: "off" }
    ],
    enemies: ["debtCollector"],
    seed: 82,
    infiniteEnemyHp: true,
    turnLimitAV: 5000
  });
  var anaxa = battle.players.filter(function (player) {
    return player.characterId === "anaxa";
  })[0];
  var enemy = battle.enemies[0];
  enemy.weakness = ["Wind", "Fire", "Ice", "Lightning"];
  enemy.statuses = enemy.statuses.filter(function (status) {
    return status.kind !== "weakness";
  });
  enemy.broken = false;
  anaxa.critRate = 0;
  anaxa.luckyRate = 0;
  var fourWeaknesses = battle.calculateDamage(anaxa, enemy, 1, "Wind").amount;
  enemy.weakness.push("Quantum");
  var fiveWeaknesses = battle.calculateDamage(anaxa, enemy, 1, "Wind").amount;
  assert(fiveWeaknesses > fourWeaknesses,
    "Qualitative Exposure should add Anaxa's damage bonus at 5 Weaknesses");
})();

(function testDrRatioSkillFollowUp() {
  var battle = Combat.createBattle({
    roster: [{ id: "drratio", position: "on" }],
    enemies: ["debtCollector"],
    seed: 83,
    infiniteEnemyHp: true,
    turnLimitAV: 5000
  });
  var ratio = battle.players[0];
  var enemy = battle.enemies[0];
  assert.strictEqual(ratio.energy, 70,
    "Dr. Ratio should start at 70 of 140 Energy");
  ratio.energy = 0;
  var before = battle.damageEvents.filter(function (event) {
    return event.sourceUid === ratio.uid;
  }).length;
  battle.useSkill(ratio, enemy);
  var after = battle.damageEvents.filter(function (event) {
    return event.sourceUid === ratio.uid;
  }).length;
  assert.strictEqual(after - before, 2,
    "The Skill should apply its vulnerability and trigger one follow-up");
  assert.strictEqual(ratio.energy, 35,
    "The Skill should grant 30 Energy and the follow-up should grant 5");
  var vulnerability = battle.getStatus(enemy, "ratio_vulnerability");
  assert(vulnerability && Math.abs(vulnerability.data.dmgTakenPct - 0.25) < 0.001,
    "The Skill should apply +25% DMG taken at 1 star");
})();

(function testDrRatioChanceScaling() {
  var battle = Combat.createBattle({
    roster: [{ id: "drratio", position: "on" }],
    enemies: ["debtCollector"],
    seed: 85,
    infiniteEnemyHp: true,
    turnLimitAV: 5000
  });
  var ratio = battle.players[0];
  var enemy = battle.enemies[0];
  enemy.statuses = [];
  enemy.dots = [];
  battle.applyStatus(enemy, {
    id: "test_debuff_a",
    name: "Test Debuff A",
    kind: "debuff",
    stacks: 1,
    maxStacks: 1,
    turns: 2,
    data: {}
  });
  battle.applyStatus(enemy, {
    id: "test_debuff_b",
    name: "Test Debuff B",
    kind: "debuff",
    stacks: 1,
    maxStacks: 1,
    turns: 2,
    data: {}
  });
  ratio.star = 3;
  ratio.energy = 0;
  var before = battle.damageEvents.filter(function (event) {
    return event.sourceUid === ratio.uid;
  }).length;
  battle.useSkill(ratio, enemy);
  var after = battle.damageEvents.filter(function (event) {
    return event.sourceUid === ratio.uid;
  }).length;
  assert.strictEqual(after - before, 4,
    "At 3 stars and 3 debuffs (including the new vulnerability), the Skill should trigger 3 follow-ups");
  assert.strictEqual(ratio.energy, 45,
    "Three follow-ups should each restore 5 Energy");
})();

(function testDrRatioWisemanFolly() {
  var battle = Combat.createBattle({
    roster: [
      { id: "aglaea", position: "on" },
      { id: "drratio", position: "on" }
    ],
    enemies: ["debtCollector"],
    seed: 84,
    infiniteEnemyHp: true,
    turnLimitAV: 5000
  });
  var aglaea = battle.players.filter(function (player) {
    return player.characterId === "aglaea";
  })[0];
  var ratio = battle.players.filter(function (player) {
    return player.characterId === "drratio";
  })[0];
  var enemy = battle.enemies[0];
  ratio.energy = 140;
  battle.useUltimateFree(ratio.uid, enemy.uid);
  assert(battle.hasStatus(enemy, "ratio_folly"),
    "The Ultimate should mark the target with Wiseman's Folly");
  assert.strictEqual(ratio.ratioFollyTriggers, 2,
    "Wiseman's Folly should allow 2 follow-ups");
  assert.strictEqual(ratio.energy, 0,
    "The Ultimate should consume all 140 Energy");

  for (var i = 0; i < 2; i++) {
    battle.actionCount++;
    battle.emit("afterHit", {
      attacker: aglaea,
      target: enemy,
      amount: 0,
      hit: {},
      wasBroken: false
    });
  }
  assert.strictEqual(ratio.ratioFollyTriggers, 0,
    "Two allied attacks should consume both Wiseman's Folly triggers");
  assert(!battle.hasStatus(enemy, "ratio_folly"),
    "Wiseman's Folly should be removed after its triggers are used");
  assert.strictEqual(ratio.energy, 10,
    "Two follow-ups should restore 10 Energy");

  battle.actionCount++;
  battle.emit("afterHit", {
    attacker: aglaea,
    target: enemy,
    amount: 0,
    hit: {},
    wasBroken: false
  });
  assert.strictEqual(ratio.energy, 10,
    "A third allied attack should not trigger another Wiseman's Folly follow-up");
})();

(function testDrRatioFollowUpRetarget() {
  var battle = Combat.createBattle({
    roster: [{ id: "drratio", position: "on" }],
    enemies: ["debtCollector", "debtCollector"],
    seed: 86,
    turnLimitAV: 5000
  });
  var ratio = battle.players[0];
  var first = battle.enemies[0];
  var second = battle.enemies[1];
  first.infiniteHp = false;
  first.maxHp = 1;
  first.hp = 1;
  second.infiniteHp = true;
  second.maxHp = 100000;
  second.hp = 100000;
  ratio.star = 3;
  ratio.energy = 0;
  var secondHitsBefore = battle.damageEvents.filter(function (event) {
    return event.sourceUid === ratio.uid && event.uid === second.uid;
  }).length;
  battle.useSkill(ratio, first);
  var secondHitsAfter = battle.damageEvents.filter(function (event) {
    return event.sourceUid === ratio.uid && event.uid === second.uid;
  }).length;
  assert(!first.alive, "The low-HP first target should be defeated");
  assert(secondHitsAfter > secondHitsBefore,
    "A follow-up whose target died should retarget a random enemy");
})();

(function testSundaySkillAndUltimate() {
  var battle = Combat.createBattle({
    roster: [
      { id: "sunday", position: "on" },
      { id: "aglaea", position: "on" },
      { id: "kafka", position: "off" }
    ],
    enemies: ["debtCollector"],
    seed: 87,
    infiniteEnemyHp: true,
    turnLimitAV: 5000
  });
  var sunday = battle.players.filter(function (player) {
    return player.characterId === "sunday";
  })[0];
  var aglaea = battle.players.filter(function (player) {
    return player.characterId === "aglaea";
  })[0];
  var kafka = battle.players.filter(function (player) {
    return player.characterId === "kafka";
  })[0];
  var enemy = battle.enemies[0];
  battle.summonCompanion(aglaea);
  var garmentmaker = battle.getSummonsFor(aglaea)[0];
  assert(garmentmaker, "The test needs Aglaea's Garmentmaker");

  battle.waitingForPlayer = sunday;
  battle.sp = 3;
  sunday.energy = 0;
  aglaea.energy = 0;
  kafka.energy = 0;
  battle.applyStatus(aglaea, {
    id: "test_sunday_debuff",
    name: "Test Debuff",
    kind: "debuff",
    stacks: 1,
    maxStacks: 1,
    turns: 2,
    data: {}
  });
  battle.useSkill(sunday, enemy);

  assert.strictEqual(battle.sp, 2,
    "Sunday's Skill should spend 1 Skill Point without a Blessed refund");
  assert.strictEqual(sunday.energy, 30,
    "Sunday's Skill should restore 30 Energy");
  assert(aglaea.extraTurnActive && garmentmaker.extraTurnActive,
    "A non-Harmony target and their summon should act immediately");
  var boost = battle.getStatus(aglaea, "sunday_skill_boost");
  var summonBoost = battle.getStatus(garmentmaker, "sunday_skill_boost");
  assert(boost && Math.abs(boost.data.dmgPct - 0.80) < 0.001,
    "A target with a summon should receive +30% and the extra +50% DMG");
  assert(summonBoost && Math.abs(summonBoost.data.dmgPct - 0.80) < 0.001,
    "The target's summon should receive the same +80% DMG boost");
  var crit = battle.getStatus(aglaea, "sunday_crit");
  assert(crit && Math.abs(crit.data.critRate - 0.20) < 0.001,
    "Sunday's Skill should grant +20% CRIT Rate");
  assert(!battle.getStatus(aglaea, "test_sunday_debuff"),
    "Sunday's Skill should remove 1 debuff from the target");

  sunday.energy = 130;
  aglaea.energy = 0;
  kafka.energy = 0;
  battle.useUltimateFree(sunday.uid, enemy.uid);
  assert.strictEqual(aglaea.energy, 70,
    "The Ultimate should restore 20% of Aglaea's 350 Max Energy");
  assert.strictEqual(sunday.energy, 13,
    "On-field Sunday should restore 10% of his own 130 Max Energy as another front-line ally");
  assert.strictEqual(kafka.energy, 20,
    "Off-field slot 1 should restore 20% of Kafka's 100 Max Energy");
  assert(battle.hasStatus(aglaea, "sunday_blessed") &&
    battle.hasStatus(garmentmaker, "sunday_blessed") &&
    battle.hasStatus(kafka, "sunday_blessed"),
    "The target, their summon, and off-field slot 1 should be Blessed");
  var grace = battle.getStatus(kafka, "sunday_grace");
  assert(grace && Math.abs(grace.data.dmgPct - 0.20) < 0.001,
    "Off-field allies should gain the on-field kit's +20% DMG while Blessed");
})();

(function testSundayRefundAndHarmonyTarget() {
  var battle = Combat.createBattle({
    roster: [
      { id: "sunday", position: "on" },
      { id: "aglaea", position: "on" }
    ],
    enemies: ["debtCollector"],
    seed: 88,
    infiniteEnemyHp: true,
    turnLimitAV: 5000
  });
  var sunday = battle.players.filter(function (player) {
    return player.characterId === "sunday";
  })[0];
  var aglaea = battle.players.filter(function (player) {
    return player.characterId === "aglaea";
  })[0];
  var enemy = battle.enemies[0];
  battle.waitingForPlayer = sunday;
  battle.sp = 3;
  sunday.energy = 0;
  battle.applyStatus(aglaea, {
    id: "sunday_blessed",
    name: "Blessed",
    kind: "buff",
    stacks: 1,
    maxStacks: 1,
    turns: 3,
    sourceUid: sunday.uid,
    data: { critDmg: 0.2 }
  });
  battle.useSkill(sunday, enemy);
  assert.strictEqual(battle.sp, 3,
    "Casting the Skill on a Blessed target should refund the Skill Point");
  var boost = battle.getStatus(aglaea, "sunday_skill_boost");
  assert(boost && Math.abs(boost.data.dmgPct - 0.30) < 0.001,
    "A target without a summon should receive only the base +30% DMG");
  assert(aglaea.extraTurnActive,
    "A non-Harmony target without a summon should still act immediately");

  var soloBattle = Combat.createBattle({
    roster: [{ id: "sunday", position: "on" }],
    enemies: ["debtCollector"],
    seed: 89,
    infiniteEnemyHp: true,
    turnLimitAV: 5000
  });
  var soloSunday = soloBattle.players[0];
  soloBattle.waitingForPlayer = soloSunday;
  soloSunday.energy = 0;
  soloBattle.useSkill(soloSunday, soloBattle.enemies[0]);
  assert.strictEqual(soloSunday.path, "Harmony",
    "Sunday should have the Harmony Path");
  assert(!soloSunday.extraTurnActive,
    "Sunday should not advance a Harmony target's action");
  var selfBoost = soloBattle.getStatus(soloSunday, "sunday_skill_boost");
  assert(selfBoost && Math.abs(selfBoost.data.dmgPct - 0.30) < 0.001,
    "The Harmony self-target should still receive the base DMG buff");
})();

(function testAcheronSlashedDreamAndMarks() {
  var battle = Combat.createBattle({
    roster: [{ id: "acheron", position: "on" }],
    enemies: ["debtCollector"],
    seed: 92,
    infiniteEnemyHp: true,
    turnLimitAV: 5000
  });
  var acheron = battle.players[0];
  var enemy = battle.enemies[0];
  var stateAcheron = battle.getState().units.filter(function (unit) {
    return unit.uid === acheron.uid;
  })[0];
  assert(stateAcheron.resource &&
    stateAcheron.resource.label === "Slashed Dream" &&
    stateAcheron.resource.max === 9,
    "Acheron should expose a 9-point Slashed Dream resource bar");
  acheron.resources.slashedDream = 0;
  battle.performAction("skill", enemy.uid, { autoStep: false });
  assert.strictEqual(acheron.resources.slashedDream, 2,
    "The Skill should grant 1 Slashed Dream directly and 1 from its Crimson Knot debuff");
  assert(battle.getStatus(enemy, "crimson_knot"),
    "The Skill should apply Crimson Knot");
  assert.strictEqual(battle.getStatus(enemy, "feileizi").stacks, 1,
    "Entering a debuff state should apply 1 Violet Lightning");

  battle.waitingForPlayer = acheron;
  battle.performAction("basic", enemy.uid, { autoStep: false });
  assert.strictEqual(acheron.resources.slashedDream, 3,
    "The Basic should grant 1 Slashed Dream");
})();

(function testAcheronUltimateMarkBonus() {
  var battle = Combat.createBattle({
    roster: [{ id: "acheron", position: "on" }],
    enemies: ["debtCollector"],
    seed: 93,
    infiniteEnemyHp: true,
    turnLimitAV: 5000
  });
  var acheron = battle.players[0];
  var enemy = battle.enemies[0];
  acheron.critRate = 0;
  acheron.luckyRate = 0;
  acheron.resources.slashedDream = 9;
  enemy.statuses = [];
  enemy.dots = [];
  enemy.broken = false;
  enemy.toughness = enemy.maxToughness;
  var eventsBefore = battle.damageEvents.length;
  battle.useUltimateFree(acheron.uid, enemy.uid);
  var firstEvents = battle.damageEvents.slice(eventsBefore).filter(function (event) {
    return event.sourceUid === acheron.uid && event.uid === enemy.uid;
  });
  assert.strictEqual(acheron.resources.slashedDream, 0,
    "The Ultimate should consume all 9 Slashed Dream");
  assert(firstEvents.length >= 1, "The Ultimate should hit the target");

  enemy.statuses = [];
  enemy.dots = [];
  enemy.broken = false;
  enemy.toughness = enemy.maxToughness;
  battle.applyStatus(enemy, {
    id: "feileizi",
    name: "Violet Lightning",
    kind: "marker",
    stacks: 3,
    maxStacks: 9,
    turns: null,
    data: {}
  });
  acheron.resources.slashedDream = 9;
  eventsBefore = battle.damageEvents.length;
  battle.useUltimateFree(acheron.uid, enemy.uid);
  var secondEvents = battle.damageEvents.slice(eventsBefore).filter(function (event) {
    return event.sourceUid === acheron.uid && event.uid === enemy.uid;
  });
  assert(secondEvents.length >= 1, "The second Ultimate should hit the target");
  assert(secondEvents[secondEvents.length - 1].amount >
    firstEvents[firstEvents.length - 1].amount,
    "Each Violet Lightning stack should add 30% ATK damage at 1 star");
  assert(!battle.getStatus(enemy, "feileizi"),
    "The Ultimate should remove Violet Lightning after dealing its bonus damage");
})();

(function testAcheronDebuffThrottle() {
  var battle = Combat.createBattle({
    roster: [{ id: "acheron", position: "on" }],
    enemies: ["debtCollector"],
    seed: 95,
    infiniteEnemyHp: true,
    turnLimitAV: 5000
  });
  var acheron = battle.players[0];
  var enemy = battle.enemies[0];
  acheron.resources.slashedDream = 0;
  acheron.acheronStackAction = -1;
  enemy.acheronMarkAction = -1;
  enemy.statuses = [];
  enemy.dots = [];
  battle.applyStatus(enemy, {
    id: "test_debuff_1",
    name: "Test Debuff 1",
    kind: "debuff",
    stacks: 1,
    maxStacks: 1,
    turns: 2,
    data: {}
  });
  battle.applyStatus(enemy, {
    id: "test_debuff_2",
    name: "Test Debuff 2",
    kind: "debuff",
    stacks: 1,
    maxStacks: 1,
    turns: 2,
    data: {}
  });
  assert.strictEqual(acheron.resources.slashedDream, 1,
    "Debuff-triggered Slashed Dream should be limited to once per action");
  assert.strictEqual(battle.getStatus(enemy, "feileizi").stacks, 1,
    "Violet Lightning should be limited to once per target per action");
  battle.actionCount++;
  battle.applyStatus(enemy, {
    id: "test_debuff_3",
    name: "Test Debuff 3",
    kind: "debuff",
    stacks: 1,
    maxStacks: 1,
    turns: 2,
    data: {}
  });
  assert.strictEqual(acheron.resources.slashedDream, 2,
    "A new action should allow another debuff-triggered Slashed Dream");
  assert.strictEqual(battle.getStatus(enemy, "feileizi").stacks, 2,
    "A new action should allow another Violet Lightning stack");
  battle.actionCount++;
  battle.applyDot(enemy, {
    type: "Test DoT",
    multiplier: 0.5,
    turns: 2,
    element: "Lightning"
  }, acheron);
  assert.strictEqual(acheron.resources.slashedDream, 3,
    "A newly applied DoT should count as a debuff for Slashed Dream");
  assert.strictEqual(battle.getStatus(enemy, "feileizi").stacks, 3,
    "A newly applied DoT should add Violet Lightning");
})();

(function testAcheronAbyssTrace() {
  var oneNihility = Combat.createBattle({
    roster: [
      { id: "acheron", position: "on" },
      { id: "kafka", position: "off" }
    ],
    enemies: ["debtCollector"],
    seed: 94,
    infiniteEnemyHp: true,
    turnLimitAV: 5000
  });
  var acheronOne = oneNihility.players.filter(function (player) {
    return player.characterId === "acheron";
  })[0];
  assert.strictEqual(acheronOne.acheronAbyssScale, 1.15,
    "One other Nihility character should set The Abyss to 115%");

  var twoNihility = Combat.createBattle({
    roster: [
      { id: "acheron", position: "on" },
      { id: "kafka", position: "off" },
      { id: "pela", position: "off" }
    ],
    enemies: ["debtCollector"],
    seed: 96,
    infiniteEnemyHp: true,
    turnLimitAV: 5000
  });
  var acheronTwo = twoNihility.players.filter(function (player) {
    return player.characterId === "acheron";
  })[0];
  assert.strictEqual(acheronTwo.acheronAbyssScale, 1.60,
    "Two other Nihility characters should set The Abyss to 160%");
})();

(function testHimekoNovaTemplate() {
  var battle = Combat.createBattle({
    roster: [
      { id: "himekonova", position: "on" },
      { id: "aglaea", position: "on" }
    ],
    enemies: ["debtCollector"],
    seed: 97,
    infiniteEnemyHp: true,
    turnLimitAV: 5000
  });
  var himeko = battle.players.filter(function (player) {
    return player.characterId === "himekonova";
  })[0];
  var aglaea = battle.players.filter(function (player) {
    return player.characterId === "aglaea";
  })[0];
  battle.waitingForPlayer = himeko;
  var stateHimeko = battle.getState().units.filter(function (unit) {
    return unit.uid === himeko.uid;
  })[0];
  assert(stateHimeko.hasUltimate === false,
    "The Himeko • Nova template should have no Ultimate/Energy bar");
  var actions = battle.getAvailableActions();
  assert(actions.length === 1 && actions[0].id === "skill" &&
    actions[0].available && actions[0].needsTarget === false,
    "The template should expose only its targetless Skill action");
  var spBefore = battle.sp;
  battle.performAction("skill", null, { autoStep: false });
  assert.strictEqual(battle.sp, spBefore,
    "The placeholder Skill should cost no SP");
  var teamBuff = battle.getStatus(aglaea, "himeko_nova_team");
  var selfTeam = battle.getStatus(himeko, "himeko_nova_team");
  var selfExtra = battle.getStatus(himeko, "himeko_nova_self");
  assert(teamBuff && Math.abs(teamBuff.data.dmgPct - 1.0) < 0.001,
    "The squad should receive +100% DMG at 1 star");
  assert(selfTeam && selfExtra &&
    Math.abs(selfExtra.data.dmgPct - 1.0) < 0.001,
    "Himeko • Nova should receive both the squad buff and its extra self buff");
})();

(function testCerydraChargeAndNobility() {
  var battle = Combat.createBattle({
    roster: [
      { id: "cerydra", position: "on" },
      { id: "drratio", position: "on" }
    ],
    enemies: ["debtCollector"],
    seed: 101,
    infiniteEnemyHp: true,
    turnLimitAV: 5000
  });
  var cerydra = battle.players.filter(function (player) {
    return player.characterId === "cerydra";
  })[0];
  var ratio = battle.players.filter(function (player) {
    return player.characterId === "drratio";
  })[0];
  battle.waitingForPlayer = cerydra;
  var stateCerydra = battle.getState().units.filter(function (unit) {
    return unit.uid === cerydra.uid;
  })[0];
  assert(stateCerydra.hasUltimate === false,
    "Cerydra should have no Ultimate/Energy bar in this template");
  var actions = battle.getAvailableActions();
  assert(actions.length === 1 && actions[0].id === "skill" &&
    actions[0].needsTarget === false,
    "Cerydra should expose only the auto-targeted Skill");
  battle.sp = battle.maxSp;
  battle.useSkill(cerydra, null);
  assert.strictEqual(cerydra.cerydraCharge, 1,
    "The first Skill should grant 1 Charge");
  assert.strictEqual(battle.getStatus(ratio, "cerydra_merit").data.atkFlat,
    117, "Merit should grant 18% of Cerydra's ATK at 1 star");
  battle.useSkill(cerydra, null);
  assert.strictEqual(cerydra.cerydraCharge, 3,
    "A repeat Skill should grant 1 base + 1 extra Charge at 1 star");
  battle.useSkill(cerydra, null);
  assert.strictEqual(cerydra.cerydraCharge, 5,
    "Charge should continue accumulating on the same Merit target");
  battle.useSkill(cerydra, null);
  assert.strictEqual(cerydra.cerydraCharge, 7,
    "The fourth Skill should cross the 6-Charge threshold");
  var title = battle.getStatus(ratio, "cerydra_title");
  assert(title && Math.abs(title.data.critDmg - 0.63) < 0.001 &&
    Math.abs(title.data.dmgPct - 0.095) < 0.001,
    "Nobility should grant +63% Skill CRIT DMG and the 9.5% RES approximation on-field");
})();

(function testCerydraAssaultCopy() {
  var battle = Combat.createBattle({
    roster: [
      { id: "cerydra", position: "on" },
      { id: "drratio", position: "on" }
    ],
    enemies: ["debtCollector"],
    seed: 102,
    infiniteEnemyHp: true,
    turnLimitAV: 5000
  });
  var cerydra = battle.players.filter(function (player) {
    return player.characterId === "cerydra";
  })[0];
  var ratio = battle.players.filter(function (player) {
    return player.characterId === "drratio";
  })[0];
  var enemy = battle.enemies[0];
  battle.sp = battle.maxSp;
  for (var i = 0; i < 4; i++) {
    battle.useSkill(cerydra, null);
  }
  assert.strictEqual(cerydra.cerydraCharge, 7,
    "Setup should leave Cerydra at 7 Charge");
  assert(battle.getStatus(ratio, "cerydra_title"),
    "Setup should give Dr. Ratio Nobility");
  var hitsBefore = battle.damageEvents.filter(function (event) {
    return event.sourceUid === ratio.uid;
  }).length;
  battle.emit("allyAction", {
    actor: ratio,
    actionId: "skill",
    target: enemy
  });
  var hitsAfter = battle.damageEvents.filter(function (event) {
    return event.sourceUid === ratio.uid;
  }).length;
  assert(hitsAfter > hitsBefore,
    "Assault should cast the Nobility holder's Skill again");
  assert(!battle.getStatus(ratio, "cerydra_title"),
    "Assault should revert Nobility to Merit");
  assert(battle.getStatus(ratio, "cerydra_merit"),
    "The Merit status should remain after Nobility reverts");
  assert.strictEqual(cerydra.cerydraCharge, 2,
    "Assault should gain 1 Charge from the action, then consume 6");
})();

(function testCerydraExtraDamageAndSp() {
  var battle = Combat.createBattle({
    roster: [
      { id: "cerydra", position: "on" },
      { id: "drratio", position: "on" }
    ],
    enemies: ["debtCollector"],
    seed: 103,
    infiniteEnemyHp: true,
    turnLimitAV: 5000
  });
  var cerydra = battle.players.filter(function (player) {
    return player.characterId === "cerydra";
  })[0];
  var ratio = battle.players.filter(function (player) {
    return player.characterId === "drratio";
  })[0];
  var enemy = battle.enemies[0];
  battle.sp = battle.maxSp;
  battle.useSkill(cerydra, null);
  assert(battle.getStatus(ratio, "cerydra_merit"),
    "The Skill should mark Dr. Ratio with Merit");
  var cerydraHitsBefore = battle.damageEvents.filter(function (event) {
    return event.sourceUid === cerydra.uid;
  }).length;
  battle.emit("afterHit", {
    attacker: ratio,
    target: enemy,
    amount: 1,
    hit: { amount: 1 },
    wasBroken: false
  });
  var cerydraHitsAfter = battle.damageEvents.filter(function (event) {
    return event.sourceUid === cerydra.uid;
  }).length;
  assert(cerydraHitsAfter > cerydraHitsBefore,
    "A Merit holder's attack should trigger Cerydra's additional Wind damage");

  battle.sp = 0;
  battle.emit("turnStart", { unit: cerydra });
  assert.strictEqual(battle.sp, 1,
    "On-field Cerydra should restore 1 SP at her turn start at 1 star");

  var offFieldBattle = Combat.createBattle({
    roster: [
      { id: "cerydra", position: "off" },
      { id: "drratio", position: "on" }
    ],
    enemies: ["debtCollector"],
    seed: 104,
    infiniteEnemyHp: true,
    turnLimitAV: 5000
  });
  var offCerydra = offFieldBattle.players.filter(function (player) {
    return player.characterId === "cerydra";
  })[0];
  offFieldBattle.sp = 0;
  offFieldBattle.emit("allyAction", {
    actor: offCerydra,
    actionId: "skill",
    target: offFieldBattle.enemies[0]
  });
  assert.strictEqual(offFieldBattle.sp, 1,
    "Off-field Cerydra should restore 1 SP after acting at 1 star");
  assert(offFieldBattle.getStatus(offCerydra, "cerydra_off_crit"),
    "Off-field Cerydra should have her CRIT stat status");
})();

(function testCerydraTargetChangeAndBasicCopy() {
  var resetBattle = Combat.createBattle({
    roster: [
      { id: "cerydra", position: "on" },
      { id: "drratio", position: "on" },
      { id: "kafka", position: "off" }
    ],
    enemies: ["debtCollector"],
    seed: 105,
    infiniteEnemyHp: true,
    turnLimitAV: 5000
  });
  var resetCerydra = resetBattle.players.filter(function (player) {
    return player.characterId === "cerydra";
  })[0];
  var resetRatio = resetBattle.players.filter(function (player) {
    return player.characterId === "drratio";
  })[0];
  var kafka = resetBattle.players.filter(function (player) {
    return player.characterId === "kafka";
  })[0];
  resetCerydra.cerydraCharge = 5;
  resetBattle.applyStatus(kafka, {
    id: "cerydra_merit",
    name: "Merit",
    kind: "buff",
    stacks: 1,
    maxStacks: 1,
    turns: null,
    data: { atkFlat: 10 }
  });
  resetBattle.sp = resetBattle.maxSp;
  resetBattle.useSkill(resetCerydra, null);
  assert(!resetBattle.getStatus(kafka, "cerydra_merit"),
    "Changing the Merit target should clear the old target's Merit");
  assert(resetBattle.getStatus(resetRatio, "cerydra_merit"),
    "The new target should receive Merit");
  assert.strictEqual(resetCerydra.cerydraCharge, 1,
    "Changing the Merit target should reset Charge before granting the new Skill's Charge");

  var basicBattle = Combat.createBattle({
    roster: [
      { id: "cerydra", position: "on" },
      { id: "qingque", position: "on" }
    ],
    enemies: ["debtCollector"],
    seed: 106,
    infiniteEnemyHp: true,
    turnLimitAV: 5000
  });
  var basicCerydra = basicBattle.players.filter(function (player) {
    return player.characterId === "cerydra";
  })[0];
  var qingque = basicBattle.players.filter(function (player) {
    return player.characterId === "qingque";
  })[0];
  var basicEnemy = basicBattle.enemies[0];
  basicBattle.sp = basicBattle.maxSp;
  for (var i = 0; i < 4; i++) {
    basicBattle.useSkill(basicCerydra, null);
  }
  assert(basicBattle.getStatus(qingque, "cerydra_title"),
    "Setup should give Qingque Nobility");
  var basicHitsBefore = basicBattle.damageEvents.filter(function (event) {
    return event.sourceUid === qingque.uid;
  }).length;
  basicBattle.emit("allyAction", {
    actor: qingque,
    actionId: "basic",
    target: basicEnemy
  });
  var basicHitsAfter = basicBattle.damageEvents.filter(function (event) {
    return event.sourceUid === qingque.uid;
  }).length;
  assert(basicHitsAfter > basicHitsBefore,
    "A Skill Points bond original member with Nobility should copy their Basic");
  assert.strictEqual(basicCerydra.cerydraCharge, 2,
    "The Basic copy should also gain 1 Charge and consume 6");
})();

(function testFugueCloudAndToughnessRule() {
  var battle = Combat.createBattle({
    roster: [
      { id: "fugue", position: "off" },
      { id: "aglaea", position: "on" }
    ],
    enemies: ["debtCollector"],
    seed: 110,
    turnLimitAV: 5000
  });
  var fugue = battle.players.filter(function (player) {
    return player.characterId === "fugue";
  })[0];
  var aglaea = battle.players.filter(function (player) {
    return player.characterId === "aglaea";
  })[0];
  var enemy = battle.enemies[0];
  var fugueState = battle.getState().units.filter(function (unit) {
    return unit.uid === fugue.uid;
  })[0];
  assert(fugue.passive && fugueState.passive && fugueState.hasUltimate,
    "Fugue should be a passive unit with an Ultimate/Energy bar");
  assert.strictEqual(fugue.energy, 65,
    "Fugue should start at 65 Energy");
  assert.strictEqual(fugue.maxEnergy, 130,
    "Fugue should have 130 max Energy");
  assert.strictEqual(enemy.cloudToughness, 20,
    "Cloudfire should start at 50% of the enemy's 40 max Toughness");

  enemy.weakness = ["Fire"];
  enemy.toughness = 40;
  enemy.broken = false;
  battle.applyToughnessDamage(enemy, 20, aglaea);
  assert.strictEqual(enemy.toughness, 30,
    "A non-weakness attack should reduce Toughness by 50% while Fugue is present");
  assert.strictEqual(fugue.energy, 70,
    "10 Toughness reduction should restore 5 Energy");
  assert.strictEqual(enemy.cloudToughness, 20,
    "Cloudfire should not be reduced before the base Toughness breaks");

  enemy.weakness = ["Lightning"];
  enemy.toughness = 40;
  enemy.broken = false;
  battle.applyToughnessDamage(enemy, 20, aglaea);
  assert.strictEqual(enemy.toughness, 20,
    "A matching-weakness attack should still reduce full Toughness");
  assert.strictEqual(fugue.energy, 80,
    "Each 10 Toughness reduction should restore 5 Energy");

  enemy.toughness = 0;
  enemy.broken = true;
  enemy.cloudToughness = 20;
  enemy.cloudMaxToughness = 20;
  enemy.cloudBroken = false;
  enemy.hp = enemy.maxHp;
  var breaksBefore = battle.damageEvents.filter(function (event) {
    return event.kind === "break";
  }).length;
  battle.applyToughnessDamage(enemy, 40, aglaea);
  var breaksAfter = battle.damageEvents.filter(function (event) {
    return event.kind === "break";
  }).length;
  assert.strictEqual(enemy.cloudToughness, 0,
    "Cloudfire should be reducible after the base Toughness breaks");
  assert(enemy.cloudBroken,
    "Cloudfire should be marked broken when it reaches 0");
  assert(breaksAfter > breaksBefore,
    "Depleting Cloudfire should deal Weakness Break damage again");
})();

(function testFugueEnergyAutoUltimate() {
  var battle = Combat.createBattle({
    roster: [
      { id: "fugue", position: "off" },
      { id: "aglaea", position: "on" }
    ],
    enemies: ["debtCollector"],
    seed: 111,
    turnLimitAV: 5000
  });
  var fugue = battle.players.filter(function (player) {
    return player.characterId === "fugue";
  })[0];
  var aglaea = battle.players.filter(function (player) {
    return player.characterId === "aglaea";
  })[0];
  var enemy = battle.enemies[0];
  fugue.energy = 128;
  enemy.weakness = ["Lightning"];
  battle.applyToughnessDamage(enemy, 20, aglaea);
  assert(battle.log.some(function (entry) {
    return entry.text.indexOf("Fugue uses Yang Flame Illuminates the World") !== -1;
  }), "Fugue should auto-cast her Ultimate when Energy reaches 130");
  var vulnerability = battle.getStatus(enemy, "fugue_vulnerability");
  assert(vulnerability &&
    Math.abs(vulnerability.data.dmgTakenPct - 0.35) < 0.001 &&
    vulnerability.turns === 2,
    "The Ultimate should apply +35% DMG Taken for 2 turns at 1 star");
  assert(fugue.energy < 130,
    "The Ultimate should consume Fugue's Energy");
  var weaknessBreakLogs = battle.log.filter(function (entry) {
    return entry.text.indexOf("Weakness-Broken") !== -1;
  });
  assert.strictEqual(weaknessBreakLogs.length, 1,
    "A Toughness-triggered auto Ultimate should not break the same base bar twice");
})();

(function testFugueTeamSuperBreak() {
  var battle = Combat.createBattle({
    roster: [
      { id: "fugue", position: "off" },
      { id: "aglaea", position: "on" }
    ],
    enemies: ["debtCollector"],
    seed: 112,
    turnLimitAV: 5000
  });
  var aglaea = battle.players.filter(function (player) {
    return player.characterId === "aglaea";
  })[0];
  var enemy = battle.enemies[0];
  enemy.maxHp = 100000;
  enemy.hp = 100000;
  enemy.broken = true;
  enemy.toughness = 0;
  enemy.cloudToughness = 0;
  enemy.cloudBroken = true;
  var superBreaksBefore = battle.damageEvents.filter(function (event) {
    return event.kind === "superbreak";
  }).length;
  battle.hitEnemy(aglaea, enemy, 1, 30, false);
  var superBreaksAfter = battle.damageEvents.filter(function (event) {
    return event.kind === "superbreak";
  }).length;
  assert(superBreaksAfter > superBreaksBefore,
    "Fugue's Talent should add superbreak damage to attacks on a broken enemy");
  var superBreak = battle.damageEvents.filter(function (event) {
    return event.kind === "superbreak";
  }).slice(-1)[0];
  assert(superBreak && superBreak.sourceUid === aglaea.uid,
    "The superbreak should be credited to the attacking ally");
})();



(function testPhainonCoreflameAndTransformation() {
  var battle = Combat.createBattle({
    roster: [{ id: "phainon", position: "on" }],
    enemies: ["debtCollector"],
    seed: 130,
    infiniteEnemyHp: true,
    turnLimitAV: 5000
  });
  var phainon = battle.players[0];
  var enemy = battle.enemies[0];
  var statePhainon = battle.getState().units[0];
  assert.strictEqual(phainon.resources.coreflame, 4,
    "Phainon should start with 4 Coreflame");
  assert(statePhainon.resource &&
    statePhainon.resource.label === "Coreflame" &&
    statePhainon.resource.max === 12,
    "Phainon should expose a 12-point Coreflame resource bar");
  var actions = battle.getAvailableActions();
  assert(actions.length === 3 &&
    actions.filter(function (action) { return action.id === "ultimate"; })[0].available === false,
    "The Ultimate should be unavailable below 12 Coreflame");
  battle.performAction("skill", enemy.uid, { autoStep: false });
  assert.strictEqual(phainon.resources.coreflame, 6,
    "The Skill should gain 2 Coreflame after acting");
  phainon.resources.coreflame = 12;
  battle.waitingForPlayer = phainon;
  battle.useUltimateFree(phainon.uid, enemy.uid);
  assert.strictEqual(phainon.resources.coreflame, 0,
    "The Ultimate should consume 12 Coreflame");
  assert(phainon.phainonTransformed && phainon.extraTurnActive &&
    phainon.extraTurns === 8,
    "The Ultimate should transform Phainon and grant 8 extra turns");
  assert(battle.getStatus(phainon, "phainon_transformed"),
    "The Khaslana transformation should be visible as a status");
  phainon.extraTurns = 0;
  battle.emit("turnEnd", { unit: phainon });
  assert(!phainon.phainonTransformed &&
    !battle.getStatus(phainon, "phainon_transformed"),
    "The transformation should end when the extra turns are spent");
  assert.strictEqual(phainon.resources.coreflame, 3,
    "Ending the transformation should grant 3 Coreflame");
})();

(function testLuochaSkillAndFirstAid() {
  var battle = Combat.createBattle({
    roster: [
      { id: "luocha", position: "off" },
      { id: "aglaea", position: "on" },
      { id: "drratio", position: "on" }
    ],
    enemies: ["debtCollector"],
    seed: 140,
    infiniteEnemyHp: true,
    turnLimitAV: 5000
  });
  var luocha = battle.players.filter(function (player) {
    return player.characterId === "luocha";
  })[0];
  var aglaea = battle.players.filter(function (player) {
    return player.characterId === "aglaea";
  })[0];
  var enemy = battle.enemies[0];
  var field = battle.getStatus(aglaea, "luocha_field");
  assert(field && Math.abs(field.data.dmgPct - 0.30) < 0.001,
    "Cycle of Life should raise squad DMG by 30% at 1 star");
  var stateLuocha = battle.getState().units.filter(function (unit) {
    return unit.uid === luocha.uid;
  })[0];
  assert(stateLuocha.hasUltimate === false,
    "Luocha should have no Ultimate/Energy bar");
  assert.strictEqual(stateLuocha.luochaFirstAid,
    luocha.luochaFirstAid || 0,
    "Luocha should expose First Aid in state");

  luocha.luochaFirstAid = 0;
  aglaea.hp = aglaea.maxHp * 0.4;
  battle.applyStatus(aglaea, {
    id: "luocha_test_debuff",
    name: "Test Debuff",
    kind: "debuff",
    stacks: 1,
    maxStacks: 1,
    turns: 2,
    data: {}
  });
  var hpBefore = aglaea.hp;
  battle.useSkill(luocha, null);
  assert(aglaea.hp > hpBefore, "White Flower's Wish should heal the lowest-HP ally");
  assert(!battle.getStatus(aglaea, "luocha_test_debuff"),
    "White Flower's Wish should cleanse 1 debuff");
  assert.strictEqual(luocha.luochaFirstAid, 1,
    "White Flower's Wish should grant 1 First Aid");
  battle.useSkill(luocha, null);
  battle.useSkill(luocha, null);
  battle.useSkill(luocha, null);
  battle.useSkill(luocha, null);
  assert.strictEqual(luocha.luochaFirstAid, 4,
    "First Aid should cap at 4");

  luocha.luochaFirstAid = 1;
  aglaea.hp = aglaea.maxHp;
  battle.damagePlayer(aglaea, Math.floor(aglaea.maxHp * 0.7), enemy);
  assert.strictEqual(luocha.luochaFirstAid, 0,
    "A front-line ally at 50% HP or less should consume 1 First Aid");
  assert(aglaea.hp / aglaea.maxHp > 0.5,
    "First Aid should immediately heal the low-HP ally");
})();

(function testLuochaFieldHealing() {
  var battle = Combat.createBattle({
    roster: [
      { id: "luocha", position: "off" },
      { id: "aglaea", position: "on" },
      { id: "drratio", position: "on" }
    ],
    enemies: ["debtCollector"],
    seed: 141,
    infiniteEnemyHp: true,
    turnLimitAV: 5000
  });
  var aglaea = battle.players.filter(function (player) {
    return player.characterId === "aglaea";
  })[0];
  var ratio = battle.players.filter(function (player) {
    return player.characterId === "drratio";
  })[0];
  var enemy = battle.enemies[0];
  aglaea.hp = aglaea.maxHp * 0.3;
  ratio.hp = ratio.maxHp * 0.3;
  var aglaeaBefore = aglaea.hp;
  var ratioBefore = ratio.hp;
  battle.hitEnemy(aglaea, enemy, 1, 20, false);
  assert(aglaea.hp > aglaeaBefore,
    "Cycle of Life should heal the attacking front-line ally");
  assert(ratio.hp > ratioBefore,
    "Cycle of Life should also heal other front-line allies");
})();

(function testYanqingFreezeAndEnergy() {
  var battle = Combat.createBattle({
    roster: [
      { id: "yanqing", position: "off" },
      { id: "aglaea", position: "on" }
    ],
    enemies: ["debtCollector"],
    seed: 150,
    infiniteEnemyHp: true,
    turnLimitAV: 5000
  });
  var yanqing = battle.players.filter(function (player) {
    return player.characterId === "yanqing";
  })[0];
  var aglaea = battle.players.filter(function (player) {
    return player.characterId === "aglaea";
  })[0];
  var enemy = battle.enemies[0];
  assert.strictEqual(yanqing.maxEnergy, 140,
    "Yanqing should have 140 max Energy");
  var soulsteel = battle.getStatus(yanqing, "yanqing_soulsteel");
  assert(soulsteel && Math.abs(soulsteel.data.critRate - 0.80) < 0.001 &&
    Math.abs(soulsteel.data.critDmg - 0.80) < 0.001,
    "Sword Heart Clarity should grant +80% CRIT Rate and +80% CRIT DMG at 1 star");
  yanqing.energy = 0;
  yanqing.yanqingEnergyAction = -1;
  battle.useSkill(yanqing, enemy);
  assert.strictEqual(yanqing.energy, 30,
    "The Skill should restore 30 Energy and its own freeze should not grant the ally-debuff bonus");
  assert(battle.getStatus(enemy, "frozen"),
    "The Skill should freeze the target for 1 turn");
  battle.actionCount++;
  battle.applyStatus(enemy, {
    id: "yanqing_test_debuff",
    name: "Test Debuff",
    kind: "debuff",
    stacks: 1,
    maxStacks: 1,
    turns: 2,
    sourceUid: aglaea.uid,
    data: {}
  });
  assert.strictEqual(yanqing.energy, 45,
    "Another squad member applying a debuff should restore 15 Energy");
  battle.applyStatus(enemy, {
    id: "yanqing_test_debuff_2",
    name: "Test Debuff 2",
    kind: "debuff",
    stacks: 1,
    maxStacks: 1,
    turns: 2,
    sourceUid: aglaea.uid,
    data: {}
  });
  assert.strictEqual(yanqing.energy, 45,
    "The debuff Energy gain should be limited to once per action");
  battle.actionCount++;
  var energyBeforeSelf = yanqing.energy;
  battle.applyStatus(enemy, {
    id: "yanqing_test_debuff_self",
    name: "Test Debuff Self",
    kind: "debuff",
    stacks: 1,
    maxStacks: 1,
    turns: 2,
    sourceUid: yanqing.uid,
    data: {}
  });
  assert.strictEqual(yanqing.energy, energyBeforeSelf,
    "Yanqing's own debuff should not grant the other-ally Energy bonus");

  battle.applyStatus(enemy, {
    id: "frozen",
    name: "Frozen",
    kind: "debuff",
    stacks: 1,
    maxStacks: 1,
    turns: 1,
    sourceUid: yanqing.uid,
    data: {}
  });
  var hpBefore = aglaea.hp;
  battle.enemyTurn(enemy);
  assert(!battle.getStatus(enemy, "frozen"),
    "Frozen should be consumed when the enemy loses its turn");
  assert.strictEqual(aglaea.hp, hpBefore,
    "A Frozen enemy should not attack");

  yanqing.energy = 140;
  var hitsBefore = battle.damageEvents.filter(function (event) {
    return event.sourceUid === yanqing.uid;
  }).length;
  battle.useUltimateFree(yanqing.uid, enemy.uid);
  var hitsAfter = battle.damageEvents.filter(function (event) {
    return event.sourceUid === yanqing.uid;
  }).length;
  assert.strictEqual(yanqing.energy, 0,
    "Heavenly River should consume 140 Energy");
  assert(hitsAfter > hitsBefore,
    "Heavenly River should damage the enemies");
})();

(function testGepardShieldAndCounter() {
  var battle = Combat.createBattle({
    roster: [
      { id: "gepard", position: "on" },
      { id: "aglaea", position: "on" }
    ],
    enemies: ["debtCollector"],
    seed: 160,
    infiniteEnemyHp: true,
    turnLimitAV: 5000
  });
  var gepard = battle.players.filter(function (player) {
    return player.characterId === "gepard";
  })[0];
  var aglaea = battle.players.filter(function (player) {
    return player.characterId === "aglaea";
  })[0];
  var enemy = battle.enemies[0];
  var stateGepard = battle.getState().units.filter(function (unit) {
    return unit.uid === gepard.uid;
  })[0];
  assert(stateGepard.passive === true && stateGepard.hasUltimate === false,
    "Gepard should be a passive unit without an Ultimate");
  assert(gepard.shield > 0 && aglaea.shield > 0,
    "Winter Counterattack should shield every front-line ally at battle start");
  var expectedShield = battle.getDef(gepard) * 0.40 + 200;
  assert(Math.abs(gepard.shield - expectedShield) < 2,
    "The battle-start shield should use 40% of Gepard's DEF + 200 at 1 star");

  var atkBefore = battle.getAtk(aglaea);
  aglaea.shield = aglaea.maxHp * 2;
  var atkAfter = battle.getAtk(aglaea);
  assert(atkAfter > atkBefore,
    "Proud Bearing should raise ATK when a player's shield exceeds Max HP");

  var hitsBefore = battle.damageEvents.filter(function (event) {
    return event.sourceUid === gepard.uid;
  }).length;
  battle.actionCount++;
  battle.damagePlayer(aglaea, 1, enemy);
  battle.damagePlayer(aglaea, 1, enemy);
  assert.strictEqual(gepard.gepardCharge, 1,
    "Several hits in one enemy action should grant only 1 Charge");
  for (var i = 0; i < 3; i++) {
    battle.actionCount++;
    battle.damagePlayer(aglaea, 1, enemy);
  }
  var hitsAfter = battle.damageEvents.filter(function (event) {
    return event.sourceUid === gepard.uid;
  }).length;
  assert.strictEqual(gepard.gepardCharge, 0,
    "Winter Counterattack should consume all 4 Charge");
  assert(hitsAfter > hitsBefore,
    "Gepard should counterattack all enemies at 4 Charge");
  assert(battle.log.some(function (entry) {
    return entry.text.indexOf("Winter Counterattack") !== -1;
  }), "The counter should appear in the battle log");
})();

(function testFuxuanDamageShareAndFlip() {
  var battle = Combat.createBattle({
    roster: [
      { id: "fuxuan", position: "off" },
      { id: "seele", position: "on" },
      { id: "aglaea", position: "on" }
    ],
    enemies: ["debtCollector"],
    seed: 170,
    infiniteEnemyHp: true,
    turnLimitAV: 5000
  });
  var fuxuan = battle.players.filter(function (player) {
    return player.characterId === "fuxuan";
  })[0];
  var seele = battle.players.filter(function (player) {
    return player.characterId === "seele";
  })[0];
  var aglaea = battle.players.filter(function (player) {
    return player.characterId === "aglaea";
  })[0];
  var enemy = battle.enemies[0];
  var stateFuxuan = battle.getState().units.filter(function (unit) {
    return unit.uid === fuxuan.uid;
  })[0];
  assert(stateFuxuan.passive === true && stateFuxuan.hasUltimate === false,
    "Fu Xuan should be passive with no Ultimate");
  var array = battle.getStatus(aglaea, "fuxuan_array");
  assert(array && Math.abs(array.data.luckyDmg - 0.30) < 0.001,
    "Great Divination Array should grant 18% + 6% × 2 Quantum Resonance allies at 1 star");

  seele.hp = seele.maxHp;
  aglaea.hp = aglaea.maxHp;
  seele.shield = 0;
  aglaea.shield = 0;
  var seeleMax = seele.maxHp;
  var aglaeaMax = aglaea.maxHp;
  battle.damagePlayer(aglaea, 100, enemy);
  assert.strictEqual(seeleMax - seele.hp, 45,
    "Damage should be reduced by 10% and split evenly between front-line allies");
  assert.strictEqual(aglaeaMax - aglaea.hp, 45,
    "The original target should receive its half of the shared damage");

  fuxuan.fuxuanFlips = 0;
  fuxuan.fuxuanKillCount = 4;
  battle.emit("unitDefeated", { unit: enemy });
  assert.strictEqual(fuxuan.fuxuanFlips, 1,
    "Five enemy defeats at 1 star should grant 1 Flip");

  fuxuan.fuxuanFlips = 2;
  seele.hp = 10;
  aglaea.hp = 10;
  seele.shield = 0;
  aglaea.shield = 0;
  battle.damagePlayer(aglaea, 1000, enemy);
  assert(seele.alive && aglaea.alive,
    "Flips should prevent lethal damage to players");
  assert(seele.hp > 1 && aglaea.hp > 1,
    "A low-HP front-line ally should consume a Flip and heal the front line");
  assert.strictEqual(fuxuan.fuxuanFlips, 1,
    "The low-HP heal should consume exactly 1 Flip for the shared damage event");
})();

(function testSilverWolfWeaknessAndDefects() {
  var battle = Combat.createBattle({
    roster: [{ id: "silverwolf", position: "on" }],
    enemies: ["debtCollector", "debtCollector"],
    seed: 180,
    infiniteEnemyHp: true,
    turnLimitAV: 5000
  });
  var silverWolf = battle.players[0];
  var enemy = battle.enemies[0];
  var other = battle.enemies[1];
  var actions = battle.getAvailableActions();
  assert(actions.length === 1 && actions[0].id === "skill" &&
    actions[0].available && actions[0].needsTarget === false,
    "Silver Wolf should expose only her targetless Skill");
  assert(battle.getState().units[0].hasUltimate === false,
    "Silver Wolf should have no Ultimate/Energy bar");
  assert(battle.getStatus(enemy, "silverwolf_global_def") &&
    Math.abs(battle.getStatus(enemy, "silverwolf_global_def").data.defReduction - 0.30) < 0.001,
    "Silver Wolf should reduce enemy DEF by 30% at 1 star");
  enemy.weakness = [];
  var spBefore = battle.sp;
  battle.performAction("skill", null, { autoStep: false });
  assert.strictEqual(battle.sp, spBefore - 1,
    "The on-field Skill should cost 1 Skill Point");
  assert(battle.getDistinctWeaknesses(enemy).indexOf("Quantum") !== -1,
    "The Skill should add the first squad member's element as a Weakness");
  assert(battle.getStatus(enemy, "silverwolf_weakness") &&
    battle.getStatus(enemy, "silverwolf_weakness").data.element === "Quantum",
    "The added Weakness should use Silver Wolf's Quantum element");
  assert(battle.getStatus(enemy, "silverwolf_all_res") &&
    Math.abs(battle.getStatus(enemy, "silverwolf_all_res").data.dmgTakenPct - 0.123) < 0.001,
    "The Skill should apply the front all-type RES approximation at 1 star");
  assert(battle.getStatus(enemy, "silverwolf_element_res") &&
    Math.abs(battle.getStatus(enemy, "silverwolf_element_res").data.dmgTakenPct - 0.20) < 0.001,
    "A newly added Weakness should also apply the 20% elemental RES approximation");
  var defects = enemy.statuses.filter(function (status) {
    return status.id.indexOf("silverwolf_defect_") === 0;
  });
  assert(defects.length >= 1,
    "The Skill should implant at least one Defect on each hit enemy");

  enemy.statuses = enemy.statuses.filter(function (status) {
    return status.id.indexOf("silverwolf_defect_") !== 0;
  });
  silverWolf.critRate = 0;
  silverWolf.luckyRate = 0;
  var damageWithoutDefect = battle.calculateDamage(silverWolf, enemy, 1, "Quantum").amount;
  battle.applyStatus(enemy, {
    id: "silverwolf_defect_atk",
    name: "Defect: ATK Down",
    kind: "debuff",
    stacks: 1,
    maxStacks: 1,
    turns: 3,
    sourceUid: silverWolf.uid,
    data: { atkPct: -0.10 }
  });
  var damageWithDefect = battle.calculateDamage(silverWolf, enemy, 1, "Quantum").amount;
  assert(damageWithDefect > damageWithoutDefect,
    "Fatal Defect should increase damage taken for each active Defect");

  battle.removeStatus(other, "silverwolf_weakness");
  enemy.alive = false;
  battle.emit("unitDefeated", { unit: enemy });
  assert(other.alive, "The second enemy should remain alive for Weakness transfer");
  var transferred = battle.getStatus(other, "silverwolf_weakness");
  assert(transferred && transferred.data.element === "Quantum",
    "Silver Wolf's Weakness should transfer to an enemy without it on defeat");
})();

(function testRobinAriaConcerto() {
  var battle = Combat.createBattle({
    roster: [
      { id: "robin", position: "off" },
      { id: "aglaea", position: "on" },
      { id: "drratio", position: "on" }
    ],
    enemies: ["debtCollector"],
    seed: 190,
    infiniteEnemyHp: true,
    turnLimitAV: 5000
  });
  var robin = battle.players.filter(function (player) {
    return player.characterId === "robin";
  })[0];
  var aglaea = battle.players.filter(function (player) {
    return player.characterId === "aglaea";
  })[0];
  var ratio = battle.players.filter(function (player) {
    return player.characterId === "drratio";
  })[0];
  var enemy = battle.enemies[0];
  var stateRobin = battle.getState().units.filter(function (unit) {
    return unit.uid === robin.uid;
  })[0];
  assert(stateRobin.hasUltimate === false,
    "Robin should have no Ultimate/Energy bar in this template");
  var ariaAglaea = battle.getStatus(aglaea, "robin_aria");
  var ariaRatio = battle.getStatus(ratio, "robin_aria");
  assert(ariaAglaea && Math.abs(ariaAglaea.data.dmgPct - 0.30) < 0.001,
    "Aria should give non-bond allies +30% DMG at 1 star");
  assert(ariaRatio && Math.abs(ariaRatio.data.dmgPct - 0.60) < 0.001,
    "Aria should double the bond for shared-bond allies");

  battle.useSkill(robin, null);
  assert(robin.robinConcerto && robin.passive,
    "Robin should enter Concerto and become passive");
  var atkAglaea = battle.getStatus(aglaea, "robin_concerto_buff");
  var atkRatio = battle.getStatus(ratio, "robin_concerto_buff");
  assert(atkAglaea && Math.abs(atkAglaea.data.atkFlat - 254) < 0.1,
    "Concerto should grant 16% of Robin's ATK + 150 at 1 star");
  assert(atkRatio && Math.abs(atkRatio.data.atkFlat - 508) < 0.1,
    "Concerto ATK should double for shared-bond allies");
  var countdowns = battle.units.filter(function (unit) {
    return unit.isCountdown && unit.countdownKind === "robinConcerto";
  });
  assert(countdowns.length === 1 && countdowns[0].spd === 200,
    "Concerto should create one 200-SPD countdown");
  assert(ratio.extraTurnActive,
    "Front-line allies should receive immediate action advance");

  robin.critRate = 0;
  var hitsBefore = battle.damageEvents.filter(function (event) {
    return event.sourceUid === robin.uid;
  }).length;
  battle.hitEnemy(aglaea, enemy, 1, 20, false);
  var hitsAfter = battle.damageEvents.filter(function (event) {
    return event.sourceUid === robin.uid;
  }).length;
  assert.strictEqual(hitsAfter - hitsBefore, 2,
    "Concerto should deal 2 additional hits after a squad attack action");
  var extraHits = battle.damageEvents.filter(function (event) {
    return event.sourceUid === robin.uid;
  }).slice(-2);
  assert(extraHits.every(function (event) { return event.crit; }),
    "Concerto's additional hits should have a fixed 100% CRIT Rate");
  battle.hitEnemy(aglaea, enemy, 1, 20, false);
  var hitsAfterSecond = battle.damageEvents.filter(function (event) {
    return event.sourceUid === robin.uid;
  }).length;
  assert.strictEqual(hitsAfterSecond, hitsAfter,
    "Concerto additional hits should be throttled once per action");

  battle.countdownTurn(countdowns[0]);
  assert(!robin.robinConcerto && !robin.passive,
    "The countdown should end Concerto and restore Robin's active state");
  assert(!battle.getStatus(aglaea, "robin_concerto_buff"),
    "Concerto's ATK buff should be removed at countdown end");
  assert(battle.getStatus(aglaea, "robin_aria"),
    "Aria should persist until battle end");
  assert(robin.extraTurnActive,
    "Robin should immediately act after the Concerto countdown ends");
})();

(function testBoothillStandoffAndBreak() {
  var battle = Combat.createBattle({
    roster: [{ id: "boothill", position: "on" }],
    enemies: ["debtCollector"],
    seed: 200,
    infiniteEnemyHp: false,
    turnLimitAV: 5000
  });
  var boothill = battle.players[0];
  var enemy = battle.enemies[0];
  enemy.maxHp = 100000;
  enemy.hp = 100000;
  enemy.toughness = 1;
  enemy.weakness = [];
  assert.strictEqual(boothill.boothillAdvantagePockets, 1,
    "Boothill should start with 1 Advantage Pocket");
  var startActions = battle.getAvailableActions();
  var startBasic = startActions.filter(function (action) {
    return action.id === "basic";
  })[0];
  assert(startBasic && startBasic.available && startBasic.needsTarget &&
    startBasic.name === "Sizzling Steel Link",
    "Normal Basic should be the target-required placeholder outside Standoff");
  var spBeforeSkill = battle.sp;
  battle.performAction("skill", enemy.uid, { autoStep: false });
  assert.strictEqual(battle.sp, spBeforeSkill - 1,
    "Sizzlin' Tango should cost 1 Skill Point");
  var standoff = battle.getStatus(enemy, "boothill_standoff");
  assert(standoff && Math.abs(standoff.data.dmgTakenPct - 0.30) < 0.001,
    "Standoff should give the target +30% DMG taken");
  battle.waitingForPlayer = boothill;
  var standoffActions = battle.getAvailableActions();
  var standoffSkill = standoffActions.filter(function (action) {
    return action.id === "skill";
  })[0];
  var standoffBasic = standoffActions.filter(function (action) {
    return action.id === "basic";
  })[0];
  assert(standoffSkill && !standoffSkill.available,
    "The Skill should be locked during Standoff");
  assert(standoffBasic && standoffBasic.available &&
    standoffBasic.needsTarget === false &&
    standoffBasic.name === "Fanning the Hammer",
    "The enhanced Basic should auto-target the Standoff enemy");
  var spBeforeBasic = battle.sp;
  var hitsBefore = battle.damageEvents.length;
  battle.performAction("basic", null, { autoStep: false });
  assert.strictEqual(battle.sp, spBeforeBasic,
    "The enhanced Basic should not recover Skill Points");
  assert(battle.getStatus(enemy, "weakness_physical"),
    "The enhanced Basic should add Physical Weakness");
  assert.strictEqual(boothill.boothillAdvantagePockets, 2,
    "Breaking the Standoff target should grant 1 Advantage Pocket");
  assert(enemy.broken && !battle.getBoothillStandoff(boothill),
    "Breaking the Standoff target should end Standoff");
  assert(battle.damageEvents.length > hitsBefore + 3,
    "The enhanced Basic should produce its extra hits and Break damage");
  assert(battle.log.some(function (entry) {
    return entry.text.indexOf("Five Beans in the Wheel") !== -1;
  }), "The enhanced Basic should trigger the Five Beans Break damage");

  var durationBattle = Combat.createBattle({
    roster: [{ id: "boothill", position: "on" }],
    enemies: ["debtCollector"],
    seed: 203,
    infiniteEnemyHp: false,
    turnLimitAV: 5000
  });
  var durationBoothill = durationBattle.players[0];
  var durationEnemy = durationBattle.enemies[0];
  durationBattle.performAction("skill", durationEnemy.uid, { autoStep: false });
  durationBattle.emit("turnStart", { unit: durationBoothill });
  assert.strictEqual(durationBoothill.boothillStandoffTurns, 1,
    "Standoff should lose 1 turn at Boothill's turn start");
  durationBattle.emit("turnStart", { unit: durationBoothill });
  assert(!durationBattle.getBoothillStandoff(durationBoothill),
    "Standoff should expire after 2 Boothill turns");

  var normalBattle = Combat.createBattle({
    roster: [{ id: "boothill", position: "on" }],
    enemies: ["debtCollector"],
    seed: 204,
    infiniteEnemyHp: false,
    turnLimitAV: 5000
  });
  var normalBoothill = normalBattle.players[0];
  var normalEnemy = normalBattle.enemies[0];
  var normalSp = normalBattle.sp;
  normalEnemy.weakness = [];
  normalBattle.performAction("basic", normalEnemy.uid, { autoStep: false });
  assert.strictEqual(normalBattle.sp, normalSp + 1,
    "Normal Basic should recover 1 Skill Point outside Standoff");
  assert(!normalBattle.getStatus(normalEnemy, "weakness_physical"),
    "Normal Basic should not apply the enhanced Basic's Weakness");

  var ultimateBattle = Combat.createBattle({
    roster: [{ id: "boothill", position: "on" }],
    enemies: ["debtCollector"],
    seed: 202,
    infiniteEnemyHp: true,
    turnLimitAV: 5000
  });
  var ultimateBoothill = ultimateBattle.players[0];
  var ultimateEnemy = ultimateBattle.enemies[0];
  ultimateBoothill.energy = 115;
  var avBefore = ultimateEnemy.av;
  var toughnessBefore = ultimateEnemy.toughness;
  ultimateBattle.performAction("ultimate", null, { autoStep: false });
  assert(ultimateBattle.getStatus(ultimateEnemy, "weakness_physical"),
    "The Ultimate should apply Physical Weakness");
  assert(ultimateEnemy.av > avBefore,
    "The Ultimate should delay the target's action");
  assert(ultimateEnemy.toughness < toughnessBefore,
    "The Ultimate should reduce toughness including the extra 20/40/60");
  assert.strictEqual(ultimateBoothill.energy, 5,
    "The Ultimate should spend 115 Energy and regain 5");
})();

(function testEvernightNightAndMemory() {
  var battle = Combat.createBattle({
    roster: [
      { id: "evernight", position: "off" },
      { id: "aglaea", position: "on" },
      { id: "drratio", position: "on" }
    ],
    enemies: ["debtCollector"],
    seed: 211,
    infiniteEnemyHp: true,
    turnLimitAV: 5000
  });
  var evernight = battle.players.filter(function (player) {
    return player.characterId === "evernight";
  })[0];
  var aglaea = battle.players.filter(function (player) {
    return player.characterId === "aglaea";
  })[0];
  var night = battle.summons.filter(function (summon) {
    return summon.ownerUid === evernight.uid;
  })[0];
  assert(night, "Off-field Evernight should summon Night");
  assert.strictEqual(night.maxHp, Math.floor(evernight.maxHp * 0.50),
    "Night should have 50% of Evernight's Max HP");
  assert.strictEqual(night.base.spd, 200,
    "Night should act at 200% of Evernight's 1-star SPD");
  assert.strictEqual(night.base.atk, night.maxHp,
    "Night should use Max HP as its damage base");
  var dream = battle.getStatus(night, "evernight_dream");
  assert(dream && Math.abs(dream.data.critDmg - 0.12) < 0.001 &&
    Math.abs(dream.data.luckyDmg - 0.04) < 0.001,
    "Dreams of Everyone should count players plus Night at battle start");
  var stateEvernight = battle.getState().units.filter(function (unit) {
    return unit.uid === evernight.uid;
  })[0];
  assert(stateEvernight.passive === true && stateEvernight.hasUltimate === false,
    "Evernight should be passive with no Ultimate/Energy");

  evernight.evernightMemory = 0;
  night.evernightUltReady = false;
  evernight.hp = 12;
  night.hp = 6;
  battle.summonTurn(night);
  assert.strictEqual(evernight.evernightMemory, 8,
    "Night's normal turn should grant 8 Memory");
  assert.strictEqual(evernight.hp, 612,
    "Night's turn end should heal Evernight for 50% of her Max HP");
  assert.strictEqual(night.hp, 306,
    "Night's turn end should heal itself for 50% of its Max HP");

  evernight.evernightMemory = 8;
  night.evernightUltReady = false;
  var hitsBefore = battle.damageEvents.filter(function (event) {
    return event.sourceUid === night.uid;
  }).length;
  battle.summonTurn(night);
  var hitsAfter = battle.damageEvents.filter(function (event) {
    return event.sourceUid === night.uid;
  }).length;
  assert.strictEqual(evernight.evernightMemory, 16,
    "Two normal Night turns should reach 16 Memory");
  assert(night.evernightUltReady && night.extraTurnActive,
    "16 Memory should grant Night an extra turn");
  assert(hitsAfter - hitsBefore >= 3,
    "8 Memory should add one extra hit per 4 Memory to Night's normal skill");

  battle.summonTurn(night);
  assert.strictEqual(evernight.evernightMemory, 0,
    "Dream, Loss, Like Dew should consume all Memory");
  assert.strictEqual(evernight.hp, 1, "Evernight should be set to 1 HP");
  assert.strictEqual(night.hp, 1, "Night should be set to 1 HP");
  assert(evernight.evernightDark, "Evernight should enter Darkest Night");
  var enemy = battle.enemies[0];
  var darkEnemy = battle.getStatus(enemy, "evernight_dark_enemy");
  var darkSelf = battle.getStatus(evernight, "evernight_dark_self");
  var darkNight = battle.getStatus(night, "evernight_dark_self");
  assert(darkEnemy && Math.abs(darkEnemy.data.dmgTakenPct - 0.30) < 0.001,
    "Darkest Night should make enemies take +30% DMG at 1 star");
  assert(darkSelf && darkNight &&
    Math.abs(darkSelf.data.dmgPct - 0.60) < 0.001 &&
    Math.abs(darkNight.data.dmgPct - 0.60) < 0.001,
    "Darkest Night should grant +60% DMG to Evernight and Night");

  var damageBattle = Combat.createBattle({
    roster: [
      { id: "evernight", position: "off" },
      { id: "aglaea", position: "on" }
    ],
    enemies: ["debtCollector"],
    seed: 212,
    infiniteEnemyHp: true,
    turnLimitAV: 5000
  });
  var damageEvernight = damageBattle.players.filter(function (player) {
    return player.characterId === "evernight";
  })[0];
  var damageAglaea = damageBattle.players.filter(function (player) {
    return player.characterId === "aglaea";
  })[0];
  damageEvernight.evernightMemory = 0;
  damageBattle.damagePlayer(damageAglaea, 10, damageBattle.enemies[0]);
  assert.strictEqual(damageEvernight.evernightMemory, 2,
    "Front-line damage should grant 2 Memory once per action");

  var onBattle = Combat.createBattle({
    roster: [
      { id: "evernight", position: "on" },
      { id: "aglaea", position: "on" }
    ],
    enemies: ["debtCollector"],
    seed: 213,
    infiniteEnemyHp: true,
    turnLimitAV: 5000
  });
  var onEvernight = onBattle.players.filter(function (player) {
    return player.characterId === "evernight";
  })[0];
  var onDream = onBattle.getStatus(onEvernight, "evernight_dream");
  assert(onBattle.summons.length === 0,
    "On-field Evernight should not summon Night");
  assert(onDream && Math.abs(onDream.data.critDmg - 0.06) < 0.001,
    "On-field Dreams of Everyone should count only the two players");
})();

(function testHysilensEcho() {
  var battle = Combat.createBattle({
    roster: [{ id: "hysilens", position: "on" }],
    enemies: ["debtCollector"],
    seed: 220,
    infiniteEnemyHp: false,
    turnLimitAV: 5000
  });
  var hysilens = battle.players[0];
  var enemy = battle.enemies[0];
  enemy.maxHp = 100000;
  enemy.hp = 100000;
  enemy.toughness = 1000;
  battle.actionCount += 1;
  battle.useBasic(hysilens, enemy);
  var echoes = enemy.dots.filter(function (dot) {
    return dot.type === "Deep Sea Echo";
  });
  assert.strictEqual(echoes.length, 1,
    "Hysilens attacks should apply 1 Deep Sea Echo stack");
  assert.strictEqual(echoes[0].damage, 420,
    "Deep Sea Echo should deal 60% ATK at 1 star");
  var baseTypes = ["Wind Shear", "Bleed", "Burn", "Shock"];
  assert(enemy.dots.some(function (dot) {
    return baseTypes.indexOf(dot.type) !== -1;
  }), "Hysilens's HSR base Talent should apply one of the four DoTs");
  battle.actionCount += 1;
  battle.useBasic(hysilens, enemy);
  echoes = enemy.dots.filter(function (dot) {
    return dot.type === "Deep Sea Echo";
  });
  assert.strictEqual(echoes.length, 2,
    "Repeated attacks should add Deep Sea Echo stacks");
  assert(battle.log.some(function (entry) {
    return entry.text.indexOf("Deep Sea Echo detonates for") !== -1;
  }), "Attacking a target with Deep Sea Echo should detonate it");

  var skillBattle = Combat.createBattle({
    roster: [{ id: "hysilens", position: "on" }],
    enemies: ["debtCollector", "debtCollector"],
    seed: 221,
    infiniteEnemyHp: false,
    turnLimitAV: 5000
  });
  var skillHysilens = skillBattle.players[0];
  var firstEnemy = skillBattle.enemies[0];
  skillBattle.enemies.forEach(function (target) {
    target.maxHp = 100000;
    target.hp = 100000;
    target.toughness = 1000;
  });
  var spBeforeSkill = skillBattle.sp;
  skillBattle.actionCount += 1;
  skillBattle.useSkill(skillHysilens, null);
  assert.strictEqual(skillBattle.sp, spBeforeSkill - 1,
    "Hysilens's Skill should cost 1 Skill Point");
  var vulnerable = skillBattle.getStatus(firstEnemy, "hysilens_vulnerable");
  assert(vulnerable && Math.abs(vulnerable.data.dmgTakenPct - 0.20) < 0.001,
    "Hysilens's Skill should apply +20% DMG taken");
  var skillEchoes = firstEnemy.dots.filter(function (dot) {
    return dot.type === "Deep Sea Echo";
  });
  assert(skillEchoes.length === 1,
    "Hysilens's Skill should apply Deep Sea Echo to each hit enemy");

  var ultimateBattle = Combat.createBattle({
    roster: [{ id: "hysilens", position: "on" }],
    enemies: ["debtCollector"],
    seed: 222,
    infiniteEnemyHp: false,
    turnLimitAV: 5000
  });
  var ultimateHysilens = ultimateBattle.players[0];
  var ultimateEnemy = ultimateBattle.enemies[0];
  ultimateEnemy.maxHp = 100000;
  ultimateEnemy.hp = 100000;
  ultimateEnemy.toughness = 1000;
  ultimateHysilens.energy = 110;
  var ultimateSp = ultimateBattle.sp;
  ultimateBattle.actionCount += 1;
  ultimateBattle.useUltimate(ultimateHysilens, null);
  var zone = ultimateBattle.getStatus(ultimateEnemy, "hysilens_zone");
  assert(zone && Math.abs(zone.data.atkPct + 0.15) < 0.001 &&
    Math.abs(zone.data.defReduction - 0.25) < 0.001,
    "Hysilens's Ultimate should apply ATK -15% and DEF -25%");
  assert.strictEqual(ultimateBattle.sp, ultimateSp + 1,
    "Hysilens's Ultimate should restore 1 Skill Point");
  assert.strictEqual(ultimateHysilens.energy, 5,
    "Hysilens's Ultimate should spend 110 Energy and regain 5");
  var ultimateEchoes = ultimateEnemy.dots.filter(function (dot) {
    return dot.type === "Deep Sea Echo";
  });
  assert(ultimateEchoes.length === 1,
    "Hysilens's Ultimate should apply Deep Sea Echo to each hit enemy");
  assert(ultimateHysilens.hysilensZoneTriggers > 0,
    "The Deep Sea Zone should trigger its additional DoT after the Ultimate attack");
  assert(ultimateBattle.log.some(function (entry) {
    return entry.text.indexOf("Zone DoT") !== -1;
  }), "Zone trigger damage should be logged");

  var otherDotBattle = Combat.createBattle({
    roster: [{ id: "hysilens", position: "on" }],
    enemies: ["debtCollector"],
    seed: 223,
    infiniteEnemyHp: false,
    turnLimitAV: 5000
  });
  var otherHysilens = otherDotBattle.players[0];
  var otherEnemy = otherDotBattle.enemies[0];
  otherEnemy.maxHp = 100000;
  otherEnemy.hp = 100000;
  otherDotBattle.actionCount += 1;
  otherDotBattle.useBasic(otherHysilens, otherEnemy);
  otherDotBattle.actionCount += 1;
  otherDotBattle.useBasic(otherHysilens, otherEnemy);
  otherDotBattle.applyDot(otherEnemy, {
    type: "Burn",
    multiplier: 0.5,
    turns: 2,
    element: "Fire"
  }, otherHysilens);
  otherDotBattle.actionCount += 1;
  otherDotBattle.useBasic(otherHysilens, otherEnemy);
  assert(otherDotBattle.log.some(function (entry) {
    return entry.text.indexOf("detonates a Burn") !== -1;
  }), "Deep Sea Echo should detonate one other random DoT");

  var allyDotBattle = Combat.createBattle({
    roster: [
      { id: "hysilens", position: "on" },
      { id: "aglaea", position: "on" }
    ],
    enemies: ["debtCollector"],
    seed: 224,
    infiniteEnemyHp: true,
    turnLimitAV: 5000
  });
  var allyHysilens = allyDotBattle.players.filter(function (player) {
    return player.characterId === "hysilens";
  })[0];
  var allyAttacker = allyDotBattle.players.filter(function (player) {
    return player.characterId === "aglaea";
  })[0];
  var allyEnemy = allyDotBattle.enemies[0];
  allyDotBattle.actionCount += 1;
  allyDotBattle.useBasic(allyAttacker, allyEnemy);
  assert(allyEnemy.dots.some(function (dot) {
    return baseTypes.indexOf(dot.type) !== -1;
  }), "An ally attack should trigger Hysilens's base Talent DoT");
})();

(function testTheHertaInterpretationAndPuppets() {
  var battle = Combat.createBattle({
    roster: [
      { id: "theherta", position: "on" },
      { id: "herta", position: "off" }
    ],
    enemies: ["debtCollector"],
    seed: 230,
    infiniteEnemyHp: false,
    turnLimitAV: 5000
  });
  var theHerta = battle.players.filter(function (player) {
    return player.characterId === "theherta";
  })[0];
  var enemy = battle.enemies[0];
  enemy.maxHp = 100000;
  enemy.hp = 100000;
  enemy.toughness = 1000;
  var startInterpretation = battle.getStatus(enemy, "theherta_interpretation");
  assert(startInterpretation && startInterpretation.stacks === 1,
    "The Herta should start enemies with 1 Interpretation");
  assert.strictEqual(theHerta.theHertaInspiration, 0,
    "The Herta should start with 0 Inspiration");
  var spBefore = battle.sp;
  battle.actionCount += 1;
  battle.useBasic(theHerta, enemy);
  assert.strictEqual(battle.sp, spBefore + 1,
    "The Herta's Basic should recover 1 Skill Point");
  assert.strictEqual(battle.getStatus(enemy, "theherta_interpretation").stacks, 2,
    "The Basic should add 1 Interpretation");

  battle.actionCount += 1;
  battle.useSkill(theHerta, enemy);
  assert.strictEqual(battle.getStatus(enemy, "theherta_interpretation").stacks, 3,
    "Hear Me Out should add 1 Interpretation per target per action, not per hit");
  assert(battle.log.some(function (entry) {
    return entry.text.indexOf("The Herta uses Hear Me Out") !== -1;
  }), "Hear Me Out should be used when Inspiration is 0");
  assert(!battle.log.some(function (entry) {
    return entry.text.indexOf("Puppet Battle") !== -1;
  }), "Normal Skill should not trigger Puppet Battle");

  theHerta.energy = 220;
  battle.actionCount += 1;
  battle.useUltimate(theHerta, null);
  assert.strictEqual(theHerta.theHertaInspiration, 1,
    "The Ultimate should grant 1 Inspiration");
  assert.strictEqual(theHerta.energy, 5,
    "The Ultimate should spend 220 Energy and regain 5");
  var atkBuff = battle.getStatus(theHerta, "theherta_atk");
  assert(atkBuff && Math.abs(atkBuff.data.atkPct - 0.40) < 0.001,
    "The Ultimate should grant +40% ATK at 1 star");
  assert(theHerta.extraTurnActive || theHerta.extraTurns > 0,
    "The Ultimate should immediately advance The Herta's action");
  assert.strictEqual(battle.getStatus(enemy, "theherta_interpretation").stacks, 4,
    "The Ultimate should add 1 Interpretation per target");

  battle.getStatus(enemy, "theherta_interpretation").stacks = 10;
  battle.actionCount += 1;
  var hitsBefore = battle.damageEvents.filter(function (event) {
    return event.sourceUid === theHerta.uid;
  }).length;
  battle.useSkill(theHerta, enemy);
  var hitsAfter = battle.damageEvents.filter(function (event) {
    return event.sourceUid === theHerta.uid;
  }).length;
  assert.strictEqual(theHerta.theHertaInspiration, 0,
    "A Bold Idea should consume 1 Inspiration");
  assert(battle.log.some(function (entry) {
    return entry.text.indexOf("The Herta uses A Bold Idea") !== -1;
  }), "The enhanced Skill should be used when Inspiration is positive");
  assert(battle.log.some(function (entry) {
    return entry.text.indexOf("Puppet Battle (1 puppets × 3 repeats, AoE)") !== -1;
  }), "Puppet Battle should use 1 puppet and 2 + Herta's 1 star repeats");
  assert.strictEqual(battle.getStatus(enemy, "theherta_interpretation").stacks, 1,
    "A Bold Idea should reset the main target to 1 Interpretation");
  assert(hitsAfter - hitsBefore >= 7,
    "A Bold Idea should hit the main enemy repeatedly before its puppets");

  var aoeBattle = Combat.createBattle({
    roster: [
      { id: "theherta", position: "on" },
      { id: "herta", position: "off" }
    ],
    enemies: ["debtCollector", "debtCollector"],
    seed: 231,
    infiniteEnemyHp: true,
    turnLimitAV: 5000
  });
  var aoeHerta = aoeBattle.players.filter(function (player) {
    return player.characterId === "theherta";
  })[0];
  var aoeBefore = aoeBattle.damageEvents.length;
  aoeBattle.triggerHertaPuppets(aoeHerta);
  var aoeEvents = aoeBattle.damageEvents.slice(aoeBefore).filter(function (event) {
    return event.sourceUid === aoeHerta.uid;
  });
  aoeBattle.enemies.forEach(function (target) {
    var targetHits = aoeEvents.filter(function (event) {
      return event.uid === target.uid;
    }).length;
    assert.strictEqual(targetHits, 3,
      "Each 1-star mini Herta should hit every enemy on each of the 3 repeats");
  });
})();

(function testRemembranceTrailblazerMem() {
  var battle = Combat.createBattle({
    roster: [
      { id: "remembrance_trailblazer", position: "on" },
      { id: "herta", position: "off" }
    ],
    enemies: ["debtCollector"],
    seed: 240,
    infiniteEnemyHp: false,
    turnLimitAV: 5000
  });
  var trailblazer = battle.players.filter(function (player) {
    return player.characterId === "remembrance_trailblazer";
  })[0];
  var herta = battle.players.filter(function (player) {
    return player.characterId === "herta";
  })[0];
  var enemy = battle.enemies[0];
  enemy.maxHp = 200000;
  enemy.hp = 200000;
  enemy.toughness = 1000;
  assert.strictEqual(battle.summons.length, 0,
    "Remembrance Trailblazer should start without Mem");
  trailblazer.trailMemCharge = 0;
  trailblazer.trailMemEnergy = 0;
  var spBefore = battle.sp;
  battle.actionCount += 1;
  battle.useBasic(trailblazer, enemy);
  assert.strictEqual(battle.sp, spBefore + 1,
    "Leave It to Me! should recover 1 Skill Point");
  assert.strictEqual(trailblazer.trailMemCharge, 10,
    "Leave It to Me! should grant 10% Mem Charge");

  var spBeforeSkill = battle.sp;
  battle.actionCount += 1;
  battle.useSkill(trailblazer);
  var mem = battle.summons.filter(function (summon) {
    return summon.characterId === "mem";
  })[0];
  assert(mem, "I Choose You! should summon Mem");
  assert.strictEqual(battle.sp, spBeforeSkill - 1,
    "I Choose You! should cost 1 Skill Point");
  assert.strictEqual(mem.maxHp, Math.floor(trailblazer.maxHp * 0.80) + 640,
    "Mem should have 80% of Trailblazer's Max HP + 640");
  assert.strictEqual(mem.base.spd, 130, "Mem should have 130 SPD");
  assert.strictEqual(mem.base.atk, trailblazer.base.atk,
    "Mem should inherit Trailblazer's ATK 1:1");
  assert.strictEqual(mem.trailMemCharge, 10,
    "Mem should inherit the stored 10% Charge");

  trailblazer.energy = 160;
  battle.actionCount += 1;
  battle.useUltimate(trailblazer, null);
  assert.strictEqual(trailblazer.trailMemCharge, 50,
    "Together, Mem! should grant 40% Charge");
  assert.strictEqual(trailblazer.energy, 5,
    "Together, Mem! should spend 160 Energy and regain 5");

  trailblazer.trailMemCharge = 90;
  mem.trailMemCharge = 90;
  mem.trailSupportReady = false;
  battle.addTrailMemCharge(trailblazer, 10);
  assert.strictEqual(trailblazer.trailMemCharge, 100,
    "Charge should reach 100%");
  assert(mem.trailSupportReady && mem.extraTurnActive,
    "100% Charge should grant Mem an extra turn");

  battle.actionCount += 1;
  battle.useTrailMemTurn(mem, trailblazer);
  var support = battle.getStatus(trailblazer, "mem_support");
  assert(support && Math.abs(support.data.trueDmgPct - 0.30) < 0.001,
    "Lemme! Help You! should grant 30% Mem's Support");
  assert.strictEqual(trailblazer.trailMemCharge, 0,
    "Lemme! Help You! should reset Charge");
  assert(mem.extraTurnActive,
    "Mem should immediately act again after Lemme! Help You!");

  battle.actionCount += 1;
  battle.useBasic(trailblazer, enemy);
  assert(battle.log.some(function (entry) {
    return entry.text.indexOf("Mem's Support deals") !== -1;
  }), "Mem's Support should add True DMG after an attack");

  battle.actionCount += 1;
  battle.useTrailMemTurn(mem, trailblazer);
  var defDown = battle.getStatus(enemy, "mem_def_down");
  assert(defDown && Math.abs(defDown.data.defReduction - 0.25) < 0.001,
    "Baddies! Trouble! should apply DEF -25% at 1 star");

  trailblazer.trailMemCharge = 0;
  trailblazer.trailMemEnergy = 0;
  herta.energy = 0;
  battle.gainEnergy(herta, 20);
  assert.strictEqual(trailblazer.trailMemCharge, 1,
    "Off-field Energy recovery should grant 1% Charge per 20 Energy at 1 star");
})();

(function testCastoriceNewBudAndNetherwing() {
  var battle = Combat.createBattle({
    roster: [{ id: "castorice", position: "on" }],
    enemies: ["debtCollector"],
    seed: 250,
    infiniteEnemyHp: false,
    turnLimitAV: 5000
  });
  var castorice = battle.players[0];
  var enemy = battle.enemies[0];
  enemy.maxHp = 200000;
  enemy.hp = 200000;
  enemy.toughness = 1000;
  assert.strictEqual(castorice.resources.castoriceNewBud, 0,
    "Castorice should start with 0 New Bud");
  assert(!battle.getAvailableActions().filter(function (action) {
    return action.id === "ultimate";
  })[0].available,
    "Ultimate should be unavailable before New Bud is full");
  battle.useBasic(castorice, enemy);
  assert.strictEqual(castorice.resources.castoriceNewBud, 0,
    "Basic should not grant New Bud");
  battle.useSkill(castorice, enemy);
  assert.strictEqual(castorice.resources.castoriceNewBud, 78000,
    "The base Skill's 30% HP loss should fill 78000 New Bud at one target with ×100 scaling");
  var boost = battle.getStatus(castorice, "castorice_dmg");
  assert(boost && Math.abs(boost.data.dmgPct - 0.17) < 0.001,
    "Ally HP loss should add a 17% damage boost stack");

  castorice.resources.castoriceNewBud = 150000;
  assert(battle.getAvailableActions().filter(function (action) {
    return action.id === "ultimate";
  })[0].available,
    "Ultimate should be available at 150000 New Bud");
  battle.useUltimate(castorice, null);
  var dragon = battle.summons.filter(function (summon) {
    return summon.characterId === "netherwing";
  })[0];
  assert(dragon, "Ultimate should summon Netherwing");
  assert.strictEqual(castorice.resources.castoriceNewBud, 0,
    "Ultimate should consume all 150000 New Bud");
  assert.strictEqual(dragon.maxHp, 150000,
    "Netherwing should have 150000 Max HP");
  assert.strictEqual(dragon.base.spd, 165, "Netherwing should have 165 SPD");
  assert.strictEqual(dragon.hp, 75000, "Netherwing should start at 50% HP");
  assert(dragon.base.atk === castorice.maxHp,
    "Netherwing should use Castorice's Max HP as its damage base");
  var territory = battle.getStatus(enemy, "castorice_territory");
  assert(territory && Math.abs(territory.data.dmgTakenPct - 0.10) < 0.001,
    "Lost Netherland should apply +10% DMG taken at 1 star");

  var dragonHpBefore = dragon.hp;
  battle.useSkill(castorice, enemy);
  assert.strictEqual(castorice.resources.castoriceNewBud, 0,
    "New Bud cannot be gained while Netherwing is present");
  assert(dragon.hp > dragonHpBefore,
    "Ally HP loss should heal Netherwing by the same amount");
  var dragonBoost = battle.getStatus(dragon, "castorice_dmg");
  assert(dragonBoost && Math.abs(dragonBoost.data.dmgPct - 0.34) < 0.001,
    "Netherwing should gain the second damage-boost stack");

  battle.useNetherwingTurn(dragon, castorice);
  battle.useNetherwingTurn(dragon, castorice);
  battle.useNetherwingTurn(dragon, castorice);
  assert(!battle.summons.some(function (summon) {
    return summon.characterId === "netherwing";
  }), "Netherwing should disappear after its third turn");
  assert(battle.log.some(function (entry) {
    return entry.text.indexOf("Wail, Death's Herald") !== -1;
  }), "Netherwing should cast Wail, Death's Herald on disappearance");
  assert(!battle.getStatus(enemy, "castorice_territory"),
    "Lost Netherland should be removed when Netherwing disappears");

  var damageBattle = Combat.createBattle({
    roster: [{ id: "castorice", position: "on" }],
    enemies: ["debtCollector"],
    seed: 251,
    infiniteEnemyHp: false,
    turnLimitAV: 5000
  });
  var damageCastorice = damageBattle.players[0];
  damageCastorice.resources.castoriceNewBud = 0;
  damageBattle.damagePlayer(damageCastorice, 100, damageBattle.enemies[0]);
  assert(damageCastorice.resources.castoriceNewBud > 0,
    "Ally HP loss from enemy damage should grant New Bud");
})();



(function testTopazBonusGoldAndDebtProof() {
  var battle = Combat.createBattle({
    roster: [
      { id: "topaz", position: "off", star: 3 },
      { id: "aglaea", position: "on" }
    ],
    enemies: ["debtCollector", "debtCollector"],
    seed: 270,
    infiniteEnemyHp: true,
    turnLimitAV: 5000
  });
  var topaz = battle.players.filter(function (player) {
    return player.characterId === "topaz";
  })[0];
  var aglaea = battle.players.filter(function (player) {
    return player.characterId === "aglaea";
  })[0];
  battle.enemies.forEach(function (enemy) {
    var debt = battle.getStatus(enemy, "topaz_debt");
    assert(debt && Math.abs(debt.data.dmgTakenPct - 0.50) < 0.001,
      "Topaz should apply Debt Proof (+50% DMG taken) to every enemy");
  });

  battle.bonusGold = 0;
  topaz.topazGoldEarned = 0;
  battle.actionCount += 1;
  battle.useSkill(topaz, null, { free: true });
  assert.strictEqual(battle.bonusGold, 10,
    "A 3-star Topaz should earn 5 bonus Gold per target at 100% chance");
  assert.strictEqual(topaz.topazGoldEarned, 10,
    "Topaz should track her per-battle bonus Gold");
  assert.strictEqual(battle.getState().bonusGold, 10,
    "Battle state should expose bonus Gold");

  var baseAv = 10000 / battle.getSpd(topaz);
  topaz.av = baseAv;
  battle.emit("allyAction", {
    actor: aglaea,
    actionId: "basic",
    target: battle.enemies[0]
  });
  assert(topaz.av < baseAv,
    "Another squad attack should advance Topaz's action");
})();

(function testWeltDebuffsAndCountdown() {
  var battle = Combat.createBattle({
    roster: [
      { id: "welt", position: "on", star: 3 },
      { id: "aglaea", position: "on" }
    ],
    enemies: ["debtCollector", "debtCollector"],
    seed: 280,
    infiniteEnemyHp: true,
    turnLimitAV: 5000
  });
  var welt = battle.players.filter(function (player) {
    return player.characterId === "welt";
  })[0];
  var aglaea = battle.players.filter(function (player) {
    return player.characterId === "aglaea";
  })[0];
  var enemy = battle.enemies[0];

  battle.actionCount += 1;
  var hitsBefore = battle.damageEvents.filter(function (event) {
    return event.sourceUid === welt.uid;
  }).length;
  battle.useSkill(welt, enemy, { free: true });
  var skillHits = battle.damageEvents.filter(function (event) {
    return event.sourceUid === welt.uid;
  }).length - hitsBefore;
  assert(skillHits >= 5,
    "Welt's Skill should make the main hit plus at least 4 extra hits");

  battle.actionCount += 1;
  var talentHitsBefore = battle.damageEvents.filter(function (event) {
    return event.sourceUid === welt.uid;
  }).length;
  battle.applyStatus(enemy, {
    id: "test_debuff",
    name: "Test Debuff",
    kind: "debuff",
    stacks: 1,
    maxStacks: 1,
    turns: 2,
    sourceUid: welt.uid,
    data: {}
  });
  var talentHitsAfter = battle.damageEvents.filter(function (event) {
    return event.sourceUid === welt.uid;
  }).length;
  assert(talentHitsAfter > talentHitsBefore,
    "A squad-applied debuff should trigger Welt's additional damage");
  assert(battle.getStatus(enemy, "welt_unavoidable"),
    "Welt's Talent should apply Unavoidable");

  var limitBefore = battle.turnLimitAV;
  welt.energy = welt.maxEnergy;
  battle.actionCount += 1;
  battle.useUltimate(welt, null);
  assert.strictEqual(battle.turnLimitAV, limitBefore + 100,
    "A 3-star Welt Ultimate should extend the battle countdown by 100 AV");
  assert.strictEqual(welt.weltCountdownExtended, 100,
    "Welt should track the per-battle countdown extension");
  assert(battle.getStatus(enemy, "welt_imprison"),
    "Welt's Ultimate should Imprison enemies");
  assert(battle.getStatus(enemy, "welt_weightless"),
    "Welt's Ultimate should apply Weightless");
  assert(battle.getStatus(enemy, "welt_unavoidable"),
    "Welt's Ultimate should apply Unavoidable");
  var stateWelt = battle.getState().units.filter(function (unit) {
    return unit.uid === welt.uid;
  })[0];
  assert(stateWelt.weltCountdownExtended === 100,
    "Battle state should expose Welt's countdown extension");

  var avBefore = enemy.av;
  var countBefore = enemy.weltWeightlessCount || 0;
  battle.actionCount += 1;
  battle.useBasic(aglaea, enemy);
  assert(enemy.av > avBefore,
    "Weightless should delay an enemy when attacked");
  assert(enemy.weltWeightlessCount > countBefore,
    "Weightless should count its per-turn triggers");

  battle.enemyTurn(enemy);
  assert(!battle.getStatus(enemy, "welt_imprison"),
    "Imprison should consume the enemy's next turn");
})();

(function testArcherCircuitChargeAndMagician() {
  var battle = Combat.createBattle({
    roster: [
      { id: "archer", position: "on" },
      { id: "aglaea", position: "on" }
    ],
    enemies: ["debtCollector", "debtCollector"],
    seed: 290,
    infiniteEnemyHp: true,
    turnLimitAV: 5000
  });
  var archer = battle.players.filter(function (player) {
    return player.characterId === "archer";
  })[0];
  var aglaea = battle.players.filter(function (player) {
    return player.characterId === "aglaea";
  })[0];
  var enemy = battle.enemies[0];

  battle.sp = 20;
  battle.actionCount += 1;
  battle.useSkill(archer, enemy);
  assert(archer.archerCircuitActive,
    "Archer's Skill should enter Circuit Connection");
  assert.strictEqual(archer.archerCircuitCount, 1,
    "Archer should count active Circuit Connection Skills");
  for (var i = 0; i < 4; i++) {
    battle.actionCount += 1;
    battle.useSkill(archer, enemy);
  }
  assert(!archer.archerCircuitActive,
    "The fifth 1-star Archer Skill should exit Circuit Connection");
  assert.strictEqual(battle.sp, 0,
    "The final Circuit Connection Skill should consume all remaining SP");
  assert.strictEqual(archer.archerCircuitCount, 0,
    "Circuit Connection count should reset on exit");

  var ultimateBattle = Combat.createBattle({
    roster: [
      { id: "archer", position: "on" },
      { id: "aglaea", position: "on" }
    ],
    enemies: ["debtCollector", "debtCollector"],
    seed: 291,
    infiniteEnemyHp: true,
    turnLimitAV: 5000
  });
  var ultArcher = ultimateBattle.players.filter(function (player) {
    return player.characterId === "archer";
  })[0];
  var ultAglaea = ultimateBattle.players.filter(function (player) {
    return player.characterId === "aglaea";
  })[0];
  var ultEnemy = ultimateBattle.enemies[0];
  ultArcher.energy = ultArcher.maxEnergy;
  ultimateBattle.actionCount += 1;
  ultimateBattle.useUltimateFree(ultArcher.uid, ultEnemy.uid);
  assert.strictEqual(ultArcher.archerCharge, 2,
    "Archer's Ultimate should grant 2 Charge");
  assert.strictEqual(ultArcher.magicianCharge, 1,
    "Archer's attack should add 1 Magician Charge");
  assert.strictEqual(ultimateBattle.getState().units.filter(function (unit) {
    return unit.uid === ultArcher.uid;
  })[0].archerCharge, 2,
    "Battle state should expose Archer Charge");

  var spBefore = ultimateBattle.sp;
  var chargeBefore = ultArcher.archerCharge;
  ultimateBattle.actionCount += 1;
  ultimateBattle.emit("allyAction", {
    actor: ultAglaea,
    actionId: "basic",
    target: ultEnemy
  });
  assert.strictEqual(ultArcher.archerCharge, chargeBefore - 1,
    "Another ally attack should consume 1 Archer Charge");
  assert(ultimateBattle.sp > spBefore,
    "Archer's Charge follow-up should restore 1 Skill Point");
  assert(ultArcher.magicianCharge > 1,
    "The Charge follow-up should also count as an Archer attack for Magician");

  ultArcher.magicianCharge = 5;
  ultimateBattle.actionCount += 1;
  ultimateBattle.emit("allyAction", {
    actor: ultArcher,
    actionId: "skill",
    target: ultEnemy
  });
  var temporaryGear = ultimateBattle.players.some(function (player) {
    return (player.statuses || []).some(function (status) {
      return status.id.indexOf("magician_") === 0;
    });
  });
  assert(temporaryGear,
    "Six Magician Charges should grant temporary equipment to allies");
})();

(function testBlackSwanArcanaAndBuffs() {
  var battle = Combat.createBattle({
    roster: [
      { id: "blackswan", position: "off", star: 3 },
      { id: "aglaea", position: "on" }
    ],
    enemies: ["debtCollector", "debtCollector"],
    seed: 300,
    infiniteEnemyHp: true,
    turnLimitAV: 5000,
    divination: {
      assertion: false,
      deepArcana: true,
      originalArcana: false,
      blankCard: true,
      agile: true
    },
    runSpdBonus: 0.16
  });
  var swan = battle.players.filter(function (player) {
    return player.characterId === "blackswan";
  })[0];
  var aglaea = battle.players.filter(function (player) {
    return player.characterId === "aglaea";
  })[0];
  var enemy = battle.enemies[0];
  battle.enemies.forEach(function (target) {
    target.maxHp = 100000;
    target.hp = 100000;
  });

  var teamStatus = battle.getStatus(swan, "blackswan_team");
  assert(teamStatus && Math.abs(teamStatus.data.dmgPct - 1.20) < 0.001,
    "A 3-star Black Swan should grant the squad +120% DMG");
  assert(battle.getStatus(swan, "blackswan_blank_card"),
    "Blank Card should grant Black Swan an off-field buff");
  assert(battle.getSpd(aglaea) > aglaea.base.spd,
    "Agility should raise squad SPD through the run meta");

  battle.removeStatus(enemy, "blackswan_arcana");
  battle.applyBlackSwanArcana(swan, enemy, 5);
  var arcana = battle.getStatus(enemy, "blackswan_arcana");
  assert.strictEqual(arcana.stacks, 5, "Arcana should track stacks");
  var hpBefore = enemy.hp;
  battle.actionCount += 1;
  battle.tickBlackSwanArcana(swan, enemy);
  assert(enemy.hp < hpBefore, "Arcana should deal DoT damage at turn start");
  assert.strictEqual(enemy.statuses.filter(function (status) {
    return status.id === "blackswan_arcana";
  })[0].stacks, 2, "Arcana stacks should halve after damage without Revealed");

  battle.applyStatus(enemy, {
    id: "blackswan_revealed",
    name: "Revealed",
    kind: "debuff",
    stacks: 1,
    maxStacks: 1,
    turns: 2,
    sourceUid: swan.uid,
    data: { dmgTakenPct: 0.50 }
  });
  battle.applyBlackSwanArcana(swan, enemy, 1);
  assert.strictEqual(battle.getStatus(enemy, "blackswan_arcana").stacks, 4,
    "Revealed should add an extra Arcana stack to each application");
  var stacksBefore = battle.getStatus(enemy, "blackswan_arcana").stacks;
  battle.tickBlackSwanArcana(swan, enemy);
  assert.strictEqual(battle.getStatus(enemy, "blackswan_arcana").stacks, stacksBefore,
    "Revealed should prevent Arcana stacks from halving");

  battle.sp = 5;
  battle.actionCount += 1;
  battle.useSkill(swan, enemy);
  assert(battle.getStatus(enemy, "blackswan_def"),
    "Black Swan's Skill should reduce enemy DEF");
  assert(battle.log.some(function (entry) {
    return entry.text.indexOf("Fallen, the False God's Dusk") !== -1;
  }), "Black Swan's Skill should resolve");

  swan.energy = swan.maxEnergy;
  battle.actionCount += 1;
  battle.useUltimate(swan, null);
  battle.enemies.forEach(function (target) {
    assert(battle.getStatus(target, "blackswan_revealed"),
      "Black Swan's Ultimate should apply Revealed to every enemy");
  });
})();

(function testJingYuanLightningLord() {
  var battle = Combat.createBattle({
    roster: [
      { id: "jingyuan", position: "on", star: 1 },
      { id: "aglaea", position: "on" }
    ],
    enemies: ["debtCollector", "debtCollector"],
    seed: 310,
    infiniteEnemyHp: true,
    turnLimitAV: 5000
  });
  var jingyuan = battle.players.filter(function (player) {
    return player.characterId === "jingyuan";
  })[0];
  var lord = battle.summons.filter(function (summon) {
    return summon.characterId === "lightningLord";
  })[0];
  assert(lord, "Jing Yuan should summon Lightning-Lord at battle start");
  assert.strictEqual(lord.lordHits, 5,
    "Lightning-Lord should start with 5 hit segments");
  assert.strictEqual(lord.base.spd, 300,
    "A 1-star Lightning-Lord should start at 300 SPD");
  assert.strictEqual(battle.getState().units.filter(function (unit) {
    return unit.uid === jingyuan.uid;
  })[0].jingyuanLordHits, 5,
    "Battle state should expose Lightning-Lord hits");

  battle.sp = 5;
  battle.actionCount += 1;
  battle.useSkill(jingyuan, battle.enemies[0]);
  assert.strictEqual(lord.lordHits, 7,
    "Jing Yuan's Skill should add 2 Lightning-Lord segments");
  assert.strictEqual(lord.base.spd, 400,
    "Each extra segment should add 50 Lightning-Lord SPD");

  jingyuan.energy = jingyuan.maxEnergy;
  battle.actionCount += 1;
  battle.useUltimate(jingyuan, null);
  assert.strictEqual(lord.lordHits, 10,
    "Jing Yuan's Ultimate should add 3 Lightning-Lord segments");

  battle.setJingYuanLordHits(jingyuan, 14);
  battle.sp = 5;
  battle.actionCount += 1;
  battle.useSkill(jingyuan, battle.enemies[0]);
  assert.strictEqual(lord.lordHits, 15,
    "Segment gains should be capped at the 15-segment immediate-action threshold");
  assert.strictEqual(lord.av, 0,
    "Reaching 15 segments should make Lightning-Lord act immediately");

  var spBefore = battle.sp;
  var hitsBefore = battle.damageEvents.filter(function (event) {
    return event.sourceUid === lord.uid;
  }).length;
  battle.summonTurn(lord);
  assert.strictEqual(lord.lordHits, 5,
    "Lightning-Lord should reset to 5 segments after acting");
  assert.strictEqual(lord.base.spd, 300,
    "Lightning-Lord should reset to its base SPD after acting");
  assert.strictEqual(battle.sp, spBefore + 1,
    "Lightning-Lord acting should restore 1 Skill Point to Jing Yuan");
  var hitsAfter = battle.damageEvents.filter(function (event) {
    return event.sourceUid === lord.uid;
  }).length;
  assert(hitsAfter > hitsBefore,
    "Lightning-Lord should deal damage when it acts");
})();

(function testBronyaBondForms() {
  var battle = Combat.createBattle({
    roster: [
      { id: "bronya", position: "on" },
      { id: "aglaea", position: "on" }
    ],
    enemies: ["debtCollector"],
    seed: 320,
    infiniteEnemyHp: true,
    turnLimitAV: 5000
  });
  var bronya = battle.players.filter(function (player) {
    return player.characterId === "bronya";
  })[0];
  var aglaea = battle.players.filter(function (player) {
    return player.characterId === "aglaea";
  })[0];
  aglaea.av = 1000;
  battle.applyStatus(aglaea, {
    id: "test_debuff",
    name: "Test Debuff",
    kind: "debuff",
    stacks: 1,
    maxStacks: 1,
    turns: 2,
    sourceUid: bronya.uid,
    data: {}
  });
  battle.sp = 3;
  battle.waitingForPlayer = bronya;
  battle.actionCount += 1;
  battle.useSkill(bronya, aglaea);
  assert.strictEqual(aglaea.av, 0,
    "Belobog Bronya Skill should advance the target's action");
  assert(!battle.getStatus(aglaea, "test_debuff"),
    "Bronya Skill should cleanse one debuff");
  assert(battle.getStatus(aglaea, "bronya_redeploy"),
    "Bronya Skill should grant the 57% DMG buff");
  assert(battle.getStatus(aglaea, "bronya_front"),
    "Belobog form should grant the target front-strength buff");
  assert(battle.getStatus(bronya, "bronya_front"),
    "Belobog form should also buff Bronya");

  bronya.energy = bronya.maxEnergy;
  battle.actionCount += 1;
  battle.useUltimate(bronya, null);
  var march = battle.getStatus(aglaea, "bronya_march");
  assert(march && Math.abs(march.data.atkPct - 0.49) < 0.001,
    "Bronya Ultimate should grant the squad +49% ATK");
  assert(march && march.data.critDmg > 0.18,
    "Bronya Ultimate should grant CRIT DMG based on Bronya's CRIT DMG");

  var bloodBattle = Combat.createBattle({
    roster: [
      { id: "bronya", position: "on" },
      { id: "aglaea", position: "on" }
    ],
    enemies: ["debtCollector"],
    seed: 321,
    infiniteEnemyHp: true,
    turnLimitAV: 5000,
    bronyaForm: "bloodflame"
  });
  var bloodBronya = bloodBattle.players.filter(function (player) {
    return player.characterId === "bronya";
  })[0];
  var bloodAglaea = bloodBattle.players.filter(function (player) {
    return player.characterId === "aglaea";
  })[0];
  var hpBefore = bloodAglaea.hp;
  bloodBattle.sp = 3;
  bloodBattle.actionCount += 1;
  bloodBattle.useSkill(bloodBronya, bloodAglaea);
  assert(bloodAglaea.hp < hpBefore,
    "Bloodflame Bronya Skill should consume target Max HP");
  assert(bloodBattle.getStatus(bloodAglaea, "bronya_coop"),
    "Bloodflame form should grant Coordinated Combat");
  bloodBronya.energy = bloodBronya.maxEnergy;
  bloodBattle.actionCount += 1;
  bloodBattle.useUltimate(bloodBronya, null);
  assert(bloodAglaea.shield > 0,
    "Bloodflame Bronya Ultimate should approximate the Max HP increase with a shield");
})();

(function testYunliShieldsEquipmentAndCounter() {
  var battle = Combat.createBattle({
    roster: [
      { id: "yunli", position: "off" },
      { id: "aglaea", position: "on", equipment: ["folding_knife"] }
    ],
    enemies: ["debtCollector", "debtCollector"],
    seed: 330,
    infiniteEnemyHp: true,
    turnLimitAV: 5000
  });
  var yunli = battle.players.filter(function (player) {
    return player.characterId === "yunli";
  })[0];
  var aglaea = battle.players.filter(function (player) {
    return player.characterId === "aglaea";
  })[0];

  assert.strictEqual(yunli.yunliSwordShields, 3,
    "Yunli should start with 1 Sword Shield and gain 2 from her auto Ultimate");
  var initialHits = battle.damageEvents.filter(function (event) {
    return event.sourceUid === yunli.uid;
  }).length;
  assert(initialHits > 0,
    "Yunli should automatically cast her full-Energy Ultimate at battle start");

  var hpBefore = aglaea.hp;
  var enemy = battle.enemies[0];
  battle.actionCount += 1;
  battle.damagePlayer(aglaea, 1000, enemy, {});
  assert.strictEqual(aglaea.hp, hpBefore,
    "A Sword Shield should prevent the first front-line target's damage");
  assert.strictEqual(yunli.yunliSwordShields, 2,
    "Yunli should consume one Sword Shield to guard");
  var counterHits = battle.damageEvents.filter(function (event) {
    return event.sourceUid === yunli.uid;
  }).length;
  assert(counterHits > initialHits,
    "Yunli should counter the attacking enemy after guarding");

  var energyBefore = yunli.energy;
  battle.actionCount += 1;
  battle.useBasic(aglaea, enemy);
  assert(yunli.energy > energyBefore,
    "A front-line ally attack should restore some of Yunli's Energy");
})();

(function testCyreneGoldenEpicZoneAndUltimate() {
  var battle = Combat.createBattle({
    roster: [
      { id: "cyrene", position: "on" },
      { id: "castorice", position: "on" },
      { id: "hysilens", position: "on" },
      { id: "blackswan", position: "off" }
    ],
    enemies: ["debtCollector", "debtCollector"],
    seed: 340,
    infiniteEnemyHp: true,
    turnLimitAV: 5000
  });
  var cyrene = battle.players.filter(function (player) {
    return player.characterId === "cyrene";
  })[0];
  var castorice = battle.players.filter(function (player) {
    return player.characterId === "castorice";
  })[0];
  var hysilens = battle.players.filter(function (player) {
    return player.characterId === "hysilens";
  })[0];
  var swan = battle.players.filter(function (player) {
    return player.characterId === "blackswan";
  })[0];
  var enemy = battle.enemies[0];

  assert.strictEqual(cyrene.resources.cyreneRecollection, 9,
    "A 1-star Cyrene should start with 9 Remembrance");
  var goldenCastorice = battle.getStatus(castorice, "golden_epic");
  var goldenHysilens = battle.getStatus(hysilens, "golden_epic");
  assert(goldenCastorice && goldenCastorice.stacks === 1,
    "Golden Blood characters should gain 1 Golden Epic stack at 1-star");
  assert(goldenHysilens, "Hysilens should receive Golden Epic");
  assert(!battle.getStatus(swan, "golden_epic"),
    "Non-Golden-Blood characters should not receive Golden Epic");
  assert.strictEqual(battle.goldenEpicStacks, 1,
    "Cyrene should expose the current Golden Epic stack count to the battle");
  battle.applyCastoriceDamageBoost(castorice, null);
  var castoriceBoost = battle.getStatus(castorice, "castorice_dmg");
  assert(castoriceBoost &&
    Math.abs(castoriceBoost.data.dmgPct - 0.25) < 0.001,
    "Castorice's Golden Epic table row should use 20% base + 5% per stack");

  battle.sp = 5;
  battle.actionCount += 1;
  battle.useSkill(cyrene, null);
  assert.strictEqual(cyrene.resources.cyreneRecollection, 12,
    "Cyrene's Skill should grant 3 Remembrance");
  var zone = battle.getStatus(cyrene, "cyrene_zone");
  assert(zone, "Cyrene's Skill should open the Paradise zone");

  var trueHitsBefore = battle.damageEvents.filter(function (event) {
    return event.kind === "true";
  }).length;
  battle.actionCount += 1;
  battle.useBasic(hysilens, enemy);
  var trueHitsAfter = battle.damageEvents.filter(function (event) {
    return event.kind === "true";
  }).length;
  assert(trueHitsAfter > trueHitsBefore,
    "The Paradise zone should add True DMG after a squad damage instance");

  cyrene.resources.cyreneRecollection = 24;
  swan.energy = 0;
  battle.actionCount += 1;
  battle.useUltimateFree(cyrene.uid, null);
  assert(battle.log.some(function (entry) {
    return entry.text.indexOf("activates all off-field Ultimates") !== -1;
  }), "Cyrene's first Ultimate should activate all off-field Ultimates");
  assert(swan.energy > 0,
    "Black Swan's Ultimate should have been activated and spent Energy");
  var permanentZone = battle.getStatus(cyrene, "cyrene_zone");
  assert(permanentZone && permanentZone.turns === null,
    "Cyrene's Ultimate should make the Paradise zone permanent");
})();

(function testNightDemigodBondScaling() {
  var battle = Combat.createBattle({
    roster: [
      { id: "castorice", position: "on" },
      { id: "evernight", position: "on" },
      { id: "cyrene", position: "on" },
      { id: "cerydra", position: "on" }
    ],
    bonds: [{ id: "night_demigod", level: 2 }],
    enemies: ["debtCollector"],
    seed: 342,
    infiniteEnemyHp: true,
    turnLimitAV: 5000
  });
  var castorice = battle.players.filter(function (player) {
    return player.characterId === "castorice";
  })[0];
  assert(castorice && Math.abs(castorice.dmgPct - 0.60) < 0.001,
    "Night Demigod level 2 should grant its members +60% front/back strength");
})();

(function testAdvancedEquipmentHooks() {
  var battle = Combat.createBattle({
    roster: [
      { id: "aglaea", position: "on", equipment: ["weapon_master", "anti_grav_boots"] },
      { id: "tribbie", position: "on", equipment: ["weapon_master"] }
    ],
    enemies: ["debtCollector"],
    seed: 344,
    infiniteEnemyHp: true,
    turnLimitAV: 5000
  });
  var aglaea = battle.players.filter(function (player) {
    return player.characterId === "aglaea";
  })[0];
  var tribbie = battle.players.filter(function (player) {
    return player.characterId === "tribbie";
  })[0];
  var buff = battle.getStatus(tribbie, "equip_weapon_master");
  assert(buff && Math.abs(buff.data.dmgPct - 0.25) < 0.001,
    "Weapon Master should give the squad +25% DMG");
  battle.emit("turnStart", { unit: aglaea });
  var boots = battle.getStatus(aglaea, "equip_anti_grav");
  assert(boots && Math.abs(boots.data.spdPct - 0.15) < 0.001,
    "Anti-Grav Boots should grant +15% SPD on turn start");
})();

(function testMoreEquipmentHooks() {
  var battle = Combat.createBattle({
    roster: [
      { id: "aglaea", position: "on", equipment: ["confidence_injector", "light_speed_propeller"] },
      { id: "tribbie", position: "off", equipment: ["adaptive_exoskeleton", "evolution_manual"] }
    ],
    enemies: ["debtCollector"],
    seed: 345,
    infiniteEnemyHp: true,
    turnLimitAV: 5000
  });
  var aglaea = battle.players.filter(function (player) {
    return player.characterId === "aglaea";
  })[0];
  var tribbie = battle.players.filter(function (player) {
    return player.characterId === "tribbie";
  })[0];
  assert(battle.getStatus(aglaea, "equip_confidence_front") &&
    Math.abs(battle.getStatus(aglaea, "equip_confidence_front").data.dmgPct - 0.30) < 0.001,
    "Confidence Injector should grant front-line On-Field Strength");
  assert(battle.getStatus(tribbie, "equip_adaptive_back") &&
    Math.abs(battle.getStatus(tribbie, "equip_adaptive_back").data.dmgPct - 0.20) < 0.001,
    "Adaptive Exoskeleton should grant off-field strength");
  assert(battle.getStatus(aglaea, "equip_light_speed_propeller"),
    "Light Speed Propeller should grant a speed-scaled damage status");
  assert(battle.getStatus(tribbie, "equip_evolution_manual"),
    "Evolution Manual should grant its star-scaled status");
})();

(function testPerpetualEngineAndAnalgesia() {
  var battle = Combat.createBattle({
    roster: [{ id: "aglaea", position: "on", equipment: ["perpetual_engine", "analgesia_chip"] }],
    enemies: ["debtCollector"],
    seed: 346,
    infiniteEnemyHp: true,
    turnLimitAV: 5000
  });
  var aglaea = battle.players[0];
  assert.strictEqual(aglaea.energy, aglaea.maxEnergy,
    "Perpetual Engine should start the holder with a full Ultimate");
  battle.addShield(aglaea, 100);
  var analgesia = battle.getStatus(aglaea, "equip_analgesia");
  assert(analgesia && Math.abs(analgesia.data.dmgReduction - 0.15) < 0.001,
    "Analgesia Chip should grant 15% mitigation after a shield is applied");
})();

(function testEyeForAnEye() {
  var battle = Combat.createBattle({
    roster: [{ id: "aglaea", position: "on", equipment: ["eye_for_eye"] }],
    enemies: ["debtCollector"],
    seed: 347,
    turnLimitAV: 5000
  });
  var aglaea = battle.players[0];
  var enemy = battle.enemies[0];
  assert(aglaea.shield > 0,
    "Eye for an Eye should give front-line allies a shield at battle start");
  var enemyHp = enemy.hp;
  battle.damagePlayer(aglaea, 1, enemy);
  assert(enemy.hp < enemyHp,
    "Eye for an Eye should reflect damage when the holder is attacked");
  assert(enemy.hp >= 1,
    "Eye for an Eye's reflection must not defeat the target");
})();

(function testAoeAndDebuffBondScaling() {
  var aoeBattle = Combat.createBattle({
    roster: [
      { id: "herta", position: "on" },
      { id: "tribbie", position: "on" },
      { id: "jade", position: "off" }
    ],
    bonds: [{ id: "aoe_atk", level: 1 }],
    enemies: ["debtCollector"],
    seed: 349,
    infiniteEnemyHp: true,
    turnLimitAV: 5000
  });
  var tribbie = aoeBattle.players.filter(function (player) {
    return player.characterId === "tribbie";
  })[0];
  assert(Math.abs(tribbie.luckyRate - 0.17) < 0.001,
    "AoE ATK level 1 (3 members) should grant +12% Lucky Strike Rate");
  assert(Math.abs(tribbie.luckyDmg - 0.62) < 0.001,
    "AoE ATK level 1 (3 members) should grant +12% Lucky Strike DMG");

  var debuffBattle = Combat.createBattle({
    roster: [
      { id: "jiaoqiu", position: "off" },
      { id: "cipher", position: "on" }
    ],
    bonds: [{ id: "debuff", level: 1 }],
    enemies: ["debtCollector"],
    seed: 350,
    infiniteEnemyHp: true,
    turnLimitAV: 5000
  });
  var jiaoqiu = debuffBattle.players.filter(function (player) {
    return player.characterId === "jiaoqiu";
  })[0];
  assert(Math.abs(jiaoqiu.dmgPct - 0.20) < 0.001,
    "Debuff level 1 (2 members) should grant +20% front/back strength");
})();

(function testCyreneGoldenCipher() {
  var battle = Combat.createBattle({
    roster: [
      { id: "cyrene", position: "on" },
      { id: "cipher", position: "on" },
      { id: "tribbie", position: "off" }
    ],
    enemies: ["debtCollector"],
    seed: 358,
    infiniteEnemyHp: true,
    turnLimitAV: 5000
  });
  var cipher = battle.players.filter(function (player) {
    return player.characterId === "cipher";
  })[0];
  var tribbie = battle.players.filter(function (player) {
    return player.characterId === "tribbie";
  })[0];
  var enemy = battle.enemies[0];
  assert(battle.getStatus(enemy, "old_patron"),
    "Cyrene should mark the highest-HP enemy as Cipher's Old Patron");
  assert.strictEqual(battle.goldenCipherRecorded, 40000,
    "Golden Epic should give Cipher 40,000 starting recorded damage");
  battle.emit("afterHit", {
    attacker: cipher,
    target: enemy,
    amount: 10000
  });
  assert.strictEqual(battle.goldenCipherRecorded, 100000,
    "Cipher attacking the Old Patron should add 10,000 + 50,000 per stack");
  battle.emit("afterHit", {
    attacker: tribbie,
    target: enemy,
    amount: 100000
  });
  assert.strictEqual(battle.goldenCipherRecorded, 150000,
    "Off-field ally damage to the Old Patron should record 50%");
})();

(function testPlanetOfFestivitiesSuperstars() {
  var blackSwanBattle = Combat.createBattle({
    roster: [
      { id: "blackswan", position: "on" },
      { id: "robin", position: "off" }
    ],
    bonds: [{ id: "planet_of_festivities", level: 1 }],
    enemies: ["debtCollector"],
    seed: 361,
    infiniteEnemyHp: true,
    turnLimitAV: 5000
  });
  var robin = blackSwanBattle.players.filter(function (player) {
    return player.characterId === "robin";
  })[0];
  assert.strictEqual(blackSwanBattle.planetSuperstar, "Black Swan",
    "The highest-cost Planet member should be auto-selected as Superstar");
  var blackSwanStatus = blackSwanBattle.getStatus(robin, "planet_black_swan");
  assert(blackSwanStatus && Math.abs(blackSwanStatus.data.dmgPct - 0.05) < 0.001,
    "Black Swan Superstar should grant 5% DMG per 5-cost squad member");

  var robinBattle = Combat.createBattle({
    roster: [
      { id: "blackswan", position: "on" },
      { id: "robin", position: "off" }
    ],
    bonds: [{ id: "planet_of_festivities", level: 1 }],
    planetSuperstar: "Robin",
    enemies: ["debtCollector"],
    seed: 362,
    infiniteEnemyHp: true,
    turnLimitAV: 5000
  });
  var selectedRobin = robinBattle.players.filter(function (player) {
    return player.characterId === "robin";
  })[0];
  var robinStatus = robinBattle.getStatus(selectedRobin, "planet_robin");
  assert(robinStatus && Math.abs(robinStatus.data.luckyRate - 0.10) < 0.001,
    "Robin Superstar should grant +10% team Lucky Rate");
})();

(function testExpressCohortBond() {
  var battle = Combat.createBattle({
    roster: [
      { id: "sunday", position: "on" },
      { id: "welt", position: "off" }
    ],
    bonds: [{ id: "express_cohort", level: 1 }],
    enemies: ["debtCollector"],
    seed: 360,
    infiniteEnemyHp: true,
    turnLimitAV: 5000
  });
  var sunday = battle.players.filter(function (player) {
    return player.characterId === "sunday";
  })[0];
  assert(Math.abs(sunday.dmgPct - 0.20) < 0.001,
    "Express Cohort level 1 should grant the squad +20% front/back strength");
})();

(function testGalacticVoyagerBond() {
  var battle = Combat.createBattle({
    roster: [
      { id: "argenti", position: "on" },
      { id: "luocha", position: "off" }
    ],
    bonds: [{ id: "galactic_voyager", level: 1 }],
    enemies: ["debtCollector"],
    seed: 359,
    infiniteEnemyHp: true,
    turnLimitAV: 5000
  });
  var argenti = battle.players.filter(function (player) {
    return player.characterId === "argenti";
  })[0];
  var luocha = battle.players.filter(function (player) {
    return player.characterId === "luocha";
  })[0];
  assert(Math.abs(argenti.dmgPct - 0.20) < 0.001,
    "Galactic Voyager should give Argenti +20% On-Field Strength");
  assert(Math.abs(luocha.dmgPct - 0.20) < 0.001,
    "Galactic Voyager should give Luocha +20% Off-Field Strength");
})();

(function testXianzhouAndWolfHuntBonds() {
  var xianzhouBattle = Combat.createBattle({
    roster: [
      { id: "huohuo", position: "on" },
      { id: "qingque", position: "on" },
      { id: "tingyun", position: "on" },
      { id: "danhengil", position: "on" }
    ],
    bonds: [{ id: "xianzhou", level: 1 }],
    enemies: ["debtCollector"],
    seed: 356,
    infiniteEnemyHp: true,
    turnLimitAV: 5000
  });
  var huohuo = xianzhouBattle.players.filter(function (player) {
    return player.characterId === "huohuo";
  })[0];
  assert(Math.abs(huohuo.dmgPct - 0.20) < 0.001,
    "Xianzhou level 1 should grant members +20% front/back strength");

  var wolfBattle = Combat.createBattle({
    roster: [
      { id: "jiaoqiu", position: "on" },
      { id: "feixiao", position: "on" },
      { id: "moze", position: "on" },
      { id: "lingsha", position: "on" }
    ],
    bonds: [{ id: "wolf_hunt", level: 1 }],
    enemies: ["debtCollector"],
    seed: 357,
    infiniteEnemyHp: true,
    turnLimitAV: 5000
  });
  var jiaoqiu = wolfBattle.players.filter(function (player) {
    return player.characterId === "jiaoqiu";
  })[0];
  assert(Math.abs(jiaoqiu.dmgPct - 0.15) < 0.001,
    "Wolf Hunt level 1 should grant members +15% front/back strength");
})();

(function testBelobogAndStellaronHunters() {
  var belobogBattle = Combat.createBattle({
    roster: [
      { id: "seele", position: "on" },
      { id: "bronya", position: "on" }
    ],
    bonds: [{ id: "belobog", level: 1 }],
    enemies: ["debtCollector"],
    seed: 354,
    infiniteEnemyHp: true,
    turnLimitAV: 5000
  });
  var seele = belobogBattle.players.filter(function (player) {
    return player.characterId === "seele";
  })[0];
  assert(Math.abs(seele.dmgPct - 0.36) < 0.001,
    "Belobog level 1 should grant its members +36% DMG");

  var hunterBattle = Combat.createBattle({
    roster: [
      { id: "kafka", position: "on" },
      { id: "firefly", position: "on" }
    ],
    bonds: [{ id: "stellaron_hunters", level: 1 }],
    enemies: ["debtCollector"],
    seed: 355,
    infiniteEnemyHp: true,
    turnLimitAV: 5000
  });
  var kafka = hunterBattle.players.filter(function (player) {
    return player.characterId === "kafka";
  })[0];
  assert(Math.abs(kafka.dmgPct - 0.24) < 0.001,
    "Stellaron Hunters level 1 should grant +24% DMG");
})();

(function testSkillPointsBond() {
  var battle = Combat.createBattle({
    roster: [{ id: "aglaea", position: "on" }],
    bonds: [{ id: "skill_points", level: 1 }],
    enemies: ["debtCollector"],
    seed: 353,
    infiniteEnemyHp: true,
    turnLimitAV: 5000
  });
  var aglaea = battle.players[0];
  assert.strictEqual(battle.maxSp, 7,
    "Skill Points level 1 should raise max SP by 2");
  assert(Math.abs(aglaea.dmgPct - 0.12) < 0.001,
    "Skill Points level 1 should grant +12% team DMG");
})();

(function testQuantumResonanceAndBloodflame() {
  var quantumBattle = Combat.createBattle({
    roster: [{ id: "sparkle", position: "on" }],
    bonds: [{ id: "quantum_resonance", level: 1 }],
    enemies: ["debtCollector"],
    seed: 351,
    infiniteEnemyHp: true,
    turnLimitAV: 5000
  });
  var enemy = quantumBattle.enemies[0];
  var vulnerability = quantumBattle.getStatus(enemy, "bond_quantum_resonance");
  assert(vulnerability && Math.abs(vulnerability.data.dmgTakenPct - 0.15) < 0.001,
    "Quantum Resonance level 1 should make enemies take +15% DMG");

  var bloodBattle = Combat.createBattle({
    roster: [
      { id: "mydei", position: "on" },
      { id: "blade", position: "on" }
    ],
    bonds: [{ id: "bloodflame", level: 1 }],
    enemies: ["debtCollector"],
    seed: 352,
    infiniteEnemyHp: true,
    turnLimitAV: 5000
  });
  var mydei = bloodBattle.players.filter(function (player) {
    return player.characterId === "mydei";
  })[0];
  assert(Math.abs(mydei.dmgPct - 0.10) < 0.001,
    "Bloodflame level 1 should grant +10% DMG to members");
  var bloodBaseline = Combat.createBattle({
    roster: [
      { id: "mydei", position: "on" },
      { id: "blade", position: "on" }
    ],
    enemies: ["debtCollector"],
    seed: 352,
    infiniteEnemyHp: true,
    turnLimitAV: 5000
  });
  var baselineMydei = bloodBaseline.players.filter(function (player) {
    return player.characterId === "mydei";
  })[0];
  assert(mydei.maxHp > baselineMydei.maxHp,
    "Bloodflame level 1 should raise member Max HP");
})();

(function testIPCBondScaling() {
  var battle = Combat.createBattle({
    roster: [
      { id: "jade", position: "off" },
      { id: "aventurine", position: "off" }
    ],
    bonds: [{ id: "ipc", level: 1 }],
    enemies: ["debtCollector"],
    seed: 348,
    infiniteEnemyHp: true,
    turnLimitAV: 5000
  });
  var aventurine = battle.players.filter(function (player) {
    return player.characterId === "aventurine";
  })[0];
  assert(aventurine && Math.abs(aventurine.dmgPct - 0.30) < 0.001,
    "IPC level 2 should grant off-field members +30% strength");
  assert(aventurine && Math.abs((aventurine.shieldPct || 0) - 0.10) < 0.001,
    "IPC level 2 should grant members +10% Shield Strength");
})();

(function testGalaxyRangerBondScaling() {
  var battle = Combat.createBattle({
    roster: [
      { id: "rappa", position: "on" },
      { id: "ashveil", position: "on" },
      { id: "acheron", position: "on" },
      { id: "boothill", position: "on" }
    ],
    bonds: [{ id: "galaxy_ranger", level: 2 }],
    enemies: ["debtCollector"],
    seed: 343,
    infiniteEnemyHp: true,
    turnLimitAV: 5000
  });
  var rappa = battle.players.filter(function (player) {
    return player.characterId === "rappa";
  })[0];
  assert(rappa && Math.abs(rappa.dmgPct - 0.16) < 0.001,
    "Galaxy Ranger level 2 should grant its members +16% DMG");
})();

(function testCyreneTribbieGoldenEpic() {
  var battle = Combat.createBattle({
    roster: [
      { id: "cyrene", position: "on" },
      { id: "tribbie", position: "on" },
      { id: "aglaea", position: "on" }
    ],
    enemies: ["debtCollector", "debtCollector"],
    seed: 341,
    infiniteEnemyHp: true,
    turnLimitAV: 5000
  });
  var cyrene = battle.players.filter(function (player) {
    return player.characterId === "cyrene";
  })[0];
  var tribbie = battle.players.filter(function (player) {
    return player.characterId === "tribbie";
  })[0];
  var aglaea = battle.players.filter(function (player) {
    return player.characterId === "aglaea";
  })[0];
  assert(battle.getStatus(tribbie, "tribbie_golden_dmg"),
    "Cyrene should apply Tribbie's Golden Epic damage status");
  assert(battle.getStatus(aglaea, "tribbie_golden_pen"),
    "Cyrene should apply Tribbie's Golden Epic team penetration approximation");
  var before = battle.damageEvents.filter(function (event) {
    return event.sourceUid === tribbie.uid && event.kind === "followUp";
  }).length;
  battle.emit("afterUltimate", {
    unit: tribbie,
    target: null,
    ultimate: { name: "Test Ultimate", type: "test" }
  });
  battle.emit("afterUltimate", {
    unit: cyrene,
    target: null,
    ultimate: { name: "Test Ultimate", type: "test" }
  });
  var after = battle.damageEvents.filter(function (event) {
    return event.sourceUid === tribbie.uid && event.kind === "followUp";
  }).length;
  assert(after > before,
    "Every two squad Ultimates should trigger Tribbie's Golden Epic follow-up");
})();

console.log("Combat tests passed.");


