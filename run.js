(function (root, factory) {
  if (typeof module === "object" && module.exports) {
    module.exports = factory(
      require("./data/cw-4.6.js"),
      require("./characters.js")
    );
  } else {
    root.CWRun = factory(root.CW_DATA, root.CW_CHARACTERS);
  }
})(typeof globalThis !== "undefined" ? globalThis : this, function (DATA, CHARS) {
  "use strict";

  if (!DATA || !CHARS) {
    throw new Error("CWRun requires CW_DATA and CW_CHARACTERS.");
  }

  var CONFIG = DATA.run;

  function createRng(seed) {
    var state = seed | 0;
    if (state === 0) {
      state = 1;
    }
    return {
      next: function () {
        state ^= state << 13;
        state ^= state >>> 17;
        state ^= state << 5;
        return (state >>> 0) / 4294967296;
      },
      pick: function (list) {
        return list[Math.floor(this.next() * list.length)];
      },
      weighted: function (table) {
        var roll = this.next();
        var total = 0;
        var keys = Object.keys(table);
        for (var i = 0; i < keys.length; i++) {
          total += table[keys[i]];
          if (roll <= total) {
            return Number(keys[i]);
          }
        }
        return Number(keys[keys.length - 1]);
      }
    };
  }

  function clamp(value, min, max) {
    return Math.max(min, Math.min(max, value));
  }

  function characterById(id) {
    return CHARS.byId(id);
  }

  function shuffle(list, rng) {
    var copy = list.slice();
    for (var i = copy.length - 1; i > 0; i--) {
      var j = Math.floor(rng.next() * (i + 1));
      var tmp = copy[i];
      copy[i] = copy[j];
      copy[j] = tmp;
    }
    return copy;
  }

  function uniqueList(list) {
    var seen = {};
    return list.filter(function (item) {
      if (seen[item]) {
        return false;
      }
      seen[item] = true;
      return true;
    });
  }

  function implementedCharacters() {
    return CHARS.list.filter(function (character) {
      return character.slots && (character.slots.on || character.slots.off);
    });
  }

  function implementedStrategies() {
    return DATA.strategies.filter(function (strategy) {
      return strategy.implemented;
    });
  }

  function implementedEnvironments() {
    return DATA.environments.filter(function (environment) {
      return environment.implemented;
    });
  }

  function makeUnit(id, star, uid) {
    var character = characterById(id);
    return {
      uid: "u" + uid,
      id: id,
      name: character.name,
      cost: character.cost,
      star: star || 1
    };
  }

  function Run(options) {
    options = options || {};
    this.seed = options.seed || Math.floor(Math.random() * 1000000) + 1;
    this.rng = createRng(this.seed);
    this.difficulty = options.difficulty || 1;
    this.uidCounter = 0;

    this.gold = CONFIG.startGold;
    this.level = CONFIG.startLevel;
    this.xp = 0;
    this.squadHp = CONFIG.startSquadHp;
    this.maxSquadHp = CONFIG.startSquadHp;
    this.plane = 0;
    this.nodeIndex = 0;
    this.phase = "environment";
    this.outcome = null;
    this.rating = null;
    this.winStreak = 0;
    this.lossStreak = 0;

    this.environment = null;
    this.environmentOffer = shuffle(implementedEnvironments(), this.rng)
      .slice(0, CONFIG.environmentOfferCount)
      .map(function (environment) { return environment.id; });

    this.strategies = [];
    this.strategyOffer = null;
    this.advisors = [];
    this.strategyDifficulty = 0;
    this.upgradeNext = false;
    this.immediateRarity = null;
    this.strategyRefreshes = 0;
    this.bonusRefreshIn = 0;
    this.supplyOffer = null;
    this.pendingReward = null;
    this.encounterDifficulty = null;
    this.activeNode = null;
    this.battleConfig = null;
    this.lastBattle = null;
    this.grailBondLevel = 0;
    this.grailOffer = null;
    this.grailMission = null;
    this.grailCompleted = 0;
    this.divinationBattles = 0;
    this.divinationOffer = null;
    this.divinationFirstOpened = false;
    this.divinationCards = {};

    this.units = [];
    this.deployment = {};
    this.equipment = {};
    this.inventory = [];
    this.shop = [];
    this.shopLocked = false;
    this.log = [];
    this.maxLevelBonus = 0;
    this.sellMultiplier = 1;
    this.offFieldBonus = 0;
    this.teamSizeBonus = 0;
    this.planetSuperstar = null;

    this.seedStartingRoster();
    this.rollShop();
    this.writeLog("Run created (seed " + this.seed + ").");
  }

  Run.prototype.writeLog = function (text) {
    this.log.push(text);
    if (this.log.length > 400) {
      this.log.shift();
    }
  };

  Run.prototype.seedStartingRoster = function () {
    var pool = implementedCharacters().filter(function (character) {
      return character.cost === 1;
    });
    var picks = shuffle(pool, this.rng).slice(0, Math.min(CONFIG.startLevel, pool.length));
    var hasOnField = picks.some(function (character) {
      return character.position !== "off";
    });
    if (!hasOnField) {
      var onFieldPool = pool.filter(function (character) {
        return character.position !== "off";
      });
      if (onFieldPool.length) {
        picks[picks.length - 1] = this.rng.pick(onFieldPool);
      }
    }
    var self = this;
    picks.forEach(function (character) {
      self.addUnit(character.id, 1);
    });
    this.autoDeploy();
    this.writeLog("Starting squad: " + picks.map(function (character) { return character.name; }).join(", ") + ".");
  };

  Run.prototype.addUnit = function (id, star, advisor) {
    var unit = makeUnit(id, star || 1, ++this.uidCounter);
    if (advisor) unit.advisor = true;
    this.units.push(unit);
    return unit;
  };

  Run.prototype.unitByUid = function (uid) {
    return this.units.filter(function (unit) {
      return unit.uid === uid;
    })[0] || null;
  };

  Run.prototype.characterOf = function (unit) {
    return characterById(unit.id);
  };

  Run.prototype.planetSuperstarCandidates = function () {
    var self = this;
    return this.deployedUnits().filter(function (unit) {
      return self.unitBonds(unit).indexOf("The Planet of Festivities") !== -1;
    }).map(function (unit) {
      var character = self.characterOf(unit);
      return {
        name: unit.name,
        id: unit.id,
        cost: character.cost,
        star: unit.star
      };
    });
  };

  Run.prototype.activePlanetSuperstar = function (candidates) {
    var name = this.planetSuperstar;
    if (!name || !this.bondLevel("planet_of_festivities")) {
      return null;
    }
    return (candidates || this.planetSuperstarCandidates()).some(function (candidate) {
      return candidate.name === name;
    }) ? name : null;
  };

  Run.prototype.choosePlanetSuperstar = function (name) {
    if (!name) {
      this.planetSuperstar = null;
      return true;
    }
    var candidates = this.planetSuperstarCandidates();
    if (!candidates.some(function (candidate) { return candidate.name === name; })) {
      return false;
    }
    this.planetSuperstar = name;
    this.writeLog("Planet Superstar: " + name + ".");
    return true;
  };

  Run.prototype.unitBonds = function (unit) {
    var character = this.characterOf(unit);
    var names = (character.bonds || []).slice();
    (this.equipment[unit.uid] || []).forEach(function (equipmentId) {
      var item = DATA.equipmentById(equipmentId);
      if (!item || !item.bond) {
        return;
      }
      var bond = DATA.bondById(item.bond);
      if (bond && names.indexOf(bond.name) === -1) {
        names.push(bond.name);
      }
    });
    return names;
  };

  Run.prototype.hasUnit = function (id, minStar) {
    return this.units.some(function (unit) {
      return unit.id === id && (minStar === undefined || unit.star >= minStar);
    });
  };

  Run.prototype.hasDeployedUnit = function (id, minStar) {
    var self = this;
    return this.deployedUnits().some(function (unit) {
      return unit.id === id && (minStar === undefined || unit.star >= minStar);
    });
  };

  Run.prototype.deployedUnits = function () {
    var self = this;
    return this.units.filter(function (unit) {
      return !!self.deployment[unit.uid];
    });
  };

  Run.prototype.benchUnits = function () {
    var self = this;
    return this.units.filter(function (unit) {
      return !self.deployment[unit.uid];
    });
  };

  Run.prototype.wealthGemCount = function () {
    var count = 0;
    var equipment = this.equipment || {};
    Object.keys(equipment).forEach(function (uid) {
      (equipment[uid] || []).forEach(function (itemId) {
        if (itemId === "wealth_gem") {
          count += 1;
        }
      });
    });
    return count;
  };

  Run.prototype.teamSize = function () {
    return Math.min(CONFIG.maxLevel, this.level) + this.teamSizeBonus +
      this.wealthGemCount();
  };

  Run.prototype.maxOnFieldSlots = function () {
    return CONFIG.maxOnField;
  };

  Run.prototype.maxOffFieldSlots = function () {
    return CONFIG.maxOffField + this.offFieldBonus + this.wealthGemCount();
  };

  Run.prototype.maxLevel = function () {
    return CONFIG.maxLevel + this.maxLevelBonus;
  };

  Run.prototype.activeBonds = function () {
    var counts = {};
    var self = this;
    this.deployedUnits().forEach(function (unit) {
      self.unitBonds(unit).forEach(function (bondName) {
        counts[bondName] = (counts[bondName] || 0) + 1;
      });
    });

    return DATA.bonds.map(function (bond) {
      var count = counts[bond.name] || 0;
      var level = bond.thresholds.filter(function (threshold) {
        return count >= threshold;
      }).length;
      return {
        id: bond.id,
        name: bond.name,
        type: bond.type,
        count: count,
        level: level,
        thresholds: bond.thresholds,
        implemented: !!bond.implemented,
        icon: bond.icon || "◇",
        effect: bond.effect
      };
    }).filter(function (bond) {
      return bond.count > 0;
    }).sort(function (a, b) {
      return b.level - a.level || b.count - a.count;
    });
  };

  Run.prototype.bondLevel = function (id) {
    var bond = this.activeBonds().filter(function (candidate) {
      return candidate.id === id;
    })[0];
    return bond ? bond.level : 0;
  };

  Run.prototype.bronyaForm = function () {
    return this.bondLevel("bloodflame") > this.bondLevel("belobog")
      ? "bloodflame"
      : "belobog";
  };

  Run.prototype.implementedBonds = function () {
    return this.activeBonds().filter(function (bond) {
      return bond.implemented && bond.level > 0;
    }).map(function (bond) {
      return { id: bond.id, level: bond.level };
    });
  };

  Run.prototype.xpToNext = function () {
    return CONFIG.xpToNext[this.level] === null ? null : CONFIG.xpToNext[this.level];
  };

  Run.prototype.gainXp = function (amount) {
    this.xp += amount;
    var guard = 0;
    while (guard < 20) {
      var need = this.xpToNext();
      if (need === null || this.level >= this.maxLevel()) {
        this.xp = Math.min(this.xp, need || this.xp);
        break;
      }
      if (this.xp < need) {
        break;
      }
      this.xp -= need;
      this.level++;
      this.writeLog("Level up: now level " + this.level + " (team size " + this.teamSize() + ").");
      guard++;
    }
  };

  Run.prototype.interest = function () {
    return Math.min(CONFIG.interestMax, Math.floor(Math.max(0, this.gold) / CONFIG.interestPer));
  };

  Run.prototype.shopOdds = function () {
    var odds = CONFIG.shopOdds[Math.min(CONFIG.maxLevel, this.level)] || CONFIG.shopOdds[CONFIG.maxLevel];
    if (!this.divinationCards.lucky) {
      return odds;
    }
    var adjusted = {};
    Object.keys(odds).forEach(function (key) {
      adjusted[key] = odds[key];
    });
    adjusted["5"] = (adjusted["5"] || 0) + 0.03;
    return adjusted;
  };

  Run.prototype.rollShopSlot = function () {
    var cost = this.rng.weighted(this.shopOdds());
    var pool = implementedCharacters().filter(function (character) {
      return character.cost === cost;
    });
    if (!pool.length) {
      pool = implementedCharacters().slice().sort(function (a, b) {
        return Math.abs(a.cost - cost) - Math.abs(b.cost - cost);
      });
      var nearest = pool.length ? pool[0].cost : 1;
      pool = pool.filter(function (character) {
        return character.cost === nearest;
      });
    }
    var advisors = this.advisors.filter(function (id) {
      return characterById(id).cost === pool[0].cost;
    }).map(function (id) {
      return { id: id, advisor: true };
    });
    var entry = this.rng.pick(pool.concat(advisors));
    var character = characterById(entry.id);
    var starChance = this.environment && this.environment.run && this.environment.run.twoStarChance;
    var star = starChance && this.rng.next() < starChance ? 2 : 1;
    var reduction = this.environment && this.environment.run && this.environment.run.shopCostReduction
      ? this.environment.run.shopCostReduction : 0;
    return {
      id: character.id,
      advisor: !!entry.advisor,
      name: character.name,
      cost: character.cost,
      star: star,
      price: Math.max(1, character.cost * (star === 2 ? 3 : 1) - reduction)
    };
  };

  Run.prototype.rollShop = function (force) {
    if (this.shopLocked && !force) {
      return;
    }
    this.shop = [];
    for (var i = 0; i < CONFIG.shopSize; i++) {
      this.shop.push(this.rollShopSlot());
    }
  };

  Run.prototype.toggleShopLock = function () {
    this.shopLocked = !this.shopLocked;
    this.writeLog(this.shopLocked ? "Shop locked." : "Shop unlocked.");
    return this.shopLocked;
  };

  Run.prototype.refreshCost = function () {
    if (this.environment && this.environment.run && this.environment.run.refreshCostOverride !== undefined) {
      return this.environment.run.refreshCostOverride;
    }
    return CONFIG.refreshCost;
  };

  Run.prototype.chooseEnvironment = function (id) {
    if (this.phase !== "environment" || this.environmentOffer.indexOf(id) === -1) {
      return false;
    }
    this.environment = DATA.environmentById(id);
    var effects = this.environment.run || {};
    if (effects.startingEquipment) {
      this.addEquipment(effects.startingEquipment);
      this.writeLog("Received " + DATA.equipmentById(effects.startingEquipment).name + ".");
    }
    if (effects.startingUnits) {
      effects.startingUnits.forEach(function (unitId) {
        var unit = this.addUnit(unitId, 1);
        this.writeLog(unit.name + " joins the squad.");
      }, this);
      this.tryMerge();
    }
    if (this.environment.run && this.environment.run.startGoldBonus) {
      this.gold += this.environment.run.startGoldBonus;
    }
    this.phase = "map";
    this.writeLog("Environment chosen: " + this.environment.name + ".");
    this.rollShop();
    this.autoDeploy();
    return true;
  };

  Run.prototype.chooseShop = function (index) {
    if (this.phase !== "map") {
      return false;
    }
    var slot = this.shop[index];
    if (!slot || slot.taken) {
      return false;
    }
    if (this.gold < slot.price) {
      this.writeLog("Not enough Gold for " + slot.name + ".");
      return false;
    }
    this.gold -= slot.price;
    this.shop[index] = null;
    this.addUnit(slot.id, slot.star, slot.advisor);
    this.writeLog("Bought " + slot.name + (slot.star > 1 ? " (" + slot.star + "-star)" : "") +
      " for " + slot.price + " Gold.");
    this.tryMerge();
    if (!this.deployedUnits().length) {
      this.autoDeploy();
    }
    return true;
  };

  Run.prototype.tryMerge = function () {
    var merged = true;
    var guard = 0;
    while (merged && guard < 50) {
      merged = false;
      guard++;
      var groups = {};
      var self = this;
      this.units.forEach(function (unit) {
        if (unit.star >= 3) {
          return;
        }
        var key = unit.id + ":" + unit.star + (unit.advisor ? ":advisor" : "");
        groups[key] = groups[key] || [];
        groups[key].push(unit);
      });
      var keys = Object.keys(groups);
      for (var i = 0; i < keys.length; i++) {
        var group = groups[keys[i]];
        if (group.length < 3) {
          continue;
        }
        var consumed = group.slice(0, 3);
        var position = null;
        consumed.forEach(function (unit) {
          if (self.deployment[unit.uid]) {
            position = self.deployment[unit.uid];
          }
        });
        var star = consumed[0].star + 1;
        var keptEquipment = [];
        consumed.forEach(function (unit) {
          var gear = self.equipment[unit.uid] || [];
          keptEquipment = keptEquipment.concat(gear);
          delete self.equipment[unit.uid];
          delete self.deployment[unit.uid];
        });
        this.units = this.units.filter(function (unit) {
          return consumed.indexOf(unit) === -1;
        });
        var mergedUnit = this.addUnit(consumed[0].id, star, consumed[0].advisor);
        this.equipment[mergedUnit.uid] = keptEquipment.slice(0, 3);
        this.inventory.push.apply(this.inventory, keptEquipment.slice(3));
        if (position) {
          this.deployment[mergedUnit.uid] = position;
        }
        this.writeLog("Merged 3x " + consumed[0].name + " into a " + star + "-star " + consumed[0].name + ".");
        merged = true;
        break;
      }
    }
  };

  Run.prototype.sellPrice = function (unitOrUid) {
    var unit = typeof unitOrUid === "string" ? this.unitByUid(unitOrUid) : unitOrUid;
    if (!unit) {
      return 0;
    }
    var total = unit.cost * Math.pow(3, unit.star - 1);
    if (unit.star >= 2) {
      total -= 1;
    }
    return Math.max(1, Math.floor(total * this.sellMultiplier));
  };

  Run.prototype.sellUnit = function (uid) {
    if (this.phase !== "map") {
      return false;
    }
    var unit = this.unitByUid(uid);
    if (!unit) {
      return false;
    }
    var price = this.sellPrice(unit);
    this.gold += price;
    delete this.deployment[uid];
    var gear = this.equipment[uid] || [];
    var self = this;
    gear.forEach(function (equipmentId) {
      self.inventory.push(equipmentId);
    });
    delete this.equipment[uid];
    this.units = this.units.filter(function (candidate) {
      return candidate.uid !== uid;
    });
    this.writeLog("Sold " + unit.name + " for " + price + " Gold.");
    return true;
  };

  Run.prototype.positionAllowed = function (unitOrUid, position) {
    var unit = typeof unitOrUid === "string" ? this.unitByUid(unitOrUid) : unitOrUid;
    if (!unit) {
      return false;
    }
    var character = this.characterOf(unit);
    if (position === "on" && character.position === "off") {
      return false;
    }
    if (position === "off" && character.position === "on") {
      return false;
    }
    return true;
  };

  Run.prototype.canDeploy = function (uid, position, replaceUid) {
    var unit = this.unitByUid(uid);
    if (!unit || !this.positionAllowed(unit, position)) {
      return false;
    }
    var target = replaceUid && replaceUid !== uid ? this.unitByUid(replaceUid) : null;
    if (replaceUid && replaceUid !== uid && (!target || !this.deployment[replaceUid])) {
      return false;
    }
    var duplicate = this.deployedUnits().filter(function (candidate) {
      return candidate.uid !== uid && candidate.uid !== replaceUid && candidate.id === unit.id;
    })[0];
    if (duplicate) {
      return false;
    }
    var current = this.deployment[uid];
    var deployedCount = this.deployedUnits().length -
      (current ? 1 : 0) -
      (target ? 1 : 0);
    if (deployedCount >= this.teamSize()) {
      return false;
    }
    var onCount = this.deployedUnits().filter(function (candidate) {
      return candidate.uid !== uid && candidate.uid !== replaceUid && this.deployment[candidate.uid] === "on";
    }, this).length;
    var offCount = this.deployedUnits().filter(function (candidate) {
      return candidate.uid !== uid && candidate.uid !== replaceUid && this.deployment[candidate.uid] === "off";
    }, this).length;
    if (position === "on" && onCount >= this.maxOnFieldSlots()) {
      return false;
    }
    if (position === "off" && offCount >= this.maxOffFieldSlots()) {
      return false;
    }
    return true;
  };

  Run.prototype.deployUnit = function (uid, position, replaceUid) {
    if (!this.canDeploy(uid, position, replaceUid)) {
      return false;
    }
    var unit = this.unitByUid(uid);
    var previous = this.deployment[uid] || null;
    var target = replaceUid && replaceUid !== uid && this.deployment[replaceUid]
      ? this.unitByUid(replaceUid)
      : null;

    var swapped = false;
    if (target) {
      if (previous && this.positionAllowed(target, previous)) {
        this.deployment[target.uid] = previous;
        swapped = true;
      } else {
        delete this.deployment[target.uid];
      }
    }
    this.deployment[uid] = position;

    if (target) {
      this.writeLog(unit.name + " replaced " + target.name + (swapped ? " (swapped)." : " (target benched)."));
    } else {
      this.writeLog(unit.name + " moved to " + (position === "on" ? "On-Field" : "Off-Field") + ".");
    }
    return true;
  };

  Run.prototype.benchUnit = function (uid) {
    if (this.deployment[uid]) {
      delete this.deployment[uid];
      return true;
    }
    return false;
  };

  Run.prototype.autoDeploy = function () {
    this.deployment = {};
    var onCapable = [];
    var offCapable = [];
    var self = this;
    this.units.slice().sort(function (a, b) {
      return b.star - a.star || b.cost - a.cost;
    }).forEach(function (unit) {
      var character = self.characterOf(unit);
      if (character.position === "on") {
        onCapable.push(unit);
      } else if (character.position === "off") {
        offCapable.push(unit);
      } else {
        onCapable.push(unit);
        offCapable.push(unit);
      }
    });

    var deployed = 0;
    var usedIds = {};
    onCapable.forEach(function (unit) {
      if (deployed >= self.teamSize() || usedIds[unit.id]) {
        return;
      }
      var onCount = Object.keys(self.deployment).filter(function (uid) {
        return self.deployment[uid] === "on";
      }).length;
      if (onCount < self.maxOnFieldSlots()) {
        self.deployment[unit.uid] = "on";
        usedIds[unit.id] = true;
        deployed++;
      }
    });
    offCapable.forEach(function (unit) {
      if (deployed >= self.teamSize() || usedIds[unit.id] || self.deployment[unit.uid]) {
        return;
      }
      var offCount = Object.keys(self.deployment).filter(function (uid) {
        return self.deployment[uid] === "off";
      }).length;
      if (offCount < self.maxOffFieldSlots()) {
        self.deployment[unit.uid] = "off";
        usedIds[unit.id] = true;
        deployed++;
      }
    });
  };

  Run.prototype.equip = function (uid, equipmentId) {
    if (this.inventory.indexOf(equipmentId) === -1) {
      return false;
    }
    if (!this.unitByUid(uid)) {
      return false;
    }
    var gear = this.equipment[uid] || (this.equipment[uid] = []);
    if (gear.length >= 3) {
      return false;
    }
    gear.push(equipmentId);
    this.inventory.splice(this.inventory.indexOf(equipmentId), 1);
    return true;
  };

  Run.prototype.unequip = function (uid, equipmentId) {
    var gear = this.equipment[uid] || [];
    var index = gear.indexOf(equipmentId);
    if (index === -1) {
      return false;
    }
    gear.splice(index, 1);
    this.inventory.push(equipmentId);
    return true;
  };

  Run.prototype.mergeEquipment = function (idA, idB) {
    if (!idA || !idB) {
      return null;
    }
    var recipe = DATA.equipment.advanced.concat(DATA.equipment.special)
      .filter(function (item) {
        var ingredients = item.ingredients || [];
        if (ingredients.length !== 2) {
          return false;
        }
        return (ingredients[0] === idA && ingredients[1] === idB) ||
          (ingredients[0] === idB && ingredients[1] === idA);
      })[0];
    if (!recipe) {
      this.writeLog("No equipment merge recipe for " + idA + " + " + idB + ".");
      return null;
    }
    var first = this.inventory.indexOf(idA);
    if (first === -1) {
      return null;
    }
    if (idA === idB) {
      var second = this.inventory.indexOf(idB, first + 1);
      if (second === -1) {
        return null;
      }
      this.inventory.splice(second, 1);
      this.inventory.splice(first, 1);
    } else {
      var other = this.inventory.indexOf(idB);
      if (other === -1) {
        return null;
      }
      this.inventory.splice(Math.max(first, other), 1);
      this.inventory.splice(Math.min(first, other), 1);
    }
    this.inventory.push(recipe.id);
    this.writeLog("Merged " + idA + " + " + idB + " into " + recipe.name + ".");
    return recipe.id;
  };

  Run.prototype.addEquipment = function (equipmentId) {
    this.inventory.push(equipmentId);
  };

  Run.prototype.randomBasicEquipment = function () {
    return this.rng.pick(DATA.equipment.basic).id;
  };

  Run.prototype.strategyGrade = function (strategy) {
    var tiers = ["Silver", "Gold", "Prismatic"];
    var age = this.environment && this.environment.run && this.environment.run.strategyRarity;
    var rarity = this.immediateRarity || age || strategy.rarity;
    var tier = tiers.findIndex(function (name) {
      return name.toLowerCase() === (rarity || "").toLowerCase();
    });
    // Unrated entries have no archived distribution. Upgrade from the lowest tier.
    if (this.upgradeNext) tier = Math.min(2, Math.max(0, tier) + 1);
    var points = this.difficulty >= 7 ? [0, 3, 6] : [0, 1, 3];
    return {
      rarity: tiers[tier] || "",
      difficulty: age === "silver" ? 0 : points[tier] || 0
    };
  };

  // The archive lists two titles for some identical Advisor grants.
  function strategyKey(strategy) {
    return strategy.run.advisor || strategy.id;
  }

  Run.prototype.rollStrategyOffer = function () {
    var self = this;
    var owned = this.strategies.map(function (strategy) { return strategyKey(DATA.strategyById(strategy.id)); });
    var previous = (this.strategyOffer || []).map(function (card) { return strategyKey(DATA.strategyById(card.id)); });
    var eligible = implementedStrategies().filter(function (strategy) {
      return !(self.immediateRarity && strategy.run.immediateRarity);
    });
    var groups = {};
    eligible.forEach(function (strategy) {
      var key = strategyKey(strategy);
      (groups[key] || (groups[key] = [])).push(strategy);
    });
    // Prefer unseen effects, then fill from prior choices only when needed.
    var keys = shuffle(Object.keys(groups), this.rng);
    function priority(key) {
      return (previous.includes(key) ? 2 : 0) + (owned.includes(key) ? 1 : 0);
    }
    keys.sort(function (a, b) { return priority(a) - priority(b); });
    var offer = keys.slice(0, CONFIG.strategyOfferCount).map(function (key) {
      var strategy = groups[key].length > 1 ? self.rng.pick(groups[key]) : groups[key][0];
      var grade = self.strategyGrade(strategy);
      return {
        id: strategy.id,
        name: strategy.name,
        rarity: grade.rarity,
        difficulty: grade.difficulty,
        effect: strategy.effect
      };
    });
    this.strategyOffer = offer;
  };

  Run.prototype.refreshStrategies = function () {
    if (this.phase !== "strategy" || !this.strategyOffer || this.strategyRefreshes <= 0) {
      return false;
    }
    this.strategyRefreshes--;
    this.rollStrategyOffer();
    return true;
  };

  Run.prototype.grantEmblems = function (count, wearer) {
    var pool = DATA.equipment.special.filter(function (item) {
      return item.bond && !item.environmentOnly;
    });
    for (var i = 0; i < count; i++) {
      var item = this.rng.pick(pool);
      this.addEquipment(item.id);
      if (wearer) this.equip(wearer.uid, item.id);
      this.writeLog("Received " + item.name + ".");
    }
  };

  Run.prototype.chooseStrategy = function (id) {
    if (this.phase !== "strategy" || !this.strategyOffer) {
      return false;
    }
    var offer = this.strategyOffer.filter(function (candidate) {
      return candidate.id === id;
    })[0];
    if (!offer) {
      return false;
    }
    var strategy = DATA.strategyById(id);
    if (!strategy || !strategy.implemented) return false;
    var grade = this.strategyGrade(strategy);
    this.strategies.push({ id: id, name: strategy.name, rarity: grade.rarity, difficulty: grade.difficulty });
    this.strategyDifficulty += grade.difficulty;
    this.strategyOffer = null;
    this.immediateRarity = null;
    this.upgradeNext = !!strategy.run.upgradeNext;
    this.writeLog("Strategy chosen: " + strategy.name + ".");
    if (strategy.run) {
      if (strategy.run.equipmentOnPick) {
        var item = DATA.equipmentById(strategy.run.equipmentOnPick);
        this.addEquipment(item.id);
        this.writeLog("Received " + item.name + ".");
      }
      if (strategy.run.randomEmblems) {
        this.grantEmblems(strategy.run.randomEmblems);
      }
      if (strategy.run.advisor) {
        var advisor = this.addUnit(strategy.run.advisor, 1, true);
        if (!this.advisors.includes(advisor.id)) this.advisors.push(advisor.id);
        this.writeLog("Expert Advisor " + advisor.name + " joined the squad and shop.");
        if (strategy.run.advisorEmblems) this.grantEmblems(strategy.run.advisorEmblems, advisor);
        this.tryMerge();
      }
      if (strategy.run.immediateRarity) {
        this.immediateRarity = strategy.run.immediateRarity;
        this.strategyRefreshes += strategy.run.refreshes;
        this.bonusRefreshIn = strategy.run.bonusRefreshAfter;
        this.rollStrategyOffer();
        return true;
      }
      if (strategy.run.goldOnPick) {
        this.gold += strategy.run.goldOnPick;
      }
      if (strategy.run.maxLevelBonus) {
        this.maxLevelBonus += strategy.run.maxLevelBonus;
      }
      if (strategy.run.sellMultiplier) {
        this.sellMultiplier = Math.max(this.sellMultiplier, strategy.run.sellMultiplier);
      }
    }
    this.phase = "map";
    this.rollShop();
    return true;
  };

  Run.prototype.skipStrategy = function () {
    if (this.phase !== "strategy" || !this.strategyOffer) return false;
    this.immediateRarity = null;
    this.strategyOffer = null;
    this.phase = "map";
    this.rollShop();
    return true;
  };

  Run.prototype.hasStrategy = function (id) {
    return this.strategies.some(function (strategy) {
      return strategy.id === id;
    });
  };

  Run.prototype.rollGrailMissions = function (level) {
    var self = this;
    var templates = [
      {
        id: "grail_bounty",
        name: "Grail's Bounty",
        description: "Win battles.",
        condition: "win_battles",
        target: 2,
        gold: 10
      },
      {
        id: "grail_sanctuary",
        name: "Ideal Sanctuary",
        description: "Win battles without losing an ally.",
        condition: "no_defeat_wins",
        target: 3,
        gold: 15
      },
      {
        id: "grail_golden",
        name: "Golden Legend",
        description: "Win battles with a 2-star Gilgamesh on the field.",
        condition: "gilgamesh2_wins",
        target: 3,
        gold: 20,
        requires: "gilgamesh2"
      },
      {
        id: "grail_archer",
        name: "Heroic Spirit",
        description: "Win battles.",
        condition: "win_battles",
        target: 2,
        gold: 0,
        reward: "archer",
        requires: "no_archer"
      }
    ];
    var available = templates.filter(function (mission) {
      if (mission.requires === "gilgamesh2") {
        return self.hasUnit("gilgamesh", 2);
      }
      if (mission.requires === "no_archer") {
        return !self.hasUnit("archer");
      }
      return true;
    }).map(function (mission) {
      var copy = {
        id: mission.id,
        name: mission.name,
        description: mission.description,
        condition: mission.condition,
        target: mission.target + (level - 1),
        gold: mission.gold + (mission.gold > 0 ? (level - 1) * 5 : 0),
        reward: mission.reward || "gold",
        level: level,
        progress: 0
      };
      return copy;
    });
    var picks = shuffle(available, this.rng).slice(0, 2);
    if (picks.length < 2) {
      var fallback = {
        id: "grail_bounty",
        name: "Grail's Bounty",
        description: "Win battles.",
        condition: "win_battles",
        target: 2 + (level - 1),
        gold: 10 + (level - 1) * 5,
        reward: "gold",
        level: level,
        progress: 0
      };
      picks.push(fallback);
    }
    return picks;
  };

  Run.prototype.syncHolyGrail = function () {
    if (this.phase !== "map" || this.grailOffer || this.grailMission) {
      return false;
    }
    var level = this.bondLevel("holy_grail");
    if (level <= this.grailBondLevel) {
      return false;
    }
    this.grailBondLevel = this.grailBondLevel + 1;
    this.grailOffer = this.rollGrailMissions(this.grailBondLevel);
    this.phase = "grail";
    this.writeLog("Holy Grail Wish: choose one of two Grail missions.");
    return true;
  };

  Run.prototype.chooseGrailWish = function (id) {
    if (this.phase !== "grail" || !this.grailOffer) {
      return false;
    }
    var mission = this.grailOffer.filter(function (candidate) {
      return candidate.id === id;
    })[0];
    if (!mission) {
      return false;
    }
    this.grailOffer = null;
    this.grailMission = mission;
    this.phase = "map";
    this.writeLog("Holy Grail Wish accepted: " + mission.name + ".");
    return true;
  };

  Run.prototype.progressGrailMission = function (result) {
    if (!this.grailMission || !result || !result.victory) {
      return false;
    }
    var mission = this.grailMission;
    if (this.bondLevel("holy_grail") < mission.level) {
      this.writeLog("Holy Grail Wish paused: the Holy Grail bond is no longer active.");
      return false;
    }
    var qualifies = false;
    if (mission.condition === "win_battles") {
      qualifies = true;
    } else if (mission.condition === "no_defeat_wins") {
      qualifies = !result.allyDefeated;
    } else if (mission.condition === "gilgamesh2_wins") {
      qualifies = this.hasDeployedUnit("gilgamesh", 2);
    }
    if (!qualifies) {
      return false;
    }
    mission.progress = (mission.progress || 0) + 1;
    this.writeLog("Holy Grail Wish progress: " + mission.name + " " +
      mission.progress + "/" + mission.target + ".");
    if (mission.progress < mission.target) {
      return true;
    }
    this.grailMission = null;
    this.grailCompleted++;
    if (mission.reward === "archer" && !this.hasUnit("archer")) {
      this.addUnit("archer", 1);
      this.writeLog("Holy Grail Wish completed: Archer joins the squad.");
    } else {
      var reward = mission.gold || 0;
      if (mission.reward === "archer") {
        reward += 10;
      }
      this.gold += reward;
      this.writeLog("Holy Grail Wish completed: +" + reward + " Gold.");
    }
    var contract = this.environment && this.environment.run && this.environment.run.grailReward;
    if (contract && this.grailCompleted === contract.count) {
      var unit = this.addUnit(contract.unit, 1);
      this.writeLog("Holy Grail Contract: " + unit.name + " joins the squad.");
      this.tryMerge();
    }
    return true;
  };

  Run.prototype.divinationCardCatalog = function () {
    return [
      { id: "assertion", name: "Assertion", cost: 5, effect: "At battle start, while Black Swan is active, deal 10% of each enemy's Max HP as true DMG to all enemies." },
      { id: "deep_arcana", name: "Deep Arcana", cost: 5, effect: "Arcana's stack cap increases by 49 and each Arcana stack adds +20% more multiplier." },
      { id: "original_arcana", name: "Original Arcana", cost: 5, effect: "Enemies enter battle with 7 Arcana stacks." },
      { id: "agile", name: "Agility", cost: 5, effect: "The squad gains +16% SPD." },
      { id: "lucky", name: "Lucky", cost: 5, effect: "5-cost character shop odds increase by 3%." },
      { id: "blank_card", name: "Blank Card", cost: 0, effect: "Black Swan's off-field strength increases by 25%." }
    ];
  };

  Run.prototype.openDivinationRoom = function () {
    var self = this;
    var available = this.divinationCardCatalog().filter(function (card) {
      return !self.divinationCards[card.id];
    });
    if (!available.length) {
      return false;
    }
    this.divinationOffer = shuffle(available, this.rng).slice(0, 3).map(function (card) {
      return {
        id: card.id,
        name: card.name,
        cost: card.cost,
        effect: card.effect
      };
    });
    this.phase = "divination";
    this.writeLog("Black Swan opens the Divination Room.");
    return true;
  };

  Run.prototype.syncDivinationRoom = function () {
    if (this.phase !== "map" || this.divinationOffer) {
      return false;
    }
    if (!this.hasDeployedUnit("blackswan")) {
      return false;
    }
    if (!this.divinationFirstOpened) {
      this.divinationFirstOpened = true;
      return this.openDivinationRoom();
    }
    if (this.divinationBattles >= 2) {
      this.divinationBattles = 0;
      return this.openDivinationRoom();
    }
    return false;
  };

  Run.prototype.chooseDivinationCard = function (id) {
    if (this.phase !== "divination" || !this.divinationOffer) {
      return false;
    }
    var card = this.divinationOffer.filter(function (candidate) {
      return candidate.id === id;
    })[0];
    if (!card || this.gold < card.cost) {
      return false;
    }
    this.gold -= card.cost;
    this.divinationCards[card.id] = true;
    this.divinationOffer = null;
    this.phase = "map";
    this.writeLog("Divination Room: acquired " + card.name + " for " + card.cost + " Gold.");
    return true;
  };

  Run.prototype.leaveDivinationRoom = function () {
    if (this.phase !== "divination" || !this.divinationOffer) {
      return false;
    }
    this.divinationOffer = null;
    this.phase = "map";
    this.writeLog("Left the Divination Room without buying a card.");
    return true;
  };

  Run.prototype.currentNode = function () {
    if (this.phase === "ended") {
      return null;
    }
    return {
      plane: this.plane,
      index: this.nodeIndex,
      type: CONFIG.nodeSequence[this.nodeIndex]
    };
  };

  Run.prototype.nodesView = function () {
    var self = this;
    return CONFIG.nodeSequence.map(function (type, index) {
      return {
        index: index,
        type: type,
        done: index < self.nodeIndex,
        current: index === self.nodeIndex && self.phase !== "ended"
      };
    }, this);
  };

  Run.prototype.nodeGold = function (type) {
    var base = CONFIG.nodeGold[type] || 0;
    if (this.environment && this.environment.run && this.environment.run.nodeGoldBonus) {
      base += this.environment.run.nodeGoldBonus;
    }
    return base;
  };

  Run.prototype.applyCosmicScholarGold = function () {
    var level = this.bondLevel("cosmic_scholar");
    if (level > 0) {
      var bonus = DATA.bondById("cosmic_scholar").economy.goldPerNodePerLevel * level;
      this.gold += bonus;
      this.writeLog("Cosmic Scholar grants " + bonus + " Gold.");
    }
  };

  Run.prototype.enterNode = function () {
    if (this.phase !== "map" || this.phase === "ended") {
      return null;
    }
    this.activeNode = this.currentNode();
    if (this.hasStrategy("special_ops_fund")) {
      var grant = DATA.strategyById("special_ops_fund").run.goldPerNode;
      this.gold += grant;
      this.writeLog("Special Ops Fund: +" + grant + " Gold.");
    }
    this.applyCosmicScholarGold();
    var self = this;
    var ipcLevel = this.bondLevel("ipc");
    var ipcDefinition = DATA.bondById("ipc");
    if (ipcLevel > 0 && ipcDefinition && ipcDefinition.run &&
        ipcDefinition.run.goldAtBattleStartByLevel &&
        (this.activeNode.type === "battle" || this.activeNode.type === "encounter")) {
      var ipcGold = ipcDefinition.run.goldAtBattleStartByLevel[
        Math.min(ipcLevel, ipcDefinition.run.goldAtBattleStartByLevel.length) - 1
      ] || 0;
      this.gold += ipcGold;
      this.writeLog("IPC bond: +" + ipcGold + " Gold at node start.");
    }
    var hasRandomDice = this.deployedUnits().some(function (unit) {
      return (self.equipment[unit.uid] || []).indexOf("random_dice") !== -1;
    });
    if (hasRandomDice) {
      for (var diceRoll = 0; diceRoll < 2; diceRoll++) {
        this.addEquipment(this.randomBasicEquipment());
      }
      this.writeLog("Random Dice added 2 random equipment pieces.");
    }
    var type = this.activeNode.type;

    if (type === "reward") {
      var gold = this.nodeGold("reward");
      var equipmentId = this.randomBasicEquipment();
      this.gold += gold;
      this.addEquipment(equipmentId);
      this.pendingReward = {
        gold: gold,
        equipmentId: equipmentId,
        equipmentName: DATA.equipmentById(equipmentId).name
      };
      this.phase = "reward";
      this.writeLog("Reward node: +" + gold + " Gold and " + this.pendingReward.equipmentName + ".");
      return { type: type, reward: this.pendingReward };
    }

    if (type === "supply") {
      var self = this;
      this.supplyOffer = shuffle(DATA.equipment.basic, this.rng).slice(0, 3).map(function (item) {
        return { id: item.id, name: item.name, text: item.text };
      });
      this.phase = "supply";
      this.writeLog("Supply node: choose one piece of basic equipment.");
      return { type: type, offer: this.supplyOffer };
    }

    if (type === "encounter") {
      this.phase = "encounter";
      this.writeLog("Encounter node: choose a difficulty.");
      return { type: type };
    }

    return this.startBattle(null);
  };

  Run.prototype.chooseSupply = function (equipmentId) {
    if (this.phase !== "supply" || !this.supplyOffer) {
      return false;
    }
    var offer = this.supplyOffer.filter(function (item) {
      return item.id === equipmentId;
    })[0];
    if (!offer) {
      return false;
    }
    this.addEquipment(equipmentId);
    this.writeLog("Supply chosen: " + offer.name + ".");
    this.supplyOffer = null;
    this.finishNode();
    return true;
  };

  Run.prototype.finishNode = function () {
    this.pendingReward = null;
    this.advanceNode();
    if (this.phase !== "ended") {
      this.phase = "map";
      this.rollShop();
    }
  };

  Run.prototype.advanceNode = function () {
    if (this.bonusRefreshIn > 0 && --this.bonusRefreshIn === 0) {
      this.strategyRefreshes++;
      this.writeLog("Gold Investment: gained one strategy refresh.");
    }
    this.nodeIndex++;
    if (this.nodeIndex >= CONFIG.nodesPerPlane) {
      this.nodeIndex = 0;
      this.plane++;
    }
    if (this.plane >= CONFIG.planes) {
      this.endRun(true);
    }
  };

  Run.prototype.encounterEnemies = function (difficulty) {
    if (difficulty === "hard") {
      return ["rivalBroker", "rivalBroker", "ipcEnforcer"];
    }
    return ["debtCollector", "ipcEnforcer", "debtCollector"];
  };

  Run.prototype.nodeEnemies = function (type, difficulty) {
    if (type === "boss") {
      var list = ["auctionOverseer"];
      if (this.plane >= 1) {
        list.push("ipcEnforcer");
      }
      if (this.plane >= 2) {
        list.push("rivalBroker");
      }
      return list;
    }
    if (type === "encounter") {
      return this.encounterEnemies(difficulty || "easy");
    }
    if (this.plane === 0) {
      return ["debtCollector", "debtCollector"];
    }
    if (this.plane === 1) {
      return ["debtCollector", "ipcEnforcer"];
    }
    return ["ipcEnforcer", "rivalBroker"];
  };

  Run.prototype.startBattle = function (difficulty) {
    this.encounterDifficulty = difficulty || null;
    var type = this.activeNode ? this.activeNode.type : "battle";
    var turnKey = type === "encounter"
      ? (difficulty === "hard" ? "encounterHard" : "encounterEasy")
      : type;
    var turnLimit = CONFIG.turnLimits[turnKey] || CONFIG.turnLimits.battle;
    var difficultyMult = 1 + this.plane * 0.15 + (this.difficulty + this.strategyDifficulty) * 0.1;
    if (difficulty === "hard") {
      difficultyMult += 0.15;
    }
    if (this.environment && this.environment.run && this.environment.run.difficultyBonus) {
      difficultyMult += this.environment.run.difficultyBonus * 0.1;
    }

    if (!this.deployedUnits().length) {
      this.autoDeploy();
    }
    var roster = this.deployedUnits().map(function (unit) {
      return {
        id: unit.id,
        position: this.deployment[unit.uid],
        star: unit.star,
        bonds: this.unitBonds(unit),
        equipment: (this.equipment[unit.uid] || []).slice()
      };
    }, this);

    this.battleConfig = {
      roster: roster,
      enemies: this.nodeEnemies(type, difficulty),
      bonds: this.implementedBonds(),
      planetSuperstar: this.activePlanetSuperstar(),
      turnLimitAV: turnLimit,
      difficulty: Math.round(difficultyMult * 100) / 100,
      seed: Math.floor(this.rng.next() * 1000000) + 1,
      label: (this.plane + 1) + "-" + ((this.activeNode ? this.activeNode.index : this.nodeIndex) + 1),
      nodeType: type,
      squadHp: this.squadHp,
      gold: this.gold,
      bronyaForm: this.bronyaForm(),
      divination: {
        assertion: !!this.divinationCards.assertion,
        deepArcana: !!this.divinationCards.deep_arcana,
        originalArcana: !!this.divinationCards.original_arcana,
        blankCard: !!this.divinationCards.blank_card
      },
      runSpdBonus: this.divinationCards.agile ? 0.16 : 0,
      maxOnField: this.maxOnFieldSlots(),
      maxOffField: this.maxOffFieldSlots(),
      autoDeploy: true
    };
    this.phase = "battle";
    this.writeLog("Entering " + type + " battle" + (difficulty ? " (" + difficulty + ")" : "") + ".");
    return this.battleConfig;
  };

  Run.prototype.finishBattle = function (result) {
    if (this.phase !== "battle" || !this.activeNode) {
      return false;
    }
    var type = this.activeNode.type;
    var victory = !!result.victory;
    this.lastBattle = {
      type: type,
      victory: victory,
      elapsedAV: result.elapsedAV || 0,
      turnLimit: result.turnLimit || 0,
      bonusGold: result.bonusGold || 0,
      allyDefeated: !!result.allyDefeated
    };

    if (victory) {
      this.winStreak++;
      this.lossStreak = 0;
      var gold = this.nodeGold(type) + this.plane + this.winStreak * CONFIG.winStreakGold;
      if (type === "encounter" && this.encounterDifficulty === "hard") {
        gold += CONFIG.encounterHardBonusGold;
      }
      this.gold += gold;
      if (result.bonusGold > 0) {
        this.gold += result.bonusGold;
        this.writeLog("Battle bonus: +" + result.bonusGold + " Gold.");
      }
      var interest = this.interest();
      this.gold += interest;
      this.gainXp(type === "boss" ? CONFIG.battleWinXp * 2 : CONFIG.battleWinXp);
      this.writeLog("Victory reward: +" + gold + " Gold, +" + interest + " interest.");
      if (this.hasStrategy("surplus_value")) {
        var remaining = Math.max(0, (result.turnLimit || 0) - (result.elapsedAV || 0));
        var bonus = Math.min(4, Math.floor(remaining / 30));
        if (bonus > 0) {
          this.gold += bonus;
          this.writeLog("Surplus Value: +" + bonus + " Gold.");
        }
      }
      if (type === "boss" && this.hasStrategy("struggle_protocol")) {
        var heal = DATA.strategyById("struggle_protocol").run.bossHeal;
        this.squadHp = Math.min(this.maxSquadHp, this.squadHp + heal);
        this.writeLog("Struggle Protocol restores " + heal + " Squad HP.");
      }
      this.addEquipment(this.randomBasicEquipment());
      this.progressGrailMission(result);
      if (this.hasDeployedUnit("blackswan")) {
        this.divinationBattles++;
      }
    } else {
      this.winStreak = 0;
      this.lossStreak++;
      var lossKey = type === "encounter"
        ? (this.encounterDifficulty === "hard" ? "encounterHard" : "encounterEasy")
        : type;
      var loss = CONFIG.squadHpLoss[lossKey] || CONFIG.squadHpLoss.battle;
      this.squadHp = Math.max(0, this.squadHp - loss);
      this.writeLog("Defeat: -" + loss + " Squad HP (" + this.squadHp + "/" + this.maxSquadHp + ").");
    }

    this.encounterDifficulty = null;
    this.battleConfig = null;

    if (this.squadHp <= 0) {
      this.endRun(false);
      return true;
    }

    if (type === "boss" && this.plane >= CONFIG.planes - 1) {
      this.endRun(true);
      return true;
    }

    this.advanceNode();
    if (this.phase === "ended") {
      return true;
    }

    if (victory && (type === "battle" || type === "encounter" || type === "boss")) {
      this.rollStrategyOffer();
      this.phase = "strategy";
    } else {
      this.phase = "map";
      this.rollShop();
    }
    return true;
  };

  Run.prototype.endRun = function (victory) {
    this.phase = "ended";
    this.outcome = victory ? "victory" : "defeat";
    var pct = this.maxSquadHp ? this.squadHp / this.maxSquadHp : 0;
    var grade = CONFIG.rating[CONFIG.rating.length - 1].grade;
    for (var i = 0; i < CONFIG.rating.length; i++) {
      if (pct * 100 >= CONFIG.rating[i].min) {
        grade = CONFIG.rating[i].grade;
        break;
      }
    }
    this.rating = grade;
    this.writeLog((victory ? "Run complete" : "Run failed") + ": rating " + grade + ".");
  };

  Run.prototype.abandon = function () {
    if (this.phase === "ended") {
      return;
    }
    this.endRun(false);
    this.rating = "D";
    this.writeLog("Run abandoned.");
  };

  Run.prototype.xpPurchase = function () {
    var useHp = this.hasStrategy("struggle_protocol");
    var cost = useHp ? DATA.strategyById("struggle_protocol").run.xpCostHp : CONFIG.buyXpCost;
    return {
      cost: cost,
      currency: useHp ? "Squad HP" : "Gold",
      amount: CONFIG.xpPerBuy,
      available: this.phase === "map" && this.level < this.maxLevel() &&
        this.xpToNext() > 0 && (useHp ? this.squadHp > cost : this.gold >= cost)
    };
  };

  Run.prototype.buyXp = function () {
    var purchase = this.xpPurchase();
    if (!purchase.available) {
      return false;
    }
    if (purchase.currency === "Squad HP") {
      this.squadHp -= purchase.cost;
      this.writeLog("Struggle Protocol: paid " + purchase.cost + " Squad HP for " + purchase.amount + " EXP.");
    } else {
      this.gold -= purchase.cost;
    }
    this.gainXp(purchase.amount);
    return true;
  };

  Run.prototype.rerollShop = function () {
    if (this.phase !== "map") {
      return false;
    }
    var cost = this.refreshCost();
    if (this.gold < cost) {
      return false;
    }
    this.gold -= cost;
    this.rollShop();
    return true;
  };

  Run.prototype.chooseEncounterDifficulty = function (difficulty) {
    if (this.phase !== "encounter") {
      return false;
    }
    if (difficulty !== "easy" && difficulty !== "hard") {
      return false;
    }
    return this.startBattle(difficulty);
  };

  Run.prototype.continueNode = function () {
    if (this.phase !== "reward") {
      return false;
    }
    this.finishNode();
    return true;
  };

  Run.prototype.getState = function () {
    var self = this;
    if (this.phase === "map") {
      this.syncHolyGrail();
    }
    if (this.phase === "map") {
      this.syncDivinationRoom();
    }
    var nodes = this.nodesView();
    var superstarCandidates = this.planetSuperstarCandidates();
    var xpPurchase = this.xpPurchase();
    return {
      phase: this.phase,
      outcome: this.outcome,
      rating: this.rating,
      seed: this.seed,
      plane: this.plane,
      planeCount: CONFIG.planes,
      nodeIndex: this.nodeIndex,
      nodeCount: CONFIG.nodesPerPlane,
      nodes: nodes,
      activeNode: this.activeNode,
      gold: this.gold,
      level: this.level,
      xp: this.xp,
      xpToNext: this.xpToNext(),
      squadHp: this.squadHp,
      maxSquadHp: this.maxSquadHp,
      teamSize: this.teamSize(),
      maxOnField: this.maxOnFieldSlots(),
      maxOffField: this.maxOffFieldSlots(),
      environment: this.environment ? {
        id: this.environment.id,
        name: this.environment.name,
        grailReward: this.environment.run && this.environment.run.grailReward,
        effect: this.environment.effect
      } : null,
      environmentOffer: this.environmentOffer.map(function (id) {
        var environment = DATA.environmentById(id);
        return { id: id, name: environment.name, category: environment.category, effect: environment.effect };
      }),
      bonds: this.activeBonds(),
      planetSuperstar: this.activePlanetSuperstar(superstarCandidates),
      planetSuperstarCandidates: superstarCandidates,
      strategies: this.strategies.slice(),
      strategyDifficulty: this.strategyDifficulty,
      strategyRefreshes: this.strategyRefreshes,
      bonusRefreshIn: this.bonusRefreshIn,
      immediateRarity: this.immediateRarity,
      upgradeNext: this.upgradeNext,
      strategyOffer: this.strategyOffer ? this.strategyOffer.slice() : null,
      supplyOffer: this.supplyOffer ? this.supplyOffer.slice() : null,
      grailOffer: this.grailOffer ? this.grailOffer.slice() : null,
      grailMission: this.grailMission,
      grailBondLevel: this.grailBondLevel,
      grailCompleted: this.grailCompleted,
      divinationOffer: this.divinationOffer ? this.divinationOffer.slice() : null,
      divinationCards: Object.keys(this.divinationCards).slice(),
      divinationBattles: this.divinationBattles,
      divinationFirstOpened: this.divinationFirstOpened,
      pendingReward: this.pendingReward,
      encounterDifficulty: this.encounterDifficulty,
      battleConfig: this.battleConfig,
      lastBattle: this.lastBattle,
      shopLocked: this.shopLocked,
      shopOdds: [1, 2, 3, 4, 5].map(function (cost) {
        var table = CONFIG.shopOdds[Math.min(CONFIG.maxLevel, self.level)];
        return { cost: cost, chance: table[cost] || 0 };
      }),
      shop: this.shop.map(function (slot) {
        return slot ? { id: slot.id, advisor: !!slot.advisor, name: slot.name, cost: slot.cost, star: slot.star, price: slot.price } : null;
      }),
      refreshCost: this.refreshCost(),
      buyXpCost: xpPurchase.cost,
      xpPurchase: xpPurchase,
      units: this.units.map(function (unit) {
        var character = self.characterOf(unit);
        return {
          uid: unit.uid,
          id: unit.id,
          advisor: !!unit.advisor,
          name: unit.name,
          cost: unit.cost,
          star: unit.star,
          element: character.element,
          path: character.path,
          bonds: character.bonds.slice(),
          position: self.deployment[unit.uid] || null,
          canOn: character.position !== "off",
          canOff: character.position !== "on",
          equipment: (self.equipment[unit.uid] || []).slice(),
          sellPrice: self.sellPrice(unit)
        };
      }),
      bench: this.benchUnits().map(function (unit) {
        return unit.uid;
      }),
      inventory: this.inventory.slice(),
      equipmentCatalog: DATA.equipment.basic.map(function (item) {
        return { id: item.id, name: item.name, text: item.text };
      }),
      log: this.log.slice()
    };
  };

  function createRun(options) {
    return new Run(options);
  }

  return {
    Run: Run,
    createRun: createRun,
    CONFIG: CONFIG
  };
});
