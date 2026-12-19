# Research Sources for the 4.6 Snapshot

The 4.6 season has rotated out, so the remake needs archived pages pinned to the 4.6 window (launch 2026-09-27/28, end ~2026-11-10). This document tracks the sources that can still be queried and how to pin them. It records sources only; no value becomes `verified` until it is extracted, checked and cited in `data/cw-4.6.js`.

## Current status

- `verified` entries in the dataset: **0**. Everything is still `documented` or `placeholder`.
- Gachabase exposes versioned Currency Wars tutorial pages for `release/4.6.0`.
- Biligame's wiki has a working MediaWiki API and raw wikitext, including the mode's damage formula and star-level stat tables.
- Fandom has per-character `(Currency Wars)` pages with star tables and change history; direct fetching failed from this environment, so those pages still need a browser or another network.

## Gachabase (versioned tutorial pages)

URL shape: `.../tutorials/currency-wars/<pageId>/<slug>/release/4.6.0/<revId>?lang=en`. The page footer shows the exact revision, e.g. `v4.6.0 (REL) D16854589 | R16781679`.

| Page | 4.6 URL | What it covers |
| --- | --- | --- |
| Currency Wars index | https://hsr.gachabase.net/tutorials/currency-wars/release/4.6.0?lang=en | Index (loads via JavaScript) |
| Form Team | https://hsr.gachabase.net/tutorials/currency-wars/100011/form-team/release/4.6.0/16854589?lang=en | 8-10 member teams, positions, empowerment |
| Character: Empowerment | https://hsr.gachabase.net/tutorials/currency-wars/100023/character-empowerment/release/4.6.0?lang=en | On-Field vs Off-Field empowerment |
| Character: Star Rating | https://hsr.gachabase.net/tutorials/currency-wars/100024/character-star-rating/release/4.6.0/16688351?lang=en | 3-copy star-up, empowerment upgrades with stars |
| Character: Cost | https://hsr.gachabase.net/tutorials/currency-wars/100025/character-cost/release/4.6.0?lang=en | 1-5 cost overview |
| Bond | https://hsr.gachabase.net/tutorials/currency-wars/100028/bond/release/4.6.0?lang=en | Bond levels from matching members |
| Gold Coin | https://hsr.gachabase.net/tutorials/currency-wars/100030/gold-coin/release/4.6.0/16854589?lang=en | Base + win-streak + interest formula |
| Planes and Nodes | https://hsr.gachabase.net/tutorials/currency-wars/100036/planes-and-nodes/release/4.6.0/16707949?lang=en | Reward / Battle / Supply / Encounter / Boss |
| Squad HP | https://hsr.gachabase.net/tutorials/currency-wars/100037/squad-hp/release/4.6.0?lang=en | Start at 100, rating from remaining HP |

These pages are image-based slide tutorials. Fetching them yields the rule text but not numeric tables, so they are useful for wording and structure rather than verified values.

## Biligame MediaWiki

The wiki has a working API and revision history. Useful pages (Chinese names):

- Damage formula and star tables: https://wiki.biligame.com/sr/?curid=28351 (`货币战争/伤害乘区`)
- Overview: https://wiki.biligame.com/sr/货币战争
- Bonds: https://wiki.biligame.com/sr/羁绊一览
- Equipment: https://wiki.biligame.com/sr/装备一览
- Strategies: https://wiki.biligame.com/sr/投资策略一览
- Environments: https://wiki.biligame.com/sr/投资环境一览
- Opponents: https://wiki.biligame.com/sr/竞争对手一览
- Character pages, e.g. Mydei: https://wiki.biligame.com/sr/?curid=25472

Raw wikitext:

```text
https://wiki.biligame.com/sr/index.php?title=<urlencoded title>&action=raw
```

Revision history (returns revision ids and timestamps):

```text
https://wiki.biligame.com/sr/api.php?action=query&prop=revisions&titles=<urlencoded title>&rvlimit=30&rvprop=ids|timestamp|comment&format=json
```

What the damage-formula page currently contains:

- Separates normal multipliers from Currency Wars multipliers: damage correction, HP amplification, On/Off-Field strength, damage boost, Lucky Strike, Speed amplification, damage reduction, healing and shield strength.
- Full 1-4 star tables for characters by cost (HP amplification, On/Off-Field strength, speed amplification, healing/shield strength, role correction, eidolon correction).
- Level bonus: +200 HP / +100 ATK per population level above 3, up to +1400 / +700 at level 10.
- The damage-formula page's only revision is dated 2026-02-02, so it predates 4.6 and still needs a 4.6-window check against pages that changed during the season.

Character pages also record cost changes, e.g. Mydei moved from 2-cost to 1-cost in the 4.4 adjustments.

## Fandom

- Main page: https://honkai-star-rail.fandom.com/wiki/Currency_Wars:_Zero-Sum_Game
- Characters: https://honkai-star-rail.fandom.com/wiki/Currency_Wars:_Zero-Sum_Game/Characters
- Investment Environment: https://honkai-star-rail.fandom.com/wiki/Currency_Wars:_Zero-Sum_Game/Investment_Environment
- Per-character pages use the `Name_(Currency_Wars)` suffix and carry 1/2/3-star stat tables plus a Change History section, e.g. https://honkai-star-rail.fandom.com/wiki/Himeko_%E2%80%A2_Nova_(Currency_Wars) and https://honkai-star-rail.fandom.com/wiki/Acheron_(Currency_Wars).

Search snippets confirm the table shape: for Himeko • Nova, HP Amplification 30% / 69% / 108%, On-Field Strength 150 / 300 / 600, SPD Amplification 20% / 32% / 44%. Direct `web_fetch` of Fandom failed here (`TypeError: fetch failed`); use a browser, another network, or the MediaWiki API with revision timestamps inside the 4.6 window.

## Official HoYoverse

- Currency Wars 4.6 update notes: https://sr.mihoyo.com/news/166458 (JavaScript-rendered; title `「货币战争•零和博弈」更新说明 V4.6`, dated 2026-09-23)
- 4.6 version update notes: https://hsr.hoyoverse.com/zh-cn/news/166468

The 4.6 notes confirm the season end, double ascension-point mode and at least one bug fix (Moze with the Elation emblem). They are context, not numeric tables.

## Hyacine alternatives (4.6)

The biligame `货币战争/风堇` page is marked 施工中 (under construction), and its 零和博弈 section currently only confirms 2-cost, Front, Heal/Output, Day Demigod / Heal / Bloodflame, and the talent summary:

- https://wiki.biligame.com/sr?curid=25473

Other sources found:

- namu.wiki character page (search-indexed; direct fetch failed here): https://en.namu.wiki/w/붕괴:%20스타레일/화폐%20전쟁/제로섬%20게임/캐릭터 — its Hyacine section describes the memosprite Ika recording the squad's cumulative healing and dealing Wind damage based on it.
- Baidu Baike: https://baike.baidu.com/item/雅辛忒丝/65695681 — confirms 2-cost, Front, Heal/Output, Day Demigod / Heal / Bloodflame, and the Ika healing-record talent.
- Miyoushe general Hyacine guide: https://www.miyoushe.com/planet/article/77969262 — base-kit behavior and details, not a 4.6 Currency Wars-specific table.
- Fandom: https://honkai-star-rail.fandom.com/wiki/Hyacine_(Voyage_Into_the_Canvas) — this is the later Voyage Into the Canvas (4-cost) version, **not** 4.6 zero-sum.
- Community notes: Hyacine's damage scales from accumulated healing; SPD converts into healing, so SPD, healing and damage are linked. Ika is a memoria/memosprite with its own health, so Hyacine falls under the Remembrance-memosprite rules, not the statless-extra-action rules.

Still needed: a pinned 4.6 table for her Basic/Skill/Ultimate, memosprite HP/SPD scaling and memosprite-targeted buff interactions. A remake implementation landed on 2026-12-19 using placeholder Basic/Skill/Ultimate values and a 50%-max-HP / 80%-SPD Little Ica.

## Elation / Punchline sources

- Official V4.2 season expansion notes: https://sr.mihoyo.com/news/163610 — Elation bond, Aha on the bench, Aha Instant triggered from Aha SPD, Elation Skills triggering Aha's equipment, and Punchline.
- MEmuplay 4.2 overview: https://www.memuplay.com/blog/honkai-star-rail-currency-wars-4-2.html — Aha summons, Punchline and lottery, Evanescia's Certified Banger interaction.
- 17173 4.2 overview: https://news.17173.com/content/04212026/121733387.shtml — Aha Instant opening the lottery, random Punchline and increased Lucky Strike.
- Baidu Baike Aha Instant: https://baike.baidu.com/item/阿哈时刻/67423404 — Punchline is a shared team resource mainly gained from skills; different Elation units apply different "Certified Banger" effects.
- Fandom Bonds page: https://honkai-star-rail.fandom.com/wiki/Currency_Wars:_Zero-Sum_Game/Bonds — Elation thresholds/effects and Aha mechanics.
- Biligame character pages (e.g. https://wiki.biligame.com/sr?curid=28971 for Sparkle) show the later "Aha Instant" and "Certified Banger" interactions.

Design used in the remake: `battle.punchline` is a shared pool; Elation units are detected by the `Elation` bond tag; `gainPunchline`/`spendPunchline` reject non-Elation units; Yao Guang was the first Elation unit wired to it. The user review on 2026-12-19 deferred all four authored Elation kits (Yao Guang, Evanescia, Silver Wolf LV.999, Sparxie) to generic profiles until the Aha/Elation pass; the engine helpers remain, but no authored Elation kit is active.

## Evanescia / Elation implementation sources

Evanescia landed on 2026-12-19. Sources used:

- Fandom `Evanescia (Zero-Sum Game)`: https://honkai-star-rail.fandom.com/wiki/Evanescia_(Zero-Sum_Game) — confirms 2-cost On/Off Field, Base On/Off Field Strength 125/200/275/350, ability names such as Youth: Halcyon Evermore, Fox-Masked Banter and Petal Rain, the 240-Energy accumulation loop and 2%/20 Ultimate DMG amplification.
- Fandom `Evanescia (Currency Wars)`: https://honkai-star-rail.fandom.com/wiki/Evanescia_(Currency_Wars) — later mode page; useful for the star-scaled Elation Skill (140/175/252/392%), 5 Certified Banger gain and the 16/20/28.8/44.8% Skill Elation hit.
- nanoka.cc currency pages: https://hsr.nanoka.cc/currency/role/1505 and /150502 — star tiers, Petal Rain values, Fox-Masked Banter references and Aha stat-copy text.
- Gachabase (HSR base kit): https://hsr.gachabase.net/characters/1505/evanescia?lang=en — Ultimate 160% + random hits, Energy cost, Energy ↔ Certified Banger conversion and other base-kit details.
- Icy Veins Evanescia overview/profile: https://www.icy-veins.com/honkai-star-rail/evanescia-profile and https://www.icy-veins.com/honkai-star-rail/news/evanescia-overview-abilities-best-weapon-for-honkai-star-rail/ — Skill extra Elation hit, Ultimate Certified Banger snapshot, Elation from CRIT DMG and Elation Skill mechanics.
- MEmuplay 4.2 update: https://www.memuplay.com/blog/honkai-star-rail-currency-wars-4-2.html — off-field Certified Banger copy + Energy and ultimate DMG amplification.
- 17173 Elation bond guide: https://news.17173.com/content/04272026/141124097.shtml — Aha Instant, Elation Skills and Elation bond flow.
- 17173 Elation mechanic/build article: https://news.17173.com/content/04012026/095051478.shtml — Punchline/CRIT/Elation damage-factor terminology.

Remake placeholders: Aha stat copy, full Aha unit/Aha Instant/Aha equipment, the general 20-starting-Certified-Banger rule, ATK-based Elation damage approximation, Punchline scaling and Master Fox's trigger timing.

## Mortenax Blade sources

Mortenax Blade landed on 2026-12-19 as a 2-cost off-field Fire/Nihility unit. Temporary pre-battle equipment is deferred.

- Official 4.4 season expansion notes: https://sr.mihoyo.com/news/165186 — off-field position, pre-battle temporary advanced equipment, privilege upgrade when already equipped with 3 items, and battle-start Ultimate Zone.
- HoyoLab showcase: https://act.hoyolab.com/puzzle/hkrpg/pz_RlVztEGUpN/index.html — mentions temporary equipment, battle-start Zone, team attacks granting extra Skill, and the 2-cost/off-field claim.
- Fandom `Mortenax Blade (Currency Wars)`: https://honkai-star-rail.fandom.com/wiki/Mortenax_Blade_(Currency_Wars) — Zone team/Ultimate/self DMG star scaling (40/50/60/70%, 60/75/90/105%, 60/75/90/105%) and the 2-cost off-field classification.
- HoYoWiki (HSR base kit): https://wiki.hoyolab.com/pc/hsr/entry/5217 — Fornax Ex Corpore, Balefire Bind (20% DEF down, 30% DMG taken, 4 turns), Infinite Fury and Zone details.
- Fandom `Mortenax Blade (Voyage Into the Canvas)`: https://honkai-star-rail.fandom.com/wiki/Mortenax_Blade_(Voyage_Into_the_Canvas) — 4-cost later mode, off-field Skill acts at 160%/200%/240% SPD.
- Gachabase HSR base kit: https://hsr.gachabase.net/characters/1507/mortenax-blade — Skill/Ultimate/Talent text and energy details.
- Icy Veins / Mobalytics / BestBuild / AstraVoy guides — Skill HP cost and max-HP damage, Charge threshold 9, follow-up Skill, Zone countdown and Stellaron Hunters interaction.

Used in the remake: Zone team/Ultimate/self bonuses by star, Balefire Bind 20%/30%/4 turns, Skill 15% max HP cost and 72% max-HP AoE, Charge 9 follow-up Skill with 25 Energy. Placeholders: Zone duration 3 turns, exact 4.6 values and the 4.6 Stellaron Hunters bond interaction; temporary equipment omitted.

## Dan Heng • Permansor Terrae sources

The biligame 零和博弈 page was fetched as raw wikitext on 2026-12-19, which gives the exact 4.6 kit:

- https://wiki.biligame.com/sr/index.php?title=%E8%B4%A7%E5%B8%81%E6%88%98%E4%BA%89/%E4%B8%B9%E6%81%92%E2%80%A2%E8%85%BE%E8%8D%92&action=raw — 2-cost, off-field, Shield, Night Demigod + Shield. Skill `渊渟岳峙，地载八荒` acts at 200%/250%/300%/300% SPD, auto-selects a front-line Bondmate, grants 15%/20%/30%/40% of DHPT's ATK as flat ATK, and shields all front-line allies for 44%/66%/88%/110% ATK + 600/900/1200/1500 for 3 turns (stacks up to 300%). Talent `生生之德，品物流形` summons Souldragon at 220/280/340/400 SPD; Souldragon cleanses 1 debuff, shields the front line for 21%/31.5%/42%/52.5% ATK + 300/450/600/750, and follows up for 100%/200%/400%/600% DHPT ATK Physical plus the same scaling of Bondmate ATK in the Bondmate's element.
- HoYoLab mode showcase: https://act.hoyolab.com/puzzle/hkrpg/pz_RlVztEGUpN/index.html — later-mode "Twin Dragons' Call" interactions, not the 4.6 zero-sum kit.
- HSR base-kit references: https://wiki.hoyolab.com/pc/hsr/entry/3957 and community notes — Souldragon is a standard summon (not a memosprite), untargetable and without HP.

Remake choices: highest-ATK front-line ally becomes Bondmate; shield expiry and source-specific caps are simplified; Souldragon removal on player incapacitation is not exercised.

## Ashveil sources

The biligame 零和博弈 page was fetched as raw wikitext on 2026-12-19:

- https://wiki.biligame.com/sr/%e8%b4%a7%e5%b8%81%e6%88%98%e4%ba%89/%e4%b8%8d%e6%ad%bb%e9%80%94?action=raw — 2-cost, both positions, Galactic Ranger + Follow-Up ATK. Off-field Skill `鞭哨，逐尽恶兽` and Ultimate `飨宴，自始无终` have star-scaled values, Bait, Gluttony, Charge and enemy DEF reduction; the on-field section (under construction) lists Ultimate/Talent with separate values.
- HSR base kit references: https://wiki.hoyolab.com/pc/hsr/entry/4781 (Ashveil), https://www.icy-veins.com/honkai-star-rail/ashveil-profile and community guides — Basic/Skill names and the Bait/Charge/Gluttony mechanics.
- HSR Base skill names: `Talons: Inculcate Decorum`, `Flog: Smite Evil`, `Banquet: Infinite Eucharist`, `Rancor: Enmity Reprisal`.

Used values from the biligame zero-sum page: on-field Ultimate 350/437/630/980%, off-field 400/500/720/1120%; on-field follow-up 175/218/315/490%, off-field 240/300/432/672%; Skill 200/250/360/560% plus 100/125/180/280% if already Bait; DEF reduction 30/40/50/60%; Charge 2/3; Gluttony max 16; 4 Gluttony per enhanced-follow-up extra hit; team CRIT DMG 40/50/60/70% (off-field) and 40% (on-field). Placeholders/approximations: on-field Basic/Skill inferred from HSR base; Galaxy Ranger bond and team follow-up CRIT DMG not modelled; Bait trigger throttled once per action.

## Gilgamesh sources

The biligame 零和博弈 page was fetched as raw wikitext on 2026-12-19:

- https://wiki.biligame.com/sr/%E8%B4%A7%E5%B8%81%E6%88%98%E4%BA%89/%E5%90%89%E5%B0%94%E4%BC%BD%E7%BE%8E%E4%BB%80?action=raw — 2-cost, both positions, Destruction/Lightning, Holy Grail of Destiny + Energy.
- Official V4.4 expansion notes: https://sr.mihoyo.com/news/165186 — on-field equipment-scaled team Lucky Strike DMG, off-field squad-action enhanced state; 2-cost, Energy + Holy Grail.
- Fandom `Gilgamesh (Currency Wars)`: https://honkai-star-rail.fandom.com/wiki/Gilgamesh_(Currency_Wars) — team ATK/CRIT DMG aura and the 140-energy cap scaling.
- Nanu wiki / HSR guides: max Energy 360, initial Energy 180; Basic 20 Energy, Skill 30 Energy, Ultimate 360; Interest starts 3/4/5/6; skill/ultimate/extra-hit star values; allied-Ultimate 30% energy restoration.

Used: Basic 100/125/180/280%, Skill 300/375/540/840% + adjacent 150/187/270/420%, Ultimate 600/750/1080/1680% with 10 × 60/75/108/168% bounces; team ATK/CRIT DMG +30% plus up to +60% from Max Energy over 140; 2% Lucky Strike DMG per squad equipment with 200/300/400/500% self amplification; Interest cap 10, +5% SPD per Interest, CRIT DMG +20/25/30/35% per gained point up to 6 stacks; Skill 30% DEF ignore for 3 turns. Not modelled: Saber joint follow-up, Interest-enhanced skill-only state, initial auto Basic, Energy bond and exact on/off amplification differences.

## Seele sources

The biligame 零和博弈 page was fetched as raw wikitext on 2026-12-19:

- https://wiki.biligame.com/sr/%E8%B4%A7%E5%B8%81%E6%88%98%E4%BA%89/%E5%B8%8C%E5%84%BF?action=raw — 3-cost, on-field, Belobog + Quantum Resonance; Skill 归刃 at 360%, SPD +25% for 3 turns, auto Skill when an allied attack leaves the target at 70% HP or less; Talent 再现 extra turn + 80% Amplified for 3 turns; Talent 迸发 Skill +120/240/600% and Ultimate +240/480/1200%; Talent 斩决 execute below 9/12/15% Max HP + 3/4/5% per Quantum Resonance stack.
- Official V4.2 season notes: https://sr.mihoyo.com/news/163610 — Seele adjustments that brought the 4.2 enhanced HSR kit into 零和博弈.
- HSR 4.2 Seele enhancement references: https://news.17173.com/content/04182026/101742782.shtml and Icy Veins Seele profile https://www.icy-veins.com/honkai-star-rail/seele-profile — Ultimate base raised from 425% to 720%, Basic 100% and Ultimate 120 Energy.

Used: Skill 360% plus 120/240/600% 迸发 bonus; Ultimate 720% plus 240/480/1200%; execution thresholds as listed; auto Skill once per action; extra turn/Amplified logic. Not modelled: Quantum Resonance stacks (so 0 Resonance), exact "once per round" timing, and dedicated extra-turn action-value interplay.

## Natasha sources

The biligame 零和博弈 page was fetched as raw wikitext on 2026-12-19:

- https://wiki.biligame.com/sr/%E8%B4%A7%E5%B8%81%E6%88%98%E4%BA%89/%E5%A8%9C%E5%A1%94%E8%8E%8E?action=raw — 3-cost, both positions, Belobog + Heal; 45/90 Energy; only Ultimate 新生之礼 for both positions. Front: heal 10.5/12.2/15.7% Max HP + 210/245/315, Gift 1-3 stacks, +20/30/40% DMG per stack, 2 turns, max 5, heal on action 5.2/6.1/7.8% Max HP + 105/122/157. Off-field: heal 12/14/18% + 240/280/360, Gift heal 6/7/9% + 120/140/180, enemy attacks restore 15(+5) Energy and the Ultimate casts at full Energy.
- Fandom `Natasha (Currency Wars)`: https://honkai-star-rail.fandom.com/wiki/Natasha_(Currency_Wars) — Ultimate-only passive healer, on-field/off-field values, enemy-attack Energy and full-Energy auto-cast.
- NGA player discussion: https://ngabbs.com/read.php?tid=47347391 — notes that Natasha does not run the action bar and only charges when allies are attacked.
- Official V3.8 adjustment notes: https://sr.mihoyo.com/news/161414 — Natasha's Gift damage bonus and granted healing increases.

Used: both position kits, 45/90 Energy, Ultimate-only passive behavior, 15 Energy per enemy action, full-Energy auto-cast, 1-3 Gift stacks with star-scaled damage/heal values, front-line targeting. Approximated: the 15(+5) Energy is base 15; Gift stacks are rolled once per cast; on-action Gift healing at turn start.

## Jingliu sources

The biligame zero-sum page was fetched as raw wikitext on 2026-12-19; it is marked 施工中:

- https://wiki.biligame.com/sr/%E8%B4%A7%E5%B8%81%E6%88%98%E4%BA%89/%E9%95%9C%E6%B5%81?action=raw — 3-cost, off-field, Wolf Hunt + Bloodflame. Off-field Skill 寒川映月: 200/250/300% action speed, consume 33% Max HP, squad CRIT DMG +60/80/100% for 3 turns, consume 2% of all front-line allies' Max HP per Bloodflame member, deal 240/300/432% Max HP to target and 120/150/216% to adjacent. Ultimate 昙华生灭，天河泻梦: cast below 5% Max HP, 600/750/1080% Max HP to target and 300/375/540% to adjacent, heal 100% Max HP. Talent 冰魄凝霜雪: first action each battle enters Frostbane permanently, CRIT Rate +50%, CRIT DMG +220/260/300%.
- The on-field section on the same page is 入画奇航 data and was ignored per the source rule.

Used: zero-sum off-field kit, max-HP scaling, self HP cost, Bloodflame-member front-line drain, team CRIT DMG, Frostbane and low-HP Ultimate. On-field zero-sum data is unavailable (施工中). The 15(+5) style extras and 入画奇航 values were not used.

## Himeko sources

The biligame zero-sum page was fetched as raw wikitext on 2026-12-19:

- https://wiki.biligame.com/sr/%E8%B4%A7%E5%B8%81%E6%88%98%E4%BA%89/%E5%A7%AC%E5%AD%90?action=raw — 3-cost, off-field, Express Cohort + Break, Expert Advisor; Skill 熔核爆裂 at 200%/250%/300% speed for 320/400/576% ATK to target and 160/200/288% to adjacent, ignoring Weakness; Talent 乘胜追击 with Break Effect +100/150/250%, 1 starting Charge, +1 Charge per enemy Weakness Break, all-enemy follow-up at 200/250/360% ATK at 3 Charge, +10/15/20% DMG taken for 2 turns.
- The 4.4 adjustment notice identifies Himeko as an Expert Advisor.

Used: zero-sum off-field skill and talent, Charge max 3, starting Charge 1, per-break Charge gain, follow-up and vulnerability. The advisor-slot deployment is not modelled. No Basic/Ultimate is listed on the zero-sum page.

## Saber sources

The biligame zero-sum page was fetched as raw wikitext on 2026-12-19:

- https://wiki.biligame.com/sr/%E8%B4%A7%E5%B8%81%E6%88%98%E4%BA%89/Saber?action=raw — 3-cost, both positions, Wind/Destruction, Holy Grail of Destiny + Energy. Off-field: Basic 解放的金色王权 (200/250/360% ATK all enemies; +200/250/360% when 2 enemies or +300/375/540% when 1 enemy; removes all Core Resonance; 200/250/300% action speed), Ultimate 誓约胜利之剑 (360/450/648% ATK all enemies plus 10 hits of 140/175/252% to random enemies; 10 Energy per removed Core Resonance), Talent 王之心 (+5/6/7 Core Resonance and +1 random hit after allied Ultimates, max +4/6/8; CRIT DMG +88/100/120%; 120 overflow Energy). On-field section lists only the talent's hit-count increase (+1/2/3, max +4/8/12).
- HSR Saber profile and guides for base values: https://www.icy-veins.com/honkai-star-rail/saber-profile and https://www.9game.cn/bhxqtd/11195450.html — max Energy 360, Core Resonance removed for fixed Energy, start-of-battle 60% Energy trace, overflow cap 120.
- Namu Currency Wars Saber entry: https://en.namu.wiki/w/... — lists 180/360 starting/max Energy and the Core Resonance/overflow mechanics.
- myhsr.wiki Saber page: https://myhsr.wiki/currency/role/1014 — front/back talent variants.

Used: off-field Basic/Ultimate/talent, both-position hit caps, 360/180 Energy, 120 overflow. On-field Basic/Ultimate and stack/CRIT/overflow components are reused from the off-field values/HSR data because the zero-sum on-field section omits them. Basic energy gain 20 and 10 Energy per removed Core Resonance are HSR-derived; both Basic and Ultimate are implemented as removing all stacks for Energy.

## Anaxa sources

The biligame zero-sum page was fetched as raw wikitext on 2026-12-19:

- https://wiki.biligame.com/sr/%E8%B4%A7%E5%B8%81%E6%88%98%E4%BA%89/%E9%82%A3%E5%88%BB%E5%A4%8F?action=raw — 3-cost, off-field, Day Demigod + AoE ATK. Skill 分形，驱逐虚知: 200/250/300% action speed, 140/175/252% ATK Wind to target plus 4/5/6 random hits of the same multiplier (prioritising unhit enemies), +20% per attackable enemy at cast. Talent 四分明哲，三重至高: after each hit apply a random missing Weakness for 3 turns; at 5+ distinct Weaknesses the target is in Qualitative Exposure, Anaxa deals +30/45/60%, and after Basic/Skill on such a target casts a free extra Skill that cannot retrigger. Talent 启智讲堂: Anaxa CRIT DMG +140/180/240%, squad DMG +25/30/40% (bond members double).
- The 入画奇航 section was ignored.

Used: zero-sum Skill/Talents, multi-hit targeting, +20% per enemy, temporary weakness statuses, 5-weakness exposure, extra Skill, CRIT DMG and team DMG. The "bond members double" is approximated as any shared bond name; exposure is computed dynamically rather than stored as a status.

## Dr. Ratio sources

The biligame zero-sum page was fetched as raw wikitext on 2026-12-19:

- https://wiki.biligame.com/sr/%E8%B4%A7%E5%B8%81%E6%88%98%E4%BA%89/%E7%9C%9F%E7%90%86%E5%8C%BB%E7%94%9F?action=raw — 3-cost, on-field, Cosmic Scholar/Galactic Voyager/Follow-Up ATK. Enhanced talent 我思故我在: using Skill on an enemy increases DMG taken by 25%/35%/50% for 2 turns, and has a 60%/120%/180% fixed chance to launch a follow-up for 420%/525%/756% ATK; each debuff adds 40%, cap 180%/240%/300%; each 100% above 100% triggers an extra follow-up; target death retargets a random enemy.
- HSR Dr. Ratio profile and guides for Basic 100%, Skill 150% (30 Energy, 1 SP), Ultimate 240% (140 Energy, applies Wiseman's Folly), max Energy 140, and follow-up energy: https://www.icy-veins.com/honkai-star-rail/dr-ratio-profile, https://www.prydwen.gg/star-rail/characters/dr-ratio, https://srl.keqingmains.com/characters/imaginary/dr._ratio
- Official V4.2 notes: https://sr.mihoyo.com/news/163610 — Dr. Ratio's base damage and empowerment were strengthened; the skill vulnerability was added.
- Official bilibili wiki talent text: https://bbs.mihoyo.com/sr/wiki/content/6285/detail — 60% base, +40% per debuff, cap 180%, extra follow-up per 100% over 100%.

Used: zero-sum talent, HSR base active skills and energy/mark mechanics, follow-up retargeting. Follow-up count is implemented as floor(chance/100) with only sub-100% rolling; this is a flagged interpretation of the source wording.

## Sunday sources

The biligame zero-sum page was fetched as raw wikitext on 2026-12-19:

- https://wiki.biligame.com/sr/%E8%B4%A7%E5%B8%81%E6%88%98%E4%BA%89/%E6%98%9F%E6%9C%9F%E6%97%A5?action=raw — 3-cost, both positions, Express Cohort/Planet of Festivities/Energy. On-field: Ultimate 轻与伤痕的赞颂 (20% target Energy; other front-line 10%; Blessed crit DMG 25.5/34/42.5% of Sunday's CRIT DMG + 11/15/19; off-field damage +20/40/80 while Blessed; off-field slot 1 also Blessed/refunded). Off-field: Skill 纸与仪典的恩赐 (100/125/150% speed; target action advance, +30% DMG plus +50% if summon, 2 turns; +20% CRIT Rate/cleanse 1; SP refund on Blessed; 30 Energy), Ultimate with CRIT DMG 30/40/50% + 12/16/20%, off-field damage 30/45/60, energy floor 40 for the target.
- Namu Currency Wars Sunday entry: starting/max Energy 65/130 and skill restore 30.
- HSR Sunday profile for base Basic 100%, Skill/Skill energy 30 and ultimate energy 130.

Used: both position Ultimate/talent values, off-field Skill, energy restoration, Blessed/Grace, off-field slot 1, and target/summon action advance. On-field Skill is inferred from the off-field Skill plus HSR base; Basic is HSR base. Ally targeting is auto-targeted in the remake.

## Acheron sources

The biligame zero-sum page was fetched as raw wikitext on 2026-12-19; it is marked 施工中:

- https://wiki.biligame.com/sr/%E8%B4%A7%E5%B8%81%E6%88%98%E4%BA%89/%E9%BB%84%E6%B3%89?action=raw — 3-cost, on-field, Galaxy Ranger + Debuff. Talent 紫电断空: enemies entering a debuff gain 1 飞雷紫 (max 9 per target), Acheron's Ultimate removes 飞雷紫 for 30%/45%/75% ATK per stack, and 飞雷紫 cannot be applied during the Ultimate; The Abyss trace counts off-field Nihility characters.
- HSR Acheron profile and guides for the base kit: https://www.icy-veins.com/honkai-star-rail/acheron-profile, https://wiki.hoyolab.com/m/hsr/entry/1919, https://www.prydwen.gg/star-rail/characters/acheron — Slashed Dream 0-9 replaces Energy, Basic 100% and +1 Slashed Dream, Skill 160% main/100% adjacent plus Crimson Knot and Slashed Dream, Ultimate 372% main/300% other targets and Crimson Knot removal, The Abyss 115%/160% damage with 1/2 other Nihility characters.
- Biligame HSR Acheron page for base skill/traces: https://wiki.biligame.com/sr/%E9%BB%84%E6%B3%89

Used: zero-sum 飞雷紫 mechanic and trace note; HSR base active kit, Slashed Dream/Crimson Knot, Ultimate values and The Abyss scale. 飞雷紫/Crimson Knot application is throttled to once per action/per target per action; the HSR multi-hit Ultimate is simplified.

## Himeko • Nova sources

The biligame zero-sum page was fetched as raw wikitext on 2026-12-19; it is marked 施工中:

- https://wiki.biligame.com/sr/%E8%B4%A7%E5%B8%81%E6%88%98%E4%BA%89/%E5%A7%AC%E5%AD%90%E2%80%A2%E5%90%AF%E8%A1%8C?action=raw — 3-cost, on-field, Express Cohort + Navigator (independent bond not in the dataset). Skill 升起领航的烽火 restores all Assist Skill uses, grants Navigator's Banner for 3 turns: squad DMG +100/150/200%, self additional +100/150/200%, each turn restores 1 Assist Skill use. Talent 银轨同行: off-field Express Cohort characters can use Assist Skills while acting.
- Official V4.4 notes: https://sr.mihoyo.com/news/165186 — Himeko • Nova (Erudition, Fire), 3-cost, Express Cohort + Navigator.
- HSR Himeko • Nova kit references (not implemented in the zero-sum template): https://www.icy-veins.com/honkai-star-rail/himeko-nova-profile, https://www.icy-veins.com/honkai-star-rail/news/himeko-nova-skill-overview-in-honkai-star-rail — Starblazer, Territory, Ultimate and Assist Skill system.

Used: zero-sum Skill/Talent text and Navigator's Banner values. This is a flagged partial template; the Assist Skill/Starblazer system and full HSR base kit are not implemented.

## Cerydra sources

The biligame zero-sum page was fetched as raw wikitext on 2026-12-19:

- https://wiki.biligame.com/sr/%E8%B4%A7%E5%B8%81%E6%88%98%E4%BA%89/%E5%88%BB%E5%BE%8B%E5%BE%B7%E8%8F%88?action=raw — 3-cost, both positions, Night Demigod + Skill Points, Wind/Harmony. Skill 升变，士皆可帅; 荣光属于凯撒 (off-field group) and 君主威严. Off-field group has Skill CRIT DMG 72/96/120%, RES PEN 10%, CRIT Rate +100%, CRIT DMG +360/400/440%, SP restore 1/2/4; front group has SP restore 1/1/2 and Basic-trigger clause.
- HSR Cerydra base kit for 奇袭 and omitted Basic/Ultimate: https://wiki.hoyolab.com/pc/hsr/entry/3886, https://www.icy-veins.com/honkai-star-rail/cerydra-guide-best-builds, https://www.icy-veins.com/honkai-star-rail/cerydra-guide-best-builds#1

Used: zero-sum Merit/Nobility/Charge/Skill and Talent text, including off-field CRIT stats and SP restore. 奇袭 is not fully defined on the zero-sum page; its "copy the triggering Skill/Basic" behavior is inferred from the HSR base and the zero-sum Basic-trigger clause. The 入画奇航-only extensions are not used. RES PEN/crit approximations and the omitted control cleanse are documented in the combat spec and character note.

## Fugue sources

The biligame zero-sum page was fetched as raw wikitext on 2026-12-19:

- https://wiki.biligame.com/sr/%E8%B4%A7%E5%B8%81%E6%88%98%E4%BA%89/%E5%BF%98%E5%BD%92%E4%BA%BA?action=raw — 3-cost, off-field, Xianzhou + Break, Fire/Nihility. Ultimate 阳极照世，离火满缀: 200%/300%/400% ATK Fire to all, +35%/45%/60% DMG Taken for 2 turns, ignores Weakness to reduce Toughness, Fire Break; enemy Toughness cumulative reduction 10 restores 5 Energy. Talent: 云火昭 at 50% of max Toughness, base break then cloud, cloud 0 takes Weakness Break DMG again; attacks on broken enemies convert Toughness reduction to 100%/160%/240% superbreak; team attacks ignore Weakness at 50% Toughness reduction.
- HSR Fugue base for energy and Ultimate Toughness values: https://wiki.hoyolab.com/pc/hsr/entry/3886, https://www.icy-veins.com/honkai-star-rail/fugue-guide-best-builds, https://www.prydwen.gg/star-rail/characters/fugue (Energy 65/130; Ultimate Toughness 20).
- Community note for 65/130 Energy: https://www.miyoushe.com/hna/article/72944802

Used: zero-sum Ultimate/Talent text, 云火昭 ratio, team 50% Toughness rule, superbreak star values and Energy restoration. Energy 65/130 and Ultimate Toughness 20 are HSR base because they are absent from the zero-sum page. The team superbreak is approximated with the engine's Max-HP-based superbreak model (5% Max HP × post-50% Toughness/30 × star scale); this is documented in the data note and combat spec. [Break] bond effects are not modelled.

## Silver Wolf LV.999 sources

The biligame zero-sum page was fetched as raw wikitext on 2026-12-19:

- https://wiki.biligame.com/sr/%E8%B4%A7%E5%B8%81%E6%88%98%E4%BA%89/%E9%93%B6%E7%8B%BCLV.999?action=raw — 3-cost, on-field, Stellaron Hunters + Elation + Headliner, Imaginary/Elation. Talents: Hidden Score max tier +1; during transformation at 180+ Hidden Score, DMG +40%; starts with 20/40/60 Hidden Score by star. Aha stat copy during Elation Skill (100%) and Basic (60%/70%/80%) for front/back strength, DMG, Lucky Strike Rate/DMG, Break Efficiency/Effect.
- Silver Wolf LV.999 HSR guide with base actions and Hidden Score sources: https://news.17173.com/content/04222026/115448423.shtml — Basic/Skill 160% AoE +5 Punchline, Hidden Score 1:1 from Punchline, Hidden Score cap 300, Elation Skill, transformation/Ultimate and Aha mechanics.
- Official V4.2 notes: https://sr.mihoyo.com/news/163610 — Elation + Stellaron Hunters + Headliner (independent).

Used: zero-sum Talents and start values; HSR base Basic/Skill, Punchline-to-Hidden-Score conversion and cap. Aha stat copy, Elation Skill, transformation, Ultimate, tier-cap and Headliner effect are not implemented. The 180-point DMG increase is applied as a proxy whenever Hidden Score is 180+.

## Phainon sources

The biligame zero-sum page was fetched as raw wikitext on 2026-12-19; it is marked 施工中:

- https://wiki.biligame.com/sr/%E8%B4%A7%E5%B8%81%E6%88%98%E4%BA%89/%E7%99%BD%E5%8E%84?action=raw — 3-cost, on-field, Deliverer (救世主), Physical/Destruction. Talent 背负希望: battle start gains 4 Coreflame; during transformation Khaslana's extra-turn speed scales with Phainon's speed increase; each other front-line ally's star raises Phainon's front-line strength by 40%/80%/120%. No Basic/Skill/Ultimate on the zero-sum page.
- HSR Phainon base kit: https://wiki.hoyolab.com/pc/hsr/entry/3769, https://news.17173.com/content/07032025/100318103.shtml, https://www.icy-veins.com/honkai-star-rail/phainon-profile — Basic 50% single, Skill 150% main/60% adjacent and +2 Coreflame, 12-Coreflame Ultimate transformation, 8 Khaslana extra turns, +3 Coreflame after transformation.

Used: zero-sum 4 starting Coreflame and extra-turn/star-scaling sentences; HSR base Basic/Skill/Ultimate/Coreflame values. Front-line-strength and speed scaling, ally removal, all-enemy Physical Weakness and the final hit are not implemented. The normal action after the Ultimate counts as one of the 8 extra actions.

## Luocha sources

The biligame 4-cost zero-sum page was fetched as raw wikitext on 2026-12-19; it is marked 施工中:

- https://wiki.biligame.com/sr/%E8%B4%A7%E5%B8%81%E6%88%98%E4%BA%89/%E7%BD%97%E5%88%B9?action=raw — 4-cost, off-field, Galactic Voyager + Heal, Imaginary/Abundance. Skill 白花的祈望: acts at 200%/250%/300% speed, heals the lowest current HP% front-line ally for 64%/96%/128% ATK + 400/600/800, cleanses 1 debuff and gains 1 First Aid (max 4); at <=50% HP a front-line ally immediately consumes 1 First Aid for the same heal/cleanse. Talent 生息的轮转: battle-start field gives squad DMG +30%/60%/120%; after a front-line ally attacks an enemy, heal the attacker for 32%/48%/64% ATK + 400/600/800 and other front-line allies for 16%/24%/32% ATK + 200/300/400.

Used: all listed zero-sum values and the off-field auto speed. Implemented as a team DMG status plus an attack-triggered heal (not a literal Zone); the heal is throttled once per action, and the low-HP First Aid hook uses the same Skill heal/cleanse values. No Basic, Ultimate or Energy is listed on the page.

## Yanqing sources

The biligame 4-cost zero-sum page was fetched as raw wikitext on 2026-12-19:

- https://wiki.biligame.com/sr/%E8%B4%A7%E5%B8%81%E6%88%98%E4%BA%89/%E5%BD%A6%E5%8D%BF?action=raw — 4-cost, off-field, Xianzhou + Wolf Hunt + Debuff, Ice/Hunt. Skill 遥击三尺水: acts at 200%/250%/300% speed, deals 600%/750%/1080% ATK Ice DMG to one enemy and freezes with 120% base chance for 1 turn; restores 30 Energy. Ultimate 天河泻: at full Energy, 1600%/2000%/2880% ATK Ice DMG to all enemies. Talent 剑心通明: Soulsteel Sync grants +80% CRIT Rate and +80%/100%/120% CRIT DMG; when another squad member applies a debuff, restore 15 Energy.
- HSR/Currency Wars Yanqing max Energy 140: https://baike.baidu.com/item/%E5%BD%A6%E5%8D%BF/62999008 — the zero-sum page does not show starting Energy; 70 is used as the HSR half-bar default.

Used: all listed zero-sum Skill/Ultimate/Talent values and 30/15 Energy rules. Max/start Energy 140/70 are HSR base; the 120% Freeze chance is treated as guaranteed because this engine lacks Effect RES. Frozen skips one enemy turn, is removed on skip and has no DoT.

## Gepard sources

The biligame 4-cost zero-sum page was fetched as raw wikitext on 2026-12-19:

- https://wiki.biligame.com/sr/%E8%B4%A7%E5%B8%81%E6%88%98%E4%BA%89/%E6%9D%B0%E5%B8%95%E5%BE%B7?action=raw — 4-cost, on-field, Belobog + Shield, Ice/Preservation. Talent 凛冬反攻: at each wave start or boss phase change, shield all front-line targets for 40%/60%/80% DEF + 200/300/400 for 3 turns; enemy attacks grant 1 Charge, and at 4 Charge immediately consume them to counter all enemies for 600%/960%/1800% DEF + 200%/250%/300% of total squad shields. Talent 傲然之姿: any player whose shield exceeds Max HP gains +40%/80%/120% ATK.
- Biligame Currency Wars overview: https://wiki.biligame.com/sr/%E8%B4%A7%E5%B8%81%E6%88%98%E4%BA%89 to confirm the Belobog/Shield tags.

Used: all listed zero-sum values and the passive reaction-only structure. Only battle start is implemented (the engine has no wave/boss-phase trigger), shield expiry is not modelled, and the counter is converted to an ATK multiplier internally.

## Fu Xuan sources

The biligame 4-cost zero-sum page was fetched as raw wikitext on 2026-12-19; it is marked 施工中:

- https://wiki.biligame.com/sr/%E8%B4%A7%E5%B8%81%E6%88%98%E4%BA%89/%E7%AC%A6%E7%8E%84?action=raw — 4-cost, off-field, Xianzhou + Heal + Quantum Resonance, Quantum/Preservation. Talent 寰宇穷观: at battle start open the Great Divination Array; front-line characters take 10%/15%/20% less DMG, shared among all front-line characters; team Lucky Strike DMG +18%/24%/30% + 6%/8%/10% × 同频. Talent 反者道之动: every 5/3/1 enemy defeats or boss phase change grants 1 Flip (max 3); players cannot take lethal DMG while Flips exist; when a front-line character falls below 30% HP, consume 1 Flip to heal all front-line characters for 60%/80%/100% of their missing HP.

Used: damage-reduction values, sharing, Lucky DMG formula, Flip cap/thresholds and missing-HP heal values. 同频 is approximated as the count of Quantum Resonance bond members; the bond's enemy-damage-taken effect and the boss-phase trigger are not modelled. Damage is split equally and target-specific reductions apply after the split; shared damage defers the low-HP Flip heal until all shares resolve.

## Silver Wolf sources

The biligame 4-cost zero-sum page was fetched as raw wikitext on 2026-12-19:

- https://wiki.biligame.com/sr/%E8%B4%A7%E5%B8%81%E6%88%98%E4%BA%89/%E9%93%B6%E7%8B%BC?action=raw — 4-cost, both positions, Stellaron Hunters + Quantum Resonance, Quantum/Nihility, Expert Advisor. Skill 是否允许更改？: adds a squad-member-element Weakness (110% front / 120% off base chance) to all enemies (front) or the selected enemy (off), with 20% matching RES reduction for 3 turns; 100% base chance all-type RES reduction (12.3%/16.5%/27.5% front, 13%/18%/30% off, 2 turns); damage 262%/328%/472% front or 480%/600%/864% off to all enemies. Talents: implant random Defects (ATK -10/12/15%, DEF -8/10/12%, SPD -6/7/8%) for 3 turns after attacks; each Defect implants Fatal Defect for 3/6/9% + 1/2/3% × 同频 DMG taken; enemy DEF -30/40/60%; Weakness transfers on enemy defeat, prioritizing elites/bosses.
- Official/4.6 references for the Expert Advisor marking and Quantum Resonance bond: https://wiki.biligame.com/sr/%E8%B4%A7%E5%B8%81%E6%88%98%E4%BA%89.

Used: all listed numeric values, weakness/RES/Defect/Fatal rules and transfer. 同频 is approximated as the Quantum Resonance member count; elemental/all-type RES reductions are approximated as DMG Taken; base chances are deterministic. The full off-field talent package is applied in both positions, and the Expert Advisor slot is not modelled.

## Robin sources

The biligame 4-cost zero-sum page was fetched as raw wikitext on 2026-12-19:

- https://wiki.biligame.com/sr/%E8%B4%A7%E5%B8%81%E6%88%98%E4%BA%89/%E7%9F%A5%E6%9B%B4%E9%B8%9F?action=raw — 4-cost, off-field, The Planet of Festivities + Follow-Up ATK, Physical/Harmony. Skill 翎之咏叹调 (battle start): squad DMG +30%/45%/60%, bond members double, until battle end. Ultimate 千音迭奏，群星赋格: acts at 100%/125%/150% speed, enters Concerto, all front-line immediately act, squad ATK +16%/20%/26% of Robin's ATK + 150/200/250 (bond members double), after each squad attack 2 additional Physical hits of 120%/150%/216% ATK with fixed 100% CRIT Rate and 150%/200%/250% CRIT DMG, considered follow-up; 200-SPD Concerto countdown; Robin passive during Concerto; countdown end exits and she immediately acts.
- Fandom Currency Wars page for the English ability names: https://honkai-star-rail.fandom.com/wiki/Robin_(Currency_Wars).

Used: Aria values, Concerto ATK/extra-hit values, action speed, countdown speed and loop. The extra hits are throttled once per action instead of once per hit; they are not marked as follow-up in engine logs. Bond doubling uses any shared bond name. No Energy/Ultimate resource exists in the zero-sum page.

## Boothill sources

The biligame 4-cost zero-sum page was fetched as raw wikitext on 2026-12-19:

- https://wiki.biligame.com/sr/%E8%B4%A7%E5%B8%81%E6%88%98%E4%BA%89/%E6%B3%A2%E6%8F%90%E6%AC%A7?action=raw — 4-cost, on-field, Galaxy Ranger + Break, Physical/Hunt. Enhanced Basic 击锤连弩: adds Physical Weakness for 2 turns, 264% ATK plus 2/3/5 extra hits at 60%/75%/100% damage and toughness (random unhit enemies), cannot recover SP and only targets a Standoff enemy. Talents: 优势开局 starts with 1 Advantage Pocket and the Ultimate reduces target toughness by 20/40/60; 轮中五豆 caps at 3, each stack gives +50% enhanced Basic toughness, and if the Standoff target is Weakness-Broken during the enhanced Basic all broken enemies take 61%/105%/148% of Boothill's Physical Break damage (cap 16× base toughness).
- HSR base reference for the missing Skill/Ultimate and normal Basic: https://honkaistarrail.wiki.fextralife.com/Boothill — Skill enters Standoff for 2 turns, taunts, +30% target DMG taken / +15% Boothill damage taken, cannot regenerate Energy; Ultimate applies Physical Weakness, 400% ATK, 40% delay; normal Basic 110% ATK.

Used: zero-sum Basic/Talent values and all numeric values. The normal Basic, Skill and Ultimate are HSR-base placeholders. Standoff duration is 2 Boothill turns; taunt and the Boothill 15% reciprocal effect are not modelled. Five Beans Break damage uses the engine's 10% Max-HP break formula and does not model the 16× cap.

## Evernight sources

The biligame 4-cost zero-sum page was fetched as raw wikitext on 2026-12-19:

- https://wiki.biligame.com/sr/%E8%B4%A7%E5%B8%81%E6%88%98%E4%BA%89/%E9%95%BF%E5%A4%9C%E6%9C%88?action=raw — 4-cost both positions, Night Demigod + Bloodflame, Ice/Remembrance. On-field Talent 众人的美梦: for each current squad target, team CRIT DMG +3%/5%/8% and Lucky Strike DMG +1%/2%/3%. Off-field Talents 今夜与我同行 and 与忆海深潜: summon Night (50% of Evernight's Max HP, 200%/250%/300% of her SPD), both start at 1% HP and +35% CRIT Rate; Night turn end heals both 50% of their own Max HP and grants 8 Memory; at 16 Memory Night immediately gains an extra turn and casts 迷梦，流失，如露; other allies' memosprites grant 2 Memory and heal both 5%; front-line damage or HP consumption grants 2 Memory and heals both 5% once per action; team CRIT/Lucky buff per current target. Memosprite Skills 追忆，蹁跹，如雨 (100%/125%/180% of Night's Max HP plus 20%/25%/36% per 4 Memory) and 迷梦，流失，如露 (per Memory 24%/30%/43.2% main / 12%/15%/21.6% others; set both to 1 HP; permanent 至暗之谜: enemies +30%/35%/40% DMG taken, Evernight/Night +60%/80%/100% DMG).

Used: all numeric values, both position variants, Night stats and Memory/Darkest Night rules. Night's Max-HP scaling uses Night's Max HP as its ATK. The team buff snapshots living players plus living summons when applied. Other-memosprite Memory gain is hooked at turn end; HP-consumption triggers are not modelled. The extra-turn ultimate does not run normal turn-end heal/Memory. Darkest Night attaches only to enemies alive at resolution.

## Hysilens sources

The biligame 4-cost zero-sum page was fetched as raw wikitext on 2026-12-19:

- https://wiki.biligame.com/sr/%E8%B4%A7%E5%B8%81%E6%88%98%E4%BA%89/%E6%B5%B7%E7%91%9F%E9%9F%B3?action=raw — 4-cost on-field, Day Demigod + DoT, Physical/Nihility. Zero-sum Talent 海之歌 (Deep Sea Echo): after Hysilens attacks, apply 1 stack to the target; each stack deals 60%/100%/200% ATK Physical DoT at target turn start; when the target is attacked, current Echo stacks deal 40% of their original damage to the target and adjacent enemies, and one other random DoT deals 80%/120%/240% of its original damage.
- HSR base reference: https://game8.co/games/Honkai-Star-Rail/archives/529701, https://www.icy-veins.com/honkai-star-rail/hysilens-profile and https://www.4gamers.com.tw/news/detail/73517/honkai-star-rail-hysilens-guide — Basic 100% ATK; Skill 140% ATK all and +20% DMG taken for 3 turns; Ultimate 110 Energy, 200% ATK all, ATK -15%/DEF -25%, 150% DoT detonation, 1 SP restore, 3-turn Zone with 80% ATK additional DoT max 8; Talent applies Wind Shear/Bleed/Burn/Shock on ally attacks (25% ATK; Bleed 20% Max HP up to 25% ATK; 2 turns).

Used: Deep Sea Echo values/detonation and HSR base action values. The HSR base 4-DoT Talent, Ultimate DoT detonation and Zone additional DoT are implemented. Echo duration (2 turns), adjacent selection (first other living enemy) and the Zone trigger throttle (once per action/target, max 8, rather than per DoT instance) are approximations.

## The Herta sources

The biligame 4-cost zero-sum page was fetched as raw wikitext on 2026-12-19:

- https://wiki.biligame.com/sr/%E8%B4%A7%E5%B8%81%E6%88%98%E4%BA%89/%E5%A4%A7%E9%BB%91%E5%A1%94?action=raw — 4-cost on-field, Cosmic Scholar + AoE ATK, Ice/Erudition. Zero-sum Talent 人偶大作战 (Puppet Battle): after the enhanced Skill, 1/2/5 Herta puppets deal 50%/60%/100% ATK Ice DMG, repeating 2 times; each Herta star on the squad adds 1 repeat.
- HSR base references for Basic/Skill/Ultimate/Interpretation: https://mobalytics.gg/blog/honkai-star-rail/the-herta-guide/ and https://www.icy-veins.com/honkai-star-rail/the-herta-profile — Basic 100%; normal Skill 70% main/adjacent + 40% all; enhanced Skill 80% with 3 primary and 2 adjacent hits plus all-target hit; Ultimate 220 Energy, 200% all, +40/80% ATK 3 turns, 1 Inspiration, immediate action; Interpretation max 42, 1 per enemy start, +8%/+4% enhanced Skill scaling per stack, doubled with 2 Erudition, reset main target to 1.

Used: Puppet Battle values and HSR base actions as placeholders. The wiki's Puppet Battle count is 1/2/5; the user corrected it to 1/3/5 and specified that each puppet's damage is AoE, which the implementation now follows. Interpretation transfer/wave-start stacks/Ultimate rearrangement/extra stack application and the HSR energy trace are not modelled. The Ultimate's ATK buff star values 40/60/80 are placeholders.

## Remembrance Trailblazer sources

The biligame 4-cost zero-sum page was fetched as raw wikitext on 2026-12-19:

- https://wiki.biligame.com/sr/%E8%B4%A7%E5%B8%81%E6%88%98%E4%BA%89/%E5%BC%80%E6%8B%93%E8%80%85%E2%80%A2%E8%AE%B0%E5%BF%86?action=raw — 4-cost on-field, Express Cohort + Energy, Ice/Remembrance. Zero-sum only lists Memosprite Skill Baddies! Trouble!: 4 hits at 300%/360%/540% Mem ATK, 50%/65%/75% chance to repeat up to 5 times (each restore 5 Energy), final all-enemy 450%/540%/810% Mem ATK and DEF -25%/35%/50%; and Strongest Cheer: off-field allies' 20/20/10 Energy recovery grants 1% Charge, and after Mem casts Lemme! Help You! it immediately acts.
- HSR base references for Basic/Skill/Ultimate/Mem: https://www.icy-veins.com/honkai-star-rail/remembrance-trailblazer-profile and https://www.17173.com — Basic 100% +10% Charge; Skill summon/60% heal +10% Charge; Ultimate 160 Energy, 40% Charge, 240% Mem ATK all; Mem 80% Max HP + 640, 130 SPD, ATK 1:1; Mem's Support 30% True DMG; Baddies! Trouble! values.

Used: zero-sum Memosprite skill/talent values and HSR base active/Mem values as placeholders. Mem's Support is a flat 30% on attacks (no DoT, no target-energy scaling); off-field energy charging is used; initial summon Charge is 0; the highest-ATK front-line ally is auto-targeted.

## Castorice sources

The biligame 4-cost zero-sum page was fetched as raw wikitext on 2026-12-19; it is marked 施工中:

- https://wiki.biligame.com/sr/%E8%B4%A7%E5%B8%81%E6%88%98%E4%BA%89/%E9%81%90%E8%9D%B6?action=raw — 4-cost on-field, Night Demigod + Bloodflame, Quantum/Remembrance. Talent 掌心淌过的荒芜: 1 New Bud per HP lost by allies; when full can activate Ultimate; ally HP loss gives Castorice/Netherwing +17%/26%/35% DMG, max 3 stacks, 3 turns; New Bud cap 150000; Netherwing kills restore 15000 HP; overheal 50% recorded and converted to New Bud on disappearance; count <=4/5/6/7 gives extra 200%/120%/70%/30% New Bud; Netherwing present blocks New Bud gain and converts ally HP loss to Netherwing HP. Skill 骸爪，冥龙之环拥: consume 50% current HP of all allies except Netherwing; Castorice + Netherwing joint attack all enemies for 35%/52.5%/105% and 52.5%/78.7%/157.5% of Castorice Max HP.
- HSR base references: https://wiki.hoyolab.com/pc/hsr/entry/3560 and https://www.icy-veins.com/honkai-star-rail/castorice-profile — Basic 50% Max HP; base Skill 30% HP / 60%/75%/108% main and 40%/50%/72% adjacent; Ultimate summons Netherwing (165 SPD, Max HP = New Bud max, 3 turns, Territory all RES -10/20%), Netherwing Breath/Wail.

Used: zero-sum Talent/Skill values and mode wording; Basic/base Skill/Ultimate/Netherwing as HSR-base placeholders. New Bud uses ×100 engine HP scaling for reachability; target-count extra applied. Soul Shards, overheal conversion, Breath recast multipliers and exact Territory RES are not modelled; enemy-damage Netherwing death does not trigger Wail.

## Sparxie sources

The biligame 4-cost zero-sum page was fetched as raw wikitext on 2026-12-19:

- https://wiki.biligame.com/sr/%E8%B4%A7%E5%B8%81%E6%88%98%E4%BA%89/%E7%81%AB%E8%8A%B1?action=raw — 4-cost on-field, Galactic Voyager + Skill Points + Elation, Fire/Elation. Elation Skill 顶级流量 (Top Traffic): white 6 random hits at 80%/90%/120% Fire Elation; blue adds all-enemy 120%/135%/180%; gold adds 6 random 80%/90%/120%; prism adds all-enemy 240%/270%/360%; after attack 4%/4%/20% chance to open one crystal per battle, adding 1/2/8/40 Traffic by quality. Talents: Blockbuster Masterpiece (traffic from white/blue/gold/prism crystals 1/2/8/40; levels at 30/90/180; 2/3-star grants 40/100); Self-Media Team (SP consumption adds Fan at Aha, +3% DMG per stack, max 50, starts 20); Fool's Laughter (Aha stat copy during Elation Skill).
- HSR/Currency Wars Elation context: Punchline as shared Elation resource and Aha moments are not fully implemented in this engine.

Used: Traffic thresholds/start, Top Traffic tier values, crystal chance and Fan values. The run-wide crystal-mine system is replaced by one battle-level crystal; Aha moments are approximated by 100 shared Punchline; Fan stacks accrue +1 per Aha; Aha stat-copy and Elation damage tagging are not modelled.

## Topaz & Numby sources

The biligame 5-cost zero-sum page was fetched as raw wikitext on 2026-12-19:

- https://wiki.biligame.com/sr/%E8%B4%A7%E5%B8%81%E6%88%98%E4%BA%89/%E6%89%98%E5%B8%95%26%E8%B4%A6%E8%B4%A6?action=raw — 5-cost off-field, IPC + Follow-Up ATK, Fire/Hunt. Skill 支付困难？: hits all enemies for 1100%/1375%/5500% ATK Fire; per target hit, 30%/50%/100% chance to earn 1/1/5 Gold, max 3/5/99 per battle; treated as a follow-up. Talent 利滚利: other squad targets' attacks advance Topaz 8%/8%/50% (12%/12%/50% if follow-up); all enemies start with Debt Proof (+50% DMG taken).
- Meta source: The same page's Gold line is the out-of-combat interaction; the run's existing Gold and shop economy are documented in README and run.js. No separate meta page was found for an IPC-specific effect.

Used: Skill/Talent 5-cost values, Gold chance/amount/cap and action-advance values. The Skill is not tagged as a follow-up for other reactions; the IPC and Follow-Up ATK bond effects are not modelled. Battle Gold is carried into run Gold through `battle.bonusGold` and `Run.finishBattle`.

## Welt sources

The biligame 5-cost zero-sum page was fetched as raw wikitext on 2026-12-19:

- https://wiki.biligame.com/sr/%E8%B4%A7%E5%B8%81%E6%88%98%E4%BA%89/%E7%93%A6%E5%B0%94%E7%89%B9?action=raw — 5-cost on-field, Express Cohort + Galactic Voyager + Debuff, Imaginary/Nihility. Talent 无法逃脱: when a squad target's attack inflicts a debuff, Welt deals 150%/187%/750% ATK additional Imaginary DMG and applies 1 Unavoidable; each stack -4%/5%/6% SPD, +4%/6%/8% DMG taken, +4%/6%/8% from Welt, max 5. Skill 虚空断界: 210%/262%/1050% main, +4 random hits, +1 per Unavoidable enemy; 72% base Slow (-10% SPD, 2 turns). Ultimate 拟似黑洞: 450%/562%/2250% all, 3 Unavoidable, delays the battle end countdown by 20/20/100 AV (cap 100/100/999), Imprisons 1 turn (38% delay, -10% SPD), Weightless 2 turns (4% action delay on hits, max 8 per target per turn). Energy 60/120; Basic omitted from the page and supplied as HSR-base 100%.

Used: Skill/Ultimate/Talent values and countdown caps. The immediate additional-hit timing, DoT-only debuff exclusion, and the absence of Express Cohort/Galactic Voyager/Debuff bond effects are approximations. `UseWeltUltimate` extends `battle.turnLimitAV`, making the countdown a run-visible meta channel.

## Archer sources

The biligame 5-cost page and Fate/CW bond notes were fetched on 2026-12-19:

- https://wiki.biligame.com/sr/%E8%B4%A7%E5%B8%81%E6%88%98%E4%BA%89/Archer?action=raw — 5-cost on-field, Holy Grail of Destiny + Skill Points + Magician, Quantum/Hunt. Skill 伪•螺旋剑: 315%/393%/1575% ATK, enters Circuit Connection; active Skills do not end the turn, +90% Skill DMG (max 2 stacks), 5th/5th/10th consumes all remaining SP for +210%/262%/420% per SP. Ultimate 无限剑制: 900%/1125%/4500% target and 450%/562%/2250% others; +2 Charge (max 4).
- https://honkai-star-rail.fandom.com/wiki/Archer_(Currency_Wars) and the Fandom Bonds page — HSR-base Basic 100%, Charge Talent (ally attack: consume 1 Charge, 200% follow-up, restore 1 SP), and Magician unique bond (after Archer attacks gain 1 Charge; at 6 grant temporary matching equipment to 3 random squad characters; 3-star grants Privileged equipment).
- Official V4.4 notes: https://sr.mihoyo.com/news/165186 — Holy Grail Wish offers two missions on bond-level-up; rewards include Gold, Emblems, Destiny Components and Archer; Fate equipment includes Avalon and Enuma Elish. The exact mission list, wish rewards and Holy Grail equipment data are not yet transcribed in the repository.

Used: 5-cost Skill/Ultimate values, Circuit Connection rules, Magician unique bond. HSR-base Basic/Charge Talent are flagged additions. Magician temporary equipment is approximated with role-matched basic effects. Holy Grail run wishes are implemented with win/no-defeat/Gilgamesh/Archer missions and Gold/Archer rewards; Fate equipment (Avalon/Ea/Jewel Sword), Emblems, the full mission table and Skill Points bond effects are not modelled.

## Black Swan and Destiny Diviner sources

The biligame 5-cost Black Swan page, biligame Destiny Diviner bond page and Fandom Currency Wars pages were fetched on 2026-12-19:

- https://wiki.biligame.com/sr/%E8%B4%A7%E5%B8%81%E6%88%98%E4%BA%89/%E9%BB%91%E5%A4%A9%E9%B9%85?action=raw — 5-cost off-field, The Planet of Festivities + DoT + Destiny Diviner, Wind/Nihility. Skill 失坠，伪神的黄昏: 300%/375%/1500% target + adjacent, -20%/30%/40% DEF for 3 turns. Ultimate 沉醉于彼界的臂湾: 120 Energy, 500%/625%/2500% all, Revealed +25%/35%/50% DMG taken for 2 turns; Arcana does not halve while Revealed and each application adds 1 extra stack. Talent: 65% base chance 1 Arcana on battle entry, each DoT, and after squad attacks; Arcana ticks at enemy turn start for 300%/375%/1500% ATK plus 20%/25%/100% per stack, hits an adjacent target, halves after damage, ignores 20% DEF; squad +72%/90%/120% DMG.
- https://wiki.biligame.com/sr/%E8%B4%A7%E5%B8%81%E6%88%98%E4%BA%89/%E7%BE%81%E7%BB%8A/%E5%91%BD%E8%BF%90%E5%8D%9C%E8%80%85?action=raw — Destiny Diviner independent bond. Black Swan accumulates two battles then opens the Divination Room; first field can also open it. Cards: Assertion (5 Gold), Deep Arcana (5), Original Arcana (5), Agility (5), Lucky (5), Blank Card (0), Revelation (3-star). The card list/effects are transcribed from this page and the Fandom Bonds page.
- Fandom Currency Wars Bonds / Black Swan page — confirms the divination-card room structure and card list.

Used: 5-cost Skill/Ultimate/Talent values, Arcana tick and Revealed behavior, and the Divination Room card list. The 20% DEF ignore is direct damage, stack overflow is capped, Arcana is not treated as all four DoT types, and the 3-star Revelation card/advanced Fate cards are not modelled. Divination flags flow through `battleConfig.divination`; Agility adds a `runSpdBonus`; Lucky modifies 5-cost shop odds.

## Jing Yuan sources

The biligame 5-cost zero-sum Jing Yuan page was fetched on 2026-12-19:

- https://wiki.biligame.com/sr/%E8%B4%A7%E5%B8%81%E6%88%98%E4%BA%89/%E6%99%AF%E5%85%83?action=raw — 5-cost on-field, Xianzhou + AoE ATK, Lightning/Erudition. Zero-sum page lists two Talents: 斩勘神形 (Lightning-Lord starts at 5 segments and 300/300/500 SPD; each segment hits a random enemy for 175%/218%/875% ATK Lightning + 50% adjacent; +50 SPD per extra segment; at 15 segments acts immediately; resets after action) and 天人感应 (immune control; Skill/Ultimate adds 2/2/20 or 3/3/20 segments; after Lightning-Lord acts, advance Jing Yuan 50%/50%/80% and restore 1 SP).
- HSR base reference: Jing Yuan's Basic/Skill/Ultimate are added as flagged HSR placeholders because the 5-cost zero-sum page lists only Talents. The Xianzhou bond and its separate Lightning-Lord are not modelled.

Used: 5-cost Talent values and Lightning-Lord rules. HSR-base Basic/Skill/Ultimate are approximations; segment cap 15, Xianzhou/AoE ATK bond effects, control immunity and exact adjacency rules are not modelled.

## Bronya sources

The biligame 5-cost zero-sum Bronya page was fetched on 2026-12-19:

- https://wiki.biligame.com/sr/%E8%B4%A7%E5%B8%81%E6%88%98%E4%BA%89/%E5%B8%83%E6%B4%9B%E5%A6%AE%E5%A8%85?action=raw — 5-cost on-field, Belobog + Supreme Guardian + Bloodflame, Wind/Harmony. Belobog Skill: remove 1 debuff, immediate action, +57% DMG for 1 turn, target+self front strength +60%/75%/100% and Lucky Strike Rate +20%/25%/35% for 2 turns. Belobog Ultimate: squad +49% ATK and CRIT DMG equal to 15% of Bronya's CRIT DMG + 18% for 2 turns. Bloodflame Skill: consume 50% Max HP from target+self (not below 1), gain Coordinated Combat (+40%/50%/80% front strength +20%/25%/35% DMG, 2 turns). Bloodflame Ultimate: squad +49% ATK and same CRIT DMG, plus +5%/10%/15% Max HP.
- HSR base Basic (Windrider 100%) is added because the 5-cost page lists Skill/Ultimate forms only. The Supreme Guardian independent bond was added; Belobog/Bloodflame bond effects and exact form-selection UI are not modeled.

Used: Skill/Ultimate values for both forms and the 50% HP cost. Form selection is approximated from active bond levels (Bloodflame when higher, otherwise Belobog); Bloodflame Max HP is approximated with shields; memosprite targeting and exact bond effects are not modeled.

## Yunli sources

The biligame 5-cost zero-sum Yunli page was fetched on 2026-12-19:

- https://wiki.biligame.com/sr/%E8%B4%A7%E5%B8%81%E6%88%98%E4%BA%89/%E4%BA%91%E7%92%83?action=raw — 5-cost off-field, Wolf Hunt + Energy, Physical/Destruction. Energy 120/120, charge 1/3. Ultimate 剑为地纪，刃惊天宗: auto at full Energy; 480%/600%/2400% target, 240%/300%/1200% adjacent, 6 random hits of 200%/250%/1000%; gains 2 Sword Shields (max 3). Talent 闪烁: when a front-line ally is attacked, consume 1 Sword Shield, prevent the first target's damage and counter for 320%/400%/1600% + 160%/200%/800% adjacent. Energy: 12/12/60 after front/other off-field ally attacks, 20/20/120 after enemy attacks.
- The 2-cost 入画 Yunli page has an equipment talent; it is **not** part of the 5-cost zero-sum page and is not applied to the 5-cost remake.

Used: 5-cost Ultimate/Talent values, full starting Energy and 1/3 Sword Shield. Wolf Hunt/Energy bonds and exact first-target grouping are not modelled.

## Cyrene sources

The biligame 5-cost zero-sum Cyrene page was fetched on 2026-12-19 and is marked 施工中; it still provides the zero-sum Talent/Skill text. HSR references confirm the Ultimate/summon framework but the 5-cost Currency Wars page lists only Talent/Skill.

- https://wiki.biligame.com/sr/%E8%B4%A7%E5%B8%81%E6%88%98%E4%BA%89/%E6%98%94%E6%B6%9F?action=raw — 5-cost on-field, Night Demigod + Day Demigod + Beloved One, Ice/Remembrance. Talent 黄金铸成的史诗: Golden Blood characters gain Golden Epic 1/2/99 stacks and their empowerments scale with stacks; Cyrene starts with 9/9/27 Remembrance; first Ultimate activates all off-field Ultimates; Cyrene's talent damage buff applies to all off-field. Skill 盛放吧，来世的乐土: gain 3 Remembrance and deploy a 2-turn Zone; each squad damage instance deals an extra 21%/26%/31% True DMG. The page's table lists the twelve Golden Blood characters and their per-character empowerment deltas.
- HSR Cyrene references: Ultimate once per battle, Demiurge memosprite, 24 Recollection first Ultimate cost, permanent Zone. These are HSR-base context; the Currency Wars page lists only Talent/Skill.

Used: 5-cost Talent/Skill wording, 9/9/27 starting Remembrance, 1/2/99 Golden Epic stacks, +3 Skill gain, 24-cost Ultimate, 21/26/31% True DMG and the twelve-character Golden Blood list. All twelve per-character table rows are wired (Castorice, Hysilens, Trailblazer, Anaxa, Phainon, Cerydra, Evernight, Tribbie, Hyacine, Dan Heng, Aglaea and Cipher); Cipher's row uses Old Patron/recorded damage, while her own 1-cost base kit remains generic. Demiurge summon, Ultimate once-per-battle, DoT True DMG and exact off-field wording are not modelled.

## Night Demigod sources

- [Biligame Night Demigod bond page](https://wiki.biligame.com/sr/%E8%B4%A7%E5%B8%81%E6%88%98%E4%BA%89/%E7%BE%81%E7%BB%8A/%E5%A4%9C%E4%B9%8B%E5%8D%8A%E7%A5%9E) — 30/60/120/240% front/back strength at bond levels 2/4/7/9; Lunar Essence reward table. Only the combat strength bonus is modelled.

## Galaxy Ranger sources

- [Biligame Galaxy Ranger bond page](https://wiki.biligame.com/sr/%E8%B4%A7%E5%B8%81%E6%88%98%E4%BA%89/%E7%BE%81%E7%BB%8A/%E5%B7%A1%E6%B5%B7%E6%B8%B8%E4%BE%A0) — 8/16/28/30% DMG and SPD at bond levels 1-4, backline star scaling and level-4 action advance. Only the base member DMG/SPD buffs are modelled.

## IPC sources

- [Biligame IPC bond page](https://wiki.biligame.com/sr/%E8%B4%A7%E5%B8%81%E6%88%98%E4%BA%89/%E7%BE%81%E7%BB%8A/%E5%85%AC%E5%8F%B8) — 2/3 IPC: 30%/100% Off-Field Strength, 10%/25% Shield Strength, and +1/+3 Gold at normal battle/encounter node start.

## AoE ATK / Debuff sources

- [Biligame AoE ATK bond page](https://wiki.biligame.com/sr/%E8%B4%A7%E5%B8%81%E6%88%98%E4%BA%89/%E7%BE%81%E7%BB%8A/%E7%BE%A4%E6%94%BB) — 12/24/36/60% Lucky Rate and Lucky DMG at thresholds 3/5/7/9; Borrowed Ball mechanics.
- [Biligame Debuff bond page](https://wiki.biligame.com/sr/%E8%B4%A7%E5%B8%81%E6%88%98%E4%BA%89/%E7%BE%81%E7%BB%8A/%E5%87%8F%E7%9B%8A) — 20/60/120/250% front/back strength at thresholds 2/4/6/8; Lihuo mechanics.

Only the member stat components are modelled for these two bonds.

## Quantum Resonance / Bloodflame sources

- [Biligame Quantum Resonance bond page](https://wiki.biligame.com/sr/%E8%B4%A7%E5%B8%81%E6%88%98%E4%BA%89/%E7%BE%81%E7%BB%8A/%E9%87%8F%E5%AD%90%E5%90%8C%E9%A2%91) — 15/30/60/100% enemy DMG taken at thresholds 2/3/4/5.
- [Biligame Bloodflame bond page](https://wiki.biligame.com/sr/%E8%B4%A7%E5%B8%81%E6%88%98%E4%BA%89/%E7%BE%81%E7%BB%8A/%E7%87%83%E8%A1%80) — 10/20/30/45% Max HP and 10/25/40/60% DMG at thresholds 2/4/6/8; arena and shield-conversion mechanics.

Only the stat/vulnerability components are modelled.

## Skill Points sources

- [Biligame Skill Points bond page](https://wiki.biligame.com/sr/%E8%B4%A7%E5%B8%81%E6%88%98%E4%BA%89/%E7%BE%81%E7%BB%8A/%E6%88%98%E6%8A%80%E7%82%B9) — team SPD 12/24/40/80%, team DMG 12/24/48/80%, max SP +2/+3/+4/+5 at thresholds 2/4/6/8; SP lottery.

Only the stat/max-SP components are modelled.

## Belobog / Stellaron Hunters sources

- [Biligame Belobog bond page](https://wiki.biligame.com/sr/%E8%B4%A7%E5%B8%81%E6%88%98%E4%BA%89/%E7%BE%81%E7%BB%8A/%E8%B4%9D%E6%B4%9B%E4%BC%AF%E6%A0%BC) — 36/72% member DMG; Creation Engine summon/charge.
- [Biligame Stellaron Hunters bond page](https://wiki.biligame.com/sr/%E8%B4%A7%E5%B8%81%E6%88%98%E4%BA%89/%E7%BE%81%E7%BB%8A/%E6%98%9F%E6%A0%B8%E7%8C%8E%E6%89%8B) — 24/48/80% member DMG and 12/24/36% Max HP at thresholds 2/3/4; Star Hunter mechanics.

Only the member stat components are modelled.

## Xianzhou / Wolf Hunt sources

- [Biligame Xianzhou bond page](https://wiki.biligame.com/sr/%E8%B4%A7%E5%B8%81%E6%88%98%E4%BA%89/%E7%BE%81%E7%BB%8A/%E4%BB%99%E8%88%9F) — member 20/40/80/200% front/back and 8/16/32/60% SPD; Lightning-Lord summon.
- [Biligame Wolf Hunt bond page](https://wiki.biligame.com/sr/%E8%B4%A7%E5%B8%81%E6%88%98%E4%BA%89/%E7%BE%81%E7%BB%8A/%E7%8B%BC%E7%8B%A9) — member 15/30/50/90% front/back; BorisIn summon, EXP and evolution.

Only the member stat components are modelled. Thresholds remain the project's 4.6 values.

## Galactic Voyager sources

- [Biligame Galactic Voyager bond page](https://wiki.biligame.com/sr/%E8%B4%A7%E5%B8%81%E6%88%98%E4%BA%89/%E7%BE%81%E7%BB%8A/%E6%98%9F%E9%97%B4%E6%97%85%E4%BA%BA) — per-character stats (Argenti, Evanescia, Dr. Ratio, Luocha, Welt; Sparxie's rotating stat) and 100/120/145/175/210/250/300% scaling. The first three thresholds and character stats are modelled.

## Express Cohort sources

- [Biligame Express Cohort bond page](https://wiki.biligame.com/sr/%E8%B4%A7%E5%B8%81%E6%88%98%E4%BA%89/%E7%BE%81%E7%BB%8A/%E5%88%97%E8%BD%A6%E5%90%8C%E8%A1%8C) — 20/40/60% team front/back strength for thresholds 2/4/6; Astral Express summon, action advance and defense shred.

Only the team stat component is modelled.

## Planet of Festivities sources

- [Biligame Planet of Festivities bond page](https://wiki.biligame.com/sr/%E8%B4%A7%E5%B8%81%E6%88%98%E4%BA%89/%E7%BE%81%E7%BB%8A/%E7%9B%9B%E4%BC%9A%E4%B9%8B%E6%98%9F) — Superstar selection; member effects.
- [MiHoYo Planet of Festivities page](https://bbs.mihoyo.com/sr/wiki/content/6239/detail) — Black Swan 5/10/15/20/28% per 5-cost, Robin 10/20/30/40/55% Lucky Rate, The Dahlia 12/24/36/48/66% Break Effect and 4/8/12/16/22% healing, Sparkle 1/2/3/4/5 SP and 12/24/36/48/66% damage, Sunday 24/48/72/96/132% to the first on/off-field member.

The player selects the Superstar via the run bond rail; the highest-cost active Planet member remains the automatic fallback.

## Equipment sources

- [HSR Knowledge Base equipment index](https://ganmayou2333.github.io/hsr-knowledge-base/pages/%E8%B4%A7%E5%B8%81%E6%88%98%E4%BA%89/%E8%A3%85%E5%A4%87%E5%9B%BE%E9%89%B4.html) — 10 basic items, all 36 advanced recipes and their stat/effect table. Used for the full advanced catalog and recipe ingredients; unique effects are now hooked in combat.
- [Biligame equipment list](https://wiki.biligame.com/sr/%E8%A3%85%E5%A4%87%E4%B8%80%E8%A7%88) — Eye for an Eye's 300% DEF front-line shield and 250% pre-hit-shield non-lethal reflection; Lv. / privileged variants.
- [Biligame Roller Skates](https://wiki.biligame.com/sr/%E8%BD%AE%E6%BB%91%E9%9E%8B) — confirms Roller Skates + Red Gem = Day Demigod Emblem.
- [Biligame Folding Knife](https://wiki.biligame.com/sr/%E6%8A%98%E5%8F%A0%E5%B0%8F%E5%88%80) — confirms Folding Knife + Red Gem = Xianzhou Emblem.
- Bond Emblem pairings follow the paired source order for the 8 basics against the 8 faction emblems and 8 class emblems; the Roller Skates and Folding Knife pairings were spot-checked on the individual Biligame item pages. Remaining pairings should be re-confirmed in-game when possible.
- [Biligame Currency Wars index](https://wiki.biligame.com/sr/%E8%B4%A7%E5%B8%81%E6%88%98%E4%BA%89) — season rules and earlier equipment/bond references.

## Extraction plan

1. Pin a revision from inside the 4.6 window before reading a page: Gachabase `release/4.6.0` URLs, Biligame `rvstart`/old revision, or Fandom old revision.
2. Copy tables into a staging file, map Chinese names to repository names, and record the revision timestamp next to each extracted block.
3. Fill the biggest gaps first: star stat tables, Bond thresholds/effects, Strategies, Environments, equipment.
4. Only then set `provenance: "verified"` with the source URL and revision in a per-entry source note. Keep `documented` or `placeholder` when the value cannot be pinned.
