(function (root, factory) {
  if (typeof module === "object" && module.exports) {
    module.exports = factory();
  } else {
    root.CW_DATA = factory();
  }
})(typeof globalThis !== "undefined" ? globalThis : this, function () {
  "use strict";

  /*
   * Canonical Currency Wars 4.6 dataset for the remake.
   *
   * provenance values:
   *   verified    - captured from the 4.6 game/Data Bank
   *   documented  - stated in the 4.6 research snapshot (INIT.txt)
   *   placeholder - remake value, NOT official; safe to replace when verified data is found
   *
   * Exact numeric values for most combat/economy effects are not present in the
   * archived snapshot. Those numbers are placeholders and are flagged as such.
   */

  var bonds = [
    {
      id: "xianzhou",
      name: "Xianzhou",
      type: "faction",
      members: ["Yao Guang", "Huohuo", "Dan Heng \u2022 Imbibitor Lunae", "Fugue", "Fu Xuan", "Yanqing", "Jing Yuan"],
      advisors: ["Qingque", "Tingyun"],
      effect: "Xianzhou members gain 20/40/80/200% front/back strength and 8/16/32/60% SPD at thresholds 4/6/8/10. The Lightning-Lord summon and attack-count mechanic are not modelled.",
      thresholds: [4, 6, 8, 10],
      implemented: true,
      combat: {
        memberDmgPctByLevel: [0.20, 0.40, 0.80, 2.00],
        memberSpdPctByLevel: [0.08, 0.16, 0.32, 0.60]
      },
      provenance: "documented"
    },
    {
      id: "wolf_hunt",
      name: "Wolf Hunt",
      type: "faction",
      members: ["Jiaoqiu", "Feixiao", "Lingsha", "Jingliu", "Yanqing", "Yunli"],
      advisors: ["Moze"],
      effect: "Wolf Hunt members gain 15/30/50/90% front/back strength at thresholds 4/6/8/10. The BorisIn summon, EXP and evolution mechanics are not modelled.",
      thresholds: [4, 6, 8, 10],
      implemented: true,
      combat: { memberDmgPctByLevel: [0.15, 0.30, 0.50, 0.90] },
      provenance: "documented"
    },
    {
      id: "night_demigod",
      name: "Night Demigod",
      type: "faction",
      members: ["Mydei", "Cipher", "Dan Heng \u2022 Permansor Terrae", "Cerydra", "Castorice", "Evernight", "Cyrene"],
      advisors: [],
      effect: "Night Demigod members gain front/back strength: 30%/60%/120%/240% at bond levels 2/4/7/9. Combat buff wired; Lunar Essence rewards are not modelled.",
      thresholds: [2, 4, 7, 9],
      implemented: true,
      combat: { memberDmgPctByLevel: [0.30, 0.60, 1.20, 2.40] },
      provenance: "documented"
    },
    {
      id: "day_demigod",
      name: "Day Demigod",
      type: "faction",
      members: ["Aglaea", "Tribbie", "Hyacine", "Anaxa", "Hysilens", "Cyrene"],
      advisors: [],
      effect: "Grants SPD Amplification and access to \"Day: Light Speed Propeller\" (increases DMG based on SPD) - core to the Aglaea comp.",
      thresholds: [2, 4, 6],
      implemented: true,
      combat: { spdPctPerLevel: 0.03 },
      provenance: "placeholder"
    },
    {
      id: "belobog",
      name: "Belobog",
      type: "faction",
      members: ["Seele", "Natasha", "Gepard", "Bronya"],
      advisors: ["Sampo", "Pela"],
      effect: "Belobog members gain 36%/72% DMG at thresholds 2/4. The Creation Engine summon/charge mechanic is not modelled.",
      thresholds: [2, 4],
      implemented: true,
      combat: { memberDmgPctByLevel: [0.36, 0.72] },
      provenance: "documented"
    },
    {
      id: "express_cohort",
      name: "Express Cohort",
      type: "faction",
      members: ["The Hunt March 7th", "Dan Heng \u2022 Imbibitor Lunae", "Sunday", "Himeko \u2022 Nova", "Destruction Trailblazer", "Preservation Trailblazer", "Harmony Trailblazer", "Remembrance Trailblazer", "Elation Trailblazer", "Welt"],
      advisors: ["Himeko"],
      effect: "Express Cohort grants the squad 20%/40%/60% front/back strength at thresholds 2/4/6. The Astral Express/Light Rail summon, action advance and defense shred are not modelled.",
      thresholds: [2, 4, 6],
      implemented: true,
      combat: { teamDmgPctByLevel: [0.20, 0.40, 0.60] },
      provenance: "documented"
    },
    {
      id: "cosmic_scholar",
      name: "Cosmic Scholar",
      type: "faction",
      members: ["Asta", "Herta", "Ruan Mei", "Dr. Ratio", "The Herta"],
      advisors: [],
      effect: "Stacks \"CAKE CATS\" based on the star level of Cosmic Scholar members; bonus rewards based on stack count (economy/scaling bond).",
      thresholds: [2, 4],
      implemented: true,
      economy: { goldPerNodePerLevel: 1 },
      provenance: "placeholder"
    },
    {
      id: "galactic_voyager",
      name: "Galactic Voyager",
      type: "faction",
      members: ["Argenti", "Evanescia", "Dr. Ratio", "Luocha", "Sparxie", "Welt"],
      advisors: ["Sampo"],
      effect: "Galactic Voyager members grant their signature team stat at 100%/120%/145% scaling for thresholds 2/4/6: Argenti +20% On-Field, Evanescia +15 Initial Energy, Dr. Ratio +10% SPD, Luocha +20% Off-Field, Welt +10% Lucky Rate. Sparxie's rotating node stat is not modelled.",
      thresholds: [2, 4, 6],
      implemented: true,
      combat: {
        memberStatScaleByLevel: [1.00, 1.20, 1.45],
        memberStatsByName: {
          "Argenti": { onFieldDmgPct: 0.20 },
          "Evanescia": { initialEnergy: 15 },
          "Dr. Ratio": { spdPct: 0.10 },
          "Luocha": { offFieldDmgPct: 0.20 },
          "Welt": { luckyRate: 0.10 }
        }
      },
      provenance: "documented"
    },
    {
      id: "planet_of_festivities",
      name: "The Planet of Festivities",
      type: "faction",
      members: ["The Dahlia", "Sparkle", "Sunday", "Robin", "Black Swan"],
      advisors: ["Gallagher"],
      effect: "Choose a Planet of Festivities member as the Superstar. Effects: Black Swan +5/10/15/20/28% team DMG per 5-cost member; Robin +10/20/30/40/55% team Lucky Rate; The Dahlia +12/24/36/48/66% Break Effect and +4/8/12/16/22% healing; Sparkle +1/2/3/4/5 starting SP and +12/24/36/48/66% team DMG; Sunday +24/48/72/96/132% to the first front-line and first off-field member. The player selects the Superstar from the active Planet members via the bond rail.",
      thresholds: [2, 3, 4, 5, 6],
      implemented: true,
      combat: { planetSuperstar: true },
      planetSuperstarEffects: {
        "Black Swan": { dmgPctPer5CostByLevel: [0.05, 0.10, 0.15, 0.20, 0.28] },
        "Robin": { luckyRateByLevel: [0.10, 0.20, 0.30, 0.40, 0.55] },
        "The Dahlia": { breakEffectByLevel: [0.12, 0.24, 0.36, 0.48, 0.66], healPctByLevel: [0.04, 0.08, 0.12, 0.16, 0.22] },
        "Sparkle": { startSpByLevel: [1, 2, 3, 4, 5], dmgPctByLevel: [0.12, 0.24, 0.36, 0.48, 0.66] },
        "Sunday": { firstFrontDmgPctByLevel: [0.24, 0.48, 0.72, 0.96, 1.32], firstOffDmgPctByLevel: [0.24, 0.48, 0.72, 0.96, 1.32] }
      },
      provenance: "documented"
    },
    {
      id: "stellaron_hunters",
      name: "Stellaron Hunters",
      type: "faction",
      members: ["Kafka", "Mortenax Blade", "Silver Wolf LV.999", "Firefly"],
      advisors: ["Blade", "Silver Wolf"],
      effect: "Stellaron Hunters gain 24/48/80% DMG and 12/24/36% Max HP at thresholds 2/3/4. The Star Hunter assignment and coordinated attacks are not modelled.",
      thresholds: [2, 3, 4],
      implemented: true,
      combat: {
        memberDmgPctByLevel: [0.24, 0.48, 0.80],
        memberHpPctByLevel: [0.12, 0.24, 0.36]
      },
      provenance: "documented"
    },
    {
      id: "holy_grail",
      name: "Holy Grail of Destiny",
      type: "faction",
      members: ["Rin Tohsaka", "Gilgamesh", "Saber", "Archer"],
      advisors: [],
      effect: "On Bond-level-up, perform a \"Holy Grail Wish\" - the Grail offers two random wish missions; complete one for rewards: Destiny Components (e.g. \"Avalon\", \"Enuma Elish\"), Gold Coins, Emblems. Equipment such as the Jewel Sword, Enuma Elish, Avalon massively buff Fate units. (Before the collab went live, provided temporary team buffs only.) The remake currently offers win/no-defeat/Gilgamesh/Archer missions and Gold or Archer rewards; Fate weapons and Emblem rewards from Wishes remain incomplete.",
      thresholds: [2, 4],
      implemented: true,
      run: { holyGrailWishes: true },
      provenance: "documented"
    },
    {
      id: "galaxy_ranger",
      name: "Galaxy Ranger",
      type: "faction",
      members: ["Rappa", "Ashveil", "Acheron", "Boothill"],
      advisors: [],
      effect: "Galaxy Ranger members gain 8%/16%/28%/30% DMG and SPD at bond levels 1-4. Backline star scaling and the level-4 action advance are not yet modelled.",
      thresholds: [2, 4, 6, 8],
      implemented: true,
      combat: {
        memberDmgPctByLevel: [0.08, 0.16, 0.28, 0.30],
        memberSpdPctByLevel: [0.08, 0.16, 0.28, 0.30]
      },
      provenance: "documented"
    },
    {
      id: "ipc",
      name: "IPC",
      type: "faction",
      members: ["Jade", "Aventurine", "Topaz & Numby"],
      advisors: [],
      effect: "IPC members gain 30%/100% Off-Field Strength and 10%/25% Shield Strength at bond levels 2/3. Normal battle and encounter nodes start with +1/+3 Gold.",
      thresholds: [2, 3],
      implemented: true,
      combat: {
        memberOffFieldDmgPctByLevel: [0.30, 1.00],
        memberShieldPctByLevel: [0.10, 0.25]
      },
      run: { goldAtBattleStartByLevel: [1, 3] },
      provenance: "documented"
    },
    {
      id: "break",
      name: "Break",
      type: "school",
      members: ["Rappa", "The Dahlia", "Lingsha", "Ruan Mei", "Fugue", "Boothill", "Firefly"],
      advisors: ["Gallagher", "Himeko"],
      effect: "Increases Break members' On/Off-Field Strength; when attacking a Weakness-Broken enemy, deal SUPER BREAK DMG; lowers enemy initial Toughness and Toughness regen. Strong but heavily item-dependent (Firefly is the 5-cost capstone; Fugue is the \"double bar\" enabler).",
      thresholds: [2, 4, 6],
      implemented: true,
      combat: { breakEffectPerLevel: 0.10, superBreakMaxHpPctPerLevel: 0.01 },
      provenance: "placeholder"
    },
    {
      id: "follow_up",
      name: "Follow-Up ATK",
      type: "school",
      members: ["Feixiao", "Cipher", "Aventurine", "Ashveil", "Dr. Ratio", "Robin", "Topaz & Numby"],
      advisors: ["Moze"],
      effect: "Members can trigger \"UNIFIED ATTACK\" after multiple consecutive actions, dealing True DMG based on accumulated Follow-Up DMG. High ceiling, low floor at high difficulty.",
      thresholds: [2, 4, 6],
      implemented: true,
      combat: { followUpDmgPctPerLevel: 0.10 },
      provenance: "placeholder"
    },
    {
      id: "energy",
      name: "Energy",
      type: "school",
      members: ["Huohuo", "Aglaea", "Gilgamesh", "Saber", "Sunday", "Yunli", "Destruction Trailblazer", "Preservation Trailblazer", "Harmony Trailblazer", "Remembrance Trailblazer", "Elation Trailblazer"],
      advisors: ["Tingyun"],
      effect: "Regenerates Energy; the bond itself deals damage based on Energy consumed at higher thresholds (5/7). Core to the Aglaea \"wheelchair\" comp (Aglaea is the engine). Mid-game damage spike.",
      thresholds: [2, 4, 6],
      implemented: true,
      combat: { startEnergyPerLevel: 5, energyGainPctPerLevel: 0.05 },
      provenance: "placeholder"
    },
    {
      id: "aoe_atk",
      name: "AoE ATK",
      type: "school",
      members: ["Herta", "Jade", "Argenti", "Tribbie", "Anaxa", "The Herta", "Jing Yuan"],
      advisors: [],
      effect: "AoE ATK members gain 12%/24%/36%/60% Lucky Strike Rate and Lucky Strike DMG at bond levels 3/5/7/9. Borrowed Ball (借力球) mechanics are not modelled.",
      thresholds: [3, 5, 7, 9],
      implemented: true,
      combat: {
        memberLuckyRateByLevel: [0.12, 0.24, 0.36, 0.60],
        memberLuckyDmgByLevel: [0.12, 0.24, 0.36, 0.60]
      },
      provenance: "documented"
    },
    {
      id: "bloodflame",
      name: "Bloodflame",
      type: "school",
      members: ["Mydei", "Hyacine", "Mortenax Blade", "Jingliu", "Castorice", "Evernight", "Bronya"],
      advisors: ["Blade"],
      effect: "Bloodflame members gain 10/20/30/45% Max HP and 10/25/40/60% DMG at thresholds 2/4/6/8. The bloodflame arena, HP-consumption recorder and shield-conversion rule are not modelled.",
      thresholds: [2, 4, 6, 8],
      implemented: true,
      combat: {
        memberHpPctByLevel: [0.10, 0.20, 0.30, 0.45],
        memberDmgPctByLevel: [0.10, 0.25, 0.40, 0.60]
      },
      provenance: "documented"
    },
    {
      id: "elation",
      name: "Elation",
      type: "school",
      members: ["Yao Guang", "Evanescia", "Silver Wolf LV.999", "Sparxie", "Elation Trailblazer"],
      advisors: [],
      effect: "Elation-based stacking (Aha Instant / Punchline engine); Silver Wolf Lv.999 + Yao Guang core.",
      thresholds: [2, 4],
      implemented: false,
      provenance: "documented"
    },
    {
      id: "debuff",
      name: "Debuff",
      type: "school",
      members: ["Jiaoqiu", "Cipher", "Mortenax Blade", "Acheron", "Yanqing", "Welt"],
      advisors: ["Pela"],
      effect: "Debuff members gain 20%/60%/120%/250% front/back strength at bond levels 2/4/6/8. The Lihuo debuff mechanic is not modelled.",
      thresholds: [2, 4, 6, 8],
      implemented: true,
      combat: { memberDmgPctByLevel: [0.20, 0.60, 1.20, 2.50] },
      provenance: "documented"
    },
    {
      id: "skill_points",
      name: "Skill Points",
      type: "school",
      members: ["Rin Tohsaka", "Dan Heng \u2022 Imbibitor Lunae", "Sparkle", "Cerydra", "Sparxie", "Archer"],
      advisors: ["Qingque"],
      effect: "Skill Points bond raises max SP by 2/3/4/5 and grants 12/24/40/80% team SPD plus 12/24/48/80% team DMG at thresholds 2/4/6/8. The SP lottery is not modelled.",
      thresholds: [2, 4, 6, 8],
      implemented: true,
      combat: {
        teamSpdPctByLevel: [0.12, 0.24, 0.40, 0.80],
        teamDmgPctByLevel: [0.12, 0.24, 0.48, 0.80],
        maxSpByLevel: [2, 3, 4, 5]
      },
      provenance: "documented"
    },
    {
      id: "dot",
      name: "DoT",
      type: "school",
      members: ["Asta", "Jiaoqiu", "Kafka", "Hysilens", "Black Swan"],
      advisors: ["Sampo"],
      effect: "Amplifies DoT; when an enemy acts, applies \"Super Excitation\" that deals DoT and triggers more DoT on affected enemies. Strong early, KPIs into a safe high-difficulty line; Kafka is the engine, Hysilens is the near-mandatory anchor. Counters: cleanse/purification.",
      thresholds: [2, 4, 6],
      implemented: true,
      combat: { dotDmgPctPerLevel: 0.10 },
      provenance: "placeholder"
    },
    {
      id: "quantum_resonance",
      name: "Quantum Resonance",
      type: "school",
      members: ["Sparkle", "Tribbie", "Seele", "Fu Xuan"],
      advisors: ["Silver Wolf"],
      effect: "Enemies take 15%/30%/60%/100% more DMG at Quantum Resonance levels 2/3/4/5. Synchronized Frequency skill upgrades are not modelled.",
      thresholds: [2, 3, 4, 5],
      implemented: true,
      combat: { enemyDmgTakenPctByLevel: [0.15, 0.30, 0.60, 1.00] },
      provenance: "documented"
    },
    {
      id: "heal",
      name: "Heal",
      type: "school",
      members: ["Huohuo", "Lingsha", "Hyacine", "Natasha", "Luocha", "Fu Xuan"],
      advisors: ["Gallagher"],
      effect: "Healing-based bond (utility/sustain; historically low damage value).",
      thresholds: [2, 4, 6],
      implemented: true,
      combat: { healPctPerLevel: 0.10 },
      provenance: "placeholder"
    },
    {
      id: "shield",
      name: "Shield",
      type: "school",
      members: ["The Hunt March 7th", "Aventurine", "Dan Heng \u2022 Permansor Terrae", "Gepard"],
      advisors: [],
      effect: "Shield synergy; pairs with counter/shield-based builds (e.g. a Phainon shield-counter line).",
      thresholds: [2, 4],
      implemented: true,
      combat: { shieldPctPerLevel: 0.10 },
      provenance: "placeholder"
    }
  ];

  var independentBonds = [
    { id: "navigator", name: "Navigator", owner: "Himeko \u2022 Nova", effect: "\"Navigator\" - Himeko • Nova (copies an Express member's School Bond).", provenance: "documented" },
    { id: "deliverer", name: "Deliverer / Savior", owner: "Phainon", effect: "\"Deliverer\" / \"Savior\" - Phainon (his own scaling/buff kit).", provenance: "documented" },
    { id: "destiny_diviner", name: "Destiny Diviner", owner: "Black Swan", effect: "\"Destiny Diviner\" - first fielding Black Swan and every two battles opens the Divination Room; choose from three Revelation Cards. Implemented cards: Assertion, Deep Arcana, Original Arcana, Agility, Lucky and Blank Card.", provenance: "documented" },
    { id: "beloved_one", name: "Beloved One / Supreme Guardian / Tutelar", owner: "Bronya (and others)", effect: "\"Beloved One\", \"Supreme Guardian\", \"Tutelar\" - additional solo bonds documented for specific characters (e.g. Bronya has two Bond forms). (Names/availability vary by patch; verify in-game.)", provenance: "documented" },
    { id: "supreme_guardian", name: "Supreme Guardian", owner: "Bronya", effect: "\"Supreme Guardian\" - Bronya's independent bond and Belobog/Bloodflame form identity.", provenance: "documented" },
    { id: "beloved_one_cyrene", name: "Beloved One", owner: "Cyrene", effect: "\"Beloved One\" - Cyrene's independent bond; Cyrene strengthens Golden Blood character empowerments through Golden Epic stacks.", provenance: "documented" },
    { id: "headliner", name: "Headliner", owner: "Silver Wolf LV.999", effect: "\"Headliner\" - Silver Wolf LV.999 independent bond.", provenance: "documented" },
{ id: "magician", name: "Magician", owner: "Archer", effect: "\"Magician\" - after Archer attacks, gains 1 Charge; at 6 Charges, consumes them to grant temporary matching equipment to 3 random squad characters. Equipment disappears after combat; 3-star Archer grants Privileged Equipment.", provenance: "documented" }
  ];

  var bondGlyphs = {
    xianzhou: "🐉", wolf_hunt: "🐺", night_demigod: "🌙", day_demigod: "☀",
    belobog: "❄", express_cohort: "🚂", cosmic_scholar: "📚",
    galactic_voyager: "🚀", planet_of_festivities: "🎡",
    stellaron_hunters: "🎯", holy_grail: "🏆", galaxy_ranger: "🤠",
    ipc: "💼", break: "💥", follow_up: "🌀", energy: "⚡",
    aoe_atk: "🔆", bloodflame: "🩸", elation: "🎭", debuff: "☠",
    skill_points: "🎴", dot: "🔥", quantum_resonance: "🔮",
    heal: "✚", shield: "🛡", navigator: "🧭", deliverer: "🕊",
    destiny_diviner: "🔯", beloved_one: "💖", supreme_guardian: "👑",
    beloved_one_cyrene: "💞", headliner: "🦾", magician: "🎩"
  };
  bonds.concat(independentBonds).forEach(function (bond) {
    bond.icon = bondGlyphs[bond.id] || "◇";
  });

  var costRoster = {
    5: ["Topaz & Numby", "Jing Yuan", "Yunli", "Firefly", "Cyrene", "Bronya", "Welt", "Archer", "Black Swan"],
    4: ["Gepard", "Luocha", "Fu Xuan", "Yanqing", "Robin", "Boothill", "The Herta", "Castorice", "Evernight", "Remembrance Trailblazer", "Hysilens", "Sparxie", "Silver Wolf"],
    3: ["Saber", "Seele", "Natasha", "Jingliu", "Fugue", "Dr. Ratio", "Acheron", "Sunday", "Anaxa", "Cerydra", "Phainon", "Himeko \u2022 Nova", "Silver Wolf LV.999", "Himeko"],
    2: ["Kafka", "Dan Heng \u2022 Imbibitor Lunae", "Lingsha", "Argenti", "Ruan Mei", "Aventurine", "Sparkle", "Tribbie", "Hyacine", "Dan Heng \u2022 Permansor Terrae", "Ashveil", "Mortenax Blade", "Evanescia", "Gilgamesh", "Pela"],
    1: ["Herta", "Huohuo", "Jiaoqiu", "Feixiao", "Jade", "Rappa", "The Dahlia", "Aglaea", "Mydei", "Cipher", "Yao Guang", "Rin Tohsaka", "The Hunt March 7th", "Asta", "Sampo", "Qingque", "Tingyun", "Blade", "Moze", "Gallagher"]
  };

  var empowerments = {
    "Firefly": "gains a powerful boss move; the Break 5-cost anchor.",
    "Jing Yuan": "\"two characters in a trenchcoat\" - anchors the Xianzhou Lightning-Lord synergy.",
    "Himeko \u2022 Nova": "picks another Express Cohort character, GAINS that character's School Bond and their first Equipment effect; the summoned \"Astral Express\"/\"Light Rail\" changes based on the chosen character. Key enabler for Express comps.",
    "Rin Tohsaka": "on-field builds \"Gem Energy\" then Joint Follow-Up with Archer; consumes Gem Energy to boost allies' CRIT DMG.",
    "Gilgamesh": "increases all allies' Lucky Strike DMG based on squad equipment count; off-field enhanced state attacks all enemies.",
    "Evanescia": "Aha Instant / Punchline engine.",
    "Aglaea": "converts SPD into ATK/Strength; the premier \"wheelchair\" carry when stacked with Anti-Grav Boots + Light Speed Propeller.",
    "Mortenax Blade": "forges temporary equipment pre-combat; deploys a Zone on entry; whole team's attacks can trigger his extra Skill.",
    "Herta": "off-field follow-up scaling with kills (see 3.4).",
    "Qingque": "repeat-skill spam with temp SP.",
    "Natasha": "ally damage amplification.",
    "Tribbie": "on-field can Ult manually; off-field Ults at start of combat and follows up periodically.",
    "Jade": "off-field unlocks \"Debt Collector\" (synergizes with Herta on-field)."
  };

  var basicEquipment = [
    { id: "roller_skates", name: "Roller Skates", icon: "⛸", stat: "SPD Amplification", value: "+5%", text: "SPD Amplification: +5%", combat: { spdPct: 0.05 }, provenance: "documented" },
    { id: "folding_knife", name: "Folding Knife", icon: "🔪", stat: "On-Field Strength", value: "+10%", text: "On-Field Strength: +10%", combat: { onFieldDmgPct: 0.10 }, provenance: "documented" },
    { id: "peace_pistol", name: "Peace Pistol", icon: "🔫", stat: "Off-Field Strength", value: "+10%", text: "Off-Field Strength: +10%", combat: { offFieldDmgPct: 0.10 }, provenance: "documented" },
    { id: "lucky_star", name: "Lucky Star", icon: "★", stat: "Lucky Strike Rate", value: "+5%", text: "Lucky Strike Rate: +5%", combat: { luckyRate: 0.05 }, provenance: "documented" },
    { id: "flower_of_life", name: "Flower of Life", icon: "✿", stat: "HP Amplification", value: "+5%", text: "HP Amplification: +5%", combat: { hpPct: 0.05 }, provenance: "documented" },
    { id: "batch_armor", name: "Batch Produced Armor", icon: "🛡", stat: "DMG Mitigation", value: "+5%", text: "DMG Mitigation: +5%", combat: { dmgReduction: 0.05 }, provenance: "documented" },
    { id: "aether_drill", name: "Aether Drill", icon: "⛏", stat: "Break Efficiency", value: "+10%", text: "Break Efficiency: +10%", combat: { breakEfficiency: 0.10 }, provenance: "documented" },
    { id: "photon_cell", name: "Photon Cell", icon: "🔋", stat: "Initial Energy", value: "+15", text: "Initial Energy: +15", combat: { initialEnergy: 15 }, provenance: "documented" },
    { id: "red_gem", name: "Red Gem", icon: "♦", stat: "Crafting Material", value: "—", text: "Faction Bond Emblem material.", combat: { dmgPct: 0 }, provenance: "documented" },
    { id: "blue_gem", name: "Blue Gem", icon: "🔷", stat: "Crafting Material", value: "—", text: "Class Bond Emblem material.", combat: { dmgPct: 0 }, provenance: "documented" }
  ];

  var advancedEquipment = [
    { id: "anti_grav_boots", name: "Anti-Grav Boots", icon: "👟", recipe: "Roller Skates + Roller Skates", ingredients: ["roller_skates", "roller_skates"], effect: "Each turn, gain +15% SPD.", text: "SPD +20%. Each turn, gain +15% SPD.", combat: { spdPct: 0.20 }, provenance: "documented" },
    { id: "firestorm", name: "Firestorm Tide", icon: "🌪", recipe: "Roller Skates + Folding Knife", ingredients: ["roller_skates", "folding_knife"], effect: "After attacking, stack +5% front/back strength.", text: "SPD +10%; On/Off-Field Strength +20%. After attacking, stack +5% front/back strength.", combat: { spdPct: 0.10, onFieldDmgPct: 0.20, offFieldDmgPct: 0.20 }, provenance: "documented" },
    { id: "electromagnetic_catapult", name: "Electromagnetic Catapult", icon: "🧲", recipe: "Roller Skates + Peace Pistol", ingredients: ["roller_skates", "peace_pistol"], effect: "At battle start, advance action by 50%.", text: "SPD +20%; Off-Field Strength +30%. At battle start, advance action by 50%.", combat: { spdPct: 0.20, offFieldDmgPct: 0.30 }, provenance: "documented" },
    { id: "star_chaser", name: "Star Chaser", icon: "🌠", recipe: "Roller Skates + Lucky Star", ingredients: ["roller_skates", "lucky_star"], effect: "After attacking, apply 35% Vulnerability.", text: "SPD +10%; Lucky Strike Rate +10%. After attacking, apply 35% Vulnerability.", combat: { spdPct: 0.10, luckyRate: 0.10 }, provenance: "documented" },
    { id: "step_bloom", name: "Step Bloom", icon: "🌺", recipe: "Roller Skates + Flower of Life", ingredients: ["roller_skates", "flower_of_life"], effect: "Front-line allies gain +70% HP and +30% DMG.", text: "HP +10%; DMG +15%; SPD +10%. Front-line allies gain +70% HP and +30% DMG.", combat: { hpPct: 0.10, dmgPct: 0.15, spdPct: 0.10 }, provenance: "documented" },
    { id: "meteor_wing", name: "Meteor Wing", icon: "🪽", recipe: "Roller Skates + Batch Produced Armor", ingredients: ["roller_skates", "batch_armor"], effect: "Ultimate restores 1 SP; squad gains +15% SPD.", text: "DMG Mitigation +10%; SPD +15%. Ultimate restores 1 SP; squad +15% SPD.", combat: { dmgReduction: 0.10, spdPct: 0.15 }, provenance: "documented" },
    { id: "light_speed_propeller", name: "Light Speed Propeller", icon: "🌀", recipe: "Roller Skates + Aether Drill", ingredients: ["roller_skates", "aether_drill"], effect: "Every 10 SPD grants +2% On-Field Strength.", text: "Break Efficiency +25%; SPD +10%. Every 10 SPD grants +2% On-Field Strength.", combat: { breakEfficiency: 0.25, spdPct: 0.10 }, provenance: "documented" },
    { id: "electric_boots", name: "Electric Boots", icon: "⚡", recipe: "Roller Skates + Photon Cell", ingredients: ["roller_skates", "photon_cell"], effect: "Each turn restore 5% Energy (Unique).", text: "Initial Energy +30; SPD +25%. Each turn restore 5% Energy.", combat: { initialEnergy: 30, spdPct: 0.25 }, provenance: "documented" },
    { id: "star_cleaver", name: "Star Cleaver", icon: "🗡", recipe: "Folding Knife + Folding Knife", ingredients: ["folding_knife", "folding_knife"], effect: "High base stats.", text: "DMG +15%; On-Field Strength +60%.", combat: { dmgPct: 0.15, onFieldDmgPct: 0.60 }, provenance: "documented" },
    { id: "weapon_master", name: "Weapon Master", icon: "⚔", recipe: "Folding Knife + Peace Pistol", ingredients: ["folding_knife", "peace_pistol"], effect: "Squad front/back strength +25%.", text: "On/Off-Field Strength +20%. Squad front/back strength +25%.", combat: { onFieldDmgPct: 0.20, offFieldDmgPct: 0.20 }, provenance: "documented" },
    { id: "chainsaw", name: "High-frequency Chainsaw", icon: "🪚", recipe: "Folding Knife + Lucky Star", ingredients: ["folding_knife", "lucky_star"], effect: "On-field characters gain +10% Lucky Strike DMG.", text: "Lucky Strike Rate +30%; On-Field Strength +30%. On-field characters gain +10% Lucky Strike DMG.", combat: { luckyRate: 0.30, onFieldDmgPct: 0.30, luckyDmg: 0.10 }, provenance: "documented" },
    { id: "berserk", name: "Berserk", icon: "😡", recipe: "Folding Knife + Flower of Life", ingredients: ["folding_knife", "flower_of_life"], effect: "After defeating 5 enemies, gain +25% DMG.", text: "HP +10%; On/Off-Field Strength +30%. After 5 defeats, +25% DMG.", combat: { hpPct: 0.10, onFieldDmgPct: 0.30, offFieldDmgPct: 0.30 }, provenance: "documented" },
    { id: "confidence_injector", name: "Confidence Injector", icon: "💉", recipe: "Folding Knife + Batch Produced Armor", ingredients: ["folding_knife", "batch_armor"], effect: "Allies gain +10% DMG mitigation and +30% On-Field Strength.", text: "DMG Mitigation +10%; On-Field Strength +30%. Allies +10% mitigation, +30% On-Field Strength.", combat: { dmgReduction: 0.10, onFieldDmgPct: 0.30 }, provenance: "documented" },
    { id: "kinetic_sword", name: "Kinetic Sword", icon: "🪄", recipe: "Folding Knife + Aether Drill", ingredients: ["folding_knife", "aether_drill"], effect: "After spending SP, restore 1 SP (3 per turn).", text: "Break Efficiency +25%; On-Field Strength +40%. After spending SP, restore 1 SP (3 per turn).", combat: { breakEfficiency: 0.25, onFieldDmgPct: 0.40 }, provenance: "documented" },
    { id: "evolution_manual", name: "Evolution Manual", icon: "📖", recipe: "Folding Knife + Photon Cell", ingredients: ["folding_knife", "photon_cell"], effect: "Each star grants +10% SPD and +10% DMG.", text: "Initial Energy +20; On/Off-Field Strength +20%. Each star grants +10% SPD and +10% DMG.", combat: { initialEnergy: 20, onFieldDmgPct: 0.20, offFieldDmgPct: 0.20 }, provenance: "documented" },
    { id: "orbital_cannon", name: "Orbital Cannon", icon: "🛰", recipe: "Peace Pistol + Peace Pistol", ingredients: ["peace_pistol", "peace_pistol"], effect: "High base stats.", text: "DMG +15%; Off-Field Strength +60%.", combat: { dmgPct: 0.15, offFieldDmgPct: 0.60 }, provenance: "documented" },
    { id: "anti_satellite", name: "Anti-Satellite Sniper", icon: "🎯", recipe: "Peace Pistol + Lucky Star", ingredients: ["peace_pistol", "lucky_star"], effect: "Off-field characters gain +10% Lucky Strike DMG.", text: "Lucky Strike Rate +30%; Off-Field Strength +30%. Off-field characters gain +10% Lucky Strike DMG.", combat: { luckyRate: 0.30, offFieldDmgPct: 0.30, luckyDmg: 0.10 }, provenance: "documented" },
    { id: "cover_gun", name: "Cover Generator", icon: "🧱", recipe: "Peace Pistol + Flower of Life", ingredients: ["peace_pistol", "flower_of_life"], effect: "Front-line allies gain a shield equal to 30% Max HP.", text: "HP +10%; On/Off-Field Strength +20%. Front-line shield equal to 30% Max HP.", combat: { hpPct: 0.10, onFieldDmgPct: 0.20, offFieldDmgPct: 0.20 }, provenance: "documented" },
    { id: "adaptive_exoskeleton", name: "Adaptive Exoskeleton", icon: "🦴", recipe: "Peace Pistol + Batch Produced Armor", ingredients: ["peace_pistol", "batch_armor"], effect: "Front-line 25% mitigation, off-field +20% strength.", text: "DMG Mitigation +10%; On/Off-Field Strength +20%. Front-line 25% mitigation; off-field +20% strength.", combat: { dmgReduction: 0.10, onFieldDmgPct: 0.20, offFieldDmgPct: 0.20 }, provenance: "documented" },
    { id: "decapitation", name: "Decapitation", icon: "🗡", recipe: "Peace Pistol + Aether Drill", ingredients: ["peace_pistol", "aether_drill"], effect: "Deals +25% DMG to elites and bosses; Break Efficiency.", text: "Break Efficiency +25%; SPD +10%; On/Off-Field Strength +20%. +25% DMG to elites and bosses.", combat: { breakEfficiency: 0.25, spdPct: 0.10, onFieldDmgPct: 0.20, offFieldDmgPct: 0.20 }, provenance: "documented" },
    { id: "charge_sail", name: "Charge Sail", icon: "⛵", recipe: "Peace Pistol + Photon Cell", ingredients: ["peace_pistol", "photon_cell"], effect: "Restore 2 Energy per action point.", text: "Initial Energy +20; On/Off-Field Strength +30%. Restore 2 Energy per action point.", combat: { initialEnergy: 20, onFieldDmgPct: 0.30, offFieldDmgPct: 0.30 }, provenance: "documented" },
    { id: "random_dice", name: "Random Dice", icon: "🎲", recipe: "Lucky Star + Lucky Star", ingredients: ["lucky_star", "lucky_star"], effect: "Each node gives the holder 2 random equipment pieces.", text: "DMG Mitigation +20%; Lucky Strike Rate +20%. Each node gives the holder 2 random equipment pieces.", combat: { dmgReduction: 0.20, luckyRate: 0.20 }, provenance: "documented" },
    { id: "boiling_fist", name: "Boiling Fist", icon: "👊", recipe: "Lucky Star + Flower of Life", ingredients: ["lucky_star", "flower_of_life"], effect: "Above 5,000 HP, each 1,000 HP grants +2% Lucky.", text: "HP +10%; Lucky Strike Rate +10%. Above 5,000 HP, each 1,000 HP grants +2% Lucky.", combat: { hpPct: 0.10, luckyRate: 0.10 }, provenance: "documented" },
    { id: "eye_for_eye", name: "Eye for an Eye", icon: "🪞", recipe: "Lucky Star + Batch Produced Armor", ingredients: ["lucky_star", "batch_armor"], effect: "Battle start: front-line allies gain a shield equal to 300% of the holder's DEF. When the holder is attacked, deal 250% of the pre-hit shield as Physical damage; this cannot defeat the target.", text: "DMG Mitigation +10%; Lucky Strike Rate +20%; Shield Strength +20%. Battle start: front-line shield equal to 300% of holder DEF. When holder is hit, reflect 250% of pre-hit shield (cannot defeat).", combat: { dmgReduction: 0.10, luckyRate: 0.20, shieldPct: 0.20 }, provenance: "documented" },
    { id: "victory_banner", name: "Victory Banner", icon: "🚩", recipe: "Lucky Star + Aether Drill", ingredients: ["lucky_star", "aether_drill"], effect: "Squad +12% Lucky and resist 4 control effects.", text: "Break Efficiency +25%; Lucky Strike Rate +10%. Squad +12% Lucky; resist 4 control effects.", combat: { breakEfficiency: 0.25, luckyRate: 0.10 }, provenance: "documented" },
    { id: "cold_joke_engine", name: "Cold Joke Engine", icon: "❄", recipe: "Lucky Star + Photon Cell", ingredients: ["lucky_star", "photon_cell"], effect: "Ultimate grants +10% Lucky (max 40).", text: "Initial Energy +60; Lucky Strike Rate +10%. Ultimate grants +10% Lucky (max 40).", combat: { initialEnergy: 60, luckyRate: 0.10 }, provenance: "documented" },
    { id: "ring_of_life", name: "Ring of Life", icon: "💍", recipe: "Flower of Life + Flower of Life", ingredients: ["flower_of_life", "flower_of_life"], effect: "Team Max HP +15%.", text: "HP +15%. Team Max HP +15%.", combat: { hpPct: 0.15 }, provenance: "documented" },
    { id: "analgesia_chip", name: "Analgesia Chip", icon: "💊", recipe: "Flower of Life + Batch Produced Armor", ingredients: ["flower_of_life", "batch_armor"], effect: "After healing/shielding, gain 15% mitigation.", text: "HP +10%; DMG Mitigation +15%. After healing/shielding, gain 15% mitigation.", combat: { hpPct: 0.10, dmgReduction: 0.15 }, provenance: "documented" },
    { id: "molecular_solvent", name: "Molecular Solvent", icon: "🧪", recipe: "Flower of Life + Aether Drill", ingredients: ["flower_of_life", "aether_drill"], effect: "After each attack, random 3% true DMG.", text: "Break Efficiency +25%; HP +10%; SPD +15%. After each attack, random 3% True DMG.", combat: { breakEfficiency: 0.25, hpPct: 0.10, spdPct: 0.15 }, provenance: "documented" },
    { id: "absolute_heat", name: "Absolute Heat", icon: "🔥", recipe: "Flower of Life + Photon Cell", ingredients: ["flower_of_life", "photon_cell"], effect: "Each squad action restores 20% HP (Unique).", text: "Initial Energy +20; HP +15%. Each squad action restores 20% HP.", combat: { initialEnergy: 20, hpPct: 0.15 }, provenance: "documented" },
    { id: "hard_armor", name: "Hard Armor", icon: "🏰", recipe: "Batch Produced Armor + Batch Produced Armor", ingredients: ["batch_armor", "batch_armor"], effect: "Squad gains 18% mitigation.", text: "DMG Mitigation +20%. Squad gains 18% mitigation.", combat: { dmgReduction: 0.20 }, provenance: "documented" },
    { id: "flash_grenade", name: "Flash Grenade", icon: "💥", recipe: "Batch Produced Armor + Aether Drill", ingredients: ["batch_armor", "aether_drill"], effect: "Enemies deal 20% less DMG after battle start.", text: "DMG Mitigation +10%; SPD +15%. Enemies deal 20% less DMG after battle start.", combat: { dmgReduction: 0.10, spdPct: 0.15 }, provenance: "documented" },
    { id: "light_shield", name: "Light Shield", icon: "🛡", recipe: "Batch Produced Armor + Photon Cell", ingredients: ["batch_armor", "photon_cell"], effect: "Front-line shield when HP falls below 50%.", text: "DMG Mitigation +10%. Front-line shield when HP falls below 50%.", combat: { dmgReduction: 0.10 }, provenance: "documented" },
    { id: "wormhole_drill", name: "Wormhole Drill", icon: "🛠", recipe: "Aether Drill + Aether Drill", ingredients: ["aether_drill", "aether_drill"], effect: "Break Effect +150%.", text: "Break Efficiency +50%. Break Effect +150%.", combat: { breakEfficiency: 0.50, breakEffect: 1.50 }, provenance: "documented" },
    { id: "planetary_drill", name: "Planetary Drill", icon: "🌍", recipe: "Aether Drill + Photon Cell", ingredients: ["aether_drill", "photon_cell"], effect: "After attacking, apply 35% Vulnerability.", text: "Break Efficiency +25%; Initial Energy +15. After attacking, apply 35% Vulnerability.", combat: { breakEfficiency: 0.25, initialEnergy: 15 }, provenance: "documented" },
    { id: "perpetual_engine", name: "Perpetual Engine", icon: "⚙", recipe: "Photon Cell + Photon Cell", ingredients: ["photon_cell", "photon_cell"], effect: "Enter battle with Ultimate ready; every 3rd activation extra.", text: "On/Off-Field Strength +20%. Enter battle with Ultimate ready; every 3rd activation extra.", combat: { onFieldDmgPct: 0.20, offFieldDmgPct: 0.20 }, provenance: "documented" }
  ];

  var specialEquipment = [
    { id: "privileged", name: "Privileged Equipment", icon: "✦", effect: "enhanced version of advanced equipment (same name), stronger stats + effect. Upgrade via \"Special Privilege Card\".", provenance: "documented" },
    { id: "emblem", name: "Bond Emblem", icon: "❖", effect: "Bond Emblem equipment; equipping on a non-bond unit adds them to that Bond (gains the buff + counts toward the Bond count). Crafted from Red/Blue Gems + basic equipment.", provenance: "documented" },
    { id: "gems", name: "Red Gem / Blue Gem", icon: "◆", effect: "RED GEM / BLUE GEM - rare synthesis mats. Combine gems to make Bond Emblems, or combine 2 gems -> a WEALTH GEM.", provenance: "documented" },
    { id: "wealth_gem", name: "Wealth Gem", icon: "💰", ingredients: ["red_gem", "blue_gem"], effect: "very rare; increases team size limit by +1; while equipped also grants Gold Coins over time.", text: "Merge Red Gem + Blue Gem. While equipped, increases team size limit by +1.", provenance: "documented" },
    { id: "emblem_holy_grail", name: "Grail Emblem", icon: "🏆", bond: "holy_grail", environmentOnly: true, effect: "Wearer joins Holy Grail of Destiny.", text: "Wearer joins Holy Grail of Destiny.", provenance: "documented" },
    { id: "emblem_day_demigod", name: "Day Demigod Emblem", icon: "☀", ingredients: ["red_gem", "roller_skates"], bond: "day_demigod", effect: "Wearer joins the Day Demigod bond.", text: "SPD +10%. Wearer joins Day Demigod.", combat: { spdPct: 0.10 }, provenance: "documented" },
    { id: "emblem_xianzhou", name: "Xianzhou Emblem", icon: "🐉", ingredients: ["red_gem", "folding_knife"], bond: "xianzhou", effect: "Wearer joins the Xianzhou bond.", text: "On-Field Strength +20%. Wearer joins Xianzhou.", combat: { onFieldDmgPct: 0.20 }, provenance: "documented" },
    { id: "emblem_night_demigod", name: "Night Demigod Emblem", icon: "🌙", ingredients: ["red_gem", "peace_pistol"], bond: "night_demigod", effect: "Wearer joins the Night Demigod bond.", text: "Off-Field Strength +20%. Wearer joins Night Demigod.", combat: { offFieldDmgPct: 0.20 }, provenance: "documented" },
    { id: "emblem_planet_of_festivities", name: "Planet of Festivities Emblem", icon: "🎡", ingredients: ["red_gem", "lucky_star"], bond: "planet_of_festivities", effect: "Wearer joins the Planet of Festivities bond.", text: "Lucky Strike Rate +10%. Wearer joins Planet of Festivities.", combat: { luckyRate: 0.10 }, provenance: "documented" },
    { id: "emblem_wolf_hunt", name: "Wolf Hunt Emblem", icon: "🐺", ingredients: ["red_gem", "flower_of_life"], bond: "wolf_hunt", effect: "Wearer joins the Wolf Hunt bond.", text: "HP +10%. Wearer joins Wolf Hunt.", combat: { hpPct: 0.10 }, provenance: "documented" },
    { id: "emblem_belobog", name: "Belobog Emblem", icon: "❄", ingredients: ["red_gem", "batch_armor"], bond: "belobog", effect: "Wearer joins the Belobog bond.", text: "DMG Mitigation +10%. Wearer joins Belobog.", combat: { dmgReduction: 0.10 }, provenance: "documented" },
    { id: "emblem_galactic_voyager", name: "Galactic Voyager Emblem", icon: "🚀", ingredients: ["red_gem", "aether_drill"], bond: "galactic_voyager", effect: "Wearer joins the Galactic Voyager bond.", text: "Break Efficiency +25%. Wearer joins Galactic Voyager.", combat: { breakEfficiency: 0.25 }, provenance: "documented" },
    { id: "emblem_cosmic_scholar", name: "Cosmic Scholar Emblem", icon: "📚", ingredients: ["red_gem", "photon_cell"], bond: "cosmic_scholar", effect: "Wearer joins the Cosmic Scholar bond.", text: "Initial Energy +30. Wearer joins Cosmic Scholar.", combat: { initialEnergy: 30 }, provenance: "documented" },
    { id: "emblem_follow_up", name: "Follow-Up Emblem", icon: "🌀", ingredients: ["blue_gem", "roller_skates"], bond: "follow_up", effect: "Wearer joins the Follow-Up ATK bond.", text: "SPD +10%. Wearer joins Follow-Up ATK.", combat: { spdPct: 0.10 }, provenance: "documented" },
    { id: "emblem_skill_points", name: "Skill Points Emblem", icon: "🎴", ingredients: ["blue_gem", "folding_knife"], bond: "skill_points", effect: "Wearer joins the Skill Points bond.", text: "On-Field Strength +20%. Wearer joins Skill Points.", combat: { onFieldDmgPct: 0.20 }, provenance: "documented" },
    { id: "emblem_debuff", name: "Debuff Emblem", icon: "☠", ingredients: ["blue_gem", "peace_pistol"], bond: "debuff", effect: "Wearer joins the Debuff bond.", text: "Off-Field Strength +20%. Wearer joins Debuff.", combat: { offFieldDmgPct: 0.20 }, provenance: "documented" },
    { id: "emblem_aoe_atk", name: "AoE ATK Emblem", icon: "🔆", ingredients: ["blue_gem", "lucky_star"], bond: "aoe_atk", effect: "Wearer joins the AoE ATK bond.", text: "Lucky Strike Rate +10%. Wearer joins AoE ATK.", combat: { luckyRate: 0.10 }, provenance: "documented" },
    { id: "emblem_bloodflame", name: "Bloodflame Emblem", icon: "🩸", ingredients: ["blue_gem", "flower_of_life"], bond: "bloodflame", effect: "Wearer joins the Bloodflame bond.", text: "HP +10%. Wearer joins Bloodflame.", combat: { hpPct: 0.10 }, provenance: "documented" },
    { id: "emblem_dot", name: "DoT Emblem", icon: "🔥", ingredients: ["blue_gem", "batch_armor"], bond: "dot", effect: "Wearer joins the DoT bond.", text: "SPD +10%. Wearer joins DoT.", combat: { spdPct: 0.10 }, provenance: "documented" },
    { id: "emblem_break", name: "Break Emblem", icon: "💥", ingredients: ["blue_gem", "aether_drill"], bond: "break", effect: "Wearer joins the Break bond.", text: "Break Efficiency +25%. Wearer joins Break.", combat: { breakEfficiency: 0.25 }, provenance: "documented" },
    { id: "emblem_energy", name: "Energy Emblem", icon: "⚡", ingredients: ["blue_gem", "photon_cell"], bond: "energy", effect: "Wearer joins the Energy bond.", text: "Initial Energy +30. Wearer joins Energy.", combat: { initialEnergy: 30 }, provenance: "documented" }
  ];

  var consumables = [
    { id: "disassembly_wrench", name: "Disassembly Wrench", icon: "🔧", effect: "remove all gear from a character (single use; a \"Precision\" version is infinite).", provenance: "documented" },
    { id: "smelting_furnace", name: "Smelting Furnace", icon: "🔥", effect: "transform a piece of gear into a random piece of the same type.", provenance: "documented" },
    { id: "staff_projector", name: "Staff Projector", icon: "🎥", effect: "copy a 3-cost-or-lower character (1-star) into prep. (\"Perfect Projector\" copies any character.)", provenance: "documented" },
    { id: "good_fortune_token", name: "Good Fortune Token", icon: "🎟", effect: "choose 1 of the 4 recommended advanced equipment for a character.", provenance: "documented" },
    { id: "privilege_card", name: "Special Privilege Card", icon: "💳", effect: "upgrade an advanced equipment into its privileged version (or upgrade one already worn).", provenance: "documented" }
  ];

  var environmentIndexFunds = [
    "Energy", "Day Demigod", "Xianzhou", "Wolf Hunt", "Follow-Up ATK",
    "Bloodflame", "Express Cohort", "Cosmic Scholar", "Belobog",
    "Galactic Voyager", "Night Demigod", "Break", "AoE ATK", "Debuff"
  ];

  var environmentInvitations = [
    "Express Cohort", "Break", "Energy", "DoT", "Quantum Resonance", "Skill Points"
  ];

  var environments = [
    { id: "long_term_gains", name: "Long-Term Gains", category: "Economy", effect: "roughly halves shop refresh cost - good in all scenarios", run: { refreshCostOverride: 1 }, implemented: true, provenance: "documented" },
    { id: "economic_overheat", name: "Economic Overheat / Hyperheat", category: "Economy", effect: "ton of rewards", run: { nodeGoldBonus: 2 }, implemented: true, provenance: "placeholder" },
    { id: "the_sunken_area", name: "The Sunken Area", category: "Economy", effect: "extra gold", run: { startGoldBonus: 8 }, implemented: true, provenance: "placeholder" },
    { id: "downward_mobility", name: "Downward Mobility of Talent", category: "Talent / Shop", effect: "shop can sell 2-star units", run: { twoStarChance: 0.10 }, implemented: true, provenance: "documented" },
    { id: "job_rotation", name: "Job Rotation", category: "Talent / Shop", effect: "", implemented: false, provenance: "documented" },
    { id: "secondhand_market", name: "Secondhand Market", category: "Talent / Shop", effect: "", run: { shopCostReduction: 1 }, implemented: true, provenance: "placeholder" },
    { id: "download_mobility", name: "Download Mobility of Talent", category: "Talent / Shop", effect: "", implemented: false, provenance: "documented" },
    { id: "dot_contract", name: "DoT Contract", category: "Contract", effect: "", implemented: false, provenance: "documented" },
    { id: "skill_point_contract", name: "Skill Point Contract", category: "Contract", effect: "repeatedly grants Dan Heng • Imbibitor Lunae, Sparkle, Sparxie for free", implemented: false, provenance: "documented" },
    { id: "stellaron_contract", name: "Stellaron Hunter Contract", category: "Contract", effect: "", implemented: false, provenance: "documented" },
    { id: "special_guest_sampo", name: "Special Guest Expert: Sampo", category: "Special Guest Expert", effect: "adds Expert Advisor Sampo to the store; each new node Sampo brings a gift; higher Sampo star = better gift", implemented: false, provenance: "documented" },
    { id: "grail_invitation", name: "Invitation to Holy Grail of Destiny", category: "Holy Grail", effect: "grants a Grail Emblem", run: { startingEquipment: "emblem_holy_grail" }, implemented: true, provenance: "documented" },
    { id: "grail_contract", name: "Contract of Holy Grail of Destiny", category: "Holy Grail", effect: "grants Rin Tohsaka + Gilgamesh, then Archer after 2 Grail rewards", run: { startingUnits: ["rin", "gilgamesh"], grailReward: { count: 2, unit: "archer" } }, implemented: true, provenance: "documented" },
    { id: "quantum_environment", name: "Quantum Environment (SP / Quantum special)", category: "Special", effect: "grants Fu Xuan/Seele when you level Sparkle/Tribbie (acts as a gold source too)", implemented: false, provenance: "documented" },
    { id: "rainbow_age", name: "The Rainbow Age", category: "Age", effect: "All your Investment Strategies this run become PRISMATIC quality - higher risk (enemies scale up), used for high-roll/flexible play.", run: { strategyRarity: "prismatic" }, implemented: true, provenance: "documented" },
    { id: "gold_age", name: "Gold Age", category: "Age", effect: "All strategies become GOLD.", run: { strategyRarity: "gold" }, implemented: true, provenance: "documented" },
    { id: "silver_age", name: "Silver Age", category: "Age", effect: "All strategies become SILVER and (importantly) picking high-quality strategies no longer raises enemy difficulty - considered very strong for STABLE clears.", run: { strategyRarity: "silver", difficultyBonus: 0 }, implemented: true, provenance: "documented" }
  ];

  var strategies = [
    { id: "investment_level_up", name: "Investment Level Up", rarity: "", effect: "raises the quality of your next Strategy by 1.", run: { upgradeNext: true }, implemented: true, provenance: "documented" },
    { id: "its_a_wrap", name: "It's A Wrap", rarity: "Prismatic", effect: "disables all protagonists' \"Plot Armor\", gain equal swaps.", seasonStatus: "later", implemented: false, provenance: "documented" },
    { id: "intern_development", name: "Intern Development Plan", rarity: "", effect: "gain Intern Projector; increases 1-cost characters' On/Off-Field Strength.", seasonStatus: "uncertain", implemented: false, provenance: "documented" },
    { id: "twin_stars", name: "Gift of Twin Stars", rarity: "", effect: "obtain 2 random Emblems.", run: { randomEmblems: 2 }, implemented: true, provenance: "documented" },
    { id: "talent_bundle", name: "Talent Bundle", rarity: "", effect: "guaranteed 3-cost / 4-cost character among gold handouts.", implemented: false, provenance: "documented" },
    { id: "talent_bundle_plus", name: "Talent Bundle+", rarity: "", effect: "guaranteed 3-cost / 4-cost character among gold handouts.", implemented: false, provenance: "documented" },
    { id: "gold_investment", name: "Gold Investment", rarity: "Gold", effect: "immediately choose one of three GOLD strategies, with 3 refreshes (extra refresh after 3 nodes).", run: { immediateRarity: "Gold", refreshes: 3, bonusRefreshAfter: 3 }, implemented: true, provenance: "documented" },
    { id: "silver_investment", name: "Silver Investment", rarity: "Silver", effect: "choose one of three Silver/non-refreshable/... Strategies after several nodes.", implemented: false, provenance: "documented" },
    { id: "prismatic_futures", name: "Prismatic Futures", rarity: "Prismatic", effect: "choose one of three Silver/non-refreshable/... Strategies after several nodes.", implemented: false, provenance: "documented" },
    { id: "gold_futures", name: "Gold Futures", rarity: "Gold", effect: "choose one of three Silver/non-refreshable/... Strategies after several nodes.", implemented: false, provenance: "documented" },
    { id: "surplus_value", name: "Surplus Value", rarity: "", effect: "gain +1 Gold per 30 remaining Action Value at finalization (up to 4).", run: { surplusValue: true }, implemented: true, provenance: "documented" },
    { id: "special_ops_fund", name: "Special Ops Fund", rarity: "", effect: "gain 7 Gold when entering a node (economy).", run: { goldPerNode: 7 }, implemented: true, provenance: "documented" },
    { id: "struggle_protocol", name: "Struggle Protocol", rarity: "", effect: "buying EXP costs 6 Squad HP instead of Gold; restores 50 HP after boss fights (economy/sustain hybrid).", run: { xpCostHp: 6, bossHeal: 50 }, implemented: true, provenance: "documented" },
    { id: "scale_management", name: "Scale Management", rarity: "", effect: "raises max level cap and grants Wealth Gem + 40 Gold.", run: { goldOnPick: 40, maxLevelBonus: 1, equipmentOnPick: "wealth_gem" }, implemented: true, provenance: "documented" },
    { id: "volley_of_arrows", name: "Volley of Arrows", rarity: "", effect: "fires Wind arrows = squad total stars + X, each dealing Wind DMG (damage scaling).", implemented: false, provenance: "documented" },
    { id: "massive_layoffs", name: "Massive Layoffs", rarity: "", effect: "sell all on-field/prep characters for double Gold; gain free refreshes.", implemented: false, provenance: "documented" },
    { id: "empty_stock", name: "Empty Stock", rarity: "", effect: "gain basic equipment + EXP under conditions.", implemented: false, provenance: "documented" },
    { id: "asta_hellhound", name: "Asta's Hellhound!", rarity: "Gold", effect: "obtain a \"Peppy\" with \"Gáe Bolg\".", implemented: false, provenance: "documented" },
    { id: "furbosin_village", name: "Mystery of Furbosin Village", rarity: "", effect: "grant \"furbo\" units/emblems (Wolf Hunt themed).", implemented: false, provenance: "documented" },
    { id: "furbo_cedures", name: "Resignation Furbo-cedures", rarity: "", effect: "grant \"furbo\" units/emblems (Wolf Hunt themed).", implemented: false, provenance: "documented" },
    { id: "qingque_expert", name: "Celestial Jade Expert: Qingque", rarity: "Prismatic", effect: "grants an Expert Advisor Qingque with 3 random Emblems and puts her in the store for the run.", run: { advisor: "qingque", advisorEmblems: 3 }, implemented: true, provenance: "documented" },
    { id: "tingyun_expert", name: "Trading Expert: Tingyun", rarity: "", effect: "Recruit Expert Advisor Tingyun and unlock this Advisor in the store.", run: { advisor: "tingyun" }, implemented: true, provenance: "documented" },
    { id: "gallagher_expert", name: "Expert Drinksmith: Gallagher", rarity: "", effect: "Recruit Expert Advisor Gallagher and unlock this Advisor in the store.", run: { advisor: "gallagher" }, implemented: true, provenance: "documented" },
    { id: "advisor_gallagher", name: "Advisor Gallagher", rarity: "", effect: "Recruit Expert Advisor Gallagher and unlock this Advisor in the store.", run: { advisor: "gallagher" }, implemented: true, provenance: "documented" },
    { id: "advisor_tingyun", name: "Advisor Tingyun", rarity: "", effect: "Recruit Expert Advisor Tingyun and unlock this Advisor in the store.", run: { advisor: "tingyun" }, implemented: true, provenance: "documented" },
    { id: "call_an_expert", name: "Call an Expert: Gold / Prismatic", rarity: "Gold / Prismatic", effect: "grant Expert Advisors.", implemented: false, provenance: "documented" },
    { id: "fusion_summon", name: "Fusion Summon", rarity: "", effect: "", implemented: false, provenance: "documented" },
    { id: "complete_disassembly", name: "Complete Disassembly", rarity: "", effect: "", implemented: false, provenance: "documented" },
    { id: "perfect_evolution", name: "Perfect Evolution", rarity: "", effect: "", implemented: false, provenance: "documented" },
    { id: "rise_above_all", name: "Rise Above All", rarity: "", effect: "", implemented: false, provenance: "documented" },
    { id: "dominating_stats", name: "Dominating Stats", rarity: "", effect: "", implemented: false, provenance: "documented" },
    { id: "endless_cycles", name: "Endless Cycles", rarity: "", effect: "", implemented: false, provenance: "documented" },
    { id: "precise_demolition", name: "Precise Demolition", rarity: "", effect: "", implemented: false, provenance: "documented" },
    { id: "taking_it_easy", name: "Taking It Easy I / II / III", rarity: "", effect: "", implemented: false, provenance: "documented" },
    { id: "fortunes_favor", name: "Fortune's Favor", rarity: "", effect: "", implemented: false, provenance: "documented" },
    { id: "divine_aid", name: "Divine Aid", rarity: "", effect: "", implemented: false, provenance: "documented" },
    { id: "liquidate", name: "Liquidate", rarity: "", effect: "", implemented: false, provenance: "documented" },
    { id: "quid_pro_quo", name: "Quid Pro Quo", rarity: "", effect: "", implemented: false, provenance: "documented" },
    { id: "want_it_all", name: "I Want It ALL: Silver / Gold / Prismatic", rarity: "Silver / Gold / Prismatic", effect: "", implemented: false, provenance: "documented" },
    { id: "lucky", name: "Lucky...", rarity: "", effect: "", implemented: false, provenance: "documented" }
  ];

  var enemies = {
    debtCollector: {
      id: "debtCollector",
      name: "Debt Collector",
      initials: "DC",
      hp: 2400,
      atk: 200,
      def: 250,
      spd: 95,
      toughness: 40,
      weakness: ["Lightning"],
      basic: { name: "Foreclosure", multiplier: 1.0, targets: 1 },
      provenance: "placeholder"
    },
    ipcEnforcer: {
      id: "ipcEnforcer",
      name: "IPC Enforcer",
      initials: "IE",
      hp: 3600,
      atk: 230,
      def: 320,
      spd: 101,
      toughness: 60,
      weakness: ["Fire", "Imaginary"],
      basic: { name: "Asset Seizure", multiplier: 1.0, targets: 1 },
      skill: { name: "Margin Call", multiplier: 1.4, targets: "all", every: 3 },
      provenance: "placeholder"
    },
    rivalBroker: {
      id: "rivalBroker",
      name: "Rival Broker",
      initials: "RB",
      hp: 4200,
      atk: 245,
      def: 300,
      spd: 104,
      toughness: 70,
      weakness: ["Quantum", "Wind"],
      basic: { name: "Hostile Bid", multiplier: 1.05, targets: 1 },
      skill: { name: "Short Sell", multiplier: 1.2, targets: 1, every: 2, dot: { type: "Bleed", multiplier: 0.4, turns: 2 } },
      provenance: "placeholder"
    },
    auctionOverseer: {
      id: "auctionOverseer",
      name: "Auction Overseer",
      initials: "AO",
      hp: 12000,
      atk: 340,
      def: 420,
      spd: 108,
      toughness: 100,
      weakness: ["Lightning", "Fire", "Wind"],
      basic: { name: "Gavel Strike", multiplier: 1.15, targets: 1 },
      skill: { name: "Market Collapse", multiplier: 1.6, targets: "all", every: 2 },
      boss: true,
      provenance: "placeholder"
    }
  };

  var run = {
    startGold: 12,
    startSquadHp: 100,
    startLevel: 3,
    maxLevel: 10,
    teamSizePerLevel: true,
    maxOnField: 4,
    maxOffField: 6,
    shopSize: 5,
    refreshCost: 2,
    buyXpCost: 4,
    xpPerBuy: 4,
    interestPer: 10,
    interestMax: 5,
    battleWinXp: 2,
    battleWinGold: 5,
    winStreakGold: 1,
    sellRate: 0.5,
    planes: 3,
    nodesPerPlane: 5,
    nodeSequence: ["reward", "battle", "supply", "encounter", "boss"],
    nodeGold: { reward: 3, battle: 5, supply: 2, encounter: 8, boss: 12 },
    turnLimits: { reward: 1200, battle: 1500, supply: 1200, encounterEasy: 1500, encounterHard: 1200, boss: 1800 },
    encounterHardBonusGold: 6,
    xpToNext: { 3: 4, 4: 6, 5: 16, 6: 36, 7: 48, 8: 60, 9: 72, 10: null },
    shopOdds: {
      1: { 1: 1.00 }, 2: { 1: 1.00 }, 3: { 1: 1.00 },
      4: { 1: 0.65, 2: 0.25, 3: 0.10 },
      5: { 1: 0.45, 2: 0.33, 3: 0.20, 4: 0.02 },
      6: { 1: 0.30, 2: 0.40, 3: 0.25, 4: 0.05 },
      7: { 1: 0.19, 2: 0.30, 3: 0.40, 4: 0.10, 5: 0.01 },
      8: { 1: 0.18, 2: 0.25, 3: 0.32, 4: 0.22, 5: 0.03 },
      9: { 1: 0.15, 2: 0.20, 3: 0.25, 4: 0.30, 5: 0.10 },
      10: { 1: 0.05, 2: 0.10, 3: 0.20, 4: 0.40, 5: 0.25 }
    },
    starMultipliers: { 1: 1, 2: 1.8, 3: 3.2 },
    squadHpLoss: { battle: 12, encounterEasy: 10, encounterHard: 16, boss: 20, reward: 4, supply: 4 },
    rating: [
      { min: 90, grade: "SSS" },
      { min: 75, grade: "SS" },
      { min: 60, grade: "S" },
      { min: 50, grade: "A" },
      { min: 40, grade: "B" },
      { min: 25, grade: "C" },
      { min: 0, grade: "D" }
    ],
    strategyOfferCount: 3,
    environmentOfferCount: 3
  };

  var byId = function (list, id) {
    for (var i = 0; i < list.length; i++) {
      if (list[i].id === id) {
        return list[i];
      }
    }
    return null;
  };

  return {
    meta: {
      game: "Currency Wars: Zero-Sum Game",
      version: "4.6",
      snapshot: "2026-10-15",
      archivedBy: "CurrencyWarsLegacy",
      provenanceLegend: {
        verified: "Captured from the 4.6 game/Data Bank.",
        documented: "Stated in the 4.6 research snapshot.",
        placeholder: "Remake value, not official. Replace when verified data is available."
      }
    },
    bonds: bonds,
    independentBonds: independentBonds,
    costRoster: costRoster,
    empowerments: empowerments,
    equipment: {
      basic: basicEquipment,
      advanced: advancedEquipment,
      special: specialEquipment,
      consumables: consumables
    },
    environments: environments,
    environmentIndexFunds: environmentIndexFunds,
    environmentInvitations: environmentInvitations,
    strategies: strategies,
    enemies: enemies,
    run: run,
    bondById: function (id) { return byId(bonds, id); },
    environmentById: function (id) { return byId(environments, id); },
    strategyById: function (id) { return byId(strategies, id); },
    equipmentById: function (id) {
      return byId(basicEquipment, id) || byId(advancedEquipment, id) ||
        byId(specialEquipment, id) || byId(consumables, id);
    }
  };
});
