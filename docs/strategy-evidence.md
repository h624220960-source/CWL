# Investment Strategy evidence for the 4.6 archive

This ledger separates what the supplied [research snapshot](../INIT.txt) records from details still needed to verify the historical behavior. Use the IDs in [the catalog](../data/cw-4.6.js) to look up each entry. The [gap matrix](gap-matrix.md) tracks implementation separately. A working effect can still have unresolved details.

## Season audit

The snapshot date is not reliable evidence for every row. [Source 9](../INIT.txt#L834-L838) groups two community posts under one number, including a 4.4 compilation. A shared citation cannot date a particular card.

| Finding | Evidence | Treatment |
| --- | --- | --- |
| Plot Armor belongs to the next season | [HoYoverse 4.7 update, section 7](https://www.hoyolab.com/article/47394097?lang=en-us) introduces Plot Armor and Escapade with Voyage Into the Canvas. [The 4.6 notice](https://hsr.hoyoverse.com/en-us/news/166468) identifies the previous season as Zero-Sum Game. | Exclude the Plot Armor version of It's A Wrap from the 4.6 Itinerary. This dates its effect, not necessarily the first use of the title. |
| Intern Development Plan is listed for 4.7 | [The 4.7 guide](https://www.u7buy.com/blog/hsr-currency-wars-2-0-guide/) lists this title. | Flag the version as uncertain. Its presence in 4.7 alone cannot rule out a prior version. |
| Eleven catalog titles occur in the original season | [Zero-Sum Game strategy index](https://honkai-star-rail.fandom.com/wiki/Currency_Wars:_Zero-Sum_Game/Investment_Strategy) lists Gold Investment, Silver Investment, Gold Futures, Prismatic Futures, Surplus Value, Special Ops Fund, Struggle Protocol, Scale Management, Volley of Arrows, Massive Layoffs and Empty Stock. | This is evidence of season membership. The index contains revision history and variants. It cannot independently certify the 4.6 values or final rotation. |

[Prydwen's overview](https://www.prydwen.gg/star-rail/guides/currency-wars) did not expose a versioned strategy list in the retrieved text. A Wayback availability check targeting October 15, 2026 timed out. No conclusion about the existence of a capture follows from that failure.

## Shared rules

- [Sections 5.1 and 5.2](../INIT.txt#L530-L554) describe a choice of one of three cards at designated nodes, typically the first combat node of a plane. The exact offer schedule, base appearance probabilities, repeat rules and skip behavior are absent.
- The listed difficulty increases for Silver, Gold and Prismatic are 0, 1 and 3 at A1–A6, then 0, 3 and 6 at A7+. The snapshot does not specify the conversion from difficulty to enemy stats. Silver Age, Gold Age and Rainbow Age force the corresponding rarity. The order of precedence with individual strategy effects remains unclear.
- [Section 3.7](../INIT.txt#L265-L280) describes unlocking Advisors for the shop, then buying, upgrading and equipping them with their Bonds intact. Specific Advisor effects need separate evidence. [Section 5.4](../INIT.txt#L601-L639) groups several cards in one sentence. A shared description alone cannot establish how their variants differ.
- [The snapshot's own limitations](../INIT.txt#L884-L890) include incomplete strategy values. A blank rarity in the catalog means unknown. For each unresolved entry, preserve the original card text and rarity together with any observed trigger, amount, target, duration and cap. Retain the source version when checking a translation or alternate title.

## Run conventions

These choices keep the supplied rules playable while their historical details remain unverified.

- Unknown rarity stays unrated and adds no difficulty. For Investment Level Up only, the lowest tier is the starting point for an unrated card. Upgrades stop at Prismatic and expire on selection. Only the rarity and its difficulty change. The archive gives no alternate numerical effects for these tiers.
- The immediate Gold offer overrides an Age's default rarity. Silver Age still prevents added difficulty. The existing engine converts each difficulty point into 0.1 on the enemy stat multiplier. The run's starting difficulty selects the A1–A6 or A7+ table.
- Unused strategy refreshes carry over. Gold Investment cannot offer itself. Its extra refresh arrives once, after three completed nodes. Removed cards stay out of the replacement offer when enough other effects are available.
- The two Tingyun titles share a grant, as do the two Gallagher titles. Each pair occupies one slot in the random pool. Either title can appear. Advisors use their existing base cost, position, kit and Bonds. Each unlock adds a single shop entry at that cost, even after repeated grants. Copies start at one star and merge separately from base copies. The normal one-character deployment restriction applies to both.
- Qingque receives three independent draws from the same craftable Emblem pool as Twin Stars. Duplicate Emblems are possible. Only the initial grant includes equipment. Merging returns equipment above three slots to the inventory.

## Catalog evidence

Line numbers below refer to `INIT.txt`. The final column identifies observations needed beyond the stated rule.

| Catalog ID | Lines | Recorded rule | What remains to verify |
| --- | --- | --- | --- |
| `investment_level_up` | 603 | Increase the next strategy's quality by one tier. | Whether skipping, refreshing or receiving a bonus offer consumes it, and what happens at Prismatic. |
| `its_a_wrap` | 604–605 | Prismatic. Disable Plot Armor for all protagonists and grant an equal number of swaps. | Eligible protagonists, the Plot Armor state, the unit of exchange and how swaps are redeemed. |
| `intern_development` | 606–607 | Grant an Intern Projector and strengthen 1-cost characters in both positions. | Strength amounts and the Intern Projector's own target and copy rules. Lines 740–741 describe Staff and Perfect Projectors separately. |
| `twin_stars` | 608 | Grant two random Emblems. | Eligible pool, draw weights and duplicate handling. |
| `talent_bundle` | 609–610 | The paired Bundle description mentions a guaranteed 3-cost or 4-cost unit among Gold handouts. | Confirm the base tier, amount of Gold and timing of the handout. |
| `talent_bundle_plus` | 609–610 | Shares the paired Bundle description. | Confirm the upgraded tier and any differences in Gold, timing or unit selection. |
| `gold_investment` | 611–612 | Gold. Immediately choose one of three Gold cards with three refreshes and an extra refresh after three nodes. | Which later offer receives the extra refresh, whether it repeats, and whether unused refreshes carry over. |
| `silver_investment` | 613–614 | Delayed choice of one of three. The shared text mentions Silver and a refresh restriction. | Exact delay, qualifying nodes, resulting rarity and refresh rule for this card. |
| `prismatic_futures` | 613–614 | Delayed choice of one of three. | Exact delay, resulting rarity and refresh rule for the Prismatic variant. |
| `gold_futures` | 613–614 | Delayed choice of one of three. | Exact delay, resulting rarity and refresh rule for the Gold variant. |
| `surplus_value` | 615–616 | Gain one Gold per 30 remaining AV at finalization, capped at four. | Which outcomes qualify and whether extended battle limits count. |
| `special_ops_fund` | 617 | Gain seven Gold on node entry. | Ordering relative to simultaneous entry checks and whether a repeated node counts. |
| `struggle_protocol` | 618–619 | Pay six Squad HP per EXP purchase and restore 50 HP after boss fights. | Whether the final six HP may be spent, and how losses or the final boss affect healing. |
| `scale_management` | 623 | Raise the level cap, grant a Wealth Gem and 40 Gold. | Cap increase, EXP requirements, team capacity and shop odds above the existing table. |
| `volley_of_arrows` | 624–625 | Fire Wind arrows equal to squad stars plus an offset. | Offset, eligible units, timing, target selection, damage formula and scaling. |
| `massive_layoffs` | 626–627 | Sell all on-field and prep characters for double Gold and grant free refreshes. | Off-field eligibility, handling of equipment and protected units, number of refreshes and expiration. |
| `empty_stock` | 628 | Grant basic equipment and EXP under unspecified conditions. | Trigger, frequency, equipment pool, quantities and limits. |
| `asta_hellhound` | 637 | Gold. Obtain Peppy with Gáe Bolg. | Peppy's unit definition, the item's effects and whether it can be removed. |
| `furbosin_village` | 638–639 | The paired Furbo description mentions Wolf Hunt units or Emblems. | Which units or items this card grants, counts, stars and selection method. |
| `furbo_cedures` | 638–639 | Shares the paired Furbo description. | Its distinct payout, selection method and any prerequisites. |
| `qingque_expert` | 272–275, 633–636 | Prismatic. Recruit Qingque with three random Emblems and enable future purchases. | Starting star, Emblem pool, duplicate handling and treatment of an already-owned copy. |
| `tingyun_expert` | 265–275, 633–636 | Trading Expert grants Advisor Tingyun under the general unlock rules. | Additional card-specific effect, initial star and relationship to Advisor Tingyun. |
| `gallagher_expert` | 265–275, 633–636 | Expert Drinksmith grants Advisor Gallagher under the general unlock rules. | Additional card-specific effect, initial star and relationship to Advisor Gallagher. |
| `advisor_gallagher` | 633–636 | Named Advisor grant. | Whether it is a separate card or an alternate title for Expert Drinksmith, and any distinct bonus. |
| `advisor_tingyun` | 633–636 | Named Advisor grant. | Whether it is a separate card or an alternate title for Trading Expert, and any distinct bonus. |
| `call_an_expert` | 633–636 | Gold and Prismatic variants grant Advisors. | Eligible roster, selection method, count and differences between the variants. |

### Entries with titles only

[Lines 629–632](../INIT.txt#L629-L632) list the following names without effects. Each needs the complete card description and rarity. The titles alone do not establish any trigger, target, reward or penalty.

| Catalog ID | Recorded title | Additional identity check |
| --- | --- | --- |
| `fusion_summon` | Fusion Summon | Confirm the 4.6 card. |
| `complete_disassembly` | Complete Disassembly | Confirm the 4.6 card. |
| `perfect_evolution` | Perfect Evolution | Confirm the 4.6 card. |
| `rise_above_all` | Rise Above All | Confirm the 4.6 card. |
| `dominating_stats` | Dominating Stats | Confirm the 4.6 card. |
| `endless_cycles` | Endless Cycles | Confirm the 4.6 card. |
| `precise_demolition` | Precise Demolition | Confirm the 4.6 card. |
| `taking_it_easy` | Taking It Easy I / II / III | Record each tier separately and determine whether these are upgrades or separate picks. |
| `fortunes_favor` | Fortune's Favor | Confirm the 4.6 card. |
| `divine_aid` | Divine Aid | Confirm the 4.6 card. |
| `liquidate` | Liquidate | Confirm the 4.6 card. |
| `quid_pro_quo` | Quid Pro Quo | Confirm the 4.6 card. |
| `want_it_all` | I Want It ALL | Preserve separate Silver, Gold and Prismatic text. |
| `lucky` | Lucky... | Recover the full title and distinguish it from the Revelation card. |

## Additional names in the supplied notes

[Lines 620–622](../INIT.txt#L620-L622) describe **Resolution: Planet of Entertainment**. The text mentions double damage taken, a combat-entry Gold condition written as 180–200, conversion of remaining non-boss nodes into rewards and a gain of 50 Gold. It leaves open whether the numbers mean a range or alternative thresholds, which damage is doubled, whether the current node changes, and how often the payout can occur.

[Section 5.6](../INIT.txt#L673-L697) lists community build paths. These identify candidate titles but do not give card rules or establish their presence in the archived season.

| Lines | Build | Additional names |
| --- | --- | --- |
| 675–677 | Aglaea | Loadout A, Faster-Than-Light Promotion, Small Copy, Tongue Twister, Eidolon Ascension |
| 682–684 | Phainon | Probability Event, Sufficient Principal, Procurement Specialist |
| 687–688 | Castorice | Fired Up, Storm Knight, Sufficient Principal |
| 691–693 | DoT | Sufficient Principal, Strength in Numbers, Procurement Specialist |

Gold Investment also appears in the Aglaea path. The path does not establish a one-to-one mapping between the alternative names. Section 3.7's shorter “Jade Expert: Qingque” description matches the three-Emblem grant above.
