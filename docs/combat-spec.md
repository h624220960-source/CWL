# Combat Spec v0.5

Combat model for the remake. This is a documented simplification of Currency Wars, not a reverse-engineered copy of the live game's formulas. Values marked `placeholder` in `data/cw-4.6.js` are remake numbers.

## 1. Scope

The current playable layer is:

- **Standard Gambit run slice**: Environment choice, three planes, Gold/EXP/shop/merge, deployment, Bonds, basic equipment and a C-SSS rating.
- **Up to 4 On-Field / 6 Off-Field** deployed characters. Off-Field units are untargetable and take automatic support/attack turns.
- Combat Sandbox and Character Lab as dev tools.
- 71 implemented characters; 50 have authored combat kits. Four Elation characters (Yao Guang, Evanescia, Silver Wolf LV.999, Sparxie) are deferred to the generic profile until the Aha pass.
- Four enemy templates: Debt Collector, IPC Enforcer, Rival Broker and Auction Overseer.
- Bonds with wired combat effects: Energy, DoT, Break, Follow-Up ATK, Day Demigod, Heal and Shield. Remaining Bonds are documented but not yet wired.

The data layer lives in `data/cw-4.6.js`. The run layer lives in `run.js`.

## 2. Battle setup

A battle contains:

- **Roster**: up to 4 On-Field and 6 Off-Field units. On-Field units are targetable and act on player input; Off-Field units are untargetable and resolve automatic turns.
- **Enemies**: 1 or more units. Enemies use a Basic ATK and may have a cooldown skill.
- **Turn limit**: an Action Value budget. If the budget runs out before all enemies die, the player loses the battle.

Position rules from the mode research still apply:

- On-Field units are targetable, can attack, and act on player input.
- Off-Field units are untargetable, act automatically, and use support actions based on their role (`healer`, `buffer`, `debuff`, `shield` or `attacker`).
- A character deployed in the wrong area loses its CW Empowerment. The run enforces valid positions during deployment.

Deployment limits: 4 On-Field / 6 Off-Field, with total team size capped by the run's level.

## 3. Turn order

Combat uses Action Value (AV):

- A unit's base AV is `10000 / SPD`.
- The unit with the lowest current AV acts next.
- When a unit acts, its AV resets to `10000 / current SPD`.
- Speed buffs affect the next AV reset, not the unit's current AV.
- When several units reach 0 AV together, ties are broken by higher SPD, then player side first, then stable unit order.
- The battle tracks total elapsed AV. The current sandbox limit is **2000 AV**.
- `2000 AV` is about 20 turns for a 100 SPD unit. HSR's first cycle is 150 AV, which is why a 150 AV limit ends after only ~1.5 turns at 100 SPD.

This keeps the turn limit fair when more units and SPD buffs are added.

## 4. Player resources

### Skill Points

- Team starts with 3 SP; maximum is 5.
- Basic ATK: +1 SP.
- Skill: -1 SP. A Skill cannot be used at 0 SP unless the character has temporary SP.
- Qingque starts with 2 temporary SP. Her Skill spends team SP first, then temporary SP.
- Ultimate: no SP change.

### Energy

- Most test characters use 0-100 Energy and start at 50. Aglaea uses 0-350 and starts at 175.
- Basic ATK: +20 Energy.
- Skill: +30 Energy, except Aglaea's summon Skill gives +20.
- Taking damage: +10 Energy.
- Ultimate: requires the character's full Energy and resets the user to 0 Energy.
- Ultimates are **free actions**. They do not consume the active character's turn, do not change Action Value, and can be used at any time while the battle is active, including between enemy turns.
- Pressing 1-4 in the Combat Sandbox uses the corresponding party slot's Ultimate when it is ready. A ready character's circle glows.

## 5. Damage

```
raw       = ATK * multiplier
bonuses   = 1 + sum(DMG% bonuses)
defense   = 1000 / (1000 + target.DEF)
element   = 1.25 if target is weak to the attack element, otherwise 1.0
broken    = 1.10 if the target is currently Broken, otherwise 1.0
base      = raw * bonuses * defense * element * broken

CRIT roll:  if rng < CRIT Rate, multiply by (1 + CRIT DMG)
Lucky roll: if rng < Lucky Strike Rate, multiply by (1 + Lucky Strike DMG)

damage    = floor(base * CRIT multiplier * Lucky multiplier)
```

Rules:

- Player base stats are 5% CRIT Rate, 50% CRIT DMG, 5% Lucky Strike Rate and 50% Lucky Strike DMG.
- Enemies use 5% CRIT Rate / 50% CRIT DMG and cannot Lucky Strike.
- CRIT and Lucky Strike are independent rolls; both can trigger on the same hit.
- Memosprites roll using their owner's CRIT and Lucky Strike stats.
- Healing and shields use the same stat snapshot rules as damage.
- Damage is logged with its components so balance changes are explainable.
- HP cannot go below 0.

## 6. Weakness, Toughness and Break

Enemies have:

- `toughness` and `maxToughness`
- one or more weaknesses

Attacks reduce Toughness by the attack's `toughnessDamage`. When Toughness reaches 0:

1. The enemy becomes **Broken**.
2. It takes Break DMG equal to 10% of its max HP, increased by the attacker's Break Effect.
3. It skips its next turn.
4. After skipping, Toughness resets to maximum and Broken ends.

Broken enemies take 10% more DMG until they recover. Firefly has Break Effect +30% and a simplified Super Break: attacks against an already-Broken enemy deal extra DMG equal to 5% of the enemy's max HP.

## 7. Status effects and keywords

Durations are measured in the affected unit's own turns. A buff applied during that unit's own turn does not tick down at the end of the same turn.

### Golden Thread (Aglaea empowerment)

- Trigger: any ally gains SPD.
- Gain 1 stack, max 5.
- Each stack: +6% ATK and +2 SPD.
- At 5 stacks: Basic ATK and Skill hit one additional enemy.
- Stacks last for the rest of the battle.

### SPD buff

- Adds a flat amount of SPD for a number of turns.
- Multiple SPD buffs stack additively.
- Gaining a SPD buff triggers Golden Thread.

### Burn (Firefly)

- Applied by Supernova Overload to living enemies.
- Deals 60% of Firefly's ATK as Fire DMG at the start of the enemy's turn.
- Lasts 2 enemy turns.
- Burn can defeat an enemy before it acts.

### Flying Aureus and Thunderhunt (Feixiao)

- Flying Aureus is a 0-12 kit resource, gained at 1 per 2 ally attacks.
- Skill launches a Thunderhunt follow-up (110% ATK).
- After an ally attacks, Feixiao launches one Thunderhunt follow-up per turn and gains +60% DMG for 2 turns.
- Ultimate costs 6 Flying Aureus, makes 6 hits plus a final strike (700% total), and grants +100% Break Efficiency while the target is not Broken.

### Suit tiles and Hidden Hand (Qingque)

- Tiles are suits (3 suits, max 4). Any ally's turn start draws 1 tile.
- Starting Qingque's turn with 4 matching suits consumes them and enters Hidden Hand (ATK boost).
- Hidden Hand turns Basic into Cherry on Top! (300% target / 100% adjacent, no SP recovery) and ends after use.
- Skill draws 2 tiles, adds up to 4 temporary DMG stacks and does not end her turn.
- Basic discards one tile from the least-held suit. Ultimate costs 140 Energy and grants 4 tiles of one suit.

### Revive

- Player characters cannot be permanently knocked out.
- At 0 HP, the character revives at 30% max HP.
- Each revive adds 200 AV to the elapsed total, representing the lost turn limit.
- Revives do not reset Energy, buffs or Golden Thread.

## 8. Characters (v0.5)

### Aglaea

Base stats from `characters.js`: HP 1100, ATK 660, DEF 480, SPD 112. Element: Lightning. Energy: 0-350, starts at 175.

| Slot | Name | v0.2 behavior |
| --- | --- | --- |
| Basic ATK | Thorned Nectar | 50% ATK Lightning to one enemy. +20 Energy, +1 SP. |
| Enhanced Basic ATK | Slash by a Thousandfold Kiss | Only in Supreme Stance. Joint ATK: Aglaea deals 200% ATK and Garmentmaker deals 200% of its ATK to the target, plus 90% / 90% to an adjacent enemy. No SP recovery. |
| Skill | Rise, Exalted Renown | Summons Garmentmaker if absent and advances its action by 100%. If Garmentmaker is present, restores 50% of its max HP. Cannot be used in Supreme Stance. |
| Ultimate | Dance, Destined Weaveress | Requires 350 Energy. Summons Garmentmaker or restores it to full HP, enters Supreme Stance, advances Aglaea's action by 100%, and starts the Supreme Stance countdown. |
| Talent | Rosy-Fingered | Garmentmaker has 35% of Aglaea's SPD and max HP equal to 66% of Aglaea's max HP plus 720. The memosprite acts with Thorned Snare. |
| CW Empowerment | Golden Thread | Whenever any ally gains SPD, gain 1 Golden Thread (max 5). Each stack gives +6% ATK and +2 SPD. At 5 stacks, Basic/Skill hit one additional enemy. |

Supreme Stance:

- Aglaea's Basic ATK becomes Slash by a Thousandfold Kiss.
- Her Skill is locked.
- A countdown unit with 100 SPD enters the action order.
- When the countdown acts, Aglaea leaves Supreme Stance and Garmentmaker self-destructs.
- Using the Ultimate again resets the countdown and restores Garmentmaker.

Garmentmaker:

- A full player-side unit with its own HP, SPD and turn in the action order.
- Enemies can target it. At 0 HP it disappears.
- Uses Thorned Snare: 110% ATK to one enemy and 66% ATK to an adjacent enemy, and restores 10 Energy to Aglaea.
- When Garmentmaker disappears, Aglaea gains 20 Energy.
- In the UI it appears as a small dashed circle with an HP bar next to Aglaea.

Seam Stitch and the memosprite SPD-stack talent are implemented (see section 15).

Stat calculation order:

1. Base SPD + flat SPD buffs + Golden Thread SPD.
2. Convert `current SPD * conversion%` into flat ATK. Conversion starts at 20% and increases by 2% per SPD buff event.
3. Add base ATK and conversion ATK.
4. Apply ATK% bonuses, including Golden Thread's +6% per stack.

This means SPD buffs increase Aglaea's damage twice: directly through the SPD-to-ATK conversion and indirectly through Golden Thread stacks.

### Firefly

Base stats: HP 1250, ATK 620, DEF 780, SPD 105. Element: Fire.

| Slot | Name | HSR kit |
| --- | --- | --- |
| Basic ATK | Order: Flare Propulsion | 50% ATK Fire to one enemy. +20 Energy, +1 SP. |
| Enhanced Basic | Fyrefly Type-IV: Pyrogenic Decimation | Restores 20% max HP; 100% ATK Fire to one enemy. No SP recovery. |
| Skill | Order: Aerial Bombardment | Consumes 40% max HP, restores 60% max Energy, deals 200% ATK Fire to one enemy, advances next action by 25%. |
| Enhanced Skill | Fyrefly Type-IV: Deathstar Overload | Restores 25% max HP, implants Fire Weakness for 2 turns, deals (0.2 × Break Effect + 200% ATK) to the target and (0.1 × Break Effect + 100% ATK) to adjacent enemies. |
| Ultimate | Fyrefly Type-IV: Complete Combustion | Costs 240 Energy. Enters Complete Combustion, advances action by 100%, grants Enhanced Basic/Skill, +60 SPD, 50% Weakness Break Efficiency and 20% Break DMG, and starts a 70 SPD countdown. Cannot use Ultimate during the state. |
| Talent | Chrysalid Pyronexus | Damage reduction up to 40% based on missing HP; during Complete Combustion it is always maxed and Effect RES +30%. At battle start, Energy below 50% is set to 50%. At max Energy, dispels debuffs. |
| CW Empowerment | Supernova Overload | After Break allies trigger 3 Weakness Breaks, Firefly immediately uses a Supernova Overload-style move outside her turn. |
| Engine status | — | Complete Combustion, enhanced actions, Fire Weakness, Break Efficiency and Super Break are implemented; Effect RES +30% is not modelled. |

### Feixiao

Base stats: HP 1000, ATK 650, DEF 380, SPD 110. Element: Wind.

| Slot | Name | HSR kit |
| --- | --- | --- |
| Basic ATK | Boltsunder | 100% ATK Wind to one enemy. |
| Skill | Waraxe | 200% ATK Wind to one enemy, then immediately launches 1 Thunderhunt follow-up. |
| Ultimate | Terrasplit | 6 hits of Boltsunder Blitz / Waraxe Skyward plus a final strike, up to 700% ATK. Ignores Weakness Type for Toughness reduction and gains 100% Break Efficiency while the target is not Broken. Requires 6 Flying Aureus (max 12). |
| Talent | Thunderhunt | Gains 1 Flying Aureus per 2 ally attacks. After an ally attacks, launches a 110% ATK follow-up once per turn and gains 60% DMG for 2 turns. |
| Technique | Stormborn | Onrush; gains 1 Flying Aureus and deals 200% ATK Wind to all enemies at the start of each wave, scaling with additional pulled enemies. |
| CW Empowerment | Undocumented | No unique Currency Wars empowerment is documented for Feixiao in the 4.6 snapshot. |
| Engine status | — | Flying Aureus, Thunderhunt follow-ups and Terrasplit are implemented; Technique Stormborn is not modelled. |

### Qingque

Base stats: HP 1020, ATK 640, DEF 390, SPD 104. Element: Quantum.

| Slot | Name | HSR kit |
| --- | --- | --- |
| Basic ATK | Flower Pick | 50% ATK Quantum to one enemy; discards 1 tile from the least-held suit. |
| Enhanced Basic | Cherry on Top! | Blast Quantum DMG; cannot recover Skill Points. |
| Skill | A Scoop of Moon | Draws 2 jade tiles and increases DMG until the end of the turn, stacking up to 4 times. The turn does not end. |
| Ultimate | A Quartet? Woo-hoo! | Costs 140 Energy. AoE Quantum DMG; obtains 4 jade tiles of the same suit. |
| Talent | Celestial Jade | Draws 1 tile from 3 suits at ally turn start, max 4. Starting a turn with 4 matching tiles enters Hidden Hand: ATK increases and Flower Pick becomes Cherry on Top!. |
| Technique | Game Solitaire | Draws jade tiles when battle starts. |
| CW Empowerment | Hidden Hand | Gains temporary Skill Points and can keep using Skill past Hidden Hand. |
| Engine status | — | Suit tiles, draw-2, non-ending Skill, Hidden Hand and the 140-Energy Ultimate are implemented; Technique Game Solitaire is not modelled. |

## 9. Generic enemies

Generic enemies use the same stat and damage model as player units.

### Enemy templates

`data/cw-4.6.js` defines Debt Collector, IPC Enforcer, Rival Broker and Auction Overseer. The first three are fielded by the run; the Auction Overseer is the plane boss. Stats and skills are placeholders until verified 4.6 values are recovered.

### Debt Collector

- HP 2400, ATK 200, DEF 250, SPD 95.
- Toughness 40, weakness Lightning.
- Basic ATK **Foreclosure**: 100% ATK Physical DMG to one random living On-Field player unit.
- Enemies do not use SP or Energy in v0.2.
- Enemies do not have Ultimates or follow-up attacks in v0.2.

The sandbox encounter uses 3 Debt Collectors with **infinite HP** so turn order, resources, memosprites and Ultimates can be tested without ending the fight early. Infinite HP is opt-in via the `infiniteEnemyHp` battle option; normal tests still use the 2400 HP template.

Enemy AI:

1. If Broken, skip the turn and recover.
2. Otherwise attack a random living On-Field player unit.
3. If no On-Field unit is alive, attack a random living unit (future-proofing for all-off-field teams; not reachable in v0.2).

## 10. Win and loss

- **Victory**: all enemies are dead.
- **Defeat**: elapsed AV reaches the turn limit while enemies remain alive. Elapsed AV is capped at the limit.
- The current sandbox has infinite-HP enemies, so it always ends in defeat at exactly 2000 AV.
- A single character reviving repeatedly cannot stall forever because each revive costs 200 AV.

## 11. Out of scope for v0.3

- Emblems, Gems and Wealth Gem
- Advanced/Privileged equipment synthesis and Consumables
- Expert Advisors and their unlock Environments/Strategies
- Overclock Gambit, rank progression and saved runs
- Full Bond effects for Xianzhou, Wolf Hunt, Express Cohort, Bloodflame, Elation, Debuff, Skill Points and the remaining factions/schools
- Effect Hit Rate and Effect RES
- Cleanses, and DoT application to player units
- The exact live-game Ultimate timing rules
- Firefly's automatic Ultimate after 3 Weakness Breaks
- Feixiao's automatic Ultimate at 6 Flying Rays (the remake fills Energy instead)
- Aglaea's Seam Stitch and Garmentmaker SPD-stack talent
- Full 4.6 kits for characters still using the generic slice profile

## 12. Combat Sandbox UI

- Enemies are circles above the party; players are circles below.
- Circles use character initials and element colour.
- HP bars sit above each circle. Energy bars (players) or Toughness bars (enemies) sit below.
- The active player has a white ring. A player with a ready Ultimate pulses in its element colour.
- A left-side Turn Order panel shows the Action Value budget and the next 10 forecast turns, including each unit's AV from now.
- Sandbox enemies have infinite HP, shown as `∞ / ∞`, and the run ends at 2000 AV (~20 turns at 100 SPD).
- Remembrance memosprites appear as a small dashed circle with an HP bar next to their owner.
- Damaged units flash with a red ring and a red HP bar, including infinite-HP enemies.
- Floating damage numbers show every hit. CRITs are larger and yellow, Lucky Strikes are purple, and CRIT + Lucky is orange. DoT, Break and Super Break use their own colours.
- Clicking an enemy selects it as the target. Basic ATK and Skill require a selected target.
- Clicking a player opens a stats popover with current HP/ATK/DEF/SPD, Energy, CRIT/Lucky stats, character resources, buffs and the full kit.
- Pressing 1-4 uses the corresponding party slot's Ultimate if ready. Ultimates are free actions, so they can be used during enemy turns.
- Using an Ultimate triggers a cinematic: the stage darkens around the caster, the caster glows, a spotlight and name/Ultimate caption appear, and turn timers pause for the effect.
- Auto-play uses ready Ultimates, then selects Basic/Skill, and animates enemy turns one at a time.

## 13. Open questions

1. Should the final game add Effect Hit Rate and Effect RES, and how should Lucky Strike scale with equipment?
2. Should turn limits be measured in AV or in rounds per Plane?
3. How should Off-Field units generate actions without becoming weaker than On-Field units?
4. What is the official behavior when every deployed unit is Off-Field?
5. How much of the live game's hidden damage formula should be approximated?
6. Do we want automatic Ultimate triggers for Firefly and Feixiao, or should the player always spend the ready Ultimate manually?

## 14. Run integration (v0.3)

`run.js` builds a battle configuration and hands it to `battleScreen.js`:

```js
{
  roster: [{ id, position, star, equipment: [] }],
  enemies: ["debtCollector", ...],
  bonds: [{ id, level }],
  turnLimitAV, difficulty, seed
}
```

- `difficulty` scales enemy HP/ATK/DEF by plane and encounter choice.
- `bonds` carries only implemented Bonds at their activated level.
- `star` multiplies base stats using `run.starMultipliers`.
- `equipment` applies HP%, SPD%, Lucky Rate, initial Energy, DMG reduction, Break Efficiency and On/Off-Field DMG.
- On victory the run grants Gold, interest, EXP and equipment; on defeat it removes Squad HP. When Squad HP reaches 0 the run ends.
- The combat engine never mutates run state directly; `run.finishBattle(result)` applies the outcome.

## 15. Combat event, status and kit framework (v0.5)

Added 2026-12-18 as the Phase 2 hook layer. The authored kits now run through kit fields and hooks; new kits should declare behavior this way instead of adding `characterId` branches to `combat.js`.

### Events

- `battle.on(event, handler)` registers a listener and returns an unsubscribe function. `battle.off(event, handler)` removes one.
- `battle.emit(event, payload)` calls global listeners first, then `kit.hooks[event]` on each unit in `battle.units`.
- A handler receives `{ battle, event, self, ...payload }`. `self` is the unit that owns a kit hook; it is absent on global listeners.
- Events currently emitted: `battleStart`, `turnStart`, `turnEnd`, `attackStart`, `afterHit`, `afterBreak`, `afterUltimate`, `afterFollowUp`, `allyAction`, `spSpent`, `playerDamaged`, `unitDefeated`, `statusApplied` and `statusExpired`.
- `battleStart` fires after the roster and enemies exist and before the first `step()`. `attackStart` fires before a hit resolves; `afterHit` fires after damage, Super Break and Toughness processing for that hit. `afterFollowUp` fires after a queued follow-up or an Ultimate follow-up resolves. `spSpent` fires when team Skill Points are spent.
- Emission depth is capped at 32 frames so a broken hook loop cannot recurse forever.

### Kit hooks

Kits can declare `combat.hooks` in `characters.js`:

```js
hooks: {
  afterHit: function (ctx) {
    // ctx.battle, ctx.self, ctx.attacker, ctx.target, ctx.event
  }
}
```

Current hook users: Aglaea (`afterHit` for Seam Stitch), Kafka (`turnStart` for Shock spread), Qingque (`turnStart` for tile draw and Hidden Hand), Feixiao (`afterHit`, `turnStart`, `afterFollowUp`), Aventurine (`afterHit`, `afterFollowUp`), Sparkle (`spSpent`), Dan Heng • Imbibitor Lunae (`allyAction`, `spSpent`), Lingsha (`allyAction`, `turnStart`, `playerDamaged`), Argenti (`afterHit`, `battleStart`), Mortenax Blade (`battleStart`, `allyAction`), Ashveil (`battleStart`, `turnStart`, `afterHit`, `afterFollowUp`, `unitDefeated`, `afterUltimate`), Gilgamesh (`battleStart`, `allyAction`, `afterUltimate`), Seele (`afterHit`, `unitDefeated`), Natasha (`playerDamaged`, `energyGained`, `turnStart`), Jingliu (`turnStart`, `allyAction`) and Himeko (`battleStart`, `afterBreak`, `afterHit`, `allyAction`, `afterFollowUp`) and Saber (`battleStart`, `afterUltimate`), Anaxa (`battleStart`) and Dr. Ratio (`afterUltimate`, `afterHit`, `afterFollowUp`), Sunday (`unitDefeated`), Acheron (`battleStart`, `statusApplied`, `dotApplied`, `allyAction`), Cerydra (`battleStart`, `turnStart`, `allyAction`, `afterHit`), Fugue (`battleStart`, `toughnessReduced`, `energyGained`, `afterUltimate`), Phainon (`battleStart`, `allyAction`, `turnEnd`) and Luocha (`battleStart`, `afterHit`, `playerDamaged`), Yanqing (`battleStart`, `statusApplied`, `dotApplied`), Gepard (`battleStart`, `playerDamaged`), Fu Xuan (`battleStart`, `unitDefeated`, `playerDamaged`), Silver Wolf (`battleStart`, `unitDefeated`), Robin (`battleStart`, `afterHit`) and Boothill (`battleStart`, `turnStart`, `afterBreak`, `unitDefeated`) and Evernight (`battleStart`, `playerDamaged`, `turnEnd`), Hysilens (`afterHit`, `turnStart`), The Herta (`battleStart`, `afterHit`), Remembrance Trailblazer (`battleStart`, `energyGained`, `afterHit`), Castorice (`battleStart`, `playerDamaged`, `unitDefeated`) and Topaz & Numby (`battleStart`, `allyAction`, `afterFollowUp`) and Welt (`battleStart`, `statusApplied`, `afterHit`, `turnStart`) and Archer (`battleStart`, `allyAction`, `afterFollowUp`) and Black Swan (`battleStart`, `afterHit`, `dotApplied`, `turnStart`) and Jing Yuan (`battleStart`, `unitDefeated`) and Yunli (`battleStart`, `afterHit`, `playerDamaged`, `energyGained`) and Cyrene (`battleStart`, `afterHit`, `afterUltimate`). The Elation hook users Yao Guang, Evanescia, Silver Wolf LV.999 and Sparxie are currently deferred.

### Statuses

- `applyStatus(target, { id, name, kind, stacks, maxStacks, turns, sourceUid, data })` adds or stacks a status. `turns` omitted or `null` means permanent.
- `getStatus(target, id)`, `hasStatus(target, id)` and `removeStatus(target, id)` query and remove them.
- `tickStatuses(unit)` is called at turn end for players, Off-Field units, summons and enemies. Finite durations decrement and expire.
- Statuses are exposed as `getState().units[].statuses`. They are data-first: hooks decide what stacks mean. Buffs, DoTs, Tiles, Threads and other dedicated fields stay as they are.

### Follow-up queue

- `queueFollowUp({ source, target, multiplier, toughnessDamage, allowExtra, targets, log })` adds a follow-up; `drainFollowUps()` resolves the queue. `targets: "all"` hits every living enemy. `afterFollowUp` fires per resolved entry.
- The queue drains synchronously before an attack call returns, but a follow-up triggered while another follow-up is resolving waits for the current hit to finish (`hitDepth` guards the outermost hit).
- Feixiao's Thunderhunt follow-ups, Aventurine's ally-attack follow-up and Firefly's Supernova Overload use this queue.

### Generic mechanics replacing hardcoded characters

- Supreme Stance checks use `unit.supremeStance`, `basic.enhanced` and `ultimate.type === "supremeStance"`; `skill.type === "summon"` summons a companion. No `characterId === "aglaea"` branches remain in `combat.js`.
- `summonCompanion` reads name, stats and skills from `kit.summon`. `summonGarmentmaker` remains as an alias.
- Team buffs support `dmgPct`, `atkPct`, `def`, `spd`, `critDmg`, `critRate`, `luckyRate`, `luckyDmg`, `breakEffect`, `breakEfficiency` and `dmgReduction`. Damage, Toughness and break math read those buffs.
- Ruan Mei's `empowerment.buffBreakEfficiency` adds Break Efficiency to her team buffs; her Skill's Break Effect buff and that Break Efficiency now affect break/toughness math.
- Position-specific kits: a character's `combat` may be `{ on: {...}, off: {...} }`. `combat.js` and `battleScreen.js` select the variant from the deployed position; flat combat blocks still work.
- Kit resources (`combat.resources`) are initialized on the unit and shown to the battle UI. `basic.enhanced.resourceCost` turns a Basic ATK into its enhanced form when the resource threshold is met and consumes it.
- Skill Point spending supports multi-point costs, using team SP first and then temporary SP; `spSpent` carries the amount of team SP spent.
- Dan Heng • Imbibitor Lunae uses `resources.squama`: Skill/Ultimate grant Squama through the `allyAction` hook, ally SP spending has a chance to grant it through `spSpent`, and 4 Squama upgrade Basic ATK to 盘拏耀跃 (600% main target / 216% others).

### Companion types: memosprites vs extra actions

The engine now separates two kinds of player-side companion:

- **Remembrance memosprites** keep `side: "summon"` and are tagged `summonKind: "memosprite"` (Garmentmaker, Little Ica). They have their own HP, SPD, AV entry, targetability and buffs, and live in `battle.summons`.
- **Extra actions** (Lingsha's Fuyuan) are `side: "puppet"` units stored in `battle.puppets`. They have no HP or stats of their own, are not targetable, scale from their owner's ATK and use their own speed plus an `actionsRemaining` counter. They appear in turn order and in the player group as a small icon with no HP bar. `getTargetableAllies()` includes memosprites only.
- A kit declares its extra action with `combat.puppet` (`name`, `maxCount`, `speed`, `actions`, `teamDmgPct`, `teamDmgReductionPct`, `action` descriptor). `summonPuppet(owner, refresh)` obeys the max count and refreshes the lowest-action puppet when `refresh` is true. `performPuppetAction` resolves AoE/extra hits, healing, cleanse and Energy gain, then decrements the action count.
- Lingsha's `playerDamaged` hook triggers up to 1/1/2/2 Fuyuan (by star) when an On-Field ally is below 50% HP, at most twice per Lingsha turn. Fuyuan grant the squad `teamDmgPct` and `teamDmgReductionPct` while alive.
- Lingsha's Basic/Skill/Ultimate values are remake placeholders. Her Fuyuan values (speed, actions, healing, damage and cleanse) follow the 零和博弈 biligame page. Basic/Skill/Ultimate text uses HSR-style values until verified.

### Healing tally and memosprite damage (Hyacine)

- `battle.healingTally` records actual HP restored by `healPlayer`; over-heal does not count. `getState().healingTally` exposes it.
- Heal skills support `healMaxHpPct`/`healMaxHpFlat`, plus `healSummonMaxHpPct`/`healSummonMaxHpFlat` for the owner's memosprites, and `summonCompanion`.
- Heal Ultimates support max-HP-based healing and `summonAction`, which makes each living owner summon use its action immediately.
- `summonTurn` supports `targets: "all"`, `damageFromHealingPct` (adds `(healingTally * pct) / owner ATK` to the summon's multiplier), and `clearHealingTallyPct`. It can also heal the squad with `healMaxHpPct`/`healMaxHpFlat`.
- Hyacine's Little Ica uses these: 50% of Hyacine's max HP, 80% of her SPD, an all-enemy Wind attack with `damageFromHealingPct: 1.0`, and clears 12% of the tally. Hyacine's Skill heals her squad and Ika by max-HP-based amounts and summons Ika; her Ultimate heals and makes Ika act immediately.
- Hyacine's Basic/Skill/Ultimate values and stat line are remake placeholders; the healing-tally concept follows the biligame talent summary and community notes.

### Ultimate tiers, off-field kits and status-scaled buffs

- An ultimate can define `ultimate.enhanced` with its own `energyCost`, name and attack fields. The engine picks it when the unit has enough Energy; `luckyRateScale` turns it into a roll based on the unit's Lucky Strike Rate instead (off-field Argenti).
- `ultimate.perEnemyMultiplier` adds its value per living enemy to an all-target Ultimate; `ultimate.extraHits` resolves repeated extra hits against `random` or `highestHp` targets. Argenti's base/empowered Ultimates use both.
- `autoOffField: true` makes an off-field unit use its kit automatically: Ultimate when ready, otherwise Skill. `offFieldSpeedByStar` multiplies that unit's off-field SPD by its star tier.
- Statuses can carry stat values in `status.data`; `sumStatusData` is multiplied by `stacks`. `getAtk` reads `atkPct`, and damage calculation reads `dmgPct`, `critRate` and `critDmg`. Argenti's Uplift is a permanent stacking status (CRIT Rate and ATK per stack, max 10).
- Argenti's `afterHit` hook restores 3 Energy and adds one Uplift stack to every living ally for each enemy hit. His off-field kit also restores 5 Energy on `battleStart`.

### Elation and Punchline

- `battle.punchline` is a team-wide shared Elation resource. `isElationUnit(unit)` checks the unit's `bonds` for "Elation".
- `gainPunchline(unit, amount)` / `spendPunchline(unit, amount)` / `getPunchline()` are the shared API. A non-Elation unit is rejected when it carries a unit argument; passing `null` lets non-unit sources (for example a future Aha lottery) add Punchline.
- `getState()` exposes `punchline`, `punchlineActive`, and a per-unit `isElation` flag. The battle HUD shows a Punchline block when an Elation unit is present.
- Yao Guang is the first authored Elation unit. Every 3 player actions grants 20 shared Punchline through the `allyAction` hook. At 100 Punchline she spends it to trigger Aha Instant (150% ATK Lightning DMG to all enemies and +1 Skill Point).
- Elation follow-ups apply Yao Guang's `empowerment.elationFollowUpDmgPct` (+15%) when the follow-up source has the Elation bond.
- Generic off-field turns now emit `allyAction` too (as `support`), so Elation action counters and similar triggers see off-field turns. Off-field units default to the star-scaled 200%/250%/300%/350% action speed unless a kit overrides `offFieldSpeedByStar`.
- Certified Banger is a per-unit status (`certified_banger`) holding stacks equal to its point amount, 2 turns by default, max 999. Helpers: `gainCertifiedBanger(unit, amount, turns, source)`, `getCertifiedBanger(unit)`, `consumeCertifiedBanger(unit, amount)`; gaining it emits `certifiedBangerGained`.
- `gainEnergy` now emits `energyGained` with the actual gained amount. This lets Evanescia's energy ↔ Certified Banger loop work: her energy gains add Certified Banger (up to 100 per instance), and her Certified Banger gains add Energy while guarded so the conversion does not loop forever. Off-field Evanescia copies up to 100 Certified Banger when an ally gains it.
- `getElation(unit)` reads `talent.elationFromCritDmgPct` (Evanescia: 20% of CRIT DMG) plus status data.
- `performElationSkill(unit)` resolves `kit.elationSkill`: star-scaled all-target damage, Elation scaling, optional Punchline scaling, Certified Banger gain, and an `afterElationSkill` event. Elation damage is currently approximated by multiplying ATK-based damage by `1 + getElation(unit)`.
- Evanescia is a Both-position 2-cost Physical Elation DPS. `basic.punchlineGain` and `skill.punchlineGain` add shared Punchline; `skill.offFieldSpCost` makes her automatic off-field Skill free while the on-field Skill costs 1 SP; `skill.adjacentMultiplier` adds blast damage. Her Skill adds an extra Elation hit while she holds Certified Banger. Her Ultimate triggers Master Fox (25% all-target Elation hit, Fox-Marked +12% DMG taken for 3 turns, 10/20/30/40 Energy) and then an Elation Skill; each Ultimate also adds a permanent Petal Rain stack (+2% DMG, max 20).

### Kit semantics from the slot text (v0.5)

- Aglaea: Seam Stitch is a permanent mark applied by her attacks while Garmentmaker is alive. Any player-side attack on a Seam Stitch target deals additional Lightning DMG equal to 30% of Aglaea's ATK. Garmentmaker gains +55 SPD per Seam Stitch attack, capped at 6 stacks.
- Firefly: `ultimate.type === "completeCombustion"` with 240 Energy enters Complete Combustion, advances her action by 100%, adds the +60 SPD / +50% Break Efficiency / +20% Break DMG state, and spawns a 70 SPD countdown. Basic and Skill swap to their enhanced forms: Enhanced Basic heals 20% max HP and deals 100% ATK; Enhanced Skill heals 25% max HP, implants Fire Weakness for 2 turns and scales with Break Effect (capped at 360%). Her base Skill costs 40% max HP, restores 60% max Energy, deals 200% ATK and advances her next action by 25%. Ultimate is locked while the state is active. Talent handles the HP-missing damage reduction, minimum 50% starting Energy and debuff dispel on reaching max Energy. `empowerment.breaksToAutoUlt` still triggers the out-of-turn Supernova Overload at 3 Weakness Breaks.
- Feixiao: Flying Aureus is a separate resource (0-12, 1 per 2 ally attacks). Her Ultimate costs 6 Flying Aureus, makes 6 hits plus a final strike (100% ATK each, 700% total) and grants +100% Break Efficiency while the target is not Broken. Her Skill launches one Thunderhunt follow-up. After an ally attacks she launches one Thunderhunt follow-up per turn and gains +60% DMG for 2 turns.
- Kafka: Shock spread lives in her `turnStart` hook. When an enemy with her `Shock` acts, she applies Shock to the next living enemy. DoTs record `sourceUid` and `multiplier` so the spread reuses the applied Shock.
- Ruan Mei: `empowerment.brokenExtraTurns` extends Broken durations. `target.brokenTurns` decrements on skipped turns; the enemy recovers only when it reaches zero.
- Aventurine: Skill shield uses `skill.shieldDefPct` (20% DEF). His `afterHit` hook counts ally attacks and queues a follow-up at three. `afterFollowUp` grants the squad a DEF-based Shield (`empowerment.followUpShieldDefPct`), and shielded allies get `empowerment.shieldedDmgReduction` (10% less DMG).
- Sparkle: Skill buffs only the highest-ATK ally, Ultimate buffs the squad and restores 2 SP. `talent.spRefundChance` rolls on team-SP spending; SP-bond allies trigger a prize draw through the `spSpent` hook.
- Pela: Exposed is a pure debuff applied through `dot.debuff` (`noDamage: true`). `data.defReduction` lowers defence in `calculateDamage`; `data.dmgTakenPct` raises damage taken from all sources. The 20% DEF reduction is a remake value; the 10% damage taken is from her talent text.
- Qingque: Tiles are tracked as suits (3 suits, max 4). Any ally's turn start draws 1 tile; starting her turn with 4 matching suits consumes them and enters Hidden Hand (ATK boost). Hidden Hand turns Basic into Cherry on Top! (300% target / 100% adjacent, no SP recovery) and ends after that attack. Skill draws 2 tiles, adds up to 4 stacks of temporary DMG and does not end her turn. Ultimate costs 140 Energy and grants 4 tiles of one suit. Basic discards one tile from the least-held suit.
- Feixiao's old Prey follow-up and `rayThreshold` fields were removed from her kit.

### Zone and Mortenax Blade

- `kit.zone` plus `deployZone(unit)` creates a `blade_zone` status on the owner and applies Balefire Bind (`defReduction`, `dmgTakenPct`, duration) to all living enemies. The Zone owner's status supplies the duration (currently 3 turns).
- `getZoneDamageBonus(attacker)` adds the star-scaled team DMG bonus to every player-side attacker plus the owner's additional self DMG bonus. `getZoneUltimateDamageBonus(attacker)` adds the star-scaled Ultimate DMG bonus to Ultimate attack multipliers in `useUltimate` (main hits, multi-hit sequences, extra hits and Ultimate follow-ups).
- `autoOffFieldUltimate: false` lets an automatic off-field kit use only its Skill while still having an Ultimate for external triggers. Mortenax Blade opens the Zone from his `battleStart` hook and never spends energy automatically.
- Mortenax Blade is the 2-cost off-field Fire/Nihility unit. His Skill consumes 15% max HP and deals Fire DMG equal to 72% max HP to all enemies; `skill.maxHpDamagePct` converts that into the engine's ATK-based damage path, and `skill.requireHpAbove` blocks using it at 1 HP. His `skill.offFieldSpCost` is 0.
- His Talent grants 1 Charge when an ally attacks and refreshes Balefire Bind on that target; at 9 Charge he consumes the Charge, uses an extra Skill as a Follow-Up ATK, and restores 25 Energy. The extra Skill is resolved directly (not through the follow-up queue).
- The temporary pre-battle equipment from the live kit is intentionally deferred; see `docs/design-notes.md`. Zone duration, Charge threshold, values and the 4.6 Stellaron Hunters interaction are not pinned yet.

### Skill-only kits, standard summons and Dan Heng • Permansor Terrae

- `skillOnly: true` allows an off-field kit with only a Skill (no Basic or Ultimate); `validate-data` skips the Basic/Ultimate checks for it and requires the Skill. `getState().units[].hasUltimate` exposes whether the player has an Ultimate, and the battle UI hides the Energy bar when it is false.
- A standard summon is `summonKind: "spirit"`: it lives in `battle.summons` and has its own SPD/turn, but `hasHp: false` and `targetable: false`. `getTargetableAllies()` filters it out, and `summonTurn` dispatches to `spiritTurn`. `summonSpirit(owner, host)` creates one with a full initial action (AV = 10000/SPD). The UI groups it under its host (Bondmate) via `hostUid` and hides its HP bar.
- `skill.type === "bondmateShield"` resolves Dan Heng • Permansor Terrae's Skill: it designates the highest-ATK front-line ally as Bondmate, applies a permanent `souldragon_bond` status with `data.atkFlat` (read by `getAtk`), shields every front-line ally with `addShieldCapped` (cap 300% of the current Skill shield), and summons/rekeys the Souldragon when the Bondmate changes.
- Souldragon actions are data-driven through `kit.summon.spiritAction`: cleanse one debuff from every front-line ally, shield the front line, and launch an all-enemy follow-up with a Dan Heng ATK% Physical hit plus a Bondmate ATK% hit of the Bondmate's element. The latter uses the Bondmate as the damage source.
- Dan Heng • Permansor Terrae's zero-sum kit has no Basic or Ultimate; only Skill and Talent. The Skill auto-targets the highest-ATK front-line ally as a remake choice. Skill/Souldragon shields last 3 turns in the source, but the engine's shield pool does not expire and does not track separate shield sources; the 300% cap is applied to the shared pool.

### Bait, Charge and Ashveil

- Bait is a single global enemy mark (`ashveil_bait`, `turns: null`) applied by Ashveil's Skill and Ultimate. `getAshveilBaitTarget()`, `setAshveilBait()` and `ensureAshveilBait()` keep only the newest mark and re-mark the lowest-HP enemy when no Bait exists. `getBaitDefReduction()` adds the star-scaled all-enemy DEF reduction (`30/40/50/60%`) while Bait is alive; it is included in `calculateDamage` for enemy targets only.
- `skill.type === "baitStrike"` paths through `useBaitStrikeSkill`: mark Bait, use star-scaled `multiplierByStar`, add `baitBonusByStar` when the target was already Bait, and grant the off-field Gluttony. Off-field Ashveil also sets `preferTargetStatus: "ashveil_bait"` so his automatic action targets the Bait.
- Ashveil starts with 2 Charge (max 3) and 0 Gluttony (max 16), tracked on the unit and exposed as `getState().units[].ashveilCharge`/`gluttony`. When another front-line player attacks Bait, the `afterHit` hook restores 8 Energy, consumes 1 Charge (if available), queues a star-scaled follow-up and grants 2 Gluttony. It is throttled to once per `actionCount` so multi-hit attacks do not multiply triggers. `afterFollowUp` restores 5 Energy for Ashveil's queued follow-ups.
- `unitDefeated` grants 2 Gluttony when another allied unit (on-field) or any enemy (off-field) is defeated, and re-marks Bait if needed. Off-field Skill/Ultimate grant 1/2 Gluttony. Ultimate uses `ultimate.multiplierByStar`, grants 3 Charge, marks Bait, and runs an enhanced follow-up in `afterUltimate`: the base hit is a direct star-scaled hit; each 4 Gluttony consumed adds a direct extra hit; it continues to new Bait targets on kills until Gluttony is below 4.
- `afterUltimate` uses direct `hitEnemy` calls for the enhanced sequence, so it bypasses the follow-up queue and `afterFollowUp` (the 5 Energy is granted manually). Ashveil's follow-up multiplier includes the star-scaled follow-up damage bonus and a per-Gluttony damage bonus. At battle start he applies a team CRIT DMG status (on-field 40%, off-field 40/50/60/70%); this uses the ordinary `critDmg` status path.
- On-field Basic and Skill are included from the HSR base kit because the zero-sum on-field section is under construction and only lists Ultimate/Talent. On/off Ultimate and follow-up values are the zero-sum star-scaled values.

### Gilgamesh, Interest and ultimate-damage buffs

- Basic, Skill and Ultimate multipliers can carry star arrays: `basic.multiplierByStar`, `skill.multiplierByStar`, `skill.adjacentMultiplierByStar`, `ultimate.multiplierByStar` and `ultimate.extraHits[].multiplierByStar`. `skill.selfStatus` applies a status to the user before the Skill resolves; `skill.adjacentMultiplier` now supports the star variant.
- Damage now reads status data for `luckyRate`, `luckyDmg` and `defIgnore`; `defIgnore` is applied to the target's defence multiplier alongside DEF reduction. `ultimateDmgPct` status data multiplies Ultimate damage in `useUltimate` (main hits, multi-hit sequences, extra hits and Ultimate follow-ups).
- `addInterest(unit, amount)` tracks `unit.interest` (cap 10), applies star-scaled CRIT DMG stacks max 6 (`gilgamesh_interest_crit`), and is exposed as `getState().units[].interest`. `getSpd` multiplies SPD by 1 + Interest × `talent.interestSpdPct`.
- Gilgamesh's `battleStart` applies a team ATK/CRIT DMG status (`gilgamesh_aura`) of +30% plus +1% per point of each ally's Max Energy over 140 (max +60%), and equipment-scoped `gilgamesh_lucky` (2% team Lucky Strike DMG per squad equipment; Gilgamesh gets the 200/300/400/500% star-scaled amplification). This is a static snapshot at battle start.
- His Skill grants `gilgamesh_king` (30% DEF ignore for 3 turns). Ultimate is a 6-hit/10-bounce star-scaled Enuma Elish. Cost 360; he starts at 180 Energy. `afterUltimate` handles Interest and energy: allied Ultimates grant 3 Interest, 30% of the consumed energy and `gilgamesh_ultimate_buff` (Ultimate DMG +25/30/35/40%, 2 turns); his own Ultimate grants 2 Interest. Other allied actions grant 1 Interest through `allyAction`.
- Not implemented yet: the Saber joint follow-up, the Interest-enhanced "来兴致了" skill-only state and Interest clear, the initial auto Basic, the Energy bond, and any distinction between on-field and off-field equipment amplification.

### Passive units, Natasha and Gift

- A kit with `passive: true` is excluded from `resetAV`, `stepOnce`'s turn selection, and `getTurnOrder`; `getState().units[].passive` exposes it and the unit card shows "Passive". `getAvailableActions` returns `[]` for a passive unit. Passive units may have an Ultimate but no Basic/Skill.
- `ultimate.type: "giftOfRebirth"` heals the current front-line players for `healMaxHpPctByStar` × Natasha Max HP + `healFlatByStar`, then grants `natasha_gift` to each front-line ally. The status carries per-stack `dmgPct`, `healPct`, `healFlat`, max 5 stacks and 2 turns. Gift stacks are rolled once per cast (1-3) and applied to all front-line targets.
- Natasha's `playerDamaged` hook grants 15 Energy once per `actionCount` when the attacker is an enemy; her `energyGained` hook auto-casts the Ultimate at 90 Energy. Her `turnStart` hook heals Gift holders at the start of their turn using Natasha's Max HP and the stored Gift heal coefficients.
- Passive energy gain is throttled once per enemy action; the source's 15(+5) is implemented as base 15. The Gift turn-start heal and once-per-cast roll are approximations of the source wording.

### Max-HP skills, HP consumption and low-HP Ultimates

- `useJingliuBladeSkill(unit, skill, target, spCost)` handles a Skill that consumes 33% of her Max HP (floor, capped at 1 HP), applies `jingliu_form` on the first action (+50% CRIT Rate, +220/260/300% CRIT DMG), applies the squad `jingliu_coldmoon` status (+60/80/100% CRIT DMG, 3 turns), consumes 2% of each front-line ally's Max HP for each Bloodflame member in the squad (counting `player.bondIds` or the "Bloodflame" bond name), then deals 240/300/432% Max HP to the target and 120/150/216% to the adjacent enemy. Max-HP values are converted to an ATK multiplier for the damage formula.
- `consumeHp(unit, amount, source, reason)` floors and caps HP loss at 1 and emits `hpConsumed`. The new helper is used by Jingliu; existing `skill.hpCostPct` remains available.
- `ultimate.trigger: "lowHp"` with `hpThreshold` is supported in `canUseUltimate`; such Ultimates are excluded from the Energy bar (`hasUltimate: false`) and must be triggered explicitly. Jingliu's `turnStart`/`allyAction` hooks attempt the Ultimate when HP is below 5%, casting through `useUltimateFree`. `autoOffFieldUltimate: false` keeps her normal off-field action on the Skill.
- `ultimate.type: "jingliuMoon"` deals 600/750/1080% Max HP to the target and 300/375/540% to an adjacent enemy, then heals 100% of Jingliu's Max HP.
- Off-field kits may omit `basic`; the off-field auto action uses their Skill. `validate-data` now allows this for off-field characters and allows an Ultimate cost to be replaced by a low-HP trigger.

### Charge, follow-ups and Himeko

- `talent.breakEffectByStar` is now read by the Break DMG formula and the Complete Combustion formula; existing static `talent.breakEffect` still works. Himeko uses +100/150/250% Break Effect at 1/2/3 stars.
- Himeko is a `skillOnly` off-field kit with no Basic or Ultimate. Her Charge starts at 1 through `battleStart`; `afterBreak` adds 1 (cap 3). An `afterHit` hook records that an allied attack occurred in the current action, and an `allyAction` hook launches the all-target follow-up once per action at 3 Charge, consuming it.
- The follow-up is queued with `{targets: "all", himeko: true}` at 200/250/360% ATK. Its `afterFollowUp` hook applies `himeko_vulnerability` (+10/15/20% DMG taken, 2 turns) to every living enemy. Follow-ups do not emit `allyAction`, so they do not chain another Himeko follow-up in this remake.
- `getState().units[].himekoCharge` and the unit resource line expose Charge. The expert-advisor deployment slot is not modelled; Himeko currently deploys as a normal off-field unit.

### Saber, Core Resonance and Energy overflow

- Saber uses a custom `saberBasic` branch: it gains SP/Energy, hits all enemies, adds a second all-enemy hit when the enemy count at cast is 1 or 2 (300/375/540% for one, 200/250/360% for two), then removes all `saberStacks` and restores 10 Energy per stack.
- `saberExcalibur` spends 360 Energy, hits all enemies for star-scaled ATK damage, then performs `10 + saberBonusHits` random-target hits at star-scaled ATK. It then removes all Core Resonance for 10 Energy per stack and restores stored overflow Energy.
- `talent.overflowEnergyMax` enables overflow storage in `gainEnergy`: Energy above the cap goes into `unit.saberOverflow` up to 120. The overflow is cleared and restored after the Ultimate. `getState()` exposes `saberStacks`, `saberBonusHits` and `saberOverflow`; the unit resource line shows them.
- The `afterUltimate` hook grants Core Resonance (5/6/7) and bonus hits on other allied Ultimates. Bonus hit gain/cap is 1/2/3 and 4/8/12 on-field, or 1 and 4/6/8 off-field. Saber's starting CRIT DMG (+88/100/120%) is applied as a permanent status via `battleStart`.
- On-field kits may omit a Skill. `getAvailableActions` now returns Basic and Ultimate only when `kit.skill` is absent; the UI omits the Skill button. The UI action meta has a Saber-specific description.

### Weakness implants, exposure and Anaxa

- `getDistinctWeaknesses(target)` combines base Weakness with temporary `kind: "weakness"` statuses and is used by damage, extra-Skill triggers and the enemy state/UI Weakness display.
- `applyRandomWeakness(target, source)` picks an element the target does not yet have, prioritising missing elements, and applies a 3-turn weakness status. Anaxa calls it after every Skill hit.
- `talent.exposedWeaknessThreshold`/`exposedDmgPctByStar` add Anaxa's Qualitative Exposure damage bonus in `calculateDamage` when the target has at least 5 distinct Weaknesses. Anaxa's temporary Weaknesses are included; other characters' damage is not affected.
- `useAnaxaSkill(unit, skill, target, isExtra)` performs the main hit plus 4/5/6 random hits, prioritising enemies not yet hit. Each hit applies a random Weakness. It temporarily adds `+20% * attackableEnemies` to `unit.tempDmgPct` for the Skill and restores it after the hits. After the main Skill, if the target has 5+ Weaknesses, a free extra Skill is cast with `isExtra: true`; the extra cast cannot trigger again and targets a random enemy if the original died.
- Anaxa is skill-only; `battleStart` applies the self CRIT DMG status and the team DMG statuses. Team DMG is applied to all players, and again to any player sharing a bond name with Anaxa, approximating "bond members receive double".

### Follow-up chance, Wiseman's Folly and Dr. Ratio

- `countDebuffs(target)` counts `kind: "debuff"` statuses plus each active DoT. Markers such as Wiseman's Folly are not counted; Weakness statuses are not counted either.
- `ratioSkill` spends SP/Energy, deals 150% ATK, applies `ratio_vulnerability` (+25/35/50% DMG taken, 2 turns) if the target survives, then computes `min(baseChance + 40% × debuffs, capChance)`. A chance of 100% or more produces `floor(chance / 100)` follow-ups; below 100% it rolls once. This is the remake's interpretation of the "each 100% above 100%" wording.
- Follow-ups are queued with `{ratio: true, retargetRandom: true}` at 420/525/756% ATK. `drainFollowUps` now retargets a random living enemy if the intended target died. Each `ratio` follow-up restores 5 Energy through the `afterFollowUp` hook.
- Dr. Ratio's Ultimate applies `ratio_folly` (a `marker`) to the latest target for 2 ally-triggered follow-ups. The `afterHit` hook throttles to once per action, decrements the mark, and queues another follow-up; a new Ultimate clears all old marks and resets the count.
- `afterUltimate` is also used by other units; Dr. Ratio ignores events for other sources. Winning a target with Wiseman's Folly does not count as a debuff for his Skill chance.

### Sunday, Blessed and ally action support

- Player units now carry `path` from character data. `getCritDmg(unit)` sums base CRIT DMG, buffs and statuses; `getSummonsFor(unit)` finds a unit's living summons (owner or host); `getFirstOffFieldPlayer()` returns the lowest-slot living off-field player; `pickSundayAlly(sunday)` picks a front-line non-Harmony ally, preferring one with a summon, then the highest ATK.
- Sunday's `sundaySkill` is auto-targeted and marked `needsTarget: false` in the action list. It spends SP (1 on-field, 0 off-field), restores 30 Energy, applies `sunday_skill_boost` (+30% DMG, plus +50% if the target has a summon) to the ally and summons for 2 turns, applies `sunday_crit` (+20% CRIT Rate, 3 turns), cleanses 1 debuff, refunds 1 SP if the target is Blessed, and grants an extra turn to the target and summons unless the target's Path is Harmony.
- `sundayBlessing` Ultimate restores 20% of the target's Max Energy (minimum 40 only for off-field Sunday), restores 10% Max Energy to other front-line allies, and gives off-field slot 1 the same energy treatment. It clears old `sunday_blessed`/`sunday_grace` statuses, applies Blessed (CRIT DMG = Sunday's current CRIT DMG × position star scale + flat) to the target, its summons and off-field slot 1, and applies `sunday_grace` (+off-field DMG) to all off-field players, with a second status for players sharing a bond name with Sunday.
- Sunday's `unitDefeated` hook removes Blessed and Grace when he is defeated. `unit.position` selects the off-field Ultimate scale/flat and minimum-energy rules. The target-selection auto behavior is a remake substitute for the player-chosen ally target in the source. Blessed/Grace durations are approximated as 3 turns on their holders rather than decrementing at Sunday's turn start.

### Slashed Dream, 飞雷紫 and Acheron

- `applyDot` now emits a `dotApplied` event; status application already emits `statusApplied`. Acheron uses both to react to any enemy debuff, including DoTs, and throttles Slashed Dream to once per action and 飞雷紫 to once per target per action.
- Acheron's `ultimate.resource: "slashedDream"` (max 9) replaces the Energy bar. `allyAction` grants 1 Slashed Dream on Basic/Skill; each debuff grants 1 more (once per action) and puts 1 `feileizi` marker on the enemy (cap 9, once per target per action). Crimson Knot is a `debuff` applied by her Skill; 飞雷紫 is a `marker` and is not counted as a debuff.
- The custom `acheronUltimate` consumes 9 Slashed Dream, hits the selected target for 372% and other enemies for 300% ATK, adds 30/45/75% per 飞雷紫 stack on each target, removes 飞雷紫 and Crimson Knot, and blocks new 飞雷紫 while active. The HSR multi-hit Rainblade/Stygian sequence is simplified to one hit per enemy.
- Acheron's `battleStart` counts other Nihility characters (including off-field) and sets `acheronAbyssScale` to 1.15 with one or 1.60 with two or more. `calculateDamage` multiplies her final damage by this separate scale for Basic, Skill and Ultimate.

### Top Traffic, Aha approximation and Sparxie

- Sparxie is a passive on-field Elation unit with no Basic, Skill, Ultimate or Energy. The engine has no full Aha-moment round system, so `punchlineGained` treats reaching 100 shared Punchline as an Aha moment: she spends 100, gains 1 Fan stack, applies a temporary Fan Growth damage status, and calls `useSparxieTopTraffic`. The loop is capped at 5 Aha casts per event.
- Traffic starts at 0/40/140 for 1/2/3 stars. `sparxieTrafficLevel` returns 0/1/2/3 at 30/90/180 Traffic. Top Traffic is cumulative: white makes 6 random hits at 80/90/120% ATK; blue adds an all-enemy hit at 120/135/180%; gold adds 6 random hits at 80/90/120%; prism adds an all-enemy hit at 240/270/360%. Damage is multiplied by the existing Elation helper (`1 + getElation`).
- After the attack, if no crystal has been opened this battle, a 4%/4%/20% star-scaled roll opens one battle-level crystal, adding 1/2/8/40 Traffic according to the current level. The source's run-wide crystal-mine system is replaced by this battle-level approximation.
- Fan stacks start at 20 and cap at 50. This template adds 1 Fan stack per Aha moment instead of the source's SP-consumption tracking; the Fan status gives +3% DMG per stack only during that Top Traffic cast and is removed afterward.
- The source's Aha stat-copy (`Fool's Laughter`) and full Aha-moment schedule are not modelled. Top Traffic damage is normal `hitEnemy` damage using Fire element and the Elation multiplier; it is not tagged as Elation damage in logs. The source's SP-consumption Fan stacking and run crystal progression are approximations.

### New Bud, Netherwing and Castorice

- Castorice is an on-field Remembrance DPS whose Ultimate uses a `castoriceNewBud` resource (`resourceCost` 150000) rather than Energy. `maxEnergy` is 1 only to satisfy validation; no action grants Energy. `damagePlayer` now emits `playerDamaged` with `hpLost` (before minus after HP), which Castorice uses to fill New Bud.
- `addCastoriceNewBud` multiplies `hpLost` by 100 (engine HP values are much smaller than HSR's New Bud scale) and by a target-count multiplier: 200%/120%/70%/30% for <=4/5/6/7 living players plus living summons. New Bud is capped at 150000 and cannot be gained while Netherwing is present. Ultimate is available at full New Bud and spends it through `spendUltimate`.
- `applyCastoriceDamageBoost` adds a 3-turn `castorice_dmg` stack to Castorice and Netherwing: +17%/26%/35% per stack by star, max 3 stacks. Ally HP loss triggers it and, when Netherwing is present, heals Netherwing by the HP lost. Netherwing kills restore 15000 HP.
- Basic deals 50% of Castorice Max HP converted to an ATK multiplier. Base Skill (no Netherwing) consumes 30% of all players' current HP (minimum 1), deals 60%/75%/108% Max HP to the main target and 40%/50%/72% to the first adjacent enemy. Enhanced Skill (Netherwing present) consumes 50% current HP and deals two components, 35%/52.5%/105% and 52.5%/78.7%/157.5% Max HP, to all enemies. Both Skill variants add New Bud (base only, because Netherwing blocks it), add damage stacks and heal Netherwing.
- `summonNetherwing` creates a memosprite with 150000 Max HP, 165 SPD, 3 turns and 50% current HP, uses Castorice Max HP as its ATK, applies `castorice_territory` (+10%/15%/20% DMG taken approximation) and copies current damage stacks. Its `summonTurn` uses Breath Scorches the Shadow (25% Max HP cost, 12% Castorice Max HP to all enemies). When turns run out, HP drops low before a Breath, or the dragon is removed, `removeNetherwing` casts Wail, Death's Herald (6 random hits at 40% Max HP and heals all allies 6% Max HP + 800) and clears the territory. Enemy damage that destroys Netherwing does not run Wail.
- The zero-sum page is under construction; HSR-base Basic, base Skill, Ultimate, Netherwing and its skills are flagged placeholders. New Bud ×100 scaling, damage-stack per-HP-loss triggers, and the target-count multiplier are approximations. Soul Shards, overheal conversion, Breath repeat multipliers, and the source's exact Territory RES reduction are not modelled. HSR-base 90/180 etc. triggers for recasting Breath are not modelled; one Breath per Netherwing turn. The source's ally-HP-to-Netherwing HP conversion is implemented as healing.

### Mem, Charge and Remembrance Trailblazer

- Remembrance Trailblazer is an on-field summoner. The zero-sum page lists only Mem's Baddies! Trouble! and the Strongest Cheer memosprite Talent; HSR-base Basic/Skill/Ultimate/Talent and Mem's Support are flagged placeholders. Mem is absent at battle start. `summonTrailMem` creates Mem through `summonCompanion` with 80% of Trailblazer's Max HP + 640, 130 SPD (`summonFixedSpd`), and ATK inherited 1:1 from Trailblazer.
- Basic `Leave It to Me!` is a custom `trailBasic`: 100% ATK, +1 SP, +10% Charge. Skill `I Choose You!` summons Mem, or heals 60% of Mem's Max HP and grants 10% Charge if present. Ultimate `Together, Mem!` summons Mem, grants 40% Charge, and has Mem deal 240% of its ATK to all enemies (160 Energy, 5 regained).
- `trailMemCharge` is 0-100. `addTrailMemCharge` stores and syncs charge; at 100 it sets Mem's `trailSupportReady` and grants Mem an extra turn. Off-field allies' `energyGained` accumulates charge at 1% per 20/20/10 Energy by star. HSR-base all-allies Energy charging and the initial summon charge are not modelled.
- At full Charge, `useTrailMemTurn` calls `useTrailMemSupport` (Lemme! Help You!): the highest-ATK front-line player gets `mem_support` for 3 turns, acts immediately through `grantExtraTurn`, Charge resets, and Mem gets an extra turn. The next Mem turn uses Baddies! Trouble!: 4 random-target hits at 300%/360%/540% Mem ATK, 50%/65%/75% chance to repeat up to 5 times (each repeat restores 5 Energy), then an all-enemy hit at 450%/540%/810% and DEF -25%/35%/50% for 2 turns.
- Mem's Support is a 30% True DMG add-on on the holder's attacks, applied in the Trailblazer's `afterHit` hook as direct unmitigated damage and recorded as `true`. It is not applied to DoTs. True damage can defeat enemies and emits `unitDefeated`. The holder is the highest-ATK front-line player, not a manual choice.
- Mem's `characterId` is `mem`. Mem's Charge is displayed on the Trailblazer; `trailSupportReady` and `trailMemCharge` are not separately shown. HSR-base Mem's Support target-energy scaling (30-50%) is not modelled; 30% is used.

### Inspiration, Interpretation and The Herta

- The Herta is an on-field Erudition DPS. The zero-sum page lists only the Puppet Battle Talent; HSR-base Basic, Skill, Ultimate and Interpretation Talent are flagged placeholders. `theHertaInspiration` starts at 0, caps at 4, and is granted by the Ultimate. `useTheHertaUltimate` applies the ATK buff before its 200% all-target damage, grants 1 Inspiration, calls `grantExtraTurn`, and regains 5 Energy. The ATK buff is a 3-turn `theherta_atk` status (40/60/80% by star).
- `useTheHertaSkill` chooses Hear Me Out when Inspiration is 0 and A Bold Idea when positive. Hear Me Out hits the main target 3 times at 70%, the first other enemy twice at 70%, then all enemies at 40%. A Bold Idea consumes 1 Inspiration, uses 80%, adds +8% per Interpretation stack to the main target and +4% to others (doubled when 2+ Erudition players exist), resets the main target's `theherta_interpretation` stacks to 1, and calls `triggerHertaPuppets`.
- Interpretation is a 42-stack status. `battleStart` applies 1 stack to each enemy; `afterHit` applies 1 stack to each target once per action for any player/summon attack. A Bold Idea's bonus is computed from the main target's stacks before the hits. All hits in the Skill, including the final all-target hit, use the main/other bonus appropriate to their target.
- `triggerHertaPuppets` creates 1/3/5 puppets by star, each hitting every living enemy at 50%/60%/100% ATK per repeat, with 2 repeats plus 1 repeat per Herta star on the squad (user correction: 1/3/5 AoE puppets, not the wiki's 1/2/5). Puppet hits are direct `hitEnemy` calls, not queued follow-ups. The HSR Ultimate's Interpretation rearrangement, the wave-start 25 stacks, stack transfer on defeat, the 2-Erudition extra stack application, the Ultimate's energy trace and the ATK trace are not modelled.
- The Ultimate's immediate action uses `grantExtraTurn`: if The Herta is currently the waiting player, this queues an extra turn instead of interrupting the current turn; otherwise it sets the extra-turn priority.

### Deep Sea Echo, Hysilens and DoT detonation

- Hysilens is an on-field DoT DPS using the HSR base kit plus the zero-sum Deep Sea Echo modifier. Basic is 100% ATK; Skill deals 140% ATK to all enemies and applies `hysilens_vulnerable` (+20% DMG taken, 3 turns). Energy is 110 with 55 start, 20 Basic, 30 Skill and 5 Ultimate regain.
- HSR base Talent `Sirenic Serenade`: any player or summon attack applies one of Wind Shear/Bleed/Burn/Shock to the hit target, once per action per target, prioritizing types the target does not already have. Wind Shear/Burn/Shock are 25% ATK DoTs for 2 turns; Bleed is 20% target Max HP (capped at 25% Hysilens ATK) for 2 turns. `applyHysilensBaseDot` builds these as normal `target.dots` entries.
- HSR base Ultimate: 110 Energy, 200% ATK to all enemies, ATK -15%/DEF -25% for 3 turns, detonates every current DoT on each enemy at 150% of its original damage, restores 1 Skill Point and opens the 3-turn `hysilens_zone`. The Zone has a separate 80% ATK Physical DoT trigger, max 8 per Ultimate. It can trigger once per action/target after an ally attack and at an enemy's turn start; `hysilensZoneTriggers` tracks the cap. The source's full per-DoT-instance trigger rule is approximated by these throttled triggers.
- Deep Sea Echo modifier: `afterHit` applies one Echo DoT after each Hysilens attack action per target (60/100/200% ATK, 2-turn placeholder) and throttles later hits. When any attack hits a target with Echo, `detonateHysilensEchoes` sums all Echo stacks, deals 40% of their total to the target and first other living enemy, and selects one other random non-Echo DoT to deal 80%/120%/240% of its original damage. It is throttled once per action per target; the adjacent target is the first other living enemy.
- Hysilens's own attacks detonate existing Echo before applying the new stack and mark the action so later hits do not detonate the new Echo. The other-DoT detonation requires a non-Echo DoT; HSR base DoTs and Echoes can coexist. `useHysilensUltimate` resets the Zone trigger counter on each Ultimate and uses `dealDirectDamage` for detonation/Zone damage so direct kills still emit `unitDefeated`.

### Night, Memory and Evernight

- Evernight is passive in both positions, with no Basic, Skill, Ultimate or Energy. On-field has only the team CRIT DMG/Lucky Strike DMG buff. Off-field summons the memosprite Night through `summonCompanion`, sets Night's `base.atk` to its Max HP for Max-HP-based damage, gives both Evernight and Night +35% CRIT Rate and 1% HP, and applies `evernight_dream` to players and summons. The buff counts living players plus living summons at battle start; it is static afterward.
- Night has 50% of Evernight's Max HP and 200%/250%/300% SPD through `summonSpdPctByStar`. Its custom `summonTurn` path uses `useEvernightNightTurn`: normal skill deals 100%/125%/180% of Night's Max HP plus one 20%/25%/36% hit per 4 Memory, then heals Evernight and Night for 50% of their own Max HP and grants 8 Memory. `useEvernightUltimate` consumes all Memory, deals 24%/30%/43.2% per Memory to the first target and 12%/15%/21.6% to other enemies, sets both HP to 1, and applies permanent Darkest Night: enemies take +30%/35%/40% DMG and Evernight/Night deal +60%/80%/100% DMG.
- `addEvernightMemory` grants Night an extra turn and sets `evernightUltReady` at 16 Memory. The extra turn triggers the ultimate; the normal turn-end heal/Memory gain is not run after that ultimate. The enemy Darkest Night status is applied only to enemies alive at ultimate resolution.
- Other characters' memosprites acting grant 2 Memory and heal both 5% via `turnEnd`; front-line damage grants 2 Memory and heals both 5% via `playerDamaged`, throttled once per action. HP-consumption triggers are not modelled. Evernight's off-field team buff and target count are snapshotted; Darkest Night does not attach to enemies spawned later.
- `applyTeamBuff` counts living players plus living summons, not `getLiving("summon")` (which returns enemies in this engine). On-field team buff counts players; off-field counts players plus Night.

### Standoff, Advantage Pockets and Boothill

- Boothill is an on-field Break DPS. The zero-sum page lists an enhanced Basic and two Talents, but references Standoff and an Ultimate; an HSR-base normal Basic, Skill and Ultimate are added as flagged remake placeholders. `getAvailableActions` hides the Standoff-enhanced Basic name until Standoff is active; the normal Basic is available outside Standoff and gains 1 SP. While Standoff is active, `standoffLocksSkill` makes the Skill unavailable.
- `useBoothillSkill` enters Standoff with one target for 2 turns, applies `boothill_standoff` with +30% DMG taken, sets `boothillStandoffUid`/`boothillStandoffTurns`, and does not regenerate Energy. The duration decrements at `turnStart` for Boothill. Taunt and the 15% reciprocal Boothill damage-taken effect are not modelled.
- `useBoothillBasic` uses the normal 110% placeholder outside Standoff. Inside Standoff it applies `weakness_physical` for 2 turns, deals 264% ATK plus 2/3/5 extra hits at 60%/75%/100% to random unhit enemies, and does not recover SP. Enhanced toughness is 30 × (1 + 50% per Advantage Pocket). Breaking or defeating the Standoff target grants 1 Pocket (max 3) and clears Standoff via `afterBreak`/`unitDefeated`.
- `applyBoothillBreakDamage` runs when the enhanced Basic leaves the Standoff target broken: every living broken enemy takes 61%/105%/148% of Boothill's Physical Break damage by Pocket stack. The base uses the engine's 10% Max-HP break formula plus Break Effect; the source's 16× base-toughness cap is not modelled. Fatal/other afterBreak hooks can also fire on the break itself.
- `useBoothillUltimate` applies Physical Weakness for 2 turns, deals 400% ATK, delays the target by 40% (adds 40% of base AV) and reduces toughness by 30 + 20/40/60. Energy is 115 with 55 start and 5 regain; these HSR-base numbers and the normal Basic/Skill/Ultimate are remake placeholders. The Ultimate auto-targets the Standoff target, then the first living enemy.

### Concerto countdowns, Robin and bond doubling

- Robin is an off-field skill-only support with no Basic, Ultimate or Energy. Her `robinConcerto` action is implemented through the skill pipeline. Battle start applies `robin_aria` to all players (+30/45/60% DMG, doubled for players sharing a bond name with Robin); the aura persists. `startRobinConcerto` sets `robinConcerto`, marks Robin `passive`, applies the team `atkFlat` buff (16/20/26% of Robin's ATK + 150/200/250, doubled for shared-bond allies), creates or resets a 200-SPD `countdown` unit, and grants immediate extra turns to living front-line allies. `endRobinConcerto` clears `robinConcerto`, removes the team ATK status and countdown, clears `passive`, sets `av=0` and grants Robin an extra turn.
- `countdownTurn` handles `robinConcerto` by removing the countdown and calling `endRobinConcerto`. Robin's off-field turn re-enters Concerto; the loop therefore alternates Concerto and countdown. The engine's `passive` flag is the source of truth for Robin not taking turns while in Concerto.
- `afterHit` triggers `robinBeatHits` for any player attack by another unit while Concerto is active, throttled once per `actionCount`. It deals 2 random-target Physical hits at 120/150/216% ATK with temporary 100% CRIT Rate and 150/200/250% CRIT DMG, then restores Robin's stats. The hits are not tagged as follow-up damage in this engine and are not emitted as `afterFollowUp`; fixed crit stats can be modified by existing buffs/statuses.
- `sharesBond` compares bond names for the doubling. It is used for both Aria and Concerto's ATK buff; any shared bond name counts, not only a specific faction. Immediate action advance is implemented through extra-turn priority; if a front-line ally was already waiting, `grantExtraTurn` adds an extra turn instead of moving the current one.
- The source's battle-start Aria is a passive hook, not an action; the Concerto action is stored as a skill because no Energy/Ultimate resource is present on the zero-sum page. Control immunity, action-value changes from the 200-SPD countdown beyond its unit AV, and exact follow-up tagging are not modelled.

### Silver Wolf's Weakness implant, Defects and Fatal Defect

- Silver Wolf is a 4-cost both-position skill-only debuffer with no Basic, Ultimate or Energy. The front and off-field kits use `silverWolfSkill`: front adds a Weakness to all enemies; off-field adds it to the selected enemy, while both deal all-target damage. The Weakness element is the first squad member's element and replaces Silver Wolf's previous `silverwolf_weakness` on that target.
- The Skill also applies an all-type RES approximation as `dmgTakenPct` (12.3/16.5/27.5% front, 13/18/30% off, 2 turns), plus a 20% elemental RES approximation if the added Weakness was new. Weakness and RES chances are deterministic. Each hit enemy gets one random `silverwolf_defect_*` for 3 turns: ATK -10/12/15%, DEF -8/10/12% or SPD -6/7/8%. Enemy `getAtk`/`getSpd` now read status `atkPct`/`spdPct`; DEF defects use `defReduction`.
- Fatal Defect is dynamic: `calculateDamage` counts active `silverwolf_defect_*` statuses on the target and adds `(3/6/9% + 1/2/3% × Synchronized Frequency) × count` to DMG Taken. Synchronized Frequency is approximated as the number of Quantum Resonance bond members. Removing Defects automatically removes their Fatal contribution.
- `battleStart` applies `silverwolf_global_def` (DEF -30/40/60%) to every enemy for both positions. The off-field group also transfers Weakness on enemy defeat via `unitDefeated`; the implementation prioritizes bosses. The full off-field Defect/transfer/global-DEF package is applied in both positions because the front group only lists the Fatal Defect talent. The Expert Advisor slot is not modelled.
- Weakness base chances of 110%/120% are treated as guaranteed because the engine has no Effect RES. The corresponding elemental RES reduction is approximated as all-damage taken; there is no per-element resistance stat.

### Damage sharing, Flips and Fu Xuan

- `damagePlayer` accepts an internal `skipShare` flag. A living player with `talent.damageShareReductionByStar` splits front-line damage: the total is reduced by 10/15/20%, divided equally among living front-line allies, then each share is processed through the normal per-target shield/reduction path. `fuxuanShareActive` suppresses the low-HP Flip hook during those recursive shares, and `checkFuxuanLowHp` runs once afterward. Lethal protection is checked per share; because the heal is deferred, all shares in one attack can use the available Flips.
- Fu Xuan is a passive off-field support with no Basic, Skill, Ultimate or Energy. Great Divination Array applies `fuxuan_array` (team `luckyDmg`) at battle start: 18/24/30% + 6/8/10% × Synchronized Frequency. Synchronized Frequency is approximated as the number of squad members with the Quantum Resonance bond. The bond's own enemy-damage-taken effect is not modelled.
- Flip state starts at 0 and caps at 3. `unitDefeated` grants 1 per 5/3/1 enemy defeats by star; boss phase changes are not modelled. While any living player has `fuxuanFlips > 0`, `hasFuxuanFlips` causes a lethal hit to leave the player at 1 HP instead of the normal 30% revive. When any front-line ally falls below 30% HP, `checkFuxuanLowHp` consumes exactly one Flip, heals all front-line allies for 60/80/100% of their missing HP, and logs the consume. The low-HP heal is not triggered per share.
- The equal split and the post-split per-target reductions are approximations. A shared attack that damages several allies still has one deferred low-HP check. Players retain the normal revive path when no Flip is available.

### Gepard, shield-gated ATK and reaction-only passives

- Gepard is a passive on-field tank with no Basic, Skill or Ultimate. The validator now permits a passive kit with no Ultimate when it also has no Basic or Skill; `getAvailableActions` returns [] for it and it never enters the turn order. `getState().units[].passive` and the unit card expose this state.
- At battle start, Gepard grants every front-line ally `DEF × 40/60/80% + 200/300/400` shield. Only battle start is implemented; the zero-sum wave-start/boss-phase trigger and 3-turn expiry are not modelled.
- `playerDamaged` grants 1 Charge per enemy attack action (throttled by `actionCount`). At 4 Charge, `useGepardCounter` sums all player shields and deals `600/960/1800% DEF + 200/250/300% of total shields` to all enemies, then resets Charge. The counter converts this base into an ATK multiplier internally so the normal damage pipeline applies.
- `Proud Bearing` is dynamic: `getAtk` checks for a living player with a `shieldOverHpAtkPctByStar` talent and adds +40/80/120% ATK whenever that player's shield exceeds Max HP.
- The counter's trigger is immediate inside the damage event, so an AoE enemy action that damages several players still counts once; if the counter kills the attacker mid-action, the current enemy action's remaining hits may still resolve. No Basic/Ultimate/Energy is present.

### Freeze and Yanqing

- `enemyTurn` checks `frozen` before the Broken check. A Frozen enemy logs that it loses its turn, removes the status and returns without attacking. The status is a normal `debuff`, so it is counted by debuff-based effects.
- `useYanqingSkill` deals star-scaled Ice damage, restores 30 Energy, and applies `frozen` for 1 turn. The zero-sum 120% base chance is treated as guaranteed because the engine has no Effect RES. Frozen has no damage-over-time component in this remake.
- Yanqing is a 4-cost off-field skill-only kit with an Ultimate and no Basic. At battle start he applies `yanqing_soulsteel` (+80% CRIT Rate and +80/100/120% CRIT DMG). `statusApplied`/`dotApplied` watch for debuffs applied by other squad members and restore 15 Energy once per action; his own debuffs are excluded. The 140/70 Energy is HSR base because the zero-sum page does not show it. At full Energy his off-field turn auto-casts the all-target 1600/2000/2880% Ultimate instead of the Skill; it is not immediate during another unit's action.

### Luocha's Cycle of Life and First Aid

- Luocha is a 4-cost off-field skill-only healer (no Basic, Ultimate or Energy). `pickLowestHpFrontlinePlayer` chooses the lowest current HP% front-line ally; `luochaHeal` heals 64/96/128% ATK + 400/600/800, cleanses 1 debuff, and increments `unit.luochaFirstAid` up to 4.
- At battle start, Luocha applies `luocha_field` (team DMG +30/60/120%) to every living player and sets First Aid to 0. `afterHit` is throttled once per action; when a front-line player attacks an enemy, it heals the attacker for 32/48/64% ATK + 400/600/800 and other front-line allies for 16/24/32% ATK + 200/300/400.
- `playerDamaged` consumes 1 First Aid when a living front-line ally is at 50% HP or less, immediately heals them with the Skill values and cleanses 1 debuff. The low-HP heal does not gain a new stack. The first-aid count is exposed as `getState().units[].luochaFirstAid` and in the unit resource line.
- The "field" is implemented as a team status plus the `afterHit` heal rather than a literal Zone object. The team DMG status persists even if Luocha is defeated, while the attack heal hook requires her to be alive; this is a flagged approximation. The zero-sum page is under construction and has no Basic/Ultimate.

### Coreflame and Phainon's transformation

- Phainon's zero-sum page is 施工中 and lists only the Talent. The template uses HSR-base Basic (50% single), Skill (150% main/60% adjacent), Coreflame 12, Skill +2 Coreflame, the 12-Coreflame Ultimate, 8 extra turns and +3 Coreflame after transformation. Coreflame starts at 4 (zero-sum). `ultimate.resource: "coreflame"` (max 12) replaces the Energy bar.
- `phainonUltimate` consumes 12 Coreflame, sets `phainonTransformed`, applies `phainon_transformed` ("Khaslana"), adds 8 `extraTurns`, sets `extraTurnActive` and `av = 0`, and emits `afterUltimate`. The action after the Ultimate consumes one of those 8 via the engine's extra-turn loop; the remaining 7 are extra turns. At `turnEnd`, when `extraTurns <= 0`, the transformation ends, the status is removed and `resources.coreflame` gains 3 (capped 12). Skill grants +2 Coreflame only while not transformed.
- Not implemented from the zero-sum Talent: the 40/80/120% per-star front-line-strength scaling and the extra-turn speed scaling based on Phainon's speed increase. Not implemented from HSR: other teammates leaving/being unable to act, all-enemy Physical Weakness, the 60% base-speed extra-turn lock and the final hit. `extraTurns` is not in public state.

### Hidden Score, Punchline events and Silver Wolf LV.999

- `gainPunchline` now emits `punchlineGained` with the gained amount. Silver Wolf LV.999 listens and raises `unit.resources.hiddenScore` 1:1 with Punchline gained, capped at 300; battle start gives 20/40/60 by star. `hiddenScore` is exposed in state and as the unit resource text.
- At 180+ Hidden Score, the template applies `sw999_high_score` (+40% DMG). The zero-sum page conditions this on transformation, but transformation is not implemented, so this is an always-on 180-point proxy. The zero-sum "max tier +1" is not modelled beyond the 300 cap.
- Basic (100% Imaginary single, +10 Punchline) and Skill (160% Atk Imaginary AoE, 1 SP, +5 Punchline) are HSR-base placeholders. The Elation Skill, transformation, Ultimate and Aha stat-copy (Basic 60/70/80% and Elation Skill 100%) are not implemented. Headliner (头号玩家) was added to `independentBonds`; its effect is not implemented.

### 云火昭, Fugue's Toughness rule and team superbreak

- `applyToughnessDamage` now emits `toughnessReduced` with the real base/cloud reduction. Enemy units have a second `cloudToughness` bar (initialized at 50% of max Toughness by Fugue's `battleStart`) that is untouched until the base bar breaks, then can be reduced. When cloud reaches 0, `applyCloudBreakDamage` deals a second Break hit and emits `afterBreak` with `secondary:true`; the cloud bar is not a status and is shown in the enemy resource text/state.
- While a living Fugue is present, `applyToughnessDamage` halves non-weakness Toughness reduction for team attacks (50% of the normal value); matching weakness remains full. Fugue's own Ultimate is exempt. `getDistinctWeaknesses` is used for the check. This rule does not change teams without Fugue.
- Fugue's zero-sum team superbreak is 100%/160%/240% of the attack's Toughness reduction. Because the engine's superbreak is Max-HP based, the implementation adds `5% Max HP × (post-50% attack Toughness / 30) × (1 / 1.6 / 2.4)` and adds it to any native/bond superbreak amount in one event. This is an approximation of the zero-sum wording and is documented in the data note.
- Fugue is a passive unit with 65/130 Energy. Any enemy Toughness reduction charges her 5 Energy per 10 cumulative points; at full Energy she auto-casts her Ultimate. The Ultimate does 200/300/400% ATK Fire to all enemies, reduces Toughness (exempt from the 50% rule), triggers Fire Break, and its `afterUltimate` hook applies `fugue_vulnerability` (+35/45/60% DMG Taken, 2 turns). Ultimate Toughness 20 and the 65/130 Energy are HSR base because the zero-sum page does not show them.
- The zero-sum [Break] bond's cloud-ratio synchronization and break-damage stacking are not modelled.

### Cerydra, Merit/Nobility and 奇袭

- Cerydra is a skill-only both-position support with no Basic/Ultimate in the zero-sum page (HSR base omitted). Her auto-targeted `cerydraSkill` uses `pickCerydraAlly`: the current front-line Merit/Nobility holder, otherwise `pickSundayAlly`. `cerydra_merit` is unique to the latest target and grants `atkFlat` = Cerydra's ATK × 18/24/30%; changing the target removes Merit/Nobility and resets `unit.cerydraCharge` to 0.
- The Skill gives 1 Charge (+1/2/3 if the target already had Merit). `tryUpgradeCerydraTitle` applies `cerydra_title` (Nobility) at 6 Charge; it grants general `critDmg` 63/84/105% on-field or 72/96/120% off-field and `dmgPct` 9.5%/10.0% as a RES PEN approximation while Merit remains. Charge is capped at 10.
- The `allyAction` hook gains 1 Charge when a Merit holder uses Basic/Skill, upgrades at 6, and triggers 奇袭 only if the actor already had Nobility (so a newly upgraded title does not copy the same action). A Nobility holder's enemy-targeted Skill copies the Skill; a Skill Points bond original member's enemy-targeted Basic copies the Basic. The copy uses `useSkill(..., {free:true})` or `useBasic` with a `cerydraAssaultGuard`, then consumes 6 Charge and removes Nobility. The guard suppresses Cerydra's extra damage during the copy.
- Cerydra's `afterHit` deals 120/180/360% ATK Wind additional damage once per action after a Merit holder's attack. The title's Skill CRIT DMG is modelled as general CRIT DMG; RES PEN as `dmgPct`. Control-debuff cleanse on Nobility is not implemented.
- On-field Cerydra restores 1/1/2 SP at her `turnStart`; off-field Cerydra restores 1/2/4 SP in `allyAction` after acting and gets permanent `critRate +100%` and `critDmg +360/400/440%` via `battleStart`. The front group's 荣光属于凯撒 is absent from the raw page but its Merit/Charge/extra-damage effects are applied in both positions.

### Optional Basic/Ultimate and Himeko • Nova

- `getAvailableActions` now treats Basic and Ultimate as optional: it returns only the actions the kit actually has. This allows skill-only on-field units such as the Himeko • Nova template (Skill only, no Basic or Ultimate) while preserving normal kits.
- Himeko • Nova's `himekoNovaSkill` is targetless and applies `himeko_nova_team` (+100/150/200% DMG) to every living player plus `himeko_nova_self` (+100/150/200% extra) to herself for 3 turns. The zero-sum page is 施工中 and lists only Skill/Talent; the assist-use restoration, the per-turn assist restore, the Talent's off-field Assist Skill use, the Navigator bond, the Starblazer/Territory system and any Basic/Ultimate are not implemented. SP cost is 0 in this template because no Basic exists; the energy bar is hidden because no Ultimate exists.

### Topaz & Numby, battle Gold and the run-meta bridge

- Topaz & Numby is an off-field 5-cost Follow-Up unit with Skill and Talent only. `Payment Trouble?` is a custom targetless Skill (`topazSkill`) that hits all enemies for 1100/1375/5500% ATK Fire. For each living target hit, it rolls 30/50/100% to earn 1/1/5 bonus Gold, capped at 3/5/99 per battle. The roll is per target; the cap is tracked on `unit.topazGoldEarned`.
- **Meta bridge:** battle Gold is stored in `battle.bonusGold` and exposed as `battleState.bonusGold`. `Battle.openRun` returns that state; `runScreen.js` passes it to `run.finishBattle`, which records it on `lastBattle` and adds it to the run's Gold on victory (not on defeat). The battle Gold header now displays the starting run Gold plus this battle bonus. This is the first run-meta currency hook and the pattern for other 5-costs whose source text produces setup/currency.
- Talent `Compound Interest` applies `topaz_debt` (Debt Proof, +50% DMG taken) to all enemies at battle start. Another player action advances Topaz by 8/8/50% (`advanceUnit`), and a follow-up attack by another player/summon advances her by 12/12/50%. The `allyAction` hook ignores `support` actions and Topaz herself; the `afterFollowUp` hook excludes Topaz as source.
- The source says the Skill is considered a follow-up. This remake does not tag it as one for other characters' follow-up reactions; it also does not implement the IPC or Follow-Up ATK bond effects.

### Welt, Unavoidable and the battle countdown

- Welt is an on-field 5-cost Imaginary debuff DPS. HSR-base Basic is 100% ATK; the zero-sum page lists Skill, Ultimate and Talent. Skill (`weltSkill`) performs the main hit, 4 random extra hits and 1 extra hit per enemy with Unavoidable; each hit has a 72% base chance to apply `welt_slow` (-10% SPD, 2 turns). Hit damage is 210%/262%/1050% ATK.
- Ultimate (`weltUltimate`) hits all enemies for 450%/562%/2250% ATK, applies 3 `welt_unavoidable` stacks, extends `battle.turnLimitAV` by 20/20/100 AV (per-battle cap 100/100/999 via `weltCountdownExtended`), applies `welt_imprison`, delays those enemies by 38%, and applies `welt_weightless` for 2 turns. `useWeltUltimate` calls `extendTurnLimit`.
- The **countdown meta** is live: `battle.turnLimitAV` changes the progress bar, the battle timer and the run's `turnLimit` result. It is not a private combat counter; it is the same value the run uses to evaluate the battle.
- `welt_imprison` makes the enemy lose its next turn in `enemyTurn` (checked next to Frozen), is removed when the turn is skipped, and applies -10% SPD. `welt_weightless` causes player/summon hits to delay the target by 4% of base AV, max 8 triggers per enemy turn; `weltWeightlessCount` resets at enemy turn start.
- Talent `Unavoidable`: when a squad action applies a debuff, once per action/target, Welt deals 150%/187%/750% ATK additional Imaginary DMG and applies 1 Unavoidable stack (max 5). `statusApplied` drives this and marks `weltTalentAction` before its recursive application. Each stack gives -4%/5%/6% SPD, +4%/6%/8% DMG taken and +4%/6%/8% DMG taken from Welt; `calculateDamage` adds the Welt-specific part. The additional hit is not tagged as a follow-up; DoT-only applications are not counted, and Express Cohort/Galactic Voyager/Debuff bond effects are not modelled.

### Archer, Circuit Connection and Magician equipment

- Archer is an on-field 5-cost Quantum DPS. The zero-sum page lists Skill and Ultimate; HSR-base Basic 100% and the Charge Talent are included because the Charge loop otherwise has no consumer. Skill costs 2 SP, enters `archerCircuitActive`, and deals 315%/393%/1575% ATK. While the state is active, each Skill adds a 90% Skill-DMG stack (max 2), `performAction` treats the turn as continuing, and the 5th/5th/10th Skill consumes all remaining SP for +210%/262%/420% per SP before exiting. SP is the actual team pool; the skill sets an `archerSkill` branch and the dynamic `turnContinues` check.
- Ultimate costs 220 Energy and deals 900%/1125%/4500% ATK to its target plus 450%/562%/2250% to other enemies. It gains 2 Charge, max 4. HSR-base Talent: when another ally attacks, Archer consumes 1 Charge, follows up for 200% ATK and restores 1 SP, once per originating attack. The `allyAction` hook handles normal/skill/ultimate attacks; `afterFollowUp` handles follow-up attacks.
- **Magician unique bond:** whenever Archer attacks, `gainArcherMagicianCharge` adds 1 Magician Charge. At 6 Charges it consumes them and grants temporary equipment to 3 random squad characters. Equipment is role-matched to a basic gear effect (on-field/off-field DMG, SPD or Lucky Strike) and becomes a battle-only status; 3-star Archer grants the privileged, doubled version. `Magician` is now an independent bond in the dataset.
- **Meta status:** the temporary equipment is battle-only, not a run equipment item. **Holy Grail Wish is implemented as a run phase:** when the Holy Grail of Destiny bond levels up, `Run.getState` syncs `grailBondLevel`, opens a `grail` phase with two random missions, and `chooseGrailWish` starts one. Missions include `win_battles`, `no_defeat_wins`, `gilgamesh2_wins` and an Archer-recruitment mission; `finishBattle` calls `progressGrailMission` on victory, awarding Gold or Archer. The full Fate mission list, Avalon/Ea/Jewel Sword equipment, Emblems and Skill Points bond effects are not modelled.

### Black Swan, Arcana and the Divination Room

- Black Swan is an off-field 5-cost DoT DPS with Skill, Ultimate, Talent and an HSR-base Basic. Skill hits the target and the first other enemy for 300%/375%/1500% ATK and applies `blackswan_def` (-20%/30%/40% DEF, 3 turns). Ultimate costs 120 Energy, applies `blackswan_revealed` (+25%/35%/50% DMG taken, 2 turns) to all enemies and then deals 500%/625%/2500% ATK to all enemies; applying Revealed before damage lets the Ultimate's own hits receive the extra Arcana stack. Talent gives all players `blackswan_team` (+72%/90%/120% DMG).
- Arcana is a real status (`blackswan_arcana`, max 50 or 99 with Deep Arcana). At enemy turn start, `tickBlackSwanArcana` deals 300%/375%/1500% ATK Wind damage plus 20%/25%/100% per stack, hits the first other enemy for the base multiplier, restores 0.5 Energy per stack, and halves stacks after damage. Revealed prevents halving. `applyBlackSwanArcana` adds +1 stack when the target is Revealed. The engine uses direct damage to approximate the 20% DEF ignore; the source's overflow-over-cap rule is simplified to a cap.
- Talent triggers: enemies entering battle, receiving a DoT (`dotApplied`), or being hit by any squad attack (`afterHit`, once per action/target) roll 65% for +1 Arcana. The HSR-base Basic is 100% ATK.
- `enemyTurn` now stops if `turnStart` leaves the enemy dead, so Arcana can finish an enemy before it acts.
- **Divination Room meta:** first fielding Black Swan, then each two victorious battles with her deployed, opens a run-level `divination` phase with three cards. Implemented cards are Assertion (10% Max HP true damage at battle start if Black Swan is active), Deep Arcana (+49 Arcana cap and +20% per-stack multiplier), Original Arcana (7 starting stacks), Agility (+16% squad SPD), Lucky (+3% 5-cost shop odds), and Blank Card (+25% Black Swan off-field DMG). Flags flow through `battleConfig.divination`; Agility sets `runSpdBonus` and battle `getSpd`. The 3-star Revelation card and advanced/Fate card effects are not modelled.

### Jing Yuan and the Lightning-Lord summon

- Jing Yuan is an on-field 5-cost Erudition summoner. The zero-sum page lists only two Talents; HSR-base Basic (100% single), Skill (100% all, +2/2/20 segments) and Ultimate (130 Energy, 200% all, +3/3/20 segments) are added so the kit is playable.
- `battleStart` creates an untargetable spirit summon (`summonSpirit`, no HP) with `characterId: "lightningLord"`, 5 segments and 300/300/500 SPD. Each segment hits a random enemy for 175%/218%/875% ATK Lightning plus 50% to the first adjacent enemy. The summon's SPD rises by 50 per extra segment and is scaled through `setJingYuanLordHits`; reaching 15 segments sets its AV to 0 for an immediate action.
- `useJingYuanLordTurn` performs all segments, resets to 5 segments/base SPD, advances Jing Yuan by 50%/50%/80% and restores 1 SP. `addJingYuanLordHits` caps segment accumulation at 15 so the immediate action consumes the threshold. `summonTurn` routes Jing Yuan's summon to this custom turn before the generic spirit path.
- The Xianzhou and AoE ATK bond effects, control immunity, target-adjacency geometry and `Xianzhou` bond's own Lightning-Lord are not modelled. This 5-cost has no out-of-combat run meta; the Lightning-Lord is its thematic/meta identity.

### Bronya and the Belobog/Bloodflame bond forms

- Bronya is an on-field 5-cost Harmony support. HSR-base Basic is 100% ATK. Skill costs 1 SP, cleanses 1 debuff from a target, grants the target immediate action (unless self) and +57% DMG for 1 turn, then applies a form-specific effect to target and self for 2 turns. Belobog: `bronya_front` +60%/75%/100% DMG and +20%/25%/35% Lucky Strike Rate. Bloodflame: target and self consume 50% Max HP (not below 1) and gain `bronya_coop` (Coordinated Combat; combined +40%/50%/80% front strength and +20%/25%/35% DMG).
- Ultimate costs 120 Energy and applies `bronya_march` to every player for 2 turns: +49% ATK and CRIT DMG equal to 15% of Bronya's CRIT DMG + 18%. Bloodflame also adds +5%/10%/15% Max HP, approximated with a matching shield per player; Belobog applies the normal march.
- **Form meta:** `Run.bronyaForm()` compares active `Bloodflame` and `Belobog` bond levels and passes `bronyaForm` into `battleConfig`. Bloodflame wins only when its level is higher; otherwise Belobog. Battle state exposes the form and the UI shows it on Bronya.
- Memosprite targeting, exact Max HP increases, Belobog/Bloodflame bond effects, the Supreme Guardian independent bond mechanics and the source's form-selection UI are not modelled. The `Supreme Guardian` independent bond was added to the dataset for Bronya.

### Yunli and Sword Shields

- Yunli is an off-field 5-cost passive counter/survival unit with Ultimate and Talent only. She starts at 120/120 Energy and 1 Sword Shield (max 3); the auto-Ultimate casts at full Energy. `useYunliUltimate` deals 480%/600%/2400% ATK to a target, 240%/300%/1200% to the first adjacent enemy and 6 random hits of 200%/250%/1000%, then adds 2 Sword Shields. `energyGained` auto-casts when full.
- Guard: at the top of `damagePlayer`, an enemy attack on a front-line player is negated once per enemy action if Yunli has a Sword Shield; she consumes 1, counterattacks the attacker for 320%/400%/1600% plus 160%/200%/800% adjacent, and gains enemy-attack Energy. This uses `attacker.yunliGuardAction` to enforce the "first target" once-per-attack rule.
- Energy: `afterHit` for another front/off-field player attack grants 12/12/60; `playerDamaged` from an enemy attack grants 20/20/120. The `energyGained` hook auto-casts at full.
- The 5-cost Yunli page has no equipment meta. The 2-cost 入画 equipment talent is intentionally not applied to this version; Yunli's meta identity is the Sword Shield counter/guard kit.
- Wolf Hunt/Energy bond effects and exact first-target grouping beyond the guard marker are not modelled.

### Cyrene, Golden Epic and the Paradise zone

- Cyrene is an on-field 5-cost Remembrance support. The zero-sum page lists Talent and Skill; HSR-base Basic and resource Ultimate are added. She uses `cyreneRecollection` (max 27) instead of Energy: battle start 9/9/27, Skill +3, Ultimate cost 24.
- Talent `Golden Epic`: at battle start, each of the twelve Golden Blood characters gets a `golden_epic` status with 1/2/99 stacks by Cyrene star. The per-character table is wired into the battle via `battle.goldenEpicStacks`: Castorice's HP-loss DMG uses 20/30/40 +5%n; Hysilens Echo +20%n; Trailblazer repeat chance +5%n; Anaxa skill +30%n; Phainon per-front-star strength +5%n; Cerydra extra damage +60%n; Evernight team CRIT DMG +1%n; Tribbie's Golden Epic follow-up/RES PEN; Hyacine's Golden Epic healing-tally damage and 50% clear; Dan Heng Bondmate ATK +5%n; and Aglaea per-thread damage +2%n. Cipher's recorded-damage row remains pending because her 1-cost kit is still generic.
- Skill gains 3 Remembrance and applies `cyrene_zone` (2 turns) to Cyrene. `afterHit` checks that zone and adds True DMG equal to 21%/26%/31% of every player/summon damage instance to the hit enemy. DoT/direct-damage instances are not covered.
- First Ultimate (`cyreneUltimate`) calls `activateOffFieldUltimates`: every off-field ally's energy/resource is filled to its Ultimate cost and `useUltimateFree` is invoked. The Ultimate also makes Cyrene's zone permanent (`turns: null`). Later Ultimates keep the permanent zone.
- HSR-base Demiurge summon, Cipher's recorded-damage row, Ultimate-once-per-battle restriction and the off-field-only talent wording are not fully modelled.

### Equipment hooks

`makePlayer` applies equipment stat blocks and `Battle.emit` dispatches item-specific hooks from the `EQUIPMENT_HOOKS` table. Thirty-two unique effects are wired: Weapon Master, Hard Armor, Flash Grenade, Cover Generator, Firestorm Tide, Star Chaser, Anti-Grav Boots, Electric Boots, Cold Joke Engine, Confidence Injector, Adaptive Exoskeleton, Meteor Wing, Victory Banner, Light Speed Propeller, Boiling Fist, Evolution Manual, Kinetic Sword, Berserk, Molecular Solvent, Light Shield, Electromagnetic Catapult, Step Bloom, High-frequency Chainsaw, Anti-Satellite Sniper, Ring of Life, Planetary Drill, Absolute Heat, Analgesia Chip, Charge Sail, Perpetual Engine, Decapitation and Random Dice. They use battle-start statuses, max-HP shifts, action advances, heal/shield events, boss/elite damage checks, run-node generation, after-hit hooks, turn-start hooks, SP-spent hooks, defeat counters, player-damaged triggers and Ultimate triggers. Eye for an Eye remains unmodelled; Star Cleaver and Orbital Cannon have no unique effect by source.

### Extra turns, executions and Seele

- `grantExtraTurn(unit)` sets `extraTurnActive` and `av = 0` immediately, unless the unit is the current waiting player, in which case `extraTurns` is queued for the end of the current action. `stepOnce` prioritizes units with `extraTurnActive`, and `performAction` clears the flag when an extra-turn action ends. `getState().units[].extraTurnActive` and the unit status label expose it.
- `executeEnemy(unit, target)` sets the target's HP to 0, records a damage event of kind `execute`, emits `unitDefeated`, and skips infinite-HP targets. `useSkill(unit, target, { free: true })` sets SP/Energy gain to zero while still applying the Skill's damage and self-buffs.
- Seele uses these for 再现 and 斩决. Every attack that kills grants her an extra turn and `seele_amplified` (+80% DMG, 3 turns) unless she is already in an extra turn. Her attacks check the execution threshold (9/12/15% of Max HP plus 3/4/5% per Quantum Resonance stack); Quantum Resonance stacks are currently always 0.
- After any allied attack, if the attacked enemy remains alive at 70% HP or less, Seele auto-casts her Skill for free. The engine throttles this once per `actionCount` and uses a reentrancy guard so the auto-cast cannot trigger itself.
- Seele's Skill and Ultimate `multiplierByStar` arrays include the 迸发 bonus over their base values (Skill 360% + 120/240/600%, Ultimate 720% + 240/480/1200%). Her Ultimate grants `seele_amplified` through `ultimate.selfStatus`.

### Damage events, floating numbers, and SFX

- `recordDamage(..., source)` stores `sourceUid`, `sourceCharacterId` and `sourceSide` alongside amount, element, crit, lucky and kind. Summons and puppets resolve `sourceCharacterId` to their owner; DoTs use the stored `sourceUid`.
- Damage event kinds are `hit`, `break`, `superbreak` and `dot`. Damage numbers render labels above the number: `CRIT`, `LUCKY`, `BREAK`, `SUPER BREAK` and `DOT`; CRIT and LUCKY can appear together.
- `audio.js` exposes `window.CWSfx`. It synthesizes a short oscillator plus filtered noise burst per character (unique fundamental, waveform, duration and slide) using Web Audio, with generic fallbacks for enemies and unknown sources. Audio unlocks on the first pointerdown or keydown.
- `tools/audio-test.js` enforces that every implemented character has a profile and a unique fundamental. Damage events are throttled per source (55 ms) before SFX play so AoE/multi-hit events do not stack many simultaneous voices.

### Known gaps after the v0.5 pass

- Technique abilities are not modeled: Feixiao's Stormborn, Firefly's Meteoric Incineration and Qingque's Game Solitaire have no battle-start hook in the run or combat layer.
- Topaz & Numby's Skill is not tagged as a follow-up for other characters' reactions; topaz's battle Gold is only carried into the run on victory; IPC and Follow-Up ATK bond effects are not modelled.
- Welt's Talent counts debuff status applications but not DoT-only applications; its additional damage is immediate rather than delayed until the end of an attack; Express Cohort/Galactic Voyager/Debuff bond effects and the HSR Weightless/Imprison source wording beyond the supplied values are not fully modelled.
- Archer's Holy Grail Wish is implemented as a run-level two-mission choice, but its Fate equipment/Emblem rewards and the full mission table are not modelled; Skill Points bond effects are not modelled. His HSR-base Basic and Charge Talent are flagged additions because the 5-cost page lists only Skill/Ultimate. Magician temporary equipment is a battle-only approximation using role-matched basic effects, not actual run equipment.
- Black Swan's Arcana tick uses direct damage for the 20% DEF ignore, caps overflow stacks, and does not treat Arcana as all four DoT types for bond reactions. The Revelation card, advanced Divination cards and full DoT/Planet of Festivities bond effects are not modelled.
- Jing Yuan's HSR-base Basic/Skill/Ultimate are flagged additions because the 5-cost page lists Talents only; segment accumulation is capped at 15, Xianzhou/AoE ATK bond effects are not modelled, and the Lightning-Lord uses a spirit summon rather than the source's exact summon/targeting rules.
- Bronya's form is chosen from bond levels rather than an explicit form selector; Bloodflame Max HP is approximated with shields; memosprite targeting, Belobog/Bloodflame bond effects and Supreme Guardian mechanics are not modelled.
- Yunli's 5-cost page lists only Ultimate/Talent and has no equipment meta; the 2-cost equipment talent is not applied. Wolf Hunt/Energy bond effects and exact first-target grouping are not modelled.
- Cyrene's Golden Epic is wired for eleven of the twelve table rows; Cipher's recorded-damage row is pending because her 1-cost kit is generic. Demiurge summon/Ultimate-once-per-battle, DoT True DMG, and the source's off-field-only talent wording are not modelled.
- Effect RES / Effect Hit Rate do not exist in the engine; Firefly's Effect RES +30% during Complete Combustion is not modeled.
- Exact v4.6 numbers for the following are remake placeholders: Firefly's Supernova Overload multiplier, Sparkle's refund/prize chance and prize table, Pela's DEF reduction, Aventurine's follow-up Shield ratio, Qingque's per-Skill DMG stack and Hidden Hand ATK boost, and Firefly's damage-reduction curve.
- Feixiao's "up to 700%" Ultimate is modeled as seven equal 100% ATK hits; the final-strike distribution needs verification.
- Lingsha's Fuyuan disappearance on Lingsha incapacitation is not exercised because players revive instead of staying down.
- The full Elation bond (Aha unit, random equipment, lottery and Certified Banger state) is future work; the shared Punchline pool is implemented.
- Hyacine's SPD-to-healing conversion, max-HP/Clear Skies state, Ika's own healing and All-Type RES PEN, and pinned 4.6 ability values are not modelled yet.
- Hit SFX are synthesized rather than sampled; there is no mute control yet.
- Evanescia's Aha stat copy and the full Aha Instant / Aha unit system are not modelled. Elation DMG is approximated with ATK damage plus the Elation stat, and Punchline scaling (up to +50% at 240) is a remake placeholder. Master Fox is triggered after her 240-Energy Ultimate as a simplification rather than by a separate 240-Energy accumulation check. Petal Rain is implemented as a permanent `dmgPct` stack.
- The general "all Elation characters start with 20 Certified Banger" rule found in community notes is not applied at battle start yet.
- Mortenax Blade's temporary pre-battle equipment is deferred. His Zone duration (3 turns), Balefire Bind values, Charge threshold (9) and star-scaled Zone values are remake placeholders; the 4.6 Stellaron Hunters bond interaction and the exact condition for his extra Skill are not fully pinned. His extra Skill bypasses the follow-up queue, so effects keyed to `afterFollowUp` do not see it.
- Dan Heng • Permansor Terrae's Skill auto-target rule is implemented as "highest-ATK front-line ally"; the source only says the Skill auto-selects. Shield expiry (3 turns), source-specific shield caps, and the disappearance of Souldragon when the Bondmate or Dan Heng is incapacitated are not modelled. His Souldragon follow-up hits directly instead of going through the follow-up queue.
- Ashveil's on-field Basic/Skill are inferred from the HSR base kit; his zero-sum on-field page is under construction and lists only Ultimate/Talent. Galaxy Ranger bond effects and the team follow-up CRIT DMG bonus are not modelled. The enhanced Ultimate follow-up hits directly (bypassing the follow-up queue), and Bait's DEF reduction/trigger logic is shared across both positions. The team CRIT DMG status is applied to players, not summons/memosprites.
- Gilgamesh's Saber co-op follow-up, the Interest-enhanced skill-only state, initial auto Basic, Energy-bond rules and any on/off equipment-amplification differences are not modelled. His team aura and equipment-scaled Lucky Strike DMG are snapshotted at battle start, and the team aura is applied to players only.
- Seele's Quantum Resonance stacks are not implemented, so the 斩决 threshold uses zero Resonance. Her auto-Skill is throttled to once per action as a stand-in for the source's "once per turn". The zero-sum page omits Basic/Ultimate; Basic 100% and the 4.2-enhanced 720% Ultimate base are taken from the HSR kit. Extra-turn ordering is prioritized, but the engine does not yet model normal HSR action-value interplay around extra turns.
- Natasha's zero-sum page lists only Ultimate (no Basic/Skill); her passive implementation never acts. The 15(+5) Energy wording is implemented as base 15, the 1-3 Gift roll is shared across targets, and Gift's on-action heal fires at turn start. Passive units do not tick their own statuses because they never take turns; a passive on-field Natasha can still be targeted and healed by her own Ultimate.
- Jingliu's zero-sum page is marked 施工中; only the off-field kit is implemented, and the on-field 入画奇航 data was ignored. Basic is omitted because zero-sum lists none. The low-HP Ultimate checks at turn start and after ally actions (including her own Skill) rather than immediately on HP loss. Bloodflame member counting uses the bond name because the bond itself is not yet implemented; the Bloodflame bond's own effects are not modelled. Max-HP damage is converted to an ATK multiplier for the shared damage formula.
- Himeko is an Expert Advisor in the wiki; the advisor slot is not yet part of the run. She is skill-only and has no Energy bar. Follow-up attacks do not trigger another Himeko follow-up in the same action, and the engine's toughness system already lets every attack reduce Toughness, so the Skill's ignore-weakness clause is not distinct. Element-specific Fire Break effects are not modelled.
- Saber's zero-sum on-field section lists only the hit-count talent; Basic/Ultimate, Core Resonance stacks, CRIT DMG and overflow are reused from the off-field zero-sum group and HSR data. Max/starting Energy (360/180), Basic energy gain (20) and 10 Energy per removed Core Resonance are HSR/inferred values. The bonus hit count persists after Ultimates. The off-field Basic is used on-field as well. The on-field and off-field bonus hit caps differ per source; stack gain and CRIT DMG are shared across both positions.
- Anaxa's "bond members receive double" team DMG is approximated by any player sharing a bond name with Anaxa. Qualitative Exposure is computed dynamically rather than represented by a status; temporary Weakness statuses expire after 3 turns. The extra Skill targets the original target if alive, otherwise a random enemy, and is not counted as an additional ally action.
- Dr. Ratio's zero-sum page lists only the enhanced talent; Basic/Skill/Ultimate values, 140/70 Energy, the Ultimate's Wiseman's Folly mark and 5-Energy follow-ups are HSR base. The Step function for extra follow-ups (floor of chance/100, with a sub-100% roll) is a remake interpretation rather than confirmed 4.6 source behavior. Wiseman's Folly is marked as a non-debuff marker and targets the latest Ultimate target; old marks are cleared on a new Ultimate.
- Sunday's zero-sum on-field section omits a Skill; the off-field Skill and an HSR-base Basic are used on-field as well. The ally target is auto-selected (highest-ATK front-line non-Harmony, preferring summoners) rather than player-chosen. Energy 65/130 and the skill's 30 Energy are HSR base. Blessed/Grace are 3-turn statuses on their holders rather than decrementing on Sunday's turns; the off-field DMG buff lasts the same 3 turns. Bond-member double is approximated as any shared bond name with Sunday. The 40-Energy minimum is off-field only. Skill CRIT Rate/dispel are applied in both positions; on-field Skill SP cost is 1 and off-field is 0.
- Acheron's zero-sum page is marked 施工中 and lists only 飞雷紫 plus a trace note; Basic/Skill/Ultimate values, Slashed Dream, Crimson Knot and the 9-stack resource requirement are HSR base. Debuff-based Slashed Dream is throttled once per action and 飞雷紫 once per target per action. The HSR multi-hit Ultimate is simplified to one hit per enemy. The Abyss trace is applied as a separate 115%/160% damage scale and counts off-field Nihility allies. 飞雷紫 is a marker, not a debuff.
- Himeko • Nova is a flagged partial template. The Assist Skill system, Starblazer/Territory, the Navigator bond and the full HSR base kit are absent; only the Navigator's Banner skill buff and listed Talent text are present.
- Cerydra is a flagged partial template. Basic/Ultimate are HSR base and omitted; 奇袭's effect is inferred from the HSR base and the zero-sum Basic-trigger clause. Her target is auto-selected rather than player-chosen. RES PEN is approximated as `dmgPct`, Skill CRIT DMG as general CRIT DMG, and the control-debuff cleanse on Nobility is omitted.
- Fugue's team superbreak is Max-HP based rather than the exact HSR Toughness-reduction formula. Energy accumulates globally across enemies' Toughness reductions, not per target. The [Break] bond effects, the 5-star Eidolon effects and any zero-sum light-cone effects are not implemented.
- Silver Wolf LV.999 is a flagged partial template: Aha stat copy, Elation Skill, transformation, Ultimate, tier-cap increase and the Headliner bond effect are not implemented. The 180-point +40% DMG is a proxy applied whenever Hidden Score is 180+ because there is no transformation state.
- Phainon is a flagged partial template: Basic/Skill/Ultimate/Coreflame values are HSR base; the zero-sum page lists only the Talent. The star-based front-line strength, extra-turn speed scaling, ally removal, all-enemy Physical Weakness and final hit are not implemented. The normal action after the Ultimate is one of the 8 extra actions.
- Luocha's zero-sum page is under construction and lists only Skill/Talent. The field is not a literal Zone; attack healing is throttled once per action, and the field DMG status remains after Luocha is defeated. No Basic, Ultimate or Energy is implemented.
- Yanqing has no Basic; Max/starting Energy 140/70 are HSR base. Freeze's 120% base chance is deterministic, Frozen has no DoT, and the Ultimate is auto-cast on his off-field turn rather than immediately. The Debuff bond effects are not modelled.
- Gepard's battle-start shield is not wave- or boss-phase-triggered and does not expire after 3 turns. The counter is triggered immediately on the fourth qualifying enemy attack action rather than deferred to the end of the action. The counter uses the normal damage pipeline after converting its DEF/shield base into an ATK multiplier. No Basic/Ultimate/Energy exists.
- Fu Xuan's zero-sum page is under construction. Synchronized Frequency is approximated by the number of Quantum Resonance bond members; the team Lucky Strike DMG status is snapshotted at battle start. Damage sharing splits equally and applies target-specific reductions after the split. Boss phase changes are not modelled, and the low-HP Flip heal is deferred to once per shared damage event.
- Silver Wolf is an Expert Advisor in the zero-sum page; the advisor slot is not modelled. Her front group only lists the Fatal Defect Talent, so the full off-field Defect/global-DEF/transfer package is applied in both positions. Weakness/RES chances are deterministic, the elemental/all-type RES reductions are approximated as DMG Taken, and Synchronized Frequency is the Quantum Resonance member count.
- Robin's Concerto extra hits are throttled once per action rather than once per hit; they are not tagged as follow-up damage and fixed CRIT stats are approximate. Aria/ATK doubling uses any shared bond name. Robin is implemented with a skill action rather than an Energy Ultimate and has no energy bar.
- Boothill's normal Basic, Skill and Ultimate are HSR-base remake placeholders because the zero-sum page only lists the enhanced Basic and two Talents while referencing Standoff and an Ultimate. Taunt and Boothill's 15% reciprocal damage-taken effect are not modelled. The Five Beans Break damage uses the engine's 10% Max-HP break formula, not the source's 16× base-toughness cap.
- Evernight's team CRIT/Lucky buff snapshots the battle-start target count. Off-field Evernight and Night start at 1% HP and gain +35% CRIT Rate. Other-memosprite Memory gain is hooked at `turnEnd` rather than immediately after the skill. Front-line HP-consumption triggers are not modelled. The extra-turn ultimate does not run Night's normal turn-end heal/Memory gain. Darkest Night applies to currently living enemies only.
- Hysilens now implements the HSR base four-DoT Talent, DoT detonation and Zone alongside the zero-sum Deep Sea Echo modifier. Echo duration is a 2-turn placeholder; adjacent is the first other enemy; Zone triggers are throttled once per action/target with an 8-trigger cap, not the source's exact per-DoT-instance rule; the HSR base Ultimate is 200% ATK. Other-DoT detonation requires an existing non-Echo DoT.
- The Herta's zero-sum page lists only Puppet Battle; HSR-base Basic/Skill/Ultimate/Interpretation are placeholders. Interpretation transfer, wave-start 25 stacks, Ultimate stack rearrangement and the 2-Erudition extra stack application are not modelled. Puppet hits are direct, untagged follow-ups. The Ultimate ATK buff values 40/60/80% by star are placeholders.
- Remembrance Trailblazer's zero-sum page lists only Mem's Baddies! Trouble! and Strongest Cheer; HSR-base active pieces, Mem's Support and Mem stats are placeholders. The all-allies Energy charge rule is replaced by the zero-sum off-field 20/20/10 rule, initial summon Charge is 0, and Mem's Support True DMG is a flat 30% on attacks (no DoT, no target-energy scaling). The support target is auto-selected as the highest-ATK front-line player.
- Castorice's zero-sum page is under construction and HSR-base pieces are placeholders. New Bud uses 100× engine scaling; target-count extras are applied; Soul Shards, overheal conversion, Breath recast multipliers and the exact Territory RES reduction are not modelled. Netherwing's Wail is not triggered by enemy damage; one Breath per turn is used.
- Sparxie has no Basic/Skill/Ultimate in the zero-sum page and is passive. Aha moments are approximated by 100 shared Punchline; the run-wide crystal-mine traffic system is replaced by a battle-level crystal; Fan stacks accrue +1 per Aha instead of SP consumption; Aha stat-copy and Elation damage tagging are not modelled.
