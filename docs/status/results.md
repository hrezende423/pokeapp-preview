# Results: Waves 2-4 V1 — W2-1 universal search, 2026-12-19

Branch `feature/universal-search`, from `main`. No mockup (the search panel is not a new screen).

| Area | Change |
|---|---|
| Categories | Berries, Natures, Egg groups, Trainers join Species, Moves, Items, Abilities, each from its dex's own list in `entrySources.ts` (`berryEntries`, `natureEntries`, `eggGroupEntries`, new `trainerSearchEntries` + `trainerGamesInScope`). |
| Trainers | The Trainer Dex's own rows (`trainerEntries`) for every game of the generation with trainer data, "unused" records left out; the partitions load on the first keystroke (cached, precached by the worker). A hit shows its game name as label text and opens the Trainer Dex on that game (`setGameInGeneration`), not the trainer (default 14). None under "All". |
| Panel | At least 22rem wide on desktop (right-aligned); on a narrow window it keeps the input's width and a hit wraps. The trainer names were cut to one letter. |
| Suite | `verify:search`: static section now 8 lists, each defined once and imported by the search; new W2-1 section (Gen 4 Oran/Adamant/Fairy/Cynthia, click-through to Platinum and to the nature's entry, Gen 1 empties, Brock in RB/Y only, Gen 2 Oran, nothing under All). The four original leak proofs count the original four groups. |

Assumptions:
- Berry names come from the linked item, as the Berrydex shows them (`berryName` moved to `dex/berryName.ts` so the search can share it): so Gen 2's "Berry" reads "Oran Berry", as in the Berrydex today.
- Natures and egg groups keep the `#id` prefix the other dex hits have; trainer hits show their game instead of a number.
# Results: Waves 2-4 V1 — U-2 hatch steps, 2026-12-19

Brief `docs/briefs/waves-2-4-v1.md`; the owner took every default of the question batch (2026-12-19).
Branch `feature/hatch-steps`, from `main`. No mockup (no new screen).

| Rule | `src/data/hatchSteps.ts`, one row per game, from the pret routines: GS/C 256 steps per cycle, hatching as a check takes the counter to 0 (global step counter, so "up to"); RS/FRLG/E 256, hatching one check later, exact from collection; DP/Pt/HGSS 255, same. Flame Body / Magma Armor: Emerald and all of Gen 4 (pokeemerald `GetEggCyclesToSubtract`, pokeplatinum, pokeheartgold, pokediamond overlay 05). |
| Data | Marill and Azumarill take 20 cycles in Gen 2 (pokecrystal base stats); every other Gen 2-4 value equals PokéAPI's (checked: 251 pokecrystal files, 385 pokeemerald species, 493 pokeheartgold `personal.json`). |
| Screens | Species page Info: "20 cycles · 5,355 steps · 2,805 with Flame Body" (the generation's default game; "up to" in Gen 2). Compare's Hatch steps row: the generation's default game. Breeding chain: the target's steps for the picked game. |
| Suite | new `verify:breeding` (browser-free, 24 checks: every Gen 2-4 game literal, Flame Body, Gen 1/Colosseum/XD/Gen 5+ give none, Marill Gen 2); `verify:species-page` and `verify:tools` assert the screens. |

Assumptions:
- **No steps past Gen 4.** Gen 5+ is outside the mechanics scope and has no disassembly to cite, so the species page shows the cycles alone there (it showed 255 × cycles, wrong for them anyway).
- **Gen 4's 230-step dates are not shown.** 12 dates in Platinum, 15 in HGSS (`Daycare_GetEggCycleLength`; e.g. 112 = Jan 12, though the source comment says Jan 1). The ordinary 255 is the figure; the rule file records the exception.
- The Gen 2 figure is an upper bound ("up to"): the step counter there is global and never reset, so the first cycle is anything from 1 to 256 steps.
- The species page uses the generation's default game (as every other per-game field on Info), not the Learnset tab's game row.
- 390px: the species page at phone width is the parked phone layout, unchanged; only the 1440 views were judged.

# Results: Frontier set table, IV slider + Lv. 50 / Open toggle, final stats only, 2026-12-18

Branch `feature/frontier-iv-slider`, from `main`. Owner's request; no mockup.

| Columns | Set · Pokémon · Item · four Moves · Nature · HP Atk Def SpA SpD Spe (final stats). Base stats and EVs dropped; one header row. |
| IV slider | 0–31, the shared Build Form slider (`RangeSlider`), its tokens set from semantic ones (fill is `--color-border-strong`, not the accent). Seeded 31 in the Sets view, the trainer's own IVs in a pool. |
| Level toggle | Lv. 50 / Open Lv. recomputes the stats; it never filters the sets. |
| Sideways scroll | The list view turns on the shell ScrollArea's `horizontal` axis (as the Pokédex list), so the drawn bar sits in the frame; the table has no scroller of its own. Layout state moved up to `SetsTrainersPage` for that. |
| Suite | `verify:frontier-reference`: header, set #0 at IV 0 (121/35/38/66/35/31) and at Open (264/96/105/159/96/86) by hand, 882 rows under Open, the sideways bar in view at 1000px, none in grid. |

Assumptions:
- **Open Level is shown at Level 100.** In game it is the player's highest level, never below 60 (`GetFrontierEnemyMonLevel`), so it has no one value; the caption says so.
- The slider and toggle reset when the table remounts (Grid and back, another trainer).

# Results: Frontier Sets & Trainers, every set shown + Grid/List, 2026-12-18

Branch `feature/frontier-sets-list`, from `main`. Owner's request; no mockup (owner: "base it on the existing pages").

| Sets | Every set at once: "Show more" and the 24-card page are gone. |
| Trainer pool | Every set at once: "First 12" and "Show all N" are gone. |
| Grid / List | The Pokédex's Grid/List switch (`ToggleSwitch`) in the Sets controls and above each trainer pool; one choice shared by both. Grid is the cards as before. |
| List view | `SetsTable.tsx`: Bulbapedia's set table, text only (no sprites): Set · Pokémon · Item · four Moves · Nature · Base stats (6) · EVs (6) · Stats at Lv. 50 (6). Every header but Moves sorts. |
| Suite | `verify:frontier-reference` sections 5–6: no paging, the list view, set #0's final stats by hand, header sort, the pool table at the trainer's IVs. |

## Assumptions

- **No ability column**: a Gen 3 Frontier mon's ability is the personality's low bit (pokeemerald `CreateBoxMon`), and the personality is rolled for the nature, so it is random.
- **Final stats at Level 50**: Open Level scales to the player's highest level (60+), so there is no one level to print. IVs: 31 in the Sets view (the best a set rolls; the IV depends on the trainer that draws it), the trainer's own IV in a trainer pool. The table's caption says so.
- Open Level-only sets are marked "Open" after the set number in the list.
- Moves are plain text (Bulbapedia's type-coloured cells would be fills, which the design system forbids).
# Results: Pokédex BST range + Rarity drop-down; no link underlines, 2026-12-18

Branch `feature/pokedex-rarity-bst-links`, from `main`. Owner's request.

| Pokédex filters | "Base stat total" range, first in Base stats (placeholders 175–720). Rarity is a drop-down of checkboxes, Common · Legendary · Mythical · Baby, OR-ed: Common alone excludes the other three. |
| Filter model | `MultiFilter.presentation: 'dropdown'` draws a multi as a select-shaped trigger over checkboxes (`CheckDropdown` in FilterPanel). Same value and matching as the middot row. |
| Links | Every link underline removed: species-page egg groups and learnset moves, species-card egg groups on hover, Frontier `.bf-link` hover, Damage calc `.dcalc-link`, Team Matchup `.tm-link`, Type Coverage "clear", credit-line anchors. Hover colour changes stay. |
| Suites | dex-filters (BST, Rarity), species-page (move link has no underline), frontier-reference (link has no underline at rest or hover). |

## Assumptions

- "Common" = not legendary, not mythical, not baby (each species has exactly one rarity).
- Underlines that mark a selected state (Type Coverage's filter, tabs) and field underlines are not links and stay.
- `verify:team-builder` fails 2 checks on this machine because Chrome now serialises `justify-content: flex-start` as `flow-start`; the card positions are unchanged. Not touched by this branch.

# Results: Battle Frontier redesign (all pages but the Challenge Tracker), 2026-12-15

Branch `feature/frontier-redesign`, from `origin/main` at `a76ff7d`. Mockups `public/mockups/frontier-redesign-*.html`,
approved as drawn. Nothing pushed or merged. The tracker's game filter is its own branch
(`feature/frontier-tracker-game-filter`).

## What changed

| Facilities | Index of facilities (image, one sentence, Formats/Brain), an article per facility (lead, BP one line per format, infobox with image + 4 facts, the Brain with its teams), the shared rules one click down. Emerald and Platinum/HGSS. FireRed/LeafGreen: a notice pointing to Trainer Hill & Tower. |
| Brains | A rail of Brains, one at a time; facts as key-value rows; Silver and Gold teams as cards. Noland's rental ranges behind a disclosure. |
| Sets & Trainers | Sets as cards, 24 at a time ("Show more"); a trainer list beside the selected trainer's pool (first 12, "Show all"). Streak lookup unchanged. |
| Trainer Hill & Tower | Article layout (rule, prize list, infobox with image); the record and attempt log kept; floors as disclosures (1–2 open). |
| Team cards | `team-builder/ui/FrontierMemberCardV2` (+ `frontierBuild.ts`) draws the signed-off `MemberCard variant="compact"` unchanged, in the Team Library's `.tb .tb-team-members` host: 127px. |
| Images | 15 Bulbapedia files in the `frontier-art` release of `pokeapp-sprites`, runtime-cached by the existing artwork rule. |
| Suite | `verify:frontier-reference` sections 2b–6 rewritten for the new layout (254/254). |

## Table audit

- Dropped: the per-facility 12-row fact block (now 4 infobox facts), the per-facility "Brain team" row, the team tables (Pokémon/Item/Nature/EVs/Moves) on Brains, Facilities, Sets, Trainers and Hill/Tower (now cards plus the detail strip), the 6-column trainers table (now a list).
- Kept, one click down: Symbols / Prints, Level rules, Banned species, BP shop (shared view); Noland's rental ranges (disclosure); the Hill/Tower record and attempts (they are the user's own data).

## Assumptions

- Brain teams in the bundle have no ability slot (pokeemerald's Brain mons store none), so their cards show the nature only; Frontier sets likewise. Nothing invented.
- The cards draw official artwork (MemberCard's own choice), not the game sprites the tables used. Still static, so the owner's "no animated sprite" rule holds.
- BP: a table that climbs by one to a cap reads "1 for set 1, +1 each set, 15 from set 15 on"; every other table keeps its exact runs.
- Sets page size 24, trainer pool first look 12 (the mockup drew 18 and 12).
- The index's images share one credit line; each article's image carries its own.
- Trainer Hill & Tower keeps the record table and attempt log, which the mockup did not draw.

## Checks

- `verify:frontier-reference` 254/254: index/article/shared for Emerald and Gen 4, every BP spot check against the disassembly kept, all 15 image URLs answer 200, cards 127px and `MemberCard`/`teamBuilder.css` untouched, accent ≤ 2, no shadow, 390 px fits.

# Results: Battle Pike tracker (Emerald), 2026-12-05

Branch `feature/frontier-pike-tracker`, based on `preview-all` at `e4f3964`. That is the only branch holding both
tracker document v2 (S3, `feature/frontier-tracker-games`) and the Pike odds tool #24 (S7, `feature/frontier-pike-odds`);
neither is merged to main. Nothing pushed or merged.

## Owner review, 2026-12-06: door first, nothing else

The hallway panel keeps only **the door taken**, then **the room found** (with its chance, from the odds tool) and **what happened in it**: the Pokémon battled, the wild ones met, the status, the heal. Removed: the party step, the hint step, the hallway note (open and edit), the log's Hint column and the home's hinted-door table. Consequences, logged:
- The party is no longer recorded (`PikeHallway.party` is optional). A stored one is still checked. The room chances and the expected frequencies use the party the game most likely left (`partyAt`).
- Refusals that needed the party (healing off, a Double with one able, the status room with no one free) apply only to a stored party. Party-free ones stay: a heal room in a challenge's first hallway (healing always starts off, `BattlePikeCorridor` line 14), the status room's targets per door, the wild room's species, Lucy, detail in the wrong room. Done-when 3's "odds tool's wording" now holds in the model, for a stored party; the panel can no longer produce that refusal.
- Hints stay in the model (old data, the hand-computed checks) but are never asked.
- **"Not seen" is a checkbox** to the right of a Single or Hard trainer's 2nd and 3rd pickers (the first always comes out; a Double's two always do). The trainer pickers offer no "Unknown". Ticking the 2nd ticks the 3rd; unticking the 3rd unticks the 2nd. Stored as `species: null`; a slot not filled yet has no `species`. Lucy's three pickers are unchanged (Unknown stays in their list).

## What changed

| Step 0 | `docs/status/frontier-pike-tracker/sources.md`: each room type -> the facts it exposes, with file:line at the pokeemerald pin `c925b84`. |
| Model (`tracker/model.ts`) | `Battle.pike` (the hallway) and `Run.openHallway` (the one being logged). `pikeProblem` / `pikeHallway` validate; `stateProblem` comes from `tools/pike/pikeMath.ts`. A hallway is logged at the game's room number (`nextPikeN`); a cleared hallway counts two rooms. The outcome text reads "N rooms cleared" for the Pike. |
| Document | v2 -> v3 (`v2ToV3`: a pure stamp, every v2 field kept). Registered in `trackerStore.ts`. Committed v2 fixture: `docs/fixtures/bf-tracker-v2.json`. |
| Rules (`tracker/pike.ts`, `tracker/pikeData.ts`) | Open, close, edit and refuse a hallway. The party default follows the game. Totals; insights (the expected values come from `hintOdds` / `otherDoorOddsByHint` / `unhintedDoorOdds`); the odds-tool prefill. Wild room species by streak header. |
| UI (`tracker/PikePanel.tsx`, `TrackerPage.tsx`, `tracker.css`) | Pike run: open hallway (party · hint · door · room with its chance · detail), Next hallway / Lost here, note, retire. Hallway log with Edit (checked on Save) and Undo. Run totals. Pike insights on home. The stats panel counts rooms for the Pike. |
| Odds tool (#24) | Prefill only: `tools/pike/pikeHandoff.ts` (the Damage Calculator's one-shot handoff pattern), read by `PikeTool.tsx` state initializers. |
| Suites | `verify:frontier-tracker` A12 (model) and B14 (browser), plus Pike screens in B10 (themes) and B11 (narrow). `verify:store` §7 (v2 fixture, export -> import, sync row). Version-2 assertions moved to 3 in `verify:store`, `verify:frontier-tracker` and `verify:frontier-reference`. |

## Done when

1. **Full run, edited, survives reload, export/import, sync shape.** B14 logs 14 hallways in the app, including every room-type path and Lucy at room 28. It edits room 4, reloads mid-hallway, and round-trips the account menu's Export -> Import with identical stored bytes. `verify:store` §7 covers export -> import with a hallway and an open hallway, the sync row `{ name, version: 3, data }` read back through `migrate`, and the first sync's merge.
2. **v2 opens as v3, old runs intact.** `bf-tracker-v2.json` holds Dome, Factory, Pyramid with an open floor, a Pike run logged as battles, Hill, Tower, Platinum and an unknown field. Read from storage and imported, it equals the file at schemaVersion 3. Reading writes nothing; a v4 file is refused.
3. **Impossible entries refused in the odds tool's wording.** A party state is refused with `pikeMath.stateProblem`'s own text (asserted against the function and as a literal, in Node and in the browser). 15 more refusals, each a literal, each leaving the document unchanged.
4. **Observed vs expected, ≥ 3 hand-computed assertions.** A12 has 7 (arithmetic below). B14 checks that the home table renders the model's numbers.
5. **Gate.** `npm run check -- --since preview-all`: see Checks.

### Hand-computed insight values (A12)

Five hallways; party "3/0/off" = 3 able, none statused, healing rooms off.
- H1 People→1, door 1, 3/0/off: hinted People with healing off -> Single only (1).
- H2 Pokémon→2, door 1, 3/0/off: another door -> Single, A person, Status, Double, 1/4 each.
- H3 no hint, door 3, 2 able / 1 statused / healing on: every room 1/8 (hinted 1/8 each; unhinted 6 of 8 hints allow it, ×1/6 = 1/8).
- H4 Nostalgia→2, door 2, 3/1/on: Status 1/2, Heal one or two 1/2.
- H5 Pokémon→3, door 3, 3/0/off: a Hard battle is never hinted with healing off -> Wild 1.
- Expected: Single 1 + 1/4 + 1/8 = 1.375; Status 1/4 + 1/8 + 1/2 = 0.875; Wild 1/8 + 1 = 1.125; Heal one or two 0.625; Double 0.375; Hard 0.125; Full heal 0.125. Sum 5.
- Hinted door taken 3 times: heal expected 0 + 1/2 + 0 = 0.5, wild expected 1.
- No hint, fresh party: the door is the hinted one 1/3 of the time. Single = (1/2)/3 + 2/3 × 7/60 = 11/45; Status = 8/45; Hard = 7/60.

## Assumptions and decisions (logged, not asked)

1. **A hallway is one Battle at the game's room number `n` (2, 4, …, 28).** The game counts two rooms per door choice (`battle_pike.inc`). The tracker's Pike unit was already "room" (14 per challenge, Lucy at 28, BP per 14), so the loader, `brainAt`, labels and BP read it unchanged. A cleared hallway counts 2 in `wins`. A v2 Pike battle (no `pike`) still counts 1, so old runs keep their meaning.
2. **Party state is stored as `statusCount` (0 to able), not the brief's `anyStatus` boolean.** The odds need "at least one able with no status" (`anyHealthy`), which `anyStatus` alone cannot give. `anyStatus` is `statusCount > 0`.
3. **Lucy's room is stored as `room: 'brain'`** (`PIKE_ROOM_BRAIN`), a 9th value beside the 8 room ids. Whether she is due is derived from the loader at the symbols held, never typed. Her three are `Battle.opponents` and the symbol comes from the loader, as for Brandon.
4. **Detail by room** (sources.md):
   - Single and Hard: one trainer with three Pokémon.
   - Double: two trainers with one Pokémon each (`FillFrontierTrainersParties(1)`).
   - Wild: a list of encounters, possibly empty, since an encounter is random.
   - Full heal: nothing, always the whole party.
   - NPC: nothing. The person has no effect, and which of 25 sprites it was cannot be filled reliably, so it was dropped.
   - The hallway's W/L is the room's result.
5. **The party defaults as the game leaves it** (`partyAt`): fresh at each challenge's first door; after a full heal or a won Hard battle the party is healed with healing rooms off; after a person, nothing changes; a status room adds its hits; after anything else healing rooms come on. The owner corrects it with a tap.
6. **Expected room frequency** sums the odds tool's chance per logged hallway, by case: hinted door taken (conditioned on the hint's category), another door, or no hint (1/3 hinted + 2/3 unhinted). Lucy's hallways are left out because every door is hers.
7. **Editing a logged hallway uses a draft and Save** (checked like closing), not "every tap saves" as for the open hallway. An edit can pass through impossible states on the way. LogAdd's local state plus a commit button is the existing pattern.
8. **No mockup.** The brief asked to copy the Pyramid panel with no new pattern, so the panel reuses its regions and classes. The owner's mark-up is still welcome.
9. **The odds tool's only change is the prefill.** The link sets the tool's own inputs: healing, the three slots' conditions, the streak at the hallway (`n - 2`) and the symbols held.

## Checks

- `npm run check -- --since preview-all`, first run: typecheck, lint (12 files), build, frontier-data, **frontier-tracker 402/402**, infra, store, **tools 350/350** PASS. Two failures outside this change:
  - `verify:app`: "returning to heartgold-soulsilver triggers 0 data fetches". Three Gen 5–6 learnset files (black-2-white-2, x-y, omega-ruby-alpha-sapphire) were fetched on a page switch.
  - `verify:frontier-reference`: 238/239, the 882-row scroll p95 was 57 ms against a 50 ms limit.
  - On the base (`e4f3964`, a sibling worktree): `verify:app` fails the same check (it fetched x-y, omega-ruby-alpha-sapphire and sun-moon learnsets): **pre-existing, not this change**, left alone. `verify:frontier-reference` passed there 239/239.
  - Re-run on this branch: `verify:frontier-reference` **239/239** (scroll p95 36 ms). The 57 ms was machine timing. One attempt in between timed out loading the dev server (cold start), before any check ran.
  - `verify:frontier-tracker` re-run after the screenshot additions: **402/402**.
- So everything this change touches passes. The gate as a whole stays red only on `verify:app`'s pre-existing learnset fetch, which fails on the base too.
- Screenshots: `docs/status/frontier-pike-tracker/`, light and dark at 1440 px (open hallway, log, home, insights) and 390 px. Also the refusal, Lucy, an edit, and the odds tool prefilled.

## Tracker "Show artwork" (2026-12-17)

- The box lives in every Emerald run head (the Gen 4 tracker has no species pickers).
- Off by default; stored per device under `pokeapp:tracker-artwork`, outside the tracker document, so not exported or synced.
- Blank silhouette = Tabler `IconPokeball` in `--color-border-strong`.
- Picks still clear on reload as before (the log row is local until logged); only the box persists.

## Less text (2026-12-19, `feature/less-text`)

Owner: "too much text… at least half can go… explanations inside an info icon, not in plain sight". Poképedia excluded for now; the Glossary keeps its text.

- New `InfoTip` (ds, `design-system/components/info-tip.md`): Tabler info icon; hover, keyboard focus or a tap opens it; Escape, a tap elsewhere or a scroll closes it. The panel is portalled to `<body>` (no scroller clips it, paragraphs can sit behind a heading) and stays in the DOM, hidden.
- Moved behind it: Team Matchup's notes on every tab (Matrix cell legend, Speed modifiers per gen, damage method, Monte Carlo method, Scan columns, Gauntlet healing rules, Switching "Safe"…); calculator and tool method notes; the Tools index blurbs; Frontier facility rules, Noland's team, the Castle/Pike mechanics, the HGSS caveat (a short line stays in sight).
- Shortened in place: long labels and their parentheses (Item Clause, Nuzlocke mode, Residual damage, Battle number…), empty states, result lines.
- Kept in plain sight on purpose: values, names, controls, errors and validation messages, warnings that change the answer, the image credit.
- Not touched: the frozen Team Building screens (Team Display, Library card, coverage panel, Build Form), the Poképedia.
- Measured on 86 screens (empty state, Gen 4): explanatory sentences in plain sight 47 sentences / 946 words → 13 / 231 (−76%); the 13 left are data or short states. With a real team vs Champion Cynthia: Matrix 483 → 372 visible words, Speed 218 → 149, Outcome 140 → 69, Scan 119 → 70, Gauntlet 133 → 103. All visible words across the 86 screens: 11,543 → 10,353; the rest are labels, names and values, which stay.
- Assumption: the Damage Calculator's result sentence (Showdown style) and its rolls are values, so they stay; only the "Move N" captions, the DV notes and the reasons were cut.
- The Journal is gone from the Scenario links ⓘ wording (dropped feature); the stored link field is unchanged.
- Parallel work seen in this working tree, not mine, left uncommitted: the Nuzlocke Tracker (`src/modules/nuzlocke/`, curated nuzlocke data, CLAUDE.md lines naming it the fifth selector exception and a phone-first exception).
- Team Building (owner, 2026-12-19: "yes" to the locked screens). Measured with seeded teams: My Teams, the Team Display, the Build Library and the Build Form show no explanatory sentence in plain sight (move lists only, and the Build Form already keeps its notes in label tooltips, `LabelTip`, by the owner's 2026-10-04 design). Cut: the team coverage panel's empty state ("No weaknesses, no immunities."), the transfer modal's two notes (the lossy-export reason behind an ⓘ). Layout, sizes and the confirmation dialogs unchanged.
- `verify-team-builder`: Chrome 159 reports `justify-content: flex-start` as `flow-start`; the two Team Display alignment checks accept both (owner, 2026-12-19).

## U-1 Settings (2026-12-19, `feature/settings`, stacked on `feature/less-text`)

- Base generation: localStorage `pokeapp:base-generation`; the account menu's pick: sessionStorage `pokeapp:generation` (survives a reload, not a new visit). A device with the old localStorage pick adopts it as its base once, then the old key is removed.
- `verify-app`'s "a new tab opens on the stored generation" now reads "a new tab is a new visit: it opens on the base generation" (owner default 11b).
- Settings rows are hairline bands of `div`s with `span` names: the old global `.panel section` / `.panel h2` rules would add a border and capitals otherwise.
- Settings are device preferences (like the theme): not a synced document, not in the export.
- Stacked on `feature/less-text` because it uses the ⓘ (InfoTip).

## W2-2 Offline (2026-12-19, `feature/offline`, stacked on `feature/settings`)

- The warm-up keeps a small external store (`getOfflineState` / `subscribeOffline`) that Settings reads; `downloadNow()` runs it past the data-saver skip (owner default 15).
- States: Checking… (the 4 s before the warm-up starts), N / 18 files with a bar, Gen 1–4 ready · Gen 5–9 not stored + Download now (data saver, or the connection dropped), Ready offline, Not available offline.
- `public/data/curated/*.json` joined the precache.
- Fixed in passing: `verify-offline`'s "no sprite or artwork is precached" matched `mockups/frontier-tracker-artwork.html` (already on main) by substring; it now matches a path segment.
- Found, not fixed (not this slice): an open species page keeps the game it opened on across a generation switch (Gen 1 Pikachu page → switch to Gen 9 → still the Yellow learnset). Reproduced on `feature/less-text` too, so it is on main. The offline suite reloads after switching.
## Nuzlocke tracker, slice 1 (`feature/nuzlocke-encounters`)
- Built: Run home, Areas board + per-area page (all methods on one page, grouped by method), Species coverage, Unlocks; Emerald only (`NUZLOCKE_GAMES`). Run = append-only event log; document `nuzlocke` (key `pokeapp:nuzlocke:v1`, `sync:false`).
- Assumption: board "waiting" = no wild method open but a locked one still unused. An area whose first encounter is already caught is "done" even with locked methods left, unless the per-method clause is on.
- Assumption: added "Undo last entry" and "Mark dead" (not in DESIGN.md), needed to correct mistakes and to feed the graveyard before slice 2.
- Open: Repel rule per game is unverified (`repel.ts`); `feebas-tile-fishing` has no unlock; curated areas artisan-cave, mirage-island, roaming-hoenn are `verified:false`.
- Fixed in browser pass at 390 px: the shell nav covered the last row (`.nz-page` bottom padding) and the log sheet (now a portal to `<body>`).
- Checked: tsc, eslint, `verify:curated`, `verify:nuzlocke` 36/36 (run from a Linux copy); browser: save a catch, reload persistence, Old Rod unlock (open areas 38 → 62), species tabs, `?layout=1`, dark theme, no shadows, no horizontal scroll. Not run here: `npm run check -- --since <base>` (Windows tooling), offline.

## W4-4 Glossary (2026-12-19, `feature/glossary`, stacked on `feature/offline` + `feature/universal-search`)

- 42 terms in 7 categories (owner default 16), each with a `source` (Bulbapedia page; pret routines for the egg cycle) and, where the meaning differs, a note per generation. The schema now requires `category` and `source`; `related` links terms. Generations whose definition holds as written have no note; equal notes merge in the entry ("Gen 6–9").
- Gen 2 sleep length and Gen 5+ egg-cycle steps are left without a note rather than guessed.
- A term's dex number is its place in the id-sorted list; the entity ref is `glossary:<id>` and its deepLink is page-only (like Collection and Trainer Dex). In-app links (search, see also, species labels) open the exact term.
- The Glossary keeps its definitions in plain sight: the owner's "obvious exception" to less text. The source sits behind an ⓘ.
- The global search's empty state is now one line ("No match for “…”"); `verify-search` asserts that instead of the four category names.
- `StatRow`'s label may now be a node (a link); no locked screen uses it.
- Suite routing: `npm run verify:ds` is `verify-design-system.mjs` (my earlier loop ran a non-existent `verify-ds.mjs` for U-1); re-run here, on a branch that includes U-1: PASS.

## W2-5 Breeding Planner tabs (2026-12-19, `feature/breeding-gaps`, stacked on `feature/glossary` + `feature/hatch-steps`)

- Tabs (owner default 18): Compatibility (default), Egg moves, Ditto, Rules, Egg groups, all inside the tool's game row. The tool is now titled "Breeding Planner" (the nav already said so).
- Compatibility works at species level: Undiscovered never breeds (its evolution is offered instead), two Ditto never breed, a genderless species only with Ditto, two lines that are only ever one gender cannot pair, otherwise a shared egg group. The Egg is the mother's line at its lowest stage; incense babies (2 in Gen 3, 9 in Gen 4) show as "Marill (Azurill with Sea Incense)".
- Egg moves takes up to four moves (default 20); each gets its chain, and "Together" names direct fathers that learn two or more of them. The chain rows now read names and arrows only; the "a male must hatch knowing it" meaning is in the ⓘ.
- Ditto: its rules behind an ⓘ, its locations in the game from the encounter data.
- Rules: one table across the four Gen 2–4 rule columns, the game's column in the default ink (default 19). Steps and Flame Body read `src/data/hatchSteps.ts`; Everstone, Volt Tackle, incense, Gen 2 shiny-parent odds and the Masuda method from Bulbapedia "Pokémon breeding".
- Egg groups: a bridge table (default 21), not a graph.
- Fixed in passing on `feature/less-text`: `.tools-blurb` was removed with the index blurbs but ten screens still use it for muted text; restored and merged up the stack.

## W4-1 Training (2026-12-19, `feature/training`, stacked on `feature/breeding-gaps`)

- Replaces the "Training and Optimization" stub, keeping its id `training-optimization` so the Tools dropdown line stays put; the line now reads "Training". `STUB_PAGES` is now empty (typed so a new stub is still one line).
- Maths (`trainingMath.ts`, Bulbapedia "Effort values", "Vitamin"): Gen 1–2 Stat Exp from base stats (Gen 2 Special from base Sp. Atk), Pokérus ×2, 65,535 a stat; Gen 3–4 EV yield, Power items +4 before doubling (Gen 4), Macho Brace ×2 (Gen 3+), Pokérus ×2, 252 a stat (the app's Collection cap; the games' 255 is shown behind the ⓘ) and 510 in all, extra effort lost stat by stat. Vitamins: +2,560 while under 25,600 (Gen 1–2), +10 up to 100 (Gen 3–4). Exp. Share is left out (default 26).
- The session is its own document `training` (versioned, `sync: true`, registered eagerly by tools/pages.ts): per Collection entry, targets, the held item, Pokérus and the event log. "Now" is a replay of the log on the entry's stored effort; Save writes it into the entry and clears the log (default 27).
- Default target is 0 in every stat: the tool does not guess a spread.
- **Parked by the owner 2026-12-20 ("let's rethink it later").** The page is out of the Tools dropdown, the Tools index and the router; `training/` (maths, store, page) stays, so the rethink starts from it. The `training` document stays registered, so a saved session is not lost. `verify:training` is unlisted from package.json and suiteMap; `scripts/verify-training.mjs` stays for the rethink. The old "Training and Optimization" stub is not restored. `feature/ribbons`, `feature/progression` and `feature/achievements` stack on this branch: merge it (with this commit) first.
## Nuzlocke tracker, slice 2 run core (`feature/nuzlocke-run-core`)
- Built: Party / Box / Graveyard tabs (first six catches are the party, six at most, explicit moves are `party` events); a death sheet (area pre-filled with the catch area, optional cause); Revive only when "No revives" is off; a Rules screen on the Run home. Area detail now splits floors/rooms with per-floor chances and has prev/next arrows (earlier commit).
- Assumption: rules are read live by every projection, so a rule change applies to the whole log with no migration; no separate "retroactive" step.
- Assumption: all six presets keep identical toggles until the variant screens (slice 4) give them something to differ on.
- Not done: linking a catch to a Collection entry (needs a UX decision on how to pick the entry; the Collection schema stays untouched).
- Checked: tsc, eslint, `verify:nuzlocke` 50/50; browser at 390 px: catch, to box, mark dead with cause, graveyard text, rules toggle, revive, counts.

## W4-2 Ribbons (2026-12-19, `feature/ribbons`, stacked on `feature/training`)

- Data: Bulbapedia "List of Ribbons in the games", read through the wiki's own API in a Chrome tab (owner, "use chrome"; scripts get a Cloudflare 403). Each `{{ribbon}}` template's 3l / 4l location field gives the games per generation. `scripts/curated/ribbons/generate.py` writes the records; the schema now requires `group` and `source` and takes `games` per generation.
- Earnable per game: Ruby/Sapphire 25, Emerald 25, FireRed/LeafGreen 1 (Champion), Diamond/Pearl and Platinum 39, HeartGold/SoulSilver 15 (no league ribbon and no contests there; Legend Ribbon from Red). 19 event ribbons are listed, never counted.
- Inference, flagged in the records' source: the six Battle Tower Ability ribbons are given for the Tower Tycoon, who is in both the Sinnoh and the Johto Battle Tower, so HGSS counts them. Their "how" lines (Double / Multi / Pair / World) are short and generic, not exact streak counts.
- A Gen 4 entry lists the Gen 3 ribbons as "other games" (carried over, not counted), behind "Events · other games (n)".
- Contest ranks show in the games' order (Normal, Super/Great, Hyper/Ultra, Master), not by id.

## W2-4 Progression Guide (2026-12-20, `feature/progression`, stacked on `feature/ribbons`)

- The path is built from the Trainer Dex bundles (pret parties, Bulbapedia walkthrough order), not a new data set: rivals, villain bosses, the eight (sixteen) Gyms with the Leader's ace as the level check, the Elite Four and the Champion; GSC and HGSS go on to Red.
- Placed in Tools → planners, not a Playthrough top tab (default 5): the phone bar holds four tabs, a suite asserts it, and the phone layout is parked. Flag for the owner.
- Only badges tick (default 24); every milestone before the last ticked badge reads as done. Ticks are per game in their own synced document `progression`.
- Emerald's Brendan and May are one rival row per place ("Rival Brendan / May"): the same fight by the player's gender.
- Matching rules, by data: Gen 1 / FRLG Champion is the rival (or a CHAMPION class) after the Elite Four; Giovanni is a Leader only at Viridian; Gen 2's "Lt.Surge" spelling is in the badge table.
## Nuzlocke tracker, slice 3 Repel planner (`feature/nuzlocke-repel`)
- Built: Repel tab (By lead level / By species) over walk, surf and Rock Smash rows; reproduces the mockup (Route 119 surf, lead 31 = Tentacool only; Pelipper cannot be isolated, overlap named).
- Repel rule VERIFIED for Emerald against pret/pokeemerald `wild_encounter.c`: lead = first non-fainted, non-egg mon; walking, surfing and Rock Smash check it; fishing does NOT, so rods are not offered. Other games stay unverified.
- Not done: time-of-day / swarm rows (Emerald has none; they arrive with a Gen 2/4 game); "manual override" (undefined beyond the existing Failed / Fled / Skip and unlock ticks: owner to say what is missing); route map overlay is the Areas map.
- Checked: tsc, eslint, `verify:nuzlocke` 52/52; browser at 390 px.

## Nuzlocke tracker, slice 4 heavy (`feature/nuzlocke-heavy`)
- Built: Next-battle row on the Run home (Emerald gym leaders, Elite Four, Wallace, in play order from the trainer bundle; rematches excluded), Boss beaten / Undo (stored as `badge` events), a Prep screen (level cap = the boss's top level, their team, how many of yours are alive), Soul Link as a rule and preset, with a partner-catch field on the log sheet, a Partner died button and a link note on the death sheet.
- Assumption (Soul Link): one run document with a text `partner` on each catch event, not two linked documents; the partner's side is logged by hand.
- Assumption: level cap = the boss's highest party level (Roxanne 15 ... Wallace 58), shown as a note; the rule only informs, nothing is enforced.
- Not done: over-cap warning on party levels (the run does not store party levels after the catch); Collection link.
- Checked: tsc, eslint, `verify:nuzlocke` 60/60; browser at 390 px: boss/undo/prep, Soul Link catch, partner died note, no horizontal scroll.

## W4-3 Achievements (2026-12-20, `feature/achievements`, stacked on `feature/progression`)

- 21 curated achievements (`scripts/curated/achievements/`), each naming a coded rule and a source; the rules are in `tools/achievements/achievementRules.ts`. Nothing is ticked on the page; badges come from the Progression Guide.
- Placed in Tools → planners beside the Progression Guide, not a Playthrough tab (same reason as W2-4).
- Scope is the selected generation: Collection entries, teams and Builds of that generation; badges of its games; Nuzlocke runs whose game is in it.
- Not built on the Nuzlocke branch: the page reads the `nuzlocke` document through the registry when it is defined, else its storage key (`pokeapp:nuzlocke:v1`), counting runs and those with status `completed`. Once both branches meet, nothing changes.
- Frontier streak = wins logged in one Emerald Challenge Tracker run (a loss ends a run). Gen 3 only; Gen 4 game logs have another shape and are not counted.
- Regional dex = the generation's default game's (PokéAPI): Yellow Kanto 151, Crystal Johto 251, Emerald Hoenn 202, HeartGold/SoulSilver Johto 256.
- Ribbon Master = the Collection Pokémon nearest to every ribbon earnable in its own game (W4-2 counts).
