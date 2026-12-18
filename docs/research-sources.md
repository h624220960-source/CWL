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

## Extraction plan

1. Pin a revision from inside the 4.6 window before reading a page: Gachabase `release/4.6.0` URLs, Biligame `rvstart`/old revision, or Fandom old revision.
2. Copy tables into a staging file, map Chinese names to repository names, and record the revision timestamp next to each extracted block.
3. Fill the biggest gaps first: star stat tables, Bond thresholds/effects, Strategies, Environments, equipment.
4. Only then set `provenance: "verified"` with the source URL and revision in a per-entry source note. Keep `documented` or `placeholder` when the value cannot be pinned.
