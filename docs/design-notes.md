# Design Notes and Backlog

Running notes that should survive across implementation sessions. These are design decisions and reminders, not a substitute for the roadmap in `README.md` or the gap ledger in `docs/gap-matrix.md`.

## Pinned reminders

- **Mortenax Blade equipment deferral (2026-12-18; implemented without equipment 2026-12-19):** Mortenax Blade's live 4.6 kit crafts temporary pre-battle equipment (and can upgrade an equipped item). This is still deferred. The character is now implemented with the Zone, Balefire Bind, max-HP Skill, Charge follow-up and battle-start Zone deployment working without equipment. **Revisit the pre-battle temporary equipment/privileged equipment upgrade once the equipment system exists; do not forget this linkage.**

- **Hyacine alternative guides (2026-12-18; implemented 2026-12-19):** the biligame 零和博弈 page is under construction. Hyacine now has an authored on-field kit with Little Ica as a memosprite, a shared healing tally that Ica converts into Wind damage, and a 12% tally clear per Ika action. Secondary sources found:
  - namu.wiki character page has a Currency Wars / Zero-Sum section describing Ika as a memosprite that records the squad's cumulative healing and deals Wind damage based on that healing.
  - Baidu Baike has a Hyacine page confirming 2-cost, Front, Heal/Output, Day Demigod / Heal / Bloodflame, and the Ika healing-record talent.
  - Miyoushe's "记忆是梦的开场白·各论——风堇" is a general Hyacine guide (useful for base-kit behavior) rather than a 4.6 Currency Wars-specific table.
  - Fandom's Hyacine page is for the later Voyage Into the Canvas (4-cost) mode and is not usable as a 4.6 zero-sum reference.
  - Community notes say Hyacine's damage scales from accumulated healing (and SPD converts into healing), so her memosprite should track cumulative healing rather than use a fixed damage multiplier.

- **Punchline is shared:** `battle.punchline` is a team-wide Elation resource. Elation units are detected from `unit.bonds` containing "Elation". Any future Elation character should use `gainPunchline(unit, amount)`, `spendPunchline(unit, amount)` and `getPunchline()` rather than adding a private counter. Non-Elation units are rejected. Aha's lottery or other bond effects can call `gainPunchline(null, amount)` to add without an acting unit. Yao Guang is the first unit wired to the pool; Evanescia adds shared Punchline with Basic/Skill and scales her Elation Skill with it.

- **Elation support (2026-12-19):** `certified_banger` is a per-unit status with point stacks (2 turns by default), with `gainCertifiedBanger` / `getCertifiedBanger` / `consumeCertifiedBanger` helpers. `gainEnergy` emits `energyGained`; Evanescia uses that to run her Energy ↔ Certified Banger loop without unbounded recursion (energy from Certified Banger is guarded). `elationSkill` data plus `performElationSkill` provides a generic Elation Skill action for future Elation units. Full Aha unit / Aha Instant / Aha equipment and the general 20-starting-Certified-Banger rule remain future work.

- **Companion categories:** Remembrance memosprites (Aglaea's Garmentmaker, Hyacine's Ika) have their own HP, SPD, turn slot, targetability and future memosprite-only buff targeting. Lingsha's Fuyuan are statless extra actions (side `puppet`) with their own action count and no HP. Dan Heng • Permansor Terrae's Souldragon is a standard summon (`summonKind: "spirit"`, no HP, untargetable, own turn/SPD, hosted by the Bondmate). These are three distinct categories; do not collapse them.

- **Off-field action speed:** every off-field unit now uses the default 200%/250%/300%/350% star-scaled action-speed multiplier unless a kit overrides `offFieldSpeedByStar`. Argenti explicitly uses that scale. This is a balance change relative to the earlier slice.

- **Known unexercised rule:** Lingsha's Fuyuan should disappear when Lingsha is incapacitated. Player units currently always revive, so the incapacitation condition is not exercised; revisit if a downed/dead state is added.

- **Argenti approximation:** his 1-star percentages are used directly; star scaling is handled by the generic stat multiplier, not by star-specific ability tables. Basic/Skill values are remake placeholders. His off-field Lucky Strike Ultimate upgrade is implemented.

- **Dan Heng • Imbibitor Lunae approximation:** the 4.6 talent additions (shared follow-up on allied SP spending) are not implemented; the current kit uses Squama stacks and the 600%/216% enhanced Basic. Revisit against pinned 4.6 data.

- **Evanescia approximation:** Master Fox is triggered after the 240-Energy Ultimate rather than by a separate 240-energy accumulation check. Elation DMG is approximated as ATK damage multiplied by `1 + getElation`, and her Elation Skill's Punchline scaling (up to +50% at 240) is a remake placeholder. Aha's stat copy, the Aha unit, Aha Instant and Aha equipment are not implemented. Petal Rain uses permanent `dmgPct` stacks.

- **Dan Heng • Permansor Terrae approximation:** skill-only off-field kit (no Basic/Ultimate). The Skill auto-selects the highest-ATK front-line ally as Bondmate; the source only says it auto-targets. Souldragon is a standard untargetable no-HP summon hosted by the Bondmate. Shield expiry (3 turns), source-specific shield caps and Souldragon removal on player incapacitation are not modelled because the engine's shield pool has no duration/source tracking and players revive.

- **Ashveil approximation:** Bait, Charge, Gluttony, enhanced Ultimate follow-ups and team CRIT DMG are implemented from the biligame zero-sum page and HSR base kit. On-field Basic/Skill are inferred from the HSR base kit because the zero-sum on-field section is under construction. Galaxy Ranger bond effects and the team follow-up CRIT DMG bonus are deferred. Enhanced Ultimate follow-ups hit directly instead of using the follow-up queue; the Bait-attack trigger is throttled to once per action.

- **Gilgamesh approximation:** team equipment Lucky Strike DMG, team ATK/CRIT DMG aura, Interest/SPD/CRIT stacks, King's Recognition DEF ignore, Enuma Elish and allied-Ultimate Interest/energy/King's Burden effects are implemented from the biligame zero-sum page and HSR data. Not modelled: Saber co-op follow-up, the Interest-enhanced "来兴致了" state and Interest clear, initial auto Basic, Energy bond, and on/off equipment-amplification differences. Team aura and equipment Lucky Strike values are statically snapshotted at battle start.

- **Seele approximation:** the 3-cost Seele kit uses the zero-sum Skill/Talent data; Basic and Ultimate base values are from the HSR 4.2 kit because the zero-sum page omits them. Quantum Resonance stacks are not implemented, so 斩决 uses 0 Resonance. The 70%-HP automatic Skill is throttled to once per action. Extra-turn support is now generic (`extraTurnActive`/`extraTurns`) with priority ordering.

- **Natasha approximation:** the 3-cost zero-sum Natasha is ultimate-only and passive; the page gives different Ultimate heal/Gift values for on-field and off-field. She never takes turns, gains 15 Energy once per enemy action, and auto-casts at 90 Energy. Gift stacks are rolled 1-3 once per cast and applied to all front-line allies; Gift's turn-start heal is implemented via her `turnStart` hook. The source's 15(+5) is implemented as base 15.

- **Jingliu approximation:** only the zero-sum off-field data is implemented; the page is marked 施工中 and its on-field section is 入画奇航 (ignored). She has no Basic. The Skill's self HP cost, team CRIT DMG, Bloodflame-member front-line drain and max-HP attack are implemented; her Ultimate is a low-HP trigger checked at turn start and after ally actions, heals 100% Max HP and deals max-HP damage. Bloodflame member count falls back to the bond name because the bond is not implemented; the low-HP trigger is not a full reactive trigger.

- **Himeko approximation:** the zero-sum page lists a skill-only Expert Advisor kit. The advisor slot is not modelled, so she is a regular off-field unit. Break Effect uses new star scaling; Charge starts at 1, gains per Weakness Break, and an allied attack at 3 Charge queues the all-target follow-up and consumes Charge. Follow-up attacks do not chain another follow-up. The engine already lets all attacks reduce Toughness, so the Skill's ignore-weakness clause is not distinct; element-specific Fire Break effects are not modelled.

- **Saber approximation:** the zero-sum on-field section only gives the hit-count talent. Basic/Ultimate, Core Resonance stacking, CRIT DMG and overflow are reused from the off-field zero-sum group and HSR data. Max/starting Energy 360/180, Basic's 20 base Energy and 10 Energy per removed Core Resonance are HSR/inferred. Basic and Ultimate both remove all Core Resonance for Energy; the flow of the on-field bonus-hit cap (4/8/12) and off-field cap (4/6/8) is preserved. Bonus Ultimate hits persist after casting. On-field skill-less `getAvailableActions` support is now generic.

- **Anaxa approximation:** the zero-sum off-field kit is implemented as a skill-only multi-hit Skill. Each hit applies a random missing Weakness for 3 turns; temporary weaknesses are included in `getDistinctWeaknesses`, damage and UI. Qualitative Exposure is a computed 5-weakness condition rather than a stored status, giving Anaxa +30/45/60% and an extra free Skill. The team DMG "bond members receive double" is approximated as any player sharing a bond with Anaxa. Extra Skills do not retrigger and pick a random enemy if the original target died.
