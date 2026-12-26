(function (root, factory) {
  if (typeof module === "object" && module.exports) {
    module.exports = factory();
  } else {
    root.CWCombat = factory();
  }
})(typeof globalThis !== "undefined" ? globalThis : this, function () {
  "use strict";

  var DATA = typeof window !== "undefined" && window.CW_CHARACTERS
    ? window.CW_CHARACTERS
    : (typeof require === "function" ? require("./characters.js") : null);

  var DATASET = typeof window !== "undefined" && window.CW_DATA
    ? window.CW_DATA
    : (typeof require === "function" ? require("./data/cw-4.6.js") : null);

  var GENERIC_ENEMIES = {
    debtCollector: {
      id: "debt_collector",
      name: "Debt Collector",
      initials: "DC",
      hp: 2400,
      atk: 200,
      def: 250,
      spd: 95,
      toughness: 40,
      weakness: ["Lightning"],
      basic: { name: "Foreclosure", multiplier: 1.0, targets: 1 }
    }
  };

  var EPSILON = 0.0001;

  var BUFF_STATS = [
    "dmgPct", "atkPct", "def", "spd", "critDmg", "critRate", "luckyRate", "luckyDmg",
    "breakEffect", "breakEfficiency", "dmgReduction"
  ];

  var BUFF_LABELS = {
    dmgPct: "DMG",
    atkPct: "ATK",
    def: "DEF",
    spd: "SPD",
    critDmg: "CRIT DMG",
    critRate: "CRIT Rate",
    luckyRate: "Lucky Strike Rate",
    luckyDmg: "Lucky Strike DMG",
    breakEffect: "Break Effect",
    breakEfficiency: "Break Efficiency",
    dmgReduction: "DMG Reduction"
  };

  var FLAT_BUFFS = { spd: true, def: true };

  function initialsFor(name) {
    var parts = String(name).trim().split(/\s+/);
    if (parts.length > 1) {
      return (parts[0].charAt(0) + parts[1].charAt(0)).toUpperCase();
    }
    return String(name).slice(0, 2).toUpperCase();
  }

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
      }
    };
  }

  function clamp(value, min, max) {
    return Math.max(min, Math.min(max, value));
  }

  function byStar(value, star, fallback) {
    if (Array.isArray(value)) {
      var index = Math.max(0, Math.min(value.length - 1, (star || 1) - 1));
      return value[index];
    }
    return value === undefined ? fallback : value;
  }

  function sumBuff(unit, stat) {
    var total = 0;
    unit.buffs.forEach(function (buff) {
      if (buff.stat === stat) {
        total += buff.amount;
      }
    });
    return total;
  }

  function sumStatusData(unit, key) {
    var total = 0;
    (unit && unit.statuses ? unit.statuses : []).forEach(function (status) {
      if (status.data && typeof status.data[key] === "number") {
        total += status.data[key] * (status.stacks || 1);
      }
    });
    return total;
  }

  function inferRole(character) {
    if (character.position === "on") {
      return "attacker";
    }
    if (character.path === "Abundance") {
      return "healer";
    }
    if (character.path === "Preservation") {
      return "shield";
    }
    if (character.path === "Harmony") {
      return "buffer";
    }
    if (character.path === "Nihility") {
      return "debuff";
    }
    return "attacker";
  }

  /*
   * Characters without authored combat data get a generic slice profile.
   * This keeps every lab unit playable while real kits are ported.
   * The profile is deliberately simple and is not 4.6 parity.
   */
  function synthesizeCombat(character) {
    var role = inferRole(character);
    var base = {
      role: role,
      maxEnergy: 100,
      startEnergy: 50,
      basic: {
        name: (character.slots[character.position === "both" ? "on" : character.position] || {}).abilities
          ? character.slots[character.position === "both" ? "on" : character.position].abilities[0].name
          : "Basic ATK",
        multiplier: 0.5,
        targets: 1,
        energyGain: 20,
        spGain: 1,
        toughnessDamage: 20
      },
      skill: {
        name: "Skill",
        multiplier: 1.0,
        targets: 1,
        energyGain: 30,
        spCost: 1,
        toughnessDamage: 20
      },
      ultimate: {
        name: "Ultimate",
        multiplier: 1.8,
        targets: "all",
        energyCost: 100,
        toughnessDamage: 20
      },
      talent: {},
      empowerment: {},
      synthesized: true
    };

    if (role === "healer") {
      base.skill = {
        name: "Support: Mend",
        type: "heal",
        healPct: 0.8,
        energyGain: 30,
        spCost: 1
      };
      base.ultimate = {
        name: "Support: Rally",
        type: "heal",
        healPct: 1.2,
        energyCost: 100
      };
    } else if (role === "buffer") {
      base.skill = {
        name: "Support: Encourage",
        type: "buff",
        buff: { dmgPct: 0.15, turns: 2 },
        energyGain: 30,
        spCost: 1
      };
      base.ultimate = {
        name: "Support: Crescendo",
        type: "buff",
        buff: { dmgPct: 0.25, spd: 6, turns: 2 },
        energyCost: 100
      };
    } else if (role === "debuff") {
      base.skill = {
        name: "Support: Hex",
        multiplier: 0.9,
        targets: 1,
        energyGain: 30,
        spCost: 1,
        toughnessDamage: 20,
        dot: { type: "Exposed", multiplier: 0.6, turns: 2, element: character.element }
      };
      base.ultimate = {
        name: "Support: Curse",
        multiplier: 1.4,
        targets: "all",
        energyCost: 100,
        toughnessDamage: 20,
        dot: { type: "Exposed", multiplier: 0.6, turns: 2, element: character.element }
      };
    } else if (role === "shield") {
      base.skill = {
        name: "Support: Barrier",
        type: "shield",
        shieldPct: 0.18,
        energyGain: 30,
        spCost: 1
      };
    }

    return base;
  }

  function getCharacter(id) {
    if (!DATA) {
      throw new Error("CW_CHARACTERS is not loaded. Load characters.js before combat.js.");
    }
    var character = DATA.byId(id);
    if (!character) {
      throw new Error("Unknown character: " + id);
    }
    if (!character.combat) {
      character.combat = synthesizeCombat(character);
    }
    return character;
  }

  function kitFor(character, position) {
    var combat = character.combat;
    if (combat && (combat.on || combat.off)) {
      return position === "off" ? (combat.off || combat.on) : (combat.on || combat.off);
    }
    return combat;
  }

  function getEnemyTemplate(id) {
    var template = DATASET && DATASET.enemies ? DATASET.enemies[id] : null;
    if (!template) {
      template = GENERIC_ENEMIES[id];
    }
    if (!template) {
      throw new Error("Unknown generic enemy: " + id);
    }
    return template;
  }

  function applyBondEffects(battle, bonds) {
    bonds.forEach(function (entry) {
      var id = typeof entry === "string" ? entry : entry.id;
      var level = typeof entry === "string" ? 1 : (entry.level || 1);
      var def = DATASET && DATASET.bondById ? DATASET.bondById(id) : null;
      if (!def || !def.implemented || !def.combat) {
        return;
      }
      battle.bondLevels[id] = level;
      var combat = def.combat;
      if (combat.spdPctPerLevel) {
        battle.bondMods.spdPct += combat.spdPctPerLevel * level;
      }
      if (combat.startEnergyPerLevel) {
        battle.bondMods.startEnergy += combat.startEnergyPerLevel * level;
      }
      if (combat.energyGainPctPerLevel) {
        battle.bondMods.energyGainPct += combat.energyGainPctPerLevel * level;
      }
      if (combat.dotDmgPctPerLevel) {
        battle.bondMods.dotDmgPct += combat.dotDmgPctPerLevel * level;
      }
      if (combat.breakEffectPerLevel) {
        battle.bondMods.breakEffect += combat.breakEffectPerLevel * level;
      }
      if (combat.superBreakMaxHpPctPerLevel) {
        battle.bondMods.superBreakMaxHpPct += combat.superBreakMaxHpPctPerLevel * level;
      }
      if (combat.healPctPerLevel) {
        battle.bondMods.healPct += combat.healPctPerLevel * level;
      }
      if (combat.shieldPctPerLevel) {
        battle.bondMods.shieldPct += combat.shieldPctPerLevel * level;
      }
      if (combat.followUpDmgPctPerLevel) {
        battle.bondMods.followUpDmgPct += combat.followUpDmgPctPerLevel * level;
      }
      if (combat.enemyDmgTakenPctByLevel) {
        var vulnerabilityIndex = Math.min(level,
          combat.enemyDmgTakenPctByLevel.length) - 1;
        battle.bondMods.enemyDmgTakenPct +=
          combat.enemyDmgTakenPctByLevel[vulnerabilityIndex] || 0;
      }
      if (combat.teamSpdPctByLevel) {
        var teamSpdIndex = Math.min(level, combat.teamSpdPctByLevel.length) - 1;
        battle.bondMods.spdPct += combat.teamSpdPctByLevel[teamSpdIndex] || 0;
      }
      if (combat.teamDmgPctByLevel) {
        var teamDmgIndex = Math.min(level, combat.teamDmgPctByLevel.length) - 1;
        battle.bondMods.dmgPct += combat.teamDmgPctByLevel[teamDmgIndex] || 0;
      }
      if (combat.maxSpByLevel) {
        var maxSpIndex = Math.min(level, combat.maxSpByLevel.length) - 1;
        battle.bondMods.maxSp += combat.maxSpByLevel[maxSpIndex] || 0;
      }
    });
  }

  var EQUIPMENT_HOOKS = {
    weapon_master: {
      battleStart: function (ctx) {
        ctx.battle.getLiving("player").forEach(function (ally) {
          ctx.battle.applyStatus(ally, {
            id: "equip_weapon_master",
            name: "Weapon Master",
            kind: "buff",
            stacks: 1,
            maxStacks: 10,
            turns: null,
            sourceUid: ctx.self.uid,
            data: { dmgPct: 0.25 }
          });
        });
      }
    },
    hard_armor: {
      battleStart: function (ctx) {
        ctx.battle.getLiving("player").forEach(function (ally) {
          ctx.battle.applyStatus(ally, {
            id: "equip_hard_armor",
            name: "Hard Armor",
            kind: "buff",
            stacks: 1,
            maxStacks: 10,
            turns: null,
            sourceUid: ctx.self.uid,
            data: { dmgReduction: 0.18 }
          });
        });
      }
    },
    flash_grenade: {
      battleStart: function (ctx) {
        ctx.battle.getLiving("enemy").forEach(function (enemy) {
          ctx.battle.applyStatus(enemy, {
            id: "equip_flash_grenade",
            name: "Flash Grenade",
            kind: "debuff",
            stacks: 1,
            maxStacks: 10,
            turns: null,
            sourceUid: ctx.self.uid,
            data: { dmgPct: -0.20 }
          });
        });
      }
    },
    cover_gun: {
      battleStart: function (ctx) {
        ctx.battle.getFrontlinePlayers().forEach(function (ally) {
          ctx.battle.addShield(ally, ally.maxHp * 0.30);
        });
      }
    },
    firestorm: {
      afterHit: function (ctx) {
        if (ctx.attacker && ctx.attacker.uid === ctx.self.uid) {
          ctx.battle.applyStatus(ctx.self, {
            id: "equip_firestorm",
            name: "Firestorm Tide",
            kind: "buff",
            stacks: 1,
            maxStacks: 20,
            turns: null,
            sourceUid: ctx.self.uid,
            data: { dmgPct: 0.05 }
          });
        }
      }
    },
    star_chaser: {
      afterHit: function (ctx) {
        if (ctx.attacker && ctx.attacker.uid === ctx.self.uid &&
            ctx.target && ctx.target.side === "enemy" && ctx.target.alive) {
          ctx.battle.applyStatus(ctx.target, {
            id: "equip_star_chaser",
            name: "Star Chaser",
            kind: "debuff",
            stacks: 1,
            maxStacks: 1,
            turns: 2,
            sourceUid: ctx.self.uid,
            data: { dmgTakenPct: 0.35 }
          });
        }
      }
    },
    anti_grav_boots: {
      turnStart: function (ctx) {
        if (ctx.unit && ctx.unit.uid === ctx.self.uid) {
          ctx.battle.applyStatus(ctx.self, {
            id: "equip_anti_grav",
            name: "Anti-Grav Boots",
            kind: "buff",
            stacks: 1,
            maxStacks: 99,
            turns: null,
            sourceUid: ctx.self.uid,
            data: { spdPct: 0.15 }
          });
        }
      }
    },
    electric_boots: {
      turnStart: function (ctx) {
        if (ctx.unit && ctx.unit.uid === ctx.self.uid) {
          ctx.battle.gainEnergy(ctx.self, Math.max(1, ctx.self.maxEnergy * 0.05));
        }
      }
    },
    cold_joke_engine: {
      afterUltimate: function (ctx) {
        if (ctx.unit && ctx.unit.uid === ctx.self.uid) {
          ctx.battle.applyStatus(ctx.self, {
            id: "equip_cold_joke",
            name: "Cold Joke Engine",
            kind: "buff",
            stacks: 1,
            maxStacks: 4,
            turns: null,
            sourceUid: ctx.self.uid,
            data: { luckyRate: 0.10 }
          });
        }
      }
    },
    confidence_injector: {
      battleStart: function (ctx) {
        ctx.battle.getLiving("player").forEach(function (ally) {
          ctx.battle.applyStatus(ally, {
            id: "equip_confidence_injector",
            name: "Confidence Injector",
            kind: "buff",
            stacks: 1,
            maxStacks: 1,
            turns: null,
            sourceUid: ctx.self.uid,
            data: { dmgReduction: 0.10 }
          });
        });
        ctx.battle.getFrontlinePlayers().forEach(function (ally) {
          ctx.battle.applyStatus(ally, {
            id: "equip_confidence_front",
            name: "Confidence Injector: Front",
            kind: "buff",
            stacks: 1,
            maxStacks: 1,
            turns: null,
            sourceUid: ctx.self.uid,
            data: { dmgPct: 0.30 }
          });
        });
      }
    },
    adaptive_exoskeleton: {
      battleStart: function (ctx) {
        ctx.battle.getFrontlinePlayers().forEach(function (ally) {
          ctx.battle.applyStatus(ally, {
            id: "equip_adaptive_front",
            name: "Adaptive Exoskeleton: Front",
            kind: "buff",
            stacks: 1,
            maxStacks: 1,
            turns: null,
            sourceUid: ctx.self.uid,
            data: { dmgReduction: 0.25 }
          });
        });
        ctx.battle.getLiving("player").forEach(function (ally) {
          if (ally.position === "off") {
            ctx.battle.applyStatus(ally, {
              id: "equip_adaptive_back",
              name: "Adaptive Exoskeleton: Back",
              kind: "buff",
              stacks: 1,
              maxStacks: 1,
              turns: null,
              sourceUid: ctx.self.uid,
              data: { dmgPct: 0.20 }
            });
          }
        });
      }
    },
    meteor_wing: {
      battleStart: function (ctx) {
        ctx.battle.getLiving("player").forEach(function (ally) {
          ctx.battle.applyStatus(ally, {
            id: "equip_meteor_wing_spd",
            name: "Meteor Wing",
            kind: "buff",
            stacks: 1,
            maxStacks: 1,
            turns: null,
            sourceUid: ctx.self.uid,
            data: { spdPct: 0.15 }
          });
        });
      },
      afterUltimate: function (ctx) {
        if (ctx.unit && ctx.unit.uid === ctx.self.uid) {
          ctx.battle.sp = clamp(ctx.battle.sp + 1, 0, ctx.battle.maxSp);
        }
      }
    },
    victory_banner: {
      battleStart: function (ctx) {
        ctx.battle.getLiving("player").forEach(function (ally) {
          ctx.battle.applyStatus(ally, {
            id: "equip_victory_banner",
            name: "Victory Banner",
            kind: "buff",
            stacks: 1,
            maxStacks: 1,
            turns: null,
            sourceUid: ctx.self.uid,
            data: { luckyRate: 0.12 }
          });
        });
      }
    },
    light_speed_propeller: {
      battleStart: function (ctx) {
        if (ctx.self.position !== "on") {
          return;
        }
        var speed = ctx.battle.getSpd(ctx.self);
        var bonus = Math.floor(speed / 10) * 0.02;
        if (bonus > 0) {
          ctx.battle.applyStatus(ctx.self, {
            id: "equip_light_speed_propeller",
            name: "Light Speed Propeller",
            kind: "buff",
            stacks: 1,
            maxStacks: 1,
            turns: null,
            sourceUid: ctx.self.uid,
            data: { dmgPct: bonus }
          });
        }
      }
    },
    boiling_fist: {
      battleStart: function (ctx) {
        if (ctx.self.maxHp > 5000) {
          var bonus = Math.floor((ctx.self.maxHp - 5000) / 1000) * 0.02;
          if (bonus > 0) {
            ctx.battle.applyStatus(ctx.self, {
              id: "equip_boiling_fist",
              name: "Boiling Fist",
              kind: "buff",
              stacks: 1,
              maxStacks: 1,
              turns: null,
              sourceUid: ctx.self.uid,
              data: { luckyRate: bonus }
            });
          }
        }
      }
    },
    evolution_manual: {
      battleStart: function (ctx) {
        var star = ctx.self.star || 1;
        ctx.battle.applyStatus(ctx.self, {
          id: "equip_evolution_manual",
          name: "Evolution Manual",
          kind: "buff",
          stacks: 1,
          maxStacks: 1,
          turns: null,
          sourceUid: ctx.self.uid,
          data: { spdPct: 0.10 * star, dmgPct: 0.10 * star }
        });
      }
    },
    kinetic_sword: {
      turnStart: function (ctx) {
        if (ctx.unit && ctx.unit.uid === ctx.self.uid) {
          ctx.self.equipKineticCount = 0;
        }
      },
      spSpent: function (ctx) {
        if ((ctx.self.equipKineticCount || 0) >= 3) {
          return;
        }
        ctx.self.equipKineticCount = (ctx.self.equipKineticCount || 0) + 1;
        ctx.battle.sp = clamp(ctx.battle.sp + 1, 0, ctx.battle.maxSp);
      }
    },
    berserk: {
      unitDefeated: function (ctx) {
        if (!ctx.killer || ctx.killer.uid !== ctx.self.uid) {
          return;
        }
        ctx.self.equipBerserkKills = (ctx.self.equipBerserkKills || 0) + 1;
        if (ctx.self.equipBerserkKills >= 5) {
          ctx.battle.applyStatus(ctx.self, {
            id: "equip_berserk",
            name: "Berserk",
            kind: "buff",
            stacks: 1,
            maxStacks: 1,
            turns: null,
            sourceUid: ctx.self.uid,
            data: { dmgPct: 0.25 }
          });
        }
      }
    },
    molecular_solvent: {
      afterHit: function (ctx) {
        if (!ctx.attacker || ctx.attacker.uid !== ctx.self.uid) {
          return;
        }
        var enemies = ctx.battle.getLiving("enemy");
        if (!enemies.length) {
          return;
        }
        var target = ctx.battle.rng.pick(enemies);
        ctx.battle.dealDirectDamage(target, Math.floor(target.maxHp * 0.03),
          "Physical", "true", ctx.self);
      }
    },
    light_shield: {
      playerDamaged: function (ctx) {
        if (!ctx.target || ctx.target.position !== "on" ||
            ctx.target.hp > ctx.target.maxHp * 0.50 ||
            ctx.target.equipLightShieldUsed) {
          return;
        }
        ctx.target.equipLightShieldUsed = true;
        ctx.battle.addShield(ctx.target, ctx.target.maxHp * 0.20);
      }
    },
    electromagnetic_catapult: {
      battleStart: function (ctx) {
        ctx.battle.advanceUnit(ctx.self, 0.50);
      }
    },
    step_bloom: {
      battleStart: function (ctx) {
        ctx.battle.getFrontlinePlayers().forEach(function (ally) {
          var increase = Math.floor(ally.maxHp * 0.70);
          ally.maxHp += increase;
          ally.hp += increase;
        });
        ctx.battle.getFrontlinePlayers().forEach(function (ally) {
          ctx.battle.applyStatus(ally, {
            id: "equip_step_bloom",
            name: "Step Bloom",
            kind: "buff",
            stacks: 1,
            maxStacks: 1,
            turns: null,
            sourceUid: ctx.self.uid,
            data: { dmgPct: 0.30 }
          });
        });
      }
    },
    chainsaw: {
      battleStart: function (ctx) {
        ctx.battle.getLiving("player").forEach(function (ally) {
          if (ally.position !== "on") {
            return;
          }
          ctx.battle.applyStatus(ally, {
            id: "equip_chainsaw",
            name: "High-frequency Chainsaw",
            kind: "buff",
            stacks: 1,
            maxStacks: 1,
            turns: null,
            sourceUid: ctx.self.uid,
            data: { luckyDmg: 0.10 }
          });
        });
      }
    },
    anti_satellite: {
      battleStart: function (ctx) {
        ctx.battle.getLiving("player").forEach(function (ally) {
          if (ally.position !== "off") {
            return;
          }
          ctx.battle.applyStatus(ally, {
            id: "equip_anti_satellite",
            name: "Anti-Satellite Sniper",
            kind: "buff",
            stacks: 1,
            maxStacks: 1,
            turns: null,
            sourceUid: ctx.self.uid,
            data: { luckyDmg: 0.10 }
          });
        });
      }
    },
    ring_of_life: {
      battleStart: function (ctx) {
        ctx.battle.getLiving("player").forEach(function (ally) {
          var increase = Math.floor(ally.maxHp * 0.15);
          ally.maxHp += increase;
          ally.hp += increase;
        });
      }
    },
    planetary_drill: {
      afterHit: function (ctx) {
        if (ctx.attacker && ctx.attacker.uid === ctx.self.uid &&
            ctx.target && ctx.target.side === "enemy" && ctx.target.alive) {
          ctx.battle.applyStatus(ctx.target, {
            id: "equip_planetary_drill",
            name: "Planetary Drill",
            kind: "debuff",
            stacks: 1,
            maxStacks: 1,
            turns: 2,
            sourceUid: ctx.self.uid,
            data: { dmgTakenPct: 0.35 }
          });
        }
      }
    },
    absolute_heat: {
      allyAction: function (ctx) {
        if (!ctx.actor || ctx.actor.side !== "player") {
          return;
        }
        ctx.battle.getLiving("player").forEach(function (ally) {
          ctx.battle.healPlayer(ally, ally.maxHp * 0.20);
        });
      }
    },
    analgesia_chip: {
      healed: function (ctx) {
        if (ctx.target && ctx.target.uid === ctx.self.uid) {
          ctx.battle.applyStatus(ctx.self, {
            id: "equip_analgesia",
            name: "Analgesia Chip",
            kind: "buff",
            stacks: 1,
            maxStacks: 1,
            turns: null,
            sourceUid: ctx.self.uid,
            data: { dmgReduction: 0.15 }
          });
        }
      },
      shielded: function (ctx) {
        if (ctx.target && ctx.target.uid === ctx.self.uid) {
          ctx.battle.applyStatus(ctx.self, {
            id: "equip_analgesia",
            name: "Analgesia Chip",
            kind: "buff",
            stacks: 1,
            maxStacks: 1,
            turns: null,
            sourceUid: ctx.self.uid,
            data: { dmgReduction: 0.15 }
          });
        }
      }
    },
    charge_sail: {
      spSpent: function (ctx) {
        if (ctx.unit && ctx.unit.uid === ctx.self.uid) {
          ctx.battle.gainEnergy(ctx.self, 2 * (ctx.amount || 1));
        }
      }
    },
    perpetual_engine: {
      battleStart: function (ctx) {
        ctx.self.energy = ctx.self.maxEnergy;
      }
    },
    eye_for_eye: {
      battleStart: function (ctx) {
        var shield = Math.floor(((ctx.self.base && ctx.self.base.def) || 0) * 3);
        ctx.battle.getFrontlinePlayers().forEach(function (ally) {
          ctx.battle.addShield(ally, shield);
        });
      },
      playerDamaged: function (ctx) {
        if (!ctx.target || ctx.target.uid !== ctx.self.uid ||
            !ctx.attacker || ctx.attacker.side !== "enemy" ||
            !ctx.attacker.alive) {
          return;
        }
        var damage = Math.floor((ctx.shieldBefore || 0) * 2.5);
        var prevented = Math.max(0, ctx.attacker.hp - 1);
        damage = Math.min(damage, prevented);
        if (damage <= 0) {
          return;
        }
        ctx.attacker.hp -= damage;
        ctx.battle.recordDamage(ctx.attacker.uid, damage, "Physical", null,
          "reflect", ctx.self);
        ctx.battle.writeLog(ctx.self.name + "'s Eye for an Eye reflects " + damage +
          " Physical DMG to " + ctx.attacker.name + ".");
      }
    }
  };

  function Battle(options) {
    options = options || {};
    this.turnLimitAV = options.turnLimitAV || 1500;
    this.infiniteEnemyHp = !!options.infiniteEnemyHp;
    this.sp = options.startSp === undefined ? 3 : options.startSp;
    this.maxSp = options.maxSp || 5;
    this.elapsedAV = 0;
    this.bonusGold = 0;
    this.allyDefeated = false;
    this.divination = options.divination || {};
    this.goldenEpicStacks = 0;
    this.goldenCipherUid = null;
    this.goldenCipherOldPatronUid = null;
    this.goldenCipherRecorded = 0;
    this.planetSuperstar = options.planetSuperstar || null;
    this.runSpdBonus = options.runSpdBonus || 0;
    this.bronyaForm = options.bronyaForm || "belobog";
    this.actionCount = 0;
    this.uidCounter = 0;
    this.status = "active";
    this.waitingForPlayer = null;
    this.log = [];
    this.damageEvents = [];
    this.damageEventId = 0;
    this.rng = createRng(options.seed || 1);
    this.players = [];
    this.enemies = [];
    this.summons = [];
    this.puppets = [];
    this.units = [];
    this.maxOnField = options.maxOnField || 4;
    this.maxOffField = options.maxOffField || 6;
    this.difficulty = options.difficulty || 1;
    this.bondLevels = {};
    this.bondDamage = {};
    this.punchline = 0;
    this.healingTally = 0;
    this.eventHandlers = {};
    this.eventDepth = 0;
    this.followUpQueue = [];
    this.drainingFollowUps = false;
    this.hitDepth = 0;
    this.bondMods = {
      spdPct: 0,
      startEnergy: 0,
      energyGainPct: 0,
      dotDmgPct: 0,
      breakEffect: 0,
      superBreakMaxHpPct: 0,
      healPct: 0,
      shieldPct: 0,
      followUpDmgPct: 0,
      enemyDmgTakenPct: 0,
      dmgPct: 0,
      maxSp: 0
    };

    applyBondEffects(this, options.bonds || []);
    this.maxSp += this.bondMods.maxSp;
    this.sp = Math.min(this.sp, this.maxSp);

    var roster = options.roster;
    if (!roster) {
      roster = (options.party || ["aglaea"]).map(function (id) {
        return { id: id, position: "on" };
      });
    }
    if (roster.length < 1 || roster.length > this.maxOnField + this.maxOffField) {
      throw new Error("Combat supports 1 to " + (this.maxOnField + this.maxOffField) + " deployed characters.");
    }

    var onIndex = 0;
    var offIndex = 0;
    for (var i = 0; i < roster.length; i++) {
      var spec = roster[i];
      if (typeof spec === "string") {
        spec = { id: spec, position: "on" };
      }
      if (spec.position === "on") {
        onIndex++;
      } else {
        offIndex++;
      }
      if (onIndex > this.maxOnField) {
        throw new Error("Too many On-Field characters (max " + this.maxOnField + ").");
      }
      if (offIndex > this.maxOffField) {
        throw new Error("Too many Off-Field characters (max " + this.maxOffField + ").");
      }
      this.players.push(this.makePlayer(spec));
    }

    this.applyPlanetSuperstarEffects();

    var spBonus = 0;
    this.players.forEach(function (player) {
      spBonus += player.maxSpBonus || 0;
    });
    this.maxSp += spBonus;
    this.sp = Math.min(this.sp, this.maxSp);

    var enemyIds = options.enemies || ["debtCollector", "debtCollector"];
    for (var j = 0; j < enemyIds.length; j++) {
      this.enemies.push(this.makeEnemy(enemyIds[j], j));
    }

    this.units = this.players.concat(this.enemies);
    if (this.bondMods.enemyDmgTakenPct > 0) {
      this.enemies.forEach(function (enemy) {
        this.applyStatus(enemy, {
          id: "bond_quantum_resonance",
          name: "Quantum Resonance",
          kind: "debuff",
          stacks: 1,
          maxStacks: 1,
          turns: null,
          data: { dmgTakenPct: this.bondMods.enemyDmgTakenPct }
        });
      }, this);
    }
    this.resetAV();
    this.writeLog("Battle start: " + this.players.map(function (u) { return u.name; }).join(", ") +
      " vs " + this.enemies.map(function (u) { return u.name; }).join(", ") + ".");
    this.emit("battleStart", {});
    this.step();
  }

  Battle.prototype.makePlayer = function (spec) {
    if (typeof spec === "string") {
      spec = { id: spec, position: "on" };
    }
    var character = getCharacter(spec.id);
    var position = spec.position === "off" ? "off" : "on";
    var kit = kitFor(character, position);
    var star = spec.star || 1;
    var starTable = DATASET && DATASET.run ? DATASET.run.starMultipliers : null;
    var starMult = starTable && starTable[star] ? starTable[star] : 1;

    var equipMods = {
      hpPct: 0,
      spdPct: 0,
      luckyRate: 0,
      initialEnergy: 0,
      dmgReduction: 0,
      breakEfficiency: 0,
      breakEffect: 0,
      luckyDmg: 0,
      shieldPct: 0,
      dmgPct: 0
    };
    var equipment = (spec.equipment || []).filter(Boolean);
    equipment.forEach(function (equipmentId) {
      var def = DATASET && DATASET.equipmentById ? DATASET.equipmentById(equipmentId) : null;
      if (!def || !def.combat) {
        return;
      }
      var combat = def.combat;
      if (combat.hpPct) {
        equipMods.hpPct += combat.hpPct;
      }
      if (combat.spdPct) {
        equipMods.spdPct += combat.spdPct;
      }
      if (combat.luckyRate) {
        equipMods.luckyRate += combat.luckyRate;
      }
      if (combat.initialEnergy) {
        equipMods.initialEnergy += combat.initialEnergy;
      }
      if (combat.dmgReduction) {
        equipMods.dmgReduction += combat.dmgReduction;
      }
      if (combat.breakEfficiency) {
        equipMods.breakEfficiency += combat.breakEfficiency;
      }
      if (combat.breakEffect) {
        equipMods.breakEffect += combat.breakEffect;
      }
      if (combat.luckyDmg) {
        equipMods.luckyDmg += combat.luckyDmg;
      }
      if (combat.shieldPct) {
        equipMods.shieldPct += combat.shieldPct;
      }
      if (position === "on" && combat.onFieldDmgPct) {
        equipMods.dmgPct += combat.onFieldDmgPct;
      }
      if (position === "off" && combat.offFieldDmgPct) {
        equipMods.dmgPct += combat.offFieldDmgPct;
      }
    });

    var bondIds = [];
    var battleRef = this;
    (spec.bonds || character.bonds).forEach(function (bondName) {
      var def = DATASET && DATASET.bonds ? DATASET.bonds.filter(function (candidate) {
        return candidate.name === bondName;
      })[0] : null;
      var bondLevel = def ? (battleRef.bondLevels[def.id] || 0) : 0;
      if (def && def.implemented && bondLevel > 0) {
        bondIds.push(def.id);
        var bondCombat = def.combat || {};
        if (bondCombat.memberDmgPctByLevel) {
          var dmgIndex = Math.min(bondLevel, bondCombat.memberDmgPctByLevel.length) - 1;
          equipMods.dmgPct += bondCombat.memberDmgPctByLevel[dmgIndex] || 0;
        }
        if (bondCombat.memberSpdPctByLevel) {
          var spdIndex = Math.min(bondLevel, bondCombat.memberSpdPctByLevel.length) - 1;
          equipMods.spdPct += bondCombat.memberSpdPctByLevel[spdIndex] || 0;
        }
        if (bondCombat.memberOffFieldDmgPctByLevel && position === "off") {
          var offIndex = Math.min(bondLevel, bondCombat.memberOffFieldDmgPctByLevel.length) - 1;
          equipMods.dmgPct += bondCombat.memberOffFieldDmgPctByLevel[offIndex] || 0;
        }
        if (bondCombat.memberShieldPctByLevel) {
          var shieldIndex = Math.min(bondLevel, bondCombat.memberShieldPctByLevel.length) - 1;
          equipMods.shieldPct += bondCombat.memberShieldPctByLevel[shieldIndex] || 0;
        }
        if (bondCombat.memberLuckyRateByLevel) {
          var luckyRateIndex = Math.min(bondLevel, bondCombat.memberLuckyRateByLevel.length) - 1;
          equipMods.luckyRate += bondCombat.memberLuckyRateByLevel[luckyRateIndex] || 0;
        }
        if (bondCombat.memberLuckyDmgByLevel) {
          var luckyDmgIndex = Math.min(bondLevel, bondCombat.memberLuckyDmgByLevel.length) - 1;
          equipMods.luckyDmg += bondCombat.memberLuckyDmgByLevel[luckyDmgIndex] || 0;
        }
        if (bondCombat.memberHpPctByLevel) {
          var hpIndex = Math.min(bondLevel, bondCombat.memberHpPctByLevel.length) - 1;
          equipMods.hpPct += bondCombat.memberHpPctByLevel[hpIndex] || 0;
        }
        if (bondCombat.memberStatsByName &&
            bondCombat.memberStatsByName[character.name]) {
          var statScale = bondCombat.memberStatScaleByLevel
            ? (bondCombat.memberStatScaleByLevel[Math.min(bondLevel,
              bondCombat.memberStatScaleByLevel.length) - 1] || 1)
            : 1;
          var memberStats = bondCombat.memberStatsByName[character.name];
          if (memberStats.onFieldDmgPct && position === "on") {
            equipMods.dmgPct += memberStats.onFieldDmgPct * statScale;
          }
          if (memberStats.offFieldDmgPct && position === "off") {
            equipMods.dmgPct += memberStats.offFieldDmgPct * statScale;
          }
          if (memberStats.spdPct) {
            equipMods.spdPct += memberStats.spdPct * statScale;
          }
          if (memberStats.luckyRate) {
            equipMods.luckyRate += memberStats.luckyRate * statScale;
          }
          if (memberStats.hpPct) {
            equipMods.hpPct += memberStats.hpPct * statScale;
          }
          if (memberStats.dmgReduction) {
            equipMods.dmgReduction += memberStats.dmgReduction * statScale;
          }
          if (memberStats.initialEnergy) {
            equipMods.initialEnergy += memberStats.initialEnergy * statScale;
          }
          if (memberStats.breakEfficiency) {
            equipMods.breakEfficiency += memberStats.breakEfficiency * statScale;
          }
        }
      }
    });

    var maxHp = Math.floor(character.stats.hp * starMult * (1 + equipMods.hpPct));
    var atk = character.stats.atk * starMult;
    var def = character.stats.def * starMult;
    var spd = character.stats.spd * starMult * (1 + equipMods.spdPct + this.bondMods.spdPct);
    var maxEnergy = kit.maxEnergy || 100;
    var startEnergy = (kit.startEnergy || 0) + equipMods.initialEnergy + this.bondMods.startEnergy;
    if (kit.talent && kit.talent.minStartEnergyPct) {
      startEnergy = Math.max(startEnergy, maxEnergy * kit.talent.minStartEnergyPct);
    }

    var onFieldCount = 0;
    var offFieldCount = 0;
    this.players.forEach(function (player) {
      if (player.position === "on") {
        onFieldCount++;
      } else {
        offFieldCount++;
      }
    });
    var slot = position === "on" ? onFieldCount + 1 : this.maxOnField + offFieldCount + 1;
    var resources = {};
    if (kit.resources) {
      Object.keys(kit.resources).forEach(function (key) {
        resources[key] = kit.resources[key];
      });
    }
    if (kit.ultimate && kit.ultimate.resource) {
      resources[kit.ultimate.resource] = 0;
    }

    return {
      uid: "p" + (++this.uidCounter),
      side: "player",
      position: position,
      slot: slot,
      characterId: character.id,
      name: character.name,
      initials: kit.initials || initialsFor(character.name),
      element: character.element,
      path: character.path,
      star: star,
      bondIds: bondIds,
      cost: character.cost,
      bonds: (spec.bonds || character.bonds).slice(),
      equipment: equipment.slice(),
      passive: !!(kit.passive),
      role: kit.role || (position === "off" ? "buffer" : "attacker"),
      base: {
        hp: maxHp,
        atk: atk,
        def: def,
        spd: spd
      },
      maxHp: maxHp,
      hp: maxHp,
      shield: 0,
      energy: clamp(startEnergy, 0, maxEnergy),
      maxEnergy: maxEnergy,
      critRate: 0.05,
      critDmg: 0.5,
      luckyRate: 0.05 + equipMods.luckyRate,
      luckyDmg: 0.5 + equipMods.luckyDmg,
      shieldPct: equipMods.shieldPct,
      dmgPct: equipMods.dmgPct + this.bondMods.dmgPct,
      dmgReduction: equipMods.dmgReduction,
      breakEfficiency: equipMods.breakEfficiency,
      breakEffect: equipMods.breakEffect,
      maxSpBonus: kit.empowerment && kit.empowerment.maxSpBonus ? kit.empowerment.maxSpBonus : 0,
      resources: resources,
      kit: kit,
      buffs: [],
      statuses: [],
      threads: 0,
      spdBuffEvents: 0,
      tiles: 0,
      tileSuits: [],
      hiddenHand: false,
      tempDmgStacks: 0,
      tempDmgPct: 0,
      tempSp: kit.empowerment && kit.empowerment.tempSp ? kit.empowerment.tempSp : 0,
      followUps: 0,
      ultimateUsed: false,
      autoUltCount: 0,
      allyAttackCount: 0,
      supremeStance: false,
      completeCombustion: false,
      summonTurns: 0,
      summonFreshAction: -1,
      revives: 0,
      damageVersion: 0,
      av: 10000 / spd,
      alive: true
    };
  };

  Battle.prototype.applyPlanetSuperstarEffects = function () {
    var preference = this.planetSuperstar;
    this.planetSuperstar = null;
    if (!this.bondLevels.planet_of_festivities) {
      return;
    }
    var candidates = this.players.filter(function (player) {
      return (player.bonds || []).indexOf("The Planet of Festivities") !== -1;
    });
    if (!candidates.length) {
      return;
    }
    var chosen = candidates.filter(function (player) {
      return player.name === preference;
    })[0];
    if (!chosen) {
      chosen = candidates.slice().sort(function (a, b) {
        return (b.cost || 0) - (a.cost || 0);
      })[0];
    }
    this.planetSuperstar = chosen.name;
    var def = DATASET && DATASET.bondById ? DATASET.bondById("planet_of_festivities") : null;
    var effects = def && def.planetSuperstarEffects
      ? def.planetSuperstarEffects[chosen.name] : null;
    if (!effects) {
      return;
    }
    var level = this.bondLevels.planet_of_festivities;
    var battle = this;
    function atLevel(key) {
      var values = effects[key];
      if (!values || !values.length) {
        return 0;
      }
      return values[Math.min(level, values.length) - 1] || 0;
    }
    function applyTeamStatus(id, name, data) {
      battle.players.forEach(function (ally) {
        battle.applyStatus(ally, {
          id: id,
          name: name,
          kind: "buff",
          stacks: 1,
          maxStacks: 1,
          turns: null,
          sourceUid: chosen.uid,
          data: data
        });
      });
    }
    if (effects.dmgPctPer5CostByLevel) {
      var fiveCosts = this.players.filter(function (ally) {
        return ally.cost === 5;
      }).length;
      applyTeamStatus("planet_black_swan", "Superstar: Black Swan",
        { dmgPct: atLevel("dmgPctPer5CostByLevel") * fiveCosts });
    }
    if (effects.luckyRateByLevel) {
      applyTeamStatus("planet_robin", "Superstar: Robin",
        { luckyRate: atLevel("luckyRateByLevel") });
    }
    if (effects.breakEffectByLevel || effects.healPctByLevel) {
      applyTeamStatus("planet_dahlia", "Superstar: The Dahlia", {
        breakEffect: atLevel("breakEffectByLevel"),
        healPct: atLevel("healPctByLevel")
      });
    }
    if (effects.startSpByLevel) {
      this.sp = clamp(this.sp + atLevel("startSpByLevel"), 0, this.maxSp);
    }
    if (effects.dmgPctByLevel) {
      applyTeamStatus("planet_sparkle", "Superstar: Sparkle",
        { dmgPct: atLevel("dmgPctByLevel") });
    }
    if (effects.firstFrontDmgPctByLevel) {
      var front = this.getFrontlinePlayers()[0];
      if (front) {
        this.applyStatus(front, {
          id: "planet_sunday_front",
          name: "Superstar: Sunday (Front)",
          kind: "buff",
          stacks: 1,
          maxStacks: 1,
          turns: null,
          sourceUid: chosen.uid,
          data: { dmgPct: atLevel("firstFrontDmgPctByLevel") }
        });
      }
      var offField = this.players.filter(function (ally) {
        return ally.position === "off";
      })[0];
      if (offField) {
        this.applyStatus(offField, {
          id: "planet_sunday_off",
          name: "Superstar: Sunday (Off)",
          kind: "buff",
          stacks: 1,
          maxStacks: 1,
          turns: null,
          sourceUid: chosen.uid,
          data: { dmgPct: atLevel("firstOffDmgPctByLevel") }
        });
      }
    }
  };

  Battle.prototype.makeEnemy = function (id, index) {
    var template = getEnemyTemplate(id);
    var infiniteHp = this.infiniteEnemyHp;
    var sameCount = this.enemies.filter(function (enemy) {
      return enemy.templateId === id;
    }).length;
    var difficulty = this.difficulty || 1;
    return {
      uid: "e" + (++this.uidCounter),
      side: "enemy",
      position: "enemy",
      name: template.name + (sameCount > 0 ? " " + (sameCount + 1) : ""),
      templateId: id,
      initials: template.initials || initialsFor(template.name),
      element: "Physical",
      base: {
        hp: infiniteHp ? Infinity : Math.floor(template.hp * difficulty),
        atk: template.atk * difficulty,
        def: template.def * difficulty,
        spd: template.spd
      },
      maxHp: infiniteHp ? Infinity : Math.floor(template.hp * difficulty),
      hp: infiniteHp ? Infinity : Math.floor(template.hp * difficulty),
      infiniteHp: infiniteHp || undefined,
      toughness: template.toughness,
      maxToughness: template.toughness,
      weakness: template.weakness.slice(),
      broken: false,
      basic: template.basic,
      skill: template.skill,
      boss: template.boss || false,
      turnCount: 0,
      critRate: 0.05,
      critDmg: 0.5,
      luckyRate: 0,
      luckyDmg: 0.5,
      buffs: [],
      statuses: [],
      dots: [],
      damageVersion: 0,
      av: 10000 / template.spd,
      alive: true
    };
  };

  Battle.prototype.resetAV = function () {
    var self = this;
    this.units.forEach(function (unit) {
      unit.av = unit.passive ? 0 : 10000 / self.getSpd(unit);
    });
  };

  Battle.prototype.writeLog = function (text) {
    this.log.push({
      av: Math.round(this.elapsedAV * 10) / 10,
      text: text
    });
  };

  /*
   * Event bus. Global listeners register through on(); units can declare
   * kit.hooks[event] handlers in characters.js. Handlers receive a context
   * object with battle, event, self (the hook owner), and the event payload.
   */
  Battle.prototype.on = function (event, handler) {
    if (typeof handler !== "function") {
      return function () {};
    }
    if (!this.eventHandlers[event]) {
      this.eventHandlers[event] = [];
    }
    this.eventHandlers[event].push(handler);
    var self = this;
    return function () {
      self.off(event, handler);
    };
  };

  Battle.prototype.off = function (event, handler) {
    if (!this.eventHandlers[event]) {
      return;
    }
    this.eventHandlers[event] = this.eventHandlers[event].filter(function (candidate) {
      return candidate !== handler;
    });
  };

  Battle.prototype.emit = function (event, payload) {
    if (this.eventDepth > 32) {
      return;
    }
    this.eventDepth++;
    try {
      var base = { battle: this, event: event };
      if (event === "unitDefeated" && payload && payload.unit &&
          payload.unit.side === "player") {
        this.allyDefeated = true;
      }
      if (payload) {
        Object.keys(payload).forEach(function (key) {
          base[key] = payload[key];
        });
      }
      var listed = (this.eventHandlers[event] || []).slice();
      for (var i = 0; i < listed.length; i++) {
        var context = {};
        Object.keys(base).forEach(function (key) {
          context[key] = base[key];
        });
        listed[i](context);
      }
      var units = this.units.slice();
      for (var j = 0; j < units.length; j++) {
        var hooks = units[j].kit && units[j].kit.hooks;
        if (hooks && typeof hooks[event] === "function") {
          var hookContext = {};
          Object.keys(base).forEach(function (key) {
            hookContext[key] = base[key];
          });
          hookContext.self = units[j];
          hooks[event].call(units[j], hookContext);
        }
        (units[j].equipment || []).forEach(function (equipmentId) {
          var equipmentSet = EQUIPMENT_HOOKS[equipmentId];
          var equipmentHook = equipmentSet && equipmentSet[event];
          if (typeof equipmentHook !== "function") {
            return;
          }
          var equipmentContext = {};
          Object.keys(base).forEach(function (key) {
            equipmentContext[key] = base[key];
          });
          equipmentContext.self = units[j];
          equipmentHook.call(units[j], equipmentContext);
        });
      }
    } finally {
      this.eventDepth--;
    }
  };

  /*
   * Generic statuses for kits that need stacks, marks, timers or custom state.
   * A status is data first; hooks decide what its stacks do.
   */
  Battle.prototype.applyStatus = function (target, spec) {
    if (!target || !target.alive || !spec) {
      return null;
    }
    var id = spec.id || spec.name;
    if (!id) {
      return null;
    }
    target.statuses = target.statuses || [];
    var maxStacks = spec.maxStacks || 1;
    var addStacks = spec.stacks || 1;
    var existing = null;
    for (var i = 0; i < target.statuses.length; i++) {
      if (target.statuses[i].id === id) {
        existing = target.statuses[i];
        break;
      }
    }
    if (existing) {
      existing.stacks = Math.min(existing.maxStacks || maxStacks, (existing.stacks || 1) + addStacks);
      if (spec.turns !== undefined) {
        existing.turns = spec.turns;
      }
      if (spec.data) {
        existing.data = spec.data;
      }
      if (spec.sourceUid) {
        existing.sourceUid = spec.sourceUid;
      }
    } else {
      existing = {
        id: id,
        name: spec.name || id,
        kind: spec.kind || "effect",
        stacks: Math.min(maxStacks, addStacks),
        maxStacks: maxStacks,
        turns: spec.turns === undefined ? null : spec.turns,
        sourceUid: spec.sourceUid || null,
        data: spec.data || {}
      };
      target.statuses.push(existing);
    }
    this.emit("statusApplied", { target: target, status: existing, sourceUid: spec.sourceUid || null });
    return existing;
  };

  Battle.prototype.getStatus = function (target, id) {
    if (!target || !target.statuses) {
      return null;
    }
    for (var i = 0; i < target.statuses.length; i++) {
      if (target.statuses[i].id === id) {
        return target.statuses[i];
      }
    }
    return null;
  };

  Battle.prototype.hasStatus = function (target, id) {
    return !!this.getStatus(target, id);
  };

  Battle.prototype.removeStatus = function (target, id) {
    if (!target || !target.statuses) {
      return false;
    }
    var removed = this.getStatus(target, id);
    if (!removed) {
      return false;
    }
    target.statuses = target.statuses.filter(function (status) {
      return status.id !== id;
    });
    this.emit("statusExpired", { target: target, status: removed });
    return true;
  };

  Battle.prototype.drawTiles = function (unit, count, forcedSuit) {
    unit.tileSuits = unit.tileSuits || [];
    for (var i = 0; i < count; i++) {
      if (unit.tileSuits.length >= 4) {
        break;
      }
      var suit = forcedSuit === undefined ? Math.floor(this.rng.next() * 3) : forcedSuit;
      unit.tileSuits.push(suit);
    }
    unit.tiles = unit.tileSuits.length;
  };

  Battle.prototype.clearTiles = function (unit) {
    unit.tileSuits = [];
    unit.tiles = 0;
  };

  Battle.prototype.discardLeastTile = function (unit) {
    var suits = unit.tileSuits || [];
    if (!suits.length) {
      return false;
    }
    var counts = [0, 0, 0];
    suits.forEach(function (suit) {
      counts[suit] = (counts[suit] || 0) + 1;
    });
    var least = 0;
    for (var i = 1; i < counts.length; i++) {
      if (counts[i] < counts[least]) {
        least = i;
      }
    }
    var index = suits.indexOf(least);
    if (index !== -1) {
      suits.splice(index, 1);
    }
    unit.tiles = suits.length;
    return true;
  };

  Battle.prototype.tickStatuses = function (unit) {
    if (!unit || !unit.statuses || !unit.statuses.length) {
      return;
    }
    var self = this;
    var expired = [];
    unit.statuses.forEach(function (status) {
      if (status.turns !== null && status.turns !== undefined) {
        status.turns--;
        if (status.turns <= 0) {
          expired.push(status);
        }
      }
    });
    if (!expired.length) {
      return;
    }
    unit.statuses = unit.statuses.filter(function (status) {
      return expired.indexOf(status) === -1;
    });
    expired.forEach(function (status) {
      self.emit("statusExpired", { target: unit, status: status });
    });
  };

  Battle.prototype.getLiving = function (side) {
    var list = side === "player" ? this.players : this.enemies;
    return list.filter(function (unit) {
      return unit.alive;
    });
  };

  Battle.prototype.getDistinctWeaknesses = function (target) {
    var seen = {};
    var list = [];
    function add(element) {
      if (element && !seen[element]) {
        seen[element] = true;
        list.push(element);
      }
    }
    (target.weakness || []).forEach(add);
    (target.statuses || []).forEach(function (status) {
      if (status.kind === "weakness" && status.data && status.data.element) {
        add(status.data.element);
      }
    });
    return list;
  };

  Battle.prototype.getCritDmg = function (unit) {
    return (unit.critDmg || 0) + sumBuff(unit, "critDmg") +
      sumStatusData(unit, "critDmg");
  };

  Battle.prototype.getSummonsFor = function (unit) {
    if (!unit) {
      return [];
    }
    return this.summons.filter(function (summon) {
      return summon.alive &&
        (summon.ownerUid === unit.uid || summon.hostUid === unit.uid);
    });
  };

  Battle.prototype.getFirstOffFieldPlayer = function () {
    return this.players.filter(function (player) {
      return player.alive && player.position === "off";
    }).sort(function (a, b) {
      return (a.slot || 0) - (b.slot || 0);
    })[0] || null;
  };

  Battle.prototype.pickSundayAlly = function (sunday) {
    var self = this;
    var front = this.getFrontlinePlayers().filter(function (player) {
      return !player.passive;
    });
    if (!front.length) {
      front = this.getFrontlinePlayers();
    }
    if (!front.length) {
      return null;
    }
    var nonHarmony = front.filter(function (player) {
      return player.path !== "Harmony";
    });
    var candidates = nonHarmony.length ? nonHarmony : front;
    candidates.sort(function (a, b) {
      var aSummons = self.getSummonsFor(a).length ? 1 : 0;
      var bSummons = self.getSummonsFor(b).length ? 1 : 0;
      if (aSummons !== bSummons) {
        return bSummons - aSummons;
      }
      return self.getAtk(b) - self.getAtk(a);
    });
    return candidates[0] || null;
  };

  Battle.prototype.sharesBond = function (a, b) {
    if (!a || !b || !a.bonds || !b.bonds) {
      return false;
    }
    return a.bonds.some(function (bond) {
      return b.bonds.indexOf(bond) !== -1;
    });
  };

  Battle.prototype.startRobinConcerto = function (owner, skill) {
    if (!owner || !owner.alive || owner.robinConcerto) {
      return;
    }
    owner.robinConcerto = true;
    owner.passive = true;
    this.applyStatus(owner, {
      id: "robin_concerto",
      name: "Concerto",
      kind: "buff",
      stacks: 1,
      maxStacks: 1,
      turns: null,
      sourceUid: owner.uid,
      data: {}
    });
    var atkValue = this.getAtk(owner) *
      byStar(skill.atkPctByStar, owner.star, 0) +
      byStar(skill.atkFlatByStar, owner.star, 0);
    this.getLiving("player").forEach(function (ally) {
      var doubled = ally.uid !== owner.uid && this.sharesBond(owner, ally);
      this.applyStatus(ally, {
        id: "robin_concerto_buff",
        name: "Concerto",
        kind: "buff",
        stacks: 1,
        maxStacks: 1,
        turns: null,
        sourceUid: owner.uid,
        data: { atkFlat: atkValue * (doubled ? 2 : 1) }
      });
    }, this);
    var countdown = this.units.filter(function (unit) {
      return unit.isCountdown && unit.countdownOwnerUid === owner.uid &&
        unit.countdownKind === "robinConcerto";
    })[0];
    var speed = skill.countdownSpd || 200;
    if (!countdown) {
      countdown = {
        uid: "c" + (++this.uidCounter),
        side: "countdown",
        name: "Concerto",
        initials: "CO",
        element: "Physical",
        color: "#ffd75e",
        base: { hp: 1, atk: 0, def: 0, spd: speed },
        maxHp: 1,
        hp: 1,
        spd: speed,
        av: 10000 / speed,
        alive: true,
        isCountdown: true,
        countdownKind: "robinConcerto",
        countdownOwnerUid: owner.uid,
        kit: { talent: {}, empowerment: null },
        buffs: [],
        statuses: []
      };
      this.units.push(countdown);
    } else {
      countdown.alive = true;
      countdown.av = 10000 / speed;
    }
    this.getFrontlinePlayers().forEach(function (ally) {
      this.grantExtraTurn(ally);
    }, this);
    this.writeLog(owner.name + " enters Concerto.");
  };

  Battle.prototype.endRobinConcerto = function (owner) {
    if (!owner || !owner.robinConcerto) {
      return;
    }
    owner.robinConcerto = false;
    owner.passive = false;
    this.removeStatus(owner, "robin_concerto");
    this.players.forEach(function (player) {
      this.removeStatus(player, "robin_concerto_buff");
    }, this);
    this.units = this.units.filter(function (unit) {
      return !(unit.isCountdown && unit.countdownOwnerUid === owner.uid &&
        unit.countdownKind === "robinConcerto");
    });
    owner.av = 0;
    this.grantExtraTurn(owner);
    this.writeLog(owner.name + " exits Concerto and acts.");
  };

  Battle.prototype.robinBeatHits = function (unit) {
    if (!unit || !unit.alive || !unit.robinConcerto) {
      return;
    }
    var oldCritRate = unit.critRate;
    var oldCritDmg = unit.critDmg;
    unit.critRate = 1;
    unit.critDmg = byStar(unit.kit.skill.beatCritDmgByStar, unit.star, 0.5);
    try {
      for (var i = 0; i < 2; i++) {
        var living = this.getLiving("enemy");
        if (!living.length) {
          break;
        }
        var target = this.rng.pick(living);
        this.hitEnemy(unit, target,
          byStar(unit.kit.skill.beatMultByStar, unit.star, 1.2), 0, false);
      }
    } finally {
      unit.critRate = oldCritRate;
      unit.critDmg = oldCritDmg;
    }
  };

  Battle.prototype.getBoothillStandoff = function (unit) {
    if (!unit || !unit.boothillStandoffUid) {
      return null;
    }
    var target = this.enemies.filter(function (enemy) {
      return enemy.uid === unit.boothillStandoffUid && enemy.alive;
    })[0];
    if (!target || !this.hasStatus(target, "boothill_standoff")) {
      return null;
    }
    return target;
  };

  Battle.prototype.clearBoothillStandoff = function (unit) {
    if (!unit || !unit.boothillStandoffUid) {
      return;
    }
    var target = this.enemies.filter(function (enemy) {
      return enemy.uid === unit.boothillStandoffUid;
    })[0];
    if (target) {
      this.removeStatus(target, "boothill_standoff");
    }
    unit.boothillStandoffUid = null;
    unit.boothillStandoffTurns = 0;
  };

  Battle.prototype.gainBoothillAdvantagePocket = function (unit) {
    if (!unit || !unit.alive) {
      return;
    }
    unit.boothillAdvantagePockets = Math.min(
      (unit.kit.talent && unit.kit.talent.advantagePocketMax) || 3,
      (unit.boothillAdvantagePockets || 0) + 1);
  };

  Battle.prototype.useBoothillSkill = function (unit, skill, target, spCost, freeSkill) {
    if (!target || target.side !== "enemy" || !target.alive) {
      return;
    }
    this.sp = clamp(this.sp - spCost, 0, this.maxSp);
    if (!freeSkill) {
      this.gainEnergy(unit, skill.energyGain || 0);
    }
    this.clearBoothillStandoff(unit);
    unit.boothillStandoffUid = target.uid;
    unit.boothillStandoffTurns = skill.standoffTurns || 2;
    this.applyStatus(target, {
      id: "boothill_standoff",
      name: "Standoff",
      kind: "debuff",
      stacks: 1,
      maxStacks: 1,
      turns: null,
      sourceUid: unit.uid,
      data: { dmgTakenPct: skill.standoffDmgTakenPct || 0.30 }
    });
    this.writeLog(unit.name + " enters Standoff with " + target.name + ".");
  };

  Battle.prototype.applyBoothillBreakDamage = function (unit) {
    var talent = unit.kit.talent;
    var stacks = clamp(unit.boothillAdvantagePockets || 1, 1, 3);
    var factors = talent.breakDamagePctByStack || [0.61, 1.05, 1.48];
    var factor = factors[stacks - 1] || factors[0];
    var breakEffect = (unit.breakEffect || 0) + this.bondMods.breakEffect +
      sumBuff(unit, "breakEffect");
    var broken = this.getLiving("enemy").filter(function (enemy) {
      return enemy.broken;
    });
    broken.forEach(function (enemy) {
      var baseDamage = isFinite(enemy.maxHp)
        ? Math.floor(enemy.maxHp * 0.10 * (1 + breakEffect))
        : 0;
      var damage = Math.floor(baseDamage * factor);
      if (damage > 0) {
        enemy.hp = Math.max(0, enemy.hp - damage);
        this.recordDamage(enemy.uid, damage, "Physical", unit, "break", unit);
        this.recordBondDamage(unit, damage);
        this.writeLog("Five Beans in the Wheel deals " + damage +
          " Physical Break DMG to " + enemy.name + ".");
      }
    }, this);
  };

  Battle.prototype.useBoothillBasic = function (unit, basic, target) {
    var standoff = this.getBoothillStandoff(unit);
    if (!standoff) {
      if (!target || target.side !== "enemy" || !target.alive) {
        return;
      }
      this.sp = clamp(this.sp + (basic.spGain || 1), 0, this.maxSp);
      this.gainEnergy(unit, basic.energyGain || 20);
      this.writeLog(unit.name + " uses " + (basic.normalName || basic.name) + ".");
      this.hitEnemy(unit, target,
        byStar(basic.normalMultiplierByStar, unit.star,
          basic.normalMultiplier || 1.10),
        basic.toughnessDamage || 30, false);
      return;
    }
    target = standoff;
    this.gainEnergy(unit, basic.energyGain || 20);
    this.writeLog(unit.name + " uses " + basic.name + ".");
    this.applyStatus(target, {
      id: "weakness_physical",
      name: "Physical Weakness",
      kind: "weakness",
      stacks: 1,
      maxStacks: 1,
      turns: basic.weaknessTurns || 2,
      sourceUid: unit.uid,
      data: { element: "Physical" }
    });
    var stacks = clamp(unit.boothillAdvantagePockets || 1, 1, 3);
    var baseToughness = (basic.toughnessDamage || 30) *
      (1 + stacks * (basic.toughnessPerPocket || 0.50));
    var baseMultiplier = byStar(basic.multiplierByStar, unit.star,
      basic.multiplier || 2.64);
    this.hitEnemy(unit, target, baseMultiplier, baseToughness, false);
    var extraCount = byStar(basic.extraHitCountByStar, unit.star, 2);
    var extraRatio = byStar(basic.extraHitRatioByStar, unit.star, 0.60);
    var hitUids = [target.uid];
    for (var i = 0; i < extraCount; i++) {
      var living = this.getLiving("enemy");
      var unhit = living.filter(function (enemy) {
        return hitUids.indexOf(enemy.uid) === -1;
      });
      var pool = unhit.length ? unhit : living;
      if (!pool.length) {
        break;
      }
      var extraTarget = this.rng.pick(pool);
      hitUids.push(extraTarget.uid);
      this.hitEnemy(unit, extraTarget, baseMultiplier * extraRatio,
        baseToughness * extraRatio, false);
    }
    if (target.broken) {
      this.applyBoothillBreakDamage(unit);
    }
  };

  Battle.prototype.useBoothillUltimate = function (unit, ultimate, target) {
    if (!target || !target.alive) {
      target = this.getBoothillStandoff(unit) ||
        this.getLiving("enemy")[0];
    }
    if (!target) {
      return;
    }
    this.applyStatus(target, {
      id: "weakness_physical",
      name: "Physical Weakness",
      kind: "weakness",
      stacks: 1,
      maxStacks: 1,
      turns: ultimate.weaknessTurns || 2,
      sourceUid: unit.uid,
      data: { element: "Physical" }
    });
    var multiplier = byStar(ultimate.multiplierByStar, unit.star,
      ultimate.multiplier || 4.0);
    var toughness = (ultimate.toughnessDamage || 30) +
      byStar(ultimate.extraToughnessByStar, unit.star, 20);
    this.hitEnemy(unit, target, multiplier, toughness, false);
    if (target.alive) {
      target.av += (10000 / this.getSpd(target)) *
        (ultimate.delayPct || 0.40);
      this.writeLog(target.name + "'s action is delayed by " +
        Math.round((ultimate.delayPct || 0.40) * 100) + "%.");
    }
    this.gainEnergy(unit, ultimate.energyGain || 5);
  };

  Battle.prototype.getEvernightNight = function (owner) {
    if (!owner) {
      return null;
    }
    return this.summons.filter(function (summon) {
      return summon.ownerUid === owner.uid && summon.alive &&
        summon.characterId === "night";
    })[0] || null;
  };

  Battle.prototype.healEvernightPair = function (owner, pct) {
    var night = this.getEvernightNight(owner);
    if (owner && owner.alive) {
      this.healPlayer(owner, owner.maxHp * pct);
    }
    if (night && night.alive) {
      this.healPlayer(night, night.maxHp * pct);
    }
  };

  Battle.prototype.addEvernightMemory = function (owner, amount) {
    if (!owner || !owner.alive) {
      return;
    }
    owner.evernightMemory = (owner.evernightMemory || 0) + amount;
    var night = this.getEvernightNight(owner);
    var threshold = (owner.kit.talent && owner.kit.talent.memoryThreshold) || 16;
    if (owner.evernightMemory >= threshold && night && !night.evernightUltReady) {
      night.evernightUltReady = true;
      this.grantExtraTurn(night);
      this.writeLog(night.name + " is ready to cast Dream, Loss, Like Dew.");
    }
  };

  Battle.prototype.useEvernightUltimate = function (night, owner) {
    var talent = owner.kit.talent;
    var memory = owner.evernightMemory || 0;
    this.writeLog(night.name + " uses Dream, Loss, Like Dew.");
    var enemies = this.getLiving("enemy");
    if (enemies.length && memory > 0) {
      var mainTarget = enemies[0];
      var mainPct = byStar(talent.ultMainPctByStar, owner.star, 0.24);
      var otherPct = byStar(talent.ultOtherPctByStar, owner.star, 0.12);
      this.hitEnemy(night, mainTarget, mainPct * memory, 0, false);
      enemies.forEach(function (enemy) {
        if (enemy.uid !== mainTarget.uid && enemy.alive) {
          this.hitEnemy(night, enemy, otherPct * memory, 0, false);
        }
      }, this);
    }
    owner.evernightMemory = 0;
    night.evernightUltReady = false;
    owner.evernightDark = true;
    owner.hp = 1;
    night.hp = 1;
    var selfDmg = byStar(talent.darkSelfDmgByStar, owner.star, 0.60);
    var enemyTaken = byStar(talent.darkEnemyDmgTakenByStar, owner.star, 0.30);
    this.applyStatus(owner, {
      id: "evernight_dark_self",
      name: "Darkest Night",
      kind: "buff",
      stacks: 1,
      maxStacks: 1,
      turns: null,
      sourceUid: owner.uid,
      data: { dmgPct: selfDmg }
    });
    this.applyStatus(night, {
      id: "evernight_dark_self",
      name: "Darkest Night",
      kind: "buff",
      stacks: 1,
      maxStacks: 1,
      turns: null,
      sourceUid: owner.uid,
      data: { dmgPct: selfDmg }
    });
    this.getLiving("enemy").forEach(function (enemy) {
      this.applyStatus(enemy, {
        id: "evernight_dark_enemy",
        name: "Darkest Night",
        kind: "debuff",
        stacks: 1,
        maxStacks: 1,
        turns: null,
        sourceUid: owner.uid,
        data: { dmgTakenPct: enemyTaken }
      });
    }, this);
    this.writeLog(owner.name + " enters Darkest Night.");
  };

  Battle.prototype.useEvernightNightTurn = function (night, owner) {
    var talent = owner.kit.talent;
    var memory = owner.evernightMemory || 0;
    var threshold = talent.memoryThreshold || 16;
    if (night.evernightUltReady || memory >= threshold) {
      this.useEvernightUltimate(night, owner);
      return;
    }
    var enemies = this.getLiving("enemy");
    if (!enemies.length) {
      return;
    }
    this.writeLog(night.name + " uses Chasing Memories, Fluttering Like Rain.");
    var target = this.rng.pick(enemies);
    var basePct = byStar(talent.nightBasePctByStar, owner.star, 1.0);
    var extraPct = byStar(talent.nightExtraPctByStar, owner.star, 0.20);
    this.hitEnemy(night, target, basePct, 20, false);
    var extraHits = Math.floor(memory / 4);
    for (var i = 0; i < extraHits; i++) {
      if (!target.alive) {
        var living = this.getLiving("enemy");
        if (!living.length) {
          break;
        }
        target = living[0];
      }
      this.hitEnemy(night, target, extraPct, 0, false);
    }
    this.healEvernightPair(owner, talent.nightTurnHealPct || 0.50);
    this.addEvernightMemory(owner, talent.memoryPerNightTurn || 8);
  };

  Battle.prototype.detonateHysilensEchoes = function (target, source, action) {
    if (!target || target.side !== "enemy" || !target.alive) {
      return;
    }
    if (target.hysilensDetonateAction === action) {
      return;
    }
    var dots = target.dots || [];
    var echoes = dots.filter(function (dot) {
      return dot.type === "Deep Sea Echo";
    });
    if (!echoes.length) {
      return;
    }
    target.hysilensDetonateAction = action;
    var totalEcho = 0;
    echoes.forEach(function (dot) {
      totalEcho += dot.damage;
    });
    var echoDamage = Math.floor(totalEcho * 0.40);
    var adjacent = this.getLiving("enemy").filter(function (enemy) {
      return enemy.uid !== target.uid;
    })[0];
    [target, adjacent].forEach(function (enemy) {
      if (!enemy || !enemy.alive || echoDamage <= 0) {
        return;
      }
      enemy.hp = Math.max(0, enemy.hp - echoDamage);
      this.recordDamage(enemy.uid, echoDamage, "Physical", source, "dot", source);
      this.writeLog("Deep Sea Echo detonates for " + echoDamage +
        " Physical DMG on " + enemy.name + ".");
    }, this);
    var otherDots = dots.filter(function (dot) {
      return dot.type !== "Deep Sea Echo";
    });
    if (otherDots.length) {
      var chosen = this.rng.pick(otherDots);
      var otherPct = byStar(source.kit.talent.echoOtherDotPctByStar,
        source.star, 0.80);
      var otherDamage = Math.floor(chosen.damage * otherPct);
      if (otherDamage > 0) {
        target.hp = Math.max(0, target.hp - otherDamage);
        this.recordDamage(target.uid, otherDamage, chosen.element,
          source, "dot", source);
        this.writeLog("Deep Sea Echo detonates a " + chosen.type +
          " for " + otherDamage + " DMG.");
      }
    }
  };

  Battle.prototype.dealDirectDamage = function (target, amount, element, kind, source) {
    if (!target || !target.alive || !(amount > 0)) {
      return;
    }
    target.hp = Math.max(0, target.hp - amount);
    this.recordDamage(target.uid, amount, element, null, kind || "dot", source);
    if (!target.infiniteHp && target.hp === 0) {
      target.alive = false;
      this.writeLog(target.name + " is defeated.");
      this.emit("unitDefeated", { unit: target, killer: source });
    }
  };

  Battle.prototype.applyHysilensBaseDot = function (unit, target) {
    if (!unit || !target || !target.alive) {
      return;
    }
    var talent = unit.kit.talent;
    var existing = (target.dots || []).map(function (dot) {
      return dot.type;
    });
    var types = ["Wind Shear", "Bleed", "Burn", "Shock"];
    var candidates = types.filter(function (type) {
      return existing.indexOf(type) === -1;
    });
    if (!candidates.length) {
      candidates = types;
    }
    var type = this.rng.pick(candidates);
    var element = type === "Wind Shear" ? "Wind" :
      (type === "Bleed" ? "Physical" : (type === "Burn" ? "Fire" : "Lightning"));
    var atk = Math.max(1, this.getAtk(unit));
    var multiplier = talent.baseDotAtkPct || 0.25;
    if (type === "Bleed") {
      var cap = talent.baseBleedAtkCapPct || 0.25;
      if (isFinite(target.maxHp)) {
        multiplier = Math.min(cap,
          (target.maxHp * (talent.baseBleedMaxHpPct || 0.20)) / atk);
      } else {
        multiplier = cap;
      }
    }
    this.applyDot(target, {
      type: type,
      multiplier: multiplier,
      turns: talent.baseDotTurns || 2,
      element: element
    }, unit);
  };

  Battle.prototype.triggerHysilensZoneDot = function (unit, target, action) {
    if (!unit || !target || !target.alive || target.side !== "enemy" ||
        !this.hasStatus(target, "hysilens_zone") ||
        !(target.dots && target.dots.length)) {
      return false;
    }
    var talent = unit.kit.talent;
    if ((unit.hysilensZoneTriggers || 0) >= (talent.zoneDotMax || 8)) {
      return false;
    }
    if (action !== null && action !== undefined &&
        target.hysilensZoneTriggerAction === action) {
      return false;
    }
    if (action !== null && action !== undefined) {
      target.hysilensZoneTriggerAction = action;
    }
    unit.hysilensZoneTriggers = (unit.hysilensZoneTriggers || 0) + 1;
    var damage = Math.floor(this.getAtk(unit) *
      (talent.zoneDotAtkPct || 0.80) * (1 + this.bondMods.dotDmgPct));
    this.writeLog(unit.name + " triggers the Deep Sea Zone DoT for " +
      damage + " Physical DMG on " + target.name + ".");
    this.dealDirectDamage(target, damage, "Physical", "dot", unit);
    return true;
  };

  Battle.prototype.useHysilensSkill = function (unit, skill, spCost, freeSkill) {
    this.sp = clamp(this.sp - spCost, 0, this.maxSp);
    if (!freeSkill) {
      this.gainEnergy(unit, skill.energyGain || 30);
    }
    this.writeLog(unit.name + " uses " + skill.name + ".");
    var enemies = this.getLiving("enemy");
    var multiplier = byStar(skill.multiplierByStar, unit.star,
      skill.multiplier || 1.4);
    enemies.forEach(function (enemy) {
      this.hitEnemy(unit, enemy, multiplier, 20, false);
    }, this);
    enemies.forEach(function (enemy) {
      if (enemy.alive) {
        this.applyStatus(enemy, {
          id: "hysilens_vulnerable",
          name: "Deep Sea Resonance",
          kind: "debuff",
          stacks: 1,
          maxStacks: 1,
          turns: skill.debuffTurns || 3,
          sourceUid: unit.uid,
          data: { dmgTakenPct: skill.dmgTakenPct || 0.20 }
        });
      }
    }, this);
  };

  Battle.prototype.useHysilensUltimate = function (unit, ultimate) {
    var enemies = this.getLiving("enemy");
    unit.hysilensZoneTriggers = 0;
    enemies.forEach(function (enemy) {
      this.applyStatus(enemy, {
        id: "hysilens_zone",
        name: "Deep Sea Zone",
        kind: "debuff",
        stacks: 1,
        maxStacks: 1,
        turns: ultimate.zoneTurns || 3,
        sourceUid: unit.uid,
        data: {
          atkPct: -(ultimate.atkDownPct || 0.15),
          defReduction: ultimate.defDownPct || 0.25
        }
      });
    }, this);
    var detonate = ultimate.detonatePct || 1.5;
    enemies.forEach(function (enemy) {
      if (!enemy.alive) {
        return;
      }
      var total = 0;
      (enemy.dots || []).forEach(function (dot) {
        total += dot.damage;
      });
      if (total > 0) {
        var detonateDamage = Math.floor(total * detonate);
        this.writeLog(unit.name + " detonates all DoTs on " + enemy.name +
          " for " + detonateDamage + " DMG.");
        this.dealDirectDamage(enemy, detonateDamage, "Physical", "dot", unit);
      }
    }, this);
    var multiplier = byStar(ultimate.multiplierByStar, unit.star,
      ultimate.multiplier || 2.0);
    enemies.forEach(function (enemy) {
      if (enemy.alive) {
        this.hitEnemy(unit, enemy, multiplier, 20, false);
      }
    }, this);
    this.sp = clamp(this.sp + (ultimate.spGain || 1), 0, this.maxSp);
    this.gainEnergy(unit, ultimate.energyGain || 5);
  };

  Battle.prototype.triggerHertaPuppets = function (unit) {
    var talent = unit.kit.talent;
    var count = byStar(talent.puppetCountByStar, unit.star, 1);
    var multiplier = byStar(talent.puppetMultiplierByStar, unit.star, 0.50);
    var herta = this.players.filter(function (player) {
      return player.characterId === "herta";
    })[0];
    var repeats = 2 + (herta ? (herta.star || 1) : 0);
    this.writeLog(unit.name + " triggers Puppet Battle (" + count +
      " puppets × " + repeats + " repeats, AoE).");
    for (var r = 0; r < repeats; r++) {
      for (var p = 0; p < count; p++) {
        var living = this.getLiving("enemy");
        if (!living.length) {
          return;
        }
        living.forEach(function (enemy) {
          this.hitEnemy(unit, enemy, multiplier, 0, false);
        }, this);
      }
    }
  };

  Battle.prototype.useTheHertaSkill = function (unit, skill, target, spCost, freeSkill) {
    this.sp = clamp(this.sp - spCost, 0, this.maxSp);
    if (!freeSkill) {
      this.gainEnergy(unit, skill.energyGain || 30);
    }
    var enemies = this.getLiving("enemy");
    if (!enemies.length) {
      return;
    }
    var mainTarget = target && target.alive ? target : enemies[0];
    var adjacent = this.getLiving("enemy").filter(function (enemy) {
      return enemy.uid !== mainTarget.uid;
    })[0];
    var enhanced = (unit.theHertaInspiration || 0) > 0;
    if (enhanced) {
      unit.theHertaInspiration--;
      var interpretation = this.getStatus(mainTarget, "theherta_interpretation");
      var stacks = interpretation ? (interpretation.stacks || 1) : 0;
      var eruditionCount = this.players.filter(function (player) {
        return player.path === "Erudition";
      }).length;
      var factor = eruditionCount >= 2 ? 2 : 1;
      var mainBonus = stacks * 0.08 * factor;
      var otherBonus = stacks * 0.04 * factor;
      var base = byStar(skill.enhancedMultiplierByStar, unit.star, 0.80);
      this.writeLog(unit.name + " uses " + skill.enhancedName + ".");
      for (var i = 0; i < 3; i++) {
        if (mainTarget.alive) {
          this.hitEnemy(unit, mainTarget, base * (1 + mainBonus), 20, false);
        }
      }
      if (adjacent) {
        for (var j = 0; j < 2; j++) {
          if (adjacent.alive) {
            this.hitEnemy(unit, adjacent, base * (1 + otherBonus), 20, false);
          }
        }
      }
      this.getLiving("enemy").forEach(function (enemy) {
        this.hitEnemy(unit, enemy,
          base * (1 + (enemy.uid === mainTarget.uid ? mainBonus : otherBonus)),
          20, false);
      }, this);
      if (mainTarget.alive) {
        var current = this.getStatus(mainTarget, "theherta_interpretation");
        if (current) {
          current.stacks = 1;
        } else {
          this.applyStatus(mainTarget, {
            id: "theherta_interpretation",
            name: "Interpretation",
            kind: "debuff",
            stacks: 1,
            maxStacks: 42,
            turns: null,
            sourceUid: unit.uid,
            data: {}
          });
        }
      }
      this.triggerHertaPuppets(unit);
      return;
    }
    var normalBase = byStar(skill.multiplierByStar, unit.star, 0.70);
    this.writeLog(unit.name + " uses " + skill.name + ".");
    for (var k = 0; k < 3; k++) {
      if (mainTarget.alive) {
        this.hitEnemy(unit, mainTarget, normalBase, 20, false);
      }
    }
    if (adjacent) {
      for (var m = 0; m < 2; m++) {
        if (adjacent.alive) {
          this.hitEnemy(unit, adjacent, normalBase, 20, false);
        }
      }
    }
    this.getLiving("enemy").forEach(function (enemy) {
      this.hitEnemy(unit, enemy, skill.allMultiplier || 0.40, 20, false);
    }, this);
  };

  Battle.prototype.useTheHertaUltimate = function (unit, ultimate) {
    var enemies = this.getLiving("enemy");
    this.applyStatus(unit, {
      id: "theherta_atk",
      name: "Magic Happens",
      kind: "buff",
      stacks: 1,
      maxStacks: 1,
      turns: 3,
      sourceUid: unit.uid,
      data: { atkPct: byStar(ultimate.atkBuffByStar, unit.star, 0.40) }
    });
    var multiplier = byStar(ultimate.multiplierByStar, unit.star,
      ultimate.multiplier || 2.0);
    enemies.forEach(function (enemy) {
      this.hitEnemy(unit, enemy, multiplier, 20, false);
    }, this);
    unit.theHertaInspiration = Math.min(4, (unit.theHertaInspiration || 0) + 1);
    this.grantExtraTurn(unit);
    this.gainEnergy(unit, ultimate.energyGain || 5);
  };

  Battle.prototype.getTrailMem = function (owner) {
    if (!owner) {
      return null;
    }
    return this.summons.filter(function (summon) {
      return summon.ownerUid === owner.uid && summon.alive &&
        summon.characterId === "mem";
    })[0] || null;
  };

  Battle.prototype.addTrailMemCharge = function (owner, amount) {
    if (!owner || !owner.alive) {
      return;
    }
    owner.trailMemCharge = clamp((owner.trailMemCharge || 0) + amount, 0, 100);
    var mem = this.getTrailMem(owner);
    if (!mem) {
      return;
    }
    mem.trailMemCharge = owner.trailMemCharge;
    if (owner.trailMemCharge >= 100 && !mem.trailSupportReady) {
      mem.trailSupportReady = true;
      this.grantExtraTurn(mem);
      this.writeLog(mem.name + " is fully charged and immediately acts.");
    }
  };

  Battle.prototype.summonTrailMem = function (owner) {
    var existing = this.getTrailMem(owner);
    if (existing) {
      return existing;
    }
    var mem = this.summonCompanion(owner);
    if (mem) {
      mem.base.atk = owner.base.atk || 0;
      mem.trailMemCharge = owner.trailMemCharge || 0;
      mem.trailSupportReady = false;
      if (mem.trailMemCharge >= 100) {
        mem.trailSupportReady = true;
        this.grantExtraTurn(mem);
      }
    }
    return mem;
  };

  Battle.prototype.useTrailBasic = function (unit, basic, target) {
    this.sp = clamp(this.sp + (basic.spGain || 1), 0, this.maxSp);
    this.gainEnergy(unit, basic.energyGain || 20);
    this.writeLog(unit.name + " uses " + basic.name + ".");
    this.hitEnemy(unit, target, basic.multiplier || 1.0, 20, false);
    this.addTrailMemCharge(unit, basic.chargeGain || 10);
  };

  Battle.prototype.useTrailSkill = function (unit, skill, spCost, freeSkill) {
    this.sp = clamp(this.sp - spCost, 0, this.maxSp);
    if (!freeSkill) {
      this.gainEnergy(unit, skill.energyGain || 30);
    }
    this.writeLog(unit.name + " uses " + skill.name + ".");
    var mem = this.getTrailMem(unit);
    if (!mem) {
      this.summonTrailMem(unit);
    } else {
      this.healPlayer(mem, mem.maxHp * 0.60);
      this.addTrailMemCharge(unit, skill.chargeGain || 10);
    }
  };

  Battle.prototype.useTrailUltimate = function (unit, ultimate) {
    var mem = this.summonTrailMem(unit);
    this.addTrailMemCharge(unit, ultimate.chargeGain || 40);
    if (mem && mem.alive) {
      var enemies = this.getLiving("enemy");
      var multiplier = byStar(ultimate.multiplierByStar, unit.star,
        ultimate.multiplier || 2.40);
      enemies.forEach(function (enemy) {
        this.hitEnemy(mem, enemy, multiplier, 20, false);
      }, this);
    }
    this.gainEnergy(unit, ultimate.energyGain || 5);
  };

  Battle.prototype.useTrailMemSupport = function (mem, owner) {
    this.writeLog(mem.name + " uses Lemme! Help You!");
    var candidates = this.getFrontlinePlayers().slice();
    if (!candidates.length) {
      candidates = this.getLiving("player");
    }
    candidates.sort(function (a, b) {
      return this.getAtk(b) - this.getAtk(a);
    }.bind(this));
    var target = candidates[0];
    if (target) {
      this.applyStatus(target, {
        id: "mem_support",
        name: "Mem's Support",
        kind: "buff",
        stacks: 1,
        maxStacks: 1,
        turns: 3,
        sourceUid: mem.uid,
        data: { trueDmgPct: 0.30 }
      });
      this.grantExtraTurn(target);
      this.writeLog(target.name + " gains Mem's Support.");
    }
    owner.trailMemCharge = 0;
    mem.trailMemCharge = 0;
    mem.trailSupportReady = false;
    this.grantExtraTurn(mem);
  };

  Battle.prototype.useTrailMemBaddies = function (mem, owner) {
    var enemies = this.getLiving("enemy");
    if (!enemies.length) {
      return;
    }
    var talent = owner.kit.talent;
    this.writeLog(mem.name + " uses Baddies! Trouble!");
    var hitMultiplier = byStar(talent.memSkillHitByStar, owner.star, 3.0);
    var chance = this.goldenEpicStacks > 0
      ? byStar(talent.memGoldenRepeatChanceByStar || talent.memRepeatChanceByStar,
        owner.star, 0.50) + 0.05 * this.goldenEpicStacks
      : byStar(talent.memRepeatChanceByStar, owner.star, 0.50);
    var finalMultiplier = byStar(talent.memFinalHitByStar, owner.star, 4.5);
    var hitCount = talent.memSkillHitCount || 4;
    var repeatMax = talent.memRepeatMax || 5;
    var hitSequence = function () {
      for (var i = 0; i < hitCount; i++) {
        var living = this.getLiving("enemy");
        if (!living.length) {
          return;
        }
        this.hitEnemy(mem, this.rng.pick(living), hitMultiplier, 0, false);
      }
    }.bind(this);
    hitSequence();
    for (var r = 0; r < repeatMax; r++) {
      if (this.rng.next() < chance) {
        hitSequence();
        this.gainEnergy(owner, 5);
      } else {
        break;
      }
    }
    this.getLiving("enemy").forEach(function (enemy) {
      this.hitEnemy(mem, enemy, finalMultiplier, 0, false);
    }, this);
    var defDown = byStar(talent.memDefDownByStar, owner.star, 0.25);
    this.getLiving("enemy").forEach(function (enemy) {
      this.applyStatus(enemy, {
        id: "mem_def_down",
        name: "Baddies! Trouble!",
        kind: "debuff",
        stacks: 1,
        maxStacks: 1,
        turns: 2,
        sourceUid: mem.uid,
        data: { defReduction: defDown }
      });
    }, this);
  };

  Battle.prototype.useTrailMemTurn = function (mem, owner) {
    if (mem.trailSupportReady || owner.trailMemCharge >= 100) {
      this.useTrailMemSupport(mem, owner);
      return;
    }
    this.useTrailMemBaddies(mem, owner);
  };

  Battle.prototype.getCastoriceDragon = function (owner) {
    if (!owner) {
      return null;
    }
    return this.summons.filter(function (summon) {
      return summon.ownerUid === owner.uid && summon.alive &&
        summon.characterId === "netherwing";
    })[0] || null;
  };

  Battle.prototype.getCastoriceDmgPerStack = function (owner) {
    if (!owner) {
      return 0;
    }
    var golden = this.goldenEpicStacks || 0;
    if (golden > 0) {
      return byStar(owner.kit.talent.goldenDmgBoostByStar || [0.20, 0.30, 0.40],
        owner.star, 0.20) + 0.05 * golden;
    }
    return byStar(owner.kit.talent.dmgBoostPerStackByStar, owner.star, 0.17);
  };

  Battle.prototype.applyCastoriceDamageBoost = function (owner, dragon) {
    if (!owner) {
      return;
    }
    owner.castoriceDmgStacks = Math.min(3, (owner.castoriceDmgStacks || 0) + 1);
    var perStack = this.getCastoriceDmgPerStack(owner);
    var dmgPct = perStack * owner.castoriceDmgStacks;
    this.applyStatus(owner, {
      id: "castorice_dmg",
      name: "Desolation Across Palms",
      kind: "buff",
      stacks: 1,
      maxStacks: 1,
      turns: 3,
      sourceUid: owner.uid,
      data: { dmgPct: dmgPct }
    });
    if (dragon && dragon.alive) {
      this.applyStatus(dragon, {
        id: "castorice_dmg",
        name: "Desolation Across Palms",
        kind: "buff",
        stacks: 1,
        maxStacks: 1,
        turns: 3,
        sourceUid: owner.uid,
        data: { dmgPct: dmgPct }
      });
    }
  };

  Battle.prototype.addCastoriceNewBud = function (owner, hpLost) {
    if (!owner || !owner.alive || !(hpLost > 0)) {
      return;
    }
    if (this.getCastoriceDragon(owner)) {
      return;
    }
    var count = this.getLiving("player").length + this.summons.filter(function (summon) {
      return summon.alive;
    }).length;
    var multiplier = count <= 4 ? 2.0 :
      (count === 5 ? 1.2 : (count === 6 ? 0.7 : 0.3));
    var gain = Math.floor(hpLost *
      (owner.kit.talent.newBudHpScale || 100) * multiplier);
    var key = owner.kit.ultimate.resource;
    var cap = owner.kit.ultimate.resourceCost || 150000;
    owner.resources[key] = Math.min(cap, (owner.resources[key] || 0) + gain);
  };

  Battle.prototype.useCastoriceBasic = function (unit, basic, target) {
    this.sp = clamp(this.sp + (basic.spGain || 1), 0, this.maxSp);
    this.writeLog(unit.name + " uses " + basic.name + ".");
    var atk = Math.max(1, this.getAtk(unit));
    var multiplier = (unit.maxHp *
      byStar(basic.maxHpPctByStar, unit.star, 0.50)) / atk;
    this.hitEnemy(unit, target, multiplier, 20, false);
  };

  Battle.prototype.useCastoriceSkill = function (unit, skill, target, spCost, freeSkill) {
    this.sp = clamp(this.sp - spCost, 0, this.maxSp);
    this.writeLog(unit.name + " uses " + skill.name + ".");
    var dragon = this.getCastoriceDragon(unit);
    var hpPct = dragon
      ? byStar(skill.enhancedHpCostByStar, unit.star, 0.50)
      : (skill.baseHpCostPct || 0.30);
    var totalLost = 0;
    this.players.forEach(function (ally) {
      if (!ally.alive) {
        return;
      }
      var before = ally.hp;
      var loss = Math.floor(ally.hp * hpPct);
      ally.hp = Math.max(1, ally.hp - loss);
      var lost = before - ally.hp;
      if (lost > 0) {
        totalLost += lost;
        this.addCastoriceNewBud(unit, lost);
        this.applyCastoriceDamageBoost(unit, dragon);
      }
    }, this);
    if (dragon && dragon.alive) {
      this.healPlayer(dragon, totalLost);
    }
    var atk = Math.max(1, this.getAtk(unit));
    var dragonAtk = dragon ? Math.max(1, this.getAtk(dragon)) : atk;
    var enemies = this.getLiving("enemy");
    if (dragon) {
      var firstPct = byStar(skill.enhancedFirstByStar, unit.star, 0.35);
      var secondPct = byStar(skill.enhancedSecondByStar, unit.star, 0.525);
      enemies.forEach(function (enemy) {
        this.hitEnemy(unit, enemy,
          (unit.maxHp * firstPct) / atk, 20, false);
        this.hitEnemy(dragon, enemy,
          (unit.maxHp * secondPct) / dragonAtk, 20, false);
      }, this);
      return;
    }
    var mainPct = byStar(skill.mainMaxHpPctByStar, unit.star, 0.60);
    var adjacentPct = byStar(skill.adjacentMaxHpPctByStar, unit.star, 0.40);
    var mainTarget = target && target.alive ? target : enemies[0];
    if (mainTarget) {
      this.hitEnemy(unit, mainTarget, (unit.maxHp * mainPct) / atk, 20, false);
      var adjacent = enemies.filter(function (enemy) {
        return enemy.uid !== mainTarget.uid;
      })[0];
      if (adjacent) {
        this.hitEnemy(unit, adjacent, (unit.maxHp * adjacentPct) / atk, 20, false);
      }
    }
  };

  Battle.prototype.summonNetherwing = function (owner) {
    var existing = this.getCastoriceDragon(owner);
    if (existing) {
      return existing;
    }
    var dragon = this.summonCompanion(owner);
    if (!dragon) {
      return null;
    }
    dragon.base.atk = owner.maxHp;
    dragon.hp = Math.max(1, Math.floor(dragon.maxHp * 0.50));
    dragon.turnsLeft = 3;
    var territory = byStar(owner.kit.talent.territoryResDownByStar,
      owner.star, 0.10);
    this.getLiving("enemy").forEach(function (enemy) {
      this.applyStatus(enemy, {
        id: "castorice_territory",
        name: "Lost Netherland",
        kind: "debuff",
        stacks: 1,
        maxStacks: 1,
        turns: 3,
        sourceUid: owner.uid,
        data: { dmgTakenPct: territory }
      });
    }, this);
    if (owner.castoriceDmgStacks) {
      var dmgPct = this.getCastoriceDmgPerStack(owner) * owner.castoriceDmgStacks;
      this.applyStatus(dragon, {
        id: "castorice_dmg",
        name: "Desolation Across Palms",
        kind: "buff",
        stacks: 1,
        maxStacks: 1,
        turns: 3,
        sourceUid: owner.uid,
        data: { dmgPct: dmgPct }
      });
    }
    return dragon;
  };

  Battle.prototype.removeNetherwing = function (dragon, owner) {
    if (!dragon) {
      return;
    }
    this.writeLog(dragon.name + " uses Wail, Death's Herald.");
    var atk = Math.max(1, this.getAtk(dragon));
    var multiplier = (owner.maxHp * 0.40) / atk;
    for (var i = 0; i < 6; i++) {
      var living = this.getLiving("enemy");
      if (!living.length) {
        break;
      }
      this.hitEnemy(dragon, this.rng.pick(living), multiplier, 0, false);
    }
    var heal = owner.maxHp * 0.06 + 800;
    this.getLiving("player").forEach(function (ally) {
      this.healPlayer(ally, heal);
    }, this);
    this.getLiving("enemy").forEach(function (enemy) {
      this.removeStatus(enemy, "castorice_territory");
    }, this);
    this.summons = this.summons.filter(function (summon) {
      return summon.uid !== dragon.uid;
    });
    this.units = this.units.filter(function (unit) {
      return unit.uid !== dragon.uid;
    });
    dragon.alive = false;
    this.writeLog("Netherwing disappears.");
  };

  Battle.prototype.useNetherwingTurn = function (dragon, owner) {
    if (!dragon || !dragon.alive || !owner) {
      return;
    }
    this.writeLog(dragon.name + " uses Breath Scorches the Shadow.");
    var lowBefore = dragon.hp <= dragon.maxHp * 0.25;
    dragon.hp = Math.max(1, dragon.hp - dragon.maxHp * 0.25);
    var atk = Math.max(1, this.getAtk(dragon));
    var multiplier = (owner.maxHp * 0.12) / atk;
    this.getLiving("enemy").forEach(function (enemy) {
      this.hitEnemy(dragon, enemy, multiplier, 20, false);
    }, this);
    dragon.turnsLeft = (dragon.turnsLeft || 0) - 1;
    if (dragon.turnsLeft <= 0 || lowBefore || dragon.hp <= 0) {
      this.removeNetherwing(dragon, owner);
    }
  };

  Battle.prototype.sparxieTrafficLevel = function (unit) {
    var traffic = (unit && unit.sparxieTraffic) || 0;
    if (traffic >= 180) {
      return 3;
    }
    if (traffic >= 90) {
      return 2;
    }
    if (traffic >= 30) {
      return 1;
    }
    return 0;
  };

  Battle.prototype.useSparxieTopTraffic = function (unit) {
    if (!unit || !unit.alive) {
      return;
    }
    var talent = unit.kit.talent;
    var star = unit.star || 1;
    var level = this.sparxieTrafficLevel(unit);
    var scale = 1 + this.getElation(unit);
    var base = byStar(talent.topTrafficBaseByStar, star, 0.80);
    var blue = byStar(talent.topTrafficBlueByStar, star, 1.20);
    var gold = byStar(talent.topTrafficGoldByStar, star, 0.80);
    var prism = byStar(talent.topTrafficPrismByStar, star, 2.40);
    this.writeLog(unit.name + " uses Top Traffic (level " +
      (level + 1) + ").");
    var randomHits = function (count, multiplier) {
      for (var i = 0; i < count; i++) {
        var living = this.getLiving("enemy");
        if (!living.length) {
          return;
        }
        this.hitEnemy(unit, this.rng.pick(living), multiplier * scale, 0, false);
      }
    }.bind(this);
    var allHits = function (multiplier) {
      this.getLiving("enemy").forEach(function (enemy) {
        this.hitEnemy(unit, enemy, multiplier * scale, 0, false);
      }, this);
    }.bind(this);
    randomHits(6, base);
    if (level >= 1) {
      allHits(blue);
    }
    if (level >= 2) {
      randomHits(6, gold);
    }
    if (level >= 3) {
      allHits(prism);
    }
    if (!unit.sparxieCrystalGained) {
      var chance = byStar(talent.crystalChanceByStar, star, 0.04);
      if (this.rng.next() < chance) {
        var trafficGain = level === 0 ? 1 : (level === 1 ? 2 :
          (level === 2 ? 8 : 40));
        unit.sparxieTraffic = (unit.sparxieTraffic || 0) + trafficGain;
        unit.sparxieCrystalGained = true;
        this.writeLog(unit.name + " opens a crystal mine (+" +
          trafficGain + " Traffic).");
      }
    }
  };

  Battle.prototype.getUnitByUid = function (uid) {
    if (!uid) {
      return null;
    }
    var all = this.players.concat(this.enemies, this.summons || []);
    for (var i = 0; i < all.length; i++) {
      if (all[i].uid === uid) {
        return all[i];
      }
    }
    return null;
  };

  Battle.prototype.delayUnit = function (unit, pct) {
    if (!unit || !unit.alive || !(pct > 0)) {
      return;
    }
    unit.av += (10000 / Math.max(1, this.getSpd(unit))) * pct;
  };

  Battle.prototype.extendTurnLimit = function (amount, cap, unit) {
    if (!(amount > 0) || !unit) {
      return 0;
    }
    var limit = cap || amount;
    var already = unit.weltCountdownExtended || 0;
    var gain = Math.min(amount, Math.max(0, limit - already));
    if (gain <= 0) {
      return 0;
    }
    unit.weltCountdownExtended = already + gain;
    this.turnLimitAV += gain;
    this.writeLog(unit.name + " extends the battle countdown by " + gain +
      " AV (" + unit.weltCountdownExtended + "/" + limit + " this battle).");
    return gain;
  };

  Battle.prototype.advanceUnit = function (unit, pct) {
    if (!unit || !unit.alive || !(pct > 0)) {
      return;
    }
    var baseAv = 10000 / Math.max(1, this.getSpd(unit));
    unit.av = Math.max(0, (unit.av || 0) - baseAv * pct);
  };

  Battle.prototype.applyBlackSwanArcana = function (unit, target, count) {
    if (!unit || !target || !target.alive) {
      return 0;
    }
    var existing = this.getStatus(target, "blackswan_arcana");
    var current = existing ? (existing.stacks || 0) : 0;
    var deep = !!(this.divination && this.divination.deepArcana);
    var talent = unit.kit.talent || {};
    var cap = (talent.arcanaMaxStacks || 50) +
      (deep ? (talent.deepArcanaBonus || 49) : 0);
    var add = count || 1;
    if (this.hasStatus(target, "blackswan_revealed")) {
      add += 1;
    }
    var next = Math.min(cap, current + add);
    if (next <= 0) {
      return 0;
    }
    if (existing) {
      existing.stacks = next;
      existing.maxStacks = cap;
    } else {
      this.applyStatus(target, {
        id: "blackswan_arcana",
        name: "Arcana",
        kind: "debuff",
        stacks: next,
        maxStacks: cap,
        turns: null,
        sourceUid: unit.uid,
        data: {}
      });
    }
    return next - current;
  };

  Battle.prototype.tickBlackSwanArcana = function (unit, target) {
    if (!unit || !unit.alive || !target || !target.alive) {
      return false;
    }
    var status = this.getStatus(target, "blackswan_arcana");
    if (!status || !(status.stacks > 0)) {
      return false;
    }
    var talent = unit.kit.talent;
    var stacks = status.stacks;
    var base = byStar(talent.arcanaBaseByStar, unit.star, 3.0);
    var perStack = byStar(talent.arcanaPerStackByStar, unit.star, 0.20) +
      (this.divination && this.divination.deepArcana ? 0.20 : 0);
    var multiplier = base + stacks * perStack;
    var revealed = this.hasStatus(target, "blackswan_revealed");
    var damage = Math.floor(this.getAtk(unit) * multiplier);
    this.writeLog(unit.name + " triggers Arcana (" + stacks +
      " stack(s)) for " + damage + " Wind DMG on " + target.name + ".");
    this.dealDirectDamage(target, damage, "Wind", "dot", unit);
    var adjacent = this.getLiving("enemy").filter(function (enemy) {
      return enemy.uid !== target.uid;
    })[0];
    if (adjacent) {
      var adjacentDamage = Math.floor(this.getAtk(unit) * base);
      this.writeLog(unit.name + " deals " + adjacentDamage +
        " adjacent Arcana DMG to " + adjacent.name + ".");
      this.dealDirectDamage(adjacent, adjacentDamage, "Wind", "dot", unit);
    }
    if (unit.alive) {
      this.gainEnergy(unit, stacks * (talent.arcanaEnergyPerStack || 0.5));
    }
    if (!revealed) {
      var remaining = Math.floor(stacks / 2);
      if (remaining <= 0) {
        this.removeStatus(target, "blackswan_arcana");
      } else {
        status.stacks = remaining;
      }
    }
    return true;
  };

  Battle.prototype.activateOffFieldUltimates = function (source) {
    var targets = this.players.filter(function (player) {
      return player.alive && player.position === "off" &&
        player.uid !== source.uid && player.kit.ultimate;
    });
    this.writeLog(source.name + " activates all off-field Ultimates.");
    targets.forEach(function (player) {
      var ultimate = player.kit.ultimate;
      if (ultimate.resource) {
        player.resources[ultimate.resource] = Math.max(
          player.resources[ultimate.resource] || 0,
          ultimate.resourceCost || 0);
      } else {
        player.energy = player.maxEnergy;
      }
      if (this.canUseUltimate(player)) {
        this.useUltimateFree(player.uid, null);
      }
    }, this);
  };

  Battle.prototype.useCyreneSkill = function (unit, skill, spCost, freeSkill) {
    this.sp = clamp(this.sp - spCost, 0, this.maxSp);
    var key = "cyreneRecollection";
    unit.resources[key] = Math.min(skill.recollectionMax || 27,
      (unit.resources[key] || 0) + (skill.recollectionGain || 3));
    this.applyStatus(unit, {
      id: "cyrene_zone",
      name: "Paradise of Future Rebirth",
      kind: "buff",
      stacks: 1,
      maxStacks: 1,
      turns: skill.zoneTurns || 2,
      sourceUid: unit.uid,
      data: { trueDmgPct: byStar(skill.trueDmgByStar, unit.star, 0.21) }
    });
    this.writeLog(unit.name + " uses " + skill.name + " and gains " +
      (skill.recollectionGain || 3) + " Remembrance.");
  };

  Battle.prototype.useCyreneUltimate = function (unit, ultimate) {
    if (!unit.cyreneFirstUlt) {
      unit.cyreneFirstUlt = true;
      this.activateOffFieldUltimates(unit);
    }
    var zone = this.getStatus(unit, "cyrene_zone");
    if (zone) {
      zone.turns = null;
    } else {
      this.applyStatus(unit, {
        id: "cyrene_zone",
        name: "Paradise of Future Rebirth",
        kind: "buff",
        stacks: 1,
        maxStacks: 1,
        turns: null,
        sourceUid: unit.uid,
        data: { trueDmgPct: byStar(ultimate.trueDmgByStar, unit.star, 0.21) }
      });
    }
    this.writeLog(unit.name + " uses " + ultimate.name +
      " and makes her Zone permanent.");
  };

  Battle.prototype.useYunliUltimate = function (unit, ultimate) {
    unit.yunliSwordShields = Math.min(3, (unit.yunliSwordShields || 0) + 2);
    var living = this.getLiving("enemy");
    if (!living.length) {
      return;
    }
    var target = living[0];
    var main = byStar(ultimate.mainByStar, unit.star, 4.80);
    var adjacent = byStar(ultimate.adjacentByStar, unit.star, 2.40);
    var extra = byStar(ultimate.extraByStar, unit.star, 2.00);
    this.writeLog(unit.name + " uses " + ultimate.name + ".");
    this.hitEnemy(unit, target, main, 0, false);
    var adjacentEnemy = this.getLiving("enemy").filter(function (enemy) {
      return enemy.uid !== target.uid;
    })[0];
    if (adjacentEnemy) {
      this.hitEnemy(unit, adjacentEnemy, adjacent, 0, false);
    }
    for (var i = 0; i < 6; i++) {
      var candidates = this.getLiving("enemy");
      if (!candidates.length) {
        break;
      }
      this.hitEnemy(unit, this.rng.pick(candidates), extra, 0, false);
    }
    this.gainEnergy(unit, ultimate.energyGain || 0);
  };

  Battle.prototype.useYunliCounter = function (unit, target) {
    var living = this.getLiving("enemy");
    if (!living.length) {
      return;
    }
    if (!target || target.side !== "enemy" || !target.alive) {
      target = this.rng.pick(living);
    }
    var main = byStar(unit.kit.talent.counterMainByStar, unit.star, 3.20);
    var adjacent = byStar(unit.kit.talent.counterAdjacentByStar, unit.star, 1.60);
    this.writeLog(unit.name + " counterattacks " + target.name + ".");
    this.hitEnemy(unit, target, main, 0, false);
    var adjacentEnemy = this.getLiving("enemy").filter(function (enemy) {
      return enemy.uid !== target.uid;
    })[0];
    if (adjacentEnemy) {
      this.hitEnemy(unit, adjacentEnemy, adjacent, 0, false);
    }
  };

  Battle.prototype.useBronyaSkill = function (unit, skill, target, spCost, freeSkill) {
    if (!target || target.side !== "player" || !target.alive) {
      target = unit;
    }
    this.sp = clamp(this.sp - spCost, 0, this.maxSp);
    if (!freeSkill) {
      this.gainEnergy(unit, skill.energyGain || 30);
    }
    this.cleanseDebuffs(target, 1);
    if (target.uid !== unit.uid) {
      this.grantExtraTurn(target);
    }
    this.applyStatus(target, {
      id: "bronya_redeploy",
      name: "Redeployment",
      kind: "buff",
      stacks: 1,
      maxStacks: 1,
      turns: 1,
      sourceUid: unit.uid,
      data: { dmgPct: skill.dmgBuff || 0.57 }
    });
    var recipients = [unit];
    if (target.uid !== unit.uid) {
      recipients.push(target);
    }
    if (this.bronyaForm === "bloodflame") {
      recipients.forEach(function (ally) {
        this.consumeHp(ally, ally.maxHp * (skill.hpCostPct || 0.50),
          unit, "Bronya Skill");
        this.applyStatus(ally, {
          id: "bronya_coop",
          name: "Coordinated Combat",
          kind: "buff",
          stacks: 1,
          maxStacks: 1,
          turns: 2,
          sourceUid: unit.uid,
          data: {
            dmgPct: byStar(skill.coopFrontByStar, unit.star, 0.40) +
              byStar(skill.coopDmgByStar, unit.star, 0.20)
          }
        });
      }, this);
    } else {
      recipients.forEach(function (ally) {
        this.applyStatus(ally, {
          id: "bronya_front",
          name: "Belobog Guidance",
          kind: "buff",
          stacks: 1,
          maxStacks: 1,
          turns: 2,
          sourceUid: unit.uid,
          data: {
            dmgPct: byStar(skill.frontStrengthByStar, unit.star, 0.60),
            luckyRate: byStar(skill.luckyRateByStar, unit.star, 0.20)
          }
        });
      }, this);
    }
    this.writeLog(unit.name + " uses " + skill.name + " on " + target.name + ".");
  };

  Battle.prototype.useBronyaUltimate = function (unit, ultimate) {
    var critBuff = 0.15 * this.getCritDmg(unit) + 0.18;
    this.getLiving("player").forEach(function (ally) {
      this.applyStatus(ally, {
        id: "bronya_march",
        name: this.bronyaForm === "bloodflame" ? "Charge March" : "Belobog March",
        kind: "buff",
        stacks: 1,
        maxStacks: 1,
        turns: 2,
        sourceUid: unit.uid,
        data: { atkPct: ultimate.atkPct || 0.49, critDmg: critBuff }
      });
    }, this);
    if (this.bronyaForm === "bloodflame") {
      var hpPct = byStar(ultimate.hpPctByStar, unit.star, 0.05);
      this.getLiving("player").forEach(function (ally) {
        this.addShield(ally, ally.maxHp * hpPct);
      }, this);
    }
    this.writeLog(unit.name + " uses " + ultimate.name + ".");
    this.gainEnergy(unit, ultimate.energyGain || 0);
  };

  Battle.prototype.useJingYuanSkill = function (unit, skill, spCost, freeSkill) {
    this.sp = clamp(this.sp - spCost, 0, this.maxSp);
    if (!freeSkill) {
      this.gainEnergy(unit, skill.energyGain || 30);
    }
    this.writeLog(unit.name + " uses " + skill.name + ".");
    var multiplier = byStar(skill.multiplierByStar, unit.star,
      skill.multiplier || 1.0);
    this.getLiving("enemy").forEach(function (enemy) {
      this.hitEnemy(unit, enemy, multiplier, 0, false);
    }, this);
    this.addJingYuanLordHits(unit,
      byStar(skill.lordHitsByStar, unit.star, 2));
  };

  Battle.prototype.useJingYuanUltimate = function (unit, ultimate) {
    this.writeLog(unit.name + " uses " + ultimate.name + ".");
    var multiplier = byStar(ultimate.multiplierByStar, unit.star,
      ultimate.multiplier || 2.0);
    this.getLiving("enemy").forEach(function (enemy) {
      this.hitEnemy(unit, enemy, multiplier, 0, false);
    }, this);
    this.addJingYuanLordHits(unit,
      byStar(ultimate.lordHitsByStar, unit.star, 3));
    this.gainEnergy(unit, ultimate.energyGain || 0);
  };

  Battle.prototype.useBlackSwanSkill = function (unit, skill, target, spCost, freeSkill) {
    this.sp = clamp(this.sp - spCost, 0, this.maxSp);
    if (!freeSkill) {
      this.gainEnergy(unit, skill.energyGain || 30);
    }
    this.writeLog(unit.name + " uses " + skill.name + ".");
    var enemies = this.getLiving("enemy");
    if (!enemies.length) {
      return;
    }
    if (!target || target.side !== "enemy" || !target.alive) {
      target = enemies[0];
    }
    var multiplier = byStar(skill.multiplierByStar, unit.star,
      skill.multiplier || 3.0);
    var targets = [target];
    var adjacent = enemies.filter(function (enemy) {
      return enemy.uid !== target.uid;
    })[0];
    if (adjacent) {
      targets.push(adjacent);
    }
    targets.forEach(function (enemy) {
      if (!enemy.alive) {
        return;
      }
      this.hitEnemy(unit, enemy, multiplier, 0, false);
      if (enemy.alive) {
        this.applyStatus(enemy, {
          id: "blackswan_def",
          name: "Defense Down",
          kind: "debuff",
          stacks: 1,
          maxStacks: 1,
          turns: 3,
          sourceUid: unit.uid,
          data: {
            defReduction: byStar(skill.defReductionByStar, unit.star, 0.20)
          }
        });
      }
    }, this);
  };

  Battle.prototype.useBlackSwanUltimate = function (unit, ultimate) {
    var enemies = this.getLiving("enemy");
    if (!enemies.length) {
      return;
    }
    this.writeLog(unit.name + " uses " + ultimate.name + ".");
    var multiplier = byStar(ultimate.multiplierByStar, unit.star,
      ultimate.multiplier || 5.0);
    var reveal = byStar(ultimate.revealDmgTakenByStar, unit.star, 0.25);
    enemies.forEach(function (enemy) {
      if (!enemy.alive) {
        return;
      }
      this.applyStatus(enemy, {
        id: "blackswan_revealed",
        name: "Revealed",
        kind: "debuff",
        stacks: 1,
        maxStacks: 1,
        turns: 2,
        sourceUid: unit.uid,
        data: { dmgTakenPct: reveal }
      });
      if (enemy.alive) {
        this.hitEnemy(unit, enemy, multiplier, 0, false);
      }
    }, this);
    this.gainEnergy(unit, ultimate.energyGain || 0);
  };

  Battle.prototype.grantArcherTemporaryEquipment = function (unit, target, privileged) {
    if (!unit || !target || !target.alive) {
      return;
    }
    var pool = target.position === "on"
      ? [{ key: "folding_knife", name: "Folding Knife", data: { dmgPct: 0.10 } }]
      : [{ key: "peace_pistol", name: "Peace Pistol", data: { dmgPct: 0.10 } }];
    if (target.role === "healer" || target.role === "shield") {
      pool.push({ key: "batch_armor", name: "Batch Produced Armor", data: { spdPct: 0.05 } });
    } else {
      pool.push({ key: "roller_skates", name: "Roller Skates", data: { spdPct: 0.05 } });
      pool.push({ key: "lucky_star", name: "Lucky Star", data: { luckyRate: 0.05 } });
    }
    var gear = this.rng.pick(pool);
    var scale = privileged ? 2 : 1;
    var values = {};
    Object.keys(gear.data).forEach(function (key) {
      values[key] = gear.data[key] * scale;
    });
    var prefix = privileged ? "Privileged " : "Temporary ";
    this.applyStatus(target, {
      id: "magician_" + gear.key,
      name: prefix + gear.name,
      kind: "buff",
      stacks: 1,
      maxStacks: 1,
      turns: null,
      sourceUid: unit.uid,
      data: values
    });
  };

  Battle.prototype.gainArcherMagicianCharge = function (unit) {
    if (!unit || !unit.alive) {
      return;
    }
    unit.magicianCharge = (unit.magicianCharge || 0) + 1;
    if (unit.magicianCharge < 6) {
      return;
    }
    unit.magicianCharge = 0;
    var allies = this.getLiving("player");
    var recipients = [];
    while (allies.length && recipients.length < 3) {
      var index = Math.floor(this.rng.next() * allies.length);
      recipients.push(allies.splice(index, 1)[0]);
    }
    this.writeLog(unit.name + " reaches 6 Magician Charges and projects temporary equipment for " +
      recipients.length + " ally target(s).");
    recipients.forEach(function (ally) {
      this.grantArcherTemporaryEquipment(unit, ally, (unit.star || 1) >= 3);
    }, this);
  };

  Battle.prototype.useArcherTalentFollowUp = function (unit, target) {
    if (!unit || !unit.alive || !(unit.archerCharge > 0)) {
      return false;
    }
    var living = this.getLiving("enemy");
    if (!living.length) {
      return false;
    }
    if (!target || target.side !== "enemy" || !target.alive) {
      target = living[0];
    }
    unit.archerCharge--;
    this.writeLog(unit.name + " consumes 1 Charge and launches a 200% ATK follow-up.");
    this.hitEnemy(unit, target, 2.0, 0, false);
    this.sp = clamp(this.sp + 1, 0, this.maxSp);
    this.writeLog(unit.name + " restores 1 Skill Point.");
    this.gainArcherMagicianCharge(unit);
    return true;
  };

  Battle.prototype.useArcherSkill = function (unit, skill, target, spCost, freeSkill) {
    var entering = !unit.archerCircuitActive;
    if (entering) {
      unit.archerCircuitActive = true;
      unit.archerCircuitCount = 0;
      unit.archerCircuitStacks = 0;
      this.writeLog(unit.name + " enters Circuit Connection.");
    }
    var limit = byStar(skill.circuitLimitByStar, unit.star, 5);
    var stacks = unit.archerCircuitStacks || 0;
    var multiplier = byStar(skill.multiplierByStar, unit.star,
      skill.multiplier || 3.15);
    multiplier *= 1 + stacks * (skill.circuitDmgPerStack || 0.90);
    this.spendSkillPoints(unit, spCost);
    if (!freeSkill) {
      this.gainEnergy(unit, skill.energyGain || 30);
    }
    this.writeLog(unit.name + " uses " + skill.name + ".");
    var fifth = (unit.archerCircuitCount + 1) >= limit;
    if (fifth) {
      var remainingSp = this.sp + (unit.tempSp || 0);
      if (remainingSp > 0) {
        this.spendSkillPoints(unit, remainingSp);
        multiplier += byStar(skill.extraPerSpByStar, unit.star, 2.10) * remainingSp;
        this.writeLog(unit.name + " consumes all " + remainingSp +
          " remaining Skill Point(s) for the final Circuit Connection shot.");
      }
    }
    if (!target || target.side !== "enemy" || !target.alive) {
      var living = this.getLiving("enemy");
      if (!living.length) {
        unit.archerCircuitActive = false;
        return;
      }
      target = living[0];
    }
    this.hitEnemy(unit, target, multiplier, 0, false);
    unit.archerCircuitCount = (unit.archerCircuitCount || 0) + 1;
    unit.archerCircuitStacks = Math.min(2,
      (unit.archerCircuitStacks || 0) + 1);
    if (fifth || this.sp < (skill.spCost || 2)) {
      unit.archerCircuitActive = false;
      unit.archerCircuitCount = 0;
      unit.archerCircuitStacks = 0;
      this.writeLog(unit.name + " exits Circuit Connection.");
    }
  };

  Battle.prototype.useArcherUltimate = function (unit, ultimate, target) {
    var living = this.getLiving("enemy");
    if (!living.length) {
      return;
    }
    if (!target || target.side !== "enemy" || !target.alive) {
      target = living[0];
    }
    var multiplier = byStar(ultimate.multiplierByStar, unit.star,
      ultimate.multiplier || 9.0);
    var otherMultiplier = byStar(ultimate.otherMultiplierByStar, unit.star,
      ultimate.otherMultiplier || 4.5);
    this.hitEnemy(unit, target, multiplier, 0, false);
    living.forEach(function (enemy) {
      if (enemy.uid !== target.uid && enemy.alive) {
        this.hitEnemy(unit, enemy, otherMultiplier, 0, false);
      }
    }, this);
    unit.archerCharge = Math.min(4, (unit.archerCharge || 0) + 2);
    this.writeLog(unit.name + " gains 2 Charge (" + unit.archerCharge + "/4).");
    this.gainEnergy(unit, ultimate.energyGain || 0);
  };

  Battle.prototype.useWeltSkill = function (unit, skill, target, spCost, freeSkill) {
    this.sp = clamp(this.sp - spCost, 0, this.maxSp);
    if (!freeSkill) {
      this.gainEnergy(unit, skill.energyGain || 30);
    }
    this.writeLog(unit.name + " uses " + skill.name + ".");
    var living = this.getLiving("enemy");
    if (!living.length) {
      return;
    }
    if (!target || target.side !== "enemy" || !target.alive) {
      target = living[0];
    }
    var multiplier = byStar(skill.multiplierByStar, unit.star,
      skill.multiplier || 210);
    var unavoidableEnemies = living.filter(function (enemy) {
      return this.hasStatus(enemy, "welt_unavoidable");
    }, this).length;
    var extraHits = 4 + unavoidableEnemies;
    var slowChance = skill.slowChance === undefined ? 0.72 : skill.slowChance;
    var slowTurns = skill.slowTurns || 2;
    var self = this;
    function strike(enemy) {
      if (!enemy || !enemy.alive) {
        return;
      }
      self.hitEnemy(unit, enemy, multiplier, 0, false);
      if (enemy.alive && self.rng.next() < slowChance) {
        self.applyStatus(enemy, {
          id: "welt_slow",
          name: "Slow",
          kind: "debuff",
          stacks: 1,
          maxStacks: 1,
          turns: slowTurns,
          sourceUid: unit.uid,
          data: { spdPct: -(skill.slowPct || 0.10) }
        });
      }
    }
    strike(target);
    for (var i = 0; i < extraHits; i++) {
      var candidates = this.getLiving("enemy");
      if (!candidates.length) {
        break;
      }
      strike(this.rng.pick(candidates));
    }
  };

  Battle.prototype.useWeltUltimate = function (unit, ultimate) {
    var enemies = this.getLiving("enemy");
    var multiplier = byStar(ultimate.multiplierByStar, unit.star,
      ultimate.multiplier || 450);
    enemies.forEach(function (enemy) {
      if (enemy.alive) {
        this.hitEnemy(unit, enemy, multiplier, 0, false);
      }
    }, this);
    var talent = unit.kit.talent;
    var unavoidableDmg = byStar(talent.unavoidableDmgTakenByStar, unit.star, 0.04);
    var unavoidableWelt = byStar(talent.unavoidableWeltDmgByStar, unit.star, 0.04);
    var unavoidableSpd = byStar(talent.unavoidableSpdPctByStar, unit.star, 0.04);
    var imprisonSpd = byStar(talent.imprisonSpdPctByStar, unit.star, 0.10);
    var imprisonDelay = byStar(talent.imprisonDelayByStar, unit.star, 0.38);
    enemies.forEach(function (enemy) {
      if (!enemy.alive) {
        return;
      }
      this.applyStatus(enemy, {
        id: "welt_unavoidable",
        name: "Unavoidable",
        kind: "debuff",
        stacks: 3,
        maxStacks: 5,
        turns: null,
        sourceUid: unit.uid,
        data: {
          dmgTakenPct: unavoidableDmg,
          weltDmgTakenPct: unavoidableWelt,
          spdPct: -unavoidableSpd
        }
      });
      if (!enemy.alive) {
        return;
      }
      this.applyStatus(enemy, {
        id: "welt_imprison",
        name: "Imprisoned",
        kind: "debuff",
        stacks: 1,
        maxStacks: 1,
        turns: 1,
        sourceUid: unit.uid,
        data: { spdPct: -imprisonSpd }
      });
      this.delayUnit(enemy, imprisonDelay);
      this.applyStatus(enemy, {
        id: "welt_weightless",
        name: "Weightless",
        kind: "debuff",
        stacks: 1,
        maxStacks: 1,
        turns: 2,
        sourceUid: unit.uid,
        data: {}
      });
    }, this);
    this.extendTurnLimit(
      byStar(ultimate.countdownByStar, unit.star, 20),
      byStar(ultimate.countdownCapByStar, unit.star, 100),
      unit
    );
    this.gainEnergy(unit, ultimate.energyGain || 0);
  };

  Battle.prototype.useTopazSkill = function (unit, skill, spCost, freeSkill) {
    this.sp = clamp(this.sp - spCost, 0, this.maxSp);
    if (!freeSkill) {
      this.gainEnergy(unit, skill.energyGain || 0);
    }
    this.writeLog(unit.name + " uses " + skill.name + ".");
    var enemies = this.getLiving("enemy");
    var multiplier = byStar(skill.multiplierByStar, unit.star,
      skill.multiplier || 11.0);
    var chance = byStar(skill.goldChanceByStar, unit.star, 0.30);
    var amount = byStar(skill.goldAmountByStar, unit.star, 1);
    var cap = byStar(skill.goldCapByStar, unit.star, 3);
    enemies.forEach(function (enemy) {
      if (!enemy.alive) {
        return;
      }
      this.hitEnemy(unit, enemy, multiplier, 20, false);
      if (enemy.alive && (unit.topazGoldEarned || 0) < cap &&
          this.rng.next() < chance) {
        var gain = Math.min(amount, cap - (unit.topazGoldEarned || 0));
        unit.topazGoldEarned = (unit.topazGoldEarned || 0) + gain;
        this.bonusGold += gain;
        this.writeLog(unit.name + " earns " + gain + " bonus Gold (" +
          unit.topazGoldEarned + "/" + cap + " this battle).");
      }
    }, this);
  };

  Battle.prototype.pickLowestHpFrontlinePlayer = function () {
    var front = this.getFrontlinePlayers();
    if (!front.length) {
      return null;
    }
    return front.slice().sort(function (a, b) {
      return (a.hp / Math.max(1, a.maxHp)) - (b.hp / Math.max(1, b.maxHp));
    })[0];
  };

  Battle.prototype.pickCerydraAlly = function (unit) {
    var front = this.getFrontlinePlayers().filter(function (player) {
      return !player.passive;
    });
    if (!front.length) {
      front = this.getFrontlinePlayers();
    }
    if (!front.length) {
      return null;
    }
    var merit = front.filter(function (player) {
      return this.hasStatus(player, "cerydra_merit") ||
        this.hasStatus(player, "cerydra_title");
    }, this)[0];
    if (merit) {
      return merit;
    }
    return this.pickSundayAlly(unit);
  };

  Battle.prototype.tryUpgradeCerydraTitle = function (unit) {
    if (!unit || !unit.alive) {
      return null;
    }
    var threshold = (unit.kit.talent && unit.kit.talent.upgradeThreshold) || 6;
    if ((unit.cerydraCharge || 0) < threshold) {
      return null;
    }
    var holder = this.players.filter(function (player) {
      return player.alive &&
        (this.hasStatus(player, "cerydra_merit") ||
          this.hasStatus(player, "cerydra_title"));
    }, this)[0];
    if (!holder) {
      return null;
    }
    if (this.hasStatus(holder, "cerydra_title")) {
      return holder;
    }
    var skill = unit.kit.skill;
    this.applyStatus(holder, {
      id: "cerydra_title",
      name: "Nobility",
      kind: "buff",
      stacks: 1,
      maxStacks: 1,
      turns: null,
      sourceUid: unit.uid,
      data: {
        critDmg: byStar(skill.titleCritDmgByStar, unit.star, 0),
        dmgPct: byStar(skill.titleDmgPctByStar, unit.star, 0)
      }
    });
    this.writeLog(holder.name + " is elevated to Nobility.");
    return holder;
  };

  Battle.prototype.countDebuffs = function (target) {
    if (!target) {
      return 0;
    }
    var count = 0;
    (target.statuses || []).forEach(function (status) {
      if (status.kind === "debuff") {
        count++;
      }
    });
    count += (target.dots || []).length;
    return count;
  };

  Battle.prototype.applyRandomWeakness = function (target, source) {
    if (!target || !target.alive) {
      return null;
    }
    var elements = DATA && DATA.ELEMENTS ? Object.keys(DATA.ELEMENTS) : [];
    if (!elements.length) {
      elements = ["Physical", "Fire", "Ice", "Lightning", "Wind", "Quantum", "Imaginary"];
    }
    var existing = this.getDistinctWeaknesses(target);
    var missing = elements.filter(function (element) {
      return existing.indexOf(element) === -1;
    });
    if (!missing.length) {
      return null;
    }
    var element = this.rng.pick(missing);
    var weaknessTurns = source && source.kit && source.kit.talent &&
      source.kit.talent.weaknessTurns ? source.kit.talent.weaknessTurns : 3;
    this.applyStatus(target, {
      id: "weakness_" + element.toLowerCase(),
      name: element + " Weakness",
      kind: "weakness",
      stacks: 1,
      maxStacks: 1,
      turns: weaknessTurns,
      sourceUid: source && source.uid,
      data: { element: element }
    });
    return element;
  };

  Battle.prototype.getOnFieldTargets = function () {
    var onField = this.players.filter(function (unit) {
      return unit.alive && unit.position === "on";
    });
    return onField.length ? onField : this.getLiving("player");
  };

  Battle.prototype.getTargetableAllies = function () {
    var targets = this.getOnFieldTargets().concat(this.summons.filter(function (summon) {
      return summon.alive && summon.targetable !== false;
    }));
    return targets;
  };

  Battle.prototype.getFrontlinePlayers = function () {
    return this.players.filter(function (player) {
      return player.alive && player.position === "on";
    });
  };

  Battle.prototype.getDefaultEnemy = function () {
    var living = this.getLiving("enemy");
    return living.length ? living[0] : null;
  };

  Battle.prototype.checkEnd = function () {
    if (this.status !== "active") {
      return this.status;
    }
    if (!this.getLiving("enemy").length) {
      this.status = "victory";
      this.waitingForPlayer = null;
      this.writeLog("Victory: all enemies defeated.");
    } else if (!this.getLiving("player").length) {
      this.status = "defeat";
      this.waitingForPlayer = null;
      this.writeLog("Defeat: the party has fallen.");
    } else if (this.elapsedAV >= this.turnLimitAV) {
      this.elapsedAV = this.turnLimitAV;
      this.status = "defeat";
      this.waitingForPlayer = null;
      this.writeLog("Defeat: the " + this.turnLimitAV + " AV turn limit expired.");
    }
    return this.status;
  };

  Battle.prototype.stepOnce = function () {
    if (this.status !== "active" || this.waitingForPlayer) {
      return this.getState();
    }
    if (this.checkEnd() !== "active") {
      return this.getState();
    }

    var living = this.units.filter(function (unit) {
      return unit.alive && !unit.passive;
    });
    if (!living.length) {
      this.checkEnd();
      return this.getState();
    }

    var minAV = Math.min.apply(null, living.map(function (unit) {
      return unit.av;
    }));

    if (minAV > 0) {
      living.forEach(function (unit) {
        unit.av -= minAV;
      });
      this.elapsedAV += minAV;
      if (this.checkEnd() !== "active") {
        return this.getState();
      }
    }

    var self = this;
    var ready = living.filter(function (unit) {
      return unit.av <= EPSILON;
    }).sort(function (a, b) {
      if (!!a.extraTurnActive !== !!b.extraTurnActive) {
        return a.extraTurnActive ? -1 : 1;
      }
      var speedDiff = self.getSpd(b) - self.getSpd(a);
      if (Math.abs(speedDiff) > EPSILON) {
        return speedDiff;
      }
      if (a.side !== b.side) {
        return a.side === "player" ? -1 : 1;
      }
      return a.uid < b.uid ? -1 : 1;
    });

    var unit = ready[0];
    if (unit.side === "player") {
      if (unit.position === "off") {
        this.emit("turnStart", { unit: unit });
        this.offFieldTurn(unit);
        this.tickBuffs(unit);
        this.tickStatuses(unit);
        if (unit.alive) {
          unit.av = 10000 / this.getSpd(unit);
        }
        this.actionCount++;
        this.emit("turnEnd", { unit: unit });
        this.checkEnd();
        return this.getState();
      }
      unit.av = 0;
      this.waitingForPlayer = unit;
      this.emit("turnStart", { unit: unit });
      return this.getState();
    }

    if (unit.side === "summon") {
      this.emit("turnStart", { unit: unit });
      this.summonTurn(unit);
      this.tickBuffs(unit);
      this.tickStatuses(unit);
      if (unit.alive) {
        unit.av = 10000 / this.getSpd(unit);
      }
      this.actionCount++;
      this.emit("turnEnd", { unit: unit });
      this.checkEnd();
      return this.getState();
    }

    if (unit.side === "puppet") {
      this.emit("turnStart", { unit: unit });
      this.puppetTurn(unit);
      this.tickBuffs(unit);
      this.tickStatuses(unit);
      if (unit.alive) {
        unit.av = 10000 / this.getSpd(unit);
      }
      this.actionCount++;
      this.emit("turnEnd", { unit: unit });
      this.checkEnd();
      return this.getState();
    }

    if (unit.side === "countdown") {
      this.countdownTurn(unit);
      this.actionCount++;
      this.checkEnd();
      return this.getState();
    }

    this.emit("turnStart", { unit: unit });
    if (!unit.alive) {
      this.checkEnd();
      return this.getState();
    }
    this.enemyTurn(unit);
    this.tickBuffs(unit);
    this.tickStatuses(unit);
    if (unit.alive) {
      unit.av = 10000 / this.getSpd(unit);
    }
    this.actionCount++;
    this.emit("turnEnd", { unit: unit });
    this.checkEnd();
    return this.getState();
  };

  Battle.prototype.step = function () {
    var guard = 0;
    while (this.status === "active" && !this.waitingForPlayer && guard < 1000) {
      this.stepOnce();
      guard++;
    }
    return this.getState();
  };

  Battle.prototype.offFieldTurn = function (unit) {
    if (unit.kit.autoOffField) {
      this.offFieldAutoAction(unit);
      return;
    }
    this.offFieldGenericTurn(unit);
    this.emit("allyAction", { actor: unit, actionId: "support", target: null });
  };

  Battle.prototype.offFieldGenericTurn = function (unit) {
    var livingAllies = this.getLiving("player");
    var livingEnemies = this.getLiving("enemy");
    var role = unit.role || "buffer";
    this.gainEnergy(unit, 20);

    if (role === "healer" && livingAllies.length) {
      var target = livingAllies.slice().sort(function (a, b) {
        return (a.hp / a.maxHp) - (b.hp / b.maxHp);
      })[0];
      var healPct = unit.kit.skill && unit.kit.skill.healPct ? unit.kit.skill.healPct : 0.8;
      var heal = this.healPlayer(target, this.getAtk(unit) * healPct);
      this.writeLog(unit.name + " supports " + target.name + " for " + heal + " HP.");
      return;
    }

    if (role === "buffer" && livingAllies.length) {
      var buff = (unit.kit.skill && unit.kit.skill.buff) || { dmgPct: 0.15, turns: 2 };
      this.applyBuffToTeam(unit, buff);
      return;
    }

    if (role === "shield" && livingAllies.length) {
      var shieldPct = unit.kit.skill && unit.kit.skill.shieldPct ? unit.kit.skill.shieldPct : 0.12;
      var shield = this.addShield(unit, unit.maxHp * shieldPct);
      var self = this;
      livingAllies.forEach(function (ally) {
        if (ally.uid !== unit.uid) {
          self.addShield(ally, shield);
        }
      });
      this.writeLog(unit.name + " shields the squad for " + shield + " each.");
      return;
    }

    if (role === "debuff" && livingEnemies.length) {
      var debuffTarget = this.rng.pick(livingEnemies);
      var dot = (unit.kit.skill && unit.kit.skill.dot) ||
        { type: "Exposed", multiplier: 0.6, turns: 2, element: unit.element };
      this.applyDot(debuffTarget, dot, unit);
      this.writeLog(unit.name + " hexes " + debuffTarget.name + ".");
      return;
    }

    if (livingEnemies.length) {
      var attackTarget = this.rng.pick(livingEnemies);
      var hit = this.calculateDamage(unit, attackTarget, unit.kit.basic.multiplier || 0.5, unit.element);
      this.writeLog(unit.name + " assists against " + attackTarget.name + " for " + hit.amount + " DMG.");
      this.damageEnemy(attackTarget, hit.amount, unit.element, 10, unit, hit);
    }
  };

  Battle.prototype.offFieldAutoAction = function (unit) {
    var self = this;
    var target = this.resolveTarget(null);
    if (!target) {
      return;
    }
    if (unit.kit.preferTargetStatus) {
      var preferred = this.getLiving("enemy").filter(function (enemy) {
        return self.hasStatus(enemy, unit.kit.preferTargetStatus);
      })[0];
      if (preferred) {
        target = preferred;
      }
    }
    if (unit.kit.autoOffFieldUltimate !== false && this.canUseUltimate(unit)) {
      this.useUltimate(unit, target);
      this.emit("allyAction", { actor: unit, actionId: "ultimate", target: target });
      return;
    }
    if (unit.kit.skill) {
      this.useSkill(unit, target);
      this.emit("allyAction", { actor: unit, actionId: "skill", target: target });
      return;
    }
    this.useBasic(unit, target);
    this.emit("allyAction", { actor: unit, actionId: "basic", target: target });
  };

  Battle.prototype.enemyTurn = function (unit) {
    if (!this.tickDots(unit)) {
      return;
    }

    if (this.hasStatus(unit, "frozen")) {
      this.writeLog(unit.name + " is Frozen and loses its turn.");
      this.removeStatus(unit, "frozen");
      return;
    }

    if (this.hasStatus(unit, "welt_imprison")) {
      this.writeLog(unit.name + " is Imprisoned and loses its turn.");
      this.removeStatus(unit, "welt_imprison");
      return;
    }

    if (unit.broken) {
      this.writeLog(unit.name + " is Broken and loses its turn.");
      unit.brokenTurns = (unit.brokenTurns || 1) - 1;
      if (unit.brokenTurns > 0) {
        this.writeLog(unit.name + " remains Broken.");
        return;
      }
      unit.broken = false;
      unit.toughness = unit.maxToughness;
      this.writeLog(unit.name + " recovers its Toughness.");
      return;
    }

    var targets = this.getTargetableAllies();
    if (!targets.length) {
      return;
    }
    unit.turnCount = (unit.turnCount || 0) + 1;

    var useSkill = unit.skill && unit.skill.every && unit.turnCount % unit.skill.every === 0;
    var move = useSkill ? unit.skill : unit.basic;
    var attackTargets = move.targets === "all" ? targets : [this.rng.pick(targets)];

    this.writeLog(unit.name + " uses " + move.name + ".");
    var self = this;
    attackTargets.forEach(function (target) {
      var hit = self.calculateDamage(unit, target, move.multiplier, unit.element);
      var tags = (hit.crit ? " [CRIT]" : "") + (hit.lucky ? " [LUCKY]" : "");
      self.writeLog(unit.name + " hits " + target.name + " for " + hit.amount + " DMG." + tags);
      if (target.side === "summon") {
        self.damageSummon(target, hit.amount, hit, unit);
      } else {
        self.damagePlayer(target, hit.amount, unit, hit);
      }
      if (move.dot && target.alive) {
        self.applyDot(target, move.dot, unit);
      }
    });
  };

  Battle.prototype.calculateDamage = function (attacker, target, multiplier, element) {
    var roller = attacker;
    if (attacker.side === "summon") {
      roller = this.players.filter(function (player) {
        return player.uid === attacker.ownerUid;
      })[0] || attacker;
    }

    var puppetDmgPct = 0;
    if (attacker.side === "player" || attacker.side === "summon") {
      this.puppets.forEach(function (puppet) {
        if (puppet.alive) {
          puppetDmgPct += puppet.teamDmgPct || 0;
        }
      });
    }
    var raw = this.getAtk(attacker) * multiplier;
    var bonuses = 1 + sumBuff(attacker, "dmgPct") + (attacker.dmgPct || 0) +
      (attacker.tempDmgPct || 0) + puppetDmgPct + sumStatusData(attacker, "dmgPct") +
      this.getZoneDamageBonus(attacker);
    var goldenAglaea = attacker.characterId === "aglaea" ? attacker : null;
    if (!goldenAglaea && attacker.side === "summon") {
      goldenAglaea = this.players.filter(function (player) {
        return player.uid === attacker.ownerUid && player.characterId === "aglaea";
      })[0] || null;
    }
    if (goldenAglaea && this.goldenEpicStacks > 0) {
      bonuses += (byStar([0.04, 0.05, 0.06, 0.07], goldenAglaea.star, 0.04) +
        0.02 * this.goldenEpicStacks) * (goldenAglaea.threads || 0);
    }
    if (roller && roller.equipment &&
        roller.equipment.indexOf("decapitation") !== -1 &&
        target && (target.boss || target.elite)) {
      bonuses += 0.25;
    }
    var attackerTalent = attacker.kit && attacker.kit.talent;
    if (attackerTalent && attackerTalent.exposedWeaknessThreshold &&
        this.getDistinctWeaknesses(target).length >=
          attackerTalent.exposedWeaknessThreshold) {
      bonuses += byStar(attackerTalent.exposedDmgPctByStar, attacker.star, 0);
    }
    var baitDefReduction = target.side === "enemy" ? this.getBaitDefReduction() : 0;
    var defReduction = clamp(sumStatusData(target, "defReduction") + baitDefReduction, 0, 0.9);
    var dmgTakenPct = sumStatusData(target, "dmgTakenPct");
    if (attacker.characterId === "welt") {
      dmgTakenPct += sumStatusData(target, "weltDmgTakenPct");
    }
    if (target.side === "enemy") {
      var defectSource = this.players.filter(function (player) {
        return player.alive && player.kit.talent &&
          player.kit.talent.defectDmgPctBaseByStar;
      })[0];
      if (defectSource) {
        var defectCount = (target.statuses || []).filter(function (status) {
          return status.id.indexOf("silverwolf_defect_") === 0;
        }).length;
        if (defectCount) {
          var synchronizedFrequency = this.players.filter(function (player) {
            return player.bonds && player.bonds.indexOf("Quantum Resonance") !== -1;
          }).length;
          var fatalPerDefect = byStar(
            defectSource.kit.talent.defectDmgPctBaseByStar,
            defectSource.star, 0) + byStar(
            defectSource.kit.talent.defectDmgPctPerFreqByStar,
            defectSource.star, 0) * synchronizedFrequency;
          dmgTakenPct += fatalPerDefect * defectCount;
        }
      }
    }
    var defIgnore = clamp(sumStatusData(attacker, "defIgnore"), 0, 0.9);
    var defense = 1000 / (1000 + this.getDef(target) * (1 - defReduction) * (1 - defIgnore));
    var elemental = target.weakness && target.weakness.indexOf(element) !== -1 ? 1.25 : 1.0;
    if (elemental === 1.0 && target.statuses) {
      target.statuses.forEach(function (status) {
        if (status.kind === "weakness" && status.data && status.data.element === element) {
          elemental = 1.25;
        }
      });
    }
    var broken = target.broken ? 1.1 : 1.0;
    var amount = raw * bonuses * defense * elemental * broken * (1 + dmgTakenPct);
    if (attacker.acheronAbyssScale) {
      amount *= attacker.acheronAbyssScale;
    }

    var crit = this.rng.next() < ((roller.critRate || 0) + sumBuff(roller, "critRate") +
      sumStatusData(roller, "critRate"));
    if (crit) {
      amount *= 1 + (roller.critDmg || 0) + sumBuff(roller, "critDmg") +
        sumStatusData(roller, "critDmg");
    }
    var lucky = this.rng.next() < ((roller.luckyRate || 0) + sumBuff(roller, "luckyRate") +
      sumStatusData(roller, "luckyRate"));
    if (lucky) {
      amount *= 1 + (roller.luckyDmg || 0) + sumBuff(roller, "luckyDmg") +
        sumStatusData(roller, "luckyDmg");
    }

    return {
      amount: Math.max(1, Math.floor(amount)),
      crit: crit,
      lucky: lucky
    };
  };

  Battle.prototype.recordBondDamage = function (attacker, amount) {
    if (!attacker || attacker.side !== "player" || !attacker.bondIds || !(amount > 0)) {
      return;
    }
    var self = this;
    attacker.bondIds.forEach(function (id) {
      self.bondDamage[id] = (self.bondDamage[id] || 0) + amount;
    });
  };

  Battle.prototype.recordDamage = function (uid, amount, element, meta, kind, source) {
    var sourceUid = null;
    var sourceCharacterId = null;
    var sourceSide = null;
    if (source) {
      sourceUid = source.uid;
      sourceSide = source.side || null;
      if (source.side === "summon" || source.side === "puppet") {
        var owner = this.players.filter(function (player) {
          return player.uid === source.ownerUid;
        })[0];
        sourceCharacterId = owner ? owner.characterId : (source.characterId || source.id || null);
      } else {
        sourceCharacterId = source.characterId || source.id || null;
      }
    }
    this.damageEventId++;
    this.damageEvents.push({
      id: this.damageEventId,
      uid: uid,
      amount: amount,
      element: element,
      crit: !!(meta && meta.crit),
      lucky: !!(meta && meta.lucky),
      kind: kind || "hit",
      sourceUid: sourceUid,
      sourceCharacterId: sourceCharacterId,
      sourceSide: sourceSide
    });
    if (this.damageEvents.length > 100) {
      this.damageEvents.shift();
    }
  };

  Battle.prototype.getAtk = function (unit) {
    if (unit.side === "enemy") {
      return unit.base.atk * (1 + sumStatusData(unit, "atkPct"));
    }
    if (unit.side === "summon") {
      var owner = this.players.filter(function (player) {
        return player.uid === unit.ownerUid;
      })[0];
      return owner ? this.getAtk(owner) : unit.base.atk;
    }
    var atk = unit.base.atk;
    if (unit.kit.talent && unit.kit.talent.spdToAtk) {
      var conversion = unit.kit.talent.spdToAtk +
        unit.spdBuffEvents * (unit.kit.talent.conversionPerSpdBuff || 0);
      atk += this.getSpd(unit) * conversion;
    }
    var atkPct = sumBuff(unit, "atkPct");
    if (unit.kit.empowerment && unit.kit.empowerment.atkPerThread) {
      atkPct += unit.threads * unit.kit.empowerment.atkPerThread;
    }
    if (unit.hiddenHand && unit.kit.talent && unit.kit.talent.hiddenHandAtkPct) {
      atkPct += unit.kit.talent.hiddenHandAtkPct;
    }
    atkPct += sumStatusData(unit, "atkPct");
    atk += sumStatusData(unit, "atkFlat");
    if (unit.side === "player") {
      var shieldOverHpTalent = this.players.filter(function (player) {
        return player.alive && player.kit.talent &&
          player.kit.talent.shieldOverHpAtkPctByStar;
      })[0];
      if (shieldOverHpTalent && (unit.shield || 0) > unit.maxHp) {
        atkPct += byStar(shieldOverHpTalent.kit.talent.shieldOverHpAtkPctByStar,
          shieldOverHpTalent.star, 0);
      }
    }
    return atk * (1 + atkPct);
  };

  Battle.prototype.getSpd = function (unit) {
    if (unit.side === "enemy") {
      return unit.base.spd * (1 + sumStatusData(unit, "spdPct"));
    }
    var flat = sumBuff(unit, "spd");
    if (unit.kit.empowerment && unit.kit.empowerment.spdPerThread) {
      flat += unit.threads * unit.kit.empowerment.spdPerThread;
    }
    if (unit.side === "summon" && unit.spdStacks && unit.spdStackAmount) {
      flat += unit.spdStacks * unit.spdStackAmount;
    }
    if (unit.completeCombustion && unit.kit.ultimate && unit.kit.ultimate.spdBonus) {
      flat += unit.kit.ultimate.spdBonus;
    }
    var total = unit.base.spd + flat;
    if (unit.position === "off") {
      var offFieldSpeed = unit.kit.offFieldSpeedByStar || [2, 2.5, 3, 3.5];
      total *= byStar(offFieldSpeed, unit.star, 1);
    }
    if (unit.interest && unit.kit.talent && unit.kit.talent.interestSpdPct) {
      total *= 1 + unit.interest * unit.kit.talent.interestSpdPct;
    }
    if (this.runSpdBonus) {
      total *= 1 + this.runSpdBonus;
    }
    return total;
  };

  Battle.prototype.getDef = function (unit) {
    return unit.base.def + sumBuff(unit, "def");
  };

  Battle.prototype.applyToughnessDamage = function (target, amount, attacker) {
    if (target.side !== "enemy") {
      return;
    }
    var efficiency = 1 + (attacker && attacker.breakEfficiency ? attacker.breakEfficiency : 0) +
      sumBuff(attacker, "breakEfficiency");
    if (attacker && attacker.completeCombustion && attacker.kit.ultimate &&
        attacker.kit.ultimate.breakEfficiencyBonus) {
      efficiency += attacker.kit.ultimate.breakEfficiencyBonus;
    }
    if (this.fugueUnit && this.fugueUnit.alive && attacker &&
        attacker.side !== "enemy" && attacker.characterId !== "fugue") {
      var weaknesses = this.getDistinctWeaknesses(target);
      if (weaknesses.indexOf(attacker.element) === -1) {
        efficiency *= 0.5;
      }
    }
    if (target.broken || target.toughness <= 0) {
      if (target.cloudToughness > 0) {
        var cloudBefore = target.cloudToughness;
        target.cloudToughness = Math.max(0,
          target.cloudToughness - amount * efficiency);
        var cloudReduced = cloudBefore - target.cloudToughness;
        if (cloudReduced > 0) {
          this.emit("toughnessReduced", {
            target: target,
            amount: cloudReduced,
            source: attacker,
            cloud: true
          });
        }
        if (target.cloudToughness === 0 && !target.cloudBroken) {
          target.cloudBroken = true;
          this.applyCloudBreakDamage(target, attacker);
        }
      }
      return;
    }
    var toughnessBefore = target.toughness;
    target.toughness = Math.max(0, target.toughness - amount * efficiency);
    var toughnessReduced = toughnessBefore - target.toughness;
    if (toughnessReduced > 0) {
      this.emit("toughnessReduced", {
        target: target,
        amount: toughnessReduced,
        source: attacker,
        cloud: false
      });
    }
    if (target.toughness === 0 && !target.broken && target.alive) {
      target.broken = true;
      target.brokenTurns = 1;
      this.players.forEach(function (player) {
        if (player.alive && player.kit.empowerment && player.kit.empowerment.brokenExtraTurns) {
          target.brokenTurns = Math.max(target.brokenTurns, 1 + player.kit.empowerment.brokenExtraTurns);
        }
      });
      var attackerTalent = attacker && attacker.kit && attacker.kit.talent
        ? attacker.kit.talent : null;
      var breakEffect = attackerTalent
        ? (attackerTalent.breakEffectByStar
          ? byStar(attackerTalent.breakEffectByStar, attacker.star, 0)
          : (attackerTalent.breakEffect || 0))
        : 0;
      breakEffect += this.bondMods.breakEffect;
      breakEffect += sumBuff(attacker, "breakEffect");
      var breakDmgBonus = attacker && attacker.completeCombustion && attacker.kit.ultimate &&
        attacker.kit.ultimate.breakDmgPctBonus ? attacker.kit.ultimate.breakDmgPctBonus : 0;
      var breakDamage = isFinite(target.maxHp)
        ? Math.floor(target.maxHp * 0.10 * (1 + breakEffect + breakDmgBonus))
        : 0;
      if (breakDamage > 0) {
        target.damageVersion = (target.damageVersion || 0) + 1;
        target.hp = Math.max(0, target.hp - breakDamage);
        this.recordDamage(target.uid, breakDamage, "Break", null, "break", attacker);
        this.recordBondDamage(attacker, breakDamage);
      }
      this.writeLog(target.name + " is Weakness-Broken" +
        (breakDamage > 0 ? " for " + breakDamage + " Break DMG." : " (infinite HP)."));
      this.emit("afterBreak", { attacker: attacker, target: target, breakDamage: breakDamage });
      var self = this;
      this.players.forEach(function (player) {
        var empowerment = player.kit.empowerment;
        if (!player.alive || !empowerment || !empowerment.breaksToAutoUlt) {
          return;
        }
        player.autoUltCount = (player.autoUltCount || 0) + 1;
        if (player.autoUltCount >= empowerment.breaksToAutoUlt) {
          player.autoUltCount = 0;
          var move = empowerment.autoAttack ||
            { name: "Supernova Overload", multiplier: 1.5, targets: "all", toughnessDamage: 10 };
          self.queueFollowUp({
            source: player,
            targets: move.targets || "all",
            multiplier: move.multiplier,
            toughnessDamage: move.toughnessDamage,
            allowExtra: false,
            log: player.name + " uses " + move.name + "."
          });
        }
      });
      if (!target.infiniteHp && target.hp === 0) {
        target.alive = false;
        this.writeLog(target.name + " is defeated.");
        this.emit("unitDefeated", { unit: target, killer: attacker });
        return;
      }
      this.writeLog(target.name + " will skip its next turn.");
    }
  };

  Battle.prototype.applyCloudBreakDamage = function (target, attacker) {
    if (!target || !target.alive) {
      return;
    }
    var attackerTalent = attacker && attacker.kit && attacker.kit.talent
      ? attacker.kit.talent : null;
    var breakEffect = attackerTalent
      ? (attackerTalent.breakEffectByStar
        ? byStar(attackerTalent.breakEffectByStar, attacker.star, 0)
        : (attackerTalent.breakEffect || 0))
      : 0;
    breakEffect += this.bondMods.breakEffect;
    breakEffect += sumBuff(attacker, "breakEffect");
    var breakDmgBonus = attacker && attacker.completeCombustion && attacker.kit.ultimate &&
      attacker.kit.ultimate.breakDmgPctBonus ? attacker.kit.ultimate.breakDmgPctBonus : 0;
    var breakDamage = isFinite(target.maxHp)
      ? Math.floor(target.maxHp * 0.10 * (1 + breakEffect + breakDmgBonus))
      : 0;
    if (breakDamage > 0) {
      target.damageVersion = (target.damageVersion || 0) + 1;
      target.hp = Math.max(0, target.hp - breakDamage);
      this.recordDamage(target.uid, breakDamage, "Break", null, "break", attacker);
      this.recordBondDamage(attacker, breakDamage);
    }
    this.writeLog(target.name + "'s 云火昭 breaks" +
      (breakDamage > 0 ? " for " + breakDamage + " Break DMG." : "."));
    this.emit("afterBreak", {
      attacker: attacker,
      target: target,
      breakDamage: breakDamage,
      secondary: true
    });
    if (!target.infiniteHp && target.hp === 0) {
      target.alive = false;
      this.writeLog(target.name + " is defeated.");
      this.emit("unitDefeated", { unit: target, killer: attacker });
    }
  };

  Battle.prototype.damageEnemy = function (target, amount, element, toughnessDamage, attacker, meta) {
    if (!target.alive) {
      return;
    }
    target.damageVersion = (target.damageVersion || 0) + 1;
    var tags = (meta && meta.crit ? " [CRIT]" : "") + (meta && meta.lucky ? " [LUCKY]" : "");
    if (target.infiniteHp) {
      this.writeLog(target.name + " takes " + amount + " " + element + " DMG" + tags + " (∞ HP).");
    } else {
      target.hp = Math.max(0, target.hp - amount);
      this.writeLog(target.name + " takes " + amount + " " + element + " DMG" + tags + " (" +
        target.hp + "/" + target.maxHp + " HP).");
    }
    this.recordDamage(target.uid, amount, element, meta, "hit", attacker);
    this.recordBondDamage(attacker, amount);
    if (!target.infiniteHp && target.hp === 0) {
      target.alive = false;
      this.writeLog(target.name + " is defeated.");
      this.emit("unitDefeated", { unit: target, killer: attacker });
      return;
    }
    this.applyToughnessDamage(target, toughnessDamage || 0, attacker);
  };

  Battle.prototype.executeEnemy = function (unit, target) {
    if (!unit || !target || !target.alive || target.infiniteHp ||
        !isFinite(target.maxHp)) {
      return 0;
    }
    var amount = target.hp;
    target.damageVersion = (target.damageVersion || 0) + 1;
    target.hp = 0;
    target.alive = false;
    this.recordDamage(target.uid, amount, unit.element, null, "execute", unit);
    this.recordBondDamage(unit, amount);
    this.writeLog(unit.name + " executes " + target.name + " for " + amount + " DMG.");
    this.emit("unitDefeated", { unit: target, killer: unit });
    this.checkEnd();
    return amount;
  };

  Battle.prototype.hasFuxuanFlips = function () {
    return this.players.some(function (player) {
      return player.alive && (player.fuxuanFlips || 0) > 0;
    });
  };

  Battle.prototype.checkFuxuanLowHp = function () {
    if (this.fuxuanShareActive) {
      return;
    }
    var source = this.players.filter(function (player) {
      return player.alive && player.kit.talent &&
        player.kit.talent.flipHealMissingPctByStar &&
        (player.fuxuanFlips || 0) > 0;
    })[0];
    if (!source) {
      return;
    }
    var threshold = source.kit.talent.lowHpThreshold || 0.30;
    var anyLow = this.getFrontlinePlayers().some(function (ally) {
      return ally.hp / Math.max(1, ally.maxHp) < threshold;
    });
    if (!anyLow) {
      return;
    }
    source.fuxuanFlips--;
    var pct = byStar(source.kit.talent.flipHealMissingPctByStar,
      source.star, 0);
    this.getFrontlinePlayers().forEach(function (ally) {
      var missing = Math.max(0, ally.maxHp - ally.hp);
      if (missing > 0) {
        this.healPlayer(ally, missing * pct);
      }
    }, this);
    this.writeLog(source.name + " consumes a Flip to restore the front line.");
  };

  Battle.prototype.damagePlayer = function (target, amount, attacker, meta, skipShare) {
    if (!skipShare && target.side === "player" && target.position === "on" &&
        attacker && attacker.side === "enemy") {
      var guard = this.players.filter(function (player) {
        return player.alive && player.characterId === "yunli" &&
          player.uid !== target.uid && (player.yunliSwordShields || 0) > 0;
      })[0];
      if (guard && attacker.yunliGuardAction !== this.actionCount) {
        attacker.yunliGuardAction = this.actionCount;
        guard.yunliSwordShields--;
        this.writeLog(guard.name + " consumes 1 Sword Shield to prevent " +
          target.name + " from taking damage.");
        this.useYunliCounter(guard, attacker);
        this.gainEnergy(guard,
          byStar(guard.kit.talent.energyEnemyByStar, guard.star, 20));
        return;
      }
    }
    if (!skipShare && target.side === "player" && target.position === "on") {
      var shareSource = this.players.filter(function (player) {
        return player.alive && player.kit.talent &&
          player.kit.talent.damageShareReductionByStar;
      })[0];
      if (shareSource) {
        var shareReduction = byStar(
          shareSource.kit.talent.damageShareReductionByStar,
          shareSource.star, 0);
        var sharedTotal = Math.max(1, Math.floor(amount * (1 - shareReduction)));
        var front = this.getFrontlinePlayers();
        if (front.length) {
          var baseShare = Math.floor(sharedTotal / front.length);
          var remainder = sharedTotal - baseShare * front.length;
          this.fuxuanShareActive = true;
          try {
            for (var f = 0; f < front.length; f++) {
              this.damagePlayer(front[f],
                baseShare + (front[f].uid === target.uid ? remainder : 0),
                attacker, meta, true);
            }
          } finally {
            this.fuxuanShareActive = false;
          }
          this.checkFuxuanLowHp();
          return;
        }
      }
    }

    var shieldedReduction = 0;
    if (target.shield > 0) {
      this.getLiving("player").forEach(function (ally) {
        if (ally.kit.empowerment && ally.kit.empowerment.shieldedDmgReduction) {
          shieldedReduction = Math.max(shieldedReduction, ally.kit.empowerment.shieldedDmgReduction);
        }
      });
    }
    var puppetReduction = 0;
    this.puppets.forEach(function (puppet) {
      if (puppet.alive) {
        puppetReduction += puppet.teamDmgReductionPct || 0;
      }
    });
    var talentReduction = 0;
    if (target.kit && target.kit.talent && target.kit.talent.dmgReductionMax) {
      if (target.completeCombustion) {
        talentReduction = target.kit.talent.dmgReductionMax;
      } else {
        var threshold = target.kit.talent.dmgReductionThresholdHpPct || 0.2;
        var missingHpPct = Math.max(0, 1 - target.hp / target.maxHp);
        talentReduction = Math.min(target.kit.talent.dmgReductionMax,
          missingHpPct * target.kit.talent.dmgReductionMax / Math.max(0.01, 1 - threshold));
      }
    }
    var reduction = clamp((target.dmgReduction || 0) + sumBuff(target, "dmgReduction") +
      shieldedReduction + talentReduction + puppetReduction, 0, 0.9);
    var reduced = Math.max(1, Math.floor(amount * (1 - reduction)));
    var shieldBefore = target.shield || 0;
    if (target.shield > 0) {
      var absorbed = Math.min(target.shield, reduced);
      target.shield -= absorbed;
      reduced -= absorbed;
      if (absorbed > 0) {
        this.writeLog(target.name + "'s Shield absorbs " + absorbed + " DMG (" +
          target.shield + " Shield left).");
      }
    }
    var hpBefore = target.hp;
    target.damageVersion = (target.damageVersion || 0) + 1;
    target.hp = Math.max(0, target.hp - reduced);
    if (target.hp === 0 && this.hasFuxuanFlips()) {
      target.hp = 1;
      this.writeLog(target.name + " is protected from lethal damage by Fu Xuan's Flip.");
    }
    this.gainEnergy(target, 10);
    var tags = (meta && meta.crit ? " [CRIT]" : "") + (meta && meta.lucky ? " [LUCKY]" : "");
    this.writeLog(target.name + " takes " + reduced + " DMG" + tags + " (" + target.hp + "/" +
      target.maxHp + " HP, " + Math.floor(target.energy) + " Energy).");
    this.recordDamage(target.uid, reduced, attacker ? attacker.element : "Physical", meta, "hit", attacker);

    if (target.hp === 0) {
      target.revives++;
      target.hp = Math.max(1, Math.floor(target.maxHp * 0.30));
      this.elapsedAV += 200;
      this.writeLog(target.name + " revives at 30% HP. +200 AV elapsed (" +
        Math.round(this.elapsedAV) + "/" + this.turnLimitAV + ").");
    }
    var hpLost = Math.max(0, hpBefore - target.hp);
    this.emit("playerDamaged", {
      target: target,
      amount: reduced,
      hpLost: hpLost,
      attacker: attacker,
      shieldBefore: shieldBefore
    });
  };

  Battle.prototype.gainEnergy = function (unit, amount) {
    if (!unit || unit.side !== "player") {
      return;
    }
    var gain = amount * (1 + this.bondMods.energyGainPct);
    var before = unit.energy;
    var rawEnergy = before + gain;
    var overflowMax = unit.kit && unit.kit.talent &&
      unit.kit.talent.overflowEnergyMax ? unit.kit.talent.overflowEnergyMax : 0;
    if (overflowMax > 0 && rawEnergy > unit.maxEnergy) {
      var overflowSpace = Math.max(0,
        overflowMax - (unit.saberOverflow || 0));
      var overflowGain = Math.min(overflowSpace,
        rawEnergy - unit.maxEnergy);
      if (overflowGain > 0) {
        unit.saberOverflow = (unit.saberOverflow || 0) + overflowGain;
      }
    }
    unit.energy = clamp(rawEnergy, 0, unit.maxEnergy);
    var gained = unit.energy - before;
    if (gained > 0) {
      this.emit("energyGained", { unit: unit, amount: gained });
    }
    if (unit.energy >= unit.maxEnergy && before < unit.maxEnergy &&
        unit.kit.talent && unit.kit.talent.dispelOnMaxEnergy) {
      var hadDebuff = (unit.statuses || []).some(function (status) {
        return status.kind === "debuff";
      });
      if (hadDebuff) {
        unit.statuses = unit.statuses.filter(function (status) {
          return status.kind !== "debuff";
        });
        this.writeLog(unit.name + " dispels debuffs.");
      }
    }
  };

  Battle.prototype.consumeHp = function (unit, amount, source, reason) {
    if (!unit || !unit.alive || !(amount > 0)) {
      return 0;
    }
    var before = unit.hp;
    unit.hp = Math.max(1, unit.hp - Math.floor(amount));
    var lost = before - unit.hp;
    if (lost > 0) {
      this.writeLog(unit.name + " consumes " + lost + " HP (" +
        (reason || "effect") + ").");
      this.emit("hpConsumed", {
        unit: unit,
        amount: lost,
        source: source || null,
        reason: reason || "effect"
      });
    }
    return lost;
  };

  Battle.prototype.healPlayer = function (unit, amount) {
    if (!unit || !unit.alive) {
      return 0;
    }
    var heal = Math.max(1, Math.floor(amount * (1 + this.bondMods.healPct)));
    var before = unit.hp;
    unit.hp = Math.min(unit.maxHp, unit.hp + heal);
    var healed = unit.hp - before;
    this.healingTally += healed;
    if (healed > 0) {
      this.emit("healed", { target: unit, amount: healed });
    }
    return healed;
  };

  Battle.prototype.addShield = function (unit, amount) {
    if (!unit || !unit.alive) {
      return 0;
    }
    var shield = Math.max(1, Math.floor(amount * (1 + this.bondMods.shieldPct +
      (unit.shieldPct || 0))));
    unit.shield = (unit.shield || 0) + shield;
    this.emit("shielded", { target: unit, amount: shield });
    return shield;
  };

  Battle.prototype.addShieldCapped = function (unit, amount, cap) {
    if (!unit || !unit.alive) {
      return 0;
    }
    var shield = Math.max(1, Math.floor(amount * (1 + this.bondMods.shieldPct +
      (unit.shieldPct || 0))));
    var before = unit.shield || 0;
    unit.shield = Math.max(before, Math.min(before + shield, cap));
    var added = unit.shield - before;
    if (added > 0) {
      this.emit("shielded", { target: unit, amount: added });
    }
    return added;
  };

  Battle.prototype.getBondmateShieldCap = function (owner) {
    var skill = owner.kit.skill || {};
    var raw = this.getAtk(owner) *
      byStar(skill.shieldAtkPctByStar || [0], owner.star, 0) +
      byStar(skill.shieldFlatByStar || [0], owner.star, 0);
    return raw * (1 + this.bondMods.shieldPct) * (skill.shieldCapMult || 3);
  };

  Battle.prototype.damageSummon = function (summon, amount, meta, attacker) {
    summon.damageVersion = (summon.damageVersion || 0) + 1;
    summon.hp = Math.max(0, summon.hp - amount);
    var tags = (meta && meta.crit ? " [CRIT]" : "") + (meta && meta.lucky ? " [LUCKY]" : "");
    this.writeLog(summon.name + " takes " + amount + " DMG" + tags + " (" + summon.hp + "/" +
      summon.maxHp + " HP).");
    this.recordDamage(summon.uid, amount, summon.element, meta, "hit", attacker);
    if (summon.hp === 0) {
      this.writeLog(summon.name + " is destroyed.");
      this.removeSummon(summon);
    }
  };

  Battle.prototype.removeSummon = function (summon) {
    if (!summon || !summon.alive) {
      return;
    }
    summon.alive = false;
    this.summons = this.summons.filter(function (candidate) {
      return candidate.uid !== summon.uid;
    });
    this.units = this.units.filter(function (candidate) {
      return candidate.uid !== summon.uid;
    });

    var owner = this.players.filter(function (player) {
      return player.uid === summon.ownerUid;
    })[0];
    if (owner) {
      this.gainEnergy(owner, 20);
      this.writeLog(summon.name + " disappears. " + owner.name + " gains 20 Energy.");
      if (owner.supremeStance) {
        this.endSupremeStance(false);
      }
    }
  };

  Battle.prototype.endSupremeStance = function (removeSummonToo) {
    var owner = this.players.filter(function (player) {
      return player.supremeStance;
    })[0];
    if (!owner) {
      return;
    }
    owner.supremeStance = false;
    this.units = this.units.filter(function (unit) {
      return !(unit.isCountdown && unit.countdownOwnerUid === owner.uid);
    });
    this.writeLog(owner.name + "'s Supreme Stance ends.");

    if (removeSummonToo !== false) {
      var summon = this.summons.filter(function (candidate) {
        return candidate.ownerUid === owner.uid && candidate.alive;
      })[0];
      if (summon) {
        this.writeLog(summon.name + " self-destructs.");
        this.removeSummon(summon);
      }
    }
  };

  Battle.prototype.startSupremeStance = function (owner) {
    owner.supremeStance = true;
    var countdown = this.units.filter(function (unit) {
      return unit.isCountdown && unit.countdownOwnerUid === owner.uid;
    })[0];

    if (!countdown) {
      countdown = {
        uid: "c" + (++this.uidCounter),
        side: "countdown",
        name: "Supreme Stance",
        initials: "SS",
        element: "Imaginary",
        color: "#ffd75e",
        base: { hp: 1, atk: 0, def: 0, spd: 100 },
        maxHp: 1,
        hp: 1,
        spd: 100,
        av: 10000 / 100,
        alive: true,
        isCountdown: true,
        countdownKind: "supremeStance",
        countdownOwnerUid: owner.uid,
        kit: { talent: {}, empowerment: null },
        buffs: [],
        statuses: []
      };
      this.units.push(countdown);
    } else {
      countdown.alive = true;
      countdown.av = 10000 / 100;
    }
    this.writeLog(owner.name + " enters Supreme Stance.");
  };

  Battle.prototype.startCompleteCombustion = function (owner) {
    owner.completeCombustion = true;
    var ultimate = owner.kit.ultimate;
    var countdown = this.units.filter(function (unit) {
      return unit.isCountdown && unit.countdownOwnerUid === owner.uid &&
        unit.countdownKind === "completeCombustion";
    })[0];
    var spd = ultimate.countdownSpd || 70;
    if (!countdown) {
      countdown = {
        uid: "c" + (++this.uidCounter),
        side: "countdown",
        name: ultimate.countdownName || "Complete Combustion",
        initials: "CC",
        element: "Fire",
        color: "#ff6b4a",
        base: { hp: 1, atk: 0, def: 0, spd: spd },
        maxHp: 1,
        hp: 1,
        spd: spd,
        av: 10000 / spd,
        alive: true,
        isCountdown: true,
        countdownKind: "completeCombustion",
        countdownOwnerUid: owner.uid,
        kit: { talent: {}, empowerment: null },
        buffs: [],
        statuses: []
      };
      this.units.push(countdown);
    } else {
      countdown.alive = true;
      countdown.av = 10000 / spd;
    }
    this.writeLog(owner.name + " enters Complete Combustion.");
  };

  Battle.prototype.endCompleteCombustion = function (owner) {
    if (!owner || !owner.completeCombustion) {
      return;
    }
    owner.completeCombustion = false;
    this.units = this.units.filter(function (unit) {
      return !(unit.isCountdown && unit.countdownOwnerUid === owner.uid &&
        unit.countdownKind === "completeCombustion");
    });
    this.writeLog(owner.name + " exits Complete Combustion.");
  };

  Battle.prototype.summonCompanion = function (owner, healPct) {
    var existing = this.summons.filter(function (summon) {
      return summon.ownerUid === owner.uid && summon.alive;
    })[0];
    if (existing) {
      if (healPct === undefined) {
        existing.hp = existing.maxHp;
        this.writeLog(existing.name + "'s HP is restored to full.");
      } else {
        var heal = Math.floor(existing.maxHp * healPct);
        existing.hp = Math.min(existing.maxHp, existing.hp + heal);
        this.writeLog(existing.name + " restores " + heal + " HP.");
      }
      return existing;
    }

    var talent = owner.kit.talent;
    var summonData = owner.kit.summon;
    var maxHp = Math.floor(owner.maxHp * talent.summonHpPct + talent.summonHpFlat);
    var speedPct = byStar(talent.summonSpdPctByStar, owner.star,
      talent.summonSpdPct);
    var spd = talent.summonFixedSpd !== undefined
      ? talent.summonFixedSpd
      : Math.max(1, this.getSpd(owner) * speedPct);
    var summon = {
      uid: "s" + (++this.uidCounter),
      side: "summon",
      summonKind: "memosprite",
      ownerUid: owner.uid,
      characterId: summonData.id || "summon",
      name: summonData.name,
      initials: summonData.initials,
      element: owner.element,
      base: { hp: maxHp, atk: 0, def: 0, spd: spd },
      maxHp: maxHp,
      hp: maxHp,
      av: 0,
      alive: true,
      kit: { talent: {}, empowerment: null },
      critRate: owner.critRate,
      critDmg: owner.critDmg,
      luckyRate: owner.luckyRate,
      luckyDmg: owner.luckyDmg,
      buffs: [],
      statuses: [],
      spdStacks: 0,
      spdStackAmount: talent.summonSpdStack || 0,
      spdStackMax: talent.summonSpdStackMax || 0,
      lastSeamAction: -1,
      damageVersion: 0
    };

    this.summons.push(summon);
    this.units.push(summon);
    this.writeLog(summon.name + " is summoned and its action is advanced by 100%.");
    return summon;
  };

  Battle.prototype.summonSpirit = function (owner, host) {
    var summonData = owner.kit && owner.kit.summon;
    if (!summonData) {
      return null;
    }
    var spd = byStar(summonData.spdByStar || [owner.base.spd], owner.star,
      owner.base.spd);
    var summon = {
      uid: "s" + (++this.uidCounter),
      side: "summon",
      summonKind: "spirit",
      ownerUid: owner.uid,
      hostUid: host ? host.uid : null,
      characterId: summonData.id || "spirit",
      name: summonData.name || "Spirit",
      initials: summonData.initials || "SP",
      element: summonData.element || owner.element,
      base: { hp: 0, atk: 0, def: 0, spd: spd },
      maxHp: 0,
      hp: 0,
      hasHp: false,
      targetable: false,
      av: 10000 / Math.max(1, spd),
      alive: true,
      kit: { talent: {}, empowerment: null },
      critRate: owner.critRate,
      critDmg: owner.critDmg,
      luckyRate: owner.luckyRate,
      luckyDmg: owner.luckyDmg,
      buffs: [],
      statuses: [],
      damageVersion: 0
    };
    this.summons.push(summon);
    this.units.push(summon);
    this.writeLog(summon.name + " is summoned for " + (host ? host.name : owner.name) + ".");
    return summon;
  };

  Battle.prototype.setJingYuanLordHits = function (owner, hits) {
    var lord = this.summons.filter(function (summon) {
      return summon.ownerUid === owner.uid && summon.alive &&
        summon.characterId === "lightningLord";
    })[0];
    if (!lord) {
      return;
    }
    var initialSpeed = byStar(owner.kit.summon.spdByStar, owner.star, 300);
    var newSpeed = initialSpeed + Math.max(0, hits - 5) * 50;
    var oldSpeed = Math.max(1, lord.base.spd || initialSpeed);
    if (lord.av > 0) {
      lord.av *= oldSpeed / newSpeed;
    }
    lord.base.spd = newSpeed;
    lord.lordHits = hits;
    if (hits >= 15) {
      lord.av = 0;
    }
  };

  Battle.prototype.addJingYuanLordHits = function (owner, amount) {
    var lord = this.summons.filter(function (summon) {
      return summon.ownerUid === owner.uid && summon.alive &&
        summon.characterId === "lightningLord";
    })[0];
    if (!lord || !(amount > 0)) {
      return 0;
    }
    var next = Math.min(15, (lord.lordHits || 5) + amount);
    this.setJingYuanLordHits(owner, next);
    return next;
  };

  Battle.prototype.useJingYuanLordTurn = function (summon, owner) {
    if (!owner.alive) {
      this.removeSummon(summon);
      return;
    }
    var hits = summon.lordHits || 5;
    var multiplier = byStar(owner.kit.talent.lordHitByStar, owner.star, 1.75);
    this.writeLog(summon.name + " unleashes " + hits + " Lightning-Lord hit(s).");
    for (var i = 0; i < hits; i++) {
      var living = this.getLiving("enemy");
      if (!living.length) {
        break;
      }
      var target = this.rng.pick(living);
      this.hitEnemy(summon, target, multiplier, 0, false);
      var adjacent = this.getLiving("enemy").filter(function (enemy) {
        return enemy.uid !== target.uid;
      })[0];
      if (adjacent) {
        this.hitEnemy(summon, adjacent, multiplier * 0.5, 0, false);
      }
    }
    summon.lordHits = 5;
    summon.base.spd = byStar(owner.kit.summon.spdByStar, owner.star, 300);
    this.advanceUnit(owner,
      byStar(owner.kit.talent.lordAdvanceByStar, owner.star, 0.50));
    this.sp = clamp(this.sp + 1, 0, this.maxSp);
    this.writeLog(owner.name + " advances after the Lightning-Lord and restores 1 Skill Point.");
  };

  Battle.prototype.spiritTurn = function (summon) {
    var owner = this.players.filter(function (player) {
      return player.uid === summon.ownerUid;
    })[0];
    var host = this.players.filter(function (player) {
      return player.uid === summon.hostUid;
    })[0];
    if (!owner || !owner.alive || !host || !host.alive) {
      this.removeSummon(summon);
      return;
    }
    var action = owner.kit.summon && owner.kit.summon.spiritAction;
    if (!action) {
      return;
    }
    var self = this;
    var frontline = this.getFrontlinePlayers();
    var cleansed = 0;
    frontline.forEach(function (ally) {
      cleansed += self.cleanseDebuffs(ally, action.cleanse === undefined ? 1 : action.cleanse);
    });
    if (cleansed > 0) {
      this.writeLog(summon.name + " cleanses " + cleansed + " debuff(s) from the front line.");
    }
    if (action.shieldAtkPctByStar || action.shieldFlatByStar) {
      var shield = this.getAtk(owner) *
        byStar(action.shieldAtkPctByStar || [0], owner.star, 0) +
        byStar(action.shieldFlatByStar || [0], owner.star, 0);
      var cap = this.getBondmateShieldCap(owner);
      var applied = 0;
      frontline.forEach(function (ally) {
        applied += self.addShieldCapped(ally, shield, cap);
      });
      this.writeLog(summon.name + " shields the front line for " + Math.floor(shield) +
        " (" + applied + " applied).");
    }
    var enemies = this.getLiving("enemy");
    if (enemies.length) {
      this.writeLog(summon.name + " launches a follow-up attack.");
      var physical = byStar(action.physicalAtkPctByStar || [1], owner.star, 1);
      var bondmateMultiplier = byStar(action.bondmateAtkPctByStar || [1], owner.star, 1);
      var toughness = action.toughnessDamage === undefined ? 20 : action.toughnessDamage;
      enemies.forEach(function (enemy) {
        self.hitEnemy(owner, enemy, physical, toughness, false);
        if (host.alive) {
          self.hitEnemy(host, enemy, bondmateMultiplier, 0, false);
        }
      });
    }
  };

  Battle.prototype.summonGarmentmaker = function (owner, healPct) {
    return this.summonCompanion(owner, healPct);
  };

  Battle.prototype.summonPuppet = function (owner, refresh) {
    var config = owner && owner.kit && owner.kit.puppet;
    if (!config) {
      return null;
    }
    var star = owner.star || 1;
    var existing = this.puppets.filter(function (puppet) {
      return puppet.ownerUid === owner.uid && puppet.alive;
    });
    var maxCount = config.maxCount || 3;
    var actions = byStar(config.actions, star, 2);
    if (existing.length >= maxCount) {
      if (refresh === false) {
        return null;
      }
      var target = existing.slice().sort(function (a, b) {
        return (a.actionsRemaining || 0) - (b.actionsRemaining || 0);
      })[0];
      if (!target) {
        return null;
      }
      target.actionsRemaining = actions;
      this.writeLog(owner.name + " refreshes " + target.name + " (" + actions + " actions).");
      return target;
    }
    var speed = byStar(config.speed, star, 150);
    var puppet = {
      uid: "f" + (++this.uidCounter),
      side: "puppet",
      summonKind: "action",
      ownerUid: owner.uid,
      name: config.name || "Fuyuan",
      initials: config.initials || "FY",
      element: config.element || owner.element,
      base: { hp: 0, atk: 0, def: 0, spd: speed },
      maxHp: 0,
      hp: 0,
      av: 10000 / speed,
      alive: true,
      actionsRemaining: actions,
      teamDmgPct: byStar(config.teamDmgPct, star, 0),
      teamDmgReductionPct: byStar(config.teamDmgReductionPct, star, 0),
      kit: { talent: {}, empowerment: null },
      buffs: [],
      statuses: []
    };
    this.puppets.push(puppet);
    this.units.push(puppet);
    this.writeLog(owner.name + " summons " + puppet.name + " (" + actions + " actions, " + speed + " SPD).");
    return puppet;
  };

  Battle.prototype.removePuppet = function (puppet) {
    if (!puppet) {
      return;
    }
    puppet.alive = false;
    this.puppets = this.puppets.filter(function (candidate) {
      return candidate.uid !== puppet.uid;
    });
    this.units = this.units.filter(function (candidate) {
      return candidate.uid !== puppet.uid;
    });
  };

  Battle.prototype.cleanseDebuffs = function (unit, count) {
    if (!unit || !unit.statuses || !unit.statuses.length) {
      return 0;
    }
    var ids = [];
    unit.statuses.forEach(function (status) {
      if (ids.length < count && status.kind === "debuff") {
        ids.push(status.id);
      }
    });
    var self = this;
    ids.forEach(function (id) {
      self.removeStatus(unit, id);
    });
    return ids.length;
  };

  Battle.prototype.performPuppetAction = function (puppet) {
    if (!puppet || !puppet.alive) {
      return;
    }
    var owner = this.players.filter(function (player) {
      return player.uid === puppet.ownerUid;
    })[0];
    var config = owner && owner.kit && owner.kit.puppet;
    if (!owner || !owner.alive || !config) {
      this.removePuppet(puppet);
      return;
    }
    var action = config.action || {};
    var star = owner.star || 1;
    var element = action.element || config.element || owner.element;
    var toughness = action.toughnessDamage === undefined ? 10 : action.toughnessDamage;
    this.writeLog(puppet.name + " acts for " + owner.name + ".");
    if (action.aoeMultiplier) {
      var aoe = byStar(action.aoeMultiplier, star, 0.5);
      var targets = this.getLiving("enemy").slice();
      for (var i = 0; i < targets.length; i++) {
        this.hitEnemy(owner, targets[i], aoe, toughness, false);
      }
    }
    if (action.extraMultiplier) {
      var enemies = this.getLiving("enemy");
      var preferred = enemies.filter(function (enemy) {
        return !enemy.broken && enemy.toughness > 0 && enemy.weakness &&
          enemy.weakness.indexOf(element) !== -1;
      });
      var pool = preferred.length ? preferred : enemies;
      if (pool.length) {
        this.hitEnemy(owner, this.rng.pick(pool), byStar(action.extraMultiplier, star, 0.5), toughness, false);
      }
    }
    if (action.healPct !== undefined || action.healFlat !== undefined) {
      var healAmount = this.getAtk(owner) * byStar(action.healPct, star, 0) +
        byStar(action.healFlat, star, 0);
      var healed = 0;
      var selfHeal = this;
      this.getLiving("player").forEach(function (ally) {
        healed += selfHeal.healPlayer(ally, healAmount);
      });
      if (healed > 0) {
        this.writeLog(puppet.name + " heals the squad for " + healed + " HP.");
      }
    }
    if (action.cleanse) {
      var removed = 0;
      var selfCleanse = this;
      this.getLiving("player").forEach(function (ally) {
        removed += selfCleanse.cleanseDebuffs(ally, action.cleanse);
      });
      if (removed > 0) {
        this.writeLog(puppet.name + " cleanses " + removed + " debuff(s).");
      }
    }
    if (action.energyGain) {
      this.gainEnergy(owner, action.energyGain);
    }
    puppet.actionsRemaining--;
    if (puppet.actionsRemaining <= 0) {
      this.removePuppet(puppet);
    }
  };

  Battle.prototype.puppetTurn = function (puppet) {
    this.performPuppetAction(puppet);
  };

  Battle.prototype.summonTurn = function (summon) {
    var lordOwner = this.players.filter(function (player) {
      return player.uid === summon.ownerUid;
    })[0];
    if (lordOwner && lordOwner.kit.summon &&
        lordOwner.kit.summon.type === "jingyuanLord") {
      this.useJingYuanLordTurn(summon, lordOwner);
      return;
    }
    if (summon.summonKind === "spirit") {
      this.spiritTurn(summon);
      return;
    }
    var owner = lordOwner;
    if (!owner || !owner.kit.summon) {
      return;
    }

    var summonData = owner.kit.summon;
    if (summonData.type === "evernightNight") {
      this.useEvernightNightTurn(summon, owner);
      return;
    }
    if (summonData.type === "trailMem") {
      this.useTrailMemTurn(summon, owner);
      return;
    }
    if (summonData.type === "netherwing") {
      this.useNetherwingTurn(summon, owner);
      return;
    }
    var target = this.resolveTarget(null);
    if (!target) {
      return;
    }

    var baseMultiplier = summonData.multiplier || 0;
    var healingPct = summonData.damageFromHealingPct;
    var clearPct = summonData.clearHealingTallyPct;
    if (owner.characterId === "hyacine" && this.goldenEpicStacks > 0 &&
        summonData.damageFromHealingPct) {
      healingPct = byStar(owner.kit.talent.goldenHealingPctByStar,
        owner.star, 0.25) + 0.05 * this.goldenEpicStacks;
      clearPct = 0.50;
    }
    if (healingPct) {
      var ownerAtk = Math.max(1, this.getAtk(owner));
      baseMultiplier += (this.healingTally * healingPct) / ownerAtk;
    }
    this.writeLog(summon.name + " uses " + summonData.skillName + ".");
    if (summonData.targets === "all") {
      var enemies = this.getLiving("enemy").slice();
      for (var i = 0; i < enemies.length; i++) {
        this.hitEnemy(summon, enemies[i], baseMultiplier, summonData.toughnessDamage, false);
      }
    } else {
      this.hitEnemy(summon, target, baseMultiplier, summonData.toughnessDamage, false);
      var adjacent = this.getLiving("enemy").filter(function (enemy) {
        return enemy.uid !== target.uid;
      })[0];
      if (adjacent) {
        this.hitEnemy(summon, adjacent, summonData.adjacentMultiplier, summonData.toughnessDamage, false);
      }
    }
    if (clearPct) {
      this.healingTally = Math.max(0, this.healingTally * (1 - clearPct));
      this.writeLog(summon.name + " clears " +
        Math.round(clearPct * 100) + "% of the healing tally.");
    }
    if (summonData.healMaxHpPct !== undefined || summonData.healMaxHpFlat !== undefined) {
      var summonHeal = owner.maxHp * (summonData.healMaxHpPct || 0) + (summonData.healMaxHpFlat || 0);
      var selfSummonHeal = this;
      this.getLiving("player").forEach(function (ally) {
        selfSummonHeal.healPlayer(ally, summonHeal);
      });
    }
    this.gainEnergy(owner, summonData.energyGain);
  };

  Battle.prototype.performElationSkill = function (unit, options) {
    if (!unit || !unit.alive || !unit.kit || !unit.kit.elationSkill) {
      return;
    }
    var skill = unit.kit.elationSkill;
    var enemies = this.getLiving("enemy");
    if (!enemies.length) {
      return;
    }
    var multiplier = byStar(skill.multiplierByStar || [skill.multiplier || 0],
      unit.star, skill.multiplier || 0);
    multiplier *= 1 + this.getElation(unit);
    if (skill.punchlineBonusPct) {
      var cap = skill.punchlineCap || 240;
      multiplier *= 1 + Math.min(this.punchline, cap) / cap * skill.punchlineBonusPct;
    }
    this.writeLog(unit.name + " uses " + skill.name + " (Elation Skill).");
    var targets = options && options.target && options.target.alive
      ? [options.target]
      : (skill.targets === "all" ? enemies.slice() : [enemies[0]]);
    var toughness = skill.toughnessDamage === undefined ? 20 : skill.toughnessDamage;
    for (var i = 0; i < targets.length; i++) {
      this.hitEnemy(unit, targets[i], multiplier, toughness, false);
    }
    if (skill.certifiedBangerGain) {
      this.gainCertifiedBanger(unit, skill.certifiedBangerGain, 2, unit);
    }
    this.emit("afterElationSkill", { unit: unit, skill: skill });
  };

  Battle.prototype.countdownTurn = function (countdown) {
    if (countdown.countdownKind === "robinConcerto") {
      this.writeLog("The Concerto countdown reaches zero.");
      countdown.alive = false;
      this.units = this.units.filter(function (unit) {
        return unit.uid !== countdown.uid;
      });
      var robinOwner = this.players.filter(function (player) {
        return player.uid === countdown.countdownOwnerUid;
      })[0];
      if (robinOwner) {
        this.endRobinConcerto(robinOwner);
      }
      return;
    }
    if (countdown.countdownKind === "completeCombustion") {
      this.writeLog("The Complete Combustion countdown reaches zero.");
      var owner = this.players.filter(function (player) {
        return player.uid === countdown.countdownOwnerUid;
      })[0];
      countdown.alive = false;
      this.units = this.units.filter(function (unit) {
        return unit.uid !== countdown.uid;
      });
      if (owner) {
        this.endCompleteCombustion(owner);
      }
      return;
    }
    this.writeLog("The Supreme Stance countdown reaches zero.");
    countdown.alive = false;
    this.units = this.units.filter(function (unit) {
      return unit.uid !== countdown.uid;
    });
    this.endSupremeStance(true);
  };

  Battle.prototype.canUseUltimate = function (unit) {
    var ultimate = unit.kit.ultimate;
    if (!ultimate) {
      return false;
    }
    if (ultimate.type === "completeCombustion" && unit.completeCombustion) {
      return false;
    }
    if (ultimate.trigger === "lowHp") {
      return unit.hp / unit.maxHp < (ultimate.hpThreshold || 0.05);
    }
    if (ultimate.resource) {
      return (unit.resources[ultimate.resource] || 0) >= (ultimate.resourceCost || 0);
    }
    return unit.energy >= (ultimate.energyCost || 0);
  };

  Battle.prototype.spendUltimate = function (unit, costOverride) {
    var ultimate = unit.kit.ultimate;
    if (ultimate.resource) {
      unit.resources[ultimate.resource] = Math.max(0,
        (unit.resources[ultimate.resource] || 0) - (ultimate.resourceCost || 0));
      return;
    }
    var cost = costOverride !== undefined ? costOverride : (ultimate.energyCost || 0);
    unit.energy = clamp(unit.energy - cost, 0, unit.maxEnergy);
  };

  Battle.prototype.getUltimateVariant = function (unit, roll) {
    var ultimate = unit.kit.ultimate;
    var enhanced = ultimate.enhanced;
    if (!enhanced) {
      return ultimate;
    }
    var takeEnhanced = false;
    if (enhanced.luckyRateScale !== undefined) {
      if (roll) {
        var scale = byStar(enhanced.luckyRateScale, unit.star, 1);
        takeEnhanced = this.rng.next() < (unit.luckyRate || 0) * scale;
      }
    } else if (enhanced.energyCost !== undefined) {
      takeEnhanced = unit.energy >= enhanced.energyCost;
    }
    if (!takeEnhanced) {
      return ultimate;
    }
    var variant = {};
    Object.keys(ultimate).forEach(function (key) {
      variant[key] = ultimate[key];
    });
    Object.keys(enhanced).forEach(function (key) {
      variant[key] = enhanced[key];
    });
    return variant;
  };

  Battle.prototype.getAvailableActions = function () {
    var unit = this.waitingForPlayer;
    if (!unit) {
      return [];
    }
    if (unit.passive) {
      return [];
    }
    var skill = unit.kit.skill || null;
    var ultimate = unit.kit.ultimate || null;
    var basic = unit.kit.basic || null;
    var spCost = skill ? (skill.spCost || 0) : 0;
    var ultimateReady = ultimate ? this.canUseUltimate(unit) : false;
    var canPaySkill = skill
      ? (this.sp >= spCost || (spCost > 0 && this.sp + unit.tempSp >= spCost))
      : false;
    var basicName = basic ? (basic.name || "Basic ATK") : "Basic ATK";
    if (basic && basic.enhanced && basic.enhanced.resourceCost) {
      var costSpec = basic.enhanced.resourceCost;
      if ((unit.resources[costSpec.resource] || 0) >= costSpec.amount) {
        basicName = basic.enhanced.name || basicName;
      }
    }
    var skillName = skill ? (skill.name || "Skill") : "";
    var skillReason = skill
      ? (canPaySkill ? "" : "Not enough Skill Points.")
      : "No Skill.";

    if (unit.completeCombustion) {
      if (basic && basic.enhanced) {
        basicName = basic.enhanced.name || basicName;
      }
      if (skill && skill.enhanced) {
        skillName = skill.enhanced.name || skillName;
        var enhancedCost = skill.enhanced.spCost !== undefined ? skill.enhanced.spCost : spCost;
        canPaySkill = this.sp >= enhancedCost || (enhancedCost > 0 && this.sp + unit.tempSp >= enhancedCost);
        skillReason = canPaySkill ? "" : "Not enough Skill Points.";
      }
    }

    if (unit.supremeStance && basic && basic.enhanced) {
      basicName = basic.enhanced.name;
      canPaySkill = false;
      skillReason = "Locked during Supreme Stance.";
    }

    var boothillStandoff = this.getBoothillStandoff
      ? this.getBoothillStandoff(unit) : null;
    if (basic && basic.type === "boothillBasic" && !boothillStandoff) {
      basicName = basic.normalName || basicName;
    }
    if (unit.kit.talent && unit.kit.talent.standoffLocksSkill && boothillStandoff) {
      canPaySkill = false;
      skillReason = "Locked during Standoff.";
    }
    var actions = [];
    if (basic) {
      actions.push({
        id: "basic",
        name: basicName,
        available: true,
        reason: "",
        needsTarget: basic.type !== "boothillBasic" || !boothillStandoff
      });
    }
    if (skill) {
      actions.push({
        id: "skill",
        name: skillName,
        available: canPaySkill,
        needsTarget: ["summon", "buff", "shield", "heal", "tiles", "bondmateShield", "sundaySkill", "himekoNovaSkill", "cerydraSkill", "luochaHeal", "silverWolfSkill", "robinConcerto", "hysilensSkill", "trailSkill"].indexOf(skill.type) === -1,
        reason: skillReason
      });
    }
    if (ultimate) {
      actions.push({
        id: "ultimate",
        name: this.getUltimateVariant(unit, false).name || ultimate.name || "Ultimate",
        available: ultimateReady,
        needsTarget: false,
        reason: ultimateReady ? "" : "Ultimate not ready."
      });
    }
    return actions;
  };

  Battle.prototype.performAction = function (actionId, targetUid, options) {
    options = options || {};
    if (this.status !== "active" || !this.waitingForPlayer) {
      return this.getState();
    }
    var unit = this.waitingForPlayer;
    var wasExtraTurn = !!unit.extraTurnActive;
    var action = this.getAvailableActions().filter(function (candidate) {
      return candidate.id === actionId;
    })[0];

    if (!action || !action.available) {
      return this.getState();
    }

    if (actionId === "ultimate") {
      return this.useUltimateFree(unit.uid, targetUid);
    }

    var target = this.resolveTarget(targetUid);

    if (actionId === "basic") {
      this.useBasic(unit, target);
    } else if (actionId === "skill") {
      this.useSkill(unit, target);
    }

    if (unit.summonTurns > 0 && unit.summonFreshAction !== this.actionCount) {
      this.garmentmakerAttack(unit, target);
      unit.summonTurns--;
      if (unit.summonTurns === 0) {
        this.writeLog("Garmentmaker returns to the thread.");
      }
    }

    this.emit("allyAction", { actor: unit, actionId: actionId, target: target });
    var turnContinues = (actionId === "skill" && unit.kit.skill &&
      unit.kit.skill.doesNotEndTurn && unit.alive && this.status === "active") ||
      (actionId === "skill" && unit.kit.skill &&
        unit.kit.skill.type === "archerSkill" && unit.archerCircuitActive &&
        unit.alive && this.status === "active");
    if (turnContinues) {
      if (options.autoStep === false) {
        return this.getState();
      }
      return this.step();
    }
    var actionAdvance = actionId === "skill" && unit.kit.skill.actionAdvance
      ? clamp(unit.kit.skill.actionAdvance, 0, 1) : 0;
    this.tickBuffs(unit);
    this.tickStatuses(unit);
    unit.tempDmgPct = 0;
    unit.tempDmgStacks = 0;
    this.actionCount++;
    unit.av = (10000 / this.getSpd(unit)) * (1 - actionAdvance);
    if (wasExtraTurn) {
      unit.extraTurnActive = false;
    }
    if (unit.extraTurns > 0) {
      unit.extraTurns--;
      unit.extraTurnActive = true;
      unit.av = 0;
    } else if (!wasExtraTurn && unit.extraTurnActive) {
      unit.av = 0;
    }
    this.waitingForPlayer = null;
    this.emit("turnEnd", { unit: unit });
    this.checkEnd();
    if (options.autoStep === false) {
      return this.getState();
    }
    return this.step();
  };

  Battle.prototype.resolveTarget = function (targetUid) {
    var living = this.getLiving("enemy");
    if (!living.length) {
      return null;
    }
    if (targetUid) {
      for (var i = 0; i < living.length; i++) {
        if (living[i].uid === targetUid) {
          return living[i];
        }
      }
    }
    return living[0];
  };

  Battle.prototype.useSaberBasic = function (unit, basic) {
    this.sp = clamp(this.sp + (basic.spGain || 0), 0, this.maxSp);
    this.gainEnergy(unit, basic.energyGain || 0);
    this.writeLog(unit.name + " uses " + basic.name + ".");
    var enemiesAtCast = this.getLiving("enemy");
    var enemyCountAtCast = enemiesAtCast.length;
    var mainMultiplier = byStar(basic.multiplierByStar, unit.star, basic.multiplier || 0);
    var i;
    for (i = 0; i < enemiesAtCast.length; i++) {
      this.hitEnemy(unit, enemiesAtCast[i], mainMultiplier, basic.toughnessDamage);
    }
    if (enemyCountAtCast === 1 || enemyCountAtCast === 2) {
      var extra = byStar(enemyCountAtCast === 1
        ? basic.oneEnemyBonusByStar
        : basic.twoEnemyBonusByStar, unit.star, 0);
      var bonusTargets = this.getLiving("enemy");
      for (i = 0; i < bonusTargets.length; i++) {
        this.hitEnemy(unit, bonusTargets[i], extra, basic.toughnessDamage, false);
      }
    }
    var stacks = unit.saberStacks || 0;
    if (stacks > 0) {
      this.gainEnergy(unit, stacks * (basic.energyPerResonance || 10));
      unit.saberStacks = 0;
      this.writeLog(unit.name + " removes " + stacks +
        " Core Resonance and restores energy.");
    }
  };

  Battle.prototype.useBasic = function (unit, target) {
    if (!target) {
      return;
    }
    var basic = unit.kit.basic;
    if (basic.type === "saberBasic") {
      this.useSaberBasic(unit, basic);
      return;
    }

    if (basic.type === "boothillBasic") {
      this.useBoothillBasic(unit, basic, target);
      return;
    }

    if (basic.type === "trailBasic") {
      this.useTrailBasic(unit, basic, target);
      return;
    }

    if (basic.type === "castoriceBasic") {
      this.useCastoriceBasic(unit, basic, target);
      return;
    }

    if (basic.enhanced && basic.enhanced.resourceCost) {
      var costSpec = basic.enhanced.resourceCost;
      var currentAmount = unit.resources[costSpec.resource] || 0;
      if (currentAmount >= costSpec.amount) {
        unit.resources[costSpec.resource] = currentAmount - costSpec.amount;
        var resourceBasic = basic.enhanced;
        this.sp = clamp(this.sp + (resourceBasic.spGain || 0), 0, this.maxSp);
        this.gainEnergy(unit, resourceBasic.energyGain || 0);
        this.writeLog(unit.name + " uses " + (resourceBasic.name || "an Enhanced Basic ATK") + ".");
        this.hitEnemy(unit, target, resourceBasic.multiplier,
          resourceBasic.toughnessDamage || basic.toughnessDamage, false);
        if (resourceBasic.otherMultiplier) {
          var otherEnemies = this.getLiving("enemy").filter(function (enemy) {
            return enemy.uid !== target.uid;
          });
          for (var oe = 0; oe < otherEnemies.length; oe++) {
            this.hitEnemy(unit, otherEnemies[oe], resourceBasic.otherMultiplier,
              resourceBasic.toughnessDamage || basic.toughnessDamage, false);
          }
        }
        return;
      }
    }

    if (unit.completeCombustion && basic.enhanced) {
      var combustionBasic = basic.enhanced;
      this.sp = clamp(this.sp + (combustionBasic.spGain || 0), 0, this.maxSp);
      this.gainEnergy(unit, combustionBasic.energyGain || 0);
      if (combustionBasic.healPct) {
        var healedSelf = this.healPlayer(unit, unit.maxHp * combustionBasic.healPct);
        this.writeLog(unit.name + " restores " + healedSelf + " HP.");
      }
      this.writeLog(unit.name + " uses " + (combustionBasic.name || "an Enhanced Basic ATK") + ".");
      this.hitEnemy(unit, target, combustionBasic.multiplier,
        combustionBasic.toughnessDamage || basic.toughnessDamage, false);
      return;
    }

    if (unit.supremeStance && basic.enhanced) {
      var enhanced = basic.enhanced;
      this.sp = clamp(this.sp + (enhanced.spGain || 0), 0, this.maxSp);
      this.gainEnergy(unit, enhanced.energyGain || 0);
      this.writeLog(unit.name + " uses " + enhanced.name + " (Joint ATK).");

      this.hitEnemy(unit, target, enhanced.multiplier, enhanced.toughnessDamage, false);
      var adjacentTarget = this.getLiving("enemy").filter(function (enemy) {
        return enemy.uid !== target.uid;
      })[0];
      if (adjacentTarget) {
        this.hitEnemy(unit, adjacentTarget, enhanced.adjacentMultiplier, enhanced.toughnessDamage, false);
      }

      var garmentmaker = this.summons.filter(function (summon) {
        return summon.ownerUid === unit.uid && summon.alive;
      })[0];
      if (garmentmaker) {
        this.hitEnemy(garmentmaker, target, enhanced.summonMultiplier, enhanced.toughnessDamage, false);
        if (adjacentTarget) {
          this.hitEnemy(garmentmaker, adjacentTarget, enhanced.summonAdjacentMultiplier, enhanced.toughnessDamage, false);
        }
      }
      return;
    }

    if (basic.enhanced && unit.hiddenHand) {
      var hiddenBasic = basic.enhanced;
      this.sp = clamp(this.sp + (hiddenBasic.spGain || 0), 0, this.maxSp);
      this.gainEnergy(unit, hiddenBasic.energyGain || 0);
      this.writeLog(unit.name + " uses " + (hiddenBasic.name || "an Enhanced Basic ATK") + ".");
      this.hitEnemy(unit, target, hiddenBasic.multiplier,
        hiddenBasic.toughnessDamage || basic.toughnessDamage, false);
      var hiddenAdjacent = this.getLiving("enemy").filter(function (enemy) {
        return enemy.uid !== target.uid;
      })[0];
      if (hiddenAdjacent && hiddenBasic.adjacentMultiplier) {
        this.hitEnemy(unit, hiddenAdjacent, hiddenBasic.adjacentMultiplier,
          hiddenBasic.toughnessDamage || basic.toughnessDamage, false);
      }
      unit.hiddenHand = false;
      return;
    }

    this.sp = clamp(this.sp + (basic.spGain || 0), 0, this.maxSp);
    this.gainEnergy(unit, basic.energyGain || 0);

    if (unit.kit.talent && unit.kit.talent.followUpsForEnhanced &&
        unit.followUps >= unit.kit.talent.followUpsForEnhanced) {
      unit.followUps = 0;
      this.writeLog(unit.name + " uses an Enhanced Basic ATK.");
      var living = this.getLiving("enemy");
      for (var i = 0; i < living.length; i++) {
        this.hitEnemy(unit, living[i], unit.kit.talent.enhancedBasicMultiplier, basic.toughnessDamage, false);
      }
      return;
    }

    this.writeLog(unit.name + " uses " + basic.name + ".");
    var basicMultiplier = basic.multiplierByStar
      ? byStar(basic.multiplierByStar, unit.star, basic.multiplier)
      : basic.multiplier;
    this.hitEnemy(unit, target, basicMultiplier, basic.toughnessDamage);
    if (basic.punchlineGain) {
      this.gainPunchline(unit, basic.punchlineGain);
    }
    if (basic.discardTileFromLeast) {
      this.discardLeastTile(unit);
    }
  };

  Battle.prototype.spendSkillPoints = function (unit, spCost) {
    if (!spCost || spCost <= 0) {
      return 0;
    }
    var remaining = spCost;
    var teamSpent = Math.min(this.sp, remaining);
    if (teamSpent > 0) {
      this.sp = clamp(this.sp - teamSpent, 0, this.maxSp);
      remaining -= teamSpent;
    }
    var tempSpent = 0;
    while (remaining > 0 && unit.tempSp > 0) {
      unit.tempSp--;
      remaining--;
      tempSpent++;
    }
    if (tempSpent > 0) {
      this.writeLog(unit.name + " spends " + tempSpent + " temporary Skill Point" +
        (tempSpent === 1 ? "" : "s") + ".");
    }
    if (remaining > 0) {
      this.writeLog(unit.name + " could not pay the full Skill Point cost.");
    }
    if (teamSpent > 0) {
      var refundSource = this.getLiving("player").filter(function (ally) {
        return ally.kit.talent && ally.kit.talent.spRefundChance;
      })[0];
      if (refundSource && this.rng.next() < refundSource.kit.talent.spRefundChance) {
        this.sp = clamp(this.sp + 1, 0, this.maxSp);
        this.writeLog(refundSource.name + " refunds 1 Skill Point.");
      }
      this.emit("spSpent", { unit: unit, amount: teamSpent });
    }
    return spCost - remaining;
  };

  Battle.prototype.isElationUnit = function (unit) {
    return !!(unit && unit.bonds && unit.bonds.indexOf("Elation") !== -1);
  };

  Battle.prototype.getPunchline = function () {
    return this.punchline;
  };

  Battle.prototype.getElationFollowUpBonus = function (source) {
    if (!source || !this.isElationUnit(source)) {
      return 0;
    }
    var bonus = 0;
    this.getLiving("player").forEach(function (player) {
      if (player.kit.empowerment && player.kit.empowerment.elationFollowUpDmgPct) {
        bonus = Math.max(bonus, player.kit.empowerment.elationFollowUpDmgPct);
      }
    });
    return bonus;
  };

  Battle.prototype.gainPunchline = function (unit, amount, reason) {
    if (!(amount > 0)) {
      return this.punchline;
    }
    if (unit && !this.isElationUnit(unit)) {
      this.writeLog((unit.name || "Unit") + " cannot generate Punchline without an Elation bond.");
      return this.punchline;
    }
    this.punchline += amount;
    this.writeLog((unit ? unit.name + " gains " : "Team gains ") + amount + " Punchline (" +
      this.punchline + " total)." + (reason ? " " + reason : ""));
    this.emit("punchlineGained", { unit: unit || null, amount: amount });
    return this.punchline;
  };

  Battle.prototype.spendPunchline = function (unit, amount) {
    if (!(amount > 0) || this.punchline < amount) {
      return false;
    }
    if (unit && !this.isElationUnit(unit)) {
      return false;
    }
    this.punchline -= amount;
    this.writeLog((unit ? unit.name + " spends " : "Team spends ") + amount + " Punchline (" +
      this.punchline + " left).");
    return true;
  };

  Battle.prototype.getElation = function (unit) {
    if (!unit) {
      return 0;
    }
    var elation = unit.elation || 0;
    if (unit.kit && unit.kit.talent && unit.kit.talent.elationFromCritDmgPct) {
      elation += (unit.critDmg || 0) *
        unit.kit.talent.elationFromCritDmgPct;
    }
    elation += sumStatusData(unit, "elation");
    return elation;
  };

  Battle.prototype.getZoneDamageBonus = function (attacker) {
    if (!attacker || attacker.side === "enemy") {
      return 0;
    }
    var bonus = 0;
    var self = this;
    this.players.forEach(function (player) {
      if (!player.alive || !self.hasStatus(player, "blade_zone") ||
          !player.kit || !player.kit.zone) {
        return;
      }
      var zone = player.kit.zone;
      bonus += zone.teamDmgPctByStar
        ? byStar(zone.teamDmgPctByStar, player.star, 0)
        : (zone.teamDmgPct || 0);
      if (attacker.uid === player.uid) {
        bonus += zone.selfDmgPctByStar
          ? byStar(zone.selfDmgPctByStar, player.star, 0)
          : (zone.selfDmgPct || 0);
      }
    });
    return bonus;
  };

  Battle.prototype.getZoneUltimateDamageBonus = function (attacker) {
    if (!attacker || attacker.side === "enemy") {
      return 0;
    }
    var bonus = 0;
    var self = this;
    this.players.forEach(function (player) {
      if (!player.alive || !self.hasStatus(player, "blade_zone") ||
          !player.kit || !player.kit.zone) {
        return;
      }
      var zone = player.kit.zone;
      bonus += zone.ultimateDmgPctByStar
        ? byStar(zone.ultimateDmgPctByStar, player.star, 0)
        : (zone.ultimateDmgPct || 0);
    });
    return bonus;
  };

  Battle.prototype.deployZone = function (unit) {
    var zone = unit && unit.kit && unit.kit.zone;
    if (!zone) {
      return;
    }
    this.applyStatus(unit, {
      id: "blade_zone",
      name: zone.name || "Zone",
      kind: "buff",
      stacks: 1,
      maxStacks: 1,
      turns: zone.turns || 3,
      sourceUid: unit.uid
    });
    var self = this;
    this.getLiving("enemy").forEach(function (enemy) {
      self.applyStatus(enemy, {
        id: "balefire_bind",
        name: "Balefire Bind",
        kind: "debuff",
        turns: zone.balefireTurns || 4,
        sourceUid: unit.uid,
        data: {
          defReduction: zone.balefireDefReduction || 0.2,
          dmgTakenPct: zone.balefireDmgTakenPct || 0.3
        }
      });
    });
    this.writeLog(unit.name + " deploys " + (zone.name || "Zone") + ".");
  };

  Battle.prototype.getAshveilBaitTarget = function () {
    for (var i = 0; i < this.enemies.length; i++) {
      if (this.enemies[i].alive && this.hasStatus(this.enemies[i], "ashveil_bait")) {
        return this.enemies[i];
      }
    }
    return null;
  };

  Battle.prototype.setAshveilBait = function (unit, target) {
    if (!unit || !target || !target.alive) {
      return this.getAshveilBaitTarget();
    }
    var self = this;
    this.enemies.forEach(function (enemy) {
      if (self.hasStatus(enemy, "ashveil_bait")) {
        self.removeStatus(enemy, "ashveil_bait");
      }
    });
    this.applyStatus(target, {
      id: "ashveil_bait",
      name: "Bait",
      kind: "debuff",
      turns: null,
      sourceUid: unit.uid
    });
    this.writeLog(target.name + " is marked as Bait.");
    return target;
  };

  Battle.prototype.ensureAshveilBait = function (unit) {
    var current = this.getAshveilBaitTarget();
    if (current) {
      return current;
    }
    var enemies = this.getLiving("enemy");
    if (!enemies.length) {
      return null;
    }
    var lowest = enemies.slice().sort(function (a, b) {
      return a.hp - b.hp;
    })[0];
    return this.setAshveilBait(unit, lowest);
  };

  Battle.prototype.getBaitDefReduction = function () {
    var bait = this.getAshveilBaitTarget();
    if (!bait) {
      return 0;
    }
    var status = this.getStatus(bait, "ashveil_bait");
    var owner = this.players.filter(function (player) {
      return player.uid === status.sourceUid;
    })[0];
    if (!owner || !owner.kit || !owner.kit.talent ||
        !owner.kit.talent.baitDefReductionByStar) {
      return 0;
    }
    return byStar(owner.kit.talent.baitDefReductionByStar, owner.star, 0);
  };

  Battle.prototype.addInterest = function (unit, amount) {
    if (!unit || !(amount > 0)) {
      return;
    }
    unit.interest = Math.min(10, (unit.interest || 0) + amount);
    var talent = unit.kit && unit.kit.talent;
    if (talent && talent.interestCritDmgByStar) {
      unit.interestCritStacks = Math.min(6, (unit.interestCritStacks || 0) + amount);
      var critDmg = unit.interestCritStacks *
        byStar(talent.interestCritDmgByStar, unit.star, 0);
      this.applyStatus(unit, {
        id: "gilgamesh_interest_crit",
        name: "Interest (CRIT DMG)",
        kind: "buff",
        stacks: 1,
        maxStacks: 1,
        turns: null,
        sourceUid: unit.uid,
        data: { critDmg: critDmg }
      });
    }
    this.writeLog(unit.name + " gains " + amount + " Interest (" +
      unit.interest + "/10).");
  };

  Battle.prototype.grantExtraTurn = function (unit) {
    if (!unit || !unit.alive) {
      return;
    }
    if (this.waitingForPlayer && this.waitingForPlayer.uid === unit.uid) {
      unit.extraTurns = (unit.extraTurns || 0) + 1;
      this.writeLog(unit.name + " gains an extra turn.");
      return;
    }
    if (!unit.extraTurnActive) {
      unit.extraTurnActive = true;
      unit.av = 0;
      this.writeLog(unit.name + " gains an extra turn.");
    }
  };

  Battle.prototype.getCertifiedBanger = function (unit) {
    var status = this.getStatus(unit, "certified_banger");
    return status ? (status.stacks || 0) : 0;
  };

  Battle.prototype.gainCertifiedBanger = function (unit, amount, turns, source) {
    if (!unit || !unit.alive || !(amount > 0)) {
      return 0;
    }
    this.applyStatus(unit, {
      id: "certified_banger",
      name: "Certified Banger",
      kind: "buff",
      stacks: amount,
      maxStacks: 999,
      turns: turns === undefined ? 2 : turns,
      sourceUid: source ? source.uid : null
    });
    this.emit("certifiedBangerGained", { unit: unit, amount: amount, source: source || null });
    return amount;
  };

  Battle.prototype.consumeCertifiedBanger = function (unit, amount) {
    var status = this.getStatus(unit, "certified_banger");
    if (!status || !(amount > 0)) {
      return 0;
    }
    var spent = Math.min(status.stacks || 0, amount);
    status.stacks = (status.stacks || 0) - spent;
    if (status.stacks <= 0) {
      this.removeStatus(unit, "certified_banger");
    }
    return spent;
  };

  Battle.prototype.buffEffective = function (source, buff) {
    var effective = {};
    Object.keys(buff).forEach(function (key) {
      effective[key] = buff[key];
    });
    if (source.kit.empowerment && source.kit.empowerment.buffBreakEfficiency) {
      effective.breakEfficiency = (effective.breakEfficiency || 0) + source.kit.empowerment.buffBreakEfficiency;
    }
    return effective;
  };

  Battle.prototype.buffParts = function (effective, buff) {
    var parts = [];
    BUFF_STATS.forEach(function (stat) {
      if (typeof effective[stat] === "number" && effective[stat] !== 0) {
        if (FLAT_BUFFS[stat]) {
          parts.push("+" + effective[stat] + " " + BUFF_LABELS[stat]);
        } else {
          parts.push("+" + Math.round(effective[stat] * 100) + "% " + BUFF_LABELS[stat]);
        }
      }
    });
    if (buff.spGain) {
      parts.push("+" + buff.spGain + " SP");
    }
    return parts;
  };

  Battle.prototype.applyBuffToUnit = function (source, ally, buff) {
    var self = this;
    var effective = this.buffEffective(source, buff);
    BUFF_STATS.forEach(function (stat) {
      if (typeof effective[stat] === "number" && effective[stat] !== 0) {
        ally.buffs.push({ stat: stat, amount: effective[stat], turns: buff.turns || 2, appliedOnAction: self.actionCount });
      }
    });
    if (effective.spd) {
      ally.spdBuffEvents++;
      if (ally.kit.empowerment && ally.kit.empowerment.maxThreads) {
        ally.threads = Math.min(ally.kit.empowerment.maxThreads, ally.threads + 1);
      }
    }
  };

  Battle.prototype.applyBuffToTeam = function (source, buff) {
    var self = this;
    this.getLiving("player").forEach(function (ally) {
      self.applyBuffToUnit(source, ally, buff);
    });
    if (buff.spGain) {
      this.sp = clamp(this.sp + buff.spGain, 0, this.maxSp);
    }
    var effective = this.buffEffective(source, buff);
    var parts = this.buffParts(effective, buff);
    this.writeLog(source.name + " buffs the squad: " + parts.join(", ") + " (" +
      (buff.turns || 2) + " turns).");
  };

  Battle.prototype.useBondmateShieldSkill = function (unit, skill, spCost) {
    this.spendSkillPoints(unit, spCost);
    this.gainEnergy(unit, skill.energyGain || 0);
    this.writeLog(unit.name + " uses " + skill.name + ".");
    var self = this;
    var candidates = this.getFrontlinePlayers().slice().sort(function (a, b) {
      return self.getAtk(b) - self.getAtk(a);
    });
    var bondmate = candidates[0] || null;
    var previousUid = unit.bondmateUid;
    this.players.forEach(function (player) {
      if ((!bondmate || player.uid !== bondmate.uid) &&
          self.hasStatus(player, "souldragon_bond")) {
        self.removeStatus(player, "souldragon_bond");
      }
    });
    if (previousUid && (!bondmate || previousUid !== bondmate.uid)) {
      this.summons.filter(function (summon) {
        return summon.summonKind === "spirit" && summon.ownerUid === unit.uid;
      }).forEach(function (summon) {
        self.removeSummon(summon);
      });
    }
    if (bondmate) {
      unit.bondmateUid = bondmate.uid;
      var atkFlat = this.getAtk(unit) *
        (byStar(skill.bondmateAtkPctByStar || [0], unit.star, 0) +
          0.05 * (this.goldenEpicStacks || 0));
      this.applyStatus(bondmate, {
        id: "souldragon_bond",
        name: "Bondmate",
        kind: "buff",
        stacks: 1,
        maxStacks: 1,
        turns: null,
        sourceUid: unit.uid,
        data: { atkFlat: atkFlat }
      });
      this.writeLog(bondmate.name + " becomes the Bondmate (+" +
        Math.floor(atkFlat) + " ATK).");
      var spirit = this.summons.filter(function (summon) {
        return summon.summonKind === "spirit" && summon.ownerUid === unit.uid &&
          summon.alive;
      })[0];
      if (!spirit || spirit.hostUid !== bondmate.uid) {
        if (spirit) {
          this.removeSummon(spirit);
        }
        this.summonSpirit(unit, bondmate);
      }
    } else {
      unit.bondmateUid = null;
    }
    var shield = this.getAtk(unit) *
      byStar(skill.shieldAtkPctByStar || [0], unit.star, 0) +
      byStar(skill.shieldFlatByStar || [0], unit.star, 0);
    var cap = this.getBondmateShieldCap(unit);
    var applied = 0;
    this.getFrontlinePlayers().forEach(function (ally) {
      applied += self.addShieldCapped(ally, shield, cap);
    });
    this.writeLog(unit.name + " shields the front line for " + Math.floor(shield) +
      " (" + applied + " applied).");
  };

  Battle.prototype.useBaitStrikeSkill = function (unit, skill, target, spCost) {
    if (!target || !target.alive) {
      return;
    }
    this.spendSkillPoints(unit, spCost);
    this.gainEnergy(unit, skill.energyGain || 0);
    this.writeLog(unit.name + " uses " + skill.name + ".");
    var wasBait = this.hasStatus(target, skill.baitStatusId || "ashveil_bait");
    if (skill.autoBaitIfMissing && !this.getAshveilBaitTarget()) {
      this.ensureAshveilBait(unit);
    }
    if (skill.markBait) {
      this.setAshveilBait(unit, target);
    }
    var base = byStar(skill.multiplierByStar || [skill.multiplier || 1],
      unit.star, skill.multiplier || 1);
    this.hitEnemy(unit, target, base, skill.toughnessDamage);
    if (wasBait && skill.baitBonusByStar) {
      this.hitEnemy(unit, target, byStar(skill.baitBonusByStar, unit.star, 0),
        skill.toughnessDamage);
    }
    if (unit.position === "off" && skill.offFieldGluttonyGain) {
      unit.gluttony = Math.min((unit.kit.talent && unit.kit.talent.maxGluttony) || 16,
        (unit.gluttony || 0) + skill.offFieldGluttonyGain);
    }
  };

  Battle.prototype.useJingliuBladeSkill = function (unit, skill, target, spCost) {
    if (!target || !target.alive) {
      return;
    }
    var self = this;
    this.spendSkillPoints(unit, spCost);
    this.gainEnergy(unit, skill.energyGain || 0);

    if (!unit.jingliuForm) {
      unit.jingliuForm = true;
      this.applyStatus(unit, {
        id: "jingliu_form",
        name: "Frostbane",
        kind: "buff",
        stacks: 1,
        maxStacks: 1,
        turns: null,
        sourceUid: unit.uid,
        data: {
          critRate: 0.50,
          critDmg: byStar(skill.formCritDmgByStar, unit.star, 2.20)
        }
      });
      this.writeLog(unit.name + " enters the Frostbane state.");
    }

    this.consumeHp(unit, unit.maxHp * (skill.selfHpCostPct || 0.33),
      unit, "skill");
    var teamCrit = byStar(skill.teamCritDmgByStar, unit.star, 0);
    this.getLiving("player").forEach(function (ally) {
      self.applyStatus(ally, {
        id: "jingliu_coldmoon",
        name: "Cold Moon",
        kind: "buff",
        stacks: 1,
        maxStacks: 1,
        turns: skill.teamCritTurns || 3,
        sourceUid: unit.uid,
        data: { critDmg: teamCrit }
      });
    });

    var bloodflameCount = this.players.filter(function (player) {
      return player.alive &&
        ((player.bondIds && player.bondIds.indexOf("bloodflame") !== -1) ||
          (player.bonds && player.bonds.indexOf("Bloodflame") !== -1));
    }).length;
    if (bloodflameCount > 0) {
      var drainPct = skill.bloodflameHpDrainPct || 0.02;
      this.getFrontlinePlayers().forEach(function (ally) {
        self.consumeHp(ally, ally.maxHp * drainPct * bloodflameCount,
          unit, "bloodflame");
      });
    }

    this.writeLog(unit.name + " uses " + skill.name + ".");
    var atk = Math.max(1, this.getAtk(unit));
    var multiplier = (unit.maxHp *
      byStar(skill.maxHpMultByStar, unit.star, 0)) / atk;
    this.hitEnemy(unit, target, multiplier, skill.toughnessDamage);
    if (skill.adjacentMaxHpMultByStar) {
      var adjacent = this.getLiving("enemy").filter(function (enemy) {
        return enemy.uid !== target.uid;
      })[0];
      if (adjacent) {
        var adjacentMultiplier = (unit.maxHp *
          byStar(skill.adjacentMaxHpMultByStar, unit.star, 0)) / atk;
        this.hitEnemy(unit, adjacent, adjacentMultiplier,
          skill.adjacentToughnessDamage !== undefined
            ? skill.adjacentToughnessDamage
            : skill.toughnessDamage);
      }
    }
  };

  Battle.prototype.useAnaxaSkill = function (unit, skill, target, isExtra) {
    if (!target || !target.alive) {
      var initialPool = this.getLiving("enemy");
      if (!initialPool.length) {
        return;
      }
      target = this.rng.pick(initialPool);
    }
    var self = this;
    var enemiesAtCast = this.getLiving("enemy").length;
    var savedTemp = unit.tempDmgPct || 0;
    unit.tempDmgPct = savedTemp + (skill.enemyCountDmgPct || 0.20) *
      enemiesAtCast;
    var hitTargets = {};
    var multiplier = this.goldenEpicStacks > 0
      ? byStar(skill.goldenMultiplierByStar || skill.multiplierByStar,
        unit.star, 1.2) + 0.30 * this.goldenEpicStacks
      : byStar(skill.multiplierByStar, unit.star, skill.multiplier || 0);
    this.hitEnemy(unit, target, multiplier, skill.toughnessDamage);
    hitTargets[target.uid] = true;
    this.applyRandomWeakness(target, unit);

    var extraHits = byStar(skill.extraHitCountByStar, unit.star, 0);
    var extraToughness = skill.extraToughnessDamage !== undefined
      ? skill.extraToughnessDamage
      : skill.toughnessDamage;
    for (var i = 0; i < extraHits; i++) {
      var living = this.getLiving("enemy");
      if (!living.length) {
        break;
      }
      var unhit = living.filter(function (enemy) {
        return !hitTargets[enemy.uid];
      });
      var pool = unhit.length ? unhit : living;
      var hitTarget = this.rng.pick(pool);
      this.hitEnemy(unit, hitTarget, multiplier, extraToughness);
      hitTargets[hitTarget.uid] = true;
      this.applyRandomWeakness(hitTarget, unit);
    }
    unit.tempDmgPct = savedTemp;

    if (!isExtra) {
      var threshold = (unit.kit.talent &&
        unit.kit.talent.exposedWeaknessThreshold) || 5;
      if (this.getDistinctWeaknesses(target).length >= threshold) {
        var livingAfter = this.getLiving("enemy");
        if (livingAfter.length) {
          var extraTarget = target.alive ? target : this.rng.pick(livingAfter);
          this.writeLog(unit.name + " casts an extra Skill against " +
            extraTarget.name + ".");
          this.useAnaxaSkill(unit, skill, extraTarget, true);
        }
      }
    }
  };

  Battle.prototype.useRatioSkill = function (unit, skill, target, spCost, freeSkill) {
    if (!target || !target.alive) {
      return;
    }
    var self = this;
    this.spendSkillPoints(unit, spCost);
    if (!freeSkill) {
      this.gainEnergy(unit, skill.energyGain || 0);
    }
    this.writeLog(unit.name + " uses " + skill.name + ".");
    var multiplier = byStar(skill.multiplierByStar, unit.star,
      skill.multiplier || 1);
    this.hitEnemy(unit, target, multiplier, skill.toughnessDamage);

    if (target.alive) {
      this.applyStatus(target, {
        id: "ratio_vulnerability",
        name: "Ratio's Diagnosis",
        kind: "debuff",
        stacks: 1,
        maxStacks: 1,
        turns: skill.vulnerabilityTurns || 2,
        sourceUid: unit.uid,
        data: {
          dmgTakenPct: byStar(skill.vulnerabilityByStar, unit.star, 0.25)
        }
      });
    }

    var chance = byStar(skill.baseChanceByStar, unit.star, 0.60) +
      this.countDebuffs(target) * (skill.chancePerDebuff || 0.40);
    chance = Math.min(chance, byStar(skill.capChanceByStar, unit.star, 1.80));
    var followUps = chance >= 1
      ? Math.floor(chance)
      : (this.rng.next() < chance ? 1 : 0);
    if (followUps <= 0) {
      return;
    }
    var followMultiplier = byStar(skill.followUpByStar, unit.star, 4.20);
    for (var i = 0; i < followUps; i++) {
      this.queueFollowUp({
        source: unit,
        target: target,
        multiplier: followMultiplier,
        toughnessDamage: skill.followUpToughnessDamage || 20,
        allowExtra: false,
        retargetRandom: true,
        ratio: true,
        log: unit.name + " launches a follow-up attack."
      });
    }
  };

  Battle.prototype.useSundaySkill = function (unit, skill, spCost, freeSkill) {
    var target = this.pickSundayAlly(unit);
    if (!target) {
      return;
    }
    var self = this;
    this.spendSkillPoints(unit, spCost);
    if (!freeSkill) {
      this.gainEnergy(unit, skill.energyGain || 0);
    }
    this.writeLog(unit.name + " uses " + skill.name + "'s grace on " +
      target.name + ".");
    var summons = this.getSummonsFor(target);
    var boost = (skill.damageBoost !== undefined ? skill.damageBoost : 0.30) +
      (summons.length ? (skill.summonDamageBoost !== undefined
        ? skill.summonDamageBoost : 0.50) : 0);
    var boosted = [target].concat(summons);
    boosted.forEach(function (ally) {
      self.applyStatus(ally, {
        id: "sunday_skill_boost",
        name: "Sunday's Blessing",
        kind: "buff",
        stacks: 1,
        maxStacks: 1,
        turns: 2,
        sourceUid: unit.uid,
        data: { dmgPct: boost }
      });
    });
    this.applyStatus(target, {
      id: "sunday_crit",
      name: "Sunday's Encouragement",
      kind: "buff",
      stacks: 1,
      maxStacks: 1,
      turns: 3,
      sourceUid: unit.uid,
      data: { critRate: skill.critRate !== undefined ? skill.critRate : 0.20 }
    });
    this.cleanseDebuffs(target, 1);
    if (this.hasStatus(target, "sunday_blessed")) {
      this.sp = clamp(this.sp + 1, 0, this.maxSp);
      this.writeLog(unit.name + " recovers 1 Skill Point.");
    }
    if (target.path !== "Harmony") {
      this.grantExtraTurn(target);
      summons.forEach(function (summon) {
        self.grantExtraTurn(summon);
      });
    }
  };

  Battle.prototype.useSundayUltimate = function (unit, ultimate) {
    var target = this.pickSundayAlly(unit);
    if (!target) {
      return;
    }
    var self = this;
    var minRestore = unit.position === "off" ? 40 : 0;
    var targetRestore = Math.max(target.maxEnergy * 0.20, minRestore);
    this.gainEnergy(target, targetRestore);
    this.getFrontlinePlayers().forEach(function (ally) {
      if (ally.uid !== target.uid) {
        self.gainEnergy(ally, ally.maxEnergy * 0.10);
      }
    });
    var offOne = this.getFirstOffFieldPlayer();
    if (offOne && offOne.uid !== target.uid) {
      self.gainEnergy(offOne, Math.max(offOne.maxEnergy * 0.20, minRestore));
    }

    var allUnits = this.players.concat(this.summons);
    allUnits.forEach(function (ally) {
      self.removeStatus(ally, "sunday_blessed");
    });
    this.players.forEach(function (ally) {
      self.removeStatus(ally, "sunday_grace");
      self.removeStatus(ally, "sunday_grace_bond");
    });

    var targetSummons = this.getSummonsFor(target);
    var blessed = [target].concat(targetSummons);
    if (offOne && offOne.uid !== target.uid) {
      blessed.push(offOne);
    }
    var sundayCrit = this.getCritDmg(unit);
    var blessedCritDmg = sundayCrit *
      byStar(ultimate.blessedCritDmgScaleByStar, unit.star, 0) +
      byStar(ultimate.blessedCritDmgFlatByStar, unit.star, 0);
    blessed.forEach(function (ally) {
      self.applyStatus(ally, {
        id: "sunday_blessed",
        name: "Blessed",
        kind: "buff",
        stacks: 1,
        maxStacks: 1,
        turns: 3,
        sourceUid: unit.uid,
        data: { critDmg: blessedCritDmg }
      });
    });

    var graceValue = byStar(ultimate.offFieldDmgByStar, unit.star, 0);
    this.players.forEach(function (ally) {
      if (!ally.alive || ally.position !== "off") {
        return;
      }
      self.applyStatus(ally, {
        id: "sunday_grace",
        name: "Sunday's Grace",
        kind: "buff",
        stacks: 1,
        maxStacks: 1,
        turns: 3,
        sourceUid: unit.uid,
        data: { dmgPct: graceValue }
      });
      var sharesBond = ally.bonds && unit.bonds &&
        ally.bonds.some(function (bond) {
          return unit.bonds.indexOf(bond) !== -1;
        });
      if (sharesBond) {
        self.applyStatus(ally, {
          id: "sunday_grace_bond",
          name: "Sunday's Grace (Bond)",
          kind: "buff",
          stacks: 1,
          maxStacks: 1,
          turns: 3,
          sourceUid: unit.uid,
          data: { dmgPct: graceValue }
        });
      }
    });
    this.writeLog(unit.name + " blesses " + target.name +
      " and restores the squad's Energy.");
  };

  Battle.prototype.useAcheronSkill = function (unit, skill, target, spCost, freeSkill) {
    if (!target || !target.alive) {
      return;
    }
    this.spendSkillPoints(unit, spCost);
    if (!freeSkill) {
      this.gainEnergy(unit, skill.energyGain || 0);
    }
    this.writeLog(unit.name + " uses " + skill.name + ".");
    this.hitEnemy(unit, target, skill.multiplier, skill.toughnessDamage);
    if (skill.adjacentMultiplier) {
      var adjacent = this.getLiving("enemy").filter(function (enemy) {
        return enemy.uid !== target.uid;
      })[0];
      if (adjacent) {
        this.hitEnemy(unit, adjacent, skill.adjacentMultiplier,
          skill.adjacentToughnessDamage !== undefined
            ? skill.adjacentToughnessDamage
            : skill.toughnessDamage);
      }
    }
    if (target.alive) {
      this.applyStatus(target, {
        id: "crimson_knot",
        name: "Crimson Knot",
        kind: "debuff",
        stacks: 1,
        maxStacks: 9,
        turns: null,
        sourceUid: unit.uid,
        data: {}
      });
    }
  };

  Battle.prototype.useAcheronUltimate = function (unit, ultimate, target) {
    var living = this.getLiving("enemy");
    if (!living.length) {
      return;
    }
    var mainTarget = target && target.alive ? target : living[0];
    unit.acheronUltimateActive = true;
    for (var i = 0; i < living.length; i++) {
      var enemy = living[i];
      if (!enemy.alive) {
        continue;
      }
      var mark = this.getStatus(enemy, "feileizi");
      var stacks = mark ? mark.stacks || 0 : 0;
      var base = enemy.uid === mainTarget.uid
        ? (ultimate.baseMainMultiplier || 3.72)
        : (ultimate.baseOtherMultiplier || 3.00);
      var multiplier = base + stacks *
        byStar(ultimate.markDmgByStar, unit.star, 0);
      this.hitEnemy(unit, enemy, multiplier, ultimate.toughnessDamage || 20, false);
    }
    this.enemies.forEach(function (enemy) {
      this.removeStatus(enemy, "feileizi");
      this.removeStatus(enemy, "crimson_knot");
    }, this);
    unit.acheronUltimateActive = false;
  };

  Battle.prototype.useHimekoNovaSkill = function (unit, skill, spCost, freeSkill) {
    this.spendSkillPoints(unit, spCost);
    if (!freeSkill) {
      this.gainEnergy(unit, skill.energyGain || 0);
    }
    var self = this;
    var teamDmg = byStar(skill.teamDmgByStar, unit.star, 0);
    var selfDmg = byStar(skill.selfDmgByStar, unit.star, 0);
    this.getLiving("player").forEach(function (ally) {
      self.applyStatus(ally, {
        id: "himeko_nova_team",
        name: "Navigator's Banner (Squad)",
        kind: "buff",
        stacks: 1,
        maxStacks: 1,
        turns: skill.buffTurns || 3,
        sourceUid: unit.uid,
        data: { dmgPct: teamDmg }
      });
    });
    this.applyStatus(unit, {
      id: "himeko_nova_self",
      name: "Navigator's Banner (Self)",
      kind: "buff",
      stacks: 1,
      maxStacks: 1,
      turns: skill.buffTurns || 3,
      sourceUid: unit.uid,
      data: { dmgPct: selfDmg }
    });
    this.writeLog(unit.name + " raises the Navigator's Banner.");
  };

  Battle.prototype.useCerydraSkill = function (unit, skill, spCost, freeSkill) {
    var target = this.pickCerydraAlly(unit);
    if (!target) {
      return;
    }
    var self = this;
    this.spendSkillPoints(unit, spCost);
    if (!freeSkill) {
      this.gainEnergy(unit, skill.energyGain || 0);
    }
    this.writeLog(unit.name + " grants Merit to " + target.name + ".");
    var targetHasMerit = this.hasStatus(target, "cerydra_merit") ||
      this.hasStatus(target, "cerydra_title");
    var meritOthers = this.players.filter(function (player) {
      return player.uid !== target.uid &&
        (self.hasStatus(player, "cerydra_merit") ||
          self.hasStatus(player, "cerydra_title"));
    });
    if (!targetHasMerit || meritOthers.length) {
      this.players.forEach(function (player) {
        self.removeStatus(player, "cerydra_merit");
        self.removeStatus(player, "cerydra_title");
      });
      unit.cerydraCharge = 0;
    }
    var atkFlat = this.getAtk(unit) *
      byStar(skill.meritAtkPctByStar, unit.star, 0);
    this.applyStatus(target, {
      id: "cerydra_merit",
      name: "Merit",
      kind: "buff",
      stacks: 1,
      maxStacks: 1,
      turns: null,
      sourceUid: unit.uid,
      data: { atkFlat: atkFlat }
    });
    var baseCharge = skill.chargeGain || 1;
    var extraCharge = targetHasMerit
      ? byStar(skill.repeatChargeByStar, unit.star, 0)
      : 0;
    var maxCharge = (unit.kit.talent && unit.kit.talent.maxCharge) || 10;
    unit.cerydraCharge = Math.min(maxCharge,
      (unit.cerydraCharge || 0) + baseCharge + extraCharge);
    this.tryUpgradeCerydraTitle(unit);
  };

  Battle.prototype.usePhainonUltimate = function (unit, ultimate) {
    var extraTurns = ultimate.extraTurns || 8;
    unit.phainonTransformed = true;
    unit.extraTurns = (unit.extraTurns || 0) + extraTurns;
    unit.extraTurnActive = true;
    unit.av = 0;
    this.applyStatus(unit, {
      id: "phainon_transformed",
      name: "Khaslana",
      kind: "buff",
      stacks: 1,
      maxStacks: 1,
      turns: null,
      sourceUid: unit.uid,
      data: {}
    });
    this.writeLog(unit.name + " transforms into Khaslana and gains " +
      extraTurns + " extra turn(s).");
  };

  Battle.prototype.useLuochaHeal = function (unit, skill, spCost, freeSkill) {
    var target = this.pickLowestHpFrontlinePlayer();
    if (!target) {
      return;
    }
    this.spendSkillPoints(unit, spCost);
    if (!freeSkill) {
      this.gainEnergy(unit, skill.energyGain || 0);
    }
    this.writeLog(unit.name + " uses " + skill.name + ".");
    var amount = this.getAtk(unit) *
      byStar(skill.healPctByStar, unit.star, 0) +
      byStar(skill.healFlatByStar, unit.star, 0);
    var healed = this.healPlayer(target, amount);
    this.cleanseDebuffs(target, skill.cleanse === undefined ? 1 : skill.cleanse);
    var maxAid = (unit.kit.talent && unit.kit.talent.firstAidMax) ||
      skill.firstAidMax || 4;
    unit.luochaFirstAid = Math.min(maxAid, (unit.luochaFirstAid || 0) + 1);
    this.writeLog(target.name + " restores " + healed + " HP.");
  };

  Battle.prototype.useGepardCounter = function (unit) {
    var talent = unit.kit.talent;
    var totalShield = 0;
    this.players.forEach(function (player) {
      totalShield += player.shield || 0;
    });
    var baseDamage = this.getDef(unit) *
      byStar(talent.counterDefPctByStar, unit.star, 0) +
      totalShield * byStar(talent.counterShieldPctByStar, unit.star, 0);
    var attack = this.getAtk(unit);
    var multiplier = attack > 0 ? baseDamage / attack : 0;
    unit.gepardCharge = 0;
    this.writeLog(unit.name + " unleashes Winter Counterattack.");
    var enemies = this.getLiving("enemy");
    for (var i = 0; i < enemies.length; i++) {
      this.hitEnemy(unit, enemies[i], multiplier,
        talent.counterToughnessDamage === undefined
          ? 20
          : talent.counterToughnessDamage, false);
    }
  };

  Battle.prototype.useYanqingSkill = function (unit, skill, target, spCost, freeSkill) {
    if (!target || !target.alive) {
      return;
    }
    this.spendSkillPoints(unit, spCost);
    if (!freeSkill) {
      this.gainEnergy(unit, skill.energyGain || 0);
    }
    this.writeLog(unit.name + " uses " + skill.name + ".");
    this.hitEnemy(unit, target,
      byStar(skill.multiplierByStar, unit.star, skill.multiplier || 0),
      skill.toughnessDamage === undefined ? 20 : skill.toughnessDamage);
    if (target.alive) {
      this.applyStatus(target, {
        id: "frozen",
        name: "Frozen",
        kind: "debuff",
        stacks: 1,
        maxStacks: 1,
        turns: skill.freezeTurns || 1,
        sourceUid: unit.uid,
        data: {}
      });
    }
  };

  Battle.prototype.applySilverWolfDefect = function (unit, target, skill) {
    if (!target || !target.alive) {
      return;
    }
    var talent = unit.kit.talent;
    var types = ["atk", "def", "spd"];
    var type = this.rng.pick(types);
    var values = type === "atk"
      ? talent.defectAtkDownByStar
      : (type === "def" ? talent.defectDefDownByStar : talent.defectSpdDownByStar);
    var value = byStar(values, unit.star, 0);
    var data = {};
    if (type === "atk") {
      data.atkPct = -value;
    } else if (type === "def") {
      data.defReduction = value;
    } else {
      data.spdPct = -value;
    }
    this.applyStatus(target, {
      id: "silverwolf_defect_" + type,
      name: "Defect: " + (type === "atk" ? "ATK Down" :
        (type === "def" ? "DEF Down" : "SPD Down")),
      kind: "debuff",
      stacks: 1,
      maxStacks: 1,
      turns: skill.defectTurns || 3,
      sourceUid: unit.uid,
      data: data
    });
  };

  Battle.prototype.useSilverWolfSkill = function (unit, skill, target, spCost, freeSkill) {
    var enemies = this.getLiving("enemy");
    if (!enemies.length) {
      return;
    }
    this.spendSkillPoints(unit, spCost);
    if (!freeSkill) {
      this.gainEnergy(unit, skill.energyGain || 0);
    }
    this.writeLog(unit.name + " uses " + skill.name + ".");
    var element = this.players.length ? this.players[0].element : unit.element;
    var weaknessTargets = unit.position === "on"
      ? enemies.slice()
      : [target && target.alive ? target : enemies[0]];
    weaknessTargets.forEach(function (enemy) {
      if (!enemy.alive) {
        return;
      }
      var hadElement = this.getDistinctWeaknesses(enemy).indexOf(element) !== -1;
      this.removeStatus(enemy, "silverwolf_weakness");
      this.applyStatus(enemy, {
        id: "silverwolf_weakness",
        name: "Silver Wolf's Weakness",
        kind: "weakness",
        stacks: 1,
        maxStacks: 1,
        turns: skill.weaknessTurns || 3,
        sourceUid: unit.uid,
        data: { element: element }
      });
      if (!hadElement) {
        this.applyStatus(enemy, {
          id: "silverwolf_element_res",
          name: "Elemental Resistance Down",
          kind: "debuff",
          stacks: 1,
          maxStacks: 1,
          turns: skill.weaknessTurns || 3,
          sourceUid: unit.uid,
          data: { dmgTakenPct: 0.20 }
        });
      }
      this.applyStatus(enemy, {
        id: "silverwolf_all_res",
        name: "All-Type Resistance Down",
        kind: "debuff",
        stacks: 1,
        maxStacks: 1,
        turns: skill.resTurns || 2,
        sourceUid: unit.uid,
        data: {
          dmgTakenPct: byStar(skill.resDmgByStar, unit.star, 0)
        }
      });
    }, this);
    var multiplier = byStar(skill.multiplierByStar, unit.star, skill.multiplier || 0);
    for (var i = 0; i < enemies.length; i++) {
      if (enemies[i].alive) {
        this.hitEnemy(unit, enemies[i], multiplier,
          skill.toughnessDamage === undefined ? 20 : skill.toughnessDamage, false);
      }
    }
    enemies.forEach(function (enemy) {
      if (enemy.alive) {
        this.applySilverWolfDefect(unit, enemy, skill);
      }
    }, this);
  };

  Battle.prototype.useRobinConcerto = function (unit, skill, spCost, freeSkill) {
    if (!unit.alive || unit.robinConcerto) {
      return;
    }
    this.spendSkillPoints(unit, spCost);
    if (!freeSkill) {
      this.gainEnergy(unit, skill.energyGain || 0);
    }
    this.writeLog(unit.name + " performs " + skill.name + ".");
    this.startRobinConcerto(unit, skill);
  };

  Battle.prototype.useSkill = function (unit, target, options) {
    var skill = unit.kit.skill;
    var freeSkill = !!(options && options.free);
    var spCost = (unit.position === "off" && skill.offFieldSpCost !== undefined)
      ? skill.offFieldSpCost
      : (skill.spCost || 0);
    if (freeSkill) {
      spCost = 0;
    }

    if (skill.type === "luochaHeal") {
      this.useLuochaHeal(unit, skill, spCost, freeSkill);
      return;
    }

    if (skill.type === "yanqingSkill") {
      this.useYanqingSkill(unit, skill, target, spCost, freeSkill);
      return;
    }

    if (skill.type === "silverWolfSkill") {
      this.useSilverWolfSkill(unit, skill, target, spCost, freeSkill);
      return;
    }

    if (skill.type === "robinConcerto") {
      this.useRobinConcerto(unit, skill, spCost, freeSkill);
      return;
    }

    if (skill.type === "boothillSkill") {
      this.useBoothillSkill(unit, skill, target, spCost, freeSkill);
      return;
    }

    if (skill.type === "hysilensSkill") {
      this.useHysilensSkill(unit, skill, spCost, freeSkill);
      return;
    }

    if (skill.type === "topazSkill") {
      this.useTopazSkill(unit, skill, spCost, freeSkill);
      return;
    }

    if (skill.type === "weltSkill") {
      this.useWeltSkill(unit, skill, target, spCost, freeSkill);
      return;
    }

    if (skill.type === "archerSkill") {
      this.useArcherSkill(unit, skill, target, spCost, freeSkill);
      return;
    }

    if (skill.type === "blackswanSkill") {
      this.useBlackSwanSkill(unit, skill, target, spCost, freeSkill);
      return;
    }

    if (skill.type === "jingyuanSkill") {
      this.useJingYuanSkill(unit, skill, spCost, freeSkill);
      return;
    }

    if (skill.type === "bronyaSkill") {
      this.useBronyaSkill(unit, skill, target, spCost, freeSkill);
      return;
    }

    if (skill.type === "cyreneSkill") {
      this.useCyreneSkill(unit, skill, spCost, freeSkill);
      return;
    }

    if (skill.type === "theHertaSkill") {
      this.useTheHertaSkill(unit, skill, target, spCost, freeSkill);
      return;
    }

    if (skill.type === "trailSkill") {
      this.useTrailSkill(unit, skill, spCost, freeSkill);
      return;
    }

    if (skill.type === "castoriceSkill") {
      this.useCastoriceSkill(unit, skill, target, spCost, freeSkill);
      return;
    }

    if (skill.type === "cerydraSkill") {
      this.useCerydraSkill(unit, skill, spCost, freeSkill);
      return;
    }

    if (skill.type === "himekoNovaSkill") {
      this.useHimekoNovaSkill(unit, skill, spCost, freeSkill);
      return;
    }

    if (skill.type === "acheronSkill") {
      this.useAcheronSkill(unit, skill, target, spCost, freeSkill);
      return;
    }

    if (skill.type === "sundaySkill") {
      this.useSundaySkill(unit, skill, spCost, freeSkill);
      return;
    }

    if (skill.type === "ratioSkill") {
      this.useRatioSkill(unit, skill, target, spCost, freeSkill);
      return;
    }

    if (skill.type === "anaxaSkill") {
      this.useAnaxaSkill(unit, skill, target, false);
      return;
    }

    if (skill.type === "jingliuBlade") {
      this.useJingliuBladeSkill(unit, skill, target, spCost);
      return;
    }

    if (skill.type === "tiles") {
      this.spendSkillPoints(unit, spCost);
      this.gainEnergy(unit, skill.energyGain || 0);
      this.writeLog(unit.name + " uses " + skill.name + ".");
      this.drawTiles(unit, skill.tilesGain || 2);
      if (skill.dmgStackPerUse) {
        unit.tempDmgStacks = Math.min(skill.dmgStackMax || 4, (unit.tempDmgStacks || 0) + 1);
        unit.tempDmgPct = unit.tempDmgStacks * skill.dmgStackPerUse;
        this.writeLog(unit.name + " gains +" + Math.round(unit.tempDmgPct * 100) +
          "% DMG this turn (" + unit.tempDmgStacks + "/" + (skill.dmgStackMax || 4) + ").");
      }
      return;
    }

    if (unit.completeCombustion && skill.enhanced) {
      var combustionSkill = skill.enhanced;
      var combustionCost = combustionSkill.spCost !== undefined ? combustionSkill.spCost : spCost;
      this.spendSkillPoints(unit, combustionCost);
      this.gainEnergy(unit, combustionSkill.energyGain || 0);
      if (combustionSkill.healPct) {
        var combustionHeal = this.healPlayer(unit, unit.maxHp * combustionSkill.healPct);
        this.writeLog(unit.name + " restores " + combustionHeal + " HP.");
      }
      this.writeLog(unit.name + " uses " + combustionSkill.name + ".");
      var combustionTalent = unit.kit.talent;
      var breakEffect = (combustionTalent
        ? (combustionTalent.breakEffectByStar
          ? byStar(combustionTalent.breakEffectByStar, unit.star, 0)
          : (combustionTalent.breakEffect || 0))
        : 0) + this.bondMods.breakEffect + sumBuff(unit, "breakEffect");
      breakEffect = clamp(breakEffect, 0, combustionSkill.breakEffectCap || 3.6);
      var skillTarget = target && target.alive ? target : null;
      if (!skillTarget) {
        return;
      }
      var adjacent = this.getLiving("enemy").filter(function (enemy) {
        return enemy.uid !== skillTarget.uid;
      })[0];
      if (combustionSkill.implantWeakness) {
        var weakness = {
          id: "weakness_" + combustionSkill.implantWeakness.toLowerCase(),
          name: combustionSkill.implantWeakness + " Weakness",
          kind: "weakness",
          turns: combustionSkill.weaknessTurns || 2,
          sourceUid: unit.uid,
          data: { element: combustionSkill.implantWeakness }
        };
        this.applyStatus(skillTarget, weakness);
        if (adjacent && adjacent.alive) {
          this.applyStatus(adjacent, weakness);
        }
      }
      var targetMultiplier = combustionSkill.multiplier +
        (combustionSkill.breakEffectTargetPct || 0) * breakEffect;
      var adjacentMultiplier = combustionSkill.adjacentMultiplier +
        (combustionSkill.breakEffectAdjacentPct || 0) * breakEffect;
      this.hitEnemy(unit, skillTarget, targetMultiplier, combustionSkill.toughnessDamage, false);
      if (adjacent && adjacent.alive) {
        this.hitEnemy(unit, adjacent, adjacentMultiplier, combustionSkill.toughnessDamage, false);
      }
      return;
    }

    if (skill.type === "buff") {
      this.spendSkillPoints(unit, spCost);
      this.gainEnergy(unit, skill.energyGain || 0);
      this.writeLog(unit.name + " uses " + skill.name + ".");
      var skillBuff = skill.buff || { dmgPct: 0.15, turns: 2 };
      if (skill.buffTarget === "highestAtk") {
        var battleRef = this;
        var candidates = this.getLiving("player").slice().sort(function (a, b) {
          return battleRef.getAtk(b) - battleRef.getAtk(a);
        });
        var chosen = candidates[0];
        if (chosen) {
          this.applyBuffToUnit(unit, chosen, skillBuff);
          if (skillBuff.spGain) {
            this.sp = clamp(this.sp + skillBuff.spGain, 0, this.maxSp);
          }
          var effective = this.buffEffective(unit, skillBuff);
          var parts = this.buffParts(effective, skillBuff);
          this.writeLog(unit.name + " buffs " + chosen.name + ": " + parts.join(", ") + " (" +
            (skillBuff.turns || 2) + " turns).");
        }
      } else {
        this.applyBuffToTeam(unit, skillBuff);
      }
      return;
    }

    if (skill.type === "bondmateShield") {
      this.useBondmateShieldSkill(unit, skill, spCost);
      return;
    }

    if (skill.type === "baitStrike") {
      if (!target) {
        return;
      }
      this.useBaitStrikeSkill(unit, skill, target, spCost);
      return;
    }

    if (skill.type === "shield") {
      this.spendSkillPoints(unit, spCost);
      this.gainEnergy(unit, skill.energyGain || 0);
      this.writeLog(unit.name + " uses " + skill.name + ".");
      var shieldAmount = skill.shieldDefPct
        ? Math.floor(this.getDef(unit) * skill.shieldDefPct)
        : Math.floor(unit.maxHp * (skill.shieldPct || 0.15));
      var self = this;
      this.getLiving("player").forEach(function (ally) {
        self.addShield(ally, shieldAmount);
      });
      return;
    }

    if (skill.type === "heal") {
      this.spendSkillPoints(unit, spCost);
      this.gainEnergy(unit, skill.energyGain || 0);
      this.writeLog(unit.name + " uses " + skill.name + ".");
      var healBase = (skill.healMaxHpPct !== undefined || skill.healMaxHpFlat !== undefined)
        ? unit.maxHp * (skill.healMaxHpPct || 0) + (skill.healMaxHpFlat || 0)
        : this.getAtk(unit) * (skill.healPct || 0.8);
      var healed = 0;
      var selfHeal = this;
      this.getLiving("player").forEach(function (ally) {
        healed += selfHeal.healPlayer(ally, healBase);
      });
      this.writeLog(unit.name + " heals the squad for " + healed + " HP.");
      if (skill.summonCompanion) {
        this.summonCompanion(unit);
      }
      if (skill.healSummonMaxHpPct !== undefined || skill.healSummonMaxHpFlat !== undefined) {
        var summonHeal = unit.maxHp * (skill.healSummonMaxHpPct || 0) + (skill.healSummonMaxHpFlat || 0);
        this.summons.filter(function (summon) {
          return summon.ownerUid === unit.uid && summon.alive;
        }).forEach(function (summon) {
          selfHeal.healPlayer(summon, summonHeal);
        });
      }
      return;
    }

    if (skill.type === "summon") {
      if (unit.supremeStance) {
        return;
      }
      if (spCost > 0) {
        this.sp = clamp(this.sp - spCost, 0, this.maxSp);
      }
      this.gainEnergy(unit, skill.energyGain || 0);
      this.writeLog(unit.name + " uses " + skill.name + ".");
      this.summonCompanion(unit, skill.summonHealPct);
      return;
    }

    if (!target) {
      return;
    }

    if (skill.requireHpAbove && unit.hp <= skill.requireHpAbove) {
      this.writeLog(unit.name + " cannot use " + skill.name + " at " + unit.hp + " HP.");
      return;
    }

    this.spendSkillPoints(unit, spCost);
    if (!freeSkill) {
      this.gainEnergy(unit, (skill.energyGain || 0) +
        (skill.energyGainPct ? unit.maxEnergy * skill.energyGainPct : 0));
    }

    if (skill.hpCostPct) {
      var hpCost = Math.max(1, Math.floor(unit.maxHp * skill.hpCostPct));
      unit.hp = Math.max(1, unit.hp - hpCost);
      this.writeLog(unit.name + " consumes " + hpCost + " HP.");
    }

    var multiplier = skill.multiplier;
    if (skill.multiplierByStar) {
      multiplier = byStar(skill.multiplierByStar, unit.star, multiplier);
    }
    var targets = skill.targets;

    if (skill.selfStatus) {
      this.applyStatus(unit, skill.selfStatus);
    }

    if (skill.maxHpDamagePct) {
      multiplier = (unit.maxHp * skill.maxHpDamagePct) / Math.max(1, this.getAtk(unit));
    }

    if (skill.lowHpThreshold && unit.hp / unit.maxHp <= skill.lowHpThreshold) {
      multiplier = skill.lowHpMultiplier;
      targets = skill.lowHpTargets || "all";
      this.writeLog(unit.name + " is below 50% HP: Combustion is enhanced.");
    }

    this.writeLog(unit.name + " uses " + skill.name + ".");
    var hitTargets = [];
    if (targets === "all") {
      hitTargets = this.getLiving("enemy").slice();
      for (var i = 0; i < hitTargets.length; i++) {
        this.hitEnemy(unit, hitTargets[i], multiplier, skill.toughnessDamage);
      }
    } else {
      hitTargets = target ? [target] : [];
      this.hitEnemy(unit, target, multiplier, skill.toughnessDamage);
      if (skill.adjacentMultiplier || skill.adjacentMultiplierByStar) {
        var skillAdjacent = this.getLiving("enemy").filter(function (enemy) {
          return enemy.uid !== target.uid;
        })[0];
        if (skillAdjacent) {
          var adjacentMultiplier = skill.adjacentMultiplierByStar
            ? byStar(skill.adjacentMultiplierByStar, unit.star, skill.adjacentMultiplier || 0)
            : skill.adjacentMultiplier;
          this.hitEnemy(unit, skillAdjacent, adjacentMultiplier,
            skill.adjacentToughnessDamage !== undefined
              ? skill.adjacentToughnessDamage
              : skill.toughnessDamage);
        }
      }
    }

    if (skill.punchlineGain) {
      this.gainPunchline(unit, skill.punchlineGain);
    }

    if (skill.dot) {
      var self = this;
      hitTargets.forEach(function (hitTarget) {
        if (hitTarget.alive) {
          self.applyDot(hitTarget, skill.dot, unit);
        }
      });
    }

    if (skill.tilesGain) {
      unit.tiles = clamp(unit.tiles + skill.tilesGain, 0, skill.maxTiles || 4);
      this.writeLog(unit.name + " gains " + skill.tilesGain + " Tile(s) (" + unit.tiles + "/4).");
    }

    if (skill.selfSpdBuff) {
      this.grantSpdBuff(unit, skill.selfSpdBuff.amount, skill.selfSpdBuff.turns);
    }

    if (skill.healPct || skill.healFlat) {
      var skillHeal = this.getAtk(unit) * (skill.healPct || 0) + (skill.healFlat || 0);
      var skillHealed = 0;
      var selfSkillHeal = this;
      this.getLiving("player").forEach(function (ally) {
        skillHealed += selfSkillHeal.healPlayer(ally, skillHeal);
      });
      if (skillHealed > 0) {
        this.writeLog(unit.name + " heals the squad for " + skillHealed + " HP.");
      }
    }

    if (skill.followUp && target && target.alive) {
      this.queueFollowUp({
        source: unit,
        target: target,
        multiplier: skill.followUp.multiplier,
        toughnessDamage: skill.followUp.toughnessDamage,
        allowExtra: false,
        log: unit.name + " launches " + (skill.followUp.name || "a follow-up attack") + "."
      });
    }
  };

  Battle.prototype.useUltimate = function (unit, target) {
    var ultimate = this.getUltimateVariant(unit, true);
    this.spendUltimate(unit, ultimate.energyCost);

    if (ultimate.type === "phainonUltimate") {
      this.writeLog(unit.name + " uses " + ultimate.name + ".");
      this.usePhainonUltimate(unit, ultimate);
      this.emit("afterUltimate", { unit: unit, target: target, ultimate: ultimate });
      return;
    }

    if (ultimate.type === "acheronUltimate") {
      this.writeLog(unit.name + " uses " + ultimate.name + ".");
      this.useAcheronUltimate(unit, ultimate, target);
      this.emit("afterUltimate", { unit: unit, target: target, ultimate: ultimate });
      return;
    }

    if (ultimate.type === "boothillUltimate") {
      this.writeLog(unit.name + " uses " + ultimate.name + ".");
      this.useBoothillUltimate(unit, ultimate, target);
      this.emit("afterUltimate", { unit: unit, target: target, ultimate: ultimate });
      return;
    }

    if (ultimate.type === "hysilensUltimate") {
      this.writeLog(unit.name + " uses " + ultimate.name + ".");
      this.useHysilensUltimate(unit, ultimate);
      this.emit("afterUltimate", { unit: unit, target: target, ultimate: ultimate });
      return;
    }

    if (ultimate.type === "weltUltimate") {
      this.writeLog(unit.name + " uses " + ultimate.name + ".");
      this.useWeltUltimate(unit, ultimate);
      this.emit("afterUltimate", { unit: unit, target: target, ultimate: ultimate });
      return;
    }

    if (ultimate.type === "archerUltimate") {
      this.writeLog(unit.name + " uses " + ultimate.name + ".");
      this.useArcherUltimate(unit, ultimate, target);
      this.emit("afterUltimate", { unit: unit, target: target, ultimate: ultimate });
      return;
    }

    if (ultimate.type === "blackswanUltimate") {
      this.useBlackSwanUltimate(unit, ultimate);
      this.emit("afterUltimate", { unit: unit, target: target, ultimate: ultimate });
      return;
    }

    if (ultimate.type === "jingyuanUltimate") {
      this.useJingYuanUltimate(unit, ultimate);
      this.emit("afterUltimate", { unit: unit, target: target, ultimate: ultimate });
      return;
    }

    if (ultimate.type === "bronyaUltimate") {
      this.useBronyaUltimate(unit, ultimate);
      this.emit("afterUltimate", { unit: unit, target: target, ultimate: ultimate });
      return;
    }

    if (ultimate.type === "yunliUltimate") {
      this.useYunliUltimate(unit, ultimate);
      this.emit("afterUltimate", { unit: unit, target: target, ultimate: ultimate });
      return;
    }

    if (ultimate.type === "cyreneUltimate") {
      this.useCyreneUltimate(unit, ultimate);
      this.emit("afterUltimate", { unit: unit, target: target, ultimate: ultimate });
      return;
    }

    if (ultimate.type === "theHertaUltimate") {
      this.writeLog(unit.name + " uses " + ultimate.name + ".");
      this.useTheHertaUltimate(unit, ultimate);
      this.emit("afterUltimate", { unit: unit, target: target, ultimate: ultimate });
      return;
    }

    if (ultimate.type === "trailUltimate") {
      this.writeLog(unit.name + " uses " + ultimate.name + ".");
      this.useTrailUltimate(unit, ultimate);
      this.emit("afterUltimate", { unit: unit, target: target, ultimate: ultimate });
      return;
    }

    if (ultimate.type === "castoriceUltimate") {
      this.writeLog(unit.name + " uses " + ultimate.name + ".");
      this.summonNetherwing(unit);
      this.emit("afterUltimate", { unit: unit, target: target, ultimate: ultimate });
      return;
    }

    if (ultimate.type === "sundayBlessing") {
      this.writeLog(unit.name + " uses " + ultimate.name + ".");
      this.useSundayUltimate(unit, ultimate);
      this.emit("afterUltimate", { unit: unit, target: target, ultimate: ultimate });
      return;
    }

    if (ultimate.type === "saberExcalibur") {
      this.writeLog(unit.name + " uses " + ultimate.name + ".");
      var saberTargets = this.getLiving("enemy");
      var saberMain = byStar(ultimate.multiplierByStar, unit.star,
        ultimate.multiplier || 0);
      var saberIndex;
      for (saberIndex = 0; saberIndex < saberTargets.length; saberIndex++) {
        this.hitEnemy(unit, saberTargets[saberIndex], saberMain,
          ultimate.toughnessDamage, false);
      }
      var saberExtraCount = (ultimate.extraHitCount || 10) +
        (unit.saberBonusHits || 0);
      var saberExtraMultiplier = byStar(ultimate.extraHitMultiplierByStar,
        unit.star, ultimate.extraHitMultiplier || 1);
      for (saberIndex = 0; saberIndex < saberExtraCount; saberIndex++) {
        var saberPool = this.getLiving("enemy");
        if (!saberPool.length) {
          break;
        }
        this.hitEnemy(unit, this.rng.pick(saberPool), saberExtraMultiplier,
          ultimate.extraToughnessDamage !== undefined
            ? ultimate.extraToughnessDamage
            : 10, false);
      }
      var saberStacks = unit.saberStacks || 0;
      if (saberStacks > 0) {
        this.gainEnergy(unit, saberStacks * (ultimate.energyPerResonance || 10));
        unit.saberStacks = 0;
        this.writeLog(unit.name + " removes " + saberStacks +
          " Core Resonance and restores energy.");
      }
      if (unit.saberOverflow > 0) {
        var saberRestored = Math.min(unit.maxEnergy - unit.energy,
          unit.saberOverflow);
        unit.energy += saberRestored;
        unit.saberOverflow = 0;
        this.writeLog(unit.name + " restores " + saberRestored +
          " overflow Energy.");
      }
      this.emit("afterUltimate", { unit: unit, target: target, ultimate: ultimate });
      return;
    }

    if (ultimate.type === "jingliuMoon") {
      this.writeLog(unit.name + " uses " + ultimate.name + ".");
      var moonTarget = target && target.alive ? target : this.getLiving("enemy")[0];
      if (moonTarget) {
        var moonAtk = Math.max(1, this.getAtk(unit));
        var moonMultiplier = (unit.maxHp *
          byStar(ultimate.maxHpPctByStar, unit.star, 0)) / moonAtk;
        this.hitEnemy(unit, moonTarget, moonMultiplier, ultimate.toughnessDamage);
        if (ultimate.adjacentMaxHpPctByStar) {
          var moonAdjacent = this.getLiving("enemy").filter(function (enemy) {
            return enemy.uid !== moonTarget.uid;
          })[0];
          if (moonAdjacent) {
            var moonAdjacentMultiplier = (unit.maxHp *
              byStar(ultimate.adjacentMaxHpPctByStar, unit.star, 0)) / moonAtk;
            this.hitEnemy(unit, moonAdjacent, moonAdjacentMultiplier,
              ultimate.adjacentToughnessDamage !== undefined
                ? ultimate.adjacentToughnessDamage
                : ultimate.toughnessDamage);
          }
        }
      }
      this.healPlayer(unit, unit.maxHp * (ultimate.selfHealPct || 1));
      this.emit("afterUltimate", { unit: unit, target: target, ultimate: ultimate });
      return;
    }

    if (ultimate.type === "giftOfRebirth") {
      this.writeLog(unit.name + " uses " + ultimate.name + ".");
      var giftFrontline = this.getFrontlinePlayers();
      var giftHeal = unit.maxHp *
        byStar(ultimate.healMaxHpPctByStar, unit.star, 0) +
        byStar(ultimate.healFlatByStar, unit.star, 0);
      var selfGift = this;
      giftFrontline.forEach(function (ally) {
        selfGift.healPlayer(ally, giftHeal);
      });
      var giftStacks = 1 + Math.floor(this.rng.next() * 3);
      var giftData = {
        dmgPct: byStar(ultimate.giftDmgPctByStar, unit.star, 0.20),
        healPct: byStar(ultimate.giftHealPctByStar, unit.star, 0),
        healFlat: byStar(ultimate.giftHealFlatByStar, unit.star, 0)
      };
      giftFrontline.forEach(function (ally) {
        selfGift.applyStatus(ally, {
          id: "natasha_gift",
          name: "Gift",
          kind: "buff",
          stacks: giftStacks,
          maxStacks: ultimate.giftMaxStacks || 5,
          turns: ultimate.giftTurns || 2,
          sourceUid: unit.uid,
          data: giftData
        });
      });
      this.writeLog(unit.name + " grants " + giftStacks +
        " Gift to the front line.");
      this.emit("afterUltimate", { unit: unit, target: target, ultimate: ultimate });
      return;
    }

    if (ultimate.type === "buff") {
      this.writeLog(unit.name + " uses " + ultimate.name + ".");
      this.applyBuffToTeam(unit, ultimate.buff || { dmgPct: 0.2, turns: 2 });
      this.emit("afterUltimate", { unit: unit, target: target, ultimate: ultimate });
      return;
    }

    if (ultimate.type === "heal") {
      this.writeLog(unit.name + " uses " + ultimate.name + ".");
      var healBase = (ultimate.healMaxHpPct !== undefined || ultimate.healMaxHpFlat !== undefined)
        ? unit.maxHp * (ultimate.healMaxHpPct || 0) + (ultimate.healMaxHpFlat || 0)
        : this.getAtk(unit) * (ultimate.healPct || 1.0);
      var selfHeal = this;
      this.getLiving("player").forEach(function (ally) {
        selfHeal.healPlayer(ally, healBase);
      });
      this.writeLog(unit.name + " restores the squad's HP.");
      if (ultimate.summonAction) {
        this.summons.filter(function (summon) {
          return summon.ownerUid === unit.uid && summon.alive;
        }).forEach(function (summon) {
          selfHeal.summonTurn(summon);
        });
      }
      this.emit("afterUltimate", { unit: unit, target: target, ultimate: ultimate });
      return;
    }

    if (ultimate.type === "shield") {
      this.writeLog(unit.name + " uses " + ultimate.name + ".");
      var shieldBase = unit.maxHp * (ultimate.shieldPct || 0.2);
      var selfShield = this;
      this.getLiving("player").forEach(function (ally) {
        selfShield.addShield(ally, shieldBase);
      });
      this.emit("afterUltimate", { unit: unit, target: target, ultimate: ultimate });
      return;
    }

    if (ultimate.type === "zone") {
      this.writeLog(unit.name + " uses " + ultimate.name + ".");
      this.deployZone(unit);
      this.emit("afterUltimate", { unit: unit, target: target, ultimate: ultimate });
      return;
    }

    if (ultimate.type === "supremeStance") {
      this.writeLog(unit.name + " uses " + ultimate.name + ".");
      this.summonCompanion(unit);
      this.startSupremeStance(unit);
      unit.av = 0;
      this.writeLog(unit.name + "'s action is advanced by 100%.");
      this.emit("afterUltimate", { unit: unit, target: target, ultimate: ultimate });
      return;
    }

    if (ultimate.type === "completeCombustion") {
      if (unit.completeCombustion) {
        return;
      }
      this.writeLog(unit.name + " uses " + ultimate.name + ".");
      this.startCompleteCombustion(unit);
      unit.av = 0;
      this.writeLog(unit.name + "'s action is advanced by 100%.");
      this.emit("afterUltimate", { unit: unit, target: target, ultimate: ultimate });
      return;
    }

    if (ultimate.selfStatus) {
      this.applyStatus(unit, ultimate.selfStatus);
    }
    var multiplier = ultimate.multiplier || 1;
    if (ultimate.multiplierByStar) {
      multiplier = byStar(ultimate.multiplierByStar, unit.star, multiplier);
    }
    var ultimateZoneFactor = 1 + this.getZoneUltimateDamageBonus(unit);
    var ultimateDamageFactor = ultimateZoneFactor *
      (1 + sumStatusData(unit, "ultimateDmgPct"));
    if (ultimate.enhancedFirst && !unit.ultimateUsed) {
      multiplier *= ultimate.enhancedFirst;
      unit.ultimateUsed = true;
      this.writeLog(unit.name + "'s first Ultimate is enhanced.");
    }
    multiplier *= ultimateDamageFactor;

    this.writeLog(unit.name + " uses " + ultimate.name + ".");
    var living = this.getLiving("enemy");

    var ultimateDots = [];
    if (ultimate.hits) {
      var hitTarget = target && target.alive ? target : living[0];
      if (hitTarget) {
        var totalHits = ultimate.hits + 1;
        var hitMultiplier = ultimate.hitMultiplier || 1;
        var finalMultiplier = ultimate.finalMultiplier || hitMultiplier;
        var breakEff = ultimate.breakEfficiencyIfNotBroken || 0;
        for (var h = 0; h < totalHits; h++) {
          if (!hitTarget.alive) {
            break;
          }
          var hitValue = (h === totalHits - 1 ? finalMultiplier : hitMultiplier) *
            ultimateDamageFactor;
          var restoredBreak = 0;
          if (breakEff && !hitTarget.broken) {
            unit.breakEfficiency += breakEff;
            restoredBreak = breakEff;
          }
          this.hitEnemy(unit, hitTarget, hitValue, ultimate.toughnessDamage, false);
          if (restoredBreak) {
            unit.breakEfficiency -= restoredBreak;
          }
        }
      }
    } else if (ultimate.targets === "all") {
      var allMultiplier = multiplier + (ultimate.perEnemyMultiplier
        ? living.length * ultimate.perEnemyMultiplier : 0);
      for (var i = 0; i < living.length; i++) {
        this.hitEnemy(unit, living[i], allMultiplier, ultimate.toughnessDamage, false);
        if (ultimate.burn && living[i].alive) {
          this.applyDot(living[i], ultimate.burn, unit);
        }
        if (ultimate.dot && living[i].alive) {
          ultimateDots.push(living[i]);
        }
      }
    } else if (ultimate.targets === "single_or_all") {
      var focus = target && target.alive ? target : living[0];
      if (focus) {
        var focusMultiplier = living.length === 1
          ? multiplier + (ultimate.allMultiplier || 0)
          : multiplier;
        this.hitEnemy(unit, focus, focusMultiplier, ultimate.toughnessDamage, false);
        if (ultimate.dot && focus.alive) {
          ultimateDots.push(focus);
        }
      }
    } else if (target) {
      this.hitEnemy(unit, target, multiplier, ultimate.toughnessDamage, false);
      if (ultimate.dot && target.alive) {
        ultimateDots.push(target);
      }
    }

    if (ultimate.extraHits) {
      for (var groupIndex = 0; groupIndex < ultimate.extraHits.length; groupIndex++) {
        var extraGroup = ultimate.extraHits[groupIndex];
        for (var extraIndex = 0; extraIndex < extraGroup.count; extraIndex++) {
          var extraPool = this.getLiving("enemy");
          if (!extraPool.length) {
            break;
          }
          var extraTarget;
          if (extraGroup.target === "highestHp") {
            extraTarget = extraPool.slice().sort(function (a, b) {
              return b.hp - a.hp;
            })[0];
          } else {
            extraTarget = this.rng.pick(extraPool);
          }
          if (extraTarget) {
            var extraMultiplier = extraGroup.multiplierByStar
              ? byStar(extraGroup.multiplierByStar, unit.star, extraGroup.multiplier || 0)
              : extraGroup.multiplier;
            this.hitEnemy(unit, extraTarget, extraMultiplier * ultimateDamageFactor,
              extraGroup.toughnessDamage !== undefined
                ? extraGroup.toughnessDamage
                : ultimate.toughnessDamage, false);
          }
        }
      }
    }

    var ultSelf = this;
    ultimateDots.forEach(function (hitTarget) {
      ultSelf.applyDot(hitTarget, ultimate.dot, unit);
    });

    if (ultimate.followUp) {
      var followTarget = target && target.alive ? target : living[0];
      if (followTarget) {
        var ultimateFollowMultiplier = ultimate.followUp.multiplier *
          (1 + this.getElationFollowUpBonus(unit)) * ultimateDamageFactor;
        this.hitEnemy(unit, followTarget, ultimateFollowMultiplier, ultimate.toughnessDamage, false);
        this.emit("afterFollowUp", {
          source: unit,
          target: followTarget,
          entry: { multiplier: ultimate.followUp.multiplier, source: unit, target: followTarget }
        });
      }
    }

    if (ultimate.tilesGain) {
      if (ultimate.sameSuit) {
        this.clearTiles(unit);
        this.drawTiles(unit, ultimate.tilesGain, Math.floor(this.rng.next() * 3));
      } else {
        this.drawTiles(unit, ultimate.tilesGain);
      }
      this.writeLog(unit.name + " gains " + ultimate.tilesGain + " Tile(s) (" + unit.tiles + "/4).");
    }

    if (ultimate.summon) {
      unit.summonTurns = ultimate.summon.turns;
      unit.summonFreshAction = this.actionCount;
      this.writeLog(ultimate.summon.name + " is summoned.");
      var summonTarget = target && target.alive ? target : this.getLiving("enemy")[0];
      if (summonTarget) {
        this.garmentmakerAttack(unit, summonTarget);
      }
    }
    if (ultimate.healPct || ultimate.healFlat) {
      var ultimateHeal = this.getAtk(unit) * (ultimate.healPct || 0) + (ultimate.healFlat || 0);
      var ultimateHealed = 0;
      var selfUltHeal = this;
      this.getLiving("player").forEach(function (ally) {
        ultimateHealed += selfUltHeal.healPlayer(ally, ultimateHeal);
      });
      if (ultimateHealed > 0) {
        this.writeLog(unit.name + " heals the squad for " + ultimateHealed + " HP.");
      }
    }
    if (ultimate.spGain) {
      this.sp = clamp(this.sp + ultimate.spGain, 0, this.maxSp);
      this.writeLog(unit.name + " restores " + ultimate.spGain + " Skill Point" +
        (ultimate.spGain === 1 ? "" : "s") + ".");
    }
    this.emit("afterUltimate", { unit: unit, target: target, ultimate: ultimate });
  };

  Battle.prototype.useUltimateFree = function (unitUid, targetUid) {
    if (this.status !== "active") {
      return this.getState();
    }
    var unit = this.players.filter(function (player) {
      return player.uid === unitUid && player.alive;
    })[0];
    if (!unit || !this.canUseUltimate(unit)) {
      return this.getState();
    }
    var target = this.resolveTarget(targetUid);
    this.useUltimate(unit, target);
    this.emit("allyAction", { actor: unit, actionId: "ultimate", target: target });
    this.checkEnd();
    return this.getState();
  };

  Battle.prototype.applyDot = function (target, dot, source) {
    if (!target.alive) {
      return;
    }
    if (!dot.noDamage) {
      var talentDot = source && source.kit && source.kit.talent && source.kit.talent.dotDmgPct
        ? source.kit.talent.dotDmgPct : 0;
      var damage = Math.max(1, Math.floor(this.getAtk(source) * dot.multiplier *
        (1 + this.bondMods.dotDmgPct) * (1 + talentDot)));
      target.dots = target.dots || [];
      target.dots.push({
        type: dot.type || "DoT",
        damage: damage,
        turns: dot.turns || 2,
        element: dot.element || source.element,
        sourceUid: source ? source.uid : null,
        multiplier: dot.multiplier
      });
      this.writeLog(target.name + " gains " + (dot.type || "DoT") + " (" + damage +
        " DMG per turn for " + (dot.turns || 2) + " turns).");
      this.emit("dotApplied", { target: target, dot: dot, source: source || null });
    }

    if (dot.debuff) {
      var debuff = dot.debuff;
      this.applyStatus(target, {
        id: debuff.id || dot.type || "debuff",
        name: debuff.name || dot.type || "Debuff",
        kind: debuff.kind || "debuff",
        turns: debuff.turns === undefined ? (dot.turns || 2) : debuff.turns,
        sourceUid: source ? source.uid : null,
        data: {
          defReduction: debuff.defReduction || 0,
          dmgTakenPct: debuff.dmgTakenPct || 0
        }
      });
    }
  };

  Battle.prototype.tickDots = function (unit) {
    if (!unit.dots || !unit.dots.length) {
      return true;
    }
    var self = this;
    unit.dots.forEach(function (dot) {
      if (!unit.alive) {
        return;
      }
      unit.damageVersion = (unit.damageVersion || 0) + 1;
      if (unit.infiniteHp) {
        self.writeLog(unit.name + " takes " + dot.damage + " " + dot.element + " DoT (∞ HP).");
      } else {
        unit.hp = Math.max(0, unit.hp - dot.damage);
        self.writeLog(unit.name + " takes " + dot.damage + " " + dot.element +
          " DoT (" + unit.hp + "/" + unit.maxHp + " HP).");
        if (unit.hp === 0) {
          unit.alive = false;
          self.writeLog(unit.name + " is defeated.");
          self.emit("unitDefeated", { unit: unit, killer: null, source: "dot" });
        }
      }
      var dotSource = dot.sourceUid ? self.units.filter(function (candidate) {
        return candidate.uid === dot.sourceUid;
      })[0] : null;
      self.recordDamage(unit.uid, dot.damage, dot.element, null, "dot", dotSource);
      dot.turns--;
    });
    unit.dots = unit.dots.filter(function (dot) {
      return dot.turns > 0;
    });
    return unit.alive;
  };

  Battle.prototype.hitEnemy = function (unit, target, multiplier, toughnessDamage, allowExtra) {
    if (!target || !target.alive) {
      return;
    }
    this.hitDepth++;
    try {
      var wasBroken = target.broken;
      this.emit("attackStart", { attacker: unit, target: target, multiplier: multiplier, toughnessDamage: toughnessDamage });
      var hit = this.calculateDamage(unit, target, multiplier, unit.element);
      this.damageEnemy(target, hit.amount, unit.element, toughnessDamage, unit, hit);

      if (!target.alive) {
        this.emit("afterHit", { attacker: unit, target: target, amount: hit.amount, hit: hit, wasBroken: wasBroken });
        return;
      }

      var superBreakPct = ((unit.kit.talent && unit.kit.talent.superBreakMaxHpPct) || 0) +
        this.bondMods.superBreakMaxHpPct;
      var superBreak = isFinite(target.maxHp)
        ? Math.floor(target.maxHp * superBreakPct)
        : 0;
      var fugueSuperBreak = 0;
      if (this.fugueUnit && this.fugueUnit.alive && wasBroken &&
          isFinite(target.maxHp) &&
          (unit.side === "player" || unit.side === "summon")) {
        var fugueScale = byStar(this.fugueSuperBreakScaleByStar || [1, 1, 1],
          this.fugueUnit.star, 1);
        var fugueBasePct = this.fugueSuperBreakBasePct || 0;
        var toughnessValue = toughnessDamage || 0;
        if (toughnessValue > 0) {
          var weakMatch = this.getDistinctWeaknesses(target).indexOf(unit.element) !== -1;
          if (unit.characterId !== "fugue" && !weakMatch) {
            toughnessValue *= 0.5;
          }
          fugueSuperBreak = Math.floor(target.maxHp * fugueBasePct *
            (toughnessValue / 30) * fugueScale);
        }
      }
      var totalSuperBreak = superBreak + fugueSuperBreak;
      if (wasBroken && totalSuperBreak > 0 && isFinite(target.maxHp)) {
        target.damageVersion = (target.damageVersion || 0) + 1;
        target.hp = Math.max(0, target.hp - totalSuperBreak);
        this.writeLog("Super Break deals " + totalSuperBreak + " DMG to " + target.name + ".");
        this.recordDamage(target.uid, totalSuperBreak, unit.element, null, "superbreak", unit);
        this.recordBondDamage(unit, totalSuperBreak);
        if (target.hp === 0) {
          target.alive = false;
          this.writeLog(target.name + " is defeated.");
          this.emit("unitDefeated", { unit: target, killer: unit });
          this.emit("afterHit", { attacker: unit, target: target, amount: hit.amount, hit: hit, wasBroken: wasBroken });
          return;
        }
      }

      if (allowExtra !== false && unit.kit.empowerment &&
          unit.kit.empowerment.extraTargetsAt &&
          unit.threads >= unit.kit.empowerment.extraTargetsAt) {
        var extra = this.getLiving("enemy").filter(function (enemy) {
          return enemy.uid !== target.uid;
        })[0];
        if (extra) {
          var extraHit = this.calculateDamage(unit, extra, multiplier, unit.element);
          this.writeLog("Golden Thread: " + unit.name + " strikes an additional target.");
          this.damageEnemy(extra, extraHit.amount, unit.element, toughnessDamage, unit, extraHit);
          this.emit("afterHit", { attacker: unit, target: extra, amount: extraHit.amount, hit: extraHit, wasBroken: false });
        }
      }

      this.emit("afterHit", { attacker: unit, target: target, amount: hit.amount, hit: hit, wasBroken: wasBroken });
    } finally {
      this.hitDepth--;
      if (this.hitDepth === 0 && !this.drainingFollowUps) {
        this.drainFollowUps();
      }
    }
  };

  Battle.prototype.queueFollowUp = function (entry) {
    if (!entry) {
      return;
    }
    this.followUpQueue.push(entry);
    if (this.hitDepth === 0) {
      this.drainFollowUps();
    }
  };

  Battle.prototype.drainFollowUps = function () {
    if (this.drainingFollowUps) {
      return;
    }
    this.drainingFollowUps = true;
    try {
      while (this.followUpQueue.length && this.status === "active") {
        var entry = this.followUpQueue.shift();
        if (!entry.source || !entry.source.alive) {
          continue;
        }
        if (entry.log) {
          this.writeLog(entry.log);
        }
        var toughness = entry.toughnessDamage === undefined ? 10 : entry.toughnessDamage;
        var followMultiplier = entry.multiplier * (1 + this.getElationFollowUpBonus(entry.source));
        if (entry.targets === "all") {
          var targets = this.getLiving("enemy");
          for (var i = 0; i < targets.length; i++) {
            this.hitEnemy(entry.source, targets[i], followMultiplier, toughness, entry.allowExtra);
          }
          this.emit("afterFollowUp", { source: entry.source, target: null, entry: entry });
        } else if (entry.target && entry.target.alive) {
          this.hitEnemy(entry.source, entry.target, followMultiplier, toughness, entry.allowExtra);
          this.emit("afterFollowUp", { source: entry.source, target: entry.target, entry: entry });
        } else if (entry.retargetRandom) {
          var retargetPool = this.getLiving("enemy");
          if (retargetPool.length) {
            var retarget = this.rng.pick(retargetPool);
            this.hitEnemy(entry.source, retarget, followMultiplier, toughness, entry.allowExtra);
            this.emit("afterFollowUp", { source: entry.source, target: retarget, entry: entry });
          }
        }
      }
    } finally {
      this.drainingFollowUps = false;
    }
  };

  Battle.prototype.garmentmakerAttack = function (unit, target) {
    var summon = unit.kit.ultimate.summon;
    if (!summon) {
      return;
    }
    var living = this.getLiving("enemy");
    if (!living.length) {
      return;
    }
    if (!target || !target.alive) {
      target = living[0];
    }
    var hit = this.calculateDamage(unit, target, summon.multiplier, unit.element);
    this.writeLog("Garmentmaker attacks " + target.name + ".");
    this.damageEnemy(target, hit.amount, unit.element, summon.toughnessDamage, unit, hit);
  };

  Battle.prototype.grantSpdBuff = function (unit, amount, turns) {
    unit.buffs.push({
      stat: "spd",
      amount: amount,
      turns: turns,
      appliedOnAction: this.actionCount
    });
    unit.spdBuffEvents++;
    this.writeLog(unit.name + " gains +" + amount + " SPD for " + turns + " turns.");

    if (unit.kit.empowerment && unit.kit.empowerment.maxThreads) {
      var maxThreads = unit.kit.empowerment.maxThreads;
      unit.threads = Math.min(maxThreads, unit.threads + 1);
      this.writeLog("Golden Thread " + unit.threads + "/" + maxThreads + ".");
    }
  };

  Battle.prototype.tickBuffs = function (unit) {
    var self = this;
    unit.buffs = unit.buffs.filter(function (buff) {
      if (buff.appliedOnAction === self.actionCount) {
        return true;
      }
      buff.turns--;
      return buff.turns > 0;
    });
  };

  Battle.prototype.getTurnOrder = function (limit) {
    if (this.status !== "active") {
      return [];
    }
    limit = limit || 10;
    var self = this;
    var sim = this.units.filter(function (unit) {
      return unit.alive && !unit.passive;
    }).map(function (unit) {
      return { unit: unit, av: unit.av };
    });
    var order = [];
    var elapsed = 0;

    for (var i = 0; i < limit && sim.length; i++) {
      var minAV = Math.min.apply(null, sim.map(function (entry) {
        return entry.av;
      }));

      if (minAV > 0) {
        sim.forEach(function (entry) {
          entry.av -= minAV;
        });
        elapsed += minAV;
      }

      var ready = sim.filter(function (entry) {
        return entry.av <= EPSILON;
      }).sort(function (a, b) {
        var speedDiff = self.getSpd(b.unit) - self.getSpd(a.unit);
        if (Math.abs(speedDiff) > EPSILON) {
          return speedDiff;
        }
        if (a.unit.side !== b.unit.side) {
          return a.unit.side === "player" ? -1 : 1;
        }
        return a.unit.uid < b.unit.uid ? -1 : 1;
      });

      var picked = ready[0];
      if (!picked) {
        break;
      }

      order.push({
        uid: picked.unit.uid,
        side: picked.unit.side,
        slot: picked.unit.slot,
        name: picked.unit.name,
        initials: picked.unit.initials,
        element: picked.unit.element,
        av: Math.round(elapsed * 10) / 10,
        broken: picked.unit.side === "enemy" ? picked.unit.broken : undefined
      });

      picked.av = 10000 / self.getSpd(picked.unit);
    }

    return order;
  };

  Battle.prototype.getState = function () {
    var self = this;
    return {
      status: this.status,
      elapsedAV: Math.round(this.elapsedAV * 10) / 10,
      turnLimitAV: this.turnLimitAV,
      bonusGold: this.bonusGold,
      allyDefeated: this.allyDefeated,
      goldenEpicStacks: this.goldenEpicStacks,
      goldenCipherRecorded: this.goldenCipherRecorded,
      goldenCipherOldPatronUid: this.goldenCipherOldPatronUid,
      planetSuperstar: this.planetSuperstar,
      sp: this.sp,
      maxSp: this.maxSp,
      punchline: this.punchline,
      healingTally: this.healingTally,
      punchlineActive: this.players.some(function (player) {
        return self.isElationUnit(player);
      }),
      bondLevels: this.bondLevels,
      bondDamage: Object.keys(this.bondLevels).map(function (id) {
        var def = DATASET && DATASET.bondById ? DATASET.bondById(id) : null;
        return {
          id: id,
          name: def ? def.name : id,
          amount: Math.round((self.bondDamage[id] || 0) * 10) / 10
        };
      }).sort(function (a, b) {
        return b.amount - a.amount;
      }),
      actionCount: this.actionCount,
      waitingForPlayer: this.waitingForPlayer ? this.waitingForPlayer.uid : null,
      actions: this.getAvailableActions(),
      turnOrder: this.getTurnOrder(10),
      units: this.units.map(function (unit) {
        var isPlayer = unit.side === "player";
        var isEnemy = unit.side === "enemy";
        var isSummon = unit.side === "summon";
        var isPuppet = unit.side === "puppet";
        var isCountdown = unit.side === "countdown";
        return {
          uid: unit.uid,
          side: unit.side,
          position: unit.position,
          slot: isPlayer ? unit.slot : undefined,
          star: isPlayer ? unit.star : undefined,
          equipment: isPlayer ? unit.equipment.slice() : undefined,
          role: isPlayer ? unit.role : undefined,
          isElation: isPlayer ? self.isElationUnit(unit) : undefined,
          characterId: isPlayer || isSummon ? unit.characterId : undefined,
          ownerUid: isSummon || isPuppet ? unit.ownerUid : undefined,
          hostUid: isSummon ? unit.hostUid : undefined,
          isSummon: isSummon || undefined,
          summonKind: isSummon ? unit.summonKind : undefined,
          hasHp: isSummon ? unit.hasHp !== false : undefined,
          targetable: isSummon ? unit.targetable !== false : undefined,
          bondmateUid: isPlayer ? unit.bondmateUid : undefined,
          isPuppet: isPuppet || undefined,
          actionsRemaining: isPuppet ? unit.actionsRemaining : undefined,
          isCountdown: isCountdown || undefined,
          color: unit.color,
          name: unit.name,
          initials: unit.initials,
          element: unit.element,
          hp: Math.max(0, Math.round(unit.hp * 10) / 10),
          maxHp: unit.maxHp,
          shield: isPlayer ? Math.round((unit.shield || 0) * 10) / 10 : undefined,
          infiniteHp: unit.infiniteHp || undefined,
          damageVersion: unit.damageVersion || 0,
          atk: Math.round(self.getAtk(unit) * 10) / 10,
          def: Math.round(self.getDef(unit) * 10) / 10,
          spd: Math.round(self.getSpd(unit) * 10) / 10,
          av: Math.round(unit.av * 10) / 10,
          energy: isPlayer ? Math.round(unit.energy * 10) / 10 : undefined,
          maxEnergy: isPlayer ? unit.maxEnergy : undefined,
          hasUltimate: isPlayer
            ? (!!unit.kit.ultimate && unit.kit.ultimate.trigger !== "lowHp")
            : undefined,
          passive: isPlayer ? !!unit.passive : undefined,
          extraTurnActive: isPlayer ? !!unit.extraTurnActive : undefined,
          ultimateTrigger: isPlayer && unit.kit.ultimate
            ? (unit.kit.ultimate.trigger || null)
            : undefined,
          ashveilCharge: isPlayer ? (unit.ashveilCharge || 0) : undefined,
          himekoCharge: isPlayer ? (unit.himekoCharge || 0) : undefined,
          hiddenScore: isPlayer
            ? ((unit.resources && unit.resources.hiddenScore) || 0)
            : undefined,
          luochaFirstAid: isPlayer ? (unit.luochaFirstAid || 0) : undefined,
          gepardCharge: isPlayer ? (unit.gepardCharge || 0) : undefined,
          fuxuanFlips: isPlayer ? (unit.fuxuanFlips || 0) : undefined,
          robinConcerto: isPlayer ? !!unit.robinConcerto : undefined,
          boothillAdvantagePockets: isPlayer ? (unit.boothillAdvantagePockets || 0) : undefined,
          boothillStandoff: isPlayer ? !!unit.boothillStandoffUid : undefined,
          evernightMemory: isPlayer ? (unit.evernightMemory || 0) : undefined,
          evernightDark: isPlayer ? !!unit.evernightDark : undefined,
          theHertaInspiration: isPlayer ? (unit.theHertaInspiration || 0) : undefined,
          trailMemCharge: isPlayer ? (unit.trailMemCharge || 0) : undefined,
          sparxieTraffic: isPlayer ? (unit.sparxieTraffic || 0) : undefined,
          sparxieFans: isPlayer ? (unit.sparxieFans || 0) : undefined,
          topazGoldEarned: isPlayer ? (unit.topazGoldEarned || 0) : undefined,
          weltCountdownExtended: isPlayer ? (unit.weltCountdownExtended || 0) : undefined,
          archerCharge: isPlayer ? (unit.archerCharge || 0) : undefined,
          magicianCharge: isPlayer ? (unit.magicianCharge || 0) : undefined,
          archerCircuitActive: isPlayer ? !!unit.archerCircuitActive : undefined,
          archerCircuitCount: isPlayer ? (unit.archerCircuitCount || 0) : undefined,
          archerCircuitStacks: isPlayer ? (unit.archerCircuitStacks || 0) : undefined,
          bronyaForm: isPlayer && unit.characterId === "bronya" ? self.bronyaForm : undefined,
          yunliSwordShields: isPlayer ? (unit.yunliSwordShields || 0) : undefined,
          jingyuanLordHits: isPlayer ? (function () {
            var lord = self.summons.filter(function (summon) {
              return summon.ownerUid === unit.uid && summon.alive &&
                summon.characterId === "lightningLord";
            })[0];
            return lord ? (lord.lordHits || 0) : 0;
          })() : undefined,
          cerydraCharge: isPlayer ? (unit.cerydraCharge || 0) : undefined,
          saberStacks: isPlayer ? (unit.saberStacks || 0) : undefined,
          saberBonusHits: isPlayer ? (unit.saberBonusHits || 0) : undefined,
          saberOverflow: isPlayer ? (unit.saberOverflow || 0) : undefined,
          gluttony: isPlayer ? (unit.gluttony || 0) : undefined,
          interest: isPlayer ? (unit.interest || 0) : undefined,
          resources: isPlayer ? (function () {
            var out = {};
            Object.keys(unit.resources || {}).forEach(function (key) {
              out[key] = unit.resources[key];
            });
            return out;
          })() : undefined,
          resource: isPlayer && unit.kit.ultimate && unit.kit.ultimate.resource ? {
            key: unit.kit.ultimate.resource,
            label: unit.kit.ultimate.resourceLabel || unit.kit.ultimate.resource,
            value: unit.resources[unit.kit.ultimate.resource] || 0,
            max: unit.kit.ultimate.resourceMax || 12
          } : undefined,
          critRate: unit.critRate,
          critDmg: unit.critDmg,
          luckyRate: unit.luckyRate,
          luckyDmg: unit.luckyDmg,
          ultReady: isPlayer ? self.canUseUltimate(unit) : undefined,
          supremeStance: isPlayer ? unit.supremeStance : undefined,
          completeCombustion: isPlayer ? unit.completeCombustion : undefined,
          toughness: isEnemy ? unit.toughness : undefined,
          maxToughness: isEnemy ? unit.maxToughness : undefined,
          cloudToughness: isEnemy ? unit.cloudToughness : undefined,
          cloudMaxToughness: isEnemy ? unit.cloudMaxToughness : undefined,
          weakness: isEnemy ? self.getDistinctWeaknesses(unit) : undefined,
          broken: isEnemy ? unit.broken : undefined,
          boss: isEnemy ? unit.boss : undefined,
          dots: isEnemy ? (unit.dots || []).map(function (dot) {
            return { type: dot.type, damage: dot.damage, turns: dot.turns, element: dot.element };
          }) : undefined,
          threads: isPlayer ? unit.threads : undefined,
          tiles: isPlayer ? unit.tiles : undefined,
          hiddenHand: isPlayer ? unit.hiddenHand : undefined,
          tempSp: isPlayer ? unit.tempSp : undefined,
          followUps: isPlayer ? unit.followUps : undefined,
          summonTurns: isPlayer ? unit.summonTurns : undefined,
          revives: isPlayer ? unit.revives : undefined,
          statuses: (unit.statuses || []).map(function (status) {
            return {
              id: status.id,
              name: status.name,
              kind: status.kind,
              stacks: status.stacks,
              maxStacks: status.maxStacks,
              turns: status.turns,
              sourceUid: status.sourceUid,
              data: status.data
            };
          }),
          buffs: isPlayer || isSummon ? unit.buffs.map(function (buff) {
            return { stat: buff.stat, amount: buff.amount, turns: buff.turns };
          }) : undefined,
          alive: unit.alive
        };
      }),
      damageEvents: this.damageEvents.slice(-50),
      log: this.log.slice()
    };
  };

  Battle.prototype.runAuto = function (policy) {
    policy = policy || function (state, actions) {
      var ultimate = actions.filter(function (a) { return a.id === "ultimate" && a.available; })[0];
      if (ultimate) {
        return "ultimate";
      }
      var skill = actions.filter(function (a) { return a.id === "skill" && a.available; })[0];
      if (skill) {
        return "skill";
      }
      return "basic";
    };

    var guard = 0;
    while (this.status === "active" && guard < 100) {
      var state = this.getState();
      if (!state.waitingForPlayer) {
        this.step();
        guard++;
        continue;
      }
      var action = policy(state, state.actions);
      this.performAction(action);
      guard++;
    }
    return this.getState();
  };

  function createBattle(options) {
    return new Battle(options);
  }

  return {
    Battle: Battle,
    createBattle: createBattle,
    GENERIC_ENEMIES: GENERIC_ENEMIES
  };
});
