# Changelog

All notable changes to CurrencyWarsLegacy are recorded here. Dates use ISO format.

## Unreleased

- Excluded the 4.7 Plot Armor effect from the 4.6 Itinerary and marked Intern Development Plan as unconfirmed. Preserved both source records in the evidence ledger.

- Added Investment Level Up, Gold Investment and the five named Advisor grants from the archive. Added strategy refreshes, the three-node bonus, rarity previews and rank-based difficulty on selection. Removed the old flat Rainbow Age difficulty bonus.
- Added separate Advisor shop and merge handling. Equipment above the merged unit's three slots now returns to inventory.
- Distinguished reference-only strategies in the Itinerary. Added the 40-entry evidence ledger, Advisor and strategy tests and an extended 100-run test.

- Enabled Invitation to Holy Grail of Destiny and Contract of Holy Grail of Destiny from the archived environment list. Added the Grail Emblem, the two starting units, the second Wish payout and visible progress for both the contract and the current Wish.

- Implemented Gift of Twin Stars through the seeded strategy pool and the existing equipment inventory.
- Restored the missing Scale Management Wealth Gem. Special Ops Fund now pays on node entry, including supply nodes.
- Matched the EXP button, purchase validation and log to Struggle Protocol's HP cost and the configured EXP amount. Prevented charges beyond the last known EXP threshold.
- Added checks for all five active strategies, including Emblem equipment, repeat claims, entry payments, healing limits and AV thresholds.

- Fixed a benched Planet Superstar still appearing in run and battle state. The saved choice returns when eligible again.

- Added `node tools/check.js` to check browser script syntax and run all four existing checks offline.

## 2026-12-19

### Added

- Hyacine as a 2-cost On-Field Remembrance healer with Little Ica as a memosprite (own HP/SPD/turn, targetable) and a shared healing tally that Ica converts into Wind damage.
- `battle.healingTally` / `getState().healingTally`, max-HP-based heal fields for Skills and Ultimates, summon healing fields, and Ultimate `summonAction`.
- Per-character synthesized hit SFX in `audio.js` using Web Audio: 31 unique profiles (one per implemented character), with generic enemy/unknown fallbacks.
- `tools/audio-test.js` to require an SFX profile and unique fundamental for every implemented character.
- Floating damage-number tags above the number: CRIT, LUCKY, BREAK, SUPER BREAK and DOT.
- Source metadata on damage events (`sourceUid`, `sourceCharacterId`, `sourceSide`) for SFX and future UI use.
- Evanescia as a 2-cost Both-position Physical Elation DPS: Energy ↔ Certified Banger loop, off-field Certified Banger copy, shared Punchline generation, Master Fox, Elation Skill, Petal Rain and Fox-Marked vulnerability.
- Shared Certified Banger helpers (`gainCertifiedBanger`, `getCertifiedBanger`, `consumeCertifiedBanger`), `energyGained` events, `getElation`, and generic `performElationSkill`.
- Skill blast support (`skill.adjacentMultiplier`), shared Punchline gain on Basic/Skill (`punchlineGain`), off-field Skill SP override (`offFieldSpCost`) and per-extra-hit Toughness values.
- Mortenax Blade as a 2-cost off-field Fire/Nihility unit: battle-start Zone, Balefire Bind, max-HP Skill, Charge-triggered follow-up Skill and Zone damage bonuses.
- Generic Zone support (`kit.zone`, `deployZone`, `getZoneDamageBonus`, `getZoneUltimateDamageBonus`), `autoOffFieldUltimate`, `skill.maxHpDamagePct`, `skill.requireHpAbove` and max-HP-based Skill damage.
- Dan Heng • Permansor Terrae as a 2-cost off-field shield support: skill-only kit, Bondmate flat ATK, front-line shields and the untargetable no-HP Souldragon standard summon.
- Support for skill-only kits (`skillOnly`), standard summons (`summonKind: "spirit"`), `hostUid`/`hasHp`/`targetable` state, `hasUltimate` UI state, `getFrontlinePlayers`, `addShieldCapped`, `getBondmateShieldCap`, flat ATK status data and `atkFlat` in `getAtk`.
- Ashveil as a 2-cost Both-position Lightning Follow-Up DPS with Bait, Charge, Gluttony, enhanced Ultimate follow-ups, team CRIT DMG and off-field Bait targeting.
- Engine support for Bait helpers (`getAshveilBaitTarget`, `setAshveilBait`, `ensureAshveilBait`, `getBaitDefReduction`), `skill.type: "baitStrike"`, `ultimate.multiplierByStar`, off-field preferred target status, and Ashveil UI state/resources.
- Gilgamesh as a 2-cost Both-position Lightning unit: equipment-scaled Lucky Strike DMG, team ATK/CRIT DMG aura, Interest (SPD/CRIT stacks), King's Recognition DEF ignore, Enuma Elish and allied-Ultimate energy/Interest effects.
- Engine support for star-scaled Basic/Skill/adjacent/extra-hit multipliers, `skill.selfStatus`, `defIgnore`, `luckyRate`/`luckyDmg` status data, `ultimateDmgPct`, and `addInterest`.
- Seele as a 3-cost On-Field Quantum DPS: Skill/Ultimate multiplier boosts, SPD buff, automatic free Skill at 70% HP, low-HP execution, Resurgence extra turns and Amplified.
- Generic extra-turn support (`grantExtraTurn`, `extraTurnActive`, priority turn ordering), `ultimate.selfStatus`, free Skill casts (`useSkill(..., {free:true})`), `executeEnemy` and the EXECUTE damage-number tag.
- Started the 3-cost tier.
- Natasha as a 3-cost Both-position passive healer: Ultimate-only kit, Gift stacks, enemy-attack Energy, auto-cast at full Energy, and front-line-only healing/buffs.
- Passive-unit engine support: exclusion from AV/turn order, `passive` state/UI, and Ultimate-only validation.
- Gift support in `useUltimate` (`giftOfRebirth`) and the `natasha_gift` status with damage/heal data.
- Jingliu as a 3-cost Off-Field Ice unit from the zero-sum off-field data: max-HP Skill/Ultimate damage, 33% self HP Skill cost, Bloodflame member front-line drain, squad CRIT DMG, Frostbane and a below-5%-HP Ultimate trigger.
- Engine support for `ultimate.trigger: "lowHp"`, low-HP Ultimate auto-triggering via hooks, `consumeHp`/`hpConsumed`, `useJingliuBladeSkill`, `jingliuMoon`, and off-field kits without a Basic.
- Himeko as a 3-cost Off-Field Expert Advisor skill-only kit: Break Effect star scaling, Charge from Weakness Breaks, 3-Charge all-target follow-up and +DMG taken marking.
- Engine support for `talent.breakEffectByStar`; Himeko Charge state/UI and follow-up hooks.
- Saber as a 3-cost Both-position Wind unit: AoE Basic with enemy-count bonus and Core Resonance conversion, 360-cost Excalibur Ultimate with 10+bonus random hits, bonus-hit tracking from allied Ultimates, +CRIT DMG and 120 overflow Energy.
- Engine support for skill-less on-field kits, `saberBasic`, `saberExcalibur`, overflow Energy in `gainEnergy`, and Saber state/UI.
- Anaxa as a 3-cost Off-Field Wind skill-only unit: multi-hit random Skill, temporary Weakness implants, 5-weakness Qualitative Exposure and extra Skill, CRIT DMG and team DMG / bond-member support.
- Engine support for `getDistinctWeaknesses`, `applyRandomWeakness`, exposure damage bonuses in `calculateDamage`, and Anaxa's `anaxaSkill`; enemy Weakness state now includes temporary Weakness statuses.
- Dr. Ratio as a 3-cost On-Field Imaginary DPS: Skill vulnerability, debuff-scaled fixed chance, 420/525/756% follow-ups, Wiseman's Folly mark triggers and follow-up Energy.
- Engine support for `countDebuffs`, random retargeting of dead follow-up targets, and Dr. Ratio's skill/mark/follow-up hooks.
- Sunday as a 3-cost Both-position Harmony unit: ally action advance, Energy restoration, Blessed CRIT DMG, off-field slot 1 Blessing and off-field DMG support.
- Engine support for player `path`, `getCritDmg`, `getSummonsFor`, `getFirstOffFieldPlayer`, `pickSundayAlly`, `sundaySkill`/`sundayBlessing`, and no-target skill actions.
- Acheron as a 3-cost On-Field Lightning unit: Slashed Dream resource, Basic/Skill generation, Crimson Knot, Violet Lightning markers, 9-stack Ultimate bonus damage, and The Abyss Nihility damage scaling.
- Engine support for `dotApplied`, Acheron's `acheronSkill`/`acheronUltimate`, and the separate Abyss damage scale.
- Himeko • Nova as a flagged partial 3-cost template: Navigator's Banner squad/self DMG buff only; Assist Skills, Starblazer and full base kit absent.
- Engine support for optional Basic/Ultimate actions and the targetless `himekoNovaSkill`.
- Cerydra as a flagged 3-cost both-position skill-only support: Merit/Nobility, 10-point Charge, Assault Skill/Basic copying, SP restore, extra Wind damage, off-field CRIT stats.
- Engine support for `cerydraSkill`, `pickCerydraAlly`, `tryUpgradeCerydraTitle`, `cerydraCharge` state/UI and the Cerydra hooks.
- Fugue as a passive 3-cost off-field support: Cloudfire extra Toughness, team 50% ignore-weakness Toughness reduction, team superbreak approximation, Toughness-based Energy, auto-cast Ultimate and 2-turn vulnerability.
- Engine support for `toughnessReduced`, `applyCloudBreakDamage`, `cloudToughness` state/UI, the Fugue 50% Toughness rule, team superbreak, and re-entrancy guards for Toughness-triggered auto Ultimates.
- Silver Wolf LV.999 as a flagged 3-cost on-field Elation template: Hidden Score, Punchline conversion, 180-point +40% DMG proxy, placeholder HSR Basic/Skill.
- Engine support for `punchlineGained`, `hiddenScore` state/UI and the Headliner independent bond.
- Phainon as a flagged 3-cost on-field template: 4 starting Coreflame, 12-point Coreflame, Basic/Skill HSR placeholders, 12-Coreflame transformation, 8 extra turns and +3 Coreflame on transformation end.
- Engine support for `phainonUltimate`, the Khaslana transformation status and extra-turn lifecycle.

### Changed

- Luocha is a 4-cost off-field skill-only healer with Cycle of Life (team DMG plus attack-triggered healing), First Aid stacks, lowest-HP% Skill auto-targeting and automatic low-HP healing. The field is implemented as a team status plus an `afterHit` heal, not a literal Zone.
- Engine support for `pickLowestHpFrontlinePlayer`, `luochaHeal`, `luochaFirstAid` state/UI and the Luocha hooks.
- Yanqing is a 4-cost off-field Ice DPS with a freezing Skill, a 140-Energy all-target Ultimate, Soulsteel Sync CRIT buffs and Energy gain from other squad members' debuffs.
- Engine support for `useYanqingSkill`, Frozen turn skipping, and Yanqing's energy/debuff hooks.
- Gepard added as a 4-cost passive on-field tank: battle-start front-line shields, enemy-attack Charge, a 4-Charge all-enemy counter and shield-over-Max-HP ATK amplification.
- Engine support for `useGepardCounter`, actionless/passive units without an Ultimate, shield-over-Max-HP ATK checks, and Gepard Charge state/UI.
- Fu Xuan added as a 4-cost passive off-field support: equal front-line damage sharing after a 10/15/20% reduction, team Lucky Strike DMG, Flip-based lethal protection and low-HP group healing.
- Engine support for `damagePlayer` sharing, `fuxuanShareActive`, `hasFuxuanFlips`, `checkFuxuanLowHp`, Flip state/UI, and deferred low-HP healing across shared damage.
- Silver Wolf added as a 4-cost both-position debuffer: Weakness implant, RES reduction, random Defects, Fatal Defect damage amplification, global DEF reduction and Weakness transfer.
- Engine support for `useSilverWolfSkill`, binary enemy ATK/SPD statuses, Fatal Defect damage-taken calculation, Defect random application and Weakness transfer.
- Robin added as a 4-cost off-field support: battle-start Aria team DMG aura, Concerto action advance and team ATK buff, 200-SPD countdown loop and attack-triggered additional hits.
- Engine support for `robinConcerto`, `startRobinConcerto`/`endRobinConcerto`, `robinBeatHits`, `sharesBond`, Robin countdowns and the `robinConcerto` state/UI label.
- Boothill added as a 4-cost on-field Break DPS: Standoff, Advantage Pockets, enhanced Basic extra hits and Five Beans Break damage, with flagged HSR-base Basic/Skill/Ultimate placeholders.
- Engine support for `getBoothillStandoff`, `useBoothillBasic`/`useBoothillSkill`/`useBoothillUltimate`, Standoff availability locks, Pocket gain and Boothill Break damage.
- Evernight added as a 4-cost both-position passive: team CRIT/Lucky buffs plus off-field Night memosprite, Memory, extra-turn ultimate and Darkest Night.
- Engine support for Night's custom memosprite turn, `addEvernightMemory`, `healEvernightPair`, Evernight ultimate/Darkest Night, array-based summon speed and Memory/Darkest Night state/UI.
- Hysilens added as a 4-cost on-field DoT DPS: Deep Sea Echo application, Echo/other-DoT detonation on attack, and HSR-base Skill/Ultimate placeholders.
- Engine support for `detonateHysilensEchoes`, `useHysilensSkill`/`useHysilensUltimate`, Echo DoT entries and detonation throttling.
- The Herta added as a 4-cost on-field Erudition DPS: Inspiration, A Bold Idea, Interpretation stacks, HSR-base actions and zero-sum Puppet Battle.
- Engine support for `useTheHertaSkill`/`useTheHertaUltimate`, `triggerHertaPuppets`, Interpretation stacks and Inspiration state/UI.
- Remembrance Trailblazer added as a 4-cost on-field summoner: Mem, Charge, Mem's Support True DMG, Baddies! Trouble! and the Lemme! Help You! extra-turn loop.
- Engine support for `summonTrailMem`, `addTrailMemCharge`, `useTrailBasic`/`useTrailSkill`/`useTrailUltimate`, Mem's custom turn, fixed summon speed and true damage state/UI.
- Castorice added as a 4-cost on-field Remembrance DPS: New Bud resource, HP-drain Skills, Netherwing summon/Breath/Wail and Lost Netherland.
- Engine support for `hpLost` on `playerDamaged`, Castorice New Bud/damage stacks, Netherwing custom turn, Wail/territory cleanup and New Bud UI.
- Sparxie added as a 4-cost passive Elation unit: Traffic, Top Traffic tiers, crystal rolls, Fan stacks and an Aha-moment approximation at 100 Punchline.
- Engine support for `useSparxieTopTraffic`, Traffic level/state checks and Aha/Fan hooks.
- Corrected The Herta's Puppet Battle to 1/3/5 mini Hertas by star, with each puppet dealing AoE damage.
- Deferred the four authored Elation kits (Yao Guang, Evanescia, Silver Wolf LV.999, Sparxie) to generic profiles until the Aha/Elation implementation pass.
- Hysilens now uses the HSR base kit (four-DoT Talent, Ultimate DoT detonation, three-turn Deep Sea Zone and Zone triggers) with the zero-sum Deep Sea Echo layered on top.
- Added Topaz & Numby as the first 5-cost beyond Firefly: off-field skill-only Payment Trouble?, Debt Proof, action advance, and per-battle bonus Gold.
- Added the battle-to-run meta Gold bridge (`battle.bonusGold` → `battleState.bonusGold` → `Run.finishBattle` → run Gold on victory), shown in the battle Gold header and recorded on `lastBattle`.
- Added Cyrene as a 5-cost on-field Remembrance support: Golden Epic stacks for twelve Golden Blood characters, Remembrance resource, 2-turn Paradise True-DMG zone, first-Ultimate off-field Ultimate activation and permanent zone. Added a Beloved One independent bond and tests/docs; the per-character Golden Epic table is wired for eleven rows, with Cipher's recorded-damage row still pending.
- Corrected Yunli: the 2-cost 入画 equipment meta was removed because the 5-cost zero-sum page has no equipment ability. Yunli now uses only the 5-cost Ultimate/Talent Sword Shield kit.
- Added bond icon metadata for all regular and independent bonds, showed icons in the run bond rail, and marked bonds whose combat/run effects are not wired yet. Added an icon assertion to the run tests.
- Wired Night Demigod's member front/back strength bonus using the 30/60/120/240% thresholds at bond levels 2/4/7/9, with a per-member combat scaling path and test. Lunar Essence rewards remain unmodelled.
- Wired Galaxy Ranger's member DMG/SPD bonuses (8/16/28/30% at bond levels 1-4) with thresholds 2/4/6/8 and test. Backline star scaling and the level-4 action advance remain unmodelled.
- Wired IPC's member Off-Field/Shield Strength (30%/100% and 10%/25%) and its +1/+3 Gold at normal battle and encounter node starts. Added combat coverage.
- Wired AoE ATK's member Lucky Rate/DMG (12/24/36/60% at thresholds 3/5/7/9) and Debuff's member front/back strength (20/60/120/250% at thresholds 2/4/6/8), with combat tests. Borrowed Ball and Lihuo mechanics remain unmodelled.
- Wired Quantum Resonance's enemy DMG-taken scaling (15/30/60/100% at thresholds 2/3/4/5) and Bloodflame's member Max HP/DMG scaling (10/20/30/45% and 10/25/40/60% at thresholds 2/4/6/8), with tests. Synchronized Frequency, bloodflame arena, HP recording and shield-conversion rules remain unmodelled.
- Wired Skill Points' team SPD (12/24/40/80%), team DMG (12/24/48/80%) and max SP (+2/+3/+4/+5) at thresholds 2/4/6/8, with combat test. The SP lottery remains unmodelled.
- Wired Belobog's member DMG (36/72%) and Stellaron Hunters' member DMG/Max HP (24/48/80% and 12/24/36%) at their thresholds. Creation Engine, Star Hunter assignment and coordinated attacks remain unmodelled.
- Wired Xianzhou's member front/back and SPD (20/40/80/200% and 8/16/32/60%) and Wolf Hunt's member front/back (15/30/50/90%) at their thresholds. Lightning-Lord, BorisIn, EXP and evolution mechanics remain unmodelled.
- Wired Galactic Voyager's per-character signature stats at 100/120/145% scaling (Argenti On-Field, Evanescia Initial Energy, Dr. Ratio SPD, Luocha Off-Field, Welt Lucky Rate). Sparxie's rotating node stat remains unmodelled.
- Wired Express Cohort's team front/back strength at 20/40/60% for thresholds 2/4/6. The Astral Express/Light Rail summon, action advance and defense shred remain unmodelled.
- Wired Planet of Festivities Superstar effects for Black Swan, Robin, The Dahlia, Sparkle and Sunday at thresholds 2/3/4/5/6, with automatic highest-cost fallback and combat tests. Added a bond-rail Superstar selector, run-level selection persistence and battle-config passthrough; non-Superstar bond mechanics remain.
- Completed Cyrene's Golden Epic table: Cipher's row now marks the highest-HP enemy as Old Patron, gives her 40k/200k/1m/2m starting recorded damage, adds 10k/50k/250k/500k + 50k/stack when she attacks Old Patron and records 50% of off-field ally damage to Old Patron. Added a combat test; Cipher's own 1-cost base kit remains generic.
- Wired the Wealth Gem: Red Gem + Blue Gem merges into it, and an equipped Wealth Gem increases the team size and off-field cap by one. Added a run test.
- Added all 16 Bond Emblems (8 faction red-gem recipes, 8 class blue-gem recipes), their icon/stat data and run-level bond membership. Emblems count toward active bonds and are passed into battle rosters. Added a run test for crafting, equipping and bond membership.
- Added an equipment-hook dispatch path and wired the remaining advanced unique effects, finishing with Eye for an Eye (front-line shield equal to 300% of holder DEF, and 250% pre-hit-shield reflection that cannot defeat). Added shield-strength equipment support and tests. Star Cleaver and Orbital Cannon remain stat-only by source.
- Added equipment icons and a visible equipment bar; drag equipment onto units to equip, and drag one inventory item onto another to merge via recipes. Expanded the catalog to 10 basic items and all 36 advanced items with two-item recipes, icons and stat components; unique advanced effects are still text-only. Added `Run.mergeEquipment` and full-catalog recipe tests.
- Wired Cyrene's Golden Epic table into eleven Golden Blood kits (Castorice, Hysilens, Trailblazer, Anaxa, Phainon, Cerydra, Evernight, Tribbie, Hyacine, Dan Heng and Aglaea); removed the uniform +5% placeholder and added `battle.goldenEpicStacks` plus table-specific modifiers. Cipher's recorded-damage row remains pending.
- Added Yunli as a 5-cost off-field passive counter/survival unit: full-Energy auto Ultimate, Sword Shield guard and counter, energy gain from attacks. Added damage guard/state/tests.
- Added Bronya as a 5-cost on-field Harmony support with Belobog/Bloodflame forms, immediate-action Skill, 57% DMG, front-strength/Lucky buffs, Coordinated Combat HP-cost branch and squad ATK/CRIT DMG Ultimate. Added `bronyaForm` run-to-battle selection and the Supreme Guardian independent bond.
- Added Jing Yuan as a 5-cost on-field Lightning summoner: untargetable Lightning-Lord spirit summon, 5 starting segments, +50 SPD per extra segment, 15-segment immediate action, segment-generating Skill/Ultimate, post-action advance and SP restore. Added custom summon-turn routing and state/tests.
- Added Black Swan as a 5-cost off-field Wind Arcana/DoT unit: Skill target+adjacent DEF shred, Ultimate Revealed, 65% Arcana application from battle entry/DoTs/attacks, Arcana turn-start damage with stack halving, team DMG buff and adjacent Arcana damage.
- Added the Destiny Diviner run meta: first field and every two victorious battles with Black Swan open a Divination Room with three Revelation Cards. Implemented Assertion, Deep Arcana, Original Arcana, Agility, Lucky and Blank Card; `battleConfig.divination`, `runSpdBonus`, shop-odds modification and enemy turn-start death handling support the system.
- Added the Holy Grail Wish run meta: bond-level-up opens a two-mission overlay; wins/no-defeat/Gilgamesh/Archer recruitment missions award Gold or Archer. Marked the Holy Grail bond implemented and added `run.phase === "grail"` rendering.
- Added Archer as a 5-cost on-field Quantum DPS: Circuit Connection Skill loop, SP-consume finisher, Ultimate Charge, HSR-base Charge follow-up, and the Magician unique bond temporary equipment. Added the Magician independent bond to the dataset.
- Added Welt as a 5-cost on-field Imaginary debuff DPS: Skill extra hits, Slow, Unavoidable stacks, Ultimate Imprisonment/Weightless and the battle-countdown meta extension (20/20/100 AV, cap 100/100/999). `enemyTurn` now honors Imprisonment; `extendTurnLimit` and `weltDmgTakenPct` support the kit.
- All in-game ability, Talent, status and mechanic names are now English. HSR/Currency Wars English names are used where available instead of mixing Chinese and English in the Character Lab, battle log, run UI and Codex.
- Clicking a fielded run character card now opens the Character Lab kit overlay for that character and its actual on/off-field position; bench cards still deploy on click, and drag-to-bench/move/sell remains available.
- Character Lab, shop and run unit cards now use muted cost-tinted backgrounds: 1-cost gray, 2-cost green, 3-cost blue, 4-cost purple and 5-cost gold, mixed into the dark surface instead of bright cost-badge colours.
- Fixed Experience purchase semantics: 4 Gold buys 4 XP per purchase (not 4 payments of 4 Gold). Level thresholds are now 4/6/16/36/48/60/72 XP for levels 3→10, so the 0/4 bar is XP and one 4-Gold purchase fills it at level 3.
- `summonTurn` supports all-target actions, damage scaling from the healing tally, healing-tally clearing and optional summon healing.
- Skill heal branches support max-HP healing, summon healing and companion summoning; fixed a latent `self` reference bug in the heal branch.
- Damage events now carry their source through hits, break damage, Super Break, DoTs and damage to summons.
- Battle UI resets the SFX throttle on battle start.
- `gainEnergy` now emits `energyGained` for conversion effects; Evanescia guards her own conversion so Certified Banger cannot loop forever.
- Off-field Skill actions can be SP-free through `skill.offFieldSpCost`.
- `validate-data` now permits `skillOnly` kits without Basic/Ultimate and requires their Skill; the battle UI hides the Energy bar and stats-overlay Energy line for units without an Ultimate.
- The Souldragon is grouped under its Bondmate (`hostUid`) instead of Dan Heng (`ownerUid`), while still being owned/scaled by Dan Heng.

### Notes

- Hyacine's Basic/Skill/Ultimate values and stat line are remake placeholders; the healing-tally concept follows the biligame talent summary and community notes. SPD-to-healing conversion, max-HP/Clear Skies state, Ika's own healing and All-Type RES PEN are not modelled yet.
- Hit SFX are synthesized rather than sampled; there is no mute control yet.
- Damage number tags may appear together (for example CRIT + LUCKY).
- Evanescia's Master Fox is simplified to trigger after her 240-Energy Ultimate rather than from a separate 240-energy accumulation check. Elation DMG is approximated with ATK damage plus the Elation stat; her Elation Skill's Punchline scaling is a remake placeholder. The full Aha unit, Aha Instant, Aha equipment, Aha stat copy and the general 20-starting-Certified-Banger rule are not implemented.
- Mortenax Blade's live 4.6 kit includes temporary pre-battle equipment (and a privilege upgrade if already equipped with 3 items); that is still deferred. The Zone, Balefire Bind, max-HP Skill and Charge follow-up work without it. Zone duration (3 turns), Balefire values, Charge threshold and the 4.6 Stellaron Hunters interaction are not fully pinned; the extra Skill bypasses the follow-up queue.
- Dan Heng • Permansor Terrae's Skill auto-selects the highest-ATK front-line ally as a remake choice. Shield expiry (3 turns), shield source tracking, and Souldragon removal when the Bondmate or Dan Heng is incapacitated are not modelled. His Souldragon follow-up bypasses the follow-up queue. The zero-sum kit intentionally has no Basic or Ultimate.
- Ashveil's on-field Basic/Skill are inferred from the HSR base kit; the zero-sum on-field page is under construction. Galaxy Ranger bond effects and the team follow-up CRIT DMG bonus are not modelled. The enhanced Ultimate follow-up bypasses the follow-up queue, and the Bait-attack trigger is throttled to once per action.
- Gilgamesh's Saber co-op follow-up, Interest-enhanced skill-only state and Interest clear, initial auto Basic, Energy bond and exact on/off equipment-amplification differences are not modelled. Team auras and equipment Lucky Strike DMG are snapshotted at battle start.
- Seele's Quantum Resonance stacks are not implemented (execution uses 0 Resonance); her auto Skill is throttled once per action; Basic/Ultimate base values come from the HSR 4.2 kit because the zero-sum page omits them.
- Natasha's 15(+5) Energy is implemented as base 15; Gift stacks roll once per cast; Gift's on-action heal triggers at turn start. Passive units never tick their own statuses because they do not take turns.
- Jingliu's zero-sum page is under construction and only the off-field kit is implemented; the Voyage Into the Canvas on-field data was ignored. The low-HP Ultimate triggers at turn start/after actions rather than immediately on HP loss. Bloodflame member count uses the bond name because the bond is not implemented.
- Himeko's Expert Advisor slot is not modelled; she deploys as a regular off-field unit. Follow-up attacks do not chain another Himeko follow-up. The engine lets all attacks reduce Toughness, so ignore-weakness is not distinct; Fire Break effects are not modelled.
- Saber's on-field zero-sum page only lists the hit-count talent; Basic/Ultimate, Core Resonance, CRIT DMG and overflow are reused from the off-field zero-sum group/HSR data. Max/start Energy 360/180, Basic's 20 base Energy and 10 Energy per removed Core Resonance are HSR/inferred. Bonus hits persist after Ultimates.
- Anaxa's "bond members receive double" team DMG is approximated by any shared bond name; Qualitative Exposure is computed dynamically; extra Skills do not count as additional ally actions.
- Dr. Ratio's zero-sum page lists only the enhanced talent; Basic/Skill/Ultimate, 140/70 Energy, Wiseman's Folly and 5 Energy per follow-up are HSR-derived. Follow-up count uses floor(chance/100) with only sub-100% rolls; this interpretation is flagged.
- Sunday's on-field section omits a Skill; the off-field Skill and HSR Basic are used for both positions. Ally targets are auto-selected instead of player-chosen. Blessed/Grace use 3-turn holder statuses instead of decrementing on Sunday's turn; the off-field DMG buff shares that duration. Energy 65/130 and the 30-Energy Skill are HSR base.
- Acheron's zero-sum page is under construction and lists only Violet Lightning/trace; Basic/Skill/Ultimate, Slashed Dream, Crimson Knot and the 9-stack requirement are HSR base. The multi-hit Ultimate is simplified to one hit per enemy; Violet Lightning/Crimson Knot application is throttled; The Abyss is a separate 115%/160% damage scale counting off-field Nihility allies.
- Himeko • Nova is a flagged partial template. The Assist Skill system, Starblazer/Territory, Navigator bond, full HSR base kit and any Basic/Ultimate are not implemented; skill SP cost is 0 because the template has no Basic.
- Cerydra is a flagged partial template: no Basic/Ultimate, auto-targeted Skill, Assault effect inferred from HSR base plus the zero-sum Basic-trigger clause. RES PEN is approximated as `dmgPct`, Skill CRIT DMG as general CRIT DMG, and the Nobility control cleanse is omitted. The front group's Glory to Caesar effects are applied in both positions; off-field CRIT/SP values may make off-field stronger than the raw front section.
- Fugue's team superbreak is approximated with the engine's Max-HP model (5% Max HP × post-50% Toughness/30 × star scale), not the exact HSR Toughness formula. Energy accumulates globally, not per target. 65/130 Energy and Ultimate Toughness 20 are HSR base; the zero-sum page does not show them. [Break] bond effects are not modelled. Cloudfire break emits `afterBreak` with `secondary:true`.
- Silver Wolf LV.999 is a flagged partial template: Basic/Skill are HSR-base placeholders; Aha stat copy, Elation Skill, transformation, Ultimate, tier-cap and Headliner effect are not implemented. Hidden Score 1:1 from Punchline and the 180-point +40% DMG proxy are implemented; the proxy is active at 180+ without a transformation state.
- Phainon is a flagged partial template: the zero-sum page is under construction and only has the Talent; Basic/Skill/Ultimate/Coreflame values are HSR base. The star-based front-line strength, extra-turn speed scaling, ally removal, all-enemy Physical Weakness and final hit are not implemented. The normal action after the Ultimate counts as one of the 8 extra turns.

## 2026-12-18

### Added

- Roadmap to 1.0 in the README: current-state audit, gap analysis, nine phases with exit criteria, effort estimate and next actions.
- `docs/gap-matrix.md`, a generated ledger of the implemented roster, combat kits, Bonds, Strategies, Environments, equipment and enemies.
- `tools/gap-report.js` to regenerate the gap matrix (`node tools/gap-report.js --write`).
- Provenance validation for Bonds, independent Bonds, equipment, Strategies, Environments and enemies, plus roster/cost cross-checks in `tools/validate-data.js`.
- Provenance flags on the independent Bonds and advanced/special/consumable equipment entries.
- `docs/research-sources.md`: archived 4.6 source inventory (Gachabase versioned tutorials, Biligame MediaWiki API, Fandom pages, official notes) and the extraction plan.
- Combat event bus (`on`/`off`/`emit`), `kit.hooks`, generic status API and a follow-up queue in `combat.js`.
- Tests for battle events, status lifecycle, team buff stat coverage and deterministic seeded battles.
- Position-specific combat kits (`combat.on` / `combat.off`) with validation and battle UI selection.
- Dan Heng • Imbibitor Lunae as a 2-cost On-Field character with authored kit (Squama Sacrosancta resource, enhanced Basic and ally SP triggers).
- Lingsha as a 2-cost On-Field Heal/Break character with a Fuyuan extra-action system (statless puppets, speed/actions, team damage/damage-reduction buffs, emergency Fuyuan actions).
- Memosprite vs extra-action distinction: memosprites are tagged `summonKind: "memosprite"` and keep HP/SPD/turns/targetability; Fuyuan live in a separate `battle.puppets` list with no stats of their own.
- Argenti as a 2-cost Both-position character: on-field kit with base/enhanced Ultimates (90/180 Energy), off-field automatic kit with Lucky Strike Ultimate upgrade, and Uplift stacking buffs.
- Shared Punchline pool (`battle.punchline`) with Elation-unit detection, gain/spend helpers, state exposure and battle HUD display.
- Yao Guang authored off-field kit: shared Punchline generation every 3 ally actions, Aha Instant at 100 Punchline (150% ATK AoE + 1 SP), Grin debuff and Cosmic Punchline Ultimate.
- `docs/design-notes.md` with persistent reminders (Mortenax Blade equipment deferral, Hyacine sources, Punchline rules).
- Hyacine alternative source inventory in `docs/research-sources.md` (namu.wiki, Baidu Baike, Miyoushe, Fandom caveat).

### Changed

- Unknown Bond members are reported once per Bond instead of once per member.
- Fixed stale mode-card and Character Lab copy; updated the authored-kit list in `docs/character-research.md`.
- Feixiao's kit reworked to Flying Aureus / Thunderhunt; the old Prey follow-up hook and fields were removed from her kit.
- Summons, Supreme Stance and summon-type skills are driven by kit fields instead of `characterId` checks.
- Team buffs cover `atkPct`, `def`, CRIT Rate, Lucky Strike stats, Break Effect, Break Efficiency and DMG Reduction; damage and Toughness math read those stats.
- Ruan Mei's `empowerment.buffBreakEfficiency` now adds Break Efficiency to her buffs.
- Firefly's 3-Break Supernova Overload, Kafka's Shock spread, Ruan Mei's extra Broken turn, Aventurine's ally-attack follow-up plus squad Shield, Sparkle's SP refund chance and Pela's Exposed DEF/damage debuff are wired from the slot text.
- Aglaea's Seam Stitch mark/extra damage and Garmentmaker SPD stacks, Qingque's suit tiles/Hidden Hand/140-Energy Ultimate and non-ending Skill, Feixiao's Flying Aureus resource and 7-hit Terrasplit, Firefly's Complete Combustion state and enhanced actions, Sparkle's highest-ATK Skill and SP prize draw, and Pela's pure Exposed debuff are wired.
- Ultimates can use a kit resource (`ultimate.resource`) instead of Energy; Feixiao uses Flying Aureus and the battle UI shows the resource.
- Follow-ups can target all enemies, emit `afterFollowUp`, and defer until the current hit finishes; `hitDepth` prevents nested resolution. `spSpent` was added for Skill Point triggers.
- Run engine exposes `offFieldBonus`, `teamSizeBonus`, `maxOnFieldSlots()` and `maxOffFieldSlots()`, and passes slot limits into battle configuration so equipment can add slots later.
- Expanded `tools/combat-test.js` and `tools/run-test.js` for the new kit behavior.
- Basic ATK enhanced forms can use a kit resource cost (`basic.enhanced.resourceCost`); kit resources are initialized from `combat.resources`.
- Skill Point spending now supports multi-point costs across team SP and temporary SP, and `spSpent` carries the team-SP amount spent.
- Battle UI resolves position-specific kits and exposes kit resources; Dan Heng's Squama count is displayed.
- Battle UI shows Fuyuan as small extra-action icons with remaining action counts and no HP bars; turn order labels them Actions. Memosprite circles are labelled "Memosprite".
- Added `playerDamaged` event, puppet summon/refresh/action helpers, debuff cleanse helper and generic team damage/damage-reduction reads from living puppets.
- Ultimates support an `enhanced` tier (energy threshold or Lucky Strike roll), `perEnemyMultiplier` and `extraHits`.
- Authored off-field units can use `autoOffField`, `offFieldSpeedByStar` and kit hooks; `battleStart`/`afterHit` drive Argenti's off-field Energy and Uplift.
- Status data values are multiplied by stacks and read as `atkPct`, `dmgPct`, `critRate` and `critDmg` stat contributions.
- All off-field units now use the default 200%/250%/300%/350% star-scaled off-field action speed; kits can override it with `offFieldSpeedByStar`.
- Generic off-field turns now emit `allyAction` as `support` so action-counter effects see them.
- Elation follow-ups gain the bonus from Yao Guang's `empowerment.elationFollowUpDmgPct` (+15%).

### Notes

- Level 10 is the shop-odds cap by design. Scale Management's raised cap still has no effect because the XP table ends at 10; extra deployment is planned through equipment (Wealth Gem / Off-Field slots), which is not implemented yet.
- Remaining kit gaps are listed in `docs/combat-spec.md` section 15: Technique abilities, Effect RES, and a few exact value distributions.
- Values not given by the slot text are remake placeholders: Firefly's auto-attack multiplier, Aventurine's follow-up Shield ratio, Sparkle's refund/prize chance and prize table, Pela's DEF reduction, Qingque's Skill DMG stack and Hidden Hand ATK boost.
- Dan Heng • Imbibitor Lunae's kit is a remake template from the biligame Zero-Sum Game page; exact SP sequencing and the 4.6 talent additions still need verification. His SPD/HP/ATK/DEF stats and some multipliers are placeholders.
- Lingsha's Fuyuan values follow the biligame Zero-Sum Game page; her Basic/Skill/Ultimate damage and healing values are remake placeholders. The "Fuyuan disappears if Lingsha is incapacitated" rule is not exercised because player units currently revive instead of permanently dying.
- Remembrance memosprites and extra actions are deliberately separate. Do not model Fuyuan as HP-having summons, and do not model Garmentmaker as a statless action.
- Argenti's Basic/Skill damage, stats and star-scaled ability percentages are remake placeholders; his Uplift values, Energy thresholds and Ultimate structure follow the biligame Zero-Sum Game page.
- Punchline is implemented as a shared pool, but the full Elation bond (Aha's summoned unit, random equipment, lottery and Certified Banger state) is still future work.
- Hyacine's biligame page is under construction; see `docs/research-sources.md` for secondary sources. Ika is a memosprite (own HP/stats), unlike Lingsha's Fuyuan.
- Mortenax Blade is deferred only on the temporary-equipment/Zone mechanic. Build him without that dependency, then revisit once the equipment system exists; recorded in `docs/design-notes.md`.

## 2026-11-17

### Added

- Standard Gambit vertical slice: Environment choice, three planes of Reward/Battle/Supply/Encounter/Boss nodes, Squad HP and a C-SSS rating.
- `run.js`, a headless run engine covering Gold, interest, win streaks, EXP/level, team size, shop odds, rerolls, buy/sell, bench and 3-copy merging to 3-star.
- `runScreen.js` rebuilt as a Prydwen-style preparation board: node track, Bond rail, five-card shop with cost odds, On/Off-Field slots, bench, EXP card, Store and Battle controls.
- Investment Environment/Strategy/Supply/Encounter choices now use full-screen card layouts with a Confirm step.
- Combat HUD expanded with phase/AV progress, Squad HP, Gold, AUTO, Bond DMG rail and larger party/enemy cards.
- Shop lock, search, hide/show, drag-and-drop deployment and per-unit gear selects.
- Only one copy of a character can be deployed at a time; duplicate deployment is blocked in the run engine and by drag/drop.
- Dragging a card onto an occupied slot replaces the occupant (field-to-field drags swap); holding a card reveals Sell zones on both sides of the bench.
- Sell value is total copy value (1x / 3x / 9x cost) with 2-star and 3-star cards depreciating by 1 Gold.
- Fixed the Encounter difficulty overlay staying open on top of the battle screen after choosing Easy/Hard.
- `docs/ui-reference.md` with layout notes and source links.
- `data/cw-4.6.js`, a canonical dataset with `verified` / `documented` / `placeholder` provenance for Bonds, equipment, enemies, run tables, Strategies and Environments.
- Off-Field deployment (untargetable, automatic turns) and 4 On-Field / 6 Off-Field limits in `combat.js`.
- Bond and equipment combat hooks, star scaling, shields, healing, buff ultimates and multi-target enemy skills.
- Enemy templates: Debt Collector, IPC Enforcer, Rival Broker and Auction Overseer.
- 2-cost characters: Kafka, Ruan Mei, Aventurine, Sparkle and Pela.
- `tools/validate-data.js` and `tools/run-test.js`; expanded `tools/combat-test.js` with Off-Field, Bond, equipment, star and enemy-skill coverage.

### Changed

- Character data, Bonds, equipment and investment codex entries now come from `data/cw-4.6.js` instead of duplicated inline arrays.
- Bond, equipment, Strategy and Environment descriptions now use the 4.6 snapshot wording. Entries the snapshot lists by name only no longer carry invented effect text.
- `battleScreen.js` accepts run battle configs and reports the result back to the run.
- The Combat Sandbox and Character Lab remain available as dev entries.
- Character Lab now lists 27 implemented characters.

### Notes

- The 4.6 season is gone; archived sources are the ground truth. Placeholder numbers are flagged in data.
- Characters without authored combat kits use a generic slice profile until their kits are ported.
- Off-Field DoT application to players, Emblems, advanced equipment synthesis, Expert Advisors, Overclock Gambit and saved runs remain out of scope for this slice.

## 2026-10-19

### Added

- Combat Sandbox screen, reachable from the mode select.
- Enemies display above the party; Aglaea displays below.
- Manual Basic/Skill/Ultimate controls with click-to-target selection.
- Auto-play toggle that resolves turns with the existing engine policy.
- HP, Energy, Toughness, Skill Point and Action Value bars, Golden Thread pips, battle log and victory/defeat result.
- Restart and Back controls for the sandbox.

### Changed

- Combat Sandbox rebuilt with circular character and enemy portraits using initials and element colours.
- HP bars now sit above circles; Energy (players) and Toughness (enemies) bars sit below.
- Added a left-side Turn Order panel with the Action Value budget and a 10-turn forecast.
- Added red ring/shake/HP-bar flash effects when a unit takes damage.
- Corrected Aglaea's kit: Rise, Exalted Renown summons/heals Garmentmaker; Dance, Destined Weaveress enters Supreme Stance, enhances Basic ATK, locks Skill and starts a countdown.
- Garmentmaker is now a full memosprite unit with HP, SPD, its own turn, Thorned Snare, enemy targetability and a small HP-bar circle next to Aglaea.
- Sandbox enemies now use infinite HP for testing; the run ends at exactly 2000 AV (about 20 turns at 100 SPD).
- Damage flashes now track a per-unit damage counter, so infinite-HP enemies still flash when hit.
- Corrected the archive kit text for Aglaea, Firefly, Feixiao and Qingque to their real HSR ability names/effects and documented Currency Wars empowerments.
- Added CRIT Rate / CRIT DMG and Lucky Strike Rate / Lucky Strike DMG rolls to damage.
- Added floating damage numbers with CRIT, Lucky Strike, DoT, Break and Super Break styling.
- Added an Ultimate cinematic that darkens the stage around the caster, highlights them, shows a name/Ultimate caption, and pauses turn timers for the effect.

### Notes

- Aglaea's core Supreme Stance is implemented. Seam Stitch and Garmentmaker's SPD-stack talent are still pending.
- Firefly, Feixiao and Qingque still use simplified combat behavior in the sandbox; their engine mechanics need a full HSR parity pass.
- Party expanded to four On-Field characters: Aglaea, Firefly, Feixiao and Qingque.
- Sandbox encounter expanded to three Debt Collectors and a 2500 AV limit.
- Ready Ultimates glow, and 1-4 use the corresponding party slot's Ultimate as a free action, including during enemy turns.
- Clicking a player circle opens a stats popover with current stats, resources, buffs and kit text.
- Enemy turns animate one at a time; auto-play can be toggled at any time.

### Notes

- Firefly's automatic Ultimate after 3 Breaks and Feixiao's automatic Ultimate at 6 Flying Rays are simplified or not yet implemented; see `docs/combat-spec.md`.
- Off-Field, Bonds, equipment, stars and run structure remain out of scope.

## 2026-10-18

### Added

- `docs/combat-spec.md` with the v0.1 combat model: Action Value turn order, Skill Points, Energy, damage, Break, revive, and turn-limit rules.
- `combat.js`, a headless combat engine with generic Debt Collector enemies that use single-target attacks.
- Aglaea combat data (Basic / Skill / Ultimate / Talent / Golden Thread) for the first On-Field slice.
- `tools/simulate.js` for a printable sample battle log.
- `tools/combat-test.js` for engine smoke tests.

### Notes

- The engine is not wired to a battle screen yet.
- Off-Field automation, Bonds, equipment, stars, shop and run structure are out of scope for this slice.
- Default sandbox encounter: Aglaea vs 2 Debt Collectors, 1500 AV limit.

## 2026-10-17

### Removed

- Deleted the prototype combat system: `battle.js`, the deployment screen, the battle screen, and the battle/setup styles.
- Removed battle-mode wiring from `script.js`; Standard Gambit and Overclock Gambit are marked locked until the new combat layer exists.

### Added

- Character Lab screen with search, position, element and cost filters.
- Character detail overlay with element, cost, path, bonds, stats and separate On-Field / Off-Field kit tabs.
- `characters.js` as the single source of truth for implemented character kits.
- `characterLab.js` for rendering and wiring the lab.
- `docs/character-research.md` covering elements, positioning, kit anatomy, cost/star rules, schema and build order.
- This changelog.

### Characters

Implemented one by one, in this order:

1. Herta - 1-cost, Ice, Off-Field; follow-up engine and team damage ramp.
2. Firefly - 5-cost, Fire, On-Field; Break capstone and Supernova Overload.
3. Aglaea - 1-cost, Lightning, On-Field; SPD-to-ATK Energy carry.
4. Huohuo - 1-cost, Wind, Off-Field; heal, cleanse and Energy support.
5. Tribbie - 2-cost, Quantum, Both; first dual-position kit with distinct On/Off-Field empowerments.

The 1-cost roster is now complete:

- Jiaoqiu - Fire, Off-Field; Burn/Ashen Roast applier and debuff spreader (Wolf Hunt, Debuff, DoT).
- Feixiao - Wind, On-Field; Flying Ray follow-up tempo carry (Wolf Hunt, Follow-Up ATK).
- Jade - Quantum, Off-Field; Debt Collector enabler for Herta (IPC, AoE ATK).
- Rappa - Imaginary, On-Field; Seal-mark Break carry (Galaxy Ranger, Break).
- The Dahlia - Imaginary, Off-Field; Guest of Honor Break enabler (Planet of Festivities, Break).
- Mydei - Imaginary, On-Field; HP-consuming Bloodflame bruiser (Night Demigod, Bloodflame).
- Cipher - Quantum, On-Field; Bounty-mark follow-up/debuff hybrid (Night Demigod, Follow-Up ATK, Debuff).
- Yao Guang - Lightning, Off-Field; Punchline/Aha Instant Elation core (Xianzhou, Elation).
- Rin Tohsaka - Fire, On-Field; Gem Energy into CRIT DMG and a Joint Follow-Up with Archer (Holy Grail of Destiny, Skill Points).
- The Hunt March 7th - Imaginary, On-Field; Shifu follow-up and shield support (Express Cohort, Shield).
- Asta - Fire, Off-Field; team ATK/SPD buffer and Spark Burn follow-up (Cosmic Scholar, DoT).
- Sampo - Wind, Off-Field; Wind Shear spreader and Gold Coin economy (Galactic Voyager, DoT).
- Qingque - Quantum, On-Field; temporary-SP Hidden Hand spam (Xianzhou, Skill Points).
- Tingyun - Lightning, Off-Field; Windflame Energy battery (Xianzhou, Energy).
- Blade - Wind, On-Field; HP-consuming Charge bruiser (Stellaron Hunters, Bloodflame).
- Moze - Lightning, On-Field; Prey follow-up executioner (Wolf Hunt, Follow-Up ATK).
- Gallagher - Fire, Off-Field; Break/Heal sustain and Planet of Festivities enabler (Break, Planet of Festivities, Heal).

### Notes

- Ability numbers are remake templates, not official live values.
- Position rules and documented empowerments follow the 4.6 research snapshot in `INIT.txt`.
- Element assignments for late-4.x units are remake placeholders pending live Data Bank verification.
- Next characters queued in the research doc: Kafka, Aventurine, Sparkle, Ruan Mei, Pela.
