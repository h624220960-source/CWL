# CurrencyWarsLegacy

A browser remake of Honkai: Star Rail's **Currency Wars: Zero-Sum Game** (4.6 season snapshot). Plain HTML, CSS, and JavaScript — no build step, works in any modern browser.

## Status

**Standard Gambit is playable as a vertical slice.** Choose an Investment Environment, then clear three planes (Reward, Battle, Supply, Encounter, Boss). The run includes:

- 4 On-Field / 6 Off-Field deployment with position-locked kits.
- Gold, interest, win streaks, EXP/level, team size and shop odds.
- A 5-slot shop with rerolls, buy/sell, bench, and 3-copy merging through 3-star.
- One copy per character on the field; drag cards onto slots to replace/swap, and drag onto the sell zones to cash out.
- Basic equipment drops, equip/unequip, and combat stat effects.
- Bond activation from deployed characters (combat effects wired for Energy, DoT, Break, Follow-Up, Day Demigod, Heal and Shield).
- Investment Strategies and Environments with documented effects.
- Squad HP, per-node battle limits, node rewards, and a C–SSS rating.

The board UI follows Prydwen's Currency Wars captures: preparation board, shop/odds/Bonds rail, Investment Environment cards, and a combat HUD with turn order, Bond DMG and party bars.

The **Combat Sandbox** (infinite-HP test run) and **Character Lab** remain available as dev tools. The Itinerary codex is data-driven from the 4.6 snapshot.

### Exactness

The 4.6 season has rotated out, so the remake uses archived 4.6 sources. Every entry in `data/cw-4.6.js` carries a provenance flag:

- `verified` — captured from the 4.6 game/Data Bank.
- `documented` — stated in the 4.6 research snapshot (`INIT.txt`).
- `placeholder` — remake value, not official. Replace when verified data is available.

Numeric effects that the snapshot does not contain are marked `placeholder`. Characters without an authored kit receive a generic slice profile (clearly not 4.6 parity) so the run stays playable while kits are ported.

### Investment Strategy coverage

The run offers 12 of the 40 catalog entries. The [evidence ledger](docs/strategy-evidence.md) records what the supplied 4.6 snapshot establishes for each entry. The Itinerary labels unavailable entries as reference only. Two pairs of titles have the same documented Advisor grant, so these 12 titles represent 10 distinct choices.

- Investment Level Up promotes the next selected card by one tier, capped at Prismatic. Refreshing or skipping keeps the upgrade.
- Gold Investment opens a second choice of three Gold cards. It grants three strategy refreshes and another after three completed nodes. These do not spend shop Gold.
- Celestial Jade Expert grants Advisor Qingque with three random Emblems. Trading Expert and Advisor Tingyun grant Advisor Tingyun. Expert Drinksmith and Advisor Gallagher grant Advisor Gallagher. Unlocked Advisors enter the shop alongside standard copies and merge separately.

- Gift of Twin Stars gives two inventory Emblems. The snapshot does not specify duplicate handling, so the run makes two independent seeded draws from the 16 craftable Emblems.
- Scale Management grants the Wealth Gem and 40 Gold. Equip the gem to increase team size. The existing cap bonus remains in place, but the archived EXP table ends at level 10. Purchases stop there.
- Special Ops Fund pays 7 Gold on entry to each node, including supply nodes and lost battles.
- Struggle Protocol charges 6 Squad HP for 4 EXP and preserves at least 1 HP. A boss victory restores up to 50 HP.
- Surplus Value pays 1 Gold per full 30 remaining AV on victory, capped at 4.

The offer shows difficulty before selection. Gold adds 1 point at A1–A6 or 3 at A7+. Prismatic adds 3 or 6 respectively. Silver adds none. [Implementation assumptions](docs/strategy-evidence.md#run-conventions) cover unknown rarities, duplicate titles, Advisor prices and interactions with Age environments.

## Offline checks

With Node.js installed, run `node tools/check.js` from the repository root. It checks the syntax of scripts loaded by `index.html`, validates the dataset and runs the run, strategy, Advisor, combat and audio tests. It lists any failures and exits with a nonzero status if a check fails. No package installation is required. Run `node tools/run-test.js --extended` to play 100 seeded runs and verify that every enabled strategy was selected.

## Files

- `index.html` — markup
- `style.css` — styles
- `data/cw-4.6.js` — canonical dataset: Bonds, equipment, enemies, run tables, Strategies, Environments
- `script.js` — username, mode selection and Itinerary codex
- `characters.js` — character kit data (71 implemented)
- `combat.js` — headless combat engine (On/Off-Field, Bonds, equipment, stars, enemies)
- `run.js` — headless run engine (economy, shop, merge, deployment, nodes, rating)
- `battleScreen.js` — combat rendering, sandbox and run battles
- `runScreen.js` — Standard Gambit map, shop, squad, overlays
- `characterLab.js` — Character Lab rendering
- `docs/character-research.md` — kit, element and positioning research
- `docs/combat-spec.md` — combat rules for the rebuild
- `docs/ui-reference.md` — Prydwen UI layout notes and remake mapping
- `docs/gap-matrix.md` — generated ledger of implemented vs missing roster, Bonds, Strategies, Environments, equipment and enemies
- `docs/research-sources.md` — archived 4.6 sources (Gachabase, Biligame, Fandom, official notes) and extraction notes
- `docs/design-notes.md` — persistent reminders and deferred design decisions (Mortenax Blade equipment, Hyacine sources, Punchline rules)
- `audio.js` — Web Audio synthesis for per-character hit SFX (no samples or build step)
- `tools/validate-data.js` — dataset integrity checks
- `tools/gap-report.js` — regenerates `docs/gap-matrix.md`
- `tools/run-test.js` — seeded full-run tests
- `tools/combat-test.js` — engine smoke tests
- `tools/audio-test.js` — verifies every implemented character has a unique SFX profile
- `tools/simulate.js` — prints a sample battle log
- `CHANGELOG.md` — change log

## Meta channels

Characters can affect the run outside combat, not just the battle. The first such channel is implemented:

- **Battle Gold → run Gold:** Topaz & Numby's Payment Trouble? earns bonus Gold in battle. It is stored on `battle.bonusGold`, exposed in battle state, carried through `Run.finishBattle`, recorded on `lastBattle`, and added to run Gold on victory only. The battle Gold header shows starting Gold plus the battle bonus. This is tested in `tools/combat-test.js` and `tools/run-test.js`.
- **Battle countdown → run result:** Welt's Ultimate extends `battle.turnLimitAV` by 20/20/100 AV (cap 100/100/999 per battle). The extended limit is exposed in battle state, displayed by the progress bar and passed to the run as `turnLimit` when the battle finishes. This is the time-meta channel for Welt and the 5-cost tier.
- **Magician temporary equipment (Archer):** Archer's independent Magician bond gains 1 Charge after his attacks; at 6 Charges it grants temporary role-matched equipment to 3 random squad characters (Privileged equipment at 3-star). Equipment is represented as battle-only buffs and disappears with the battle.
- **Holy Grail Wish (Archer / Fate):** when the Holy Grail of Destiny bond levels up, the run opens a two-mission choice overlay. Missions include win battles, no-defeat wins, 2-star Gilgamesh fielding and Archer recruitment; completion grants Gold or Archer. Invitation grants a Grail Emblem that gives the wearer bond membership. Contract grants Rin and Gilgamesh on selection and one Archer after the second completed Wish. The full mission table and Fate weapons remain incomplete.
- **Divination Room (Black Swan):** first fielding Black Swan and then every two battles opens a run-level room with three Revelation Card choices. Implemented cards are Assertion (10% Max HP true damage at battle start), Deep Arcana (+49 Arcana cap and +20% per-stack multiplier), Original Arcana (7 starting stacks), Agility (+16% squad SPD), Lucky (+3% 5-cost shop odds) and Blank Card (+25% off-field strength). Card flags are passed into battle config; the Revelation card and Fate/other advanced card effects are not modelled.
- **Bronya bond forms:** her battle form is selected from the active bond levels — Bloodflame when its level is higher than Belobog, otherwise Belobog. The chosen form is passed as `battleConfig.bronyaForm` and switches Skill/Ultimate behavior (Belobog guidance vs. Bloodflame HP-cost Coordinated Combat and Max HP approximation).
- **Cyrene Golden Epic:** at battle start Cyrene grants 1/2/99 Golden Epic stacks to the twelve Golden Blood characters. All twelve table rows are now wired; Cipher's row marks the highest-HP enemy as Old Patron and records her starting/attack/backline damage. Her first Ultimate activates all off-field Ultimates and makes her Paradise zone permanent.

The combat implementation notes are in `docs/combat-spec.md`; design rationale and remaining approximations are in `docs/design-notes.md`.

## Equipment UI

- Equipment now has icon metadata and is shown in a visible **Equipment** bar under the bench.
- Drag an item from the bar onto a unit card to equip it (max 3 per unit).
- Drag an item onto another item in the bar to merge by recipe.
- The data catalog now covers **10 basic items** (eight regular items plus Red Gem and Blue Gem) and **all 36 advanced items**, each with two ingredients and an icon. Every advanced recipe is registered in `Run.mergeEquipment`.
- Basic stats are applied through the engine. Advanced items apply their stat component (SPD, front/back strength, Lucky, HP, mitigation, Break Efficiency, Break Effect, energy and initial energy). An equipment-hook path now wires the unique effects of every advanced item. Star Cleaver and Orbital Cannon are stat-only by source. Eye for an Eye applies its front-line DEF-based shield and its 250% pre-hit-shield reflection (capped so it cannot defeat the target).
- **Wealth Gem** is wired: Red Gem + Blue Gem merges into it, and equipping it raises the team size and off-field cap by 1.
- **Bond Emblems** are wired: 8 red-gem faction emblems and 8 blue-gem class emblems craft from the matching gem + basic equipment. Equipping one adds that bond to the wearer for run bond counting and battle membership.
- Privileged equipment, the remaining special equipment and consumables are not yet fully wired. Bond effects remain the main run-meta gap.
- Equipment icons also appear on unit gear chips.
- Source for the 36-item table: [HSR Knowledge Base equipment index](https://ganmayou2333.github.io/hsr-knowledge-base/pages/%E8%B4%A7%E5%B8%81%E6%88%98%E4%BA%89/%E8%A3%85%E5%A4%87%E5%9B%BE%E9%89%B4.html).

## Run locally

Just open `index.html` in a browser, or serve it:

```sh
python -m http.server 8000
```

Then visit http://localhost:8000

## Tools

```sh
node tools/validate-data.js
node tools/run-test.js
node tools/combat-test.js
node tools/audio-test.js
node tools/simulate.js
node tools/gap-report.js --write
```

## Roadmap: from vertical slice to 1.0

This section is the forward plan. It was written after an audit of the repository on 2026-12-18 (working tree: 8 modified files, 3 test suites passing). The goal is to finish the 4.6 remake in a way that keeps the project's two core promises: a playable Standard Gambit run and an honest record of what is `verified`, `documented`, or `placeholder`.

### Where the project stands

| Area | Defined in data | Implemented / wired | Still to do |
| --- | --- | --- | --- |
| Roster | 71 characters (`costRoster`) | 71 in `characters.js` | 0 missing |
| Combat kits | 71 need authored kits | 50 authored (Cyrene, Yunli, Bronya, Jing Yuan, Black Swan, Topaz & Numby, Welt, Archer, Firefly, Aglaea, Feixiao, Qingque, Kafka, Ruan Mei, Aventurine, Sparkle, Pela, Dan Heng • Imbibitor Lunae, Lingsha, Argenti, Hyacine, Mortenax Blade, Dan Heng • Permansor Terrae, Ashveil, Gilgamesh, Seele, Natasha, Jingliu, Himeko, Saber, Anaxa, Dr. Ratio, Sunday, Acheron, Himeko • Nova, Cerydra, Fugue, Phainon, Luocha, Yanqing, Gepard, Fu Xuan, Silver Wolf, Robin, Boothill, Evernight, Hysilens, The Herta, Remembrance Trailblazer, Castorice) | 21: 0 new characters plus 17 existing characters on the generic profile plus 4 deferred Elation kits (Yao Guang, Evanescia, Silver Wolf LV.999, Sparxie) |
| Bonds | 25 regular + 4 independent, each with icon metadata | 24 wired (Day Demigod, Night Demigod, Galaxy Ranger, Galactic Voyager, Express Cohort, IPC, Belobog, Stellaron Hunters, AoE ATK, Debuff, Quantum Resonance, Bloodflame, Skill Points, Xianzhou, Wolf Hunt, Cosmic Scholar, Holy Grail of Destiny, Break, Follow-Up ATK, Energy, DoT, Heal, Shield, Planet of Festivities); bond rail uses icons, marks unwired bonds and lets the player select the Planet Superstar | Elation/Aha bond intentionally deferred; remnants of independent-bond effects |
| Investment Strategies | 40 | 12 playable titles | 14 incomplete descriptions and 14 titles without effects |
| Investment Environments | 17 | 10 have run/combat effects | 7, including Expert Advisor unlock environments |
| Equipment | 10 basic, 36 advanced, 21 special items, 5 consumables | Basic drops, 3 slots, equip/unequip, icons, visible bar, drag-equip, all 36 recipe merges and stat components, Wealth Gem team-size bonus, all advanced unique effects, 16 craftable Emblems and the Grail Emblem | Privileged synthesis, consumables, recommendations |
| Enemies | 4 templates | 4 used by the run, all placeholder numbers | Verified values, more competitor/boss variety, difficulty affixes |
| Run structure | Standard Gambit slice | 3 planes x 5 fixed nodes, economy, shop, merge, rating | Overclock Gambit, rank ladder A0-A8, saved/resumable runs, optional branching map |
| Dev tools | Sandbox, Character Lab, Itinerary | Working | Keep green as the roster grows |

The uncommitted working-tree changes (one-copy-per-character on the field, drag-to-replace/swap, sell zones, sell-value rules, Encounter overlay fix, new run tests) are part of the current slice and should be committed before the next phase starts.

### Definition of done for 1.0

The project has two finish lines, and the roadmap respects both:

- **1.0-playable** - every roster entry and every listed system is implemented and supports a full run. Numbers inherit the best available provenance. A player can finish a Standard Gambit run, and Overclock, ranks and saves exist. This is achievable with the archived `INIT.txt` snapshot alone.
- **1.0-parity** - every `placeholder` value is replaced by a verified 4.6 value from the in-game Data Bank. The 4.6 season has rotated out, so this may require archived captures, screenshots or community records. Until those exist, placeholders stay flagged and the remake documents the difference instead of hiding it.

`docs/character-research.md` and `docs/combat-spec.md` are the rule references; `data/cw-4.6.js` is the canonical data source. A feature is done only when data, engine behavior, rendering, validation and a test exist for it.

### Phased plan

| Phase | Goal | Work | Exit criteria |
| --- | --- | --- | --- |
| 0. Stabilise | Clean baseline | Review and commit the working-tree changes; correct stale README/CHANGELOG dates; add this roadmap link to the changelog | Clean tree, all tests pass |
| 1. Data ledger | Make every gap explicit | Add `docs/gap-matrix.md` with one row per character, bond, strategy, environment, equipment and enemy; mark provenance and missing mechanics; extend `tools/validate-data.js` to enforce provenance and member-name consistency | Every data entry has a status; validator refuses incomplete entries |
| 2. Engine core | Stop hand-coding one-offs | Extract a combat event/status framework (`onBattleStart`, `onTurnStart`, `onAttack`, `onHit`, `onBreak`, `onUltimate`, `onDeath`, `onAllyAction`); add status stacks, marks, shields, DoT, countdowns, summons/memosprites and a follow-up queue; keep deterministic seeded RNG; add golden-log regression tests | Old 9 kits still behave identically; new effects can be declared in data instead of bespoke branches |
| 3. Roster | 71/71 characters | Author kits and combat profiles in cost order: all 2-cost and 3-cost roster additions are complete; 4-cost has 12 of 13 done and Sparxie deferred with the Elation/Aha pass; 5-cost has 9 of 9 done (Firefly, Topaz & Numby, Welt, Archer, Black Swan, Jing Yuan, Bronya, Yunli, Cyrene); 0 left; then 17 generic-profile units and the 4 deferred Elation kits; batch 1-3 characters per change with tests | Character Lab shows all 71; `validate-data` reports 71 authored kits; every kit has a combat test |
| 4. Bonds and investments | Close the synergy layer | Review the remaining regular Bond, 4 independent Bonds, 28 Strategies and 7 Environments against the archive. Track stat, economy, shop, reward and difficulty effects. | Every listed Bond/Strategy/Environment has an effect; run tests cover activation and stacking |
| 5. Equipment | Complete the item layer | Advanced synthesis (2 basic -> advanced), privileged upgrade, Emblem crafting (gems + basic), Gems, Wealth Gem, consumables (Wrench, Furnace, Projector, Good Fortune Token, Privilege Card), recommended-gear hints, 3-slot UI | All items obtainable and usable in a run; gear state survives merge/swap |
| 6. Run and meta | Beyond the slice | Overclock Gambit configuration and shorter node set; rank ladder A0-A8 and difficulty scaling; Expert Advisor unlock path and store integration; boss pool; localStorage run save/resume and export/import; run history | Player can choose Standard vs Overclock, climb ranks, save and resume, and unlock an Expert Advisor |
| 7. UI and UX | Make it pleasant | Mobile/responsive pass over the three main screens; keyboard and focus handling; clearer damage/status feedback; polish drag/drop and tooltips; finished Itinerary codex; onboarding hints | Usable on desktop and a phone-sized viewport with no horizontal scroll; overlays trap focus |
| 8. QA and release | Ship it | Seeded full-run simulations across every plane and difficulty; balance pass; performance check; cross-browser check; update docs, CHANGELOG and credits; tag 1.0 | 3 test suites green, a simulated full run wins and loses correctly, documentation matches behavior |

### Effort estimate

Estimates assume one coding agent plus a human reviewing and making design calls. "Tokens" means total model throughput (reasoning, file reads, edits, test cycles, retries), not the size of one context window. Baseline repository is about 14,600 lines / ~122k tokens of source and docs; 50 of 71 characters currently have authored kits, so the estimate is anchored to the measured cost of the existing slice.

| Phase | Tokens (LLM total) | Agent wall-clock | Human review |
| --- | --- | --- | --- |
| 0. Stabilise | 20k-40k | 0.5-1 h | 0.5 h |
| 1. Data ledger | 150k-250k | 4-8 h | 2-4 h |
| 2. Engine core | 800k-1.2M | 24-36 h | 4-6 h |
| 3. Roster (44 new + 18 upgraded kits) | 2.0M-3.5M | 60-100 h | 8-14 h |
| 4. Bonds and investments | 700k-1.1M | 20-32 h | 4-6 h |
| 5. Equipment | 450k-700k | 12-20 h | 2-4 h |
| 6. Run and meta | 800k-1.2M | 20-32 h | 4-6 h |
| 7. UI and UX | 550k-850k | 14-24 h | 4-6 h |
| 8. QA and release | 500k-800k | 12-20 h | 2-4 h |
| **Total** | **~6.0M-9.6M** | **~170-275 h** | **~30-50 h** |

That is roughly 4-7 weeks of full-time work, or 10-16 weeks at 20 h/week, assuming verification data is available. The range is widest in Phase 3 because kit complexity is uneven: characters with new mechanics (summons, Lightning-Lord, Borisin forms, Skill Point draws, Elation cash-outs, HP-consuming arenas) cost several times a straightforward damage kit. If exact 4.6 verification is not available, the 1.0-playable scope is still reachable; 1.0-parity stalls until the missing values are recovered.

### Risks and unknowns

1. **4.6 verification.** The season has rotated out. Costs, thresholds and stat curves may stay permanently unverified; the project must keep provenance visible rather than silently inventing numbers.
2. **Mechanic spread.** The remaining 62 kits are not 62 copies of one template. The engine work in Phase 2 is the main cost driver and should not be skipped in favor of per-character special cases.
3. **Balance.** After Phase 4, the run needs simulation-based tuning (interest, odds, difficulty, Squad HP loss) so higher planes and Overclock are hard but fair.
4. **Scope creep.** Branching maps, official art and account progression are enhancements, not prerequisites. The linear node track stays a documented deliberate difference until everything else is green.
5. **Vanilla JS growth.** The project has no build step by design. Keep the module pattern (UMD-style files loaded from `index.html`) and prefer extracting shared pipelines over adding global state.

### Order of work: next actions

1. Commit the current working-tree changes after one manual play-through of drag/swap/sell.
2. Write `docs/gap-matrix.md` with statuses for all 71 characters, 29 Bonds, 40 Strategies, 17 Environments, equipment and enemies.
3. Build the event/status framework in `combat.js` with tests against the existing 9 kits.
4. 4-cost tier: 12 of 13 complete; Sparxie is deferred until the Elation/Aha pass. 5-cost tier: all nine are implemented. Next work is the 17 generic-profile units and the 4 deferred Elation kits (Aha pass).
5. Wire the remaining Bonds as their member characters land, one Bond per change.

### Progress

- 2026-12-18: roadmap and gap ledger committed; combat event bus, kit hooks, status API, follow-up queue and generic summon/Supreme Stance wiring added; all nine authored kits aligned with their slot text (including Aglaea Seam Stitch, Firefly Complete Combustion, Feixiao Flying Aureus, Qingque suits/Hidden Hand and Sparkle's SP draw); run slots exposed through bonus fields for future equipment; 4.6 research sources catalogued.
- 2026-12-18: Dan Heng • Imbibitor Lunae (2-cost) added with Squama Sacrosancta stacks and an enhanced Basic; position-specific combat kits (`combat.on`/`combat.off`), kit resource display and robust multi-SP spending are in place.
- 2026-12-18: Lingsha (2-cost) added. Fuyuan are modeled as statless extra actions, separate from Remembrance memosprites (which keep their own HP, SPD, turn and targetability).
- 2026-12-18: Argenti (2-cost, both positions) added with Uplift stacks, two Ultimate tiers on-field, and an automatic off-field kit with a Lucky Strike Ultimate upgrade.
- 2026-12-18: Punchline is now a shared battle resource for all Elation units; Yao Guang gained an authored off-field kit and triggers Aha Instant at 100 Punchline. Global off-field action speed (200/250/300/350% by star) is applied to all off-field units.
- 2026-12-19: Hyacine (2-cost) added. Little Ica is a Remembrance memosprite with her own HP/SPD/turn; the battle records a shared healing tally that Ica converts into Wind damage and partially clears when she acts.
- 2026-12-19: Added synthesized per-character hit SFX and reworked floating damage numbers to show CRIT / LUCKY / BREAK / SUPER BREAK / DOT tags above the number.
- 2026-12-19: Evanescia (2-cost, both positions) added with Energy ↔ Certified Banger conversion, off-field Certified Banger copy, Master Fox, Elation Skill, Petal Rain stacking and shared Punchline generation/scaling.
- 2026-12-19: Mortenax Blade (2-cost, off-field) added with battle-start Zone, Balefire Bind, max-HP Skill, Charge follow-up Skill, and Zone team/ultimate/self damage bonuses. Pre-battle temporary equipment remains deferred.
- 2026-12-19: Dan Heng • Permansor Terrae (2-cost, off-field) added as a skill-only shield support with Bondmate flat ATK, front-line shields and an untargetable Souldragon standard summon.
- 2026-12-19: Ashveil (2-cost, both positions) added with Bait, Charge, Gluttony, enhanced Ultimate follow-up and team CRIT DMG support.
- 2026-12-19: Gilgamesh (2-cost, both positions) added with equipment-scaled Lucky Strike DMG, team ATK/CRIT DMG aura, Interest, DEF ignore and Enuma Elish. All 2-cost roster additions are now in `characters.js`; Tribbie's existing generic profile remains for the later generic-upgrade pass.
- 2026-12-19: Seele (3-cost, on-field) added with skill-multiplier boosts, 70%-HP automatic Skill casts, low-HP executions, resurgent extra turns and Amplified; started the 3-cost tier.
- 2026-12-19: Natasha (3-cost, both positions) added as an ultimate-only passive healer with Gift stacks, enemy-attack Energy, automatic Ultimate casts and passive turn-order support.
- 2026-12-19: Jingliu (3-cost, off-field) added from the zero-sum off-field data with max-HP Skill/Ultimate damage, HP costs, Bloodflame member drain, squad CRIT DMG, Frostbane and a below-5%-HP Ultimate trigger.
- 2026-12-19: Himeko (3-cost, off-field) added as a skill-only advisor kit with Break Effect, Charge from Weakness Breaks, a 3-Charge all-enemy follow-up and +DMG taken marking.
- 2026-12-19: Saber (3-cost, both positions) added with a custom AoE Basic, 360-cost Excalibur Ultimate, Core Resonance, bonus random hits, CRIT DMG and 120 Energy overflow.
- 2026-12-19: Anaxa (3-cost, off-field) added with multi-hit random Skill, temporary Weakness implants, Qualitative Exposure damage/extra Skill, and team DMG / CRIT DMG support.
- 2026-12-19: Dr. Ratio (3-cost, on-field) added with Skill vulnerability, debuff-scaled follow-up chance, 420/525/756% follow-ups and Wiseman's Folly ally-triggered follow-ups.
- 2026-12-19: Sunday (3-cost, both positions) added with ally action advance, Energy restoration, Blessed targets, off-field 1 Blessing and off-field DMG support.
- 2026-12-19: Acheron (3-cost, on-field) added with Slashed Dream, Crimson Knot, Violet Lightning marks, 9-stack Ultimate bonus damage and The Abyss Nihility scaling.
- 2026-12-19: Himeko • Nova added as a flagged partial 3-cost on-field template with the Navigator's Banner squad/self DMG buff; Assist Skills, Starblazer, Ultimate and Basic are not implemented.
- 2026-12-19: Cerydra added as a flagged 3-cost both-position skill-only support with Merit/Nobility, Charge, Assault Skill/Basic copying, SP restore, extra Wind damage and off-field crit stats.
- 2026-12-19: Fugue added as a passive off-field 3-cost with Cloudfire extra Toughness, team 50% ignore-weakness Toughness reduction, team superbreak, Toughness-based Energy gain and an auto-cast vulnerability Ultimate.
- 2026-12-19: Silver Wolf LV.999 added as a flagged 3-cost on-field Elation template with Hidden Score, Punchline conversion, +40% high-score DMG proxy and placeholder HSR Basic/Skill; Aha stats, Elation Skill, transformation and Ultimate are not implemented.
- 2026-12-19: Phainon added as a flagged 3-cost on-field template with 4 starting Coreflame, 12-point Coreflame, Basic/Skill HSR placeholders, a 12-Coreflame transformation with 8 extra turns, and +3 Coreflame after transformation.
- 2026-12-19: Luocha added as a 4-cost off-field skill-only healer with the Cycle of Life field (team DMG plus attack-triggered healing), First Aid stacks, lowest-HP% auto-targeting and automatic low-HP healing.
- 2026-12-19: Yanqing added as a 4-cost off-field Ice DPS with a freezing Skill, 140-Energy all-target Ultimate, Soulsteel Sync CRIT buffs and Energy gain when other allies apply debuffs.
- 2026-12-19: Gepard added as a 4-cost passive on-field tank with battle-start front-line shields, enemy-attack Charge, a 4-Charge all-enemy counter and shield-over-Max-HP ATK amplification.
- 2026-12-19: Fu Xuan added as a 4-cost passive off-field support with equal damage sharing, team Lucky Strike DMG, Flip-based lethal protection and low-HP group healing.
- 2026-12-19: Silver Wolf added as a 4-cost both-position debuffer with Weakness implant, RES reduction, random Defects, Fatal Defect damage amplification, global DEF reduction and Weakness transfer.
- 2026-12-19: Robin added as a 4-cost off-field support with a battle-start Aria team DMG aura, Concerto action advance/ATK buff, 200-SPD countdown and attack-triggered additional hits.
- 2026-12-19: Boothill added as a 4-cost on-field Break DPS with Standoff, Advantage Pockets, enhanced Basic extra hits and Five Beans Break damage, using flagged HSR-base Skill/Ultimate placeholders.
- 2026-12-19: Evernight added as a 4-cost both-position passive with team CRIT/Lucky buffs and the off-field Night memosprite, Memory, an extra-turn ultimate and Darkest Night.
- 2026-12-19: Hysilens added as a 4-cost on-field DoT DPS with Deep Sea Echo application, on-attack Echo/other-DoT detonation and HSR-base Skill/Ultimate placeholders.
- 2026-12-19: The Herta added as a 4-cost on-field Erudition DPS with Inspiration, Enhanced Skill, Interpretation stacks, HSR-base actions and zero-sum Puppet Battle follow-ups.
- 2026-12-19: Remembrance Trailblazer added as a 4-cost on-field summoner with Mem, Charge, Mem's Support True DMG, Baddies! Trouble! repeats and an extra-turn Lemme! Help You! loop.
- 2026-12-19: Castorice added as a 4-cost on-field Remembrance DPS with New Bud, HP-drain Skills, Netherwing summon/Breath/Wail and Lost Netherland.
- 2026-12-19: Sparxie added as a 4-cost on-field passive Elation unit with Top Traffic tiers, Traffic, Fan stacks and an Aha-moment approximation.

### Working conventions

- Each batch ships data, engine hook, UI (if user-facing), tests and a CHANGELOG line together.
- New numbers get a provenance flag. A `placeholder` never blocks a pull, but it must never be described as official.
- `node tools/validate-data.js`, `tools/run-test.js` and `tools/combat-test.js` stay green after every batch.
- No build step, no external runtime dependencies, plain files loaded by `index.html`.
