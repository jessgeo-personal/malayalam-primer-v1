# Plan: FIX-L17-20 — Lessons 17–20 Sequence & Content Integrity

> **Status:** Completed (pending local Mongo verification)

## 1. Objective
Clean up Lessons 17–20 (`seed-200.json`) without deleting any existing `wordId`s or touching learner `User`/`Progress` records:
1. Add deterministic numeric `sequence` (`1..N` per lesson) to all 36 items in Lessons 17–20.
2. Replace duplicate `(Review)` entries `s027` (L17, duplicates `s019` `അമ്മമാർ`) and `s036` (L18, duplicates `s028` `കടലിൽ`) in place with unique valid suffix items.
3. Align Lesson 19 (`c014` and `s037–s045`) cleanly with `-യിൽ` (yil) practice, adding at least 2 `examples` to `c014`.
4. Add safe, mutually exclusive `$set` updates in `server/seeder.js` (`$set` vs `$setOnInsert` with zero overlapping keys) so live MongoDB deployments self-heal.

## 2. Scope
- **RED Phase (this step):** Read-only inspection table, plan files, and failing tests in `server/tests/integrity.test.js`. No `seed-200.json`, `seeder.js`, or application code modified.
- **GREEN Phase (follow-up):** Apply in-place updates to `seed-200.json`, add safe `$set` self-heal in `server/seeder.js`, verify audio coverage for any new words/characters, and update living docs.

## 3. Testing Strategy (4-Pillar Matrix)
- **Accuracy:** All 36 items in L17–20 have numeric `sequence`. Zero duplicate `malayalamText` within the same `lessonType` per lesson. `c014` has `>= 2` examples and all 9 L19 suffix items (`s037–s045`) use `targetSuffix: "യിൽ"`.
- **Visual Consistency:** `ConceptScreen` renders `c014`'s examples clearly; `SuffixSnapper` displays clean `baseWord`/`morphedBase` + `targetSuffix` tiles.
- **Functional Adherence:** Zero broken, forward, or circular `prerequisites` in L17–20; 3-Act Hard Gate ordering remains intact.
- **Process Faultlines:** Existing `wordId`s are updated in place (zero deletions) and `seeder.js` uses mutually exclusive `$set`/`$setOnInsert` keys with zero `deleteMany` calls.
