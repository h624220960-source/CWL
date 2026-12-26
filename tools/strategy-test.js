"use strict";

const assert = require("node:assert/strict");
const { createRun } = require("../run.js");
const data = require("../data/cw-4.6.js");

function start(environment = "long_term_gains", difficulty = 1, seed = 7) {
  const run = createRun({ seed, difficulty });
  run.environmentOffer = [environment];
  assert(run.chooseEnvironment(environment));
  return run;
}

function pick(run, id) {
  run.phase = "strategy";
  run.strategyOffer = [{ id }];
  assert(run.chooseStrategy(id), id);
}

function assertOffer(run) {
  assert.equal(run.phase, "strategy");
  assert.equal(run.strategyOffer.length, 3);
  assert.equal(new Set(run.strategyOffer.map(card => card.id)).size, 3);
  assert.equal(new Set(run.strategyOffer.map(card =>
    data.strategyById(card.id).run.advisor || card.id)).size, 3, "Distinct rewards");
  for (const card of run.strategyOffer) {
    const strategy = data.strategyById(card.id);
    assert(strategy.implemented && strategy.run && card.effect);
    assert.deepEqual(run.strategyGrade(strategy), {
      rarity: card.rarity, difficulty: card.difficulty
    });
  }
}

// Every available card can be reached without adding a reference-only card.
const seen = new Set();
for (let seed = 1; seed <= 100; seed++) {
  const run = start("long_term_gains", 1, seed);
  run.phase = "strategy";
  run.rollStrategyOffer();
  assertOffer(run);
  run.strategyOffer.forEach(card => seen.add(card.id));
}
assert.deepEqual(seen, new Set(data.strategies.filter(s => s.implemented).map(s => s.id)));

for (const rank of [1, 6, 7, 8]) {
  for (const [env, tier, amount] of [
    ["silver_age", "Silver", 0],
    ["gold_age", "Gold", rank >= 7 ? 3 : 1],
    ["rainbow_age", "Prismatic", rank >= 7 ? 6 : 3]
  ]) {
    const run = start(env, rank);
    run.phase = "strategy";
    run.rollStrategyOffer();
    assertOffer(run);
    assert(run.strategyOffer.every(card => card.rarity === tier && card.difficulty === amount));
    assert.equal(run.strategyDifficulty, 0);
    assert(run.skipStrategy());
    assert.equal(run.strategyDifficulty, 0);
    pick(run, "special_ops_fund");
    pick(run, "surplus_value");
    assert.equal(run.getState().strategyDifficulty, amount * 2);
    assert.equal(run.startBattle(null).difficulty, (10 + rank + 2 * amount) / 10);
  }
}

{
  const run = start();
  const gold = run.gold;
  const shop = JSON.stringify(run.shop);
  pick(run, "gold_investment");
  const first = run.strategyOffer.map(card => card.id);
  assert(!run.chooseStrategy("gold_investment"));
  assert(!run.chooseStrategy("not-an-offer"));
  for (let left = 3; left >= 0; left--) {
    assertOffer(run);
    assert(run.strategyOffer.every(card => card.rarity === "Gold" && card.id !== "gold_investment"));
    assert.equal(run.getState().strategyRefreshes, left);
    assert.equal(run.gold, gold);
    assert.equal(JSON.stringify(run.shop), shop);
    assert.equal(run.refreshStrategies(), left > 0);
    if (left === 3) assert(run.strategyOffer.every(card => !first.includes(card.id)));
  }
  const chosen = run.strategyOffer.find(card => card.id !== "investment_level_up");
  assert(run.chooseStrategy(chosen.id));
  assert.equal(run.phase, "map");
  assert.equal(run.strategies.length, 2);
  assert.equal(run.strategyDifficulty, 2);
  assert(!run.chooseStrategy(chosen.id));
  assert(!run.skipStrategy());
  for (let i = 1; i <= 4; i++) {
    run.advanceNode();
    assert.equal(run.strategyRefreshes, i < 3 ? 0 : 1);
    assert(!run.refreshStrategies());
  }
  run.phase = "strategy";
  run.rollStrategyOffer();
  assert(run.refreshStrategies());
  assert(!run.refreshStrategies());
}

{
  const run = start();
  pick(run, "investment_level_up");
  run.phase = "strategy";
  run.rollStrategyOffer();
  assert(run.strategyOffer.every(card => ["Gold", "Prismatic"].includes(card.rarity)));
  assert(run.skipStrategy());
  assert(run.upgradeNext);
  pick(run, "gold_investment");
  assert.equal(run.strategies[1].rarity, "Prismatic");
  assert(!run.upgradeNext);
  assert(run.strategyOffer.every(card => card.rarity === "Gold"));
  assert(run.skipStrategy());
  assert.equal(run.immediateRarity, null);
  pick(run, "special_ops_fund");
  assert.equal(run.strategies[2].rarity, "");
}

{
  const run = start("silver_age", 8);
  pick(run, "investment_level_up");
  pick(run, "surplus_value");
  assert.equal(run.strategies[1].rarity, "Gold");
  assert.equal(run.strategyDifficulty, 0);
  const high = start("rainbow_age");
  pick(high, "investment_level_up");
  pick(high, "surplus_value");
  assert.equal(high.strategies[1].rarity, "Prismatic");
}

console.log("Strategy offer, refresh and difficulty tests passed.");
