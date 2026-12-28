# Plan: FIX-TRACE-01 — Resolve All 'missing trace' Dictionary Audit Errors

## 1. Diagnosis Summary
- Read-only diagnostic across `seed-100.json` (310), `seed-200.json` (56), and `seed-300.json` (100) found:
  - **0** NFC/RAW mismatches (`NFC vs RAW DIFFS: []`).
  - **0** future-lesson trace timing violations.
  - **0** missing traces in `seed-100.json` (L1–14) or `seed-200.json` (L15–20).
  - **38 `build` items in `seed-300.json` (Cycle 3, Lessons 21–25)** reference **17 unique characters** that have no `trace` item anywhere in the curriculum:
    - **Lesson 21 (2):** `ൊ`, `റ്റ` (fixes `w201`, `w202`, `w273`)
    - **Lesson 22 (9):** `ഠ`, `ഭ`, `്യ`, `ന്ദ`, `ക്ഷ`, `ഞ്ഞ`, `ദ`, `ർ`, `ധ` (fixes `w206`, `w207`, `w226`, `w227`, `w228`, `w242`, `w265`, `w280`, `w285`, `w286`)
    - **Lesson 23 (3):** `ണ്ണ`, `ൈ`, `ക്ക` (fixes `w216`, `w217`, `w238`, `w257`, `w258`)
    - **Lesson 24 (2):** `ശ`, `്വ` (fixes `w212`, `w224`, `w225`, `w253`, `w254`, `w289`–`w300`)
    - **Lesson 25 (1):** `ങ്ക` (fixes `w249`, `w262`, `w264`, `w282`, `w283`)
- Lessons 13–14 already have complete trace coverage for all L1–20 words (`tb002`/`tb003` in L13; L14 introduces no new untaught characters). Leaving L13–14 untouched preserves active learner `Progress` and avoids retroactive gating for learners mid-Cycle 1.

## 2. Scope of Changes
1. **TDD Red Test (`server/tests/integrity.test.js`)**:
   - Add `FIX-TRACE-01` test asserting every `requiredCharacters` entry of every `build` item across `seed-100.json`, `seed-200.json`, and `seed-300.json` (NFC-normalized) has a matching `trace` item in the same or an earlier lesson, plus paired `match` items and numeric `sequence` for all newly added items.
2. **Seed Data (`server/data/seed-300.json`)**:
   - Add the **17 missing `trace` + 17 paired `match` items** (34 items total) directly into `seed-300.json` in the lesson where each character is first needed (L21–L25), with deterministic numeric `sequence` values and non-conflicting IDs (`tc001`–`tc017`, `mc001`–`mc017`).
   - Add Act 1 concept gate items (`c301_a1`–`c305_a1`)? We preserve existing Cycle 3 structure cleanly: each `trace` gates on the existing lesson start (empty prereqs if no concept exists in L21–25), each `match` gates on its paired `trace`, and zero existing `wordId`s are deleted or shifted.
   - Assign numeric `sequence` (`1..N`) to all items in Lessons 21–25 so `trace` → `match` → `build` ordering is deterministic.
3. **WordAudit Hygiene (`client/src/components/ui/WordAudit.jsx`)**:
   - Normalize `trace` character lookups with `.normalize('NFC')` in `checkValidity()`.
4. **Audio Parity Check**:
   - Check `client/public/audio/letters/` (`letter_<hex>.mp3`) for all 17 newly traced characters.

## 3. Testing Strategy (4-Pillar Matrix)
- **Accuracy:** Zero `'missing trace'` or `'Prereq in Future Lesson'` errors across all 466 + 34 = 500 curriculum items.
- **Visual Consistency:** `WordAudit` shows `0 ERRORS FOUND` / `INTEGRITY OK` for all Cycle 1–3 build words.
- **Functional Adherence:** Every added `trace` has a paired `match` item with `prerequisites: [traceId]`, valid `phonetic`, `englishTranslation`, `unlockCycle: 3`, `bucketId: 0`, and numeric `sequence`.
- **Process Faultlines:** Existing `wordId`s in L1–25 remain completely unchanged; `seedDatabaseIfNeeded()` performs safe non-destructive `bulkWrite` with mutually exclusive `$set`/`$setOnInsert`.
