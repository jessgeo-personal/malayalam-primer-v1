# DATA-04: Textbook Content Integration & Cycle 4 (`seed-400.json`) Curriculum Plan

> **Phase 1 Status:** READ-ONLY analysis & planning complete. Zero seed files, seeder logic, or app code modified.

## 1. Source Overview (`server/data/reference/malayalam_textbook_content.json`)
- **File size:** 319,855 bytes (6,608 lines)
- **Sections:** 6 top-level arrays, **1,017 total rows** spanning **44 unique lesson tags** (`Lesson 1`–`Lesson 40` plus combined review pages).

| Section | Total Rows | Unique NFC Entries | Existing in L1–25 | Net-New Words / Letters | Net-New Phrases / Sentences |
|---|---:|---:|---:|---:|---:|
| Headers & Opening Lines | 111 | 103 | 4 | 29 | 70 |
| Featured Letters | 110 | 109 | 66 | 40 | 3 |
| Vocabulary Words | 536 | 494 | 31 | 459 | 4 |
| Footer Sentences | 46 | 46 | 0 | 0 | 46 |
| Passages & Sentence Breakdown | 182 | 182 | 1 | 0 | 181 |
| Exercises & Practice Logic | 32 | — | — | — | *(Template rules only)* |
| **Total (5 content sections)** | **985** | **934** | **102** | **528** | **304** |

> *(32 exercise template rows bring total JSON rows to 1,017. Note: `Passages & Sentence Breakdown` uses the key `"Malayalam Line"` rather than `"Malayalam"`.)*

## 2. Character & Audio Coverage Gap
Existing seed corpus: **500 items** across `seed-100.json` (310), `seed-200.json` (56), `seed-300.json` (134), with **75 unique traced characters** and **96 `letter_<hex>.mp3` files** in `client/public/audio/letters/`.

| Category | Unique in Textbook | Missing `trace`/`match` | Missing `letter_<hex>.mp3` |
|---|---:|---:|---:|
| Base / vowel / mathra / chillu (excl. virama `്`) | 68 | **19** | **18** |
| Conjunct clusters (`C+്+C` / `C+്+C+്+C`) | 71 | **51** | **49** |

- **19 missing single codepoints:** `ഃ` (U+0D03), `ഈ` (U+0D08), `ഊ` (U+0D0A), `ഋ` (U+0D0B), `ഐ` (U+0D10), `ഔ` (U+0D14), `ഗ` (U+0D17), `ഘ` (U+0D18), `ങ` (U+0D19), `ഛ` (U+0D1B), `ജ` (U+0D1C), `ഝ` (U+0D1D), `ഞ` (U+0D1E), `ഢ` (U+0D22), `ഥ` (U+0D25), `ഫ` (U+0D2B), `ബ` (U+0D2C), `ൗ` (U+0D57), `ൺ` (U+0D7A). *(All except `ൺ` also need `letter_<hex>.mp3`.)*
- **51 missing conjuncts:** `ക്ത`, `ക്യ`, `ക്ര`, `ക്ല`, `ക്വ`, `ഗ്ര`, `ഗ്ല`, `ച്ഛ`, `ഞ്ച`, `ഞ്ജ`, `ട്യ`, `ഡ്ഢ`, `ഡ്പ`, `ണ്ഡ`, `ത്ഥ`, `ത്പ`, `ത്യ`, `ത്ര`, `ദ്ധ`, `ദ്യ`, `ധ്യ`, `ധ്വ`, `ന്ധ`, `ന്ധ്യ`, `ന്മ`, `ന്യ`, `ന്റ`, `പ്ര`, `പ്ല`, `മ്പ`, `മ്യ`, `യ്ക`, `യ്ക്ക`, `യ്യ`, `ര്യ`, `ല്യ`, `ഴ്ച`, `വ്യ`, `വ്വ`, `ശ്ര`, `ശ്വ`, `ഷ്ക`, `ഷ്ട`, `ഷ്പ`, `ഷ്യ`, `സ്ഥ`, `സ്ന`, `സ്പ`, `സ്വ`, `സ്സ`, `ഹ്ന`. *(49 of 51 need `letter_<hex>.mp3`.)*

## 3. Placement Strategy (Strictly Non-Overlapping Cycles)

| Cycle | Seed File | Lesson Range | Current Count | DATA-04 Action |
|---|---|---|---:|---|
| Cycle 1 | `seed-100.json` | L1–L14 | 310 (8–36/lesson) | **Frozen.** Protect active learner progress. |
| Cycle 2 | `seed-200.json` | L15–L20 | 56 (10/lesson, L20: 6) | **Optional light top-up on L20 only** (+4 items using *already-traced* chars; zero new chars in C2). |
| Cycle 3 | `seed-300.json` | L21–L25 | 134 (22–38/lesson) | **Frozen.** Already dense and verified (0 missing traces, 0 broken prereqs). |
| **Cycle 4 (NEW)** | **`seed-400.json`** | **L26–L34** | **0** | **Primary home for net-new textbook content.** |

### Proposed `seed-400.json` (Cycle 4) Lesson Blueprint (Phased)
- **Phase 2a (`DATA-04a` — Core Missing Vowels, Consonants & High-Frequency Vocabulary, L26–L29):**
  - **L26:** Long vowels & rare vowels/signs (`ഈ`, `ഊ`, `ഋ`, `ഐ`, `ഔ`, `ൗ`, `ഃ`, `ൺ`) — 8 `trace`+`match` pairs, ~12 high-frequency `build` words, ~3 `scramble` sentences.
  - **L27:** Voiced/nasal consonants (`ഗ`, `ജ`, `ബ`, `ങ`, `ഞ`) — 5 `trace`+`match` pairs, ~12 `build` words, ~4 `scramble` sentences.
  - **L28:** Aspirated consonants (`ഘ`, `ഛ`, `ഝ`, `ഢ`, `ഥ`, `ഫ`) — 6 `trace`+`match` pairs, ~12 `build` words, ~4 `scramble` sentences.
  - **L29:** High-frequency textbook words built *strictly* from L1–L28 traced characters + short opening lines/passages (~15 `build` words + ~6 `scramble` sentences).
- **Phase 2b (`DATA-04b` — High-Frequency Conjuncts & Reading Passages, L30–L34):**
  - Group the ~25–30 highest-frequency textbook conjuncts (`ക്ര`, `പ്ര`, `ത്ര`, `ശ്ര`, `ന്യ`, `ത്യ`, `മ്പ`, `ഞ്ച`, `ഷ്ട`, `സ്വ`, `സ്ഥ`, `ന്റ`, `ക്ഷ`, etc.) into 4–5 thematic lessons with curated `Passages & Sentence Breakdown` lines and `Footer Sentences`.
  - Keep rarer Sanskritic clusters (`ഡ്ഢ`, `ഡ്പ`, `ത്ഥ`, `ന്ധ്യ`) out of the core 8-year-old track (optional future Cycle 4 bonus / reading-only track).
- **Word ID Convention:** Prefix new Cycle 4 items cleanly (`td001`–`td...` trace, `md001`–`md...` match, `cd001`–`cd...` concept, `wd001`–`wd...` build, `sd001`–`sd...` scramble) so zero existing `wordId`s collide or mutate.

## 4. 3-Act Hard Gate & Grapheme Compliance
1. Every new lesson in `seed-400.json` follows the strict 3-Act structure:
   - **Act 1 (Alphabets):** `concept` → `trace` → `match` for every newly introduced character/conjunct.
   - **Act 2 (Words):** `concept` (requires all Act 1 `match` IDs) → `build` words with **manual phonetic `requiredCharacters`** (detaching dependent vowel signs from base consonants per `.gemini/docs/word_splitting_protocol.md`; NFC-normalized).
   - **Act 3 (Sentences):** `concept` (requires all Act 2 `build` IDs) → `scramble` sentences with `sentenceParts`.
2. **Prerequisite invariant:** Every `build` word's `prerequisites` list must reference genuine `match` IDs at `lessonId <= item.lessonId` (zero dangling, forward, or circular links).
3. **Deterministic ordering:** Assign numeric `sequence` (`1..N` per lesson, concepts at `1`).
4. **Curriculum metadata:** Every item includes `unlockCycle: 4`, `lessonId` (26–34), `bucketId`, `lessonType`, `malayalamText`, `englishMeaning`, and `transliteration`.

## 5. Non-Destructive Sync (`server/seeder.js`)
- Register `seed-400.json` in `server/seeder.js`'s seed loader array.
- Insert/update exclusively via `Word.bulkWrite()` upsert using **mutually exclusive `$set` / `$setOnInsert` keys**.
- Zero `deleteMany` calls; zero mutations to `Account`, `User`, or `Progress` collections.
- Existing `wordId`s across `seed-100.json`, `seed-200.json`, and `seed-300.json` remain untouched.

## 6. Audio Asset Parity Estimate
| Phase | New `wordId.mp3` (est.) | New `letter_<hex>.mp3` (est.) | Command |
|---|---:|---:|---|
| `DATA-04a` (L26–L29) | ~90–110 (`wd*`, `sd*`, `td*`/`md*` optional) | **18** single chars | `cd server && npm run audio:generate` |
| `DATA-04b` (L30–L34) | ~120–160 | **~25–30** core conjuncts (up to 49 if all included) | `cd server && npm run audio:generate` |
| **Total (core track)** | **~210–270 word MP3s** | **~43–48 letter MP3s** | Incremental (skips existing files) |

> Existing `client/public/audio/words/` and `client/public/audio/letters/` remain untouched; `npm run audio:generate` only fetches missing MP3s.

## 7. 4-Pillar Testing Strategy (For Phase 2 Implementation)
- **Accuracy:** Extend `server/tests/integrity.test.js` to validate `seed-400.json` for: strictly non-overlapping cycle ranges (`C1: 1-14`, `C2: 15-20`, `C3: 21-25`, `C4: 26-34`), 0 duplicate `wordId`s, 0 broken/forward/circular `prerequisites`, 100% NFC `requiredCharacters.join('') === malayalamText` match, and 100% numeric `sequence`.
- **Visual Consistency:** Verify `AdventureMap` expands Cycle 4 cards cleanly on tablet viewports, `WordAudit` Cycle/Lesson/Type filters display L26–L34, and tracing canvases render new conjuncts/aspirates without clipping.
- **Functional Adherence:** Verify Act 1 → Act 2 → Act 3 Hard Gate unlocking works sequentially in `srsEngine.generateLessonPayload()` for L26–L34 and `LetterPicker` accepts NFC-equivalent assemblies.
- **Process Faultlines:** Verify `seeder.js` runs idempotently with zero `$set`/`$setOnInsert` path conflicts, existing `p1` learner progress (L1–13+) stays untouched, and missing audio falls back gracefully to `/api/audio/preview`.

## 8. Open Decisions Before Phase 2
1. Confirm phased rollout: **`DATA-04a` first (L26–L29, 19 missing single chars + ~50 curated words)** vs. full L26–L34 in one pass.
2. Confirm whether to lightly top up `L20` (currently 6 items → 10 items) using already-traced characters only.
3. Confirm whether rare Sanskritic conjuncts (`ഡ്ഢ`, `ഡ്പ`, `ത്ഥ`, `ന്ധ്യ`) should be deferred beyond the core 8-year-old track.
