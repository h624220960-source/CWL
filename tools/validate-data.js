"use strict";

var path = require("path");
var chars = require(path.join(__dirname, "..", "characters.js"));
var data = require(path.join(__dirname, "..", "data", "cw-4.6.js"));

var errors = [];
var warnings = [];

function fail(message) {
  errors.push(message);
}

function warn(message) {
  warnings.push(message);
}

function unique(list, label, key) {
  var seen = {};
  list.forEach(function (entry) {
    var id = entry[key || "id"];
    if (!id) {
      fail(label + " entry is missing an id: " + JSON.stringify(entry));
      return;
    }
    if (seen[id]) {
      fail(label + " has duplicate id '" + id + "'.");
    }
    seen[id] = true;
  });
}

function isPos(value) {
  return value === "on" || value === "off" || value === "both";
}

function checkProvenance(entry, label) {
  if (["verified", "documented", "placeholder"].indexOf(entry.provenance) === -1) {
    fail(label + ": missing or invalid provenance (expected verified, documented or placeholder).");
  }
}

/* Characters */

unique(chars.list, "Character");

var rosterCost = {};
var rosterNames = [];
Object.keys(data.costRoster).forEach(function (costTier) {
  data.costRoster[costTier].forEach(function (name) {
    if (rosterNames.indexOf(name) !== -1) {
      fail("costRoster: '" + name + "' is listed more than once.");
    }
    rosterNames.push(name);
    rosterCost[name] = Number(costTier);
  });
});

var names = {};
chars.list.forEach(function (character) {
  if (names[character.name]) {
    fail("Duplicate character name: " + character.name);
  }
  names[character.name] = true;

  if (!rosterCost.hasOwnProperty(character.name)) {
    fail(character.id + ": not present in data.costRoster.");
  } else if (rosterCost[character.name] !== character.cost) {
    fail(character.id + ": cost " + character.cost + " does not match costRoster tier " + rosterCost[character.name] + ".");
  }

  if ([1, 2, 3, 4, 5].indexOf(character.cost) === -1) {
    fail(character.id + ": cost must be 1-5.");
  }
  if (!isPos(character.position)) {
    fail(character.id + ": invalid position '" + character.position + "'.");
  }
  if (!character.stats || !(character.stats.hp > 0) || !(character.stats.atk > 0) ||
      !(character.stats.def >= 0) || !(character.stats.spd > 0)) {
    fail(character.id + ": invalid stats.");
  }
  if (!character.slots || !character.slots[character.position === "both" ? "on" : character.position]) {
    fail(character.id + ": missing kit for position '" + character.position + "'.");
  }
  if (character.position === "both" && (!character.slots.on || !character.slots.off)) {
    fail(character.id + ": 'both' characters need on and off kits.");
  }

  character.bonds.forEach(function (bondName) {
    var found = data.bonds.filter(function (bond) { return bond.name === bondName; })[0];
    var independent = data.independentBonds.filter(function (bond) { return bond.name === bondName; })[0];
    if (!found && !independent) {
      fail(character.id + ": unknown bond '" + bondName + "'.");
    }
  });

  if (character.combat) {
    var kits = [];
    if (character.combat.on || character.combat.off) {
      if (character.combat.on) {
        kits.push({ label: "on", kit: character.combat.on });
      }
      if (character.combat.off) {
        kits.push({ label: "off", kit: character.combat.off });
      }
    } else {
      kits.push({ label: "default", kit: character.combat });
    }
    kits.forEach(function (entry) {
      var kit = entry.kit;
      if (kit.passive) {
        if (kit.ultimate) {
          if (!(kit.ultimate.energyCost > 0) &&
              !(kit.ultimate.resourceCost > 0) && kit.ultimate.trigger !== "lowHp") {
            fail(character.id + ": combat." + entry.label + ".passive ultimate needs energyCost, resourceCost or a lowHp trigger.");
          }
        } else if (kit.basic || kit.skill) {
          fail(character.id + ": combat." + entry.label + ".passive without an ultimate must have no Basic or Skill.");
        }
      } else if (kit.skillOnly) {
        if (!kit.skill) {
          fail(character.id + ": combat." + entry.label + ".skillOnly needs a skill.");
        }
      } else {
        if (kit.basic) {
          if (!(kit.basic.multiplier > 0)) {
            fail(character.id + ": combat." + entry.label + ".basic.multiplier must be > 0.");
          }
        } else if (character.position !== "off" || !kit.skill) {
          fail(character.id + ": combat." + entry.label + " needs a valid basic or an off-field skill.");
        }
        if (!kit.ultimate || (!(kit.ultimate.energyCost > 0) &&
            !(kit.ultimate.resourceCost > 0) && kit.ultimate.trigger !== "lowHp")) {
          fail(character.id + ": combat." + entry.label + ".ultimate needs an energyCost, resourceCost or a lowHp trigger.");
        }
      }
      if (kit.maxEnergy !== undefined && !(kit.maxEnergy > 0)) {
        fail(character.id + ": combat." + entry.label + ".maxEnergy must be > 0.");
      }
    });
  }
});

/* Data bonds */

unique(data.bonds, "Bond");

data.bonds.forEach(function (bond) {
  checkProvenance(bond, "Bond " + bond.id);
  if (["faction", "school"].indexOf(bond.type) === -1) {
    fail("Bond " + bond.id + ": invalid type '" + bond.type + "'.");
  }
  if (!bond.thresholds.length) {
    fail("Bond " + bond.id + ": missing thresholds.");
  }
  for (var i = 1; i < bond.thresholds.length; i++) {
    if (!(bond.thresholds[i] > bond.thresholds[i - 1])) {
      fail("Bond " + bond.id + ": thresholds must be ascending.");
      break;
    }
  }
  if (bond.implemented && !bond.combat && !bond.economy && !bond.run) {
    fail("Bond " + bond.id + ": marked implemented but has no effect block.");
  }
  var missingMembers = bond.members.filter(function (member) { return !names[member]; });
  if (missingMembers.length) {
    warn("Bond " + bond.id + ": " + missingMembers.length + " of " + bond.members.length +
      " members not implemented yet (" + missingMembers.join(", ") + ").");
  }
});

unique(data.independentBonds, "Independent bond");
data.independentBonds.forEach(function (bond) {
  checkProvenance(bond, "Independent bond " + bond.id);
  if (!bond.owner) {
    fail("Independent bond " + bond.id + ": missing owner.");
  }
});

/* Equipment */

unique(data.equipment.basic, "Basic equipment");
data.equipment.basic.forEach(function (item) {
  checkProvenance(item, "Basic equipment " + item.id);
  if (!item.combat || Object.keys(item.combat).length === 0) {
    fail("Basic equipment " + item.id + ": missing combat block.");
  }
});

unique(data.equipment.advanced, "Advanced equipment");
data.equipment.advanced.forEach(function (item) {
  checkProvenance(item, "Advanced equipment " + item.id);
  if (!item.recipe || !item.effect) {
    warn("Advanced equipment " + item.id + ": recipe or effect is not documented yet.");
  }
});

unique(data.equipment.special, "Special equipment");
data.equipment.special.forEach(function (item) {
  checkProvenance(item, "Special equipment " + item.id);
});

unique(data.equipment.consumables, "Consumable");
data.equipment.consumables.forEach(function (item) {
  checkProvenance(item, "Consumable " + item.id);
});

/* Enemies */

var enemyIds = Object.keys(data.enemies);
enemyIds.forEach(function (key) {
  var enemy = data.enemies[key];
  checkProvenance(enemy, "Enemy " + key);
  if (enemy.id !== key) {
    fail("Enemy key '" + key + "' does not match id '" + enemy.id + "'.");
  }
  if (!(enemy.hp > 0) || !(enemy.atk > 0) || !(enemy.def >= 0) || !(enemy.spd > 0)) {
    fail("Enemy " + key + ": invalid stats.");
  }
  if (!(enemy.toughness >= 0)) {
    fail("Enemy " + key + ": invalid toughness.");
  }
  if (!enemy.weakness || !enemy.weakness.length) {
    fail("Enemy " + key + ": missing weakness list.");
  }
  if (!enemy.basic) {
    fail("Enemy " + key + ": missing basic attack.");
  }
});

/* Run tables */

var run = data.run;

if (run.nodeSequence.length !== run.nodesPerPlane) {
  fail("run.nodeSequence must have nodesPerPlane entries.");
}
if (!run.nodeSequence.length || run.nodeSequence[run.nodeSequence.length - 1] !== "boss") {
  fail("run.nodeSequence must end with a boss node.");
}
Object.keys(run.shopOdds).forEach(function (level) {
  var table = run.shopOdds[level];
  var total = 0;
  Object.keys(table).forEach(function (cost) {
    total += table[cost];
  });
  if (Math.abs(total - 1) > 0.001) {
    fail("run.shopOdds[" + level + "] sums to " + total + ", expected 1.");
  }
});
Object.keys(run.xpToNext).forEach(function (level) {
  if (run.xpToNext[level] !== null && !(run.xpToNext[level] > 0)) {
    fail("run.xpToNext[" + level + "] must be positive or null.");
  }
});
if (run.rating.length < 2) {
  fail("run.rating needs at least two grades.");
}
if (run.planes * run.nodesPerPlane <= 0) {
  fail("run.planes and run.nodesPerPlane must be positive.");
}

/* Strategies / environments */

unique(data.strategies, "Strategy");
unique(data.environments, "Environment");

data.strategies.forEach(function (strategy) {
  checkProvenance(strategy, "Strategy " + strategy.id);
  if (strategy.seasonStatus && (!["later", "uncertain"].includes(strategy.seasonStatus) || strategy.implemented)) {
    fail("Strategy " + strategy.id + ": check season evidence before enabling this entry.");
  }
  var effects = strategy.run || {};
  if (effects.equipmentOnPick && !data.equipmentById(effects.equipmentOnPick)) {
    fail("Strategy " + strategy.id + ": unknown equipment " + effects.equipmentOnPick);
  }
  if (effects.advisor && !chars.byId(effects.advisor)) {
    fail("Strategy " + strategy.id + ": missing Advisor " + effects.advisor);
  }
  if (effects.immediateRarity && (effects.immediateRarity !== "Gold" ||
      !Number.isInteger(effects.refreshes) || effects.refreshes < 1 ||
      !Number.isInteger(effects.bonusRefreshAfter) || effects.bonusRefreshAfter < 1)) {
    fail("Strategy " + strategy.id + ": invalid immediate offer.");
  }
  if (effects.advisorEmblems !== undefined && (!effects.advisor || effects.advisorEmblems > 3)) {
    fail("Strategy " + strategy.id + ": invalid Advisor equipment.");
  }
  var emblemCount = effects.advisorEmblems === undefined ? effects.randomEmblems : effects.advisorEmblems;
  if (emblemCount !== undefined) {
    var pool = data.equipment.special.filter(function (item) { return item.bond && !item.environmentOnly; });
    if (!Number.isInteger(emblemCount) || emblemCount < 1 ||
        !pool.length || pool.some(function (item) { return !data.bondById(item.bond); })) {
      fail("Strategy " + strategy.id + ": invalid Emblem count or pool.");
    }
  }
  if (strategy.implemented && !strategy.run) {
    fail("Strategy " + strategy.id + ": marked implemented but has no run effect.");
  }
});

data.environments.forEach(function (environment) {
  checkProvenance(environment, "Environment " + environment.id);
  var effects = environment.run || {};
  if (effects.startingEquipment && !data.equipmentById(effects.startingEquipment)) {
    fail("Unknown starting equipment for " + environment.id);
  }
  (effects.startingUnits || []).forEach(function (id) {
    if (!chars.byId(id)) fail("Unknown starting unit " + id + " for " + environment.id);
  });
  var reward = effects.grailReward;
  if (reward && (!chars.byId(reward.unit) || !Number.isInteger(reward.count) || reward.count < 1)) {
    fail("Invalid Grail reward for " + environment.id);
  }
  if (environment.implemented && !environment.run) {
    fail("Environment " + environment.id + ": marked implemented but has no run effect.");
  }
});

/* Report */

console.log("Currency Wars data validation");
console.log("  characters:   " + chars.list.length + " / " + rosterNames.length + " roster (" + chars.list.filter(function (c) { return c.combat; }).length + " authored kits)");
console.log("  bonds:        " + data.bonds.length + " (" + data.bonds.filter(function (b) { return b.implemented; }).length + " implemented), " + data.independentBonds.length + " independent");
console.log("  equipment:    " + data.equipment.basic.length + " basic, " + data.equipment.advanced.length + " advanced, " +
  data.equipment.special.length + " special, " + data.equipment.consumables.length + " consumables");
console.log("  enemies:      " + enemyIds.length);
console.log("  strategies:   " + data.strategies.length + " (" + data.strategies.filter(function (s) { return s.implemented; }).length + " implemented)");
console.log("  environments: " + data.environments.length + " (" + data.environments.filter(function (e) { return e.implemented; }).length + " implemented)");

warnings.forEach(function (message) {
  console.warn("WARN  " + message);
});
errors.forEach(function (message) {
  console.error("ERROR " + message);
});

if (errors.length) {
  console.error("\n" + errors.length + " error(s).");
  process.exit(1);
}

console.log("\nOK");
