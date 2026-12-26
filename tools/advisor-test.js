"use strict";

var assert = require("node:assert/strict");
var RunEngine = require("../run.js");
var DATA = require("../data/cw-4.6.js");
var CHARS = require("../characters.js");

function grant(strategy, id, seed) {
  var run = RunEngine.createRun({ seed: seed });
  run.units = [];
  run.deployment = {};
  run.addUnit(id, 1);
  run.addUnit(id, 1);
  run.phase = "strategy";
  run.strategyOffer = [{ id: strategy }];
  assert(run.chooseStrategy(strategy), strategy);
  assert.equal(run.phase, "map");
  return run;
}

function copies(run, id, advisor) {
  return run.units.filter(function (unit) {
    return unit.id === id && !!unit.advisor === advisor;
  });
}

function findSlot(run, id, advisor) {
  for (var i = 0; i < 1000; i++) {
    var slot = run.rollShopSlot();
    if (slot.id === id && !!slot.advisor === advisor) {
      assert.equal(slot.star, 1);
      assert.equal(slot.price, CHARS.byId(id).cost);
      return slot;
    }
  }
  assert.fail("Missing " + (advisor ? "advisor" : "base") + " shop slot for " + id);
}

function buy(run, slot) {
  run.shop = [slot];
  run.gold = slot.price;
  assert(run.chooseShop(0));
  assert.equal(run.gold, 0);
  assert.equal(run.shop[0], null);
}

var locked = RunEngine.createRun({ seed: 581 });
for (var i = 0; i < 300; i++) {
  assert(!locked.rollShopSlot().advisor, "No advisor should appear before unlock");
}

[
  ["qingque_expert", "qingque"],
  ["tingyun_expert", "tingyun"],
  ["gallagher_expert", "gallagher"],
  ["advisor_gallagher", "gallagher"],
  ["advisor_tingyun", "tingyun"]
].forEach(function (pair) {
  var strategy = pair[0];
  var id = pair[1];
  var run = grant(strategy, id, 581);
  var advisors = copies(run, id, true);
  assert.equal(advisors.length, 1, strategy);
  assert.equal(advisors[0].advisor, true);
  assert.equal(advisors[0].star, 1);
  assert.equal(copies(run, id, false).length, 2, "Grant must leave both base copies intact");

  var gear = (run.equipment[advisors[0].uid] || []).slice();
  assert.equal(gear.length, id === "qingque" ? 3 : 0);
  gear.forEach(function (itemId) {
    var item = DATA.equipmentById(itemId);
    assert(item.bond && !item.environmentOnly, itemId);
  });
  if (id === "qingque") {
    function replay(seed) {
      var repeat = grant(strategy, id, seed);
      return repeat.equipment[copies(repeat, id, true)[0].uid];
    }
    assert.deepEqual(replay(581), gear, "Same seed should reproduce the Emblems");
    assert.notDeepEqual(replay(582), gear, "Emblems should vary between seeds");
  }

  buy(run, findSlot(run, id, true));
  assert.equal(copies(run, id, true).length, 2);
  assert.equal(copies(run, id, false).length, 2);
  buy(run, findSlot(run, id, false));
  assert.deepEqual(copies(run, id, false).map(function (unit) { return unit.star; }), [2]);
  assert.equal(copies(run, id, true).length, 2, "Base merge must leave advisors intact");
  buy(run, findSlot(run, id, true));
  var merged = copies(run, id, true);
  assert.equal(merged.length, 1);
  assert.equal(merged[0].advisor, true);
  assert.equal(merged[0].star, 2);
  assert.deepEqual(run.equipment[merged[0].uid] || [], gear);
});

(function testEquipmentOverflowAndRepeatedUnlock() {
  var run = grant("qingque_expert", "qingque", 26);
  var allGear = run.equipment[copies(run, "qingque", true)[0].uid].slice();
  for (var i = 0; i < 2; i++) {
    run.phase = "strategy";
    run.strategyOffer = [{ id: "qingque_expert" }];
    assert(run.chooseStrategy("qingque_expert"));
    if (i === 0) {
      var second = copies(run, "qingque", true)[1];
      allGear = allGear.concat(run.equipment[second.uid]);
    }
  }
  assert.deepEqual(run.advisors, ["qingque"]);
  var merged = copies(run, "qingque", true)[0];
  assert.equal(merged.star, 2);
  assert.equal(run.equipment[merged.uid].length, 3);
  assert.equal(run.inventory.length, 6);
  assert.deepEqual(run.equipment[merged.uid].concat(run.inventory.slice(0, 3)), allGear);
  assert(run.deployUnit(merged.uid, "on"));
  var config = run.startBattle(null);
  var slot = config.roster.find(function (member) { return member.id === "qingque"; });
  assert.deepEqual(slot.equipment, run.equipment[merged.uid]);
  assert.deepEqual(slot.bonds, run.unitBonds(merged));
})();

console.log("Advisor tests passed.");
