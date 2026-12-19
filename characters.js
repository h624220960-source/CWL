(function (root, factory) {
  if (typeof module === "object" && module.exports) {
    module.exports = factory();
  } else {
    root.CW_CHARACTERS = factory();
  }
})(typeof globalThis !== "undefined" ? globalThis : this, function () {
  "use strict";

  var ELEMENTS = {
    Physical: { color: "#c9c9c9", icon: "\u2694" },
    Fire: { color: "#ff6b4a", icon: "\uD83D\uDD25" },
    Ice: { color: "#7fd4ff", icon: "\u2744" },
    Lightning: { color: "#b98cff", icon: "\u26A1" },
    Wind: { color: "#5fd3a0", icon: "\uD83C\uDF43" },
    Quantum: { color: "#6a7cff", icon: "\u25C8" },
    Imaginary: { color: "#ffd75e", icon: "\u2726" }
  };

  var POSITIONS = {
    on: {
      label: "On-Field",
      short: "ON",
      desc: "Deployed in front. Targetable, can attack, and is controlled directly or by auto-play."
    },
    off: {
      label: "Off-Field",
      short: "OFF",
      desc: "Deployed in back. Untargetable, acts automatically, and supports allies unless its kit says otherwise."
    },
    both: {
      label: "On / Off-Field",
      short: "BOTH",
      desc: "Can be deployed in either area without losing its Currency Wars empowerment."
    }
  };

  var COST_LABEL = { 1: "1-cost", 2: "2-cost", 3: "3-cost", 4: "4-cost", 5: "5-cost" };

  function ashveilKit(position) {
    var isOn = position === "on";
    var followUpByStar = isOn
      ? [1.75, 2.18, 3.15, 4.90]
      : [2.40, 3.00, 4.32, 6.72];
    var ultimateByStar = isOn
      ? [3.50, 4.37, 6.30, 9.80]
      : [4.00, 5.00, 7.20, 11.20];

    function starValue(values, unit) {
      var index = Math.max(0, Math.min(values.length - 1, (unit.star || 1) - 1));
      return values[index];
    }

    function followUpMultiplier(unit, baseValues) {
      var talent = unit.kit.talent;
      var base = starValue(baseValues, unit);
      var followUpBonus = starValue(talent.followUpDmgPctByStar, unit);
      var gluttonyBonus = starValue(talent.gluttonyDmgPctByStar, unit) *
        (unit.gluttony || 0);
      return base * (1 + followUpBonus + gluttonyBonus);
    }

    return {
      initials: "AS",
      role: "attacker",
      autoOffField: !isOn,
      offFieldSpeedByStar: isOn ? undefined : [2, 2.5, 3, 3],
      preferTargetStatus: isOn ? undefined : "ashveil_bait",
      maxEnergy: 150,
      startEnergy: 75,
      basic: {
        name: "Talons: Inculcate Decorum",
        multiplier: 1.0,
        targets: 1,
        energyGain: 20,
        spGain: 1,
        toughnessDamage: 20
      },
      skill: {
        name: "Whip Call, Hunting the Beasts",
        type: "baitStrike",
        multiplier: 2.0,
        multiplierByStar: [2.0, 2.5, 3.6, 5.6],
        baitBonusByStar: [1.0, 1.25, 1.8, 2.8],
        baitStatusId: "ashveil_bait",
        markBait: true,
        autoBaitIfMissing: true,
        energyGain: 20,
        spCost: isOn ? 1 : 0,
        offFieldSpCost: 0,
        offFieldGluttonyGain: isOn ? 0 : 1,
        toughnessDamage: 20
      },
      ultimate: {
        name: "Feast Without Beginning or End",
        energyCost: 150,
        targets: "single",
        multiplier: ultimateByStar[0],
        multiplierByStar: ultimateByStar,
        toughnessDamage: 30
      },
      talent: {
        startCharge: 2,
        maxCharge: 3,
        maxGluttony: 16,
        baitDefReductionByStar: [0.30, 0.40, 0.50, 0.60],
        followUpByStar: followUpByStar,
        followUpDmgPctByStar: [0.80, 1.00, 1.20, 1.40],
        gluttonyDmgPctByStar: [0.10, 0.12, 0.15, 0.17],
        teamCritDmgByStar: [0.40, 0.50, 0.60, 0.70]
      },
      hooks: {
        battleStart: function (ctx) {
          var self = ctx.self;
          self.ashveilCharge = self.kit.talent.startCharge || 2;
          self.gluttony = 0;
          self.ashveilBaitAction = -1;
          var critDmg = isOn ? 0.40 : starValue([0.40, 0.50, 0.60, 0.70], self);
          ctx.battle.getLiving("player").forEach(function (ally) {
            ctx.battle.applyStatus(ally, {
              id: "ashveil_team_crit",
              name: "Alpha",
              kind: "buff",
              stacks: 1,
              maxStacks: 1,
              turns: null,
              sourceUid: self.uid,
              data: { critDmg: critDmg }
            });
          });
          ctx.battle.ensureAshveilBait(self);
        },
        turnStart: function (ctx) {
          if (ctx.self.alive) {
            ctx.battle.ensureAshveilBait(ctx.self);
          }
        },
        afterHit: function (ctx) {
          var self = ctx.self;
          if (!self.alive || !ctx.target || !ctx.target.alive ||
              !ctx.attacker || ctx.attacker.side !== "player" ||
              ctx.attacker.position !== "on" || ctx.attacker.uid === self.uid) {
            return;
          }
          if (!ctx.battle.hasStatus(ctx.target, "ashveil_bait")) {
            return;
          }
          if (self.ashveilBaitAction === ctx.battle.actionCount) {
            return;
          }
          self.ashveilBaitAction = ctx.battle.actionCount;
          ctx.battle.gainEnergy(self, 8);
          if ((self.ashveilCharge || 0) <= 0) {
            return;
          }
          self.ashveilCharge -= 1;
          var multiplier = followUpMultiplier(self,
            self.kit.talent.followUpByStar);
          ctx.battle.queueFollowUp({
            source: self,
            target: ctx.target,
            multiplier: multiplier,
            toughnessDamage: 10,
            allowExtra: false,
            log: self.name + " launches a follow-up attack on Bait."
          });
          self.gluttony = Math.min(self.kit.talent.maxGluttony || 16,
            (self.gluttony || 0) + 2);
        },
        afterFollowUp: function (ctx) {
          if (ctx.source && ctx.source.uid === ctx.self.uid) {
            ctx.battle.gainEnergy(ctx.self, 5);
          }
        },
        unitDefeated: function (ctx) {
          var self = ctx.self;
          if (!self.alive || !ctx.unit || ctx.unit.side !== "enemy") {
            return;
          }
          var gain = isOn
            ? (ctx.killer && ctx.killer.side !== "enemy" && ctx.killer.uid !== self.uid)
            : true;
          if (gain) {
            self.gluttony = Math.min(self.kit.talent.maxGluttony || 16,
              (self.gluttony || 0) + 2);
          }
          ctx.battle.ensureAshveilBait(self);
        },
        afterUltimate: function (ctx) {
          var self = ctx.self;
          if (!self.alive || ctx.unit.uid !== self.uid) {
            return;
          }
          var battle = ctx.battle;
          var target = ctx.target && ctx.target.alive
            ? ctx.target
            : battle.getAshveilBaitTarget();
          if (target) {
            battle.setAshveilBait(self, target);
          } else {
            battle.ensureAshveilBait(self);
          }
          if (!isOn) {
            self.gluttony = Math.min(self.kit.talent.maxGluttony || 16,
              (self.gluttony || 0) + 2);
          }
          self.ashveilCharge = Math.min(self.kit.talent.maxCharge || 3,
            (self.ashveilCharge || 0) + 3);
          var bait = battle.getAshveilBaitTarget() || battle.ensureAshveilBait(self);
          if (bait) {
            battle.writeLog(self.name + " launches an enhanced follow-up attack.");
            battle.hitEnemy(self, bait, followUpMultiplier(self,
              self.kit.talent.followUpByStar), 10, false);
            battle.gainEnergy(self, 5);
          }
          while ((self.gluttony || 0) >= 4 && battle.getLiving("enemy").length) {
            var extraTarget = battle.getAshveilBaitTarget() || battle.ensureAshveilBait(self);
            if (!extraTarget) {
              break;
            }
            self.gluttony -= 4;
            battle.hitEnemy(self, extraTarget, followUpMultiplier(self,
              self.kit.talent.followUpByStar), 10, false);
          }
        }
      }
    };
  }

  function gilgameshKit() {
    function starValue(values, unit) {
      var index = Math.max(0, Math.min(values.length - 1, (unit.star || 1) - 1));
      return values[index];
    }

    return {
      initials: "GI",
      role: "attacker",
      autoOffField: true,
      offFieldSpeedByStar: [2, 2.5, 3, 3],
      maxEnergy: 360,
      startEnergy: 180,
      basic: {
        name: "Carefree",
        multiplier: 1.0,
        multiplierByStar: [1.0, 1.25, 1.8, 2.8],
        targets: 1,
        energyGain: 20,
        spGain: 1,
        toughnessDamage: 20
      },
      skill: {
        name: "King's Treasure",
        multiplier: 3.0,
        multiplierByStar: [3.0, 3.75, 5.4, 8.4],
        adjacentMultiplier: 1.5,
        adjacentMultiplierByStar: [1.5, 1.875, 2.7, 4.2],
        targets: 1,
        energyGain: 30,
        spCost: 0,
        offFieldSpCost: 0,
        toughnessDamage: 20,
        adjacentToughnessDamage: 10,
        selfStatus: {
          id: "gilgamesh_king",
          name: "King's Recognition",
          kind: "buff",
          stacks: 1,
          maxStacks: 1,
          turns: 3,
          data: { defIgnore: 0.30 }
        }
      },
      ultimate: {
        name: "Enuma Elish",
        energyCost: 360,
        targets: "all",
        multiplier: 6.0,
        multiplierByStar: [6.0, 7.5, 10.8, 16.8],
        toughnessDamage: 30,
        extraHits: [
          {
            count: 10,
            multiplier: 0.6,
            multiplierByStar: [0.6, 0.75, 1.08, 1.68],
            target: "random",
            toughnessDamage: 5
          }
        ]
      },
      talent: {
        initialInterestByStar: [3, 4, 5, 6],
        interestCritDmgByStar: [0.20, 0.25, 0.30, 0.35],
        interestSpdPct: 0.05,
        teamAtkPct: 0.30,
        teamCritDmgPct: 0.30,
        energyCapThreshold: 140,
        energyCapBonusPerPoint: 0.01,
        energyCapBonusMax: 0.60,
        luckyDmgPerEquipment: 0.02,
        luckyDmgAmplificationByStar: [2, 3, 4, 5],
        ultimateDmgBuffByStar: [0.25, 0.30, 0.35, 0.40]
      },
      hooks: {
        battleStart: function (ctx) {
          var self = ctx.self;
          var talent = self.kit.talent;
          ctx.battle.getLiving("player").forEach(function (ally) {
            var excess = Math.max(0, (ally.maxEnergy || 0) -
              (talent.energyCapThreshold || 140));
            var extra = Math.min(talent.energyCapBonusMax || 0.60,
              excess * (talent.energyCapBonusPerPoint || 0.01));
            ctx.battle.applyStatus(ally, {
              id: "gilgamesh_aura",
              name: "King's Presence",
              kind: "buff",
              stacks: 1,
              maxStacks: 1,
              turns: null,
              sourceUid: self.uid,
              data: {
                atkPct: (talent.teamAtkPct || 0.30) + extra,
                critDmg: (talent.teamCritDmgPct || 0.30) + extra
              }
            });
          });
          var gearCount = 0;
          ctx.battle.players.forEach(function (player) {
            gearCount += player.equipment ? player.equipment.length : 0;
          });
          if (gearCount > 0) {
            var teamLucky = gearCount * (talent.luckyDmgPerEquipment || 0.02);
            var selfScale = starValue(talent.luckyDmgAmplificationByStar || [2], self);
            ctx.battle.getLiving("player").forEach(function (ally) {
              var lucky = ally.uid === self.uid ? teamLucky * selfScale : teamLucky;
              ctx.battle.applyStatus(ally, {
                id: "gilgamesh_lucky",
                name: "King's Treasury",
                kind: "buff",
                stacks: 1,
                maxStacks: 1,
                turns: null,
                sourceUid: self.uid,
                data: { luckyDmg: lucky }
              });
            });
          }
          self.interest = 0;
          ctx.battle.addInterest(self, starValue(talent.initialInterestByStar, self));
        },
        allyAction: function (ctx) {
          var self = ctx.self;
          if (!self.alive || !ctx.actor || ctx.actor.side !== "player" ||
              ctx.actor.uid === self.uid) {
            return;
          }
          ctx.battle.addInterest(self, 1);
        },
        afterUltimate: function (ctx) {
          var self = ctx.self;
          if (!self.alive) {
            return;
          }
          if (ctx.unit.uid === self.uid) {
            ctx.battle.addInterest(self, 2);
            return;
          }
          if (ctx.unit.side !== "player") {
            return;
          }
          ctx.battle.addInterest(self, 3);
          ctx.battle.gainEnergy(self, (ctx.ultimate.energyCost || 0) * 0.30);
          ctx.battle.applyStatus(self, {
            id: "gilgamesh_ultimate_buff",
            name: "King's Burden",
            kind: "buff",
            stacks: 1,
            maxStacks: 1,
            turns: 2,
            sourceUid: self.uid,
            data: {
              ultimateDmgPct: starValue(self.kit.talent.ultimateDmgBuffByStar, self)
            }
          });
        }
      }
    };
  }

  function seeleStarValue(values, unit) {
    var index = Math.max(0, Math.min(values.length - 1, (unit.star || 1) - 1));
    return values[index];
  }

  function natashaKit(position) {
    var onField = position === "on";
    return {
      initials: "NA",
      role: "healer",
      passive: true,
      maxEnergy: 90,
      startEnergy: 45,
      ultimate: {
        name: "Gift of Rebirth",
        type: "giftOfRebirth",
        energyCost: 90,
        healMaxHpPctByStar: onField
          ? [0.105, 0.122, 0.157]
          : [0.12, 0.14, 0.18],
        healFlatByStar: onField
          ? [210, 245, 315]
          : [240, 280, 360],
        giftDmgPctByStar: [0.20, 0.30, 0.40],
        giftHealPctByStar: onField
          ? [0.052, 0.061, 0.078]
          : [0.06, 0.07, 0.09],
        giftHealFlatByStar: onField
          ? [105, 122, 157]
          : [120, 140, 180],
        giftMaxStacks: 5,
        giftTurns: 2
      },
      hooks: {
        playerDamaged: function (ctx) {
          var self = ctx.self;
          if (!self.alive || !ctx.attacker || ctx.attacker.side !== "enemy") {
            return;
          }
          if (self.natashaEnergyAction === ctx.battle.actionCount) {
            return;
          }
          self.natashaEnergyAction = ctx.battle.actionCount;
          ctx.battle.gainEnergy(self, 15);
        },
        energyGained: function (ctx) {
          var self = ctx.self;
          if (!self.alive || ctx.unit !== self || self.natashaCasting) {
            return;
          }
          if (self.energy >= self.maxEnergy) {
            self.natashaCasting = true;
            ctx.battle.useUltimateFree(self.uid, null);
            self.natashaCasting = false;
          }
        },
        turnStart: function (ctx) {
          var self = ctx.self;
          if (!self.alive || !ctx.unit || ctx.unit.side !== "player") {
            return;
          }
          var gift = ctx.battle.getStatus(ctx.unit, "natasha_gift");
          if (!gift) {
            return;
          }
          var amount = self.maxHp * (gift.data.healPct || 0) +
            (gift.data.healFlat || 0);
          if (amount > 0) {
            ctx.battle.healPlayer(ctx.unit, amount);
          }
        }
      }
    };
  }

  function jingliuKit() {
    function tryLowHpUltimate(battle, unit) {
      if (!unit.alive || unit.jingliuCasting) {
        return;
      }
      if (!battle.canUseUltimate(unit)) {
        return;
      }
      unit.jingliuCasting = true;
      battle.useUltimateFree(unit.uid, null);
      unit.jingliuCasting = false;
    }

    return {
      initials: "JI",
      role: "attacker",
      autoOffField: true,
      autoOffFieldUltimate: false,
      offFieldSpeedByStar: [2, 2.5, 3],
      skill: {
        name: "Cold River Mirrors the Moon",
        type: "jingliuBlade",
        targets: 1,
        spCost: 0,
        offFieldSpCost: 0,
        energyGain: 0,
        toughnessDamage: 30,
        adjacentToughnessDamage: 15,
        selfHpCostPct: 0.33,
        teamCritDmgByStar: [0.60, 0.80, 1.00],
        teamCritTurns: 3,
        bloodflameHpDrainPct: 0.02,
        maxHpMultByStar: [2.4, 3.0, 4.32],
        adjacentMaxHpMultByStar: [1.2, 1.5, 2.16],
        formCritDmgByStar: [2.20, 2.60, 3.00]
      },
      ultimate: {
        name: "Ephemeral Blossom, Dream of the Heavenly River",
        type: "jingliuMoon",
        trigger: "lowHp",
        hpThreshold: 0.05,
        energyCost: 0,
        maxHpPctByStar: [6.0, 7.5, 10.8],
        adjacentMaxHpPctByStar: [3.0, 3.75, 5.4],
        selfHealPct: 1.0,
        toughnessDamage: 30,
        adjacentToughnessDamage: 15
      },
      hooks: {
        turnStart: function (ctx) {
          if (ctx.unit.uid === ctx.self.uid) {
            tryLowHpUltimate(ctx.battle, ctx.self);
          }
        },
        allyAction: function (ctx) {
          if (ctx.actionId === "ultimate") {
            return;
          }
          tryLowHpUltimate(ctx.battle, ctx.self);
        }
      }
    };
  }

  function himekoKit() {
    function starValue(values, unit) {
      var index = Math.max(0, Math.min(values.length - 1, (unit.star || 1) - 1));
      return values[index];
    }

    return {
      initials: "HI",
      role: "attacker",
      skillOnly: true,
      autoOffField: true,
      offFieldSpeedByStar: [2, 2.5, 3],
      skill: {
        name: "Meltcore Burst",
        multiplier: 3.2,
        multiplierByStar: [3.2, 4.0, 5.76],
        adjacentMultiplier: 1.6,
        adjacentMultiplierByStar: [1.6, 2.0, 2.88],
        targets: 1,
        spCost: 0,
        offFieldSpCost: 0,
        energyGain: 0,
        toughnessDamage: 30,
        adjacentToughnessDamage: 15
      },
      talent: {
        breakEffectByStar: [1.0, 1.5, 2.5],
        followUpByStar: [2.0, 2.5, 3.6],
        followUpToughnessDamage: 20,
        vulnerabilityByStar: [0.10, 0.15, 0.20],
        vulnerabilityTurns: 2,
        startCharge: 1,
        maxCharge: 3
      },
      hooks: {
        battleStart: function (ctx) {
          ctx.self.himekoCharge = ctx.self.kit.talent.startCharge || 1;
        },
        afterBreak: function (ctx) {
          var self = ctx.self;
          if (!self.alive) {
            return;
          }
          var maxCharge = (self.kit.talent && self.kit.talent.maxCharge) || 3;
          if ((self.himekoCharge || 0) < maxCharge) {
            self.himekoCharge = (self.himekoCharge || 0) + 1;
            ctx.battle.writeLog(self.name + " gains Charge (" +
              self.himekoCharge + "/" + maxCharge + ").");
          }
        },
        afterHit: function (ctx) {
          if (!ctx.self.alive || !ctx.attacker ||
              ctx.attacker.side === "enemy") {
            return;
          }
          ctx.self.himekoAttackAction = ctx.battle.actionCount;
        },
        allyAction: function (ctx) {
          var self = ctx.self;
          if (!self.alive ||
              (self.himekoCharge || 0) < 3 ||
              self.himekoAttackAction !== ctx.battle.actionCount ||
              self.himekoFollowUpAction === ctx.battle.actionCount) {
            return;
          }
          self.himekoFollowUpAction = ctx.battle.actionCount;
          self.himekoCharge = 0;
          ctx.battle.queueFollowUp({
            source: self,
            targets: "all",
            multiplier: starValue(self.kit.talent.followUpByStar, self),
            toughnessDamage: self.kit.talent.followUpToughnessDamage || 20,
            allowExtra: false,
            log: self.name + " launches a follow-up attack.",
            himeko: true
          });
        },
        afterFollowUp: function (ctx) {
          var self = ctx.self;
          if (!self.alive || !ctx.source || ctx.source.uid !== self.uid ||
              !ctx.entry || !ctx.entry.himeko) {
            return;
          }
          var vulnerability = starValue(self.kit.talent.vulnerabilityByStar, self);
          ctx.battle.getLiving("enemy").forEach(function (enemy) {
            ctx.battle.applyStatus(enemy, {
              id: "himeko_vulnerability",
              name: "Himeko's Mark",
              kind: "debuff",
              stacks: 1,
              maxStacks: 1,
              turns: self.kit.talent.vulnerabilityTurns || 2,
              sourceUid: self.uid,
              data: { dmgTakenPct: vulnerability }
            });
          });
        }
      }
    };
  }

  function saberKit(position) {
    function starValue(values, unit) {
      var index = Math.max(0, Math.min(values.length - 1, (unit.star || 1) - 1));
      return values[index];
    }

    var onField = position === "on";
    return {
      initials: "SA",
      role: "attacker",
      autoOffField: true,
      offFieldSpeedByStar: [2, 2.5, 3],
      maxEnergy: 360,
      startEnergy: 180,
      basic: {
        name: "Golden Royalty Unleashed",
        type: "saberBasic",
        multiplier: 2.0,
        multiplierByStar: [2.0, 2.5, 3.6],
        twoEnemyBonusByStar: [2.0, 2.5, 3.6],
        oneEnemyBonusByStar: [3.0, 3.75, 5.4],
        targets: "all",
        spGain: 1,
        energyGain: 20,
        energyPerResonance: 10,
        toughnessDamage: 20
      },
      ultimate: {
        name: "Excalibur",
        type: "saberExcalibur",
        energyCost: 360,
        targets: "all",
        multiplier: 3.6,
        multiplierByStar: [3.6, 4.5, 6.48],
        extraHitCount: 10,
        extraHitMultiplier: 1.4,
        extraHitMultiplierByStar: [1.4, 1.75, 2.52],
        energyPerResonance: 10,
        toughnessDamage: 30,
        extraToughnessDamage: 10
      },
      talent: {
        startStacks: 1,
        allyUltStackByStar: [5, 6, 7],
        allyUltHitGainByStar: onField ? [1, 2, 3] : [1, 1, 1],
        maxBonusHitsByStar: onField ? [4, 8, 12] : [4, 6, 8],
        critDmgByStar: [0.88, 1.00, 1.20],
        overflowEnergyMax: 120
      },
      hooks: {
        battleStart: function (ctx) {
          var self = ctx.self;
          var talent = self.kit.talent;
          self.saberStacks = talent.startStacks || 1;
          self.saberBonusHits = 0;
          self.saberOverflow = 0;
          ctx.battle.applyStatus(self, {
            id: "saber_king",
            name: "King's Heart",
            kind: "buff",
            stacks: 1,
            maxStacks: 1,
            turns: null,
            sourceUid: self.uid,
            data: { critDmg: starValue(talent.critDmgByStar, self) }
          });
        },
        afterUltimate: function (ctx) {
          var self = ctx.self;
          if (!self.alive || !ctx.unit || ctx.unit.uid === self.uid ||
              ctx.unit.side !== "player") {
            return;
          }
          var talent = self.kit.talent;
          var stackGain = starValue(talent.allyUltStackByStar, self);
          self.saberStacks = (self.saberStacks || 0) + stackGain;
          var hitGain = starValue(talent.allyUltHitGainByStar, self);
          var maxHits = starValue(talent.maxBonusHitsByStar, self);
          self.saberBonusHits = Math.min(maxHits,
            (self.saberBonusHits || 0) + hitGain);
          ctx.battle.writeLog(self.name + " gains " + stackGain +
            " Core Resonance and +" + hitGain + " bonus Ultimate hit" +
            (hitGain === 1 ? "" : "s") + " (" + self.saberBonusHits + "/" +
            maxHits + ").");
        }
      }
    };
  }

  function anaxaKit() {
    function starValue(values, unit) {
      var index = Math.max(0, Math.min(values.length - 1, (unit.star || 1) - 1));
      return values[index];
    }

    return {
      initials: "AN",
      role: "attacker",
      skillOnly: true,
      autoOffField: true,
      offFieldSpeedByStar: [2, 2.5, 3],
      skill: {
        name: "Fractal, Expel False Knowledge",
        type: "anaxaSkill",
        multiplier: 1.4,
        multiplierByStar: [1.4, 1.75, 2.52],
        goldenMultiplierByStar: [1.2, 1.5, 2.16],
        extraHitCountByStar: [4, 5, 6],
        enemyCountDmgPct: 0.20,
        targets: 1,
        spCost: 0,
        offFieldSpCost: 0,
        energyGain: 0,
        toughnessDamage: 20,
        extraToughnessDamage: 10
      },
      talent: {
        exposedWeaknessThreshold: 5,
        exposedDmgPctByStar: [0.30, 0.45, 0.60],
        critDmgByStar: [1.40, 1.80, 2.40],
        teamDmgByStar: [0.25, 0.30, 0.40],
        weaknessTurns: 3
      },
      hooks: {
        battleStart: function (ctx) {
          var self = ctx.self;
          var talent = self.kit.talent;
          var teamDmg = starValue(talent.teamDmgByStar, self);
          ctx.battle.applyStatus(self, {
            id: "anaxa_insight",
            name: "Anaxa's Insight",
            kind: "buff",
            stacks: 1,
            maxStacks: 1,
            turns: null,
            sourceUid: self.uid,
            data: { critDmg: starValue(talent.critDmgByStar, self) }
          });
          ctx.battle.getLiving("player").forEach(function (ally) {
            ctx.battle.applyStatus(ally, {
              id: "anaxa_lecture",
              name: "Anaxa's Lecture",
              kind: "buff",
              stacks: 1,
              maxStacks: 1,
              turns: null,
              sourceUid: self.uid,
              data: { dmgPct: teamDmg }
            });
            var sharesBond = ally.bonds && self.bonds &&
              ally.bonds.some(function (bond) {
                return self.bonds.indexOf(bond) !== -1;
              });
            if (sharesBond) {
              ctx.battle.applyStatus(ally, {
                id: "anaxa_lecture_bond",
                name: "Anaxa's Lecture (Bond)",
                kind: "buff",
                stacks: 1,
                maxStacks: 1,
                turns: null,
                sourceUid: self.uid,
                data: { dmgPct: teamDmg }
              });
            }
          });
        }
      }
    };
  }

  function ratioKit() {
    function starValue(values, unit) {
      var index = Math.max(0, Math.min(values.length - 1, (unit.star || 1) - 1));
      return values[index];
    }

    return {
      initials: "DR",
      role: "attacker",
      maxEnergy: 140,
      startEnergy: 70,
      basic: {
        name: "Mind is Might",
        multiplier: 1.0,
        targets: 1,
        energyGain: 20,
        spGain: 1,
        toughnessDamage: 20
      },
      skill: {
        name: "Intellectual Midwifery",
        type: "ratioSkill",
        multiplier: 1.5,
        targets: 1,
        energyGain: 30,
        spCost: 1,
        toughnessDamage: 30,
        vulnerabilityByStar: [0.25, 0.35, 0.50],
        vulnerabilityTurns: 2,
        baseChanceByStar: [0.60, 1.20, 1.80],
        capChanceByStar: [1.80, 2.40, 3.00],
        chancePerDebuff: 0.40,
        followUpByStar: [4.20, 5.25, 7.56],
        followUpToughnessDamage: 20
      },
      ultimate: {
        name: "Syllogistic Paradox",
        energyCost: 140,
        targets: "single",
        multiplier: 2.4,
        toughnessDamage: 30
      },
      talent: {
        wisemanFollyTriggers: 2,
        followUpEnergy: 5
      },
      hooks: {
        afterUltimate: function (ctx) {
          var self = ctx.self;
          if (!ctx.unit || ctx.unit.uid !== self.uid) {
            return;
          }
          ctx.battle.enemies.forEach(function (enemy) {
            ctx.battle.removeStatus(enemy, "ratio_folly");
          });
          self.ratioFollyTargetUid = null;
          self.ratioFollyTriggers = 0;
          if (!ctx.target || !ctx.target.alive) {
            return;
          }
          ctx.battle.applyStatus(ctx.target, {
            id: "ratio_folly",
            name: "Wiseman's Folly",
            kind: "marker",
            stacks: 1,
            maxStacks: 1,
            turns: null,
            sourceUid: self.uid,
            data: {}
          });
          self.ratioFollyTargetUid = ctx.target.uid;
          self.ratioFollyTriggers = self.kit.talent.wisemanFollyTriggers || 2;
          ctx.battle.writeLog(self.name + " marks " + ctx.target.name +
            " with Wiseman's Folly.");
        },
        afterHit: function (ctx) {
          var self = ctx.self;
          if (!self.alive || !ctx.attacker || !ctx.target ||
              ctx.attacker.side === "enemy" ||
              ctx.attacker.uid === self.uid ||
              (self.ratioFollyTriggers || 0) <= 0 ||
              self.ratioFollyTargetUid !== ctx.target.uid ||
              !ctx.battle.hasStatus(ctx.target, "ratio_folly") ||
              self.ratioFollyAction === ctx.battle.actionCount) {
            return;
          }
          self.ratioFollyAction = ctx.battle.actionCount;
          self.ratioFollyTriggers--;
          if (self.ratioFollyTriggers <= 0) {
            ctx.battle.removeStatus(ctx.target, "ratio_folly");
          }
          ctx.battle.queueFollowUp({
            source: self,
            target: ctx.target,
            multiplier: starValue(self.kit.skill.followUpByStar, self),
            toughnessDamage: self.kit.skill.followUpToughnessDamage || 20,
            allowExtra: false,
            retargetRandom: true,
            ratio: true,
            log: self.name + " follows up on Wiseman's Folly."
          });
        },
        afterFollowUp: function (ctx) {
          var self = ctx.self;
          if (!self.alive || !ctx.source || ctx.source.uid !== self.uid ||
              !ctx.entry || !ctx.entry.ratio) {
            return;
          }
          ctx.battle.gainEnergy(self, self.kit.talent.followUpEnergy || 5);
        }
      }
    };
  }

  function sundayKit(position) {
    var offField = position === "off";
    return {
      initials: "SU",
      role: "buffer",
      autoOffField: true,
      offFieldSpeedByStar: [1, 1.25, 1.5],
      maxEnergy: 130,
      startEnergy: 65,
      basic: {
        name: "Light of the Fount",
        multiplier: 1.0,
        targets: 1,
        energyGain: 20,
        spGain: 1,
        toughnessDamage: 20
      },
      skill: {
        name: "Benison of Paper and Rites",
        type: "sundaySkill",
        targets: 1,
        spCost: 1,
        offFieldSpCost: 0,
        energyGain: 30,
        damageBoost: 0.30,
        summonDamageBoost: 0.50,
        critRate: 0.20
      },
      ultimate: {
        name: "Hymn of Light and Wounds",
        type: "sundayBlessing",
        energyCost: 130,
        targets: "single",
        blessedCritDmgScaleByStar: offField
          ? [0.30, 0.40, 0.50]
          : [0.255, 0.34, 0.425],
        blessedCritDmgFlatByStar: offField
          ? [0.12, 0.16, 0.20]
          : [0.11, 0.15, 0.19],
        offFieldDmgByStar: offField
          ? [0.30, 0.45, 0.60]
          : [0.20, 0.40, 0.80]
      },
      hooks: {
        unitDefeated: function (ctx) {
          var self = ctx.self;
          if (!ctx.unit || ctx.unit.uid !== self.uid) {
            return;
          }
          ctx.battle.players.concat(ctx.battle.summons).forEach(function (ally) {
            ctx.battle.removeStatus(ally, "sunday_blessed");
          });
          ctx.battle.players.forEach(function (ally) {
            ctx.battle.removeStatus(ally, "sunday_grace");
            ctx.battle.removeStatus(ally, "sunday_grace_bond");
          });
        }
      }
    };
  }

  function acheronKit() {
    function handleDebuff(battle, self, target) {
      if (!self.alive || !target || target.side !== "enemy" ||
          self.acheronUltimateActive) {
        return;
      }
      var resources = self.resources || (self.resources = {});
      var maxDream = (self.kit.talent && self.kit.talent.maxSlashedDream) || 9;
      if (self.acheronStackAction !== battle.actionCount) {
        self.acheronStackAction = battle.actionCount;
        resources.slashedDream = Math.min(maxDream,
          (resources.slashedDream || 0) + 1);
      }
      if (target.acheronMarkAction !== battle.actionCount) {
        target.acheronMarkAction = battle.actionCount;
        battle.applyStatus(target, {
          id: "feileizi",
          name: "Violet Lightning",
          kind: "marker",
          stacks: 1,
          maxStacks: (self.kit.talent && self.kit.talent.maxFeileizi) || 9,
          turns: null,
          sourceUid: self.uid,
          data: {}
        });
      }
    }

    return {
      initials: "AC",
      role: "attacker",
      basic: {
        name: "Trilateral Wiltcross",
        multiplier: 1.0,
        targets: 1,
        energyGain: 0,
        spGain: 1,
        toughnessDamage: 20
      },
      skill: {
        name: "Octobolt Flash",
        type: "acheronSkill",
        multiplier: 1.6,
        targets: 1,
        spCost: 1,
        energyGain: 0,
        adjacentMultiplier: 1.0,
        toughnessDamage: 30,
        adjacentToughnessDamage: 15
      },
      ultimate: {
        name: "Slashed Dream Cries in Red",
        type: "acheronUltimate",
        resource: "slashedDream",
        resourceCost: 9,
        resourceMax: 9,
        resourceLabel: "Slashed Dream",
        targets: "all",
        baseMainMultiplier: 3.72,
        baseOtherMultiplier: 3.00,
        markDmgByStar: [0.30, 0.45, 0.75],
        toughnessDamage: 20
      },
      talent: {
        maxSlashedDream: 9,
        maxFeileizi: 9
      },
      hooks: {
        battleStart: function (ctx) {
          var self = ctx.self;
          var nihility = ctx.battle.players.filter(function (player) {
            return player.uid !== self.uid && player.path === "Nihility";
          }).length;
          self.acheronAbyssScale = nihility >= 2 ? 1.60
            : (nihility === 1 ? 1.15 : 1.0);
        },
        statusApplied: function (ctx) {
          if (!ctx.status || ctx.status.kind !== "debuff") {
            return;
          }
          handleDebuff(ctx.battle, ctx.self, ctx.target);
        },
        dotApplied: function (ctx) {
          handleDebuff(ctx.battle, ctx.self, ctx.target);
        },
        allyAction: function (ctx) {
          var self = ctx.self;
          if (!self.alive || !ctx.actor || ctx.actor.uid !== self.uid) {
            return;
          }
          if (ctx.actionId !== "basic" && ctx.actionId !== "skill") {
            return;
          }
          var resources = self.resources || (self.resources = {});
          var maxDream = (self.kit.talent && self.kit.talent.maxSlashedDream) || 9;
          resources.slashedDream = Math.min(maxDream,
            (resources.slashedDream || 0) + 1);
        }
      }
    };
  }

  function himekoNovaKit() {
    return {
      initials: "HN",
      role: "buffer",
      skillOnly: true,
      skill: {
        name: "Raise the Navigator's Beacon",
        type: "himekoNovaSkill",
        spCost: 0,
        energyGain: 0,
        teamDmgByStar: [1.00, 1.50, 2.00],
        selfDmgByStar: [1.00, 1.50, 2.00],
        buffTurns: 3
      }
    };
  }

  function cerydraKit(position) {
    function starValue(values, unit) {
      var index = Math.max(0, Math.min(values.length - 1, (unit.star || 1) - 1));
      return values[index];
    }

    var offField = position === "off";
    var targetlessTypes = [
      "buff", "shield", "heal", "summon", "tiles", "bondmateShield",
      "sundaySkill", "himekoNovaSkill", "cerydraSkill"
    ];
    return {
      initials: "CE",
      role: "buffer",
      skillOnly: true,
      autoOffField: true,
      offFieldSpeedByStar: [2, 2.5, 3],
      skill: {
        name: "Promotion: Every Soldier May Lead",
        type: "cerydraSkill",
        spCost: 1,
        offFieldSpCost: 0,
        energyGain: 0,
        chargeGain: 1,
        repeatChargeByStar: [1, 2, 3],
        meritAtkPctByStar: [0.18, 0.24, 0.30],
        titleCritDmgByStar: offField
          ? [0.72, 0.96, 1.20]
          : [0.63, 0.84, 1.05],
        titleDmgPctByStar: offField
          ? [0.10, 0.10, 0.10]
          : [0.095, 0.095, 0.095]
      },
      talent: {
        maxCharge: 10,
        upgradeThreshold: 6,
        assaultCost: 6,
        extraDmgByStar: [1.20, 1.80, 3.60],
        spRestoreOnByStar: [1, 1, 2],
        spRestoreOffByStar: [1, 2, 4],
        offCritRate: 1.0,
        offCritDmgByStar: [3.60, 4.00, 4.40]
      },
      hooks: {
        battleStart: function (ctx) {
          var self = ctx.self;
          self.cerydraCharge = self.cerydraCharge || 0;
          if (offField) {
            ctx.battle.applyStatus(self, {
              id: "cerydra_off_crit",
              name: "Sovereign's Poise",
              kind: "buff",
              stacks: 1,
              maxStacks: 1,
              turns: null,
              sourceUid: self.uid,
              data: {
                critRate: self.kit.talent.offCritRate || 1.0,
                critDmg: starValue(self.kit.talent.offCritDmgByStar, self)
              }
            });
          }
        },
        turnStart: function (ctx) {
          var self = ctx.self;
          if (self.position !== "on" || !ctx.unit ||
              ctx.unit.uid !== self.uid) {
            return;
          }
          var amount = starValue(self.kit.talent.spRestoreOnByStar, self);
          ctx.battle.sp = Math.min(ctx.battle.maxSp, ctx.battle.sp + amount);
        },
        allyAction: function (ctx) {
          var self = ctx.self;
          if (!self.alive) {
            return;
          }
          var actor = ctx.actor;
          if (offField && actor && actor.uid === self.uid) {
            var spAmount = starValue(self.kit.talent.spRestoreOffByStar, self);
            ctx.battle.sp = Math.min(ctx.battle.maxSp,
              ctx.battle.sp + spAmount);
          }
          if (!actor || (ctx.actionId !== "basic" && ctx.actionId !== "skill")) {
            return;
          }
          var battle = ctx.battle;
          var target = ctx.target;
          var enemyTargeted = actionIdIsEnemyTargeted(actor, ctx.actionId);
          var basicCopyAllowed = ctx.actionId === "basic" && actor.bonds &&
            actor.bonds.indexOf("Skill Points") !== -1;
          var copyAllowed = ctx.actionId === "skill"
            ? enemyTargeted
            : (ctx.actionId === "basic" && enemyTargeted && basicCopyAllowed);
          var hadTitle = battle.hasStatus(actor, "cerydra_title");
          var hasMerit = battle.hasStatus(actor, "cerydra_merit") || hadTitle;
          if (!hasMerit) {
            return;
          }
          var maxCharge = self.kit.talent.maxCharge || 10;
          self.cerydraCharge = Math.min(maxCharge,
            (self.cerydraCharge || 0) + 1);
          battle.tryUpgradeCerydraTitle(self);
          if (!self.cerydraAssaultGuard && hadTitle && copyAllowed &&
              target && target.side === "enemy" && target.alive) {
            self.cerydraAssaultGuard = true;
            battle.writeLog(self.name + " triggers an Assist attack (Assault).");
            if (ctx.actionId === "skill") {
              battle.useSkill(actor, target, { free: true });
            } else {
              battle.useBasic(actor, target);
            }
            self.cerydraAssaultGuard = false;
            self.cerydraCharge = Math.max(0,
              (self.cerydraCharge || 0) - (self.kit.talent.assaultCost || 6));
            battle.removeStatus(actor, "cerydra_title");
          }
        },
        afterHit: function (ctx) {
          var self = ctx.self;
          if (!self.alive || !ctx.attacker || !ctx.target ||
              self.cerydraAssaultGuard || self.cerydraExtraGuard ||
              self.cerydraExtraAction === ctx.battle.actionCount) {
            return;
          }
          if (!ctx.battle.hasStatus(ctx.attacker, "cerydra_merit") &&
              !ctx.battle.hasStatus(ctx.attacker, "cerydra_title")) {
            return;
          }
          self.cerydraExtraAction = ctx.battle.actionCount;
          self.cerydraExtraGuard = true;
          ctx.battle.hitEnemy(self, ctx.target,
            starValue(self.kit.talent.extraDmgByStar, self) +
              0.60 * (ctx.battle.goldenEpicStacks || 0), 0, false);
          self.cerydraExtraGuard = false;
        }
      }
    };

    function actionIdIsEnemyTargeted(actor, actionId) {
      if (actionId === "basic") {
        return true;
      }
      if (actionId !== "skill") {
        return false;
      }
      var skill = actor.kit.skill;
      return !!(skill && targetlessTypes.indexOf(skill.type) === -1);
    }
  }

  function fugueKit() {
    function starValue(values, unit) {
      var index = Math.max(0, Math.min(values.length - 1, (unit.star || 1) - 1));
      return values[index];
    }
    return {
      initials: "FU",
      role: "support",
      passive: true,
      maxEnergy: 130,
      startEnergy: 65,
      ultimate: {
        name: "Yang Flame Illuminates the World, Li Fire Fills All",
        energyCost: 130,
        targets: "all",
        multiplierByStar: [2.00, 3.00, 4.00],
        toughnessDamage: 20,
        vulnerabilityByStar: [0.35, 0.45, 0.60],
        vulnerabilityTurns: 2
      },
      talent: {
        cloudPct: 0.50,
        teamToughnessPct: 0.50,
        teamSuperBreakScaleByStar: [1.00, 1.60, 2.40],
        teamSuperBreakBasePct: 0.05
      },
      hooks: {
        battleStart: function (ctx) {
          var self = ctx.self;
          ctx.battle.fugueUnit = self;
          ctx.battle.fugueSuperBreakScaleByStar =
            self.kit.talent.teamSuperBreakScaleByStar;
          ctx.battle.fugueSuperBreakBasePct =
            self.kit.talent.teamSuperBreakBasePct;
          self.fugueToughness = 0;
          ctx.battle.enemies.forEach(function (enemy) {
            var maxToughness = enemy.maxToughness || enemy.toughness || 0;
            enemy.cloudMaxToughness = maxToughness * self.kit.talent.cloudPct;
            enemy.cloudToughness = enemy.cloudMaxToughness;
            enemy.cloudBroken = false;
          });
        },
        toughnessReduced: function (ctx) {
          var self = ctx.self;
          if (!self.alive || !ctx.target || ctx.target.side !== "enemy") {
            return;
          }
          self.fugueToughness = (self.fugueToughness || 0) + (ctx.amount || 0);
          while (self.fugueToughness >= 10) {
            self.fugueToughness -= 10;
            ctx.battle.gainEnergy(self, 5);
          }
        },
        energyGained: function (ctx) {
          var self = ctx.self;
          if (!self.alive || ctx.unit !== self || self.fugueCasting) {
            return;
          }
          if (self.energy >= self.maxEnergy) {
            self.fugueCasting = true;
            ctx.battle.useUltimateFree(self.uid, null);
            self.fugueCasting = false;
          }
        },
        afterUltimate: function (ctx) {
          var self = ctx.self;
          if (ctx.unit !== self) {
            return;
          }
          var dmgTaken = starValue(self.kit.ultimate.vulnerabilityByStar, self);
          ctx.battle.getLiving("enemy").forEach(function (enemy) {
            ctx.battle.applyStatus(enemy, {
              id: "fugue_vulnerability",
              name: "Searing Vulnerability",
              kind: "debuff",
              stacks: 1,
              maxStacks: 1,
              turns: self.kit.ultimate.vulnerabilityTurns || 2,
              sourceUid: self.uid,
              data: { dmgTakenPct: dmgTaken }
            });
          });
        }
      }
    };
  }

  function silverWolfLv999Kit() {
    function starValue(values, unit) {
      var index = Math.max(0, Math.min(values.length - 1, (unit.star || 1) - 1));
      return values[index];
    }
    function updateHighScore(battle, self) {
      var hidden = (self.resources && self.resources.hiddenScore) || 0;
      if (hidden >= self.kit.talent.highScoreThreshold) {
        battle.applyStatus(self, {
          id: "sw999_high_score",
          name: "High Score",
          kind: "buff",
          stacks: 1,
          maxStacks: 1,
          turns: null,
          sourceUid: self.uid,
          data: { dmgPct: self.kit.talent.highScoreDmgPct }
        });
      } else {
        battle.removeStatus(self, "sw999_high_score");
      }
    }
    return {
      initials: "SW",
      role: "attacker",
      skillOnly: true,
      resources: { hiddenScore: 0 },
      basic: {
        name: "System Warning",
        multiplier: 1.0,
        targets: 1,
        spGain: 1,
        energyGain: 0,
        toughnessDamage: 20,
        punchlineGain: 10
      },
      skill: {
        name: "Keyboard Attack",
        multiplier: 1.6,
        targets: "all",
        spCost: 1,
        energyGain: 0,
        toughnessDamage: 20,
        punchlineGain: 5
      },
      talent: {
        maxHiddenScore: 300,
        startHiddenScoreByStar: [20, 40, 60],
        highScoreThreshold: 180,
        highScoreDmgPct: 0.40
      },
      hooks: {
        battleStart: function (ctx) {
          var self = ctx.self;
          self.resources = self.resources || {};
          self.resources.hiddenScore = starValue(
            self.kit.talent.startHiddenScoreByStar, self);
          updateHighScore(ctx.battle, self);
        },
        punchlineGained: function (ctx) {
          var self = ctx.self;
          if (!self.alive || !(ctx.amount > 0)) {
            return;
          }
          self.resources = self.resources || {};
          self.resources.hiddenScore = Math.min(
            self.kit.talent.maxHiddenScore,
            (self.resources.hiddenScore || 0) + ctx.amount);
          updateHighScore(ctx.battle, self);
        }
      }
    };
  }

  function phainonKit() {
    function starValue(values, unit) {
      var index = Math.max(0, Math.min(values.length - 1, (unit.star || 1) - 1));
      return values[index];
    }
    var talent = {
      coreflameMax: 12,
      coreflameStart: 4,
      coreflameSkillGain: 2,
      coreflameEndGain: 3,
      extraTurns: 8
    };
    return {
      initials: "PH",
      role: "attacker",
      basic: {
        name: "Stride to Deliverance",
        multiplier: 0.5,
        targets: 1,
        spGain: 1,
        energyGain: 0,
        toughnessDamage: 20
      },
      skill: {
        name: "Let There Be Light",
        multiplier: 1.5,
        adjacentMultiplier: 0.6,
        targets: 1,
        spCost: 1,
        energyGain: 0,
        toughnessDamage: 30,
        adjacentToughnessDamage: 15
      },
      ultimate: {
        name: "Eternal Flame, Bearing the World",
        type: "phainonUltimate",
        resource: "coreflame",
        resourceCost: 12,
        resourceMax: 12,
        resourceLabel: "Coreflame",
        extraTurns: 8
      },
      talent: talent,
      hooks: {
        battleStart: function (ctx) {
          var self = ctx.self;
          self.resources = self.resources || {};
          self.resources.coreflame = self.kit.talent.coreflameStart || 4;
          var otherFrontStars = 0;
          ctx.battle.getFrontlinePlayers().forEach(function (ally) {
            if (ally.uid !== self.uid) {
              otherFrontStars += ally.star || 1;
            }
          });
          if (otherFrontStars > 0) {
            var perStar = starValue([0.20, 0.40, 0.60], self) +
              0.05 * (ctx.battle.goldenEpicStacks || 0);
            ctx.battle.applyStatus(self, {
              id: "phainon_front",
              name: "Bearing Hope",
              kind: "buff",
              stacks: 1,
              maxStacks: 1,
              turns: null,
              sourceUid: self.uid,
              data: { dmgPct: perStar * otherFrontStars }
            });
          }
        },
        allyAction: function (ctx) {
          var self = ctx.self;
          if (!self.alive || self.phainonTransformed ||
              !ctx.actor || ctx.actor.uid !== self.uid ||
              ctx.actionId !== "skill") {
            return;
          }
          self.resources = self.resources || {};
          self.resources.coreflame = Math.min(
            self.kit.talent.coreflameMax,
            (self.resources.coreflame || 0) +
              (self.kit.talent.coreflameSkillGain || 0));
        },
        turnEnd: function (ctx) {
          var self = ctx.self;
          if (!self.alive || !self.phainonTransformed ||
              !ctx.unit || ctx.unit.uid !== self.uid ||
              (ctx.unit.extraTurns || 0) > 0) {
            return;
          }
          self.phainonTransformed = false;
          ctx.battle.removeStatus(self, "phainon_transformed");
          self.resources = self.resources || {};
          self.resources.coreflame = Math.min(
            self.kit.talent.coreflameMax,
            (self.resources.coreflame || 0) +
              (self.kit.talent.coreflameEndGain || 0));
          ctx.battle.writeLog(self.name + " returns from Khaslana.");
        }
      }
    };
  }

  function luochaKit() {
    function starValue(values, unit) {
      var index = Math.max(0, Math.min(values.length - 1, (unit.star || 1) - 1));
      return values[index];
    }
    return {
      initials: "LU",
      role: "healer",
      skillOnly: true,
      autoOffField: true,
      offFieldSpeedByStar: [2, 2.5, 3],
      skill: {
        name: "White Flower's Wish",
        type: "luochaHeal",
        spCost: 0,
        offFieldSpCost: 0,
        energyGain: 0,
        healPctByStar: [0.64, 0.96, 1.28],
        healFlatByStar: [400, 600, 800],
        cleanse: 1,
        firstAidMax: 4
      },
      talent: {
        firstAidMax: 4,
        fieldDmgPctByStar: [0.30, 0.60, 1.20],
        fieldHealPctByStar: [0.32, 0.48, 0.64],
        fieldHealFlatByStar: [400, 600, 800],
        otherHealPctByStar: [0.16, 0.24, 0.32],
        otherHealFlatByStar: [200, 300, 400],
        autoHealHpPct: 0.50
      },
      hooks: {
        battleStart: function (ctx) {
          var self = ctx.self;
          self.luochaFirstAid = 0;
          var damageBonus = starValue(self.kit.talent.fieldDmgPctByStar, self);
          ctx.battle.getLiving("player").forEach(function (ally) {
            ctx.battle.applyStatus(ally, {
              id: "luocha_field",
              name: "Cycle of Life",
              kind: "buff",
              stacks: 1,
              maxStacks: 1,
              turns: null,
              sourceUid: self.uid,
              data: { dmgPct: damageBonus }
            });
          });
        },
        afterHit: function (ctx) {
          var self = ctx.self;
          if (!self.alive || !ctx.attacker || !ctx.target ||
              ctx.target.side !== "enemy" || ctx.attacker.side !== "player" ||
              ctx.attacker.position !== "on") {
            return;
          }
          if (self.luochaHealAction === ctx.battle.actionCount) {
            return;
          }
          self.luochaHealAction = ctx.battle.actionCount;
          var atk = ctx.battle.getAtk(self);
          var attackerHeal = atk *
            starValue(self.kit.talent.fieldHealPctByStar, self) +
            starValue(self.kit.talent.fieldHealFlatByStar, self);
          ctx.battle.healPlayer(ctx.attacker, attackerHeal);
          var otherHeal = atk *
            starValue(self.kit.talent.otherHealPctByStar, self) +
            starValue(self.kit.talent.otherHealFlatByStar, self);
          ctx.battle.getFrontlinePlayers().forEach(function (ally) {
            if (ally.uid !== ctx.attacker.uid) {
              ctx.battle.healPlayer(ally, otherHeal);
            }
          });
        },
        playerDamaged: function (ctx) {
          var self = ctx.self;
          if (!self.alive || !ctx.target || ctx.target.side !== "player" ||
              ctx.target.position !== "on" || !ctx.target.alive ||
              (self.luochaFirstAid || 0) <= 0) {
            return;
          }
          if (ctx.target.hp / Math.max(1, ctx.target.maxHp) >
              self.kit.talent.autoHealHpPct) {
            return;
          }
          self.luochaFirstAid--;
          var atk = ctx.battle.getAtk(self);
          var healAmount = atk *
            starValue(self.kit.skill.healPctByStar, self) +
            starValue(self.kit.skill.healFlatByStar, self);
          ctx.battle.healPlayer(ctx.target, healAmount);
          ctx.battle.cleanseDebuffs(ctx.target, self.kit.skill.cleanse || 1);
          ctx.battle.writeLog(ctx.target.name +
            " is stabilized by Luocha's First Aid.");
        }
      }
    };
  }

  function yanqingKit() {
    function starValue(values, unit) {
      var index = Math.max(0, Math.min(values.length - 1, (unit.star || 1) - 1));
      return values[index];
    }
    function gainFromOtherDebuff(battle, self, source) {
      if (!self.alive || !source) {
        return;
      }
      var sourcePlayer = battle.players.filter(function (player) {
        return player.uid === source.uid;
      })[0];
      if (!sourcePlayer || sourcePlayer.uid === self.uid) {
        return;
      }
      if (self.yanqingEnergyAction === battle.actionCount) {
        return;
      }
      self.yanqingEnergyAction = battle.actionCount;
      battle.gainEnergy(self, self.kit.talent.energyOnOtherDebuff || 15);
    }
    return {
      initials: "YA",
      role: "attacker",
      skillOnly: true,
      autoOffField: true,
      offFieldSpeedByStar: [2, 2.5, 3],
      maxEnergy: 140,
      startEnergy: 70,
      skill: {
        name: "Remote Strike at Three Feet of Water",
        type: "yanqingSkill",
        multiplier: 6.0,
        multiplierByStar: [6.0, 7.5, 10.8],
        spCost: 0,
        offFieldSpCost: 0,
        energyGain: 30,
        toughnessDamage: 20,
        freezeTurns: 1
      },
      ultimate: {
        name: "Heavenly River",
        energyCost: 140,
        targets: "all",
        multiplier: 16.0,
        multiplierByStar: [16.0, 20.0, 28.8],
        toughnessDamage: 20
      },
      talent: {
        critRate: 0.80,
        critDmgByStar: [0.80, 1.00, 1.20],
        energyOnOtherDebuff: 15
      },
      hooks: {
        battleStart: function (ctx) {
          var self = ctx.self;
          ctx.battle.applyStatus(self, {
            id: "yanqing_soulsteel",
            name: "Soulsteel Sync",
            kind: "buff",
            stacks: 1,
            maxStacks: 1,
            turns: null,
            sourceUid: self.uid,
            data: {
              critRate: self.kit.talent.critRate || 0.80,
              critDmg: starValue(self.kit.talent.critDmgByStar, self)
            }
          });
        },
        statusApplied: function (ctx) {
          if (!ctx.status || ctx.status.kind !== "debuff" ||
              !ctx.target || ctx.target.side !== "enemy") {
            return;
          }
          var source = ctx.sourceUid
            ? ctx.battle.players.filter(function (player) {
              return player.uid === ctx.sourceUid;
            })[0]
            : null;
          gainFromOtherDebuff(ctx.battle, ctx.self, source);
        },
        dotApplied: function (ctx) {
          if (ctx.target && ctx.target.side === "enemy") {
            gainFromOtherDebuff(ctx.battle, ctx.self, ctx.source);
          }
        }
      }
    };
  }

  function gepardKit() {
    function starValue(values, unit) {
      var index = Math.max(0, Math.min(values.length - 1, (unit.star || 1) - 1));
      return values[index];
    }
    return {
      initials: "GE",
      role: "shield",
      passive: true,
      talent: {
        shieldDefPctByStar: [0.40, 0.60, 0.80],
        shieldFlatByStar: [200, 300, 400],
        shieldTurns: 3,
        counterChargeThreshold: 4,
        counterDefPctByStar: [6.00, 9.60, 18.00],
        counterShieldPctByStar: [2.00, 2.50, 3.00],
        counterToughnessDamage: 20,
        shieldOverHpAtkPctByStar: [0.40, 0.80, 1.20]
      },
      hooks: {
        battleStart: function (ctx) {
          var self = ctx.self;
          self.gepardCharge = 0;
          self.gepardChargeAction = -1;
          var shield = ctx.battle.getDef(self) *
            starValue(self.kit.talent.shieldDefPctByStar, self) +
            starValue(self.kit.talent.shieldFlatByStar, self);
          var applied = 0;
          ctx.battle.getFrontlinePlayers().forEach(function (ally) {
            applied += ctx.battle.addShield(ally, shield);
          });
          ctx.battle.writeLog(self.name + " shields the front line for " +
            Math.floor(applied / Math.max(1, ctx.battle.getFrontlinePlayers().length)) +
            " each.");
        },
        playerDamaged: function (ctx) {
          var self = ctx.self;
          if (!self.alive || !ctx.attacker || ctx.attacker.side !== "enemy") {
            return;
          }
          if (self.gepardChargeAction === ctx.battle.actionCount) {
            return;
          }
          self.gepardChargeAction = ctx.battle.actionCount;
          self.gepardCharge = (self.gepardCharge || 0) + 1;
          var threshold = self.kit.talent.counterChargeThreshold || 4;
          if (self.gepardCharge >= threshold) {
            self.gepardCharge = 0;
            ctx.battle.useGepardCounter(self);
          }
        }
      }
    };
  }

  function fuxuanKit() {
    function starValue(values, unit) {
      var index = Math.max(0, Math.min(values.length - 1, (unit.star || 1) - 1));
      return values[index];
    }
    return {
      initials: "FX",
      role: "shield",
      passive: true,
      talent: {
        damageShareReductionByStar: [0.10, 0.15, 0.20],
        luckyDmgBaseByStar: [0.18, 0.24, 0.30],
        luckyDmgPerFreqByStar: [0.06, 0.08, 0.10],
        flipMax: 3,
        flipGainThresholdByStar: [5, 3, 1],
        flipHealMissingPctByStar: [0.60, 0.80, 1.00],
        lowHpThreshold: 0.30
      },
      hooks: {
        battleStart: function (ctx) {
          var self = ctx.self;
          self.fuxuanFlips = 0;
          self.fuxuanKillCount = 0;
          var synchronizedFrequency = ctx.battle.players.filter(function (player) {
            return player.bonds && player.bonds.indexOf("Quantum Resonance") !== -1;
          }).length;
          var luckyDmg = starValue(self.kit.talent.luckyDmgBaseByStar, self) +
            starValue(self.kit.talent.luckyDmgPerFreqByStar, self) *
              synchronizedFrequency;
          ctx.battle.getLiving("player").forEach(function (ally) {
            ctx.battle.applyStatus(ally, {
              id: "fuxuan_array",
              name: "Great Divination Array",
              kind: "buff",
              stacks: 1,
              maxStacks: 1,
              turns: null,
              sourceUid: self.uid,
              data: { luckyDmg: luckyDmg }
            });
          });
        },
        unitDefeated: function (ctx) {
          var self = ctx.self;
          if (!self.alive || !ctx.unit || ctx.unit.side !== "enemy") {
            return;
          }
          self.fuxuanKillCount = (self.fuxuanKillCount || 0) + 1;
          var threshold = starValue(self.kit.talent.flipGainThresholdByStar, self);
          if (self.fuxuanKillCount >= threshold) {
            self.fuxuanKillCount = 0;
            self.fuxuanFlips = Math.min(self.kit.talent.flipMax || 3,
              (self.fuxuanFlips || 0) + 1);
          }
        },
        playerDamaged: function (ctx) {
          var self = ctx.self;
          if (!self.alive || !ctx.target || ctx.target.side !== "player" ||
              ctx.target.position !== "on" || !ctx.target.alive) {
            return;
          }
          ctx.battle.checkFuxuanLowHp();
        }
      }
    };
  }

  function silverWolfKit(position) {
    var isOn = position === "on";
    function starValue(values, unit) {
      var index = Math.max(0, Math.min(values.length - 1, (unit.star || 1) - 1));
      return values[index];
    }
    return {
      initials: "SW",
      role: "debuff",
      skillOnly: true,
      autoOffField: !isOn,
      offFieldSpeedByStar: isOn ? undefined : [2, 2.5, 3],
      skill: {
        name: "Is Change Permitted?",
        type: "silverWolfSkill",
        multiplier: isOn ? 2.62 : 4.80,
        multiplierByStar: isOn
          ? [2.62, 3.28, 4.72]
          : [4.80, 6.00, 8.64],
        spCost: isOn ? 1 : 0,
        offFieldSpCost: 0,
        energyGain: 0,
        toughnessDamage: 20,
        resDmgByStar: isOn
          ? [0.123, 0.165, 0.275]
          : [0.13, 0.18, 0.30],
        resTurns: 2,
        weaknessTurns: 3,
        defectTurns: 3,
        weaknessChance: isOn ? 1.10 : 1.20
      },
      talent: {
        defectAtkDownByStar: [0.10, 0.12, 0.15],
        defectDefDownByStar: [0.08, 0.10, 0.12],
        defectSpdDownByStar: [0.06, 0.07, 0.08],
        defectDmgPctBaseByStar: [0.03, 0.06, 0.09],
        defectDmgPctPerFreqByStar: [0.01, 0.02, 0.03],
        globalDefDownByStar: [0.30, 0.40, 0.60]
      },
      hooks: {
        battleStart: function (ctx) {
          var self = ctx.self;
          var defDown = starValue(self.kit.talent.globalDefDownByStar, self);
          ctx.battle.getLiving("enemy").forEach(function (enemy) {
            ctx.battle.applyStatus(enemy, {
              id: "silverwolf_global_def",
              name: "Silver Wolf's Analysis",
              kind: "debuff",
              stacks: 1,
              maxStacks: 1,
              turns: null,
              sourceUid: self.uid,
              data: { defReduction: defDown }
            });
          });
        },
        unitDefeated: function (ctx) {
          var self = ctx.self;
          if (!self.alive || !ctx.unit || ctx.unit.side !== "enemy") {
            return;
          }
          var weakness = ctx.battle.getStatus(ctx.unit, "silverwolf_weakness");
          if (!weakness) {
            return;
          }
          var candidates = ctx.battle.getLiving("enemy").filter(function (enemy) {
            return !ctx.battle.hasStatus(enemy, "silverwolf_weakness");
          }).sort(function (a, b) {
            return (b.boss ? 1 : 0) - (a.boss ? 1 : 0);
          });
          if (!candidates.length) {
            return;
          }
          ctx.battle.applyStatus(candidates[0], {
            id: "silverwolf_weakness",
            name: "Silver Wolf's Weakness",
            kind: "weakness",
            stacks: 1,
            maxStacks: 1,
            turns: self.kit.skill.weaknessTurns || 3,
            sourceUid: self.uid,
            data: { element: weakness.data.element }
          });
        }
      }
    };
  }

  function robinKit() {
    function starValue(values, unit) {
      var index = Math.max(0, Math.min(values.length - 1, (unit.star || 1) - 1));
      return values[index];
    }
    return {
      initials: "RO",
      role: "support",
      skillOnly: true,
      autoOffField: true,
      offFieldSpeedByStar: [1, 1.25, 1.5],
      skill: {
        name: "Thousand-Voiced Refrain, Fugue of Stars",
        type: "robinConcerto",
        spCost: 0,
        offFieldSpCost: 0,
        energyGain: 0,
        ariaDmgPctByStar: [0.30, 0.45, 0.60],
        atkPctByStar: [0.16, 0.20, 0.26],
        atkFlatByStar: [150, 200, 250],
        beatMultByStar: [1.20, 1.50, 2.16],
        beatCritDmgByStar: [0.50, 1.00, 1.50],
        countdownSpd: 200
      },
      hooks: {
        battleStart: function (ctx) {
          var self = ctx.self;
          var aria = starValue(self.kit.skill.ariaDmgPctByStar, self);
          ctx.battle.getLiving("player").forEach(function (ally) {
            var doubled = ally.uid !== self.uid &&
              ctx.battle.sharesBond(self, ally);
            ctx.battle.applyStatus(ally, {
              id: "robin_aria",
              name: "Aria of the Feather",
              kind: "buff",
              stacks: 1,
              maxStacks: 1,
              turns: null,
              sourceUid: self.uid,
              data: { dmgPct: aria * (doubled ? 2 : 1) }
            });
          });
        },
        afterHit: function (ctx) {
          var self = ctx.self;
          if (!self.alive || !self.robinConcerto || !ctx.attacker ||
              ctx.attacker.side !== "player" || ctx.attacker.uid === self.uid) {
            return;
          }
          if (self.robinBeatAction === ctx.battle.actionCount) {
            return;
          }
          self.robinBeatAction = ctx.battle.actionCount;
          ctx.battle.robinBeatHits(self);
        }
      }
    };
  }

  function boothillKit() {
    return {
      initials: "BO",
      role: "break",
      maxEnergy: 115,
      startEnergy: 55,
      basic: {
        name: "Fanning the Hammer",
        normalName: "Sizzling Steel Link",
        type: "boothillBasic",
        normalMultiplier: 1.10,
        multiplier: 2.64,
        toughnessDamage: 30,
        spGain: 1,
        energyGain: 20,
        extraHitCountByStar: [2, 3, 5],
        extraHitRatioByStar: [0.60, 0.75, 1.00],
        toughnessPerPocket: 0.50,
        weaknessTurns: 2
      },
      skill: {
        name: "Sizzlin' Tango",
        type: "boothillSkill",
        spCost: 1,
        energyGain: 0,
        standoffTurns: 2,
        standoffDmgTakenPct: 0.30
      },
      ultimate: {
        name: "Dust Devil's Sunset Rodeo",
        type: "boothillUltimate",
        energyCost: 115,
        multiplier: 4.0,
        toughnessDamage: 30,
        extraToughnessByStar: [20, 40, 60],
        delayPct: 0.40,
        weaknessTurns: 2,
        energyGain: 5
      },
      talent: {
        advantagePocketMax: 3,
        advantagePocketStart: 1,
        breakDamagePctByStack: [0.61, 1.05, 1.48],
        standoffLocksSkill: true
      },
      hooks: {
        battleStart: function (ctx) {
          var self = ctx.self;
          self.boothillAdvantagePockets = self.kit.talent.advantagePocketStart || 1;
          self.boothillStandoffUid = null;
          self.boothillStandoffTurns = 0;
        },
        turnStart: function (ctx) {
          var self = ctx.self;
          if (!self.alive || ctx.unit.uid !== self.uid ||
              !self.boothillStandoffUid) {
            return;
          }
          var target = ctx.battle.getBoothillStandoff(self);
          if (!target) {
            ctx.battle.clearBoothillStandoff(self);
            return;
          }
          self.boothillStandoffTurns = (self.boothillStandoffTurns || 0) - 1;
          if (self.boothillStandoffTurns <= 0) {
            ctx.battle.clearBoothillStandoff(self);
            ctx.battle.writeLog(self.name + " exits Standoff.");
          }
        },
        afterBreak: function (ctx) {
          var self = ctx.self;
          if (!self.alive || !ctx.target || !ctx.target.uid ||
              ctx.target.uid !== self.boothillStandoffUid) {
            return;
          }
          ctx.battle.gainBoothillAdvantagePocket(self);
          ctx.battle.clearBoothillStandoff(self);
        },
        unitDefeated: function (ctx) {
          var self = ctx.self;
          if (!self.alive || !ctx.unit ||
              ctx.unit.uid !== self.boothillStandoffUid) {
            return;
          }
          ctx.battle.gainBoothillAdvantagePocket(self);
          ctx.battle.clearBoothillStandoff(self);
        }
      }
    };
  }

  function evernightKit(position) {
    var isOn = position === "on";
    function starValue(values, unit) {
      var index = Math.max(0, Math.min(values.length - 1, (unit.star || 1) - 1));
      return values[index];
    }
    function applyTeamBuff(battle, self) {
      var summons = battle.summons.filter(function (summon) {
        return summon.alive;
      });
      var targets = battle.getLiving("player").concat(summons);
      var count = targets.length;
      var critDmg = (starValue(self.kit.talent.teamCritDmgByStar, self) +
        0.01 * (battle.goldenEpicStacks || 0)) * count;
      var luckyDmg = starValue(self.kit.talent.teamLuckyDmgByStar, self) * count;
      targets.forEach(function (ally) {
        battle.applyStatus(ally, {
          id: "evernight_dream",
          name: "Dreams of Everyone",
          kind: "buff",
          stacks: 1,
          maxStacks: 1,
          turns: null,
          sourceUid: self.uid,
          data: { critDmg: critDmg, luckyDmg: luckyDmg }
        });
      });
    }
    var talent = {
      teamCritDmgByStar: [0.03, 0.05, 0.08],
      teamLuckyDmgByStar: [0.01, 0.02, 0.03]
    };
    if (!isOn) {
      talent.summonHpPct = 0.50;
      talent.summonHpFlat = 0;
      talent.summonSpdPct = 2;
      talent.summonSpdPctByStar = [2, 2.5, 3];
      talent.nightStartHpPct = 0.01;
      talent.evernightStartHpPct = 0.01;
      talent.nightCritRateBonus = 0.35;
      talent.evernightCritRateBonus = 0.35;
      talent.memoryThreshold = 16;
      talent.memoryPerNightTurn = 8;
      talent.memoryPerOtherMemosprite = 2;
      talent.memoryPerFrontDamage = 2;
      talent.memoryHealPct = 0.05;
      talent.nightTurnHealPct = 0.50;
      talent.nightBasePctByStar = [1.00, 1.25, 1.80];
      talent.nightExtraPctByStar = [0.20, 0.25, 0.36];
      talent.ultMainPctByStar = [0.24, 0.30, 0.432];
      talent.ultOtherPctByStar = [0.12, 0.15, 0.216];
      talent.darkSelfDmgByStar = [0.60, 0.80, 1.00];
      talent.darkEnemyDmgTakenByStar = [0.30, 0.35, 0.40];
    }
    return {
      initials: "EV",
      role: "support",
      passive: true,
      offFieldSpeedByStar: isOn ? undefined : [1, 1, 1],
      summon: isOn ? undefined : {
        id: "night",
        name: "Night",
        initials: "NI",
        type: "evernightNight",
        skillName: "Chasing Memories, Fluttering Like Rain"
      },
      talent: talent,
      hooks: {
        battleStart: function (ctx) {
          var self = ctx.self;
          if (isOn) {
            applyTeamBuff(ctx.battle, self);
            return;
          }
          self.evernightMemory = 0;
          self.evernightDark = false;
          var night = ctx.battle.summonCompanion(self);
          if (night) {
            night.base.atk = night.maxHp;
            night.evernightUltReady = false;
            night.critRate += self.kit.talent.nightCritRateBonus;
            night.hp = Math.max(1, Math.floor(
              night.maxHp * self.kit.talent.nightStartHpPct));
          }
          self.critRate += self.kit.talent.evernightCritRateBonus;
          self.hp = Math.max(1, Math.floor(
            self.maxHp * self.kit.talent.evernightStartHpPct));
          applyTeamBuff(ctx.battle, self);
        },
        playerDamaged: function (ctx) {
          var self = ctx.self;
          if (!self.alive || !ctx.target || ctx.target.side !== "player" ||
              ctx.target.position !== "on") {
            return;
          }
          if (self.evernightLastDamageAction === ctx.battle.actionCount) {
            return;
          }
          self.evernightLastDamageAction = ctx.battle.actionCount;
          ctx.battle.addEvernightMemory(self, self.kit.talent.memoryPerFrontDamage);
          ctx.battle.healEvernightPair(self, self.kit.talent.memoryHealPct);
        },
        turnEnd: function (ctx) {
          var self = ctx.self;
          if (!self.alive || !ctx.unit || ctx.unit.side !== "summon" ||
              ctx.unit.ownerUid === self.uid) {
            return;
          }
          ctx.battle.addEvernightMemory(self, self.kit.talent.memoryPerOtherMemosprite);
          ctx.battle.healEvernightPair(self, self.kit.talent.memoryHealPct);
        }
      }
    };
  }

  function hysilensKit() {
    function starValue(values, unit) {
      var index = Math.max(0, Math.min(values.length - 1, (unit.star || 1) - 1));
      return values[index];
    }
    return {
      initials: "HY",
      role: "dot",
      maxEnergy: 110,
      startEnergy: 55,
      basic: {
        name: "Small Tune: Echoes in Still Water",
        multiplier: 1.0,
        toughnessDamage: 20,
        spGain: 1,
        energyGain: 20
      },
      skill: {
        name: "Overtone Hum: Chorus After Dark Tides",
        type: "hysilensSkill",
        multiplier: 1.40,
        spCost: 1,
        energyGain: 30,
        dmgTakenPct: 0.20,
        debuffTurns: 3
      },
      ultimate: {
        name: "Deep Sea Resounding Waves, Soul-Devouring Dance",
        type: "hysilensUltimate",
        energyCost: 110,
        multiplierByStar: [2.00, 2.00, 2.00],
        detonatePct: 1.50,
        atkDownPct: 0.15,
        defDownPct: 0.25,
        zoneTurns: 3,
        spGain: 1,
        energyGain: 5
      },
      talent: {
        baseDotAtkPct: 0.25,
        baseDotTurns: 2,
        baseBleedMaxHpPct: 0.20,
        baseBleedAtkCapPct: 0.25,
        zoneDotAtkPct: 0.80,
        zoneDotMax: 8,
        echoDotPctByStar: [0.60, 1.00, 2.00],
        echoTurns: 2,
        echoOtherDotPctByStar: [0.80, 1.20, 2.40]
      },
      hooks: {
        afterHit: function (ctx) {
          var self = ctx.self;
          if (!self.alive || !ctx.target || ctx.target.side !== "enemy" ||
              !ctx.target.alive) {
            return;
          }
          var action = ctx.battle.actionCount;
          var attacker = ctx.attacker;
          if (attacker && (attacker.side === "player" || attacker.side === "summon")) {
            if (ctx.target.hysilensBaseDotAction !== action) {
              ctx.target.hysilensBaseDotAction = action;
              ctx.battle.applyHysilensBaseDot(self, ctx.target);
            }
            ctx.battle.triggerHysilensZoneDot(self, ctx.target, action);
          }
          if (attacker && attacker.uid === self.uid) {
            if (ctx.target.hysilensEchoAppliedAction === action) {
              return;
            }
            ctx.battle.detonateHysilensEchoes(ctx.target, self, action);
            ctx.target.hysilensEchoAppliedAction = action;
            ctx.target.hysilensDetonateAction = action;
            if (ctx.target.alive) {
              ctx.battle.applyDot(ctx.target, {
                type: "Deep Sea Echo",
                multiplier: starValue(self.kit.talent.echoDotPctByStar, self) +
                  0.20 * (ctx.battle.goldenEpicStacks || 0),
                turns: self.kit.talent.echoTurns || 2,
                element: "Physical"
              }, self);
            }
          } else {
            ctx.battle.detonateHysilensEchoes(ctx.target, self, action);
          }
        },
        turnStart: function (ctx) {
          var self = ctx.self;
          if (!self.alive || !ctx.unit || ctx.unit.side !== "enemy") {
            return;
          }
          ctx.battle.triggerHysilensZoneDot(self, ctx.unit, null);
        }
      }
    };
  }

  function theHertaKit() {
    return {
      initials: "TH",
      role: "aoe",
      maxEnergy: 220,
      startEnergy: 110,
      basic: {
        name: "What Are You Looking At?",
        multiplier: 1.0,
        toughnessDamage: 20,
        spGain: 1,
        energyGain: 20
      },
      skill: {
        name: "Hear Me Out",
        enhancedName: "A Bold Idea",
        type: "theHertaSkill",
        multiplier: 0.70,
        multiplierByStar: [0.70, 0.70, 0.70],
        enhancedMultiplierByStar: [0.80, 0.80, 0.80],
        allMultiplier: 0.40,
        spCost: 1,
        energyGain: 30
      },
      ultimate: {
        name: "Told Ya! Magic Happens",
        type: "theHertaUltimate",
        energyCost: 220,
        multiplierByStar: [2.0, 2.0, 2.0],
        atkBuffByStar: [0.40, 0.60, 0.80],
        energyGain: 5
      },
      talent: {
        puppetCountByStar: [1, 3, 5],
        puppetMultiplierByStar: [0.50, 0.60, 1.00],
        puppetBaseRepeats: 2,
        interpretationMax: 42
      },
      hooks: {
        battleStart: function (ctx) {
          var self = ctx.self;
          self.theHertaInspiration = 0;
          ctx.battle.getLiving("enemy").forEach(function (enemy) {
            ctx.battle.applyStatus(enemy, {
              id: "theherta_interpretation",
              name: "Interpretation",
              kind: "debuff",
              stacks: 1,
              maxStacks: self.kit.talent.interpretationMax || 42,
              turns: null,
              sourceUid: self.uid,
              data: {}
            });
          });
        },
        afterHit: function (ctx) {
          var self = ctx.self;
          if (!self.alive || !ctx.target || ctx.target.side !== "enemy" ||
              !ctx.target.alive || !ctx.attacker ||
              (ctx.attacker.side !== "player" && ctx.attacker.side !== "summon")) {
            return;
          }
          if (ctx.target.theHertaInterpretationAction === ctx.battle.actionCount) {
            return;
          }
          ctx.target.theHertaInterpretationAction = ctx.battle.actionCount;
          ctx.battle.applyStatus(ctx.target, {
            id: "theherta_interpretation",
            name: "Interpretation",
            kind: "debuff",
            stacks: 1,
            maxStacks: self.kit.talent.interpretationMax || 42,
            turns: null,
            sourceUid: self.uid,
            data: {}
          });
        }
      }
    };
  }

  function remembranceTrailblazerKit() {
    function starValue(values, unit) {
      var index = Math.max(0, Math.min(values.length - 1, (unit.star || 1) - 1));
      return values[index];
    }
    return {
      initials: "RT",
      role: "support",
      maxEnergy: 160,
      startEnergy: 80,
      basic: {
        name: "Leave It to Me!",
        type: "trailBasic",
        multiplier: 1.0,
        toughnessDamage: 20,
        spGain: 1,
        energyGain: 20,
        chargeGain: 10
      },
      skill: {
        name: "I Choose You!",
        type: "trailSkill",
        spCost: 1,
        energyGain: 30,
        chargeGain: 10
      },
      ultimate: {
        name: "Together, Mem!",
        type: "trailUltimate",
        energyCost: 160,
        multiplier: 2.40,
        chargeGain: 40,
        energyGain: 5
      },
      summon: {
        id: "mem",
        name: "Mem",
        initials: "ME",
        type: "trailMem",
        skillName: "Baddies! Trouble!"
      },
      talent: {
        summonHpPct: 0.80,
        summonHpFlat: 640,
        summonFixedSpd: 130,
        summonSpdPct: 1.30,
        memChargeEnergyByStar: [20, 20, 10],
        memSkillHitByStar: [3.00, 3.60, 5.40],
        memRepeatChanceByStar: [0.50, 0.65, 0.75],
        memGoldenRepeatChanceByStar: [0.50, 0.60, 0.75],
        memFinalHitByStar: [4.50, 5.40, 8.10],
        memDefDownByStar: [0.25, 0.35, 0.50],
        memSkillHitCount: 4,
        memRepeatMax: 5,
        memSupportTrueDmgPct: 0.30,
        memSupportTurns: 3
      },
      hooks: {
        battleStart: function (ctx) {
          var self = ctx.self;
          self.trailMemCharge = 0;
          self.trailMemEnergy = 0;
        },
        energyGained: function (ctx) {
          var self = ctx.self;
          if (!self.alive || !ctx.unit || ctx.unit.side !== "player" ||
              ctx.unit.position !== "off" || !(ctx.amount > 0)) {
            return;
          }
          self.trailMemEnergy = (self.trailMemEnergy || 0) + ctx.amount;
          var threshold = starValue(self.kit.talent.memChargeEnergyByStar, self);
          while (self.trailMemEnergy >= threshold) {
            self.trailMemEnergy -= threshold;
            ctx.battle.addTrailMemCharge(self, 1);
          }
        },
        afterHit: function (ctx) {
          var self = ctx.self;
          if (!self.alive || !ctx.attacker || !ctx.target ||
              ctx.target.side !== "enemy" || !ctx.target.alive) {
            return;
          }
          var support = ctx.battle.getStatus(ctx.attacker, "mem_support");
          if (!support || !(ctx.amount > 0)) {
            return;
          }
          var trueDamage = Math.floor(ctx.amount *
            (support.data.trueDmgPct || self.kit.talent.memSupportTrueDmgPct));
          if (trueDamage <= 0) {
            return;
          }
          ctx.target.hp = Math.max(0, ctx.target.hp - trueDamage);
          ctx.battle.recordDamage(ctx.target.uid, trueDamage, "True",
            null, "true", ctx.attacker);
          ctx.battle.writeLog("Mem's Support deals " + trueDamage +
            " True DMG to " + ctx.target.name + ".");
          if (!ctx.target.infiniteHp && ctx.target.hp === 0) {
            ctx.target.alive = false;
            ctx.battle.writeLog(ctx.target.name + " is defeated.");
            ctx.battle.emit("unitDefeated", {
              unit: ctx.target,
              killer: ctx.attacker
            });
          }
        }
      }
    };
  }

  function castoriceKit() {
    return {
      initials: "CA",
      role: "dps",
      maxEnergy: 1,
      startEnergy: 0,
      basic: {
        name: "Lament, Nethersea's Ripple",
        type: "castoriceBasic",
        multiplier: 1.0,
        maxHpPctByStar: [0.50, 0.50, 0.50],
        toughnessDamage: 20,
        spGain: 1,
        energyGain: 0
      },
      skill: {
        name: "Silence, Wraithfly's Caress",
        enhancedName: "Claws, Netherwing's Embrace",
        type: "castoriceSkill",
        spCost: 1,
        energyGain: 0,
        baseHpCostPct: 0.30,
        enhancedHpCostByStar: [0.50, 0.50, 0.50],
        mainMaxHpPctByStar: [0.60, 0.75, 1.08],
        adjacentMaxHpPctByStar: [0.40, 0.50, 0.72],
        enhancedFirstByStar: [0.35, 0.525, 1.05],
        enhancedSecondByStar: [0.525, 0.787, 1.575]
      },
      ultimate: {
        name: "Doomshriek, Dawn's Chime",
        type: "castoriceUltimate",
        resource: "castoriceNewBud",
        resourceCost: 150000,
        energyCost: 0
      },
      summon: {
        id: "netherwing",
        name: "Netherwing",
        initials: "NW",
        type: "netherwing",
        skillName: "Breath Scorches the Shadow"
      },
      talent: {
        newBudHpScale: 100,
        dmgBoostPerStackByStar: [0.17, 0.26, 0.35],
        goldenDmgBoostByStar: [0.20, 0.30, 0.40],
        territoryResDownByStar: [0.10, 0.15, 0.20],
        summonHpPct: 0,
        summonHpFlat: 150000,
        summonFixedSpd: 165,
        summonSpdPct: 1.65
      },
      hooks: {
        battleStart: function (ctx) {
          ctx.self.castoriceDmgStacks = 0;
        },
        playerDamaged: function (ctx) {
          var self = ctx.self;
          if (!self.alive || !ctx.target || ctx.target.side !== "player" ||
              !(ctx.hpLost > 0)) {
            return;
          }
          var dragon = ctx.battle.getCastoriceDragon(self);
          if (dragon && dragon.alive) {
            ctx.battle.healPlayer(dragon, ctx.hpLost);
          }
          ctx.battle.addCastoriceNewBud(self, ctx.hpLost);
          ctx.battle.applyCastoriceDamageBoost(self, dragon);
        },
        unitDefeated: function (ctx) {
          var self = ctx.self;
          if (!self.alive || !ctx.killer) {
            return;
          }
          var dragon = ctx.battle.getCastoriceDragon(self);
          if (dragon && dragon.alive && ctx.killer.uid === dragon.uid) {
            ctx.battle.healPlayer(dragon, 15000);
            ctx.battle.writeLog("Netherwing restores 15000 HP from the kill.");
          }
        }
      }
    };
  }

  function sparxieKit() {
    return {
      initials: "SX",
      role: "elation",
      passive: true,
      elationSkill: {
        name: "Top Traffic",
        type: "sparxieTopTraffic"
      },
      talent: {
        topTrafficBaseByStar: [0.80, 0.90, 1.20],
        topTrafficBlueByStar: [1.20, 1.35, 1.80],
        topTrafficGoldByStar: [0.80, 0.90, 1.20],
        topTrafficPrismByStar: [2.40, 2.70, 3.60],
        crystalChanceByStar: [0.04, 0.04, 0.20]
      },
      hooks: {
        battleStart: function (ctx) {
          var self = ctx.self;
          self.sparxieFans = 20;
          self.sparxieTraffic = self.star >= 3 ? 140 : (self.star === 2 ? 40 : 0);
          self.sparxieCrystalGained = false;
        },
        punchlineGained: function (ctx) {
          var self = ctx.self;
          if (!self.alive) {
            return;
          }
          var guard = 0;
          while (ctx.battle.punchline >= 100 && guard < 5) {
            ctx.battle.spendPunchline(self, 100);
            self.sparxieFans = Math.min(50, (self.sparxieFans || 20) + 1);
            ctx.battle.applyStatus(self, {
              id: "sparxie_fan",
              name: "Fan Growth",
              kind: "buff",
              stacks: 1,
              maxStacks: 1,
              turns: 1,
              sourceUid: self.uid,
              data: { dmgPct: 0.03 * self.sparxieFans }
            });
            ctx.battle.writeLog(self.name + " reaches an Aha moment.");
            ctx.battle.useSparxieTopTraffic(self);
            ctx.battle.removeStatus(self, "sparxie_fan");
            guard++;
          }
        }
      }
    };
  }

  function topazKit() {
    function starValue(values, unit) {
      var index = Math.max(0, Math.min(values.length - 1, (unit.star || 1) - 1));
      return values[index];
    }
    return {
      initials: "TN",
      role: "support",
      skillOnly: true,
      autoOffField: true,
      offFieldSpeedByStar: [2, 2.5, 3],
      skill: {
        name: "Payment Trouble?",
        type: "topazSkill",
        multiplier: 11.0,
        multiplierByStar: [11.0, 13.75, 55.0],
        spCost: 0,
        offFieldSpCost: 0,
        energyGain: 0,
        toughnessDamage: 20,
        goldChanceByStar: [0.30, 0.50, 1.00],
        goldAmountByStar: [1, 1, 5],
        goldCapByStar: [3, 5, 99]
      },
      talent: {
        debtProofDmgTakenPct: 0.50,
        advanceNormalByStar: [0.08, 0.08, 0.50],
        advanceFollowUpByStar: [0.12, 0.12, 0.50]
      },
      hooks: {
        battleStart: function (ctx) {
          var self = ctx.self;
          self.topazGoldEarned = 0;
          ctx.battle.getLiving("enemy").forEach(function (enemy) {
            ctx.battle.applyStatus(enemy, {
              id: "topaz_debt",
              name: "Debt Proof",
              kind: "debuff",
              stacks: 1,
              maxStacks: 1,
              turns: null,
              sourceUid: self.uid,
              data: { dmgTakenPct: self.kit.talent.debtProofDmgTakenPct }
            });
          });
        },
        allyAction: function (ctx) {
          var self = ctx.self;
          if (!self.alive || !ctx.actor || ctx.actor.side !== "player" ||
              ctx.actor.uid === self.uid || ctx.actionId === "support") {
            return;
          }
          ctx.battle.advanceUnit(self,
            starValue(self.kit.talent.advanceNormalByStar, self));
        },
        afterFollowUp: function (ctx) {
          var self = ctx.self;
          if (!self.alive || !ctx.source ||
              (ctx.source.side !== "player" && ctx.source.side !== "summon") ||
              ctx.source.uid === self.uid) {
            return;
          }
          ctx.battle.advanceUnit(self,
            starValue(self.kit.talent.advanceFollowUpByStar, self));
        }
      }
    };
  }

  function weltKit() {
    function starValue(values, unit) {
      var index = Math.max(0, Math.min(values.length - 1, (unit.star || 1) - 1));
      return values[index];
    }
    function applyUnavoidable(battle, source, target, stacks) {
      var talent = source.kit.talent;
      battle.applyStatus(target, {
        id: "welt_unavoidable",
        name: "Unavoidable",
        kind: "debuff",
        stacks: stacks || 1,
        maxStacks: 5,
        turns: null,
        sourceUid: source.uid,
        data: {
          dmgTakenPct: starValue(talent.unavoidableDmgTakenByStar, source),
          weltDmgTakenPct: starValue(talent.unavoidableWeltDmgByStar, source),
          spdPct: -starValue(talent.unavoidableSpdPctByStar, source)
        }
      });
    }
    function triggerDebuff(battle, source, target, sourceUid) {
      if (!source.alive || !target || target.side !== "enemy" || !target.alive ||
          !(battle.actionCount > 0)) {
        return;
      }
      var applier = battle.getUnitByUid(sourceUid);
      if (!applier || (applier.side !== "player" && applier.side !== "summon")) {
        return;
      }
      if (target.weltTalentAction === battle.actionCount) {
        return;
      }
      target.weltTalentAction = battle.actionCount;
      battle.hitEnemy(source, target,
        starValue(source.kit.talent.unavoidableHitByStar, source), 0, false);
      if (target.alive) {
        applyUnavoidable(battle, source, target, 1);
      }
    }
    return {
      initials: "W",
      role: "debuff",
      maxEnergy: 120,
      startEnergy: 60,
      basic: {
        name: "All of You, Die!",
        multiplier: 1.0,
        targets: 1,
        energyGain: 20,
        spGain: 1,
        toughnessDamage: 20
      },
      skill: {
        name: "Void Fissure",
        type: "weltSkill",
        multiplier: 2.10,
        multiplierByStar: [2.10, 2.62, 10.50],
        spCost: 1,
        energyGain: 30,
        slowChance: 0.72,
        slowPct: 0.10,
        slowTurns: 2
      },
      ultimate: {
        name: "Synthetic Black Hole",
        type: "weltUltimate",
        energyCost: 120,
        multiplier: 4.50,
        multiplierByStar: [4.50, 5.62, 22.50],
        countdownByStar: [20, 20, 100],
        countdownCapByStar: [100, 100, 999],
        energyGain: 0
      },
      talent: {
        unavoidableHitByStar: [1.50, 1.87, 7.50],
        unavoidableDmgTakenByStar: [0.04, 0.06, 0.08],
        unavoidableWeltDmgByStar: [0.04, 0.06, 0.08],
        unavoidableSpdPctByStar: [0.04, 0.05, 0.06],
        imprisonSpdPctByStar: [0.10, 0.10, 0.10],
        imprisonDelayByStar: [0.38, 0.38, 0.38],
        weightlessDelayPct: 0.04,
        weightlessMaxPerTurn: 8
      },
      hooks: {
        battleStart: function (ctx) {
          var self = ctx.self;
          self.weltCountdownExtended = 0;
          self.weltTalentAction = 0;
          ctx.battle.getLiving("enemy").forEach(function (enemy) {
            enemy.weltWeightlessCount = 0;
          });
        },
        statusApplied: function (ctx) {
          if (!ctx.status || ctx.status.kind !== "debuff") {
            return;
          }
          triggerDebuff(ctx.battle, ctx.self, ctx.target, ctx.sourceUid);
        },
        afterHit: function (ctx) {
          var self = ctx.self;
          var target = ctx.target;
          if (!self.alive || !target || target.side !== "enemy" || !target.alive ||
              !ctx.attacker ||
              (ctx.attacker.side !== "player" && ctx.attacker.side !== "summon") ||
              !ctx.battle.hasStatus(target, "welt_weightless")) {
            return;
          }
          if ((target.weltWeightlessCount || 0) >=
              self.kit.talent.weightlessMaxPerTurn) {
            return;
          }
          target.weltWeightlessCount = (target.weltWeightlessCount || 0) + 1;
          ctx.battle.delayUnit(target, self.kit.talent.weightlessDelayPct);
        },
        turnStart: function (ctx) {
          if (ctx.unit && ctx.unit.side === "enemy") {
            ctx.unit.weltWeightlessCount = 0;
          }
        }
      }
    };
  }

  function archerKit() {
    return {
      initials: "A",
      role: "attacker",
      maxEnergy: 220,
      startEnergy: 110,
      basic: {
        name: "Kanshou and Bakuya",
        multiplier: 1.0,
        targets: 1,
        energyGain: 20,
        spGain: 1,
        toughnessDamage: 20
      },
      skill: {
        name: "Caladbolg II: Fake Spiral Sword",
        type: "archerSkill",
        multiplier: 3.15,
        multiplierByStar: [3.15, 3.93, 15.75],
        spCost: 2,
        energyGain: 30,
        circuitLimitByStar: [5, 5, 10],
        circuitDmgPerStack: 0.90,
        extraPerSpByStar: [2.10, 2.62, 4.20]
      },
      ultimate: {
        name: "Unlimited Blade Works",
        type: "archerUltimate",
        energyCost: 220,
        multiplier: 9.0,
        multiplierByStar: [9.0, 11.25, 45.0],
        otherMultiplier: 4.5,
        otherMultiplierByStar: [4.5, 5.62, 22.5],
        energyGain: 5
      },
      talent: {
        chargeFollowUpMultiplier: 2.0,
        chargeMax: 4,
        magicianMax: 6
      },
      hooks: {
        battleStart: function (ctx) {
          var self = ctx.self;
          self.archerCharge = 0;
          self.magicianCharge = 0;
          self.archerCircuitActive = false;
          self.archerCircuitCount = 0;
          self.archerCircuitStacks = 0;
        },
        allyAction: function (ctx) {
          var self = ctx.self;
          if (!self.alive || !ctx.actor) {
            return;
          }
          if (ctx.actor.uid === self.uid) {
            ctx.battle.gainArcherMagicianCharge(self);
            if (ctx.actionId === "basic" && self.archerCircuitActive) {
              self.archerCircuitActive = false;
              self.archerCircuitCount = 0;
              self.archerCircuitStacks = 0;
              ctx.battle.writeLog(self.name + " exits Circuit Connection.");
            }
            return;
          }
          if (ctx.actor.side !== "player" || ctx.actionId === "support" ||
              !ctx.target || ctx.target.side !== "enemy") {
            return;
          }
          ctx.battle.useArcherTalentFollowUp(self, ctx.target);
        },
        afterFollowUp: function (ctx) {
          var self = ctx.self;
          if (!self.alive || !ctx.source ||
              ctx.source.uid === self.uid ||
              (ctx.source.side !== "player" && ctx.source.side !== "summon") ||
              !ctx.target || ctx.target.side !== "enemy") {
            return;
          }
          ctx.battle.useArcherTalentFollowUp(self, ctx.target);
        }
      }
    };
  }

  function blackswanKit() {
    function starValue(values, unit) {
      var index = Math.max(0, Math.min(values.length - 1, (unit.star || 1) - 1));
      return values[index];
    }
    return {
      initials: "BS",
      role: "dot",
      autoOffField: true,
      offFieldSpeedByStar: [2, 2.5, 3],
      basic: {
        name: "Pale Flame",
        multiplier: 1.0,
        targets: 1,
        energyGain: 20,
        spGain: 1,
        toughnessDamage: 20
      },
      skill: {
        name: "Fallen, the False God's Dusk",
        type: "blackswanSkill",
        multiplier: 3.0,
        multiplierByStar: [3.0, 3.75, 15.0],
        spCost: 1,
        offFieldSpCost: 0,
        energyGain: 30,
        defReductionByStar: [0.20, 0.30, 0.40]
      },
      ultimate: {
        name: "At the Edge of the World",
        type: "blackswanUltimate",
        energyCost: 120,
        multiplier: 5.0,
        multiplierByStar: [5.0, 6.25, 25.0],
        revealDmgTakenByStar: [0.25, 0.35, 0.50],
        energyGain: 5
      },
      talent: {
        arcanaBaseByStar: [3.0, 3.75, 15.0],
        arcanaPerStackByStar: [0.20, 0.25, 1.00],
        arcanaMaxStacks: 50,
        deepArcanaBonus: 49,
        arcanaChance: 0.65,
        arcanaEnergyPerStack: 0.5,
        teamDmgByStar: [0.72, 0.90, 1.20]
      },
      hooks: {
        battleStart: function (ctx) {
          var self = ctx.self;
          var battle = ctx.battle;
          var talent = self.kit.talent;
          var teamDmg = starValue(talent.teamDmgByStar, self);
          battle.getLiving("player").forEach(function (ally) {
            battle.applyStatus(ally, {
              id: "blackswan_team",
              name: "Black Swan's Prophecy",
              kind: "buff",
              stacks: 1,
              maxStacks: 1,
              turns: null,
              sourceUid: self.uid,
              data: { dmgPct: teamDmg }
            });
          });
          if (battle.divination && battle.divination.blankCard) {
            battle.applyStatus(self, {
              id: "blackswan_blank_card",
              name: "Blank Card",
              kind: "buff",
              stacks: 1,
              maxStacks: 1,
              turns: null,
              sourceUid: self.uid,
              data: { dmgPct: 0.25 }
            });
          }
          var enemies = battle.getLiving("enemy");
          if (battle.divination && battle.divination.assertion) {
            enemies.forEach(function (enemy) {
              if (isFinite(enemy.maxHp)) {
                battle.dealDirectDamage(enemy, Math.floor(enemy.maxHp * 0.10),
                  "Wind", "true", self);
              }
            });
          }
          enemies.forEach(function (enemy) {
            if (!enemy.alive) {
              return;
            }
            if (battle.divination && battle.divination.originalArcana) {
              battle.applyBlackSwanArcana(self, enemy, 7);
            } else if (battle.rng.next() < talent.arcanaChance) {
              battle.applyBlackSwanArcana(self, enemy, 1);
            }
          });
        },
        afterHit: function (ctx) {
          var self = ctx.self;
          var target = ctx.target;
          if (!self.alive || !target || target.side !== "enemy" || !target.alive ||
              !ctx.attacker ||
              (ctx.attacker.side !== "player" && ctx.attacker.side !== "summon")) {
            return;
          }
          var action = ctx.battle.actionCount;
          if (target.blackswanArcanaAction === action) {
            return;
          }
          target.blackswanArcanaAction = action;
          if (ctx.battle.rng.next() < self.kit.talent.arcanaChance) {
            ctx.battle.applyBlackSwanArcana(self, target, 1);
          }
        },
        dotApplied: function (ctx) {
          var self = ctx.self;
          var target = ctx.target;
          if (!self.alive || !target || target.side !== "enemy" || !target.alive) {
            return;
          }
          if (ctx.battle.rng.next() < self.kit.talent.arcanaChance) {
            ctx.battle.applyBlackSwanArcana(self, target, 1);
          }
        },
        turnStart: function (ctx) {
          var self = ctx.self;
          if (!self.alive || !ctx.unit || ctx.unit.side !== "enemy") {
            return;
          }
          ctx.battle.tickBlackSwanArcana(self, ctx.unit);
        }
      }
    };
  }

  function jingyuanKit() {
    function starValue(values, unit) {
      var index = Math.max(0, Math.min(values.length - 1, (unit.star || 1) - 1));
      return values[index];
    }
    return {
      initials: "JY",
      role: "attacker",
      maxEnergy: 130,
      startEnergy: 65,
      basic: {
        name: "Glistening Light",
        multiplier: 1.0,
        targets: 1,
        energyGain: 20,
        spGain: 1,
        toughnessDamage: 20
      },
      skill: {
        name: "Rifting Celestial Spear",
        type: "jingyuanSkill",
        multiplier: 1.0,
        multiplierByStar: [1.0, 1.0, 1.0],
        spCost: 1,
        energyGain: 30,
        lordHitsByStar: [2, 2, 20]
      },
      ultimate: {
        name: "Amidst the Rejoicing Clouds",
        type: "jingyuanUltimate",
        energyCost: 130,
        multiplier: 2.0,
        multiplierByStar: [2.0, 2.0, 2.0],
        lordHitsByStar: [3, 3, 20],
        energyGain: 5
      },
      talent: {
        lordHitByStar: [1.75, 2.18, 8.75],
        lordAdjacentPct: 0.50,
        lordAdvanceByStar: [0.50, 0.50, 0.80]
      },
      summon: {
        type: "jingyuanLord",
        id: "lightningLord",
        name: "Lightning-Lord",
        initials: "LL",
        element: "Lightning",
        spdByStar: [300, 300, 500]
      },
      hooks: {
        battleStart: function (ctx) {
          var self = ctx.self;
          var battle = ctx.battle;
          var existing = battle.summons.filter(function (summon) {
            return summon.ownerUid === self.uid && summon.alive &&
              summon.characterId === "lightningLord";
          })[0];
          if (!existing) {
            existing = battle.summonSpirit(self, self);
          }
          if (existing) {
            existing.lordHits = 5;
            existing.base.spd = starValue(self.kit.summon.spdByStar, self);
            existing.av = 10000 / Math.max(1, existing.base.spd);
          }
        },
        unitDefeated: function (ctx) {
          if (!ctx.unit || ctx.unit.uid !== ctx.self.uid) {
            return;
          }
          ctx.battle.summons.filter(function (summon) {
            return summon.ownerUid === ctx.self.uid && summon.alive;
          }).forEach(function (summon) {
            ctx.battle.removeSummon(summon);
          });
        }
      }
    };
  }

  function bronyaKit() {
    return {
      initials: "BR",
      role: "support",
      maxEnergy: 120,
      startEnergy: 60,
      basic: {
        name: "Windrider",
        multiplier: 1.0,
        targets: 1,
        energyGain: 20,
        spGain: 1,
        toughnessDamage: 20
      },
      skill: {
        name: "Combat Redeployment",
        type: "bronyaSkill",
        spCost: 1,
        energyGain: 30,
        dmgBuff: 0.57,
        frontStrengthByStar: [0.60, 0.75, 1.00],
        luckyRateByStar: [0.20, 0.25, 0.35],
        coopFrontByStar: [0.40, 0.50, 0.80],
        coopDmgByStar: [0.20, 0.25, 0.35],
        hpCostPct: 0.50
      },
      ultimate: {
        name: "Belobog March / Charge March",
        type: "bronyaUltimate",
        energyCost: 120,
        atkPct: 0.49,
        hpPctByStar: [0.05, 0.10, 0.15],
        energyGain: 5
      }
    };
  }

  function yunliKit() {
    function starValue(values, unit) {
      var index = Math.max(0, Math.min(values.length - 1, (unit.star || 1) - 1));
      return values[index];
    }
    return {
      initials: "YL",
      role: "attacker",
      passive: true,
      maxEnergy: 120,
      startEnergy: 120,
      ultimate: {
        name: "Sword Is the Land's Measure, Blade Shakes the Sect",
        type: "yunliUltimate",
        energyCost: 120,
        mainByStar: [4.80, 6.00, 24.00],
        adjacentByStar: [2.40, 3.00, 12.00],
        extraByStar: [2.00, 2.50, 10.00],
        energyGain: 0
      },
      talent: {
        startShields: 1,
        maxShields: 3,
        energyFrontByStar: [12, 12, 60],
        energyEnemyByStar: [20, 20, 120],
        counterMainByStar: [3.20, 4.00, 16.00],
        counterAdjacentByStar: [1.60, 2.00, 8.00]
      },
      hooks: {
        battleStart: function (ctx) {
          var self = ctx.self;
          var battle = ctx.battle;
          self.yunliSwordShields = self.kit.talent.startShields || 1;
          self.yunliCasting = false;
          if (battle.canUseUltimate(self)) {
            self.yunliCasting = true;
            battle.useUltimateFree(self.uid, null);
            self.yunliCasting = false;
          }
        },
        afterHit: function (ctx) {
          var self = ctx.self;
          var attacker = ctx.attacker;
          if (!self.alive || !attacker || attacker.uid === self.uid ||
              attacker.side !== "player") {
            return;
          }
          if (attacker.yunliEnergyAction === ctx.battle.actionCount) {
            return;
          }
          attacker.yunliEnergyAction = ctx.battle.actionCount;
          ctx.battle.gainEnergy(self, starValue(self.kit.talent.energyFrontByStar, self));
        },
        playerDamaged: function (ctx) {
          var self = ctx.self;
          if (!self.alive || !ctx.attacker || ctx.attacker.side !== "enemy") {
            return;
          }
          if (ctx.attacker.yunliEnergyAction === ctx.battle.actionCount) {
            return;
          }
          ctx.attacker.yunliEnergyAction = ctx.battle.actionCount;
          ctx.battle.gainEnergy(self, starValue(self.kit.talent.energyEnemyByStar, self));
        },
        energyGained: function (ctx) {
          var self = ctx.self;
          if (!self.alive || ctx.unit !== self || self.yunliCasting) {
            return;
          }
          if (self.energy >= self.maxEnergy) {
            self.yunliCasting = true;
            ctx.battle.useUltimateFree(self.uid, null);
            self.yunliCasting = false;
          }
        }
      }
    };
  }

  function cyreneKit() {
    function starValue(values, unit) {
      var index = Math.max(0, Math.min(values.length - 1, (unit.star || 1) - 1));
      return values[index];
    }
    return {
      initials: "CY",
      role: "support",
      maxEnergy: 1,
      startEnergy: 0,
      basic: {
        name: "Reunion at First Sight",
        multiplier: 1.0,
        targets: 1,
        energyGain: 0,
        spGain: 1,
        toughnessDamage: 20
      },
      skill: {
        name: "Bloom, Paradise of Future Rebirth",
        type: "cyreneSkill",
        spCost: 1,
        energyGain: 0,
        recollectionGain: 3,
        recollectionMax: 27,
        zoneTurns: 2,
        trueDmgByStar: [0.21, 0.26, 0.31]
      },
      ultimate: {
        name: "Verse · Vow ∞",
        type: "cyreneUltimate",
        energyCost: 0,
        resource: "cyreneRecollection",
        resourceCost: 24,
        resourceMax: 27,
        resourceLabel: "Remembrance",
        trueDmgByStar: [0.21, 0.26, 0.31]
      },
      talent: {
        goldenStacksByStar: [1, 2, 99],
        goldenStacksMax: 99,
        recollectionStartByStar: [9, 9, 27],
        goldenBlood: [
          "Castorice", "Hysilens", "Remembrance Trailblazer", "Anaxa",
          "Phainon", "Cerydra", "Evernight", "Tribbie", "Hyacine",
          "Dan Heng • Permansor Terrae", "Aglaea", "Cipher"
        ]
      },
      hooks: {
        battleStart: function (ctx) {
          var self = ctx.self;
          var battle = ctx.battle;
          self.cyreneFirstUlt = false;
          self.resources.cyreneRecollection =
            starValue(self.kit.talent.recollectionStartByStar, self);
          var stacks = starValue(self.kit.talent.goldenStacksByStar, self);
          battle.goldenEpicStacks = stacks;
          battle.getLiving("player").forEach(function (ally) {
            if (self.kit.talent.goldenBlood.indexOf(ally.name) === -1) {
              return;
            }
            battle.applyStatus(ally, {
              id: "golden_epic",
              name: "Golden Epic",
              kind: "buff",
              stacks: stacks,
              maxStacks: self.kit.talent.goldenStacksMax,
              turns: null,
              sourceUid: self.uid,
              data: {}
            });
          });
          var tribbie = battle.getLiving("player").filter(function (ally) {
            return ally.name === "Tribbie";
          })[0];
          if (tribbie && stacks > 0) {
            battle.tribbieGoldenUltCount = 0;
            battle.getLiving("player").forEach(function (ally) {
              battle.applyStatus(ally, {
                id: "tribbie_golden_pen",
                name: "Golden Epic: Tribbie",
                kind: "buff",
                stacks: 1,
                maxStacks: 1,
                turns: null,
                sourceUid: self.uid,
                data: {
                  dmgPct: starValue([0.12, 0.15, 0.18, 0.21], tribbie)
                }
              });
            });
            battle.applyStatus(tribbie, {
              id: "tribbie_golden_dmg",
              name: "Golden Epic: Tribbie Damage",
              kind: "buff",
              stacks: 1,
              maxStacks: 1,
              turns: null,
              sourceUid: self.uid,
              data: { dmgPct: starValue([2.16, 2.43, 2.70, 3.00], tribbie) }
            });
          }
          var cipher = battle.getLiving("player").filter(function (ally) {
            return ally.name === "Cipher";
          })[0];
          if (cipher && stacks > 0) {
            var enemies = battle.getLiving("enemy").slice().sort(function (a, b) {
              return (b.maxHp || 0) - (a.maxHp || 0);
            });
            battle.goldenCipherUid = cipher.uid;
            battle.goldenCipherRecorded = starValue(
              [40000, 200000, 1000000, 2000000], cipher);
            if (enemies.length) {
              battle.goldenCipherOldPatronUid = enemies[0].uid;
              battle.applyStatus(enemies[0], {
                id: "old_patron",
                name: "Old Patron",
                kind: "debuff",
                stacks: 1,
                maxStacks: 1,
                turns: null,
                sourceUid: cipher.uid,
                data: {}
              });
            }
          }
        },
        afterUltimate: function (ctx) {
          var self = ctx.self;
          if (!self.alive || !ctx.unit || ctx.unit.side !== "player") {
            return;
          }
          var tribbie = ctx.battle.getLiving("player").filter(function (ally) {
            return ally.name === "Tribbie";
          })[0];
          if (!tribbie || !(ctx.battle.goldenEpicStacks > 0)) {
            return;
          }
          var count = (ctx.battle.tribbieGoldenUltCount || 0) + 1;
          if (count < 2) {
            ctx.battle.tribbieGoldenUltCount = count;
            return;
          }
          ctx.battle.tribbieGoldenUltCount = 0;
          var pct = starValue([0.18, 0.225, 0.324, 0.504], tribbie) +
            0.045 * ctx.battle.goldenEpicStacks;
          var damage = Math.floor(tribbie.maxHp * pct);
          ctx.battle.getLiving("enemy").forEach(function (enemy) {
            ctx.battle.dealDirectDamage(enemy, damage, "Quantum", "followUp", tribbie);
          });
          ctx.battle.writeLog("Tribbie's Golden Epic follow-up deals " + damage +
            " Quantum DMG to all enemies.");
        },
        afterHit: function (ctx) {
          var self = ctx.self;
          if (!self.alive || !ctx.attacker || !ctx.target ||
              ctx.target.side !== "enemy" || !ctx.target.alive ||
              !(ctx.amount > 0)) {
            return;
          }
          if (ctx.battle.goldenCipherUid && ctx.battle.goldenEpicStacks > 0 &&
              ctx.target.uid === ctx.battle.goldenCipherOldPatronUid) {
            if (ctx.attacker.uid === ctx.battle.goldenCipherUid) {
              ctx.battle.goldenCipherRecorded +=
                starValue([10000, 50000, 250000, 500000], ctx.attacker) +
                50000 * ctx.battle.goldenEpicStacks;
            } else if (ctx.attacker.side === "player" &&
                ctx.attacker.position === "off") {
              ctx.battle.goldenCipherRecorded += Math.floor(ctx.amount * 0.50);
            }
          }
          var attackerSide = ctx.attacker.side;
          if (attackerSide !== "player" && attackerSide !== "summon") {
            return;
          }
          var zone = ctx.battle.getStatus(self, "cyrene_zone");
          if (!zone) {
            return;
          }
          var trueDamage = Math.floor(ctx.amount *
            (zone.data.trueDmgPct || 0.21));
          if (trueDamage <= 0) {
            return;
          }
          ctx.target.hp = Math.max(0, ctx.target.hp - trueDamage);
          ctx.battle.recordDamage(ctx.target.uid, trueDamage, "True",
            null, "true", ctx.attacker);
          ctx.battle.writeLog(self.name + "'s Paradise deals " + trueDamage +
            " True DMG to " + ctx.target.name + ".");
          if (!ctx.target.infiniteHp && ctx.target.hp === 0) {
            ctx.target.alive = false;
            ctx.battle.writeLog(ctx.target.name + " is defeated.");
            ctx.battle.emit("unitDefeated", {
              unit: ctx.target,
              killer: ctx.attacker
            });
          }
        }
      }
    };
  }

  var CHARACTERS = [
    {
      id: "herta",
      name: "Herta",
      cost: 1,
      element: "Ice",
      path: "Erudition",
      position: "off",
      bonds: ["AoE ATK", "Cosmic Scholar"],
      stats: { hp: 950, atk: 580, def: 360, spd: 100 },
      note: "Position-locked. Herta must be Off-Field to keep her Currency Wars empowerment.",
      slots: {
        off: {
          empowerment: "Genius's Plaything: when any enemy drops below 50% HP, Herta launches a follow-up attack dealing 60% ATK Ice DMG to all enemies. Every follow-up raises all allies' DMG by 6% for the rest of the run, stacking without limit.",
          abilities: [
            { slot: "Basic ATK", name: "What Are You Looking At?", text: "Deals 50% ATK Ice DMG to one enemy." },
            { slot: "Skill", name: "One-Time Offer", text: "Deals 90% ATK Ice DMG to all enemies. If any enemy is below 50% HP, trigger one follow-up." },
            { slot: "Ultimate", name: "Eureka!", text: "Deals 160% ATK Ice DMG to all enemies. All allies gain +12% DMG for 2 turns." },
            { slot: "Talent", name: "It's Not a Bug", text: "Herta's follow-up DMG is increased by 10% per active Cosmic Scholar or AoE ATK bond level. At 3-star, follow-ups trigger twice." }
          ]
        }
      }
    },
    {
      id: "firefly",
      name: "Firefly",
      cost: 5,
      element: "Fire",
      path: "Destruction",
      position: "on",
      bonds: ["Break", "Stellaron Hunters"],
      stats: { hp: 1250, atk: 620, def: 780, spd: 105 },
      combat: {
        initials: "FI",
        maxEnergy: 240,
        startEnergy: 120,
        basic: {
          name: "Order: Flare Propulsion",
          multiplier: 0.5,
          targets: 1,
          energyGain: 20,
          spGain: 1,
          toughnessDamage: 20,
          enhanced: {
            name: "Fyrefly Type-IV: Pyrogenic Decimation",
            multiplier: 1.0,
            targets: 1,
            energyGain: 20,
            spGain: 1,
            toughnessDamage: 20,
            healPct: 0.2
          }
        },
        skill: {
          name: "Order: Aerial Bombardment",
          multiplier: 2.0,
          targets: 1,
          energyGainPct: 0.6,
          spCost: 1,
          toughnessDamage: 20,
          hpCostPct: 0.4,
          actionAdvance: 0.25,
          enhanced: {
            name: "Fyrefly Type-IV: Deathstar Overload",
            multiplier: 2.0,
            adjacentMultiplier: 1.0,
            breakEffectTargetPct: 0.2,
            breakEffectAdjacentPct: 0.1,
            breakEffectCap: 3.6,
            healPct: 0.25,
            implantWeakness: "Fire",
            weaknessTurns: 2,
            spCost: 1,
            energyGain: 30,
            toughnessDamage: 20
          }
        },
        ultimate: {
          name: "Fyrefly Type-IV: Complete Combustion",
          type: "completeCombustion",
          energyCost: 240,
          spdBonus: 60,
          breakEfficiencyBonus: 0.5,
          breakDmgPctBonus: 0.2,
          countdownSpd: 70,
          countdownName: "Complete Combustion"
        },
        talent: {
          breakEffect: 0.3,
          superBreakMaxHpPct: 0.05,
          dmgReductionMax: 0.4,
          dmgReductionThresholdHpPct: 0.2,
          minStartEnergyPct: 0.5,
          dispelOnMaxEnergy: true
        },
        empowerment: {
          breaksToAutoUlt: 3,
          autoAttack: { name: "Supernova Overload", multiplier: 2.0, targets: "all", toughnessDamage: 20 }
        }
      },
      note: "Position-locked. Firefly is the Break school's 5-cost capstone and a Stellaron Hunters Star Hunter candidate.",
      slots: {
        on: {
          empowerment: "Supernova Overload (Currency Wars): after Break allies trigger 3 Weakness Breaks, Firefly immediately uses a Supernova Overload-style move outside her turn.",
          abilities: [
            { slot: "Basic ATK", name: "Order: Flare Propulsion", text: "Deals Fire DMG equal to 50% of SAM's ATK to a single target enemy." },
            { slot: "Enhanced Basic", name: "Fyrefly Type-IV: Pyrogenic Decimation", text: "Restores HP equal to 20% of SAM's max HP and deals Fire DMG equal to 100% of SAM's ATK to one enemy." },
            { slot: "Skill", name: "Order: Aerial Bombardment", text: "Consumes HP equal to 40% of SAM's max HP, regenerates 60% of max Energy, deals Fire DMG equal to 200% of SAM's ATK to one enemy, and advances SAM's next action by 25%. If HP is insufficient, reduces SAM to 1 HP." },
            { slot: "Enhanced Skill", name: "Fyrefly Type-IV: Deathstar Overload", text: "Restores 25% of max HP, implants Fire Weakness on the target and adjacent enemies for 2 turns, deals Fire DMG equal to (0.2 × Break Effect + 200% ATK) to the target, and (0.1 × Break Effect + 100% ATK) to adjacent enemies. Break Effect is capped at 360%." },
            { slot: "Ultimate", name: "Fyrefly Type-IV: Complete Combustion", text: "Costs 240 Energy. Enters Complete Combustion, advances SAM's action by 100%, and grants Enhanced Basic ATK and Enhanced Skill. During Complete Combustion, SPD increases by 60, attacks gain 50% Weakness Break Efficiency and 20% Break DMG, and a countdown with 70 SPD appears. SAM cannot use Ultimate while in Complete Combustion." },
            { slot: "Talent", name: "Chrysalid Pyronexus", text: "The lower SAM's HP, the less DMG received, up to 40% reduction at 20% HP. During Complete Combustion the reduction is always maxed and Effect RES increases by 30%. At battle start, if Energy is below 50%, regenerates to 50%. When Energy reaches max, dispels all debuffs." },
            { slot: "Technique", name: "Δ Order: Meteoric Incineration", text: "After use, plunges and attacks all enemies, applies Fire Weakness for 2 turns, and deals Fire DMG equal to 200% of SAM's ATK." }
          ]
        }
      }
    },
    {
      id: "aglaea",
      name: "Aglaea",
      cost: 1,
      element: "Lightning",
      path: "Remembrance",
      position: "on",
      bonds: ["Day Demigod", "Energy"],
      stats: { hp: 1100, atk: 660, def: 480, spd: 112 },
      combat: {
        maxEnergy: 350,
        startEnergy: 175,
        basic: {
          name: "Thorned Nectar",
          multiplier: 0.5,
          targets: 1,
          energyGain: 20,
          spGain: 1,
          toughnessDamage: 20,
          enhanced: {
            name: "Slash by a Thousandfold Kiss",
            multiplier: 2.0,
            adjacentMultiplier: 0.9,
            summonMultiplier: 2.0,
            summonAdjacentMultiplier: 0.9,
            energyGain: 20,
            spGain: 0,
            toughnessDamage: 20
          }
        },
        skill: {
          name: "Rise, Exalted Renown",
          type: "summon",
          energyGain: 20,
          spCost: 1,
          summonHealPct: 0.5
        },
        ultimate: {
          name: "Dance, Destined Weaveress",
          type: "supremeStance",
          energyCost: 350,
          countdownSpd: 100
        },
        talent: {
          spdToAtk: 0.2,
          conversionPerSpdBuff: 0.02,
          summonHpPct: 0.66,
          summonHpFlat: 720,
          summonSpdPct: 0.35,
          seamStitchMultiplier: 0.3,
          summonSpdStack: 55,
          summonSpdStackMax: 6
        },
        empowerment: { maxThreads: 5, atkPerThread: 0.06, spdPerThread: 2, extraTargetsAt: 5 },
        hooks: {
          afterHit: function (ctx) {
            if (!ctx.self.alive) {
              return;
            }
            var target = ctx.target;
            var attacker = ctx.attacker;
            var battle = ctx.battle;
            if (!target || !target.alive) {
              return;
            }
            var summon = battle.summons.filter(function (candidate) {
              return candidate.ownerUid === ctx.self.uid && candidate.alive;
            })[0];
            var hadStitch = battle.hasStatus(target, "seam_stitch");
            if (!hadStitch) {
              if (attacker.uid === ctx.self.uid && summon) {
                battle.applyStatus(target, {
                  id: "seam_stitch",
                  name: "Seam Stitch",
                  kind: "mark",
                  sourceUid: ctx.self.uid,
                  turns: null
                });
              }
              return;
            }
            if (attacker.side !== "player" && attacker.side !== "summon") {
              return;
            }
            var extra = Math.max(1, Math.floor(battle.getAtk(ctx.self) *
              (ctx.self.kit.talent.seamStitchMultiplier || 0.3)));
            target.damageVersion = (target.damageVersion || 0) + 1;
            target.hp = Math.max(0, target.hp - extra);
            battle.writeLog("Seam Stitch deals " + extra + " Lightning DMG to " + target.name + ".");
            battle.recordDamage(target.uid, extra, "Lightning", null, "seam_stitch");
            battle.recordBondDamage(ctx.self, extra);
            if (!target.infiniteHp && target.hp === 0) {
              target.alive = false;
              battle.writeLog(target.name + " is defeated.");
              battle.emit("unitDefeated", { unit: target, killer: ctx.self });
              return;
            }
            if (attacker.side === "summon" && attacker.ownerUid === ctx.self.uid) {
              var maxStacks = ctx.self.kit.talent.summonSpdStackMax || 0;
              if (maxStacks && attacker.lastSeamAction !== battle.actionCount) {
                attacker.spdStacks = Math.min(maxStacks, (attacker.spdStacks || 0) + 1);
                attacker.lastSeamAction = battle.actionCount;
                battle.writeLog(attacker.name + " gains a SPD stack (" + attacker.spdStacks + "/" + maxStacks + ").");
              }
            }
          }
        },
        summon: {
          name: "Garmentmaker",
          initials: "GM",
          skillName: "Thorned Snare",
          multiplier: 1.1,
          adjacentMultiplier: 0.66,
          toughnessDamage: 10,
          energyGain: 10
        }
      },
      note: "Position-locked. Remembrance summoner: Rise, Exalted Renown summons Garmentmaker, and Dance, Destined Weaveress enters Supreme Stance to turn her Basic into a Joint ATK.",
      slots: {
        on: {
          empowerment: "Currency Wars empowerment: converts SPD into ATK/Strength, making Aglaea the premier 'wheelchair' carry when stacked with Anti-Grav Boots and Light Speed Propeller.",
          abilities: [
            { slot: "Basic ATK", name: "Thorned Nectar", text: "Deals Lightning DMG equal to 50% of Aglaea's ATK to one enemy. +20 Energy, +1 SP." },
            { slot: "Enhanced Basic", name: "Slash by a Thousandfold Kiss", text: "During Supreme Stance, Aglaea and Garmentmaker launch a Joint ATK, dealing 200% of Aglaea's ATK and 200% of Garmentmaker's ATK to the target, plus 90% / 90% to adjacent enemies. Cannot recover Skill Points." },
            { slot: "Skill", name: "Rise, Exalted Renown", text: "Restores 50% of Garmentmaker's max HP. If Garmentmaker is absent, summons it and immediately advances its action by 100%. Cannot be used during Supreme Stance." },
            { slot: "Ultimate", name: "Dance, Destined Weaveress", text: "Costs 350 Energy. Summons Garmentmaker or restores it to full HP, enters Supreme Stance, and immediately advances Aglaea's action. Supreme Stance enhances Basic ATK to Slash by a Thousandfold Kiss, locks Skill, and starts a 100 SPD countdown. When the countdown acts, Garmentmaker self-destructs and Supreme Stance ends." },
            { slot: "Talent", name: "Rosy-Fingered", text: "Garmentmaker has 35% of Aglaea's SPD and max HP equal to 66% of Aglaea's max HP plus 720. While Garmentmaker is on the field, Aglaea's attacks inflict Seam Stitch; attacking a Seam Stitch target deals additional Lightning DMG equal to 30% of Aglaea's ATK. Garmentmaker's Thorned Snare deals 110% ATK to one enemy and 66% to adjacent enemies, and increases Garmentmaker's SPD by 55 after attacking a Seam Stitch target, stacking up to 6 times." }
          ]
        }
      }
    },
    {
      id: "huohuo",
      name: "Huohuo",
      cost: 1,
      element: "Wind",
      path: "Abundance",
      position: "off",
      bonds: ["Xianzhou", "Energy", "Heal"],
      stats: { hp: 1350, atk: 560, def: 500, spd: 98 },
      note: "Position-locked. Huohuo is the Heal/Energy sustain piece, not a damage dealer.",
      slots: {
        off: {
          empowerment: "Tail: Blessing: off-field heals also restore 5 Energy and grant the healed ally +8% ATK for 2 turns.",
          abilities: [
            { slot: "Basic ATK", name: "Banner: Stormcaller", text: "Deals 50% ATK Wind DMG to one enemy." },
            { slot: "Skill", name: "Tail: Protection", text: "Heals the lowest-HP ally for 130% ATK and cleanses 1 debuff." },
            { slot: "Ultimate", name: "Tail: Invocation", text: "Heals all allies for 90% ATK and restores 20 Energy to all allies." },
            { slot: "Talent", name: "Possession", text: "When an ally uses their Ultimate, Huohuo heals them for 40% ATK." }
          ]
        }
      }
    },
    {
      id: "tribbie",
      name: "Tribbie",
      cost: 2,
      element: "Quantum",
      path: "Harmony",
      position: "both",
      bonds: ["Day Demigod", "AoE ATK", "Quantum Resonance"],
      stats: { hp: 1200, atk: 600, def: 520, spd: 102 },
      note: "The first On/Off-Field character built. On-Field gives manual Ultimate control; Off-Field automates it at combat start.",
      slots: {
        on: {
          empowerment: "Threefold Chorus: On-Field Tribbie can manually cast her Ultimate. Each ally Ultimate grants a Verse (max 3). At 3 Verses, the next Ultimate deals double DMG and refreshes the buff.",
          abilities: [
            { slot: "Basic ATK", name: "A Thousand Bells", text: "Deals 50% ATK Quantum DMG to one enemy." },
            { slot: "Skill", name: "Ode to the Ages", text: "All allies gain +15% DMG and +12% CRIT DMG for 2 turns." },
            { slot: "Ultimate", name: "Chorus of the Three", text: "Deals 130% ATK Quantum DMG to all enemies and makes them take +10% DMG for 2 turns." },
            { slot: "Talent", name: "Threefold Blessing", text: "Every 3 ally actions, Tribbie launches a follow-up attack dealing 45% ATK Quantum DMG to all enemies." }
          ]
        },
        off: {
          empowerment: "Ode at First Light: Off-Field Tribbie automatically uses her Ultimate at the start of combat, then follows up periodically. Her Ultimate cannot be manually controlled off-field.",
          abilities: [
            { slot: "Basic ATK", name: "A Thousand Bells", text: "Deals 40% ATK Quantum DMG to a random enemy." },
            { slot: "Skill", name: "Ode to the Ages", text: "Automatically buffs the 2 allies with the highest ATK: +15% DMG and +12% CRIT DMG for 2 turns." },
            { slot: "Ultimate", name: "Chorus of the Three", text: "At combat start, deals 100% ATK Quantum DMG to all enemies and makes them take +10% DMG for 2 turns." },
            { slot: "Talent", name: "Threefold Blessing", text: "Every 3 ally actions, follows up for 35% ATK Quantum DMG to all enemies. Each Verse grants all allies +4% DMG." }
          ]
        }
      }
    },
    {
      id: "jiaoqiu",
      name: "Jiaoqiu",
      cost: 1,
      element: "Fire",
      path: "Nihility",
      position: "off",
      bonds: ["Wolf Hunt", "Debuff", "DoT"],
      stats: { hp: 1050, atk: 590, def: 420, spd: 101 },
      note: "Position-locked. Off-Field Jiaoqiu is the Burn/DoT applier that feeds Debuff and DoT comps.",
      slots: {
        off: {
          empowerment: "Scalding Kitchen: Jiaoqiu's Burn also counts as Ashen Roast. Enemies with 3 or more debuffs take +12% DMG from all sources, and when they act they spread 1 debuff to an adjacent enemy.",
          abilities: [
            { slot: "Basic ATK", name: "Flaming Feast", text: "Deals 50% ATK Fire DMG to one enemy with a 50% base chance to apply Burn for 2 turns." },
            { slot: "Skill", name: "Seven-Layered Cloud", text: "Deals 80% ATK Fire DMG to all enemies and applies Ashen Roast, increasing DMG taken by 8% for 2 turns." },
            { slot: "Ultimate", name: "Grand Feast of the Flaming Moxa", text: "Deals 140% ATK Fire DMG to all enemies and detonates their Burn and DoT effects for 70% of their total DoT DMG." },
            { slot: "Talent", name: "Ashen Roast", text: "Jiaoqiu's DoT DMG is increased by 25%. Each new debuff applied to an enemy extends its Burn by 1 turn." }
          ]
        }
      }
    },
    {
      id: "feixiao",
      name: "Feixiao",
      cost: 1,
      element: "Wind",
      path: "Hunt",
      position: "on",
      bonds: ["Wolf Hunt", "Follow-Up ATK"],
      stats: { hp: 1000, atk: 650, def: 380, spd: 110 },
      combat: {
        initials: "FE",
        maxEnergy: 100,
        startEnergy: 50,
        basic: { name: "Boltsunder", multiplier: 1.0, targets: 1, energyGain: 20, spGain: 1, toughnessDamage: 20 },
        skill: {
          name: "Waraxe",
          multiplier: 2.0,
          targets: 1,
          energyGain: 30,
          spCost: 1,
          toughnessDamage: 20,
          followUp: { name: "Thunderhunt", multiplier: 1.1, toughnessDamage: 10 }
        },
        ultimate: {
          name: "Terrasplit",
          multiplier: 1.0,
          hits: 6,
          hitMultiplier: 1.0,
          finalMultiplier: 1.0,
          targets: "single",
          energyCost: 100,
          resource: "flyingAureus",
          resourceCost: 6,
          resourceLabel: "Flying Aureus",
          resourceMax: 12,
          toughnessDamage: 20,
          breakEfficiencyIfNotBroken: 1.0
        },
        talent: {
          flyingAureusMax: 12,
          flyingAureusPerAttack: 2,
          followUpMultiplier: 1.1,
          followUpDmgPct: 0.6,
          followUpDmgTurns: 2
        },
        hooks: {
          afterHit: function (ctx) {
            if (!ctx.self.alive) {
              return;
            }
            if (ctx.attacker.side !== "player" || ctx.attacker.uid === ctx.self.uid) {
              return;
            }
            ctx.self.allyAttackCounter = (ctx.self.allyAttackCounter || 0) + 1;
            var perAttack = (ctx.self.kit.talent && ctx.self.kit.talent.flyingAureusPerAttack) || 2;
            if (ctx.self.allyAttackCounter >= perAttack) {
              ctx.self.allyAttackCounter -= perAttack;
              var maxAureus = (ctx.self.kit.talent && ctx.self.kit.talent.flyingAureusMax) || 12;
              ctx.self.resources.flyingAureus = Math.min(maxAureus,
                (ctx.self.resources.flyingAureus || 0) + 1);
              ctx.battle.writeLog(ctx.self.name + " gains 1 Flying Aureus (" +
                ctx.self.resources.flyingAureus + "/" + maxAureus + ").");
            }
            if (!ctx.self.followUpUsedThisTurn && ctx.target && ctx.target.alive) {
              ctx.self.followUpUsedThisTurn = true;
              ctx.battle.queueFollowUp({
                source: ctx.self,
                target: ctx.target,
                multiplier: (ctx.self.kit.talent && ctx.self.kit.talent.followUpMultiplier) || 1.1,
                toughnessDamage: 10,
                allowExtra: false,
                log: ctx.self.name + " launches Thunderhunt."
              });
              ctx.self.buffs.push({
                stat: "dmgPct",
                amount: (ctx.self.kit.talent && ctx.self.kit.talent.followUpDmgPct) || 0.6,
                turns: (ctx.self.kit.talent && ctx.self.kit.talent.followUpDmgTurns) || 2,
                appliedOnAction: ctx.battle.actionCount
              });
            }
          },
          turnStart: function (ctx) {
            if (ctx.unit.uid === ctx.self.uid) {
              ctx.self.followUpUsedThisTurn = false;
            }
          },
          afterFollowUp: function (ctx) {
            if (ctx.source && ctx.source.uid === ctx.self.uid) {
              ctx.self.followUps = (ctx.self.followUps || 0) + 1;
            }
          }
        }
      },
      note: "Position-locked. On-Field Feixiao is the 1-cost Follow-Up ATK tempo carry and Wolf Hunt opener.",
      slots: {
        on: {
          empowerment: "No unique Currency Wars empowerment is documented for Feixiao in the 4.6 research snapshot.",
          abilities: [
            { slot: "Basic ATK", name: "Boltsunder", text: "Deals Wind DMG equal to 100% of Feixiao's ATK to a single target enemy." },
            { slot: "Skill", name: "Waraxe", text: "Deals Wind DMG equal to 200% of Feixiao's ATK to a target enemy, then immediately launches 1 instance of Thunderhunt's follow-up attack against the target." },
            { slot: "Ultimate", name: "Terrasplit", text: "Deals Wind DMG to one enemy, up to 700% of Feixiao's ATK across 6 Boltsunder Blitz / Waraxe Skyward hits and a final strike. Ignores Weakness Type for Toughness reduction. While the target is not Weakness Broken, Feixiao gains 100% Weakness Break Efficiency. Requires 6 Flying Aureus (max 12)." },
            { slot: "Talent", name: "Thunderhunt", text: "Feixiao gains 1 Flying Aureus for every 2 attacks by allies and can hold up to 12. After an ally attacks, Feixiao launches a follow-up attack for 110% ATK Wind DMG against the primary target, once per turn, and gains 60% DMG for 2 turns." },
            { slot: "Technique", name: "Stormborn", text: "After use, enters Onrush for 20 seconds, pulls in nearby enemies, and gains 1 Flying Aureus. After entering battle, deals 200% ATK Wind DMG to all enemies at the start of each wave; this DMG is guaranteed to CRIT and increases by 100% for each additional enemy pulled in, up to 1000%." }
          ]
        }
      }
    },
    {
      id: "jade",
      name: "Jade",
      cost: 1,
      element: "Quantum",
      path: "Erudition",
      position: "off",
      bonds: ["IPC", "AoE ATK"],
      stats: { hp: 1000, atk: 620, def: 400, spd: 103 },
      note: "Position-locked. Off-Field Jade unlocks Debt Collector, the documented partner for Herta's On-Field follow-up engine.",
      slots: {
        off: {
          empowerment: "Debt Collector: Jade designates the highest-ATK ally as Collector at combat start. When the Collector attacks, Jade deals 60% ATK Quantum DMG to all enemies, and the Collector gains +30% SPD for 2 turns.",
          abilities: [
            { slot: "Basic ATK", name: "Whiplash", text: "Deals 50% ATK Quantum DMG to one enemy." },
            { slot: "Skill", name: "Acquisition Surety", text: "Designates an ally as Collector and deals 90% ATK Quantum DMG to all enemies." },
            { slot: "Ultimate", name: "Contract Zero", text: "Deals 170% ATK Quantum DMG to all enemies. The Collector's target takes an additional 60% ATK Quantum DMG." },
            { slot: "Talent", name: "Collateral", text: "Ally attacks grant 1 Collateral (max 4). At 4, Jade consumes them to follow up for 50% ATK Quantum DMG to all enemies." }
          ]
        }
      }
    },
    {
      id: "rappa",
      name: "Rappa",
      cost: 1,
      element: "Imaginary",
      path: "Erudition",
      position: "on",
      bonds: ["Galaxy Ranger", "Break"],
      stats: { hp: 1080, atk: 630, def: 400, spd: 106 },
      note: "Position-locked. On-Field Rappa is the 1-cost Break AoE carry and Galaxy Ranger speed piece.",
      slots: {
        on: {
          empowerment: "Ninjutsu: Inkblot: Rappa's attacks apply Seal to all hit enemies. When a Sealed enemy is Weakness-Broken, Rappa gains 1 extra turn and her next Skill becomes Enhanced, dealing 50% more DMG and reducing Toughness on all enemies.",
          abilities: [
            { slot: "Basic ATK", name: "Ninjutsu: Rising Wind", text: "Deals 50% ATK Imaginary DMG to one enemy." },
            { slot: "Skill", name: "Ninjutsu: Fuma Shuriken", text: "Deals 100% ATK Imaginary DMG to all enemies and reduces their Toughness." },
            { slot: "Ultimate", name: "Ninjutsu: Extinction", text: "Deals 200% ATK Imaginary DMG to all enemies and delays Weakness-Broken enemies by 25%." },
            { slot: "Talent", name: "Ninjutsu: Break", text: "Break Effect +30%. Rappa's attacks deal Super Break DMG equal to 30% of the original Break DMG." }
          ]
        }
      }
    },
    {
      id: "dahlia",
      name: "The Dahlia",
      cost: 1,
      element: "Imaginary",
      path: "Harmony",
      position: "off",
      bonds: ["The Planet of Festivities", "Break"],
      stats: { hp: 1120, atk: 570, def: 460, spd: 104 },
      note: "Position-locked. Off-Field The Dahlia is the 1-cost Break enabler for Planet of Festivities and Break shells.",
      slots: {
        off: {
          empowerment: "Guest of Honor: The Dahlia marks the enemy with the highest Toughness. Break DMG against that enemy is increased by 20%, and each Weakness Break moves the mark to another enemy and grants all allies +6% Break Effect for 2 turns.",
          abilities: [
            { slot: "Basic ATK", name: "A Toast", text: "Deals 50% ATK Imaginary DMG to one enemy." },
            { slot: "Skill", name: "Grand Ball", text: "Grants an ally +20% Break Effect for 2 turns. Their attacks reduce 10 extra Toughness." },
            { slot: "Ultimate", name: "Nightfall Soiree", text: "Deals 100% ATK Imaginary DMG to all enemies, delays them by 15%, and grants all allies +15% Break Effect for 2 turns." },
            { slot: "Talent", name: "Last Dance", text: "When an enemy is Weakness-Broken, all allies restore 5 Energy and gain +8% DMG for 2 turns." }
          ]
        }
      }
    },
    {
      id: "mydei",
      name: "Mydei",
      cost: 1,
      element: "Imaginary",
      path: "Destruction",
      position: "on",
      bonds: ["Night Demigod", "Bloodflame"],
      stats: { hp: 1300, atk: 640, def: 440, spd: 99 },
      note: "Position-locked. On-Field Mydei is the 1-cost Bloodflame bruiser who trades HP for escalating damage.",
      slots: {
        on: {
          empowerment: "Godslayer: HP consumed by Mydei fills a Blood Pool. At 50% of his max HP consumed, he enters Vendetta: he taunts enemies, takes 30% less DMG, and his next Skill becomes Enhanced.",
          abilities: [
            { slot: "Basic ATK", name: "Blood for Blood", text: "Deals 50% ATK Imaginary DMG to one enemy." },
            { slot: "Skill", name: "Crimson Throne", text: "Consumes 20% of Mydei's current HP and deals 120% ATK Imaginary DMG to one enemy plus 60% to adjacent enemies." },
            { slot: "Ultimate", name: "Throne of Ash", text: "Consumes 30% of Mydei's current HP, deals 200% ATK Imaginary DMG to all enemies, and grants himself a Shield equal to 15% of his max HP." },
            { slot: "Talent", name: "Bloodflame", text: "Each 1% of max HP Mydei consumes grants +1% ATK (max 50%) for the rest of the battle. At 3-star, he survives one fatal hit per battle at 1 HP." }
          ]
        }
      }
    },
    {
      id: "cipher",
      name: "Cipher",
      cost: 1,
      element: "Quantum",
      path: "Nihility",
      position: "on",
      bonds: ["Night Demigod", "Follow-Up ATK", "Debuff"],
      stats: { hp: 1000, atk: 645, def: 380, spd: 109 },
      note: "Position-locked. On-Field Cipher is the 1-cost Follow-Up/Debuff hybrid that marks a single bounty.",
      slots: {
        on: {
          empowerment: "Bounty Hunter: Cipher marks one enemy as Bounty. When an ally attacks the Bounty, Cipher launches a follow-up for 60% ATK Quantum DMG and applies Exposed, increasing DMG taken by 10% for 2 turns.",
          abilities: [
            { slot: "Basic ATK", name: "Nightfall Shot", text: "Deals 50% ATK Quantum DMG to one enemy." },
            { slot: "Skill", name: "Marked Prey", text: "Deals 100% ATK Quantum DMG to one enemy and marks it as Bounty for 3 turns." },
            { slot: "Ultimate", name: "Nightfall Verdict", text: "Deals 180% ATK Quantum DMG to the Bounty and 100% ATK Quantum DMG to all other enemies, then detonates Exposed for 60% ATK." },
            { slot: "Talent", name: "Dead End", text: "Cipher's follow-up attacks gain +20% CRIT DMG. Each debuff on the Bounty grants Cipher +5% ATK." }
          ]
        }
      }
    },
    {
      id: "yaoguang",
      name: "Yao Guang",
      cost: 1,
      element: "Lightning",
      path: "Elation",
      position: "off",
      bonds: ["Xianzhou", "Elation"],
      deferred: true,
      stats: { hp: 1030, atk: 600, def: 430, spd: 105 },
      combat: undefined,
      _deferredCombat: {
        initials: "YG",
        role: "debuff",
        autoOffField: true,
        maxEnergy: 100,
        startEnergy: 50,
        basic: {
          name: "A Spark of Mirth",
          multiplier: 0.5,
          targets: 1,
          energyGain: 20,
          spGain: 1,
          toughnessDamage: 20
        },
        skill: {
          name: "Joke's on You",
          multiplier: 0.9,
          targets: "all",
          energyGain: 30,
          spCost: 0,
          toughnessDamage: 20,
          dot: {
            type: "Grin",
            noDamage: true,
            turns: 2,
            element: "Lightning",
            debuff: { id: "grin", name: "Grin", kind: "debuff", turns: 2, dmgTakenPct: 0.08 }
          }
        },
        ultimate: {
          name: "Cosmic Punchline",
          multiplier: 1.6,
          targets: "all",
          energyCost: 100,
          toughnessDamage: 20,
          spGain: 1
        },
        empowerment: { elationFollowUpDmgPct: 0.15 },
        hooks: {
          allyAction: function (ctx) {
            if (!ctx.self.alive || !ctx.actor || ctx.actor.side !== "player") {
              return;
            }
            ctx.self.punchlineActionCounter = (ctx.self.punchlineActionCounter || 0) + 1;
            if (ctx.self.punchlineActionCounter >= 3) {
              ctx.self.punchlineActionCounter = 0;
              ctx.battle.gainPunchline(ctx.self, 20);
            }
            if (ctx.battle.punchline >= 100) {
              ctx.battle.spendPunchline(ctx.self, 100);
              var enemies = ctx.battle.getLiving("enemy");
              for (var i = 0; i < enemies.length; i++) {
                ctx.battle.hitEnemy(ctx.self, enemies[i], 1.5, 20, false);
              }
              ctx.battle.sp = Math.min(ctx.battle.maxSp, ctx.battle.sp + 1);
              ctx.battle.writeLog(ctx.self.name + " triggers Aha Instant.");
            }
          }
        }
      },
      note: "Deferred: Elation/Aha implementation. The authored Elation kit is cut out until the Aha pass; this entry currently uses the generic slice profile.",
      slots: {
        off: {
          empowerment: "Aha's Favorite: Punchline is a shared Elation pool. At 100 Punchline Yao Guang spends it to trigger Aha Instant, dealing 150% ATK Lightning DMG to all enemies and restoring 1 Skill Point.",
          abilities: [
            { slot: "Basic ATK", name: "A Spark of Mirth", text: "Deals 50% ATK Lightning DMG to one enemy." },
            { slot: "Skill", name: "Joke's on You", text: "Deals 90% ATK Lightning DMG to all enemies and applies Grin, increasing DMG taken by 8% for 2 turns." },
            { slot: "Ultimate", name: "Cosmic Punchline", text: "Deals 160% ATK Lightning DMG to all enemies and restores 1 Skill Point to the team." },
            { slot: "Talent", name: "Laughing Stock", text: "Every 3 ally actions grants 20 Punchline. Elation allies' follow-up attacks deal +15% DMG." }
          ]
        }
      }
    },
    {
      id: "rin",
      name: "Rin Tohsaka",
      cost: 1,
      element: "Fire",
      path: "Harmony",
      position: "on",
      bonds: ["Holy Grail of Destiny", "Skill Points"],
      stats: { hp: 980, atk: 635, def: 370, spd: 111 },
      note: "Position-locked. On-Field Rin converts Skill Point spending into Gem Energy, then cashes it out as a Joint Follow-Up with Archer.",
      slots: {
        on: {
          empowerment: "Gem Energy: When an ally spends a Skill Point, Rin gains 1 Gem Energy (max 5). Her Skill can consume 3 Gem Energy to grant all allies +20% CRIT DMG, and at 5 Gem Energy she performs a Joint Follow-Up with Archer for 120% ATK Fire DMG.",
          abilities: [
            { slot: "Basic ATK", name: "Gandr Shot", text: "Deals 50% ATK Fire DMG to one enemy." },
            { slot: "Skill", name: "Jewel Magecraft", text: "Deals 90% ATK Fire DMG to one enemy. Can consume 3 Gem Energy to grant all allies +20% CRIT DMG for 2 turns." },
            { slot: "Ultimate", name: "Tohsaka's Finest", text: "Deals 180% ATK Fire DMG to all enemies. Consumes all Gem Energy, granting all allies +15% CRIT DMG per Gem Energy consumed for 2 turns." },
            { slot: "Talent", name: "Second Owner", text: "When an ally spends a Skill Point, Rin gains 1 Gem Energy. At 3 Gem Energy, her next Basic ATK becomes Enhanced and hits all enemies for 80% ATK." }
          ]
        }
      }
    },
    {
      id: "march7th",
      name: "The Hunt March 7th",
      cost: 1,
      element: "Imaginary",
      path: "Hunt",
      position: "on",
      bonds: ["Express Cohort", "Shield"],
      stats: { hp: 1050, atk: 620, def: 470, spd: 108 },
      note: "Position-locked. On-Field March 7th is the 1-cost Express Cohort follow-up attacker with a shield payoff.",
      slots: {
        on: {
          empowerment: "Master's Teachings: March 7th chooses the highest-ATK ally as Shifu at combat start. When Shifu attacks, March launches a follow-up for 60% ATK Imaginary DMG, and Shifu gains a Shield equal to 10% of March's DEF.",
          abilities: [
            { slot: "Basic ATK", name: "Frostbite Blade", text: "Deals 50% ATK Imaginary DMG to one enemy." },
            { slot: "Skill", name: "Winter's End", text: "Deals 110% ATK Imaginary DMG to one enemy and grants March a Shield equal to 15% of her DEF for 2 turns." },
            { slot: "Ultimate", name: "Glacial Cascade", text: "Deals 180% ATK Imaginary DMG to all enemies and delays them by 15%." },
            { slot: "Talent", name: "Shielded Heart", text: "March's follow-up DMG is increased by 25% while she has a Shield. At 3-star, Shifu also gains the same Shield." }
          ]
        }
      }
    },
    {
      id: "asta",
      name: "Asta",
      cost: 1,
      element: "Fire",
      path: "Harmony",
      position: "off",
      bonds: ["Cosmic Scholar", "DoT"],
      stats: { hp: 1080, atk: 575, def: 450, spd: 107 },
      note: "Position-locked. Off-Field Asta is the 1-cost team SPD/ATK buffer and the DoT bond's Fire bridge.",
      slots: {
        off: {
          empowerment: "Astral Ensemble: At combat start, all allies gain +10% ATK and +6 SPD for 3 turns. Each ally action grants 1 Spark; at 5 Sparks Asta follows up with a Burn on all enemies for 60% ATK Fire DMG.",
          abilities: [
            { slot: "Basic ATK", name: "Meteor Shower", text: "Deals 50% ATK Fire DMG to one enemy." },
            { slot: "Skill", name: "Meteor Storm", text: "Deals 80% ATK Fire DMG to all enemies and applies Burn for 2 turns." },
            { slot: "Ultimate", name: "Astral Illumination", text: "Grants all allies +20% ATK and +20 SPD for 2 turns." },
            { slot: "Talent", name: "Spark", text: "Each ally action grants 1 Spark (max 5). At 5 Sparks, Asta attacks all enemies for 60% ATK Fire DMG and applies Burn." }
          ]
        }
      }
    },
    {
      id: "sampo",
      name: "Sampo",
      cost: 1,
      element: "Wind",
      path: "Nihility",
      position: "off",
      bonds: ["Galactic Voyager", "DoT"],
      stats: { hp: 1000, atk: 610, def: 400, spd: 106 },
      note: "Position-locked. Off-Field Sampo is the 1-cost Wind Shear spreader and DoT economy piece.",
      slots: {
        off: {
          empowerment: "Business Partner: Sampo's Wind Shear can stack up to 5 times. When an enemy dies, its Wind Shear spreads to 2 other enemies and Sampo earns 1 Gold Coin, up to 3 Gold Coins per battle.",
          abilities: [
            { slot: "Basic ATK", name: "Cheap Shot", text: "Deals 50% ATK Wind DMG to one enemy with a 50% base chance to apply 1 stack of Wind Shear." },
            { slot: "Skill", name: "Windrider", text: "Deals 90% ATK Wind DMG to one enemy and applies 2 stacks of Wind Shear for 3 turns." },
            { slot: "Ultimate", name: "Aha's Gift", text: "Deals 140% ATK Wind DMG to all enemies, applies 3 stacks of Wind Shear, and detonates 1 stack on each enemy." },
            { slot: "Talent", name: "Wind Shear", text: "Sampo's DoT DMG is increased by 20%. Enemies with 3 or more Wind Shear stacks take +10% DoT DMG." }
          ]
        }
      }
    },
    {
      id: "qingque",
      name: "Qingque",
      cost: 1,
      element: "Quantum",
      path: "Erudition",
      position: "on",
      bonds: ["Xianzhou", "Skill Points"],
      stats: { hp: 1020, atk: 640, def: 390, spd: 104 },
      combat: {
        initials: "QQ",
        maxEnergy: 140,
        startEnergy: 50,
        basic: {
          name: "Flower Pick",
          multiplier: 0.5,
          targets: 1,
          energyGain: 20,
          spGain: 1,
          toughnessDamage: 20,
          discardTileFromLeast: true,
          enhanced: {
            name: "Cherry on Top!",
            multiplier: 3.0,
            adjacentMultiplier: 1.0,
            energyGain: 0,
            spGain: 0,
            toughnessDamage: 20
          }
        },
        skill: {
          name: "A Scoop of Moon",
          type: "tiles",
          energyGain: 30,
          spCost: 1,
          tilesGain: 2,
          maxTiles: 4,
          doesNotEndTurn: true,
          dmgStackPerUse: 0.15,
          dmgStackMax: 4
        },
        ultimate: {
          name: "A Quartet? Woo-hoo!",
          multiplier: 1.8,
          targets: "all",
          energyCost: 140,
          toughnessDamage: 20,
          tilesGain: 4,
          sameSuit: true
        },
        talent: { hiddenHandAtkPct: 0.3 },
        empowerment: { tempSp: 2 },
        hooks: {
          turnStart: function (ctx) {
            if (!ctx.self.alive || ctx.unit.side !== "player") {
              return;
            }
            if ((ctx.self.tileSuits || []).length < 4) {
              ctx.battle.drawTiles(ctx.self, 1);
            }
            if (ctx.unit.uid === ctx.self.uid && !ctx.self.hiddenHand) {
              var suits = ctx.self.tileSuits || [];
              var allSame = suits.length === 4 && suits.every(function (suit) {
                return suit === suits[0];
              });
              if (allSame) {
                ctx.self.hiddenHand = true;
                ctx.battle.clearTiles(ctx.self);
                ctx.battle.writeLog(ctx.self.name + " enters Hidden Hand.");
              }
            }
          }
        }
      },
      note: "Position-locked. On-Field Qingque is the 1-cost Skill Point gambler who can keep spending past Hidden Hand with temporary SP.",
      slots: {
        on: {
          empowerment: "Hidden Hand (Currency Wars): Qingque gains temporary Skill Points and can keep using her Skill past Hidden Hand.",
          abilities: [
            { slot: "Basic ATK", name: "Flower Pick", text: "Tosses 1 jade tile from the suit with the fewest tiles in hand and deals Quantum DMG equal to 50% of Qingque's ATK to one enemy." },
            { slot: "Enhanced Basic", name: "Cherry on Top!", text: "Deals Quantum DMG to one enemy and adjacent enemies. Cannot recover Skill Points. Used while in the Hidden Hand state." },
            { slot: "Skill", name: "A Scoop of Moon", text: "Immediately draws 2 jade tiles and increases Qingque's DMG until the end of the current turn, stacking up to 4 times. The turn does not end after this Skill is used." },
            { slot: "Ultimate", name: "A Quartet? Woo-hoo!", text: "Costs 140 Energy. Deals Quantum DMG to all enemies and obtains 4 jade tiles of the same suit." },
            { slot: "Talent", name: "Celestial Jade", text: "When an ally's turn starts, Qingque draws 1 tile from 3 suits and can hold up to 4 tiles. If she starts her turn with 4 tiles of the same suit, she consumes them to enter Hidden Hand: ATK increases and Flower Pick becomes Cherry on Top!. Hidden Hand ends after using Cherry on Top!." },
            { slot: "Technique", name: "Game Solitaire", text: "After using Technique, Qingque draws jade tiles when the battle starts." }
          ]
        }
      }
    },
    {
      id: "tingyun",
      name: "Tingyun",
      cost: 1,
      element: "Lightning",
      path: "Harmony",
      position: "off",
      bonds: ["Xianzhou", "Energy"],
      stats: { hp: 1050, atk: 580, def: 430, spd: 109 },
      note: "Position-locked. Off-Field Tingyun is the 1-cost Energy battery and the Xianzhou/Energy bridge unit.",
      slots: {
        off: {
          empowerment: "Benediction: Tingyun grants the highest-ATK ally Windflame, increasing ATK by 25% and restoring 20 Energy every 3 turns. When that ally uses their Ultimate, all allies restore 15 Energy.",
          abilities: [
            { slot: "Basic ATK", name: "Beneficent Plumage", text: "Deals 50% ATK Lightning DMG to one enemy." },
            { slot: "Skill", name: "Soothing Melody", text: "Grants an ally +25% ATK for 3 turns and restores 30 Energy." },
            { slot: "Ultimate", name: "Amidst the Rejoicing Clouds", text: "Grants an ally +30% DMG for 2 turns and restores 30 Energy." },
            { slot: "Talent", name: "Windflame", text: "When an ally uses their Ultimate, Tingyun restores 10 Energy to herself and the ally with the lowest Energy." }
          ]
        }
      }
    },
    {
      id: "blade",
      name: "Blade",
      cost: 1,
      element: "Wind",
      path: "Destruction",
      position: "on",
      bonds: ["Stellaron Hunters", "Bloodflame"],
      stats: { hp: 1320, atk: 630, def: 430, spd: 100 },
      note: "Position-locked. On-Field Blade is the 1-cost HP-consuming Bloodflame bruiser and Stellaron Hunters body.",
      slots: {
        on: {
          empowerment: "Death Wish: Blade consumes HP to build Charge (max 3). At 3 Charge his next attack becomes Enhanced, hitting all enemies and dealing damage based on the HP he has consumed. At 3-star, he survives one fatal hit per battle.",
          abilities: [
            { slot: "Basic ATK", name: "Shard Sword", text: "Deals 50% ATK Wind DMG to one enemy." },
            { slot: "Skill", name: "Hellscape", text: "Consumes 30% of Blade's current HP and deals 120% ATK Wind DMG to one enemy plus 60% to adjacent enemies." },
            { slot: "Ultimate", name: "Death Sentence", text: "Deals 200% ATK Wind DMG to one enemy and 100% ATK Wind DMG to adjacent enemies. Consumes 20% of current HP to increase DMG by 30%." },
            { slot: "Talent", name: "Bloodflame", text: "Each 1% of max HP Blade consumes grants +1% DMG (max 40%). When his HP drops below 50%, his next follow-up deals 80% ATK Wind DMG to all enemies." }
          ]
        }
      }
    },
    {
      id: "moze",
      name: "Moze",
      cost: 1,
      element: "Lightning",
      path: "Hunt",
      position: "on",
      bonds: ["Wolf Hunt", "Follow-Up ATK"],
      stats: { hp: 980, atk: 655, def: 380, spd: 110 },
      note: "Position-locked. On-Field Moze is the 1-cost Wolf Hunt executioner and Follow-Up ATK primer.",
      slots: {
        on: {
          empowerment: "Nightfall Prey: Moze marks one enemy as Prey. When an ally attacks Prey, Moze launches a follow-up for 70% ATK Lightning DMG. After 3 follow-ups, he immediately uses his Ultimate outside his turn.",
          abilities: [
            { slot: "Basic ATK", name: "Shadowless Blade", text: "Deals 50% ATK Lightning DMG to one enemy." },
            { slot: "Skill", name: "Dusk's Verdict", text: "Deals 110% ATK Lightning DMG to one enemy and marks it as Prey for 3 turns." },
            { slot: "Ultimate", name: "Death's Echo", text: "Deals 220% ATK Lightning DMG to Prey and grants Moze +30% CRIT DMG for 2 turns." },
            { slot: "Talent", name: "Hunter's Instinct", text: "Moze's follow-up DMG is increased by 20%. When Prey dies, the mark moves to the enemy with the highest HP." }
          ]
        }
      }
    },
    {
      id: "gallagher",
      name: "Gallagher",
      cost: 1,
      element: "Fire",
      path: "Abundance",
      position: "off",
      bonds: ["Break", "The Planet of Festivities", "Heal"],
      stats: { hp: 1250, atk: 565, def: 470, spd: 102 },
      note: "Position-locked. Off-Field Gallagher is the 1-cost Break/Heal sustain piece and Planet of Festivities enabler.",
      slots: {
        off: {
          empowerment: "Spirit Drinker: Gallagher's heals grant Besotted, increasing Break Effect by 10% for 2 turns. While an enemy is Weakness-Broken, his next heal is enhanced, hits all allies, and restores 5 Energy.",
          abilities: [
            { slot: "Basic ATK", name: "Firebrand", text: "Deals 50% ATK Fire DMG to one enemy." },
            { slot: "Skill", name: "Heartfelt Party", text: "Heals the lowest-HP ally for 130% ATK and cleanses 1 debuff." },
            { slot: "Ultimate", name: "Champagne Toast", text: "Deals 140% ATK Fire DMG to all enemies and applies Drunk, increasing Break DMG taken by 15% for 2 turns." },
            { slot: "Talent", name: "Tipsy", text: "When an ally attacks a Weakness-Broken enemy, Gallagher heals that ally for 30% ATK." }
          ]
        }
      }
    },
    {
      id: "kafka",
      name: "Kafka",
      cost: 2,
      element: "Lightning",
      path: "Nihility",
      position: "off",
      bonds: ["Stellaron Hunters", "DoT"],
      stats: { hp: 1080, atk: 620, def: 420, spd: 100 },
      combat: {
        role: "debuff",
        maxEnergy: 100,
        startEnergy: 50,
        basic: { name: "Midnight Tumult", multiplier: 0.5, targets: 1, energyGain: 20, spGain: 1, toughnessDamage: 20 },
        skill: {
          name: "Detonate",
          multiplier: 1.1,
          targets: 1,
          energyGain: 30,
          spCost: 1,
          toughnessDamage: 20,
          dot: { type: "Shock", multiplier: 0.7, turns: 2, element: "Lightning" }
        },
        ultimate: {
          name: "Twilight Trill",
          multiplier: 1.6,
          targets: "all",
          energyCost: 100,
          toughnessDamage: 20,
          dot: { type: "Shock", multiplier: 0.8, turns: 2, element: "Lightning" }
        },
        talent: { dotDmgPct: 0.25 },
        hooks: {
          turnStart: function (ctx) {
            if (ctx.unit.side !== "enemy" || !ctx.unit.alive || !ctx.self.alive) {
              return;
            }
            var shock = (ctx.unit.dots || []).filter(function (dot) {
              return dot.type === "Shock" && dot.sourceUid === ctx.self.uid;
            })[0];
            if (!shock) {
              return;
            }
            var others = ctx.battle.getLiving("enemy").filter(function (enemy) {
              return enemy.uid !== ctx.unit.uid;
            });
            if (!others.length) {
              return;
            }
            ctx.battle.applyDot(others[0], {
              type: "Shock",
              multiplier: shock.multiplier || 0.7,
              turns: 2,
              element: "Lightning"
            }, ctx.self);
          }
        }
      },
      note: "Position-locked. Off-Field Kafka is the DoT engine: her shocks spread and detonate for the DoT and Debuff schools.",
      slots: {
        off: {
          empowerment: "DoT Contract (Currency Wars): Kafka's Shock effects also count as a Debuff, and when a shocked enemy acts it spreads Shock to one adjacent enemy.",
          abilities: [
            { slot: "Basic ATK", name: "Midnight Tumult", text: "Deals 50% ATK Lightning DMG to one enemy." },
            { slot: "Skill", name: "Detonate", text: "Deals 110% ATK Lightning DMG to one enemy and applies Shock for 2 turns." },
            { slot: "Ultimate", name: "Twilight Trill", text: "Deals 160% ATK Lightning DMG to all enemies and applies Shock for 2 turns." },
            { slot: "Talent", name: "Gentle Words", text: "Kafka's DoT DMG is increased by 25%. Shock effects she applies can stack." }
          ]
        }
      }
    },
    {
      id: "ruanmei",
      name: "Ruan Mei",
      cost: 2,
      element: "Ice",
      path: "Harmony",
      position: "off",
      bonds: ["Break", "Cosmic Scholar"],
      stats: { hp: 1100, atk: 570, def: 470, spd: 104 },
      combat: {
        role: "buffer",
        maxEnergy: 120,
        startEnergy: 60,
        basic: { name: "Threading Fragrance", multiplier: 0.5, targets: 1, energyGain: 20, spGain: 1, toughnessDamage: 20 },
        skill: {
          name: "String Sings Slow Swirls",
          type: "buff",
          buff: { dmgPct: 0.15, breakEffect: 0.10, turns: 2 },
          energyGain: 30,
          spCost: 1
        },
        ultimate: {
          name: "Petals to Stream, Repose in Dream",
          type: "buff",
          buff: { dmgPct: 0.25, breakEffect: 0.15, turns: 2 },
          energyCost: 120
        },
        talent: { breakEffect: 0.2 },
        empowerment: { buffBreakEfficiency: 0.10, brokenExtraTurns: 1 }
      },
      note: "Position-locked. Off-Field Ruan Mei is the Break enabler who buffs DMG and Break Effect for the whole squad.",
      slots: {
        off: {
          empowerment: "Break Aria (Currency Wars): Ruan Mei's buffs also grant 10% Break Efficiency, and Weakness-Broken enemies stay Broken for one extra turn.",
          abilities: [
            { slot: "Basic ATK", name: "Threading Fragrance", text: "Deals 50% ATK Ice DMG to one enemy." },
            { slot: "Skill", name: "String Sings Slow Swirls", text: "All allies gain +15% DMG and +10% Break Effect for 2 turns." },
            { slot: "Ultimate", name: "Petals to Stream, Repose in Dream", text: "All allies gain +25% DMG and +15% Break Effect for 2 turns." },
            { slot: "Talent", name: "Somatotypical Helix", text: "Ruan Mei's Break Effect is increased by 20%; allies deal more Break DMG." }
          ]
        }
      }
    },
    {
      id: "aventurine",
      name: "Aventurine",
      cost: 2,
      element: "Imaginary",
      path: "Preservation",
      position: "on",
      bonds: ["IPC", "Follow-Up ATK", "Shield"],
      stats: { hp: 1300, atk: 590, def: 560, spd: 102 },
      combat: {
        role: "shield",
        maxEnergy: 120,
        startEnergy: 60,
        basic: { name: "Straight Bet", multiplier: 0.5, targets: 1, energyGain: 20, spGain: 1, toughnessDamage: 20 },
        skill: {
          name: "Cornerstone Deluxe",
          type: "shield",
          shieldDefPct: 0.20,
          energyGain: 30,
          spCost: 1
        },
        ultimate: {
          name: "Roulette Shark",
          multiplier: 1.8,
          targets: "all",
          energyCost: 120,
          toughnessDamage: 20,
          followUp: { multiplier: 0.8, targets: 1 }
        },
        talent: { allyAttacksToFollowUp: 3, followUpMultiplier: 0.6 },
        empowerment: { followUpShieldDefPct: 0.2, shieldedDmgReduction: 0.1 },
        hooks: {
          afterHit: function (ctx) {
            if (ctx.attacker.side !== "player" || ctx.attacker.uid === ctx.self.uid || !ctx.self.alive) {
              return;
            }
            ctx.self.allyAttackCount = (ctx.self.allyAttackCount || 0) + 1;
            var need = (ctx.self.kit.talent && ctx.self.kit.talent.allyAttacksToFollowUp) || 3;
            if (ctx.self.allyAttackCount < need) {
              return;
            }
            ctx.self.allyAttackCount = 0;
            var target = ctx.target && ctx.target.alive ? ctx.target : ctx.battle.getLiving("enemy")[0];
            if (!target) {
              return;
            }
            ctx.battle.queueFollowUp({
              source: ctx.self,
              target: target,
              multiplier: (ctx.self.kit.talent && ctx.self.kit.talent.followUpMultiplier) || 0.6,
              toughnessDamage: 10,
              allowExtra: false,
              log: ctx.self.name + " launches a follow-up attack."
            });
          },
          afterFollowUp: function (ctx) {
            if (!ctx.source || ctx.source.uid !== ctx.self.uid) {
              return;
            }
            var pct = (ctx.self.kit.empowerment && ctx.self.kit.empowerment.followUpShieldDefPct) || 0;
            if (!pct) {
              return;
            }
            var amount = Math.floor(ctx.battle.getDef(ctx.self) * pct);
            ctx.battle.getLiving("player").forEach(function (ally) {
              ctx.battle.addShield(ally, amount);
            });
            ctx.battle.writeLog(ctx.self.name + "'s follow-up shields the squad for " + amount + " each.");
          }
        }
      },
      note: "Position-locked. On-Field Aventurine is the 2-cost Shield/Follow-Up anchor and IPC body.",
      slots: {
        on: {
          empowerment: "All-In (Currency Wars): Aventurine's follow-up attacks grant the whole squad a Shield, and shielded allies take 10% less DMG.",
          abilities: [
            { slot: "Basic ATK", name: "Straight Bet", text: "Deals 50% ATK Imaginary DMG to one enemy." },
            { slot: "Skill", name: "Cornerstone Deluxe", text: "Grants the squad a Shield equal to 20% of Aventurine's DEF." },
            { slot: "Ultimate", name: "Roulette Shark", text: "Deals 180% ATK Imaginary DMG to all enemies and launches a follow-up." },
            { slot: "Talent", name: "Bingo!", text: "After 3 ally attacks, Aventurine launches a follow-up for 60% ATK Imaginary DMG." }
          ]
        }
      }
    },
    {
      id: "sparkle",
      name: "Sparkle",
      cost: 2,
      element: "Quantum",
      path: "Harmony",
      position: "off",
      bonds: ["The Planet of Festivities", "Skill Points", "Quantum Resonance"],
      stats: { hp: 1050, atk: 580, def: 450, spd: 106 },
      combat: {
        role: "buffer",
        maxEnergy: 110,
        startEnergy: 55,
        basic: { name: "Red Herring", multiplier: 0.5, targets: 1, energyGain: 20, spGain: 1, toughnessDamage: 20 },
        skill: {
          name: "Dreamdiver",
          type: "buff",
          buffTarget: "highestAtk",
          buff: { dmgPct: 0.20, critDmg: 0.20, turns: 2 },
          energyGain: 30,
          spCost: 1
        },
        ultimate: {
          name: "The Curtain Never Falls on Dreams",
          type: "buff",
          buff: { dmgPct: 0.25, critDmg: 0.25, spGain: 2, turns: 2 },
          energyCost: 110
        },
        talent: { spRefundChance: 0.25 },
        empowerment: { maxSpBonus: 2, spPrizeChance: 0.25 },
        hooks: {
          spSpent: function (ctx) {
            if (!ctx.self.alive || !ctx.unit || !ctx.unit.bonds) {
              return;
            }
            if (ctx.unit.bonds.indexOf("Skill Points") === -1) {
              return;
            }
            var chance = (ctx.self.kit.empowerment && ctx.self.kit.empowerment.spPrizeChance) || 0;
            if (ctx.battle.rng.next() >= chance) {
              return;
            }
            var prizes = ["dmg", "sp", "energy", "advance"];
            var prize = prizes[Math.floor(ctx.battle.rng.next() * prizes.length)];
            if (prize === "dmg") {
              ctx.unit.buffs.push({
                stat: "dmgPct",
                amount: 0.1,
                turns: 2,
                appliedOnAction: ctx.battle.actionCount
              });
              ctx.battle.writeLog(ctx.unit.name + " wins a prize: +10% DMG for 2 turns.");
            } else if (prize === "sp") {
              ctx.battle.sp = Math.min(ctx.battle.maxSp, ctx.battle.sp + 1);
              ctx.battle.writeLog(ctx.unit.name + " wins a prize: +1 Skill Point.");
            } else if (prize === "energy") {
              ctx.battle.gainEnergy(ctx.unit, 20);
              ctx.battle.writeLog(ctx.unit.name + " wins a prize: +20 Energy.");
            } else {
              ctx.unit.av = 0;
              ctx.battle.writeLog(ctx.unit.name + " wins a prize: action advanced by 100%.");
            }
          }
        }
      },
      note: "Position-locked. Off-Field Sparkle is the 2-cost Skill Point/Quantum support who can raise the squad's SP ceiling.",
      slots: {
        off: {
          empowerment: "Masked Fools (Currency Wars): Sparkle raises the team's max Skill Points by 2, and SP-bond allies draw a prize whenever they spend SP.",
          abilities: [
            { slot: "Basic ATK", name: "Red Herring", text: "Deals 50% ATK Quantum DMG to one enemy." },
            { slot: "Skill", name: "Dreamdiver", text: "Buffs the highest-ATK ally with +20% DMG and +20% CRIT DMG for 2 turns." },
            { slot: "Ultimate", name: "The Curtain Never Falls on Dreams", text: "Buffs all allies with +25% DMG and +25% CRIT DMG, and restores 2 Skill Points." },
            { slot: "Talent", name: "Unreliable Narrator", text: "Allies' Skill Point spending has a chance to be refunded." }
          ]
        }
      }
    },
    {
      id: "pela",
      name: "Pela",
      cost: 2,
      element: "Ice",
      path: "Nihility",
      position: "off",
      bonds: ["Belobog", "Debuff"],
      stats: { hp: 1020, atk: 585, def: 410, spd: 105 },
      combat: {
        role: "debuff",
        maxEnergy: 110,
        startEnergy: 55,
        basic: { name: "Frost Shot", multiplier: 0.5, targets: 1, energyGain: 20, spGain: 1, toughnessDamage: 20 },
        skill: {
          name: "Frostbite",
          multiplier: 0.9,
          targets: 1,
          energyGain: 30,
          spCost: 1,
          toughnessDamage: 20,
          dot: {
            type: "Exposed",
            noDamage: true,
            turns: 2,
            element: "Ice",
            debuff: { id: "exposed", name: "Exposed", kind: "debuff", turns: 2, defReduction: 0.2, dmgTakenPct: 0.1 }
          }
        },
        ultimate: {
          name: "Zone Suppression",
          multiplier: 1.5,
          targets: "all",
          energyCost: 110,
          toughnessDamage: 20,
          dot: {
            type: "Exposed",
            noDamage: true,
            turns: 2,
            element: "Ice",
            debuff: { id: "exposed", name: "Exposed", kind: "debuff", turns: 2, defReduction: 0.2, dmgTakenPct: 0.1 }
          }
        }
      },
      note: "Position-locked. Off-Field Pela is the 2-cost Debuff/Belobog bridge who strips enemy defenses.",
      slots: {
        off: {
          empowerment: "Tactical Strike (Currency Wars): Pela's Exposed debuff also reduces enemy DEF, and debuffed enemies take extra damage from all sources.",
          abilities: [
            { slot: "Basic ATK", name: "Frost Shot", text: "Deals 50% ATK Ice DMG to one enemy." },
            { slot: "Skill", name: "Frostbite", text: "Deals 90% ATK Ice DMG to one enemy and applies Exposed for 2 turns." },
            { slot: "Ultimate", name: "Zone Suppression", text: "Deals 150% ATK Ice DMG to all enemies and applies Exposed for 2 turns." },
            { slot: "Talent", name: "Data Bank", text: "Pela's debuffs increase the damage enemies take by 10%." }
          ]
        }
      }
    },
    {
      id: "danhengil",
      name: "Dan Heng • Imbibitor Lunae",
      cost: 2,
      element: "Imaginary",
      path: "Destruction",
      position: "on",
      bonds: ["Express Cohort", "Xianzhou", "Skill Points"],
      stats: { hp: 1150, atk: 650, def: 420, spd: 102 },
      combat: {
        initials: "DH",
        maxEnergy: 140,
        startEnergy: 70,
        resources: { squama: 0 },
        basic: {
          name: "Transcendence",
          multiplier: 0.5,
          targets: 1,
          energyGain: 20,
          spGain: 1,
          toughnessDamage: 20,
          enhanced: {
            name: "Fulgurant Leap",
            multiplier: 6.0,
            otherMultiplier: 2.16,
            energyGain: 0,
            spGain: 0,
            toughnessDamage: 20,
            resourceCost: { resource: "squama", amount: 4 }
          }
        },
        skill: {
          name: "Fulgurant Leap",
          multiplier: 1.0,
          targets: 1,
          energyGain: 30,
          spCost: 1,
          toughnessDamage: 20
        },
        ultimate: {
          name: "Azure's Sanctuary",
          multiplier: 1.8,
          targets: "all",
          energyCost: 140,
          toughnessDamage: 20
        },
        talent: {
          squamaMax: 4,
          squamaChance: 0.30,
          squamaOnSkill: 1,
          squamaOnUltimate: 1
        },
        hooks: {
          allyAction: function (ctx) {
            if (!ctx.self.alive || ctx.actor.uid !== ctx.self.uid) {
              return;
            }
            if (ctx.actionId !== "skill" && ctx.actionId !== "ultimate") {
              return;
            }
            var talent = ctx.self.kit.talent;
            var amount = ctx.actionId === "skill"
              ? (talent.squamaOnSkill || 0) : (talent.squamaOnUltimate || 0);
            if (!amount) {
              return;
            }
            var max = talent.squamaMax || 4;
            ctx.self.resources.squama = Math.min(max, (ctx.self.resources.squama || 0) + amount);
            ctx.battle.writeLog(ctx.self.name + " gains " + amount + " Squama Sacrosancta (" +
              ctx.self.resources.squama + "/" + max + ").");
          },
          spSpent: function (ctx) {
            if (!ctx.self.alive || !ctx.unit || ctx.unit.uid === ctx.self.uid) {
              return;
            }
            var talent = ctx.self.kit.talent;
            if (ctx.battle.rng.next() >= (talent.squamaChance || 0)) {
              return;
            }
            var max = talent.squamaMax || 4;
            if ((ctx.self.resources.squama || 0) >= max) {
              return;
            }
            ctx.self.resources.squama += 1;
            ctx.battle.writeLog(ctx.unit.name + "'s Skill Point spend grants " + ctx.self.name +
              " 1 Squama Sacrosancta (" + ctx.self.resources.squama + "/" + max + ").");
          }
        }
      },
      note: "Position-locked. On-Field Dan Heng • Imbibitor Lunae is the 2-cost Skill Point carry. The kit is a remake template based on the Zero-Sum Game wiki; exact SP sequencing and the 4.6 talent additions still need verification.",
      slots: {
        on: {
          empowerment: "Dragon's Reverse Scale (Currency Wars): allies' Skill Point spending can grant Squama Sacrosancta (max 4). At 4 stacks, his next Basic ATK becomes Fulgurant Leap, hitting the main target and all other enemies.",
          abilities: [
            { slot: "Basic ATK", name: "Transcendence", text: "Deals 50% ATK Imaginary DMG to one enemy." },
            { slot: "Enhanced Basic", name: "Fulgurant Leap", text: "Consumes 4 Squama Sacrosancta to deal 600% ATK Imaginary DMG to the target and 216% ATK to all other enemies." },
            { slot: "Skill", name: "Fulgurant Leap", text: "Deals 100% ATK Imaginary DMG to one enemy and gains 1 Squama Sacrosancta." },
            { slot: "Ultimate", name: "Azure's Sanctuary", text: "Deals 180% ATK Imaginary DMG to all enemies and gains 1 Squama Sacrosancta." },
            { slot: "Talent", name: "Righteous Heart", text: "When another ally spends a Skill Point, 30% chance to gain 1 Squama Sacrosancta (max 4)." }
          ]
        }
      }
    },
    {
      id: "lingsha",
      name: "Lingsha",
      cost: 2,
      element: "Fire",
      path: "Abundance",
      position: "on",
      bonds: ["Wolf Hunt", "Break", "Heal"],
      stats: { hp: 1220, atk: 610, def: 460, spd: 103 },
      combat: {
        initials: "LI",
        role: "healer",
        maxEnergy: 110,
        startEnergy: 55,
        basic: {
          name: "Cloudfencer Art: Mistshred",
          multiplier: 0.5,
          targets: 1,
          energyGain: 20,
          spGain: 1,
          toughnessDamage: 20
        },
        skill: {
          name: "Cloudfencer Art: Smokescreen",
          multiplier: 0.8,
          targets: "all",
          energyGain: 30,
          spCost: 1,
          toughnessDamage: 20,
          healPct: 0.14,
          healFlat: 420
        },
        ultimate: {
          name: "Cloudfencer Art: Nought",
          multiplier: 1.5,
          targets: "all",
          energyCost: 110,
          toughnessDamage: 20,
          healPct: 0.12,
          healFlat: 360
        },
        puppet: {
          name: "Fuyuan",
          initials: "FY",
          element: "Fire",
          maxCount: 3,
          speed: [150, 200, 300, 400],
          actions: [2, 3, 4, 4],
          teamDmgPct: [0.05, 0.06, 0.07, 0.08],
          teamDmgReductionPct: [0.05, 0.06, 0.07, 0.08],
          emergencyMaxByStar: [1, 1, 2, 2],
          emergencyUses: 2,
          action: {
            name: "Fuyuan's Blessing",
            aoeMultiplier: [0.87, 1.09, 1.57, 2.45],
            extraMultiplier: [0.87, 1.09, 1.57, 2.45],
            healPct: [0.216, 0.324, 0.432, 0.432],
            healFlat: [319, 479, 639, 798],
            cleanse: 2,
            toughnessDamage: 10,
            energyGain: 10
          }
        },
        hooks: {
          allyAction: function (ctx) {
            if (!ctx.self.alive || ctx.actor.uid !== ctx.self.uid) {
              return;
            }
            if (ctx.actionId === "skill") {
              ctx.battle.summonPuppet(ctx.self, true);
            } else if (ctx.actionId === "ultimate") {
              ctx.battle.summonPuppet(ctx.self, false);
            }
          },
          turnStart: function (ctx) {
            if (ctx.unit.uid === ctx.self.uid) {
              ctx.self.puppetEmergencyUses = 0;
            }
          },
          playerDamaged: function (ctx) {
            if (!ctx.self.alive) {
              return;
            }
            var self = ctx.self;
            var threshold = (self.kit.puppet && self.kit.puppet.emergencyThreshold) || 0.5;
            var low = ctx.battle.getLiving("player").some(function (ally) {
              return ally.position === "on" && ally.hp / ally.maxHp < threshold;
            });
            if (!low) {
              return;
            }
            var maxUses = (self.kit.puppet && self.kit.puppet.emergencyUses) || 2;
            if ((self.puppetEmergencyUses || 0) >= maxUses) {
              return;
            }
            var puppets = ctx.battle.puppets.filter(function (puppet) {
              return puppet.alive && puppet.ownerUid === self.uid && puppet.actionsRemaining > 0;
            });
            if (!puppets.length) {
              return;
            }
            var maxByStar = (self.kit.puppet && self.kit.puppet.emergencyMaxByStar) || [1];
            var maxCount = maxByStar[Math.max(0, Math.min(maxByStar.length - 1, (self.star || 1) - 1))] || 1;
            self.puppetEmergencyUses = (self.puppetEmergencyUses || 0) + 1;
            puppets.slice(0, maxCount).forEach(function (puppet) {
              ctx.battle.performPuppetAction(puppet);
            });
          }
        }
      },
      note: "Position-locked. On-Field Lingsha is the 2-cost Heal/Break sustain who deploys Fuyuan as extra actions. Fuyuan are not memosprites and have no HP or stats of their own. Basic/Skill/Ultimate values are remake placeholders; the Fuyuan numbers follow the Zero-Sum Game biligame page.",
      slots: {
        on: {
          empowerment: "Fuyuan Banner (Currency Wars): Fuyuan are extra actions, not memosprites. They have no HP or stats of their own and scale from Lingsha's ATK. Skill and Ultimate summon Fuyuan; each living Fuyuan raises the squad's DMG and DMG reduction.",
          abilities: [
            { slot: "Basic ATK", name: "Cloudfencer Art: Mistshred", text: "Deals 50% ATK Fire DMG to one enemy." },
            { slot: "Skill", name: "Cloudfencer Art: Smokescreen", text: "Deals 80% ATK Fire DMG to all enemies, heals all allies for 14% ATK + 420, and summons 1 Fuyuan. At 3 Fuyuan, refreshes the Fuyuan with the fewest actions." },
            { slot: "Ultimate", name: "Cloudfencer Art: Nought", text: "Deals 150% ATK Fire DMG to all enemies, heals all allies for 12% ATK + 360, and summons 1 Fuyuan." },
            { slot: "Talent", name: "Fuyuan's Blessing", text: "Fuyuan start with 150/200/300/400 SPD and 2/3/4/4 actions; each grants +5/6/7/8% DMG and +5/6/7/8% DMG reduction. Fuyuan act for 87/109/157/245% ATK Fire DMG to all enemies plus the same to a random target (Fire-weak, unbroken targets first), cleanse up to 2 debuffs, heal all allies for 21.6/32.4/43.2/43.2% ATK + 319/479/639/798, and restore 10 Energy. When an enemy attacks and any On-Field ally is below 50% HP, up to 1/1/2/2 Fuyuan immediately act; up to twice per turn." }
          ]
        }
      }
    },
    {
      id: "argenti",
      name: "Argenti",
      cost: 2,
      element: "Physical",
      path: "Erudition",
      position: "both",
      bonds: ["Galactic Voyager", "AoE ATK"],
      stats: { hp: 1200, atk: 620, def: 440, spd: 104 },
      combat: {
        on: {
          initials: "AR",
          maxEnergy: 180,
          startEnergy: 90,
          basic: {
            name: "Spear of the Beauty",
            multiplier: 0.5,
            targets: 1,
            energyGain: 20,
            spGain: 1,
            toughnessDamage: 20
          },
          skill: {
            name: "Heritage of the Baroque",
            multiplier: 1.0,
            targets: "all",
            energyGain: 30,
            spCost: 1,
            toughnessDamage: 20
          },
          ultimate: {
            name: "Reside in the Garden, Bestow All Beauty",
            energyCost: 90,
            targets: "all",
            multiplier: 1.44,
            perEnemyMultiplier: 0.22,
            toughnessDamage: 20,
            enhanced: {
              name: "Reside in 'My' Garden, Grant Supreme Merit",
              energyCost: 180,
              targets: "all",
              multiplier: 2.52,
              perEnemyMultiplier: 0,
              toughnessDamage: 20,
              extraHits: [
                { count: 6, multiplier: 0.85, target: "random" },
                { count: 6, multiplier: 0.85, target: "highestHp" }
              ]
            }
          },
          talent: {
            upliftMax: 10,
            upliftCritRate: 0.021,
            upliftAtkPctByStar: [0.042, 0.063, 0.085, 0.106],
            energyOnHit: 3
          },
          hooks: {
            afterHit: function (ctx) {
              if (!ctx.self.alive || ctx.attacker.uid !== ctx.self.uid) {
                return;
              }
              var talent = ctx.self.kit.talent;
              ctx.battle.gainEnergy(ctx.self, talent.energyOnHit || 3);
              var atkValues = talent.upliftAtkPctByStar || [0.042];
              var atkIndex = Math.max(0, Math.min(atkValues.length - 1, (ctx.self.star || 1) - 1));
              var atkPct = atkValues[atkIndex];
              var critRate = talent.upliftCritRate || 0.021;
              var max = talent.upliftMax || 10;
              ctx.battle.getLiving("player").forEach(function (ally) {
                ctx.battle.applyStatus(ally, {
                  id: "uplift",
                  name: "Uplift",
                  kind: "buff",
                  stacks: 1,
                  maxStacks: max,
                  turns: null,
                  sourceUid: ctx.self.uid,
                  data: { critRate: critRate, atkPct: atkPct }
                });
              });
            }
          }
        },
        off: {
          initials: "AR",
          role: "attacker",
          maxEnergy: 180,
          startEnergy: 90,
          autoOffField: true,
          offFieldSpeedByStar: [2.0, 2.5, 3.0, 3.5],
          basic: {
            name: "Spear of the Beauty",
            multiplier: 0.5,
            targets: 1,
            energyGain: 20,
            spGain: 1,
            toughnessDamage: 20
          },
          skill: {
            name: "Justice, Blooms Here",
            multiplier: 1.2,
            targets: "all",
            energyGain: 30,
            spCost: 0,
            toughnessDamage: 20
          },
          ultimate: {
            name: "Reside in the Garden, Bestow All Beauty",
            energyCost: 90,
            targets: "all",
            multiplier: 1.2,
            toughnessDamage: 20,
            enhanced: {
              name: "Reside in 'My' Garden, Grant Supreme Merit",
              energyCost: 90,
              luckyRateScale: [0.6, 0.8, 1.0, 1.0],
              targets: "all",
              multiplier: 1.2,
              toughnessDamage: 20,
              extraHits: [
                { count: 5, multiplier: 1.0, target: "random" }
              ]
            }
          },
          talent: {
            upliftMax: 10,
            upliftCritRate: 0.025,
            upliftAtkPctByStar: [0.05, 0.075, 0.10, 0.125],
            energyOnHit: 3
          },
          hooks: {
            battleStart: function (ctx) {
              if (ctx.self.position === "off") {
                ctx.battle.gainEnergy(ctx.self, 5);
              }
            },
            afterHit: function (ctx) {
              if (!ctx.self.alive || ctx.attacker.uid !== ctx.self.uid) {
                return;
              }
              var talent = ctx.self.kit.talent;
              ctx.battle.gainEnergy(ctx.self, talent.energyOnHit || 3);
              var atkValues = talent.upliftAtkPctByStar || [0.05];
              var atkIndex = Math.max(0, Math.min(atkValues.length - 1, (ctx.self.star || 1) - 1));
              var atkPct = atkValues[atkIndex];
              var critRate = talent.upliftCritRate || 0.025;
              var max = talent.upliftMax || 10;
              ctx.battle.getLiving("player").forEach(function (ally) {
                ctx.battle.applyStatus(ally, {
                  id: "uplift",
                  name: "Uplift",
                  kind: "buff",
                  stacks: 1,
                  maxStacks: max,
                  turns: null,
                  sourceUid: ctx.self.uid,
                  data: { critRate: critRate, atkPct: atkPct }
                });
              });
            }
          }
        }
      },
      note: "Both positions. Argenti's on-field kit uses two Ultimate tiers; his off-field kit acts automatically and has a Lucky Strike Rate chance to upgrade its Ultimate. The kit follows the biligame Zero-Sum Game page; Basic/Skill and star-scaled multipliers are remake placeholders.",
      slots: {
        on: {
          empowerment: "Shared Beauty: Basic, Skill and Ultimate hits grant the whole squad 1 Uplift stack (CRIT Rate +2.1%, ATK +4.2% per stack, max 10) and restore 3 Energy per enemy hit. At 180 Energy, Ultimate becomes Reside in 'My' Garden, Grant Supreme Merit.",
          abilities: [
            { slot: "Basic ATK", name: "Spear of the Beauty", text: "Deals 50% ATK Physical DMG to one enemy." },
            { slot: "Skill", name: "Heritage of the Baroque", text: "Deals 100% ATK Physical DMG to all enemies." },
            { slot: "Ultimate", name: "Reside in the Garden, Bestow All Beauty", text: "Costs 90 Energy. Deals 144% ATK Physical DMG to all enemies; the multiplier increases by 22% for each attackable enemy on the field." },
            { slot: "Ultimate", name: "Reside in 'My' Garden, Grant Supreme Merit", text: "Costs 180 Energy. Deals 252% ATK Physical DMG to all enemies, then 6 hits of 85% ATK to random enemies and 6 hits of 85% ATK to the highest-HP enemy." },
            { slot: "Talent", name: "Sublime Object", text: "Each enemy hit by Basic, Skill or Ultimate restores 3 Energy and grants the squad 1 Uplift stack (CRIT Rate +2.1%, ATK +4.2%/6.3%/8.5%/10.6%, max 10 stacks)." }
          ]
        },
        off: {
          empowerment: "Shared Beauty: Acts automatically, using Justice, Blooms Here and casting an Ultimate at 90 Energy. The Ultimate has a Lucky Strike Rate ×60/80/100/100% chance to become Reside in 'My' Garden, Grant Supreme Merit. Hits grant Uplift (CRIT Rate +2.5%, ATK +5.0%/7.5%/10.0%/12.5%, max 10 stacks) and restore 3 Energy; entering battle restores 5 Energy.",
          abilities: [
            { slot: "Skill", name: "Justice, Blooms Here", text: "Acts at 200%/250%/300%/350% SPD. Deals 120% ATK Physical DMG to all enemies." },
            { slot: "Ultimate", name: "Reside in the Garden, Bestow All Beauty", text: "At 90 Energy, deals 120% ATK Physical DMG to all enemies." },
            { slot: "Ultimate", name: "Reside in 'My' Garden, Grant Supreme Merit", text: "Lucky Strike Rate ×60/80/100/100% chance to replace the base Ultimate. Deals 120% ATK Physical DMG to all enemies plus 5 hits of 100% ATK to random enemies." },
            { slot: "Talent", name: "Sublime Object", text: "Each enemy hit by Skill or Ultimate restores 3 Energy and grants the squad 1 Uplift stack (CRIT Rate +2.5%, ATK +5.0%/7.5%/10.0%/12.5%, max 10 stacks). On enemy entry, restores 5 Energy." }
          ]
        }
      }
    },
    {
      id: "hyacine",
      name: "Hyacine",
      cost: 2,
      element: "Wind",
      path: "Remembrance",
      position: "on",
      bonds: ["Day Demigod", "Heal", "Bloodflame"],
      stats: { hp: 1250, atk: 590, def: 460, spd: 100 },
      combat: {
        initials: "HY",
        role: "healer",
        maxEnergy: 140,
        startEnergy: 70,
        basic: {
          name: "Aid to the Weary",
          multiplier: 0.5,
          targets: 1,
          energyGain: 20,
          spGain: 1,
          toughnessDamage: 20
        },
        skill: {
          name: "Love Over the Rainbow",
          type: "heal",
          healMaxHpPct: 0.08,
          healMaxHpFlat: 160,
          healSummonMaxHpPct: 0.10,
          healSummonMaxHpFlat: 200,
          summonCompanion: true,
          energyGain: 30,
          spCost: 1
        },
        ultimate: {
          name: "We Who Fly Into Twilight",
          type: "heal",
          energyCost: 140,
          healMaxHpPct: 0.12,
          healMaxHpFlat: 240,
          summonAction: true
        },
        talent: {
          summonHpPct: 0.5,
          summonHpFlat: 0,
          summonSpdPct: 0.8,
          goldenHealingPctByStar: [0.25, 0.29, 0.35, 0.39]
        },
        summon: {
          name: "Little Ica",
          initials: "IC",
          id: "little_ica",
          skillName: "O Sky, Heed My Plea",
          multiplier: 0.5,
          targets: "all",
          toughnessDamage: 10,
          energyGain: 10,
          damageFromHealingPct: 1.0,
          clearHealingTallyPct: 0.12,
          adjacentMultiplier: 0
        }
      },
      note: "Position-locked. On-Field Hyacine is the 2-cost Remembrance healer whose memosprite Little Ica converts recorded healing into Wind damage. Ica has her own HP, SPD and turn, is targetable, and must not be modeled as a statless extra action. Basic/Skill/Ultimate and stat values are remake placeholders.",
      slots: {
        on: {
          empowerment: "Skyborne Ica: Little Ica records the squad's healing and turns it into damaging Wind attacks. After Ica acts, she clears 12% of the recorded healing tally.",
          abilities: [
            { slot: "Basic ATK", name: "Aid to the Weary", text: "Deals 50% ATK Wind DMG to one enemy." },
            { slot: "Skill", name: "Love Over the Rainbow", text: "Heals all allies for 8% of Hyacine's max HP + 160, heals Little Ica for 10% of Hyacine's max HP + 200, and summons Little Ica." },
            { slot: "Ultimate", name: "We Who Fly Into Twilight", text: "Heals all allies for 12% of Hyacine's max HP + 240, then makes Little Ica immediately use her Memosprite Skill." },
            { slot: "Talent", name: "O Sky, Heed My Plea", text: "Little Ica has 50% of Hyacine's max HP and 80% of her SPD. When Ica acts, she deals Wind DMG to all enemies equal to 50% ATK plus 100% of the recorded healing tally, then clears 12% of the tally." },
            { slot: "Memosprite", name: "Little Ica", text: "A full memosprite with her own HP, SPD and turn. She is targetable and can receive memosprite-only buffs." }
          ]
        }
      }
    },
    {
      id: "evanescia",
      name: "Evanescia",
      cost: 2,
      element: "Physical",
      path: "Elation",
      position: "both",
      bonds: ["Galactic Voyager", "Elation"],
      deferred: true,
      stats: { hp: 1047, atk: 737, def: 460, spd: 104 },
      combat: undefined,
      _deferredCombat: {
        initials: "EV",
        role: "attacker",
        autoOffField: true,
        maxEnergy: 240,
        startEnergy: 120,
        basic: {
          name: "Syllabus: Pop Quiz",
          multiplier: 0.5,
          targets: 1,
          energyGain: 20,
          spGain: 1,
          toughnessDamage: 10,
          punchlineGain: 10
        },
        skill: {
          name: "Discipline: Final Verdict",
          multiplier: 3.0,
          adjacentMultiplier: 1.5,
          targets: 1,
          energyGain: 30,
          spCost: 1,
          offFieldSpCost: 0,
          toughnessDamage: 20,
          adjacentToughnessDamage: 10,
          punchlineGain: 10,
          elationExtraHitByStar: [0.16, 0.20, 0.288, 0.448]
        },
        ultimate: {
          name: "Swordsong: Absolution Denied",
          energyCost: 240,
          targets: "all",
          multiplier: 1.6,
          toughnessDamage: 20,
          extraHits: [
            { count: 7, multiplier: 1.2, target: "random", toughnessDamage: 5 }
          ]
        },
        elationSkill: {
          name: "Scarlet: Elation or Execution",
          multiplierByStar: [1.4, 1.75, 2.52, 3.92],
          targets: "all",
          toughnessDamage: 20,
          certifiedBangerGain: 5,
          punchlineBonusPct: 0.5,
          punchlineCap: 240
        },
        talent: {
          elationFromCritDmgPct: 0.20,
          masterFoxMultiplier: 0.25,
          masterFoxVulnerabilityPct: 0.12,
          masterFoxVulnerabilityTurns: 3,
          masterFoxEnergyByStar: [10, 20, 30, 40],
          ultimateDmgAmpPct: 0.02,
          ultimateDmgAmpMax: 20
        },
        hooks: {
          energyGained: function (ctx) {
            var self = ctx.self;
            if (!self.alive || !ctx.unit || ctx.unit.uid !== self.uid || self.energyLoopGuard) {
              return;
            }
            var gain = Math.min(100, ctx.amount || 0);
            if (gain > 0) {
              ctx.battle.gainCertifiedBanger(self, gain, 2, self);
            }
          },
          certifiedBangerGained: function (ctx) {
            var self = ctx.self;
            if (!self.alive || !ctx.unit) {
              return;
            }
            if (ctx.unit.uid === self.uid) {
              if (self.energyLoopGuard) {
                return;
              }
              var gain = Math.min(100, ctx.amount || 0);
              if (gain > 0) {
                self.energyLoopGuard = true;
                ctx.battle.gainEnergy(self, gain);
                self.energyLoopGuard = false;
              }
              return;
            }
            if (self.position === "off") {
              var copy = Math.min(100, ctx.amount || 0);
              if (copy > 0) {
                ctx.battle.gainCertifiedBanger(self, copy, 2, self);
              }
            }
          },
          allyAction: function (ctx) {
            var self = ctx.self;
            if (!self.alive || !ctx.actor || ctx.actor.uid !== self.uid || ctx.actionId !== "skill") {
              return;
            }
            if (!ctx.battle.hasStatus(self, "certified_banger")) {
              return;
            }
            var target = ctx.target && ctx.target.alive ? ctx.target : ctx.battle.getLiving("enemy")[0];
            if (!target) {
              return;
            }
            var values = self.kit.skill.elationExtraHitByStar || [0.16];
            var index = Math.max(0, Math.min(values.length - 1, (self.star || 1) - 1));
            var multiplier = values[index] * (1 + ctx.battle.getElation(self));
            ctx.battle.writeLog(self.name + " triggers an additional Physical Elation hit.");
            ctx.battle.hitEnemy(self, target, multiplier, 0, false);
          },
          afterUltimate: function (ctx) {
            var self = ctx.self;
            if (!self.alive || ctx.unit.uid !== self.uid) {
              return;
            }
            var battle = ctx.battle;
            var talent = self.kit.talent || {};
            battle.applyStatus(self, {
              id: "petal_rain",
              name: "Petal Rain",
              kind: "buff",
              stacks: 1,
              maxStacks: talent.ultimateDmgAmpMax || 20,
              turns: null,
              data: { dmgPct: talent.ultimateDmgAmpPct || 0.02 }
            });

            var enemies = battle.getLiving("enemy");
            if (enemies.length) {
              battle.writeLog(self.name + " triggers Master Fox.");
              var foxMultiplier = (talent.masterFoxMultiplier || 0.25) *
                (1 + battle.getElation(self));
              enemies.forEach(function (enemy) {
                battle.hitEnemy(self, enemy, foxMultiplier, 10, false);
                if (enemy.alive) {
                  battle.applyStatus(enemy, {
                    id: "fox_marked",
                    name: "Fox-Marked",
                    kind: "debuff",
                    turns: talent.masterFoxVulnerabilityTurns || 3,
                    sourceUid: self.uid,
                    data: { dmgTakenPct: talent.masterFoxVulnerabilityPct || 0.12 }
                  });
                }
              });
            }

            var energyValues = talent.masterFoxEnergyByStar || [10];
            var energyIndex = Math.max(0, Math.min(energyValues.length - 1, (self.star || 1) - 1));
            battle.gainEnergy(self, energyValues[energyIndex]);
            if (self.kit.elationSkill) {
              battle.performElationSkill(self);
            }
          }
        }
      },
      note: "Deferred: Elation/Aha implementation. The authored Elation kit is cut out until the Aha pass; this entry currently uses the generic slice profile.",
      slots: {
        on: {
          empowerment: "Petal Rain (Master Fox): Each Ultimate triggers Master Fox, which deals 25% ATK Physical Elation DMG to all enemies, applies Fox-Marked (+12% DMG taken for 3 turns), restores 10/20/30/40 Energy, then triggers Elation Skill. Each Ultimate also permanently grants +2% DMG (max 20 stacks).",
          abilities: [
            { slot: "Basic ATK", name: "Syllabus: Pop Quiz", text: "Deals 50% ATK Physical DMG to one enemy and gains 10 shared Punchline." },
            { slot: "Skill", name: "Discipline: Final Verdict", text: "Deals 300% ATK Physical DMG to one enemy and 150% ATK to adjacent enemies, and gains 10 shared Punchline. While Evanescia holds Certified Banger, she deals an additional Physical Elation hit equal to 16%/20.0%/28.8%/44.8% of her ATK to the target." },
            { slot: "Ultimate", name: "Swordsong: Absolution Denied", text: "Costs 240 Energy. Deals 160% ATK Physical DMG to all enemies, then 7 hits of 120% ATK to random enemies. Triggers Master Fox, then Elation Skill." },
            { slot: "Elation Skill", name: "Scarlet: Elation or Execution", text: "Deals 140%/175%/252%/392% ATK Physical Elation DMG to all enemies, gains 5 Certified Banger, and scales with shared Punchline (up to +50% at 240 Punchline)." },
            { slot: "Talent", name: "Youth: Halcyon Evermore", text: "Gains Elation equal to 20% of her CRIT DMG. When she gains Energy, she gains an equal amount of Certified Banger; when she gains Certified Banger, she gains an equal amount of Energy. Each conversion caps at 100 points per instance. Her Ultimate triggers Master Fox (25% ATK Physical Elation DMG to all enemies, 12% Vulnerability for 3 turns, and 10/20/30/40 Energy) and then an Elation Skill." }
          ]
        },
        off: {
          empowerment: "Off-Field: When an ally gains Certified Banger, Evanescia copies up to 100 of it and gains equal Energy. Using an Ultimate permanently increases DMG Amplification. She acts automatically using Discipline: Final Verdict and her Ultimate.",
          abilities: [
            { slot: "Skill", name: "Discipline: Final Verdict", text: "Acts automatically at off-field speed. Deals 300% ATK Physical DMG to one enemy and 150% ATK to adjacent enemies, and gains 10 shared Punchline. While holding Certified Banger, triggers an additional Physical Elation hit equal to 16%/20.0%/28.8%/44.8% of her ATK." },
            { slot: "Ultimate", name: "Swordsong: Absolution Denied", text: "Costs 240 Energy. Deals 160% ATK Physical DMG to all enemies, then 7 hits of 120% ATK to random enemies. Triggers Master Fox, Elation Skill and a permanent +2% DMG stack (max 20)." },
            { slot: "Elation Skill", name: "Scarlet: Elation or Execution", text: "Deals 140%/175%/252%/392% ATK Physical Elation DMG to all enemies, gains 5 Certified Banger, and scales with shared Punchline." },
            { slot: "Talent", name: "Youth: Halcyon Evermore", text: "Gains Elation equal to 20% of her CRIT DMG. Energy and Certified Banger convert into each other up to 100 points per instance. While off-field, when an ally gains Certified Banger she copies up to 100 of it and gains equal Energy." }
          ]
        }
      }
    },
    {
      id: "mortenaxblade",
      name: "Mortenax Blade",
      cost: 2,
      element: "Fire",
      path: "Nihility",
      position: "off",
      bonds: ["Stellaron Hunters", "Bloodflame", "Debuff"],
      stats: { hp: 1350, atk: 600, def: 450, spd: 100 },
      combat: {
        initials: "MB",
        role: "attacker",
        autoOffField: true,
        autoOffFieldUltimate: false,
        maxEnergy: 80,
        startEnergy: 0,
        basic: {
          name: "A Tempered Blade Severs Souls",
          multiplier: 0.5,
          targets: 1,
          energyGain: 20,
          spGain: 1,
          toughnessDamage: 10
        },
        skill: {
          name: "A Rain of Blades Seals Fate",
          multiplier: 0.72,
          targets: "all",
          maxHpDamagePct: 0.72,
          hpCostPct: 0.15,
          energyGain: 20,
          spCost: 0,
          offFieldSpCost: 0,
          toughnessDamage: 20,
          requireHpAbove: 1
        },
        ultimate: {
          name: "Fornax Ex Corpore",
          energyCost: 80,
          type: "zone"
        },
        zone: {
          name: "Zone",
          turns: 3,
          teamDmgPctByStar: [0.40, 0.50, 0.60, 0.70],
          ultimateDmgPctByStar: [0.60, 0.75, 0.90, 1.05],
          selfDmgPctByStar: [0.60, 0.75, 0.90, 1.05],
          balefireDefReduction: 0.20,
          balefireDmgTakenPct: 0.30,
          balefireTurns: 4
        },
        talent: {
          chargeThreshold: 9,
          chargePerAttack: 1,
          followUpEnergy: 25
        },
        hooks: {
          battleStart: function (ctx) {
            ctx.battle.deployZone(ctx.self);
            ctx.self.bladeCharge = 0;
          },
          allyAction: function (ctx) {
            var self = ctx.self;
            if (!self.alive || !ctx.actor || ctx.actor.side !== "player" ||
                ctx.actor.uid === self.uid) {
              return;
            }
            if (!ctx.battle.hasStatus(self, "blade_zone")) {
              return;
            }
            if (["basic", "skill", "ultimate"].indexOf(ctx.actionId) === -1) {
              return;
            }
            var zone = self.kit.zone || {};
            if (ctx.target && ctx.target.alive) {
              ctx.battle.applyStatus(ctx.target, {
                id: "balefire_bind",
                name: "Balefire Bind",
                kind: "debuff",
                turns: zone.balefireTurns || 4,
                sourceUid: self.uid,
                data: {
                  defReduction: zone.balefireDefReduction || 0.20,
                  dmgTakenPct: zone.balefireDmgTakenPct || 0.30
                }
              });
            }
            var talent = self.kit.talent || {};
            self.bladeCharge = (self.bladeCharge || 0) + (talent.chargePerAttack || 1);
            if (self.bladeCharge >= (talent.chargeThreshold || 9)) {
              self.bladeCharge = 0;
              var target = ctx.battle.getLiving("enemy")[0];
              if (target) {
                ctx.battle.writeLog(self.name + " uses an extra Skill as a Follow-Up ATK.");
                ctx.battle.useSkill(self, target);
                ctx.battle.gainEnergy(self, talent.followUpEnergy || 25);
              }
            }
          }
        }
      },
      note: "Position-locked off-field. The live 4.6 kit includes pre-battle temporary equipment; that dependency is deferred (see docs/design-notes.md) and this kit works without it. Zone, Balefire Bind, max-HP Skill and Charge follow-ups are implemented; values and durations are remake placeholders.",
      slots: {
        off: {
          empowerment: "Zone: At battle start Mortenax Blade uses Fornax Ex Corpore to deploy the Zone and apply Balefire Bind to all enemies. While the Zone is active, squad DMG is increased by 40%/50%/60%/70%, ally Ultimate DMG by 60%/75%/90%/105%, and Mortenax Blade's DMG by an additional 60%/75%/90%/105%. Temporary pre-battle equipment is not yet modelled.",
          abilities: [
            { slot: "Basic ATK", name: "A Tempered Blade Severs Souls", text: "Deals 50% ATK Fire DMG to one enemy." },
            { slot: "Skill", name: "A Rain of Blades Seals Fate", text: "Consumes 15% of Mortenax Blade's max HP and deals Fire DMG equal to 72% of his max HP to all enemies. Cannot be used at 1 HP. The off-field action costs no Skill Points." },
            { slot: "Ultimate", name: "Fornax Ex Corpore", text: "Used at battle start (80 Energy cost in data). Deploys the Zone and inflicts Balefire Bind on all enemies: DEF -20% and DMG taken +30% for 4 turns." },
            { slot: "Talent", name: "All Karma Comes Due", text: "While the Zone is active, each ally attack refreshes Balefire Bind on its target and grants Mortenax Blade 1 Charge. At 9 Charge he consumes the Charge, uses an extra Skill as a Follow-Up ATK, and restores 25 Energy." }
          ]
        }
      }
    },
    {
      id: "danhengpt",
      name: "Dan Heng • Permansor Terrae",
      cost: 2,
      element: "Physical",
      path: "Preservation",
      position: "off",
      bonds: ["Night Demigod", "Shield"],
      stats: { hp: 1200, atk: 600, def: 700, spd: 97 },
      combat: {
        initials: "PT",
        role: "shield",
        autoOffField: true,
        autoOffFieldUltimate: false,
        offFieldSpeedByStar: [2, 2.5, 3, 3],
        skillOnly: true,
        skill: {
          name: "Abyssal Stillness, Earth Bears the World",
          type: "bondmateShield",
          shieldAtkPctByStar: [0.44, 0.66, 0.88, 1.10],
          shieldFlatByStar: [600, 900, 1200, 1500],
          shieldTurns: 3,
          shieldCapMult: 3,
          bondmateAtkPctByStar: [0.15, 0.20, 0.30, 0.40],
          spCost: 0,
          offFieldSpCost: 0,
          energyGain: 0
        },
        summon: {
          name: "Souldragon",
          initials: "SD",
          id: "souldragon",
          element: "Physical",
          spdByStar: [220, 280, 340, 400],
          spiritAction: {
            cleanse: 1,
            shieldAtkPctByStar: [0.21, 0.315, 0.42, 0.525],
            shieldFlatByStar: [300, 450, 600, 750],
            shieldTurns: 3,
            physicalAtkPctByStar: [1.0, 2.0, 4.0, 6.0],
            bondmateAtkPctByStar: [1.0, 2.0, 4.0, 6.0],
            toughnessDamage: 20
          }
        },
        talent: {
          bondmateAtkPctByStar: [0.15, 0.20, 0.30, 0.40]
        }
      },
      note: "Position-locked off-field. The 4.6 zero-sum kit has only a Skill and Talent (skillOnly), no Basic or Ultimate. Souldragon is a standard untargetable summon hosted by the Bondmate, not a memosprite. The Skill auto-selects the highest-ATK front-line ally as Bondmate; shields and the Souldragon action follow the biligame Zero-Sum Game page. Values are remake templates where noted.",
      slots: {
        off: {
          empowerment: "Souldragon: The Skill makes the highest-ATK front-line ally the Bondmate, grants them flat ATK equal to 15%/20%/30%/40% of Dan Heng's ATK, and shields all front-line allies for 44%/66%/88%/110% ATK + 600/900/1200/1500 (cap 300% of the Skill shield). The Bondmate's Souldragon acts at 220/280/340/400 SPD: it cleanses 1 debuff, shields the front line for 21%/31.5%/42%/52.5% ATK + 300/450/600/750, then follows up for 100%/200%/400%/600% Dan Heng ATK Physical DMG to all enemies plus 100%/200%/400%/600% Bondmate ATK of their element.",
          abilities: [
            { slot: "Skill", name: "Abyssal Stillness, Earth Bears the World", text: "Auto-targets the highest-ATK front-line ally as Bondmate. That ally gains flat ATK equal to 15%/20%/30%/40% of Dan Heng's ATK. Shields all front-line allies for 44%/66%/88%/110% ATK + 600/900/1200/1500 for 3 turns. Repeated shields stack up to 300% of the current Skill shield. Off-field auto-action." },
            { slot: "Talent", name: "Virtue of Life, Forms Take Shape", text: "When an ally becomes Bondmate, summon Souldragon for them at 220/280/340/400 SPD. When Souldragon acts, it cleanses 1 debuff from all front-line allies, shields them for 21%/31.5%/42%/52.5% ATK + 300/450/600/750 for 3 turns, and launches a follow-up attack dealing 100%/200%/400%/600% Dan Heng ATK Physical DMG to all enemies plus 100%/200%/400%/600% Bondmate ATK of their element. The latest Bondmate only is active; Souldragon is untargetable and has no HP." },
            { slot: "Summon", name: "Souldragon", text: "A standard summon owned by the Bondmate and scaled from Dan Heng's and the Bondmate's ATK. It is not a memosprite." }
          ]
        }
      }
    },
    {
      id: "ashveil",
      name: "Ashveil",
      cost: 2,
      element: "Lightning",
      path: "The Hunt",
      position: "both",
      bonds: ["Galaxy Ranger", "Follow-Up ATK"],
      stats: { hp: 1000, atk: 720, def: 420, spd: 110 },
      combat: {
        on: ashveilKit("on"),
        off: ashveilKit("off")
      },
      note: "Both positions. Bait marks the newest target; while Bait is on the field all enemies lose DEF by star. Ashveil starts with 2 Charge (max 3); front-line ally attacks on Bait restore 8 Energy and, with Charge, trigger a follow-up and 2 Gluttony (max 16). Ultimate marks Bait, deals star-scaled damage, triggers an enhanced follow-up (extra hits consume 4 Gluttony each) and grants 3 Charge. On-field Basic/Skill are inferred from the HSR base kit because the zero-sum on-field section is under construction; Galaxy Ranger bond effects and the team follow-up CRIT DMG bonus are not implemented.",
      slots: {
        on: {
          empowerment: "Greedy Hand: Bait marks one enemy; while Bait exists, all enemies' DEF is reduced by 30%/40%/50%/60%. Front-line allies' attacks on Bait restore 8 Energy and trigger a Charge-consuming follow-up (175%/218%/315%/490% ATK) that grants 2 Gluttony. Ultimate marks Bait, performs an enhanced follow-up, consumes 4 Gluttony per extra hit (175%/218%/315%/490%), and grants 3 Charge. Team CRIT DMG +40%.",
          abilities: [
            { slot: "Basic ATK", name: "Talons: Inculcate Decorum", text: "Deals 100% ATK Lightning DMG to one enemy." },
            { slot: "Skill", name: "Whip Call, Hunting the Beasts", text: "Marks the target as Bait and deals 200%/250%/360%/560% ATK Lightning DMG. If the target was already Bait, deals an extra 100%/125%/180%/280% ATK hit. If no Bait exists, marks the lowest-HP enemy. While Bait exists, all enemies' DEF is reduced by 30%/40%/50%/60%." },
            { slot: "Ultimate", name: "Feast Without Beginning or End", text: "Costs 150 Energy. Marks Bait, deals 350%/437%/630%/980% ATK Lightning DMG to the target, then immediately launches an enhanced follow-up. The enhanced follow-up does not consume Charge; each 4 Gluttony consumed adds an extra hit of 175%/218%/315%/490% ATK, continuing on kills to the new Bait until Gluttony is below 4. Grants 3 Charge." },
            { slot: "Talent", name: "Grudge, Repaid in Kind", text: "Starts with 2 Charge (max 3). After Bait is attacked by another front-line ally, restores 8 Energy, consumes 1 Charge to follow up for 175%/218%/315%/490% ATK and gains 2 Gluttony (max 16). Follow-ups restore 5 Energy. When another ally defeats an enemy, gains 2 Gluttony." },
            { slot: "Talent", name: "A Thousand Meteors, One Heart", text: "Team CRIT DMG is increased by 40%. Ashveil's follow-ups deal +80%/100%/120%/140% and +10%/12%/15%/17% per Gluttony stack. Galaxy Ranger bond effects are not yet modelled." }
          ]
        },
        off: {
          empowerment: "Off-Field Greedy Hand: When acting, the Skill applies Bait. Front-line allies attacking Bait restore Ashveil 8 Energy and trigger a Charge-consuming follow-up whenever Charge is available. After Ultimate, Ashveil launches an enhanced follow-up and gains 3 Charge. Ashveil can gain Galaxy Ranger bond effects by star while off-field (bond effects not yet modelled).",
          abilities: [
            { slot: "Skill", name: "Whip Call, Hunting the Beasts", text: "Acts at 200%/250%/300%/300% SPD. Marks the target as Bait and deals 200%/250%/360%/560% ATK Lightning DMG; if it was already Bait, adds 100%/125%/180%/280% ATK. If no Bait exists, marks the lowest-HP enemy. All enemies lose 30%/40%/50%/60% DEF while Bait exists. Gains 1 Gluttony when used off-field." },
            { slot: "Ultimate", name: "Feast Without Beginning or End", text: "Costs 150 Energy. Marks Bait, deals 400%/500%/720%/1120% ATK Lightning DMG, launches an enhanced follow-up, and gains 3 Charge and 2 Gluttony. Each 4 Gluttony consumed adds an extra hit of 240%/300%/432%/672% ATK; on kills it continues to the new Bait until Gluttony is below 4." },
            { slot: "Talent", name: "Grudge, Repaid in Kind", text: "Starts with 2 Charge (max 3). Front-line allies attacking Bait restore 8 Energy and, with Charge, trigger a follow-up for 240%/300%/432%/672% ATK and 2 Gluttony (max 16). Follow-ups restore 5 Energy. Enemy defeats grant 2 Gluttony; Skill/Ultimate grant 1/2 Gluttony off-field." },
            { slot: "Talent", name: "A Thousand Meteors, One Heart", text: "Team CRIT DMG +40%/50%/60%/70%. Ashveil's follow-ups deal +80%/100%/120%/140% and +10%/12%/15%/17% per Gluttony stack. Team follow-up CRIT DMG and Galaxy Ranger bond effects are not yet modelled." }
          ]
        }
      }
    },
    {
      id: "gilgamesh",
      name: "Gilgamesh",
      cost: 2,
      element: "Lightning",
      path: "Destruction",
      position: "both",
      bonds: ["Holy Grail of Destiny", "Energy"],
      stats: { hp: 1100, atk: 750, def: 440, spd: 105 },
      combat: gilgameshKit(),
      note: "Both positions. Implemented: team equipment Lucky Strike DMG, team ATK/CRIT DMG aura, Interest from allied actions/ultimates with SPD and CRIT DMG stacks, King's Recognition DEF ignore, Enuma Elish, and on/off auto actions. Not modelled: Saber joint follow-up, the Interest-enhanced 'Interest Piqued' skill-only state and Interest clear, the initial auto Basic, exact on/off equipment-amplification differences, and Energy-bond mechanics.",
      slots: {
        on: {
          empowerment: "King's Presence: Each squad equipment grants the team +2% Lucky Strike DMG; Gilgamesh receives 200%/300%/400%/500% of that effect. Team ATK and CRIT DMG +30%, plus +1% per Max Energy above 140 up to +60%. Gilgamesh starts with 3/4/5/6 Interest; each Interest gives +5% SPD and +20%/25%/30%/35% CRIT DMG (max 6 stacks).",
          abilities: [
            { slot: "Basic ATK", name: "Carefree", text: "Deals 100%/125%/180%/280% ATK Lightning DMG to one enemy." },
            { slot: "Skill", name: "King's Treasure", text: "Restores 30 Energy. Grants King's Recognition (ignore 30% DEF for 3 turns). Deals 300%/375%/540%/840% ATK Lightning DMG to one enemy and 150%/187%/270%/420% to adjacent enemies. Costs no Skill Points." },
            { slot: "Ultimate", name: "Enuma Elish", text: "Costs 360 Energy. Deals 600%/750%/1080%/1680% ATK Lightning DMG to all enemies, plus 10 hits of 60%/75%/108%/168% ATK to random enemies." },
            { slot: "Talent", name: "Key of the King's Law", text: "Each squad equipment gives the team +2% Lucky Strike DMG; Gilgamesh gets 200%/300%/400%/500% of that effect. At battle start he gains 3/4/5/6 Interest." },
            { slot: "Talent", name: "I Permit Your Attack", text: "While Gilgamesh is present, team ATK and CRIT DMG +30%; each point of an ally's Max Energy above 140 adds +1% to both, up to +60%." },
            { slot: "Talent", name: "Entertain Me to Your Heart's Content", text: "Other allies' actions grant 1 Interest. When another ally uses Ultimate, Gilgamesh gains 3 Interest, restores 30% of that Ultimate's Energy cost, and gains King's Burden (Ultimate DMG +25%/30%/35%/40% for 2 turns). His own Ultimate grants 2 Interest. Interest grants +5% SPD each; every Interest gained this battle also grants +20%/25%/30%/35% CRIT DMG, max 6 stacks." }
          ]
        },
        off: {
          empowerment: "Off-Field King's Presence: Acts automatically at 200%/250%/300%/300% SPD. Each squad equipment grants the team +2% Lucky Strike DMG; Gilgamesh receives 200%/300%/400%/500% of that effect. Team ATK and CRIT DMG +30%, plus up to +60% based on each ally's Max Energy over 140. Interest increases his SPD and CRIT DMG as he acts with the squad.",
          abilities: [
            { slot: "Skill", name: "King's Treasure", text: "Acts at 200%/250%/300%/300% SPD. Restores 30 Energy, gains King's Recognition (ignore 30% DEF, 3 turns), deals 300%/375%/540%/840% ATK Lightning DMG to one target and 150%/187%/270%/420% to adjacent enemies. Costs no Skill Points." },
            { slot: "Ultimate", name: "Enuma Elish", text: "Costs 360 Energy. Deals 600%/750%/1080%/1680% ATK Lightning DMG to all enemies, plus 10 hits of 60%/75%/108%/168% ATK to random enemies." },
            { slot: "Talent", name: "Key of the King's Law", text: "Equipment-based team Lucky Strike DMG and 3/4/5/6 starting Interest." },
            { slot: "Talent", name: "Entertain Me to Your Heart's Content", text: "Other allies' actions grant 1 Interest. Other allies' Ultimates grant 3 Interest, restore 30% of the Energy consumed, and grant King's Burden (Ultimate DMG +25%/30%/35%/40%, 2 turns). Gilgamesh's own Ultimate grants 2 Interest. Interest grants +5% SPD each and +20%/25%/30%/35% CRIT DMG per stack gained, max 6." }
          ]
        }
      }
    },
    {
      id: "seele",
      name: "Seele",
      cost: 3,
      element: "Quantum",
      path: "The Hunt",
      position: "on",
      bonds: ["Belobog", "Quantum Resonance"],
      stats: { hp: 1100, atk: 680, def: 380, spd: 115 },
      combat: {
        initials: "SE",
        role: "attacker",
        maxEnergy: 120,
        startEnergy: 60,
        basic: {
          name: "Sheathed Blade",
          multiplier: 1.0,
          targets: 1,
          energyGain: 20,
          spGain: 1,
          toughnessDamage: 20
        },
        skill: {
          name: "Returning Blade",
          multiplier: 4.8,
          multiplierByStar: [4.8, 6.0, 9.6],
          targets: 1,
          energyGain: 30,
          spCost: 1,
          toughnessDamage: 30,
          selfSpdBuff: { amount: 0.25, turns: 3 }
        },
        ultimate: {
          name: "Butterfly Flurry",
          energyCost: 120,
          targets: "single",
          multiplier: 9.6,
          multiplierByStar: [9.6, 12.0, 19.2],
          toughnessDamage: 20,
          selfStatus: {
            id: "seele_amplified",
            name: "Amplified",
            kind: "buff",
            stacks: 1,
            maxStacks: 1,
            turns: 3,
            data: { dmgPct: 0.80 }
          }
        },
        talent: {
          autoSkillHpThreshold: 0.70,
          executeBaseByStar: [0.09, 0.12, 0.15],
          executeResonanceByStar: [0.03, 0.04, 0.05],
          ampDmgPct: 0.80,
          ampTurns: 3
        },
        hooks: {
          afterHit: function (ctx) {
            var self = ctx.self;
            if (!self.alive || !ctx.target || ctx.target.side !== "enemy") {
              return;
            }
            if (ctx.attacker && ctx.attacker.uid === self.uid &&
                ctx.target.alive && isFinite(ctx.target.maxHp)) {
              var base = seeleStarValue(self.kit.talent.executeBaseByStar, self);
              var resonance = self.quantumResonance || 0;
              var threshold = base + resonance *
                seeleStarValue(self.kit.talent.executeResonanceByStar, self);
              if (ctx.target.hp / ctx.target.maxHp < threshold) {
                ctx.battle.executeEnemy(self, ctx.target);
              }
            }
            if (self.seeleAutoSkillGuard || !ctx.attacker ||
                ctx.attacker.side === "enemy") {
              return;
            }
            if (!ctx.target.alive || !isFinite(ctx.target.maxHp)) {
              return;
            }
            if (ctx.target.hp / ctx.target.maxHp >
                (self.kit.talent.autoSkillHpThreshold || 0.70)) {
              return;
            }
            if (self.seeleAutoSkillAction === ctx.battle.actionCount) {
              return;
            }
            self.seeleAutoSkillAction = ctx.battle.actionCount;
            self.seeleAutoSkillGuard = true;
            ctx.battle.useSkill(self, ctx.target, { free: true });
            self.seeleAutoSkillGuard = false;
          },
          unitDefeated: function (ctx) {
            var self = ctx.self;
            if (!self.alive || !ctx.killer || ctx.killer.uid !== self.uid) {
              return;
            }
            if (self.extraTurnActive) {
              return;
            }
            ctx.battle.grantExtraTurn(self);
            ctx.battle.applyStatus(self, {
              id: "seele_amplified",
              name: "Amplified",
              kind: "buff",
              stacks: 1,
              maxStacks: 1,
              turns: self.kit.talent.ampTurns || 3,
              sourceUid: self.uid,
              data: { dmgPct: self.kit.talent.ampDmgPct || 0.80 }
            });
          }
        }
      },
      note: "On-field only. The zero-sum page lists Skill and Talents and references the Ultimate through the Burst Talent but omits Basic/Ultimate entries; Basic 100% and the 4.2-enhanced 720% Ultimate base come from the HSR kit. Quantum Resonance stacks are not implemented, so Execution currently uses 0 Resonance. The automatic Skill is throttled to once per action as the engine approximation of 'once per turn'.",
      slots: {
        on: {
          empowerment: "Slay the Weak: Skill multiplier +120%/240%/600% and Ultimate +240%/480%/1200% over their 360%/720% bases. Seele's attacks execute targets below 9%/12%/15% Max HP (+3%/4%/5% per Quantum Resonance stack). After any allied attack leaves the target at 70% HP or less, Seele automatically casts her Skill once per action without SP or Energy cost. A kill grants an extra turn and Amplified (+80% DMG for 3 turns); this cannot chain during that extra turn.",
          abilities: [
            { slot: "Basic ATK", name: "Sheathed Blade", text: "Deals 100% ATK Quantum DMG to one enemy." },
            { slot: "Skill", name: "Returning Blade", text: "Increases Seele's SPD by 25% for 3 turns and deals 360% ATK Quantum DMG to one enemy. After any allied attack, if the damaged enemy is at 70% HP or less, Seele automatically uses this Skill once per action; the automatic cast costs no Skill Points and restores no Energy." },
            { slot: "Ultimate", name: "Butterfly Flurry", text: "Costs 120 Energy. Enters Amplified for 3 turns (+80% DMG) and deals 720% ATK Quantum DMG to one enemy." },
            { slot: "Talent", name: "Resurgence", text: "If Seele defeats an enemy with an attack, she gains an extra turn and enters Amplified (+80% DMG, 3 turns). This cannot trigger during the extra turn granted by Resurgence." },
            { slot: "Talent", name: "Burst", text: "Seele's Skill multiplier increases by 120%/240%/600% and her Ultimate multiplier increases by 240%/480%/1200%." },
            { slot: "Talent", name: "Execution", text: "After Seele attacks an enemy, if its current HP is below 9%/12%/15% of its Max HP (+3%/4%/5% per Quantum Resonance stack), she deals fixed Quantum DMG equal to its current HP. Once per enemy per attack; Quantum Resonance stacks are not yet modelled." }
          ]
        }
      }
    },
    {
      id: "natasha",
      name: "Natasha",
      cost: 3,
      element: "Physical",
      path: "Abundance",
      position: "both",
      bonds: ["Belobog", "Heal"],
      stats: { hp: 1450, atk: 500, def: 500, spd: 100 },
      combat: {
        on: natashaKit("on"),
        off: natashaKit("off")
      },
      note: "Ultimate-only passive healer; the zero-sum page lists only Gift of Rebirth for both positions. Natasha does not take turns. Energy is gained when an enemy attacks (throttled once per enemy action using base 15; the source's +5 is treated as an eidolon/extra), and her Ultimate auto-casts at 90 Energy. Gift stack count is 1-3 rolled once per cast for all front-line allies. Gift's on-action heal triggers at turn start. Passive units are excluded from AV and turn order.",
      slots: {
        on: {
          empowerment: "Gift of Love: Gift of Rebirth heals all front-line allies for 10.5%/12.2%/15.7% Max HP + 210/245/315 and grants 1~3 Gift. Each Gift stack grants +20%/30%/40% DMG for 2 turns (max 5 stacks) and heals its holder for 5.2%/6.1%/7.8% Max HP + 105/122/157 when they begin a turn. Natasha is passive, never takes turns, gains 15 Energy after enemy attacks, and automatically casts at 90 Energy.",
          abilities: [
            { slot: "Ultimate", name: "Gift of Rebirth", text: "Costs 90 Energy. Heals all front-line allies for 10.5%/12.2%/15.7% of Natasha's Max HP + 210/245/315, grants 1~3 Gift stacks (max 5, 2 turns), and each stack gives +20%/30%/40% DMG. Gift holders heal for 5.2%/6.1%/7.8% Max HP + 105/122/157 at the start of their turns." },
            { slot: "Passive", name: "Gift of Love", text: "Natasha has no Basic or Skill and never enters the action order. After an enemy attack she gains 15 Energy (once per enemy action). At 90 Energy her Ultimate is cast automatically." }
          ]
        },
        off: {
          empowerment: "Gift of Love (Off-Field): Gift of Rebirth heals all front-line allies for 12%/14%/18% Max HP + 240/280/360 and grants 1~3 Gift. Each Gift stack grants +20%/30%/40% DMG for 2 turns (max 5) and heals 6%/7%/9% Max HP + 120/140/180 when its holder begins a turn. Natasha gains 15 Energy after enemy attacks and automatically casts at 90 Energy.",
          abilities: [
            { slot: "Ultimate", name: "Gift of Rebirth", text: "Costs 90 Energy. At full Energy, heals all front-line allies for 12%/14%/18% of Natasha's Max HP + 240/280/360, grants 1~3 Gift stacks (max 5, 2 turns), and each stack gives +20%/30%/40% DMG. Gift holders heal for 6%/7%/9% Max HP + 120/140/180 at turn start." },
            { slot: "Passive", name: "Gift of Love", text: "Natasha does not take turns. After enemy attacks she restores 15 Energy (once per enemy action); at 90 Energy she automatically casts her Ultimate." }
          ]
        }
      }
    },
    {
      id: "jingliu",
      name: "Jingliu",
      cost: 3,
      element: "Ice",
      path: "Destruction",
      position: "off",
      bonds: ["Wolf Hunt", "Bloodflame"],
      stats: { hp: 1400, atk: 680, def: 480, spd: 96 },
      combat: jingliuKit(),
      note: "Off-field only. The zero-sum page is marked under construction and the only on-field data is from Voyage Into the Canvas, which is ignored; the zero-sum off-field kit is implemented. Basic is omitted because the zero-sum page lists none. The low-HP Ultimate triggers below 5% Max HP at turn start and after ally actions, including Jingliu's own Skill. Bloodflame count includes Jingliu and every other Bloodflame-bond squad member; the bond's own effects are not implemented. Max-HP-based damage is converted to an ATK multiplier for the engine.",
      slots: {
        off: {
          empowerment: "Cold Moon: Acts at 200%/250%/300% SPD. On action, consumes 33% of Jingliu's Max HP, grants the squad +60%/80%/100% CRIT DMG for 3 turns, then consumes 2% of each front-line ally's Max HP per Bloodflame member in the squad. Deals 240%/300%/432% of Jingliu's Max HP as Ice DMG to one enemy and 120%/150%/216% to adjacent enemies. On her first action each battle she enters Frostbane permanently: CRIT Rate +50% and CRIT DMG +220%/260%/300%. When her HP is below 5% of her Max HP, she casts her Ultimate: 600%/750%/1080% Max HP Ice DMG to one enemy and 300%/375%/540% to adjacent enemies, then heals 100% of her Max HP.",
          abilities: [
            { slot: "Skill", name: "Cold River Mirrors the Moon", text: "Acts at 200%/250%/300% SPD. Consumes 33% of Jingliu's Max HP (cannot reduce her below 1 HP), grants the squad +60%/80%/100% CRIT DMG for 3 turns, and consumes 2% of all front-line allies' Max HP for each Bloodflame member in the squad (can leave them at 1 HP). Deals 240%/300%/432% of Jingliu's Max HP as Ice DMG to one enemy and 120%/150%/216% to adjacent enemies." },
            { slot: "Ultimate", name: "Ephemeral Blossom, Dream of the Heavenly River", text: "Cast automatically when Jingliu's HP is below 5% of her Max HP. Deals 600%/750%/1080% of Jingliu's Max HP as Ice DMG to one enemy and 300%/375%/540% to adjacent enemies, then heals Jingliu for 100% of her Max HP." },
            { slot: "Talent", name: "Frostbane", text: "The first time Jingliu acts each battle, she enters Frostbane permanently: CRIT Rate +50% and CRIT DMG +220%/260%/300%." }
          ]
        }
      }
    },
    {
      id: "himeko",
      name: "Himeko",
      cost: 3,
      element: "Fire",
      path: "Erudition",
      position: "off",
      bonds: ["Express Cohort", "Break"],
      stats: { hp: 1300, atk: 700, def: 450, spd: 105 },
      combat: himekoKit(),
      note: "Off-field only. The wiki lists Himeko as an Expert Advisor; the run's advisor slot is not modelled yet, so this is a normal off-field kit. Skill-only (no Basic/Ultimate) following the zero-sum page; off-field auto-casts the Skill. Charge starts at 1, breaks grant 1 (cap 3), and after an allied attack action at 3 Charge Himeko launches an all-enemy follow-up and consumes the Charge. Follow-up attacks do not emit an ally action, so they do not chain another Himeko follow-up in this remake. The skill's ignore-weakness clause is not distinct because the engine always allows toughness damage; Fire break-specific effects are not modelled.",
      slots: {
        off: {
          empowerment: "Searing Pursuit: Acts at 200%/250%/300% SPD. Skill deals 320%/400%/576% ATK Fire DMG to one enemy and 160%/200%/288% to adjacent, ignoring Weakness to reduce Toughness and triggering Fire Break. Break Effect +100%/150%/250%. Start with 1 Charge; each enemy Weakness Break grants 1 Charge (max 3). After an allied attack action at 3 Charge, Himeko immediately launches a follow-up attack against all enemies for 200%/250%/360% ATK Fire DMG, applies +10%/15%/20% DMG taken for 2 turns, and consumes 3 Charge.",
          abilities: [
            { slot: "Skill", name: "Meltcore Burst", text: "Acts at 200%/250%/300% SPD. Deals 320%/400%/576% ATK Fire DMG to one enemy and 160%/200%/288% to adjacent enemies. Ignores Weakness when reducing Toughness and triggers Fire Break on break." },
            { slot: "Talent", name: "Pursuit of Victory", text: "Break Effect +100%/150%/250%. Start battle with 1 Charge; each time an enemy's Weakness is broken, gain 1 Charge (max 3). After an allied attack action, if Charge is 3, immediately launch a follow-up attack against all enemies for 200%/250%/360% ATK Fire DMG, apply +10%/15%/20% DMG taken for 2 turns, and consume 3 Charge." }
          ]
        }
      }
    },
    {
      id: "saber",
      name: "Saber",
      cost: 3,
      element: "Wind",
      path: "Destruction",
      position: "both",
      bonds: ["Holy Grail of Destiny", "Energy"],
      stats: { hp: 1200, atk: 700, def: 450, spd: 100 },
      combat: {
        on: saberKit("on"),
        off: saberKit("off")
      },
      note: "Both positions. The zero-sum on-field section lists only the hit-count talent; Basic, Ultimate, Core Resonance stacks, CRIT DMG and overflow are reused from the off-field zero-sum group and HSR data (max Energy 360, starting Energy 180). Basic energy gain 20 and 10 Energy per Core Resonance removed are inferred from HSR/general Core Resonance; both Basic and Ultimate remove all stacks and restore 10 Energy per stack. The extra Ultimate hit count is 10 + the accumulated bonus, capped at 4/8/12 on-field or 4/6/8 off-field. Overflow Energy is capped at 120 and restored after Ultimate. The off-field Basic is used for both positions.",
      slots: {
        on: {
          empowerment: "King's Heart: Other allied Ultimates grant Saber 5/6/7 Core Resonance and increase her Ultimate's random-target hit count by 1/2/3 (max 4/8/12). Saber's CRIT DMG is increased by 88%/100%/120%. Saber can store up to 120 overflow Energy; after her Ultimate, the overflow is cleared and restored as Energy.",
          abilities: [
            { slot: "Basic ATK", name: "Golden Royalty Unleashed", text: "Deals 200%/250%/360% ATK Wind DMG to all enemies. If there are 2 enemies at cast, deals an additional 200%/250%/360% ATK Wind DMG to all enemies; if there is 1 enemy, deals an additional 300%/375%/540%. Removes all Core Resonance and restores 10 Energy per stack." },
            { slot: "Ultimate", name: "Excalibur", text: "Costs 360 Energy. Deals 360%/450%/648% ATK Wind DMG to all enemies and 10 extra hits of 140%/175%/252% ATK to random enemies, plus the accumulated bonus hits. Removes all Core Resonance, restores 10 Energy per stack, then clears and restores overflow Energy." },
            { slot: "Talent", name: "King's Heart", text: "Other allied Ultimates grant 5/6/7 Core Resonance and +1/2/3 bonus Ultimate hits, capped at 4/8/12. CRIT DMG +88%/100%/120%. Saber can store up to 120 overflow Energy; after using Ultimate, overflow is cleared and restored as Energy. Starting Core Resonance: 1." }
          ]
        },
        off: {
          empowerment: "King's Heart (Off-Field): Acts automatically at 200%/250%/300% SPD. Other allied Ultimates grant Saber 5/6/7 Core Resonance and increase her Ultimate's random-target hit count by 1 (max 4/6/8). CRIT DMG +88%/100%/120%. Saber can store up to 120 overflow Energy; after her Ultimate, the overflow is cleared and restored as Energy.",
          abilities: [
            { slot: "Basic ATK", name: "Golden Royalty Unleashed", text: "Acts at 200%/250%/300% SPD. Deals 200%/250%/360% ATK Wind DMG to all enemies. If there are 2 enemies at cast, deals an additional 200%/250%/360% to all enemies; if there is 1 enemy, deals an additional 300%/375%/540%. Removes all Core Resonance and restores 10 Energy per stack." },
            { slot: "Ultimate", name: "Excalibur", text: "Costs 360 Energy. At full Energy, deals 360%/450%/648% ATK Wind DMG to all enemies and 10 extra hits of 140%/175%/252% ATK to random enemies, plus accumulated bonus hits. Removes all Core Resonance for 10 Energy per stack, then clears and restores overflow Energy." },
            { slot: "Talent", name: "King's Heart", text: "Other allied Ultimates grant 5/6/7 Core Resonance and +1 bonus Ultimate hit, capped at 4/6/8. CRIT DMG +88%/100%/120%. Up to 120 overflow Energy can be stored and is restored after using Ultimate. Starting Core Resonance: 1." }
          ]
        }
      }
    },
    {
      id: "anaxa",
      name: "Anaxa",
      cost: 3,
      element: "Wind",
      path: "Erudition",
      position: "off",
      bonds: ["Day Demigod", "AoE ATK"],
      stats: { hp: 1300, atk: 700, def: 450, spd: 105 },
      combat: anaxaKit(),
      note: "Off-field only, skill-only. Everything follows the zero-sum page: 1 + 4/5/6 hits with unhit-target priority, +20% damage per enemy at cast, random Weakness applied after each hit, and an extra free Skill after hitting a target with at least 5 distinct Weaknesses. Extra Skill does not retrigger. Qualitative Exposure is computed dynamically from the Weakness count rather than stored as a separate status; temporary Weakness statuses are included in damage, targeting and UI state. The team DMG double for 'bond members' is approximated as any player sharing a bond name with Anaxa.",
      slots: {
        off: {
          empowerment: "Study of Weakness: Acts at 200%/250%/300% SPD. The Skill deals 140%/175%/252% ATK Wind DMG to the target plus 4/5/6 extra hits of 140%/175%/252% to random enemies, prioritizing enemies not yet hit by that Skill. Damage is increased by 20% for each attackable enemy present at cast. Every hit applies a random Weakness the target does not yet have for 3 turns. Enemies with at least 5 distinct Weaknesses are in Qualitative Exposure: Anaxa deals +30%/45%/60% to them, and after using Basic or Skill on one she casts an extra free Skill (it cannot retrigger). CRIT DMG +140%/180%/240%; team DMG +25%/30%/40%, with bond members receiving double.",
          abilities: [
            { slot: "Skill", name: "Fractal, Expel False Knowledge", text: "Acts at 200%/250%/300% SPD. Deals 140%/175%/252% ATK Wind DMG to one enemy, then 4/5/6 additional hits of 140%/175%/252% ATK Wind DMG to random enemies, prioritizing enemies not yet hit this Skill. The Skill's damage is increased by 20% for each attackable enemy at cast. Every hit applies a random Weakness the target does not have for 3 turns." },
            { slot: "Talent", name: "Fourfold Wisdom, Triple Supremacy", text: "When Anaxa hits an enemy, add 1 random Weakness it does not have for 3 turns. While Anaxa is present, enemies with at least 5 distinct Weaknesses are in Qualitative Exposure; Anaxa deals +30%/45%/60% to them. After Anaxa uses Basic or Skill on such an enemy, she casts an extra Skill against it (or a random enemy if it dies first); the extra Skill costs no Skill Points and cannot trigger this effect again." },
            { slot: "Talent", name: "Lecture of Enlightenment", text: "Anaxa's CRIT DMG +140%/180%/240%. The squad deals +25%/30%/40% DMG; bond members receive double the increase." }
          ]
        }
      }
    },
    {
      id: "drratio",
      name: "Dr. Ratio",
      cost: 3,
      element: "Imaginary",
      path: "The Hunt",
      position: "on",
      bonds: ["Cosmic Scholar", "Galactic Voyager", "Follow-Up ATK"],
      stats: { hp: 1100, atk: 750, def: 450, spd: 103 },
      combat: ratioKit(),
      note: "On-field only. The zero-sum page lists only the enhanced talent; Basic 100%, Skill 150%, Ultimate 240%, 140 max / 70 starting Energy and the Ultimate's Wiseman's Folly mark are HSR base. The talent's vulnerability, fixed chance and 420/525/756% follow-ups are from the zero-sum page. Follow-up count is implemented as floor(final chance/100), with a special roll only when chance is below 100%; the source's 'each 100% above 100% grants an extra follow-up' wording is interpreted this way. Follow-ups restore 5 Energy (HSR base). Wiseman's Folly can trigger 2 follow-ups from other allies and is reset by a new Ultimate.",
      slots: {
        on: {
          empowerment: "Cogito, Ergo Sum: The Skill applies +25%/35%/50% DMG taken for 2 turns and has a 60%/120%/180% fixed chance to launch one follow-up for 420%/525%/756% ATK Imaginary DMG; each debuff on the target adds +40% chance, up to 180%/240%/300%. Each full 100% of final chance launches one follow-up; below 100% the chance rolls for one. The Ultimate applies Wiseman's Folly: other allies attacking the marked target trigger a follow-up, up to 2 times per Ultimate. Follow-ups restore 5 Energy. Base Energy: 70/140.",
          abilities: [
            { slot: "Basic ATK", name: "Mind is Might", text: "Deals 100% ATK Imaginary DMG to one enemy." },
            { slot: "Skill", name: "Intellectual Midwifery", text: "Deals 150% ATK Imaginary DMG to one enemy and applies +25%/35%/50% DMG taken for 2 turns. Has a 60%/120%/180% fixed chance to launch one follow-up attack for 420%/525%/756% ATK Imaginary DMG; each debuff on the target adds +40% chance, capped at 180%/240%/300%. Each full 100% of final chance launches one follow-up; below 100% it rolls once." },
            { slot: "Ultimate", name: "Syllogistic Paradox", text: "Costs 140 Energy. Deals 240% ATK Imaginary DMG to one enemy and marks it with Wiseman's Folly. While marked, other allies attacking it trigger Dr. Ratio's follow-up, up to 2 times; a new Ultimate resets the mark." },
            { slot: "Talent", name: "I Think, Therefore I Am", text: "Follow-up attacks deal 420%/525%/756% ATK Imaginary DMG and target a random enemy if the intended target is already defeated. Each follow-up restores 5 Energy. Wiseman's Folly is a non-debuff mark and is not counted as a negative effect." }
          ]
        }
      }
    },
    {
      id: "sunday",
      name: "Sunday",
      cost: 3,
      element: "Imaginary",
      path: "Harmony",
      position: "both",
      bonds: ["Express Cohort", "The Planet of Festivities", "Energy"],
      stats: { hp: 1200, atk: 650, def: 480, spd: 110 },
      combat: {
        on: sundayKit("on"),
        off: sundayKit("off")
      },
      note: "Both positions. The zero-sum page gives the on-field Ultimate/Talent and the off-field Skill/Ultimate/Talents. Because the on-field section omits a Skill, the off-field Skill and an HSR-base Basic are used for both positions. The ally-targeting Skill/Ultimate are auto-targeted in this remake: the front-line ally with the highest ATK is chosen, preferring one with a summon and a non-Harmony Path. Energy 65/130 and the skill's 30 Energy are HSR base. Blessed and Sunday's Grace durations are approximated with 3-turn statuses on their holders instead of decrementing at Sunday's turn start; the off-field damage buff is applied for the same 3 turns. Bond-member double is approximated as any shared bond name with Sunday. Only the off-field kit applies the 40-Energy minimum.",
      slots: {
        on: {
          empowerment: "Grace of the Earth: The Skill grants the chosen front-line ally and their summons +30% DMG (+50% more if the ally has a summon) for 2 turns, +20% CRIT Rate for 3 turns, dispels 1 debuff, gives Sunday 30 Energy, gives 1 Skill Point if the target is Blessed, and makes the ally and their summons act immediately unless the ally is Harmony. The Ultimate restores 20% of the target's Max Energy, grants the target and summons Blessed (CRIT DMG +25.5%/34%/42.5% of Sunday's CRIT DMG + 11%/15%/19%), restores 10% Max Energy to other front-line allies, and also Blesses off-field slot 1. While Blessed exists, off-field allies deal +20%/40%/80% DMG (bond members double).",
          abilities: [
            { slot: "Basic ATK", name: "Light of the Fount", text: "Deals 100% ATK Imaginary DMG to one enemy." },
            { slot: "Skill", name: "Benison of Paper and Rites", text: "Auto-targets a front-line ally. The ally and their summons gain +30% DMG (+50% more if the ally has a summon) for 2 turns, the ally gains +20% CRIT Rate for 3 turns and loses 1 debuff, and Sunday gains 30 Energy. If the target is not Harmony, the ally and their summons immediately act. If the target is Blessed, restore 1 Skill Point." },
            { slot: "Ultimate", name: "Hymn of Light and Wounds", text: "Costs 130 Energy. Restores 20% of the target's Max Energy and makes the target and their summons Blessed (+25.5%/34%/42.5% of Sunday's CRIT DMG + 11%/15%/19% CRIT DMG). Other front-line allies restore 10% Max Energy. Off-field slot 1 also becomes Blessed and restores energy. While Blessed exists, off-field allies deal +20%/40%/80% DMG, bond members double." },
            { slot: "Talent", name: "Light With Us", text: "After Sunday uses his Ultimate, off-field slot 1 also becomes Blessed and restores energy. While any Blessed exists, off-field allies deal +20%/40%/80% DMG; bond members receive double." },
            { slot: "Talent", name: "Flesh That Speaks", text: "Using the Skill grants the target +20% CRIT Rate for 3 turns and dispels 1 debuff. The Ultimate's energy restore has a minimum of 40 when Sunday is off-field." }
          ]
        },
        off: {
          empowerment: "Grace of the Earth (Off-Field): Acts at 100%/125%/150% SPD. The Skill auto-targets a front-line ally, grants the ally and summons +30% DMG (+50% more if the ally has a summon) for 2 turns, gives the ally +20% CRIT Rate for 3 turns and dispels 1 debuff, restores 30 Energy to Sunday, grants 1 Skill Point if the target is Blessed, and makes the non-Harmony ally and summons act immediately. The Ultimate restores 20% Max Energy (minimum 40) to the target, 10% to other front-line allies, and to off-field slot 1, and Blesses the target/summons and off-field slot 1. Blessed grants CRIT DMG equal to 30%/40%/50% of Sunday's CRIT DMG + 12%/16%/20%. While Blessed exists, off-field allies deal +30%/45%/60% DMG (bond members double).",
          abilities: [
            { slot: "Skill", name: "Benison of Paper and Rites", text: "Acts at 100%/125%/150% SPD and auto-targets a front-line ally. Grants the ally and summons +30% DMG (+50% more if the ally has a summon) for 2 turns, +20% CRIT Rate for 3 turns and dispels 1 debuff from the ally, restores 30 Energy to Sunday, and restores 1 Skill Point if the target is Blessed. A non-Harmony ally and their summons immediately act." },
            { slot: "Ultimate", name: "Hymn of Light and Wounds", text: "Costs 130 Energy. Restores 20% Max Energy (minimum 40) to the target, 10% Max Energy to other front-line allies, and to off-field slot 1. Makes the target, their summons, and off-field slot 1 Blessed with CRIT DMG +30%/40%/50% of Sunday's CRIT DMG + 12%/16%/20%. While Blessed exists, off-field allies deal +30%/45%/60% DMG, bond members double." },
            { slot: "Talent", name: "Light With Us", text: "After the Ultimate, off-field slot 1 becomes Blessed and restores energy. While any Blessed exists, off-field allies deal +30%/45%/60% DMG; bond members double." },
            { slot: "Talent", name: "Flesh That Speaks", text: "The Skill grants +20% CRIT Rate for 3 turns and dispels 1 debuff. The Ultimate's energy restore has a minimum of 40." }
          ]
        }
      }
    },
    {
      id: "acheron",
      name: "Acheron",
      cost: 3,
      element: "Lightning",
      path: "Nihility",
      position: "on",
      bonds: ["Galaxy Ranger", "Debuff"],
      stats: { hp: 1200, atk: 750, def: 450, spd: 105 },
      combat: acheronKit(),
      note: "On-field only. The zero-sum page is marked under construction and lists the Violet Lightning talent plus a note about The Abyss trace; Basic 100%, Skill 160%/100%, Ultimate 372%/300%, Slashed Dream (0-9), Crimson Knot and 9-stack Ultimate requirement are HSR base. Debuff-based Slashed Dream and Violet Lightning are throttled to once per action and once per target per action respectively. The Ultimate removes Violet Lightning and Crimson Knot and adds each target's Violet Lightning stack bonus to that target's hit multiplier; the HSR multi-hit Rainblade/Stygian sequence is simplified to one hit per enemy. The Abyss trace counts off-field Nihility allies and is applied as a separate 115%/160% damage multiplier.",
      slots: {
        on: {
          empowerment: "Violet Skybreaker: Enemies entering a debuff state gain 1 Violet Lightning (max 9); Acheron gains 1 Slashed Dream (max 9, once per action). When enemies enter a debuff, each target can gain one Violet Lightning per action. At 9 Slashed Dream she can cast her Ultimate, dealing 372% ATK to the main target and 300% to other enemies, plus 30%/45%/75% ATK per Violet Lightning stack on each target, then removing all Violet Lightning and Crimson Knot. Violet Lightning cannot be applied during the Ultimate. If 1/2 other Nihility characters are present (including off-field), Acheron's Basic/Skill/Ultimate damage is multiplied by 115%/160%.",
          abilities: [
            { slot: "Basic ATK", name: "Trilateral Wiltcross", text: "Deals 100% ATK Lightning DMG to one enemy and gains 1 Slashed Dream." },
            { slot: "Skill", name: "Octobolt Flash", text: "Deals 160% ATK Lightning DMG to one enemy and 100% to adjacent enemies, gains 1 Slashed Dream, and applies 1 Crimson Knot stack (a debuff) to the main target. Enemies entering a debuff state gain Violet Lightning; Acheron gains Slashed Dream from such debuffs once per action." },
            { slot: "Ultimate", name: "Slashed Dream Cries in Red", text: "Requires 9 Slashed Dream. Deals 372% ATK Lightning DMG to the selected target and 300% to other enemies, plus 30%/45%/75% ATK per Violet Lightning stack on each target. Removes all Violet Lightning and Crimson Knot from enemies. Violet Lightning cannot be applied during the Ultimate." },
            { slot: "Talent", name: "Violet Lightning Breaks the Sky", text: "When an enemy enters a debuff state, it gains 1 Violet Lightning (max 9) and Acheron gains 1 Slashed Dream (once per action). Violet Lightning is a marker, not a debuff. During the Ultimate, no Violet Lightning can be applied." },
            { slot: "Talent", name: "The Abyss", text: "For each other Nihility character in the squad (including off-field), Acheron's Basic, Skill and Ultimate damage is multiplied by 115% with 1 such ally, up to 160% with 2 or more." }
          ]
        }
      }
    },
    {
      id: "himekonova",
      name: "Himeko • Nova",
      cost: 3,
      element: "Fire",
      path: "Erudition",
      position: "on",
      bonds: ["Express Cohort"],
      stats: { hp: 1300, atk: 700, def: 450, spd: 105 },
      combat: himekoNovaKit(),
      note: "On-field only. The zero-sum page is under construction and lists only Skill and Talent: there is no Basic, Ultimate, Starblazer, or Assist Skill system in the available data. This is a flagged partial template: the Navigator's Banner buff is implemented, but the Skill's assist-use restoration, the per-turn assist-use restoration, and the Talent's off-field Assist Skill use are not. The independent Navigator bond is absent from the dataset, so only Express Cohort is listed. SP cost is set to 0 because no Basic exists in this template, and the energy bar is hidden because there is no Ultimate.",
      slots: {
        on: {
          empowerment: "Navigator's Banner: Using the Skill restores all Assist Skill uses and grants Navigator's Banner for 3 turns. While it is active, the squad deals +100%/150%/200% DMG and Himeko • Nova deals an additional +100%/150%/200% DMG. Each turn, restore 1 Assist Skill use. Assist Skill uses and the off-field Assist Skill system are not implemented in this remake.",
          abilities: [
            { slot: "Skill", name: "Raise the Navigator's Beacon", text: "Restores all Assist Skill uses (not modelled), then grants Navigator's Banner for 3 turns: squad DMG +100%/150%/200% and Himeko • Nova an additional +100%/150%/200% DMG. Each turn restores 1 Assist Skill use (not modelled)." },
            { slot: "Talent", name: "Silver Rail Companions", text: "Off-field Express Cohort characters can also use Assist Skills while acting. This Assist Skill system is not implemented in the current remake." }
          ]
        }
      }
    },
    {
      id: "cerydra",
      name: "Cerydra",
      cost: 3,
      element: "Wind",
      path: "Harmony",
      position: "both",
      bonds: ["Night Demigod", "Skill Points"],
      stats: { hp: 1200, atk: 650, def: 450, spd: 105 },
      combat: { on: cerydraKit("on"), off: cerydraKit("off") },
      note: "Both positions. The zero-sum page lists only Skill and Talents; Basic/Ultimate are HSR base and are not implemented, so this is a skill-only template. The Skill auto-targets the current Merit/Nobility holder, otherwise a front-line ally (pickSundayAlly). Merit is unique to the latest target; changing target clears Merit/Nobility and resets Charge to 0. Charge upgrades to Nobility at 6, including from a holder's Basic/Skill. Assault copies the holder's enemy-targeted Skill, or a Skill Points bond original member's enemy-targeted Basic, once; it is free, does not re-trigger, and Cerydra's extra damage is suppressed during the copy. After Assault it consumes 6 Charge and reverts Nobility to Merit. HSR's Assault effect is inferred from the base kit plus the zero-sum Basic-trigger clause; the Voyage Into the Canvas-only extensions are not used. RES PEN is approximated as +DMG%, Skill CRIT DMG as general CRIT DMG, and control-debuff cleanse on Nobility is omitted. The front group omits Glory to Caesar; its Merit/Charge/extra-damage effects are applied in both positions for consistency. On-field SP cost is 1, off-field 0; on-field turn start restores 1/1/2 SP, off-field after-action restores 1/2/4 SP. Off-field CRIT Rate +100% and CRIT DMG +360%/400%/440% are applied; the front template does not receive them. Off-field CRIT stats and SP restore may make her stronger off-field than the raw front section.",
      slots: {
        on: {
          empowerment: "Levée en Masse: The Skill grants Merit to a front-line ally. Merit gives ATK +18%/24%/30% of Cerydra's ATK. If the target already has Merit, the Skill grants an extra 1/2/3 Charge; Charge reaches 6 -> Nobility (Skill CRIT DMG +63%/84%/105%, All-Type RES PEN +9.5%, counts as Merit). A Nobility holder's enemy-targeted Skill triggers Assault, which copies that Skill and then consumes 6 Charge and reverts Nobility to Merit. A Skill Points bond original member with Nobility can trigger the same on an enemy-targeted Basic. At Cerydra's turn start, restore 1/1/2 SP. Changing the Merit target clears Merit/Nobility and resets Charge to 0.",
          abilities: [
            { slot: "Skill", name: "Promotion: Every Soldier May Lead", text: "Auto-targets a front-line ally. Grants Merit (ATK +18%/24%/30% of Cerydra's ATK) and 1 Charge; if the target already had Merit, gain an extra 1/2/3 Charge. At 6 Charge, upgrade Merit to Nobility: Skill CRIT DMG +63%/84%/105% and All-Type RES PEN +9.5%, while still counting as Merit. On-field SP cost 1; off-field 0." },
            { slot: "Talent", name: "Glory to Caesar", text: "Merit holders gain ATK +18%/24%/30% of Cerydra's ATK. When a Merit holder uses Basic or Skill, Cerydra gains 1 Charge; when a Merit holder attacks, Cerydra deals 120%/180%/360% ATK Wind additional damage. Only the latest Merit target is valid; changing target resets Charge to 0. During Assault Cerydra cannot gain Charge." },
            { slot: "Talent", name: "Majesty of the Sovereign", text: "On-field: at Cerydra's turn start, restore 1/1/2 SP. If a [Skill Points] bond original member has Nobility, their enemy-targeted Basic also triggers Assault. Off-field: CRIT Rate +100%, CRIT DMG +360%/400%/440%; after Cerydra acts, restore 1/2/4 SP. Assault copies the triggering enemy-targeted Skill (or the Basic for a Skill Points original member), then consumes 6 Charge and reverts Nobility to Merit." }
          ]
        },
        off: {
          empowerment: "Levée en Masse: Off-field Cerydra acts at 200%/250%/300% Speed, grants Merit to the current front-line ally, and generates SP. Merit gives ATK +18%/24%/30% of Cerydra's ATK; Charge reaches 6 -> Nobility (Skill CRIT DMG +72%/96%/120%, All-Type RES PEN +10.0%). A Nobility holder's enemy-targeted Skill triggers Assault; a Skill Points bond original member with Nobility triggers it on an enemy-targeted Basic. Assault copies that action, consumes 6 Charge and reverts Nobility to Merit. Changing the Merit target clears Merit/Nobility and resets Charge. Off-field Cerydra has CRIT Rate +100% and CRIT DMG +360%/400%/440%, and restores 1/2/4 SP after acting.",
          abilities: [
            { slot: "Skill", name: "Promotion: Every Soldier May Lead", text: "Auto-targets a front-line ally. Grants Merit (ATK +18%/24%/30% of Cerydra's ATK) and 1 Charge; if the target already had Merit, gain an extra 1/2/3 Charge. At 6 Charge, upgrade Merit to Nobility: Skill CRIT DMG +72%/96%/120% and All-Type RES PEN +10.0%, while still counting as Merit. Off-field SP cost 0." },
            { slot: "Talent", name: "Glory to Caesar", text: "Merit holders gain ATK +18%/24%/30% of Cerydra's ATK. When a Merit holder uses Basic or Skill, Cerydra gains 1 Charge; when a Merit holder attacks, Cerydra deals 120%/180%/360% ATK Wind additional damage. During Assault Cerydra cannot gain Charge." },
            { slot: "Talent", name: "Majesty of the Sovereign", text: "Off-field: CRIT Rate +100%, CRIT DMG +360%/400%/440%; after Cerydra acts, restore 1/2/4 SP. A [Skill Points] bond original member holding Nobility may trigger Assault with an enemy-targeted Basic. Assault copies the triggering action, consumes 6 Charge and reverts Nobility to Merit." }
          ]
        }
      }
    },
    {
      id: "fugue",
      name: "Fugue",
      cost: 3,
      element: "Fire",
      path: "Nihility",
      position: "off",
      bonds: ["Xianzhou", "Break"],
      stats: { hp: 1300, atk: 650, def: 450, spd: 105 },
      combat: fugueKit(),
      note: "Off-field passive. The zero-sum page lists only the Ultimate and Talent; energy 65/130 and the 20 Toughness ultimate value are taken from HSR base because the zero-sum page does not show them. Cloudfire is a second toughness bar at 50% of max Toughness: it is untouched until the base bar breaks, can then be reduced, and its depletion deals Break DMG again and emits a secondary afterBreak. The team ignores weakness at 50% of normal Toughness reduction; Fugue's own Ultimate is exempt and uses full Toughness damage. The zero-sum team superbreak is 100%/160%/240%, but the engine's superbreak model is Max-HP based, so this template implements it as 5% Max HP × (attack Toughness after the 50% rule / 30) × the 100/160/240% star scale. Energy is accumulated globally across enemy Toughness reductions, 5 Energy per 10, rather than per target. [Break] bond effects are not modelled. Cloudfire is an extra toughness bar, not a status.",
      slots: {
        off: {
          empowerment: "Searing Embers: While Fugue is present, every enemy gains Cloudfire equal to 50% of its max Toughness. The squad ignores Weakness to reduce Toughness at 50% of the normal value; Fugue's own Ultimate is exempt. After the base Toughness breaks, Cloudfire can be reduced; when it reaches 0 the target takes Weakness Break DMG again. Attacks on a Weakness-Broken enemy convert the attack's Toughness reduction into superbreak damage at 100%/160%/240%; in this remake that is approximated as 5% Max HP × (adjusted Toughness / 30) × scale. Fugue restores 5 Energy for every 10 cumulative enemy Toughness reduction and auto-casts her Ultimate at full Energy. The Ultimate deals 200%/300%/400% ATK Fire to all enemies, reduces Toughness while ignoring Weakness, and applies +35%/45%/60% DMG Taken for 2 turns.",
          abilities: [
            { slot: "Ultimate", name: "Yang Flame Illuminates the World, Li Fire Fills All", text: "At full Energy (130), deals 200%/300%/400% ATK Fire DMG to all enemies, reduces their Toughness while ignoring Weakness, and triggers Fire Weakness Break. All enemies take +35%/45%/60% DMG for 2 turns. Whenever enemy Toughness is reduced by 10 cumulative points, restore 5 Energy." },
            { slot: "Talent", name: "Blessings Abound, Virtue Spreads", text: "This zero-sum version gives enemies Cloudfire equal to 50% of max Toughness. It can be reduced only after the base Toughness bar breaks; when Cloudfire reaches 0, the enemy takes Weakness Break DMG again. The squad's attacks reduce Toughness while ignoring Weakness at 50% of the normal value. Attacks on a Weakness-Broken enemy convert the attack's Toughness reduction into 100%/160%/240% superbreak damage." }
          ]
        }
      }
    },
    {
      id: "silverwolf999",
      name: "Silver Wolf LV.999",
      cost: 3,
      element: "Imaginary",
      path: "Elation",
      position: "on",
      bonds: ["Stellaron Hunters", "Elation", "Headliner"],
      deferred: true,
      stats: { hp: 1200, atk: 750, def: 450, spd: 110 },
      combat: undefined,
      _deferredCombat: silverWolfLv999Kit(),
      note: "Deferred: Elation/Aha implementation; currently uses the generic slice profile. On-field Elation template. The zero-sum page lists only Talents; Basic 100% and Skill 160% AoE +5 Punchline are HSR base placeholders, and the Elation Skill, transformation, Ultimate and Aha stat-copy mechanics are not implemented. Hidden Score starts at 20/40/60 by star and rises 1:1 from Punchline gained (HSR base), capped at 300. The zero-sum 180-point damage increase is applied as +40% DMG whenever Hidden Score is at least 180; this is a proxy because there is no transformation state. The tier cap increase, Aha stat buffs during Basic/Elation Skill and the independent Headliner bond's effect are not modelled; Headliner was added to the independent-bond dataset from the zero-sum page.",
      slots: {
        on: {
          empowerment: "Keyboard Attack: Hidden Score starts at 20/40/60 by star and gains Hidden Score equal to all Punchline gained, capped at 300. At 180+ Hidden Score, Silver Wolf LV.999 gains +40% DMG (transformation proxy). Hidden Score is shown under her unit; no Ultimate is implemented. The Aha stat bonuses during Basic and Elation Skill, the Elation Skill, transformation and Ultimate are not yet implemented.",
          abilities: [
            { slot: "Basic ATK", name: "System Warning", text: "Placeholder HSR-base Basic: deals 100% ATK Imaginary DMG to one enemy and gains 10 shared Punchline." },
            { slot: "Skill", name: "Keyboard Attack", text: "Placeholder HSR-base Skill: deals 160% ATK Imaginary DMG to all enemies, costs 1 SP and gains 5 shared Punchline." },
            { slot: "Talent", name: "Hidden Stage", text: "Hidden Score max tier is increased by 1. On entering battle, gain 20/40/60 Hidden Score by star. At 180+ Hidden Score during transformation, Silver Wolf LV.999 gains +40% DMG. This remake applies the +40% whenever Hidden Score is 180+ because transformation is not implemented." },
            { slot: "Talent", name: "Hacker's Laughter", text: "While casting an Elation Skill, gain 100% of Aha's front/back strength increase, DMG, Lucky Strike Rate, Lucky Strike DMG, Break Efficiency and Break Effect. While casting a Basic ATK, gain 60%/70%/80% of those values. The Aha stat-copy system is not implemented in this remake." }
          ]
        }
      }
    },
    {
      id: "phainon",
      name: "Phainon",
      cost: 3,
      element: "Physical",
      path: "Destruction",
      position: "on",
      bonds: ["Deliverer / Savior"],
      stats: { hp: 1300, atk: 800, def: 450, spd: 105 },
      combat: phainonKit(),
      note: "On-field template. The zero-sum page is under construction and lists only the Talent: battle start with 4 Coreflame, during transformation Khaslana's extra-turn speed scales with the character's speed increase, and each other front-line ally's star raises Phainon's front-line strength by 40%/80%/120%. Basic 50% single, Skill 150% main/60% adjacent, Coreflame max 12, Skill +2 Coreflame, the 12-Coreflame Ultimate transformation, 8 extra turns and +3 Coreflame after transformation are HSR base. The transformation does not remove other allies, does not grant all-enemy Physical Weakness, does not implement the final hit, and its 8 extra turns use normal speed rather than 60% base speed / the zero-sum speed scaling. The normal turn and 7 extra turns follow the Ultimate, yielding 8 actions. Front-line strength, the star-scaling Talent sentence and the independent Deliverer/Savior bond effect are not modelled; the bond is listed.",
      slots: {
        on: {
          empowerment: "Coreflame: Start with 4 Coreflame. Each Skill grants +2 Coreflame (not while transformed), up to 12. At 12 Coreflame, the Ultimate transforms Phainon into Khaslana, granting 8 extra turns; when those end, Phainon returns and gains +3 Coreflame. Basic 50% ATK single; Skill 150% ATK main and 60% adjacent. The zero-sum transformation speed scaling, star-based front strength and other-ally removal are not implemented.",
          abilities: [
            { slot: "Basic ATK", name: "Stride to Deliverance", text: "Placeholder HSR-base Basic: deals 50% ATK Physical DMG to one enemy." },
            { slot: "Skill", name: "Let There Be Light", text: "Placeholder HSR-base Skill: gains 2 Coreflame, deals 150% ATK Physical DMG to one enemy and 60% to adjacent enemies." },
            { slot: "Ultimate", name: "Eternal Flame, Bearing the World", text: "Consumes 12 Coreflame. Transforms into Khaslana and grants 8 extra turns; after the transformation ends, gain 3 Coreflame. The zero-sum speed/extra-turn and ally-removal mechanics are not implemented." },
            { slot: "Talent", name: "Bearing Hope", text: "At battle start, gain 4 Coreflame. During transformation, Khaslana's extra-turn speed scales with Phainon's speed increase. Each star of every other front-line ally raises Phainon's front-line strength by 40%/80%/120%. The front strength and speed scaling are not implemented in this remake." }
          ]
        }
      }
    },
    {
      id: "luocha",
      name: "Luocha",
      cost: 4,
      element: "Imaginary",
      path: "Abundance",
      position: "off",
      bonds: ["Galactic Voyager", "Heal"],
      stats: { hp: 1300, atk: 650, def: 450, spd: 105 },
      combat: luochaKit(),
      note: "Off-field skill-only healer. The zero-sum page is under construction and lists only Skill and Talent; there is no Basic or Ultimate. Cycle of Life is implemented as a team DMG status plus an afterHit heal rather than a literal Zone object, and its heal is throttled once per action. The Skill auto-targets the lowest current HP% front-line ally, heals 64%/96%/128% ATK + 400/600/800, cleanses 1 debuff and grants 1 First Aid (max 4). First Aid starts at 0; when a front-line ally is at 50% HP or less, a stack is consumed for a Skill-equivalent heal and cleanse. Off-field speed is 200%/250%/300%. The field DMG buff is 30%/60%/120%, and its attack heal is 32%/48%/64% ATK + 400/600/800 for the attacker and 16%/24%/32% ATK + 200/300/400 for other front-line allies.",
      slots: {
        off: {
          empowerment: "Cycle of Life: Battle start deploys the field, increasing squad DMG by 30%/60%/120%. Whenever a front-line ally attacks an enemy, heal that attacker for 32%/48%/64% ATK + 400/600/800 and other front-line allies for 16%/24%/32% ATK + 200/300/400 (once per action). White Flower's Wish heals the lowest-HP% front-line ally, cleanses 1 debuff and grants 1 First Aid (max 4). At 50% HP or less, a front-line ally immediately consumes 1 First Aid for a Skill-equivalent heal and cleanse. Acts at 200%/250%/300% speed. No Basic, Ultimate or Energy.",
          abilities: [
            { slot: "Skill", name: "White Flower's Wish", text: "Auto-targets the lowest current HP% front-line ally. Heals 64%/96%/128% ATK + 400/600/800, cleanses 1 debuff, and grants 1 First Aid (max 4). At 50% HP or less, a front-line ally immediately consumes 1 First Aid for the same heal and cleanse." },
            { slot: "Talent", name: "Cycle of Life", text: "At battle start, deploy a field that raises squad DMG by 30%/60%/120%. After a front-line ally attacks an enemy, heal the attacker for 32%/48%/64% ATK + 400/600/800 and other front-line allies for 16%/24%/32% ATK + 200/300/400. This healing triggers once per action." }
          ]
        }
      }
    },
    {
      id: "yanqing",
      name: "Yanqing",
      cost: 4,
      element: "Ice",
      path: "The Hunt",
      position: "off",
      bonds: ["Xianzhou", "Wolf Hunt", "Debuff"],
      stats: { hp: 1100, atk: 750, def: 400, spd: 105 },
      combat: yanqingKit(),
      note: "Off-field skill-only kit with an Ultimate and no Basic. The zero-sum page gives Skill, Ultimate and Talent; Max/starting Energy 140/70 are HSR base because the page does not show them. The Skill freezes at 120% base chance for 1 turn, implemented deterministically because the engine has no Effect RES; Frozen skips the enemy's next turn and is removed on that skip, with no Freeze DoT. Other squad members applying a debuff restore 15 Energy once per action (status and DoT events are both watched; Yanqing's own debuff is excluded). Off-field speed is 200%/250%/300%. A full-Energy Ultimate is auto-cast on Yanqing's off-field turn, replacing that Skill; it is not immediate. The Debuff Bond's own effects are not modelled.",
      slots: {
        off: {
          empowerment: "Sword Heart Clarity: Yanqing has +80% CRIT Rate and +80%/100%/120% CRIT DMG. His Skill deals 600%/750%/1080% ATK Ice DMG to one enemy, freezes it for 1 turn at 120% base chance, and restores 30 Energy. When another squad member applies a debuff, Yanqing restores 15 Energy (once per action). At full Energy he casts Heavenly River on his off-field turn, dealing 1600%/2000%/2880% ATK Ice DMG to all enemies. Acts at 200%/250%/300% speed.",
          abilities: [
            { slot: "Skill", name: "Remote Strike at Three Feet of Water", text: "Deals 600%/750%/1080% ATK Ice DMG to one enemy, freezes the target for 1 turn with 120% base chance, and restores 30 Energy." },
            { slot: "Ultimate", name: "Heavenly River", text: "Costs 140 Energy. Deals 1600%/2000%/2880% ATK Ice DMG to all enemies." },
            { slot: "Talent", name: "Sword Heart Clarity", text: "Gain Soulsteel Sync: CRIT Rate +80% and CRIT DMG +80%/100%/120%. When another squad member applies a debuff, restore 15 Energy once per action." }
          ]
        }
      }
    },
    {
      id: "gepard",
      name: "Gepard",
      cost: 4,
      element: "Ice",
      path: "Preservation",
      position: "on",
      bonds: ["Belobog", "Shield"],
      stats: { hp: 1400, atk: 600, def: 650, spd: 100 },
      combat: gepardKit(),
      note: "On-field passive tank with no Basic, Skill or Ultimate. The zero-sum page lists two Talents. Winter Counterattack grants 40%/60%/80% DEF + 200/300/400 shield to front-line allies at battle start; only the battle-start trigger is implemented (no wave/boss-phase trigger) and the source's 3-turn shield duration is not modelled because the engine shield pool does not expire. Each enemy attack action grants 1 Charge (throttled once per action); at 4 Charge, Gepard immediately counters all enemies for 600%/960%/1800% DEF + 200%/250%/300% of total squad shields. The counter is converted to an ATK multiplier internally so the normal damage formula can apply it. Proud Bearing increases ATK by 40%/80%/120% for any player whose current shield exceeds Max HP; this is a dynamic check at ATK calculation.",
      slots: {
        on: {
          empowerment: "Fortress Ambition: At battle start, shield every front-line ally for 40%/60%/80% DEF + 200/300/400. Each enemy attack grants 1 Charge (once per enemy action); at 4 Charge, immediately counter all enemies for 600%/960%/1800% DEF + 200%/250%/300% of the squad's total shields and consume the Charge. Any player whose shield exceeds their Max HP gains +40%/80%/120% ATK. Gepard is passive, never takes turns, and has no Basic, Skill or Ultimate.",
          abilities: [
            { slot: "Talent", name: "Winter Counterattack", text: "At battle start, grant every front-line ally a shield equal to 40%/60%/80% of Gepard's DEF + 200/300/400. After an enemy attacks, gain 1 Charge; at 4 Charge, immediately consume all Charge and deal 600%/960%/1800% DEF + 200%/250%/300% of the squad's total shields to all enemies. The source's wave-start/boss-phase trigger and 3-turn shield duration are not implemented." },
            { slot: "Talent", name: "Proud Bearing", text: "Any player whose current shield exceeds their Max HP gains +40%/80%/120% ATK." }
          ]
        }
      }
    },
    {
      id: "fuxuan",
      name: "Fu Xuan",
      cost: 4,
      element: "Quantum",
      path: "Preservation",
      position: "off",
      bonds: ["Xianzhou", "Heal", "Quantum Resonance"],
      stats: { hp: 1150, atk: 650, def: 650, spd: 100 },
      combat: fuxuanKit(),
      note: "Off-field passive support with no Basic, Skill or Ultimate. The zero-sum page is under construction and lists two Talents. Great Divination Array reduces damage taken by front-line characters by 10%/15%/20% and splits it evenly among all living front-line allies; team Lucky Strike DMG is +18%/24%/30% + 6%/8%/10% × Synchronized Frequency. Synchronized Frequency is approximated as the count of squad members with the Quantum Resonance bond; the bond's own enemy-damage-taken effect is not modelled and the team Lucky DMG is snapshotted at battle start. Flips start at 0, gain 1 per 5/3/1 enemy defeats by star (boss phase changes not modelled), and cap at 3. While any Flip exists, players cannot be reduced below 1 HP; a front-line ally below 30% HP consumes 1 Flip to heal every front-line ally for 60%/80%/100% of their missing HP. No Basic, Ultimate or Energy. The damage share is an equal split; target-specific reductions apply after the split, and the low-HP heal is not throttled.",
      slots: {
        off: {
          empowerment: "Great Divination Array: At battle start, front-line characters take 10%/15%/20% less damage and that damage is split among all living front-line allies. Team Lucky Strike DMG increases by 18%/24%/30% + 6%/8%/10% × Synchronized Frequency (approximated by the number of Quantum Resonance bond members). Flips start at 0, max 3, and are gained after every 5/3/1 enemy defeats by star. While Fu Xuan has a Flip, players cannot fall below 1 HP. When a front-line ally is below 30% HP, consume 1 Flip to heal every front-line ally for 60%/80%/100% of their missing HP. Fu Xuan is passive, never takes turns, and has no Basic, Skill, Ultimate or Energy.",
          abilities: [
            { slot: "Talent", name: "Universal Matrix of Prescience", text: "At battle start, open the Great Divination Array: front-line characters take 10%/15%/20% less damage, damage is shared evenly among living front-line allies, and team Lucky Strike DMG increases by 18%/24%/30% + 6%/8%/10% × Synchronized Frequency. Synchronized Frequency is approximated by the number of Quantum Resonance members." },
            { slot: "Talent", name: "The Dao Moves in Reverse", text: "Gain 1 Flip for every 5/3/1 enemy targets defeated (by star) or on a boss phase change, up to 3; boss phase changes are not modelled. While Fu Xuan has a Flip, players cannot be reduced below 1 HP. When a front-line ally's HP falls below 30%, consume 1 Flip and heal all front-line allies for 60%/80%/100% of their missing HP." }
          ]
        }
      }
    },
    {
      id: "silverwolf",
      name: "Silver Wolf",
      cost: 4,
      element: "Quantum",
      path: "Nihility",
      position: "both",
      bonds: ["Stellaron Hunters", "Quantum Resonance"],
      stats: { hp: 1150, atk: 650, def: 450, spd: 110 },
      combat: { on: silverWolfKit("on"), off: silverWolfKit("off") },
      note: "Both positions, skill-only, no Basic, Ultimate or Energy. The zero-sum page marks Silver Wolf as an Expert Advisor; the advisor slot is not modelled, so she is a normal both-position unit. The front group lists only the Fatal Defect Talent, while the off-field group adds the 3 Defect types, global enemy DEF reduction and weakness transfer; this template applies that full package in both positions for consistency. Weakness and all-type RES base chances are deterministic. Elemental and all-type RES reductions are approximated as DMG Taken, with the elemental RES reduction only when the added weakness is new. The added weakness uses the first squad member's element. Defect types are random, last 3 turns, and Fatal Defect is computed from the number of active Defects and the squad's Quantum Resonance member count (Synchronized Frequency approximation). Weakness transfer prioritizes boss enemies.",
      slots: {
        on: {
          empowerment: "Full-Scope Ban: The Skill adds the first squad member's element as a Weakness to every enemy for 3 turns, reduces all-type RES for 2 turns and deals 262%/328%/472% ATK Quantum DMG to all enemies. An added new weakness also applies a 20% elemental RES reduction. Every hit enemy receives a random Defect for 3 turns: ATK -10%/12%/15%, DEF -8%/10%/12% or SPD -6%/7%/8%. Fatal Defect increases damage taken per active Defect by 3%/6%/9% + 1%/2%/3% × Synchronized Frequency. All enemies have DEF reduced by 30%/40%/60%. Enemy defeats transfer Silver Wolf's Weakness to a living enemy without it, prioritizing bosses. Expert Advisor slot is not modelled.",
          abilities: [
            { slot: "Skill", name: "Is Change Permitted?", text: "Adds the first squad member's element as a Weakness to all enemies for 3 turns, reduces all-type RES by 12.3%/16.5%/27.5% for 2 turns, and deals 262%/328%/472% ATK Quantum DMG to all enemies. New Weaknesses also reduce the matching elemental RES by 20%. Each hit enemy receives 1 random Defect for 3 turns." },
            { slot: "Talent", name: "Algorithm Flaw", text: "Each active Defect increases the enemy's DMG taken by 3%/6%/9% + 1%/2%/3% × Synchronized Frequency (Fatal Defect). When a Defect is removed, its Fatal Defect contribution disappears." },
            { slot: "Talent", name: "Waiting for Program Response", text: "After attacking, implant 1 random Defect on each hit enemy for 3 turns. Enemies have DEF reduced by 30%/40%/60%. When an enemy with Silver Wolf's Weakness is defeated, transfer that Weakness to a living enemy without it, prioritizing bosses." }
          ]
        },
        off: {
          empowerment: "Full-Scope Ban (Off-Field): Acts at 200%/250%/300% speed. The Skill adds the first squad member's element as a Weakness to the selected enemy for 3 turns, reduces all-type RES by 13%/18%/30% for 2 turns, and deals 480%/600%/864% ATK Quantum DMG to all enemies. New Weaknesses also reduce matching elemental RES by 20%. Every hit enemy receives a random Defect for 3 turns. Fatal Defect adds 3%/6%/9% + 1%/2%/3% × Synchronized Frequency DMG Taken per active Defect. All enemies have DEF reduced by 30%/40%/60%; Weakness transfers on enemy defeat, prioritizing bosses. Expert Advisor slot is not modelled.",
          abilities: [
            { slot: "Skill", name: "Is Change Permitted?", text: "Adds the first squad member's element as a Weakness to the selected enemy for 3 turns, reduces all-type RES by 13%/18%/30% for 2 turns, and deals 480%/600%/864% ATK Quantum DMG to all enemies. New Weaknesses also reduce the matching elemental RES by 20%. Each hit enemy receives 1 random Defect for 3 turns." },
            { slot: "Talent", name: "Algorithm Flaw", text: "Each active Defect increases the enemy's DMG taken by 3%/6%/9% + 1%/2%/3% × Synchronized Frequency (Fatal Defect)." },
            { slot: "Talent", name: "Waiting for Program Response", text: "After attacking, implant 1 random Defect on each hit enemy for 3 turns: ATK -10%/12%/15%, DEF -8%/10%/12% or SPD -6%/7%/8%. Enemies have DEF reduced by 30%/40%/60%. Enemy defeats transfer Silver Wolf's Weakness to a living enemy without it, prioritizing bosses." }
          ]
        }
      }
    },
    {
      id: "robin",
      name: "Robin",
      cost: 4,
      element: "Physical",
      path: "Harmony",
      position: "off",
      bonds: ["The Planet of Festivities", "Follow-Up ATK"],
      stats: { hp: 1150, atk: 650, def: 450, spd: 100 },
      combat: robinKit(),
      note: "Off-field skill-only support with no Basic, Ultimate or Energy. The zero-sum page lists Skill and Ultimate. Aria of the Feather is a battle-start team DMG aura (+30%/45%/60%, bond members double, until battle end). Her action is implemented as a skill that enters Concerto: all front-line allies immediately act (extra-turn priority), the squad gains ATK equal to 16%/20%/26% of Robin's ATK + 150/200/250 (bond members double), and a Concerto countdown is created at 200 SPD. After each squad attack action, Robin deals 2 extra Physical hits of 120%/150%/216% ATK to random enemies with fixed 100% CRIT Rate and 150%/200%/250% CRIT DMG; this is throttled once per action instead of once per hit. While Concerto is active Robin is passive and does not act; when the countdown ends she exits, the team ATK buff is removed, and she immediately acts again. Bond-member double is approximated as any shared bond name. The extra hits are not marked as follow-up damage in the engine, and control immunity is not modelled.",
      slots: {
        off: {
          empowerment: "Concerto: Aria of the Feather is applied at battle start: squad DMG +30%/45%/60% until battle end, doubled for bond members. Acting at 100%/125%/150% speed, Robin enters Concerto, immediately advancing all front-line allies, granting squad ATK equal to 16%/20%/26% of Robin's ATK + 150/200/250 (bond members double), and placing a 200-SPD Concerto countdown. While active, Robin is passive. After each squad attack action, Robin deals 2 Physical additional hits of 120%/150%/216% ATK to random enemies with fixed 100% CRIT Rate and 150%/200%/250% CRIT DMG. When the countdown ends, Robin exits Concerto and immediately acts. No Basic, Ultimate or Energy.",
          abilities: [
            { slot: "Skill", name: "Aria of the Feather", text: "Applied at battle start: squad DMG +30%/45%/60% until battle end; bond members receive double. This is passive and does not consume an action." },
            { slot: "Ultimate", name: "Thousand-Voiced Refrain, Fugue of Stars", text: "Enters Concerto. All front-line allies immediately act. Squad ATK increases by 16%/20%/26% of Robin's ATK + 150/200/250 (bond members double). Creates a 200-SPD Concerto countdown. After each squad attack action, Robin deals 2 Physical hits of 120%/150%/216% ATK to random enemies with fixed 100% CRIT Rate and 150%/200%/250% CRIT DMG. While in Concerto Robin is passive; when the countdown ends, Robin exits and immediately acts." }
          ]
        }
      }
    },
    {
      id: "boothill",
      name: "Boothill",
      cost: 4,
      element: "Physical",
      path: "Hunt",
      position: "on",
      bonds: ["Galaxy Ranger", "Break"],
      stats: { hp: 1150, atk: 700, def: 450, spd: 110 },
      combat: boothillKit(),
      note: "On-field Break DPS. The zero-sum page lists an enhanced Basic and two Talents but references Standoff and an Ultimate; an HSR-base normal Basic, Skill and Ultimate are added as flagged remake placeholders so those mechanics function. The Skill enters Standoff for 2 turns, locks the Skill, makes the target take +30% DMG, and cannot regenerate Energy; taunt and the 15% reciprocal Boothill damage-taken effect are not modelled. The enhanced Basic is available only in Standoff, adds Physical Weakness for 2 turns, deals 264% ATK plus 2/3/5 extra hits at 60%/75%/100% to random unhit enemies, and cannot recover Skill Points. Normal Basic is the HSR 110% placeholder. The Ultimate applies Physical Weakness for 2 turns, deals 400% ATK, delays the target by 40% and reduces toughness by 30 + 20/40/60. Advantage Pocket starts at 1, caps at 3, and gains 1 when the Standoff target is broken or defeated. Each Pocket raises enhanced Basic toughness damage by 50%; on a Basic that leaves the Standoff target broken, all broken enemies take 61%/105%/148% of Boothill's Physical Break damage by Pocket stack. That Break damage uses the engine's 10% Max-HP break formula and does not model the 16× base-toughness cap. Stat values, Energy and the HSR-base pieces are remake placeholders.",
      slots: {
        on: {
          empowerment: "Standoff Duel: Skill enters Standoff with one enemy for 2 turns, taunts it (not modelled), gives the target +30% DMG taken, locks the Skill and sets Advantage Pocket to the Standoff target. The enhanced Basic is only usable in Standoff; it adds Physical Weakness, deals 264% ATK plus 2/3/5 extra hits and cannot recover SP. Each Advantage Pocket adds 50% enhanced Basic toughness damage; breaking/defeating the Standoff target grants +1 Pocket. If the enhanced Basic leaves the target broken, all broken enemies take 61%/105%/148% of Boothill's Physical Break damage by Pocket stack. Ultimate: Physical Weakness, 400% ATK, 40% delay, +20/40/60 toughness. Start with 1 Pocket; normal Basic and HSR-base Skill/Ultimate are remake placeholders.",
          abilities: [
            { slot: "Basic", name: "Fanning the Hammer", text: "Enhanced Basic only: adds Physical Weakness for 2 turns, deals 264% ATK Physical DMG and 2/3/5 extra hits of 60%/75%/100% damage and toughness to random unhit enemies. Cannot recover SP; only target the Standoff enemy." },
            { slot: "Basic", name: "Sizzling Steel Link", text: "HSR-base placeholder: 110% ATK Physical DMG to one enemy and +1 SP when not in Standoff." },
            { slot: "Skill", name: "Sizzlin' Tango", text: "Enters Standoff with one enemy for 2 turns (decrements at the start of Boothill's turn), locks the Skill, makes the target taunt (not modelled) and gives it +30% DMG taken. Cannot regenerate Energy. When the target is broken or defeated, gain 1 Advantage Pocket and exit Standoff." },
            { slot: "Ultimate", name: "Dust Devil's Sunset Rodeo", text: "Applies Physical Weakness for 2 turns, deals 400% ATK Physical DMG, delays the target by 40%, and reduces its toughness by 30 + 20/40/60. HSR-base placeholder values." },
            { slot: "Talent", name: "Advantage Opener", text: "Start with 1 Advantage Pocket. When casting the Ultimate, additionally reduce the target's toughness by 20/40/60." },
            { slot: "Talent", name: "Five Beans in the Wheel", text: "Advantage Pocket caps at 3. Each stack increases enhanced Basic toughness damage by 50%. During an enhanced Basic, if the Standoff target is Weakness-Broken, all Weakness-Broken enemies take 61%/105%/148% of Boothill's Physical Break damage by Pocket stack. The 16× base-toughness cap is not modelled." }
          ]
        }
      }
    },
    {
      id: "evernight",
      name: "Evernight",
      cost: 4,
      element: "Ice",
      path: "Remembrance",
      position: "both",
      bonds: ["Night Demigod", "Bloodflame"],
      stats: { hp: 1200, atk: 650, def: 450, spd: 100 },
      combat: { on: evernightKit("on"), off: evernightKit("off") },
      note: "Both positions, passive, no Basic, Skill, Ultimate or Energy. On-field has only the team CRIT DMG/Lucky Strike DMG talent. Off-field summons the memosprite Night (50% of Evernight's Max HP, 200%/250%/300% of her SPD, +35% CRIT Rate); both start at 1% HP and +35% CRIT Rate. The team buff counts living players plus living summons at battle start, then remains static. Night's normal skill deals 100%/125%/180% of its Max HP plus one extra 20%/25%/36% hit per 4 Memory, then heals both for 50% of their own Max HP and grants 8 Memory. Other memosprites acting and front-line damage grant 2 Memory and heal both for 5%; HP-consumption triggers are not modelled, and front-line damage is throttled once per action. At 16 Memory Night gets an extra turn and casts Dream, Loss, Like Dew, consuming all Memory, dealing 24%/30%/43.2% of its Max HP per Memory to the main target and 12%/15%/21.6% to others, setting both HP to 1, and permanently entering Darkest Night: enemies take +30%/35%/40% DMG and Evernight/Night deal +60%/80%/100% DMG. The enemy debuff applies only to enemies alive at that moment, and the extra turn does not run the normal turn-end heal/Memory gain. Night's Max-HP scaling uses its Max HP as its ATK in the engine.",
      slots: {
        on: {
          empowerment: "Dreams of Everyone: For each living player and summon target, the squad gains +3%/5%/8% CRIT DMG and +1%/2%/3% Lucky Strike DMG (snapshot at battle start). Evernight is passive and has no Basic, Skill, Ultimate, Energy or memosprite on-field.",
          abilities: [
            { slot: "Talent", name: "Dreams of Everyone", text: "For each current squad target, the squad gains +3%/5%/8% CRIT DMG and +1%/2%/3% Lucky Strike DMG. This template snapshots the target count at battle start and counts living players plus living summons." }
          ]
        },
        off: {
          empowerment: "Long Night: Summons Night at battle start. Night has 50% of Evernight's Max HP, 200%/250%/300% of her SPD and +35% CRIT Rate; both start at 1% HP and +35% CRIT Rate. Team CRIT DMG +3%/5%/8% and Lucky Strike DMG +1%/2%/3% per living player/summon (snapshot). Night's turn deals 100%/125%/180% of its Max HP plus 20%/25%/36% per 4 Memory, then heals both 50% of their own Max HP and gives 8 Memory. Other memosprites acting and front-line damage give 2 Memory and heal 5%. At 16 Memory Night gets an extra turn for Dream, Loss, Like Dew: consumes all Memory, deals 24%/30%/43.2% per Memory to the main target and 12%/15%/21.6% to others, sets both HP to 1 and permanently enters Darkest Night (+30%/35%/40% enemy DMG taken, +60%/80%/100% Evernight/Night DMG).",
          abilities: [
            { slot: "Talent", name: "Tonight I Walk With You", text: "At battle start summon Night. Night has 50% of Evernight's Max HP and 200%/250%/300% of her SPD. Evernight and Night start at 1% HP and +35% CRIT Rate. Night's turn end heals both for 50% of their own Max HP and grants Evernight 8 Memory. At 16 Memory Night immediately gains an extra turn and casts Dream, Loss, Like Dew." },
            { slot: "Talent", name: "Deep Dive into the Sea of Memories", text: "When another character's memosprite acts, gain 2 Memory and heal both 5% Max HP. When a front-line ally takes damage or consumes HP, gain 2 Memory and heal both 5% Max HP, once per action. For each current squad target, the squad gains +3%/5%/8% CRIT DMG and +1%/2%/3% Lucky Strike DMG." },
            { slot: "Memosprite", name: "Night", text: "A full memosprite with its own HP, SPD and turn. It has 50% of Evernight's Max HP, 200%/250%/300% of her SPD and +35% CRIT Rate. Its Max-HP damage is scaled through its Max HP in this engine." },
            { slot: "Memosprite Skill", name: "Chasing Memories, Fluttering Like Rain", text: "Deals 100%/125%/180% of Night's Max HP as Ice DMG to one enemy, plus one extra 20%/25%/36% hit per 4 Memory. After attacking, Night heals itself and Evernight for 50% of their own Max HP and grants Evernight 8 Memory." },
            { slot: "Memosprite Skill", name: "Dream, Loss, Like Dew", text: "Consumes all Memory. For each Memory, deals 24%/30%/43.2% of Night's Max HP to the main target and 12%/15%/21.6% to other enemies. Then sets Evernight and Night to 1 HP and permanently enters Darkest Night: enemies take +30%/35%/40% DMG and Evernight/Night deal +60%/80%/100% DMG." }
          ]
        }
      }
    },
    {
      id: "hysilens",
      name: "Hysilens",
      cost: 4,
      element: "Physical",
      path: "Nihility",
      position: "on",
      bonds: ["Day Demigod", "DoT"],
      stats: { hp: 1150, atk: 700, def: 450, spd: 100 },
      combat: hysilensKit(),
      note: "On-field DoT DPS using the HSR base kit plus the zero-sum Deep Sea Echo modifier. HSR base: Basic 100% ATK; Skill 140% ATK all enemies and +20% DMG taken for 3 turns; Ultimate 110 Energy, 200% ATK all enemies, ATK -15%/DEF -25% for 3 turns, detonates all current DoTs at 150% of their original damage, restores 1 Skill Point, and opens a 3-turn Zone. HSR base Talent Sirenic Serenade: any ally attack applies one of Wind Shear/Bleed/Burn/Shock with priority on missing states, once per action per target; wind/fire/lightning are 25% ATK DoTs for 2 turns and Bleed is 20% target Max HP up to 25% Hysilens ATK for 2 turns. Deep Sea Echo (zero-sum modifier): Hysilens attacks apply 1 Echo stack (60%/100%/200% ATK Physical DoT, 2 turns); when a target with Echo is attacked, all Echo stacks detonate for 40% of their total damage on the target and first adjacent enemy, and one other random DoT detonates for 80%/120%/240% of its original damage, once per action per target. Zone: when an enemy in the Zone has a DoT and is attacked, or at its turn start, Hysilens deals 80% ATK Physical DoT, up to 8 triggers per Ultimate. The HSR Ultimate name/values and the exact multi-trigger per DoT rule are approximate; Echo uses a 2-turn placeholder and Zone triggers are throttled once per action/target.",
      slots: {
        on: {
          empowerment: "Sirenic Serenade: Any ally attack applies one of Wind Shear/Bleed/Burn/Shock (25% ATK for 2 turns; Bleed 20% Max HP capped at 25% ATK), prioritizing missing states. Skill: 140% ATK all enemies and +20% DMG taken for 3 turns. Ultimate: 110 Energy, 200% ATK all enemies, ATK -15%/DEF -25% for 3 turns, detonates all current DoTs at 150%, restores 1 SP and opens a 3-turn Zone. Zone: when a Zoned enemy with a DoT is attacked or starts its turn, Hysilens deals 80% ATK Physical DoT, up to 8 times. Deep Sea Echo: Hysilens attacks stack a 60%/100%/200% ATK Physical DoT; attacking an Echo target detonates all Echo stacks at 40% to the target and first adjacent enemy and one other DoT at 80%/120%/240%.",
          abilities: [
            { slot: "Basic", name: "Small Tune: Echoes in Still Water", text: "Deals 100% ATK Physical DMG to one enemy and recovers 1 Skill Point." },
            { slot: "Skill", name: "Overtone Hum: Chorus After Dark Tides", text: "Deals 140% ATK Physical DMG to all enemies and applies +20% DMG taken for 3 turns." },
            { slot: "Ultimate", name: "Deep Sea Resounding Waves, Soul-Devouring Dance", text: "Costs 110 Energy. Deals 200% ATK Physical DMG to all enemies, applies ATK -15% and DEF -25% for 3 turns, detonates all current DoTs at 150% of their original damage, restores 1 Skill Point and opens the Deep Sea Zone." },
            { slot: "Talent", name: "Sirenic Serenade", text: "When an ally attacks, inflict one of Wind Shear/Bleed/Burn/Shock on the target, prioritizing missing states, once per action per target. Wind Shear/Burn/Shock deal 25% ATK at turn start for 2 turns; Bleed deals 20% target Max HP (cap 25% Hysilens ATK) for 2 turns. HSR base Talent." },
            { slot: "Talent", name: "Song of the Sea", text: "Zero-sum modifier: after Hysilens attacks, apply 1 Deep Sea Echo stack (60%/100%/200% ATK Physical DoT for 2 turns). When an Echo target is attacked, all Echo stacks deal 40% of their total damage to the target and the first adjacent enemy, and one other random DoT deals 80%/120%/240% of its original damage, once per action per target." }
          ]
        }
      }
    },
    {
      id: "theherta",
      name: "The Herta",
      cost: 4,
      element: "Ice",
      path: "Erudition",
      position: "on",
      bonds: ["Cosmic Scholar", "AoE ATK"],
      stats: { hp: 1150, atk: 700, def: 450, spd: 100 },
      combat: theHertaKit(),
      note: "On-field Erudition DPS. The zero-sum page lists only the Puppet Battle Talent; HSR-base Basic, Skill, Ultimate and Interpretation Talent are added as flagged remake placeholders. The Herta starts with 0 Inspiration (max 4). Ultimate costs 220 Energy, deals 200% ATK to all enemies, grants 1 Inspiration and a 40%/60%/80% ATK buff for 3 turns and immediately advances her action. Her Skill is Hear Me Out when Inspiration is 0 and A Bold Idea when Inspiration is positive; A Bold Idea consumes 1 Inspiration, applies +8% per Interpretation stack to the main target and +4% to others (doubled with 2+ Erudition), resets the main target to 1 stack and triggers Puppet Battle. Hear Me Out hits the main target 3 times at 70%, the first adjacent target twice at 70%, then all enemies at 40%. A Bold Idea uses 80% for those hits. Every player/summon attack applies 1 Interpretation per target once per action, starting with 1 per enemy and capping at 42. Puppet Battle triggers 1/3/5 puppets at 50%/60%/100% ATK according to star, each puppet hitting all enemies, repeating 2 times plus 1 repeat per Herta star on the squad. Interpretation transfers, wave-start 25 stacks, Ultimate stack rearrangement, the Ultimate's ATK trace and the HSR '2 Erudition' stack application are not modelled.",
      slots: {
        on: {
          empowerment: "Puppet Battle: The Herta starts with 0 Inspiration (max 4). Ultimate (220 Energy) deals 200% ATK to all enemies, grants +40%/60%/80% ATK for 3 turns and 1 Inspiration, and immediately advances her action. With Inspiration, Skill becomes A Bold Idea: consumes 1 Inspiration, hits the main target 3 times and the first adjacent target twice at 80%, hits all enemies at 80% with +8%/4% per Interpretation stack (doubled with 2+ Erudition), resets the main target to 1 Interpretation, and triggers Puppet Battle (1/3/5 AoE puppets at 50%/60%/100% ATK, 2 repeats plus 1 per Herta star). Without Inspiration, Hear Me Out hits the main target 3 times at 70%, adjacent twice at 70%, and all enemies at 40%. Player/summon attacks apply 1 Interpretation per target once per action, max 42.",
          abilities: [
            { slot: "Basic", name: "What Are You Looking At?", text: "Deals 100% ATK Ice DMG to one enemy and +1 Skill Point. HSR-base placeholder." },
            { slot: "Skill", name: "Hear Me Out", text: "Deals 70% ATK Ice DMG to the main target 3 times, the first adjacent target 2 times, then all enemies once at 40% ATK. Applies 1 Interpretation per hit target once per action." },
            { slot: "Enhanced Skill", name: "A Bold Idea", text: "Consumes 1 Inspiration. Deals 80% ATK Ice DMG to the main target 3 times, the first adjacent target 2 times, and all enemies once; damage increases by 8% per main-target Interpretation stack for the main target and 4% for others, doubled with 2+ Erudition. Resets the main target to 1 Interpretation. Triggers Puppet Battle." },
            { slot: "Ultimate", name: "Told Ya! Magic Happens", text: "Costs 220 Energy. Deals 200% ATK Ice DMG to all enemies, grants +40%/60%/80% ATK for 3 turns, grants 1 Inspiration, and immediately advances The Herta's action. HSR-base placeholder; Interpretation rearrangement is not modelled." },
            { slot: "Talent", name: "Did You Get It?", text: "Enemies enter battle with 1 Interpretation (max 42). Player and summon attacks apply 1 Interpretation per target once per action. Enhanced Skill damage gains +8% per stack on the main target and +4% per stack on others, doubled with 2+ Erudition; the main target resets to 1 stack after A Bold Idea. Stack transfer on defeat and wave-start 25 stacks are not modelled." },
            { slot: "Talent", name: "Puppet Battle", text: "After A Bold Idea, 1/3/5 Herta puppets each deal 50%/60%/100% ATK Ice DMG to all enemies, repeating 2 times; each Herta star on the squad adds 1 repeat. The puppets are direct hits, not a tagged follow-up." }
          ]
        }
      }
    },
    {
      id: "remembrance_trailblazer",
      name: "Remembrance Trailblazer",
      cost: 4,
      element: "Ice",
      path: "Remembrance",
      position: "on",
      bonds: ["Express Cohort", "Energy"],
      stats: { hp: 1150, atk: 650, def: 450, spd: 100 },
      combat: remembranceTrailblazerKit(),
      note: "On-field Remembrance summoner. The zero-sum page lists only Mem's Baddies! Trouble! and the Strongest Cheer memosprite Talent; HSR-base Basic/Skill/Ultimate/Talent, Mem's Support and Mem's stats are flagged remake placeholders. Mem starts absent and is summoned by Skill or Ultimate; Mem has 80% of Trailblazer's Max HP + 640, 130 SPD and ATK inherited 1:1. Charge starts at 0: Basic +10%, Skill +10% when Mem is present, Ultimate +40%, and off-field allies' Energy recovery grants 1% per 20/20/10 Energy by star. At 100% Charge Mem immediately gets an extra turn, uses Lemme! Help You! to make a front-line ally act immediately and grant Mem's Support (30% True DMG for 3 turns), then immediately acts again with Baddies! Trouble!. Baddies! Trouble! makes 4 hits at 300%/360%/540% Mem ATK, with 50%/65%/75% chance to repeat up to 5 times (each repeat restores 5 Energy), then hits all enemies at 450%/540%/810% and applies DEF -25%/35%/50% for 2 turns. Mem's Support is a 30% True DMG add-on on attacks, not DoTs; its High-value target energy scaling is not modelled. The zero-sum off-field-only charge rule is used; the HSR base all-allies Energy rule is not.",
      slots: {
        on: {
          empowerment: "Mem's Cheer: Mem starts absent. Skill summons Mem (or heals 60% and grants 10% Charge if present); Ultimate summons Mem, grants 40% Charge and makes Mem deal 240% Mem ATK to all enemies. Basic deals 100% ATK and grants 10% Charge. Off-field allies' Energy recovery grants 1% Charge per 20/20/10 Energy. At 100% Charge Mem gets an extra turn for Lemme! Help You! (highest-ATK front-line ally acts immediately and gains 30% True DMG for 3 turns), then immediately acts with Baddies! Trouble!: 4 hits at 300%/360%/540% Mem ATK; 50%/65%/75% chance to repeat up to 5 times for +5 Energy each; final all-enemy 450%/540%/810% Mem ATK and DEF -25%/35%/50%. HSR-base active pieces and Mem's Support values are remake placeholders.",
          abilities: [
            { slot: "Basic", name: "Leave It to Me!", text: "Deals 100% ATK Ice DMG to one enemy, +1 Skill Point, and grants Mem 10% Charge. HSR-base placeholder." },
            { slot: "Skill", name: "I Choose You!", text: "Summons Mem. If Mem is already present, restores 60% of Mem's Max HP and grants 10% Charge. HSR-base placeholder." },
            { slot: "Ultimate", name: "Together, Mem!", text: "Costs 160 Energy. Summons Mem, grants 40% Charge, and makes Mem deal 240% Mem ATK Ice DMG to all enemies. HSR-base placeholder." },
            { slot: "Talent", name: "Almighty Companion", text: "Mem has 80% of Trailblazer's Max HP + 640, 130 SPD and 1:1 ATK; Mem's Support adds 30% True DMG to its holder's attacks for 3 turns. Mem's true damage is applied as a direct unmitigated hit after each attack instance; DoT true damage is not modelled." },
            { slot: "Talent", name: "Strongest Cheer", text: "Off-field allies' Energy recovery grants Mem 1% Charge per 20/20/10 Energy. At 100% Charge Mem acts immediately, casts Lemme! Help You!, and immediately acts again. HSR-base all-allies Energy charging and Mem's initial 50% summon Charge are not modelled." },
            { slot: "Memosprite", name: "Mem", text: "A full memosprite with its own HP, SPD and turn, summoned by Skill or Ultimate. Its Max HP is 80% of Trailblazer's Max HP + 640, its SPD is 130, and its ATK is inherited 1:1. Charge is 0-100%." },
            { slot: "Memosprite Skill", name: "Baddies! Trouble!", text: "4 hits at 300%/360%/540% Mem ATK to random enemies; 50%/65%/75% chance to repeat up to 5 times, restoring 5 Energy each repeat. Finally deals 450%/540%/810% Mem ATK to all enemies and applies DEF -25%/35%/50% for 2 turns." },
            { slot: "Memosprite Skill", name: "Lemme! Help You!", text: "At 100% Charge, makes the highest-ATK front-line ally act immediately and grants Mem's Support (30% True DMG for 3 turns). Then Mem immediately acts again and resets Charge." }
          ]
        }
      }
    },
    {
      id: "castorice",
      name: "Castorice",
      cost: 4,
      element: "Quantum",
      path: "Remembrance",
      position: "on",
      bonds: ["Night Demigod", "Bloodflame"],
      stats: { hp: 1300, atk: 650, def: 450, spd: 100 },
      combat: castoriceKit(),
      note: "On-field Remembrance DPS. The zero-sum page is under construction and lists the on-field Talent and enhanced Skill; HSR-base Basic, base Skill, Ultimate, Netherwing and its skills are flagged remake placeholders. New Bud is a 0-150000 resource (no Energy) filled by ally HP loss: the engine's HP values are scaled ×100 into New Bud, with 200%/120%/70%/30% extra for <=4/5/6/7 living players plus summons. While Netherwing is present, New Bud cannot be gained. Ultimate requires 150000 New Bud, summons Netherwing (165 SPD, 150000 Max HP, starts at 50% HP, lasts 3 turns) and applies Lost Netherland (+10%/15%/20% DMG taken approximation). Ally HP loss adds a 3-turn damage stack (+17%/26%/35% per stack, max 3) to Castorice and Netherwing and heals Netherwing by the HP lost. Basic deals 50% Max HP; base Skill costs 30% current HP and hits main/adjacent at 60%/75%/108% and 40%/50%/72% Max HP; enhanced Skill costs 50% current HP and deals 35%/52.5%/105% plus 52.5%/78.7%/157.5% Max HP to all enemies. Netherwing uses Breath Scorches the Shadow (25% Max HP, 12% Castorice Max HP to all) and Wail, Death's Herald on disappearance (6 random hits of 40% Max HP, heal 6% Max HP + 800). Soul Shards, overheal conversion, Breath repeat multipliers, dragon-HP-conversion from allies, and death by enemy damage triggering Wail are not modelled.",
      slots: {
        on: {
          empowerment: "Netherwing's Embrace: New Bud (0-150000) is gained from ally HP loss (×100 engine scaling) and fills Ultimate; Netherwing prevents New Bud gain. Ultimate summons Netherwing (165 SPD, 150000 HP at 50%, 3 turns) and applies Lost Netherland. Ally HP loss gives Castorice/Netherwing +17%/26%/35% DMG per stack (max 3, 3 turns) and heals Netherwing. Basic 50% Max HP. Base Skill costs 30% current HP and hits main/adjacent; enhanced Skill (Netherwing present) costs 50% current HP and hits all enemies for 35%/52.5%/105% + 52.5%/78.7%/157.5% Max HP. Netherwing Breaths for 25% HP and 12% Max HP all; on disappearance Wail hits 6×40% Max HP and heals 6% + 800. HSR-base parts are remake placeholders; Soul Shards and some conversions are not modelled.",
          abilities: [
            { slot: "Basic", name: "Lament, Nethersea's Ripple", text: "Deals Quantum DMG equal to 50% of Castorice's Max HP to one enemy and recovers 1 Skill Point. HSR-base placeholder." },
            { slot: "Skill", name: "Silence, Wraithfly's Caress", text: "Consumes 30% of all allies' current HP (leaves at least 1 HP), then deals 60%/75%/108% Max HP to the main target and 40%/50%/72% Max HP to the first adjacent enemy. HP loss fills New Bud and adds the damage-boost stack. HSR-base placeholder." },
            { slot: "Enhanced Skill", name: "Claws, Netherwing's Embrace", text: "With Netherwing present, consumes 50% of all allies' current HP, then Castorice and Netherwing deal 35%/52.5%/105% and 52.5%/78.7%/157.5% Max HP Quantum DMG to all enemies. HP loss heals Netherwing and adds damage-boost stacks but cannot fill New Bud while Netherwing is present." },
            { slot: "Ultimate", name: "Doomshriek, Dawn's Chime", text: "Requires 150000 New Bud. Summons Netherwing at 50% HP and 100% of max New Bud as its Max HP, with 165 SPD and 3 turns, and applies Lost Netherland (+10%/15%/20% DMG taken approximation) to all enemies. HSR-base placeholder; Soul Shards and exact RES reduction are not modelled." },
            { slot: "Talent", name: "Desolation Across Palms", text: "Every 1 HP lost by allies grants New Bud; Ultimate activates at 150000. Ally HP loss grants +17%/26%/35% DMG per stack to Castorice and Netherwing, max 3 stacks for 3 turns. New Bud gain is ×100 engine scaling and gets 200%/120%/70%/30% extra for <=4/5/6/7 living targets. Netherwing prevents New Bud gain; ally HP loss heals Netherwing by the same amount; Netherwing kills restore 15000 HP." },
            { slot: "Memosprite", name: "Netherwing", text: "A full memosprite with its own HP, 165 SPD, 150000 Max HP and 3-turn duration. Starts at 50% HP when summoned. Breath Scorches the Shadow consumes 25% Max HP and deals 12% Castorice Max HP to all enemies; disappearing casts Wail, Death's Herald for 6 random hits of 40% Max HP and heals all allies 6% Max HP + 800." }
          ]
        }
      }
    },
    {
      id: "topaz",
      name: "Topaz & Numby",
      cost: 5,
      element: "Fire",
      path: "Hunt",
      position: "off",
      bonds: ["IPC", "Follow-Up ATK"],
      stats: { hp: 1100, atk: 700, def: 450, spd: 100 },
      combat: topazKit(),
      note: "Off-field 5-cost Follow-Up unit. The zero-sum page lists Skill and Talent only; payment trouble hits all enemies for 1100%/1375%/5500% ATK Fire and, for each target hit, has a 30%/50%/100% chance to earn 1/1/5 bonus Gold, capped at 3/5/99 Gold per battle. Bonus Gold is carried out of combat into the run's Gold on victory through battleState.bonusGold and Run.finishBattle. The Talent applies Debt Proof (+50% DMG taken) to all enemies and advances Topaz's action by 8%/8%/50% after another squad attack (12%/12%/50% if it was a follow-up). The skill is considered a follow-up in the source but is not tagged as one in engine logs. IPC and Follow-Up bonds' own effects are not modelled.",
      slots: {
        off: {
          empowerment: "Payment Trouble?: Acts at 200%/250%/300% speed. Hits all enemies for 1100%/1375%/5500% ATK Fire; each target hit has a 30%/50%/100% chance to earn 1/1/5 bonus Gold, up to 3/5/99 per battle. Bonus Gold is awarded to the run on victory. Talent: all enemies enter with Debt Proof (+50% DMG taken); another squad attack advances Topaz's action by 8%/8%/50% (12%/12%/50% for a follow-up).",
          abilities: [
            { slot: "Skill", name: "Payment Trouble?", text: "Deals 1100%/1375%/5500% ATK Fire DMG to all enemies. Each target hit has a 30%/50%/100% chance to earn 1/1/5 bonus Gold, capped at 3/5/99 Gold per battle. Bonus Gold is carried into the run on victory." },
            { slot: "Talent", name: "Compound Interest", text: "All enemies start with Debt Proof, increasing DMG taken by 50%. After another squad target attacks, advance Topaz's action by 8%/8%/50%; if that attack was a follow-up, advance by 12%/12%/50%." },
            { slot: "Meta", name: "Battle Gold", text: "Gold earned in battle is stored in battleState.bonusGold and added to run Gold by Run.finishBattle on victory; it is not added on defeat." }
          ]
        }
      }
    },
    {
      id: "welt",
      name: "Welt",
      cost: 5,
      element: "Imaginary",
      path: "Nihility",
      position: "on",
      bonds: ["Express Cohort", "Galactic Voyager", "Debuff"],
      stats: { hp: 1150, atk: 700, def: 450, spd: 100 },
      combat: weltKit(),
      note: "On-field 5-cost Imaginary debuff DPS. The zero-sum page lists Skill, Ultimate and Talent; HSR-base Basic is included. Skill 210%/262%/1050% ATK to the target plus 4 random hits, plus 1 hit per enemy with Unavoidable, each with a 72% base chance to apply -10% SPD for 2 turns. Ultimate 120 Energy, 450%/562%/2250% ATK all enemies, 3 Unavoidable stacks, 20/20/100 AV countdown extension (cap 100/100/999 per battle), Imprisonment (action delay 38%, -10% SPD, loses its next turn), and 2-turn Weightless (attacks delay the target by 4%, max 8 per turn). Talent: when any squad attack applies a debuff, once per action/target, Welt deals 150%/187%/750% ATK additional Imaginary DMG and applies 1 Unavoidable stack. Unavoidable gives -4%/5%/6% SPD, +4%/6%/8% DMG taken, and +4%/6%/8% DMG taken from Welt, max 5 stacks. The countdown extension mutates turnLimitAV and is the run's time-meta bridge. HSR Basic is 100% ATK; Express Cohort/Galactic Voyager/Debuff bond effects are not modelled; DoT applications are not counted as Talent debuffs.",
      slots: {
        on: {
          empowerment: "Unavoidable: When any squad attack applies a debuff, Welt deals 150%/187%/750% ATK additional Imaginary DMG and applies 1 Unavoidable stack, once per action per target. Unavoidable: -4%/5%/6% SPD, +4%/6%/8% DMG taken, +4%/6%/8% DMG taken from Welt, max 5 stacks. Skill: 210%/262%/1050% ATK main hit plus 4 random hits, plus 1 hit per Unavoidable enemy; 72% chance to Slow (-10% SPD, 2 turns). Ultimate: 450%/562%/2250% ATK all enemies, 3 Unavoidable, extends the battle countdown by 20/20/100 AV (cap 100/100/999), Imprisons (38% delay, -10% SPD, loses next turn), and applies Weightless (attacks delay 4%, max 8 per turn).",
          abilities: [
            { slot: "Basic", name: "All of You, Die!", text: "HSR-base placeholder: deals 100% ATK Imaginary DMG to one enemy." },
            { slot: "Skill", name: "Void Fissure", text: "Deals 210%/262%/1050% ATK Imaginary DMG to the target plus 4 random hits and 1 extra hit per enemy with Unavoidable; each hit has a 72% base chance to Slow (-10% SPD, 2 turns)." },
            { slot: "Ultimate", name: "Synthetic Black Hole", text: "Deals 450%/562%/2250% ATK Imaginary DMG to all enemies, applies 3 Unavoidable, delays the battle countdown by 20/20/100 AV (up to 100/100/999 per battle), Imprisons (38% delay, -10% SPD, skips next turn) and applies Weightless for 2 turns." },
            { slot: "Talent", name: "Unavoidable", text: "When any squad attack applies a debuff, once per action per target: deal 150%/187%/750% ATK additional Imaginary DMG and apply 1 Unavoidable (max 5). Each stack: -4%/5%/6% SPD, +4%/6%/8% DMG taken, +4%/6%/8% DMG taken from Welt." },
            { slot: "Meta", name: "Battle Countdown", text: "The Ultimate's countdown extension increases battle.turnLimitAV and is capped per battle. The extended limit is carried in battle state and used by the run's battle result." }
          ]
        }
      }
    },
    {
      id: "archer",
      name: "Archer",
      cost: 5,
      element: "Quantum",
      path: "Hunt",
      position: "on",
      bonds: ["Holy Grail of Destiny", "Skill Points", "Magician"],
      stats: { hp: 1100, atk: 700, def: 430, spd: 100 },
      combat: archerKit(),
      note: "On-field 5-cost Quantum DPS. The zero-sum page lists Skill and Ultimate; the HSR-base 100% Basic and Charge Talent are included because they are needed for the Charge loop. Skill costs 2 SP and enters Circuit Connection; while active, each Skill raises its damage by 90% (max 2 stacks), the turn does not end, and the 5th/5th/10th active Skill consumes all remaining SP and adds 210%/262%/420% per SP before exiting. Ultimate 220 Energy, 900%/1125%/4500% ATK to the target and 450%/562%/2250% to others, and gains 2 Charge (max 4). Charge Talent: when another ally attacks, consume 1 Charge to follow up for 200% ATK and restore 1 SP, once per attack. Magician independent bond: after Archer attacks gain 1 Magician Charge; at 6 Charges, grant temporary role-matched equipment to 3 random squad characters (Privileged equipment at 3-star). Temporary equipment is represented as battle-only buffs and disappears with the battle. Holy Grail of Destiny run wishes are implemented as a two-mission choice at each bond level (missions include win battles, no-defeat wins, 2-star Gilgamesh fielding and Archer recruitment; rewards are Gold or Archer). Fate equipment/Avalon/Ea/Emblems and the Skill Points bond effects are not modelled.",
      slots: {
        on: {
          empowerment: "Circuit Connection: Skill costs 2 SP and enters Circuit Connection. While active, each Skill raises Skill DMG by 90% (max 2 stacks), the turn does not end, and the 5th/5th/10th active Skill consumes all remaining SP and adds 210%/262%/420% per SP, then exits. Ultimate: 220 Energy, 900%/1125%/4500% ATK to the target and 450%/562%/2250% to other enemies; gains 2 Charge (max 4). Charge: when another ally attacks, consume 1 Charge to follow up for 200% ATK and restore 1 SP. Magician: after Archer attacks gain 1 Magician Charge; at 6 Charges grant temporary matching equipment to 3 random allies; 3-star grants Privileged equipment. Holy Grail Wish: at each Holy Grail bond level, choose one of two missions (win battles, no-defeat wins, 2-star Gilgamesh fielding or Archer recruitment) for Gold or Archer; Fate equipment/Avalon/Ea/Emblems and Skill Points bond effects are not modelled.",
          abilities: [
            { slot: "Basic", name: "Kanshou and Bakuya", text: "HSR-base: deals 100% ATK Quantum DMG to one enemy." },
            { slot: "Skill", name: "Caladbolg II: Fake Spiral Sword", text: "Costs 2 SP. Enters Circuit Connection and deals 315%/393%/1575% ATK Quantum DMG. While active, Skill DMG rises 90% per stack (max 2), the turn does not end, and the 5th/5th/10th Skill consumes all remaining SP for +210%/262%/420% per SP before exiting." },
            { slot: "Ultimate", name: "Unlimited Blade Works", text: "Costs 220 Energy. Deals 900%/1125%/4500% ATK to the target and 450%/562%/2250% to other enemies; gains 2 Charge (max 4)." },
            { slot: "Talent", name: "Mind's Eye (True)", text: "When another ally attacks, consume 1 Charge to follow up for 200% ATK and restore 1 SP. HSR-base Talent added for the Charge loop." },
            { slot: "Bond", name: "Magician", text: "After Archer attacks, gain 1 Magician Charge. At 6 Charges, consume them and grant temporary role-matched equipment to 3 random squad characters; 3-star Archer grants Privileged Equipment. Equipment is battle-only." }
          ]
        }
      }
    },
    {
      id: "blackswan",
      name: "Black Swan",
      cost: 5,
      element: "Wind",
      path: "Nihility",
      position: "off",
      bonds: ["The Planet of Festivities", "DoT", "Destiny Diviner"],
      stats: { hp: 1100, atk: 700, def: 450, spd: 100 },
      combat: blackswanKit(),
      note: "Off-field 5-cost DoT DPS. The zero-sum page lists Skill, Ultimate and Talent. Talent: enemies entering battle or receiving DoT have a 65% chance to gain 1 Arcana; after any squad attack, 65% chance to gain 1 Arcana. Arcana is a status that ticks at enemy turn start for 300%/375%/1500% ATK Wind DoT plus 20%/25%/100% per stack, halves after damage, ignores 20% DEF, and deals adjacent damage; Revealed prevents halving and adds +1 stack per application. Skill hits target and first adjacent for 300%/375%/1500% and applies -20%/30%/40% DEF for 3 turns. Ultimate 120 Energy, 500%/625%/2500% to all enemies and Revealed (+25%/35%/50% DMG taken, 2 turns). Talent also gives the squad +72%/90%/120% DMG. The Destiny Diviner room and its Assertion, Deep Arcana, Original Arcana, Agility, Lucky and Blank Card cards are implemented in the run layer; the 3-star Revelation card is not modelled. The 20% DEF ignore is approximated with direct DoT damage, the source's overflow-over-50 stack rule is capped, and DoT bond/Planet of Festivities effects are not modelled. Basic is HSR-base 100%.",
      slots: {
        off: {
          empowerment: "Arcana: Enemies entering battle or receiving a DoT have a 65% chance to gain 1 Arcana; after any squad attack, 65% chance to gain 1 Arcana. Arcana ticks at enemy turn start for 300%/375%/1500% ATK Wind DoT plus 20%/25%/100% per stack, ignores 20% DEF, hits the first adjacent enemy, and halves after damage; Revealed prevents halving and adds +1 stack per application. Skill: 300%/375%/1500% ATK to target and first adjacent, -20%/30%/40% DEF for 3 turns. Ultimate: 120 Energy, 500%/625%/2500% all enemies, Revealed (+25%/35%/50% DMG taken, 2 turns). Talent: squad +72%/90%/120% DMG. Destiny Diviner room opens in the run layer; Revelation card effects are stored in run divination flags.",
          abilities: [
            { slot: "Basic", name: "Pale Flame", text: "HSR-base: deals 100% ATK Wind DMG to one enemy." },
            { slot: "Skill", name: "Fallen, the False God's Dusk", text: "Deals 300%/375%/1500% ATK Wind DMG to the target and the first adjacent enemy; applies -20%/30%/40% DEF for 3 turns." },
            { slot: "Ultimate", name: "At the Edge of the World", text: "Costs 120 Energy. Deals 500%/625%/2500% ATK Wind DMG to all enemies and applies Revealed (+25%/35%/50% DMG taken, 2 turns)." },
            { slot: "Talent", name: "At the Edge of the World", text: "Arcana: 65% chance to apply 1 stack when enemies enter battle, take a DoT, or after squad attacks. At enemy turn start, deal 300%/375%/1500% ATK Wind DoT plus 20%/25%/100% per stack, hit the first adjacent enemy, then halve stacks; Revealed prevents halving and adds +1 stack per application. Squad DMG +72%/90%/120%." }
          ]
        }
      }
    },
    {
      id: "jingyuan",
      name: "Jing Yuan",
      cost: 5,
      element: "Lightning",
      path: "Erudition",
      position: "on",
      bonds: ["Xianzhou", "AoE ATK"],
      stats: { hp: 1150, atk: 700, def: 450, spd: 100 },
      combat: jingyuanKit(),
      note: "On-field 5-cost Erudition summoner. The zero-sum page lists only the two Talents; HSR-base Basic/Skill/Ultimate are added so the kit is playable. Battle start summons Lightning-Lord with 5 hit segments and 300/300/500 SPD; each segment deals 175%/218%/875% ATK Lightning to a random enemy plus 50% to the first adjacent enemy. Each extra segment raises Lord SPD by 50; at 15 segments it immediately acts; after acting it resets to 5 segments and base SPD, advances Jing Yuan by 50%/50%/80% and restores 1 SP. Skill adds 2/2/20 segments; Ultimate adds 3/3/20. Xianzhou / AoE ATK bond effects, control immunity and the exact target-adjacency geometry are not modelled. This 5-cost has no out-of-combat run meta; the Lightning-Lord is its meta identity.",
      slots: {
        on: {
          empowerment: "Lightning-Lord: battle start summons a 5-segment Lord at 300%/300%/500% SPD. Each segment hits a random enemy for 175%/218%/875% ATK Lightning plus 50% to the first adjacent enemy; +50 SPD per extra segment; at 15 segments it acts immediately. After acting, reset to 5 segments and advance Jing Yuan 50%/50%/80% and restore 1 SP. Skill adds 2/2/20 segments; Ultimate adds 3/3/20. Xianzhou/AoE ATK bond effects and control immunity are not modelled.",
          abilities: [
            { slot: "Basic", name: "Glistening Light", text: "HSR-base: deals 100% ATK Lightning DMG to one enemy." },
            { slot: "Skill", name: "Rifting Celestial Spear", text: "HSR-base: deals 100% ATK Lightning DMG to all enemies and adds 2/2/20 Lightning-Lord segments." },
            { slot: "Ultimate", name: "Amidst the Rejoicing Clouds", text: "HSR-base: costs 130 Energy, deals 200% ATK Lightning DMG to all enemies and adds 3/3/20 Lightning-Lord segments." },
            { slot: "Talent", name: "Rifting Celestial Spear", text: "Battle start summons Lightning-Lord (5 segments, 300%/300%/500% SPD). Each segment hits for 175%/218%/875% ATK plus 50% adjacent; +50 SPD per segment; 15 segments acts immediately; after action resets, advances Jing Yuan 50%/50%/80% and restores 1 SP." }
          ]
        }
      }
    },
    {
      id: "bronya",
      name: "Bronya",
      cost: 5,
      element: "Wind",
      path: "Harmony",
      position: "on",
      bonds: ["Belobog", "Supreme Guardian", "Bloodflame"],
      stats: { hp: 1150, atk: 620, def: 450, spd: 100 },
      combat: bronyaKit(),
      note: "On-field 5-cost Harmony support with two bond forms: Belobog and Bloodflame. Belobog Skill cleanses 1 debuff, grants the target immediate action and +57% DMG, then gives target+self +60%/75%/100% DMG and +20%/25%/35% Lucky Strike Rate for 2 turns; the Ultimate gives the squad +49% ATK and a CRIT DMG buff equal to 15% of Bronya's CRIT DMG + 18%. Bloodflame Skill consumes 50% Max HP from target+self (not below 1) and grants Coordinated Combat (+40%/50%/80% front strength plus +20%/25%/35% DMG, applied as combined DMG here); the Ultimate adds +5%/10%/15% Max HP, approximated with a matching shield. The form is selected by the active bond levels: Bloodflame wins ties in this remake only when its level is higher; otherwise Belobog. HSR-base Basic is 100% ATK. Memosprite targeting, the exact Max HP increase, and Belobog/Bloodflame bond effects are not modelled.",
      slots: {
        on: {
          empowerment: "Two bond forms: Belobog or Bloodflame. Belobog Skill: cleanse 1 debuff, immediate action +57% DMG, target+self +60%/75%/100% DMG and +20%/25%/35% Lucky Strike Rate for 2 turns. Belobog Ultimate: squad +49% ATK and CRIT DMG equal to 15% of Bronya's CRIT DMG + 18%. Bloodflame Skill: same immediate action/+57% DMG, but target+self consume 50% Max HP and gain Coordinated Combat (+40%/50%/80% front strength +20%/25%/35% DMG). Bloodflame Ultimate adds +5%/10%/15% Max HP. Form is chosen from active Belobog/Bloodflame bond levels; memosprite and exact Max HP effects are not modelled.",
          abilities: [
            { slot: "Basic", name: "Windrider", text: "HSR-base: deals 100% ATK Wind DMG to one enemy." },
            { slot: "Skill", name: "Combat Redeployment", text: "Cleanses 1 debuff from target and grants immediate action and +57% DMG for 1 turn. Belobog: target+self gain +60%/75%/100% DMG and +20%/25%/35% Lucky Strike Rate for 2 turns. Bloodflame: target+self consume 50% Max HP and gain Coordinated Combat (+40%/50%/80% front strength +20%/25%/35% DMG) for 2 turns." },
            { slot: "Ultimate", name: "Belobog March / Charge March", text: "Costs 120 Energy. Grants the squad +49% ATK and CRIT DMG equal to 15% of Bronya's CRIT DMG + 18% for 2 turns. Belobog: Belobog March. Bloodflame: Charge March plus +5%/10%/15% Max HP (approximated with a shield)." }
          ]
        }
      }
    },
    {
      id: "yunli",
      name: "Yunli",
      cost: 5,
      element: "Physical",
      path: "Destruction",
      position: "off",
      bonds: ["Wolf Hunt", "Energy"],
      stats: { hp: 1150, atk: 680, def: 500, spd: 100 },
      combat: yunliKit(),
      note: "Off-field 5-cost passive counter/survival unit. The zero-sum page lists Ultimate and Talent only; energy starts full (120/120) and 1 Sword Shield (1/3). Automatic Ultimate 勘破•灭: 480%/600%/2400% ATK to the target, 240%/300%/1200% to the first adjacent, 6 extra random hits of 200%/250%/1000%, and gains 2 Sword Shields (max 3). Talent: when a front-line ally is attacked, consume 1 Sword Shield to negate the first target's damage and counter for 320%/400%/1600% + 160%/200%/800% adjacent. Energy is gained after front/other off-field ally attacks (12/12/60) and enemy attacks (20/20/120). The 5-cost zero-sum page has no equipment meta; the 2-cost 入画 equipment talent is intentionally not applied to this 5-cost version. Wolf Hunt/Energy bond effects and exact first-target grouping are not modelled.",
      slots: {
        off: {
          empowerment: "Sword Shields: starts with 1 (max 3). Ultimate auto-casts at full Energy: 勘破•灭 hits target for 480%/600%/2400% ATK, adjacent for 240%/300%/1200%, plus 6 random hits of 200%/250%/1000%; gains 2 Sword Shields. When a front-line ally is attacked, consume 1 Sword Shield to prevent the first target's damage and counter for 320%/400%/1600% plus 160%/200%/800% adjacent. Gain 12/12/60 Energy after front/other off-field ally attacks and 20/20/120 after enemy attacks. This 5-cost page has no equipment meta; the 2-cost equipment talent is not applied. Wolf Hunt/Energy bond effects are not modelled.",
          abilities: [
            { slot: "Ultimate", name: "Sword Is the Land's Measure, Blade Shakes the Sect", text: "Auto-casts at full Energy. Deals 480%/600%/2400% ATK to the target, 240%/300%/1200% to the first adjacent enemy, and 6 random hits of 200%/250%/1000%; gains 2 Sword Shields (max 3)." },
            { slot: "Talent", name: "Sword Shield / 闪烁", text: "Starts with 1 Sword Shield. When a front-line ally is attacked, consume 1 to negate the first target's damage and counter for 320%/400%/1600% ATK plus 160%/200%/800% adjacent. Energy: +12/12/60 after front or other off-field ally attacks, +20/20/120 after enemy attacks." }
          ]
        }
      }
    },
    {
      id: "cyrene",
      name: "Cyrene",
      cost: 5,
      element: "Ice",
      path: "Remembrance",
      position: "on",
      bonds: ["Night Demigod", "Day Demigod", "Beloved One"],
      stats: { hp: 1100, atk: 620, def: 450, spd: 100 },
      combat: cyreneKit(),
      note: "On-field 5-cost Remembrance support. The zero-sum page lists Talent and Skill; HSR-base Basic and the resource Ultimate are included. Talent: Golden Blood characters (Castorice, Hysilens, Remembrance Trailblazer, Anaxa, Phainon, Cerydra, Evernight, Tribbie, Hyacine, Dan Heng • Permansor Terrae, Aglaea, Cipher) get Golden Epic stacks 1/2/99 by Cyrene star. The Golden Epic table is now applied for all twelve rows: Castorice (20/30/40 +5%n), Hysilens Echo (+20%n), Trailblazer repeat chance (+5%n), Anaxa skill (+30%n), Phainon per-front-star strength (+5%n), Cerydra extra damage (+60%n), Evernight team CRIT DMG (+1%n), Tribbie's Golden Epic follow-up/RES PEN, Hyacine's healing-tally damage, Dan Heng's Bondmate ATK (+5%n), Aglaea's per-thread damage (+2%n) and Cipher's recorded-damage/Old-Patron row. Cipher's 1-cost base kit remains generic, but her Golden Epic row is active. Cyrene starts with 9/9/27 Remembrance; the first Ultimate activates all off-field Ultimates. Skill gains 3 Remembrance and opens a 2-turn Paradise zone; while it is active, each damage instance adds 21%/26%/31% True DMG. The Ultimate makes the zone permanent. HSR-base Basic, Demiurge summon/Ultimate-once-per-battle and the source's off-field-only talent wording are not fully modelled.",
      slots: {
        on: {
          empowerment: "Golden Epic: Golden Blood characters gain 1/2/99 stacks by Cyrene star. All twelve table rows are wired, including Cipher's recorded-damage/Old-Patron row. Cipher's own 1-cost base kit remains generic. Cyrene starts with 9/9/27 Remembrance; the first Ultimate activates all off-field Ultimates. Skill gains 3 Remembrance and opens a 2-turn Paradise zone; while active, every damage instance adds 21%/26%/31% True DMG. Ultimate makes the Zone permanent.",
          abilities: [
            { slot: "Basic", name: "Reunion at First Sight", text: "HSR-base: deals 100% ATK Ice DMG to one enemy." },
            { slot: "Skill", name: "Bloom, Paradise of Future Rebirth", text: "Gains 3 Remembrance and opens a 2-turn Paradise zone. While active, every squad damage instance deals extra True DMG equal to 21%/26%/31% of that instance." },
            { slot: "Ultimate", name: "Verse · Vow ∞", text: "Costs 24 Remembrance. On the first use, activates every off-field ally's Ultimate and makes the Paradise zone permanent. HSR-base Ultimate; Demiurge summon is not modelled." },
            { slot: "Talent", name: "Golden Epic", text: "All Golden Blood characters gain 1/2/99 Golden Epic stacks by Cyrene star. All twelve table rows are applied, including Cipher's recorded-damage/Old-Patron row. Cyrene starts with 9/9/27 Remembrance." }
          ]
        }
      }
    },
    {
      id: "sparxie",
      name: "Sparxie",
      cost: 4,
      element: "Fire",
      path: "Elation",
      position: "on",
      bonds: ["Galactic Voyager", "Skill Points", "Elation"],
      deferred: true,
      stats: { hp: 1150, atk: 650, def: 450, spd: 100 },
      combat: undefined,
      _deferredCombat: sparxieKit(),
      note: "Deferred: Elation/Aha implementation; currently uses the generic slice profile. On-field passive Elation unit; the zero-sum page lists no Basic, Skill or Ultimate, only the Top Traffic Elation Skill and Talents. Aha moments are approximated as reaching 100 shared Punchline: Sparxie spends 100 and casts Top Traffic immediately. Traffic starts at 0/40/140 for 1/2/3 stars and determines Top Traffic's level at 30/90/180: white 6 random hits at 80/90/120% ATK, blue adds an all-enemy hit at 120/135/180%, gold adds 6 random hits at 80/90/120%, prism adds an all-enemy hit at 240/270/360%. After the attack there is a 4%/4%/20% chance to open one battle-max crystal (1/2/8/40 Traffic by current level). Every Aha moment adds 1 Fan stack (start 20, max 50); +3% DMG per stack applies during that Top Traffic. The source's crystal-mine run progression, SP-consumption Fan stacking, Aha stat copy and the full Aha-moment schedule are not modelled; the Elation stat is read through the existing helper.",
      slots: {
        on: {
          empowerment: "Top Traffic: At 100 Punchline (Aha approximation), spend 100 and cast Top Traffic. Traffic starts at 0/40/140 for 1/2/3 stars; thresholds 30/90/180 unlock blue/gold/prism tiers: white 6 random hits 80/90/120% ATK, blue all-enemy 120/135/180%, gold 6 random 80/90/120%, prism all-enemy 240/270/360%. After the attack, 4%/4%/20% chance for one battle-max crystal (1/2/8/40 Traffic by current level). Start with 20 Fan stacks (max 50); each Aha adds 1 stack and +3% DMG per stack applies during Top Traffic. No Basic, Skill, Ultimate or Energy.",
          abilities: [
            { slot: "Elation Skill", name: "Top Traffic", text: "White: 6 random hits at 80%/90%/120% ATK Fire Elation. Blue: also all enemies at 120%/135%/180%. Gold: also 6 random hits at 80%/90%/120%. Prism: also all enemies at 240%/270%/360%. After attacking, 4%/4%/20% chance to open one crystal per battle, adding 1/2/8/40 Traffic by current level." },
            { slot: "Talent", name: "Blockbuster Masterpiece", text: "Traffic comes from opening crystal mines (1/2/8/40 by white/blue/gold/prism) and starts at 0/40/140 for 1/2/3 stars. Top Traffic levels at 30/90/180 Traffic. This remake uses a battle-level crystal and the star start instead of the run-wide crystal-mine system." },
            { slot: "Talent", name: "Self-Media Team", text: "Start with 20 Fan stacks (max 50); each stack gives +3% DMG during the Aha moment, up to +150%. The source gains Fan stacks from SP consumption at the next Aha; this remake adds 1 Fan stack per Aha instead." },
            { slot: "Talent", name: "Fool's Laughter", text: "During Elation Skill, gain 100% of Aha's stat bonuses. The Aha stat-copy system is not implemented; Elation damage reads the existing Elation helper." }
          ]
        }
      }
    }
  ];

  function byId(id) {
    for (var i = 0; i < CHARACTERS.length; i++) {
      if (CHARACTERS[i].id === id) {
        return CHARACTERS[i];
      }
    }
    return null;
  }

  return {
    ELEMENTS: ELEMENTS,
    POSITIONS: POSITIONS,
    COST_LABEL: COST_LABEL,
    list: CHARACTERS,
    byId: byId
  };
});
