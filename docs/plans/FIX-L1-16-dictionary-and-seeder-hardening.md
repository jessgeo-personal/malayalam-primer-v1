# Plan: FIX-L1-16 — Unblock Lesson 13 (`wb012`), Safe Auto-Seed Upsert, NFC Validation & Integrity Tests

## 1. Objective
Unblock Lesson 13 progression caused by the consonant typo in `wb012` (`ഓടു`), establish deterministic `sequence` ordering across Lessons 1–16, harden `LetterPicker.jsx` with Unicode NFC normalization on validation, and convert `seedDatabaseIfNeeded()` into a **non-destructive `bulkWrite` upsert** that preserves all `User` and `Progress` collections on live MongoDB instances.

## 2. Production Safety Guardrails
- Work strictly on the `dev` branch (never commit directly to `main`).
- **Zero destructive DB operations** against `User` or `Progress` (`deleteMany`, `dropCollection`, `remove`).
- Do **not** delete existing duplicate `wordId` records referenced by learner progress:
  - Lesson 6 duplicate `ൽ` (`trace` / `match`) — retained, documented for future deprecation.
  - Lesson 8 duplicate concept title `"Lesson 8: How is it?"` — retained, documented.
  - Lesson 16 duplicate `മരങ്ങൾ` (`s018` alongside `s010`) — retained, documented.
- Run automated tests strictly with `NODE_ENV=test` against isolated test databases.

## 3. Scope of Changes
1. **Dictionary Data (`server/data/seed-100.json` & `server/data/seed-200.json`)**
   - Fix `wb012` (`ഓടു`): `requiredCharacters` `["ഓ","ഡ","ു"]` → `["ഓ","ട","ു"]` (`ട`, `U+0D1F`).
   - Add deterministic numeric `sequence` (`1, 2, 3, ...` per lesson, preserving existing array order) to all items in Lessons 1–14 (`seed-100.json`) and Lessons 15–16 (`seed-200.json`).
   - Leave Lessons 17–20 untouched (strictly scoped to Track 1).
2. **Frontend Validation (`client/src/components/games/LetterPicker.jsx`)**
   - Normalize both sides with `.normalize('NFC')` when comparing the assembled attempt against `word.malayalamText`.
3. **Non-Destructive Auto-Seed (`server/seeder.js`)**
   - Replace the `currentCount < cycle1Count` short-circuit in `seedDatabaseIfNeeded()` with a non-destructive `WordModel.bulkWrite(...)` sync across `[...words100, ...words200, ...words300]`:
     - `$setOnInsert` for full new documents keyed by `wordId`.
     - Safe targeted `$set` for `sequence` (when defined) and corrected `requiredCharacters` for `wb012` (`["ഓ","ട","ു"]`).
   - Never call `deleteMany` inside `seedDatabaseIfNeeded()`.
4. **Tests (TDD Red → Green)**
   - `server/tests/integrity.test.js`: Verify NFC-normalized `requiredCharacters.join('') === malayalamText` for all L1–16 `build` items; verify numeric `sequence` for all L1–16 items; verify zero broken/forward/circular `prerequisites` in L1–16.
   - `server/tests/seeder.test.js`: Verify `seedDatabaseIfNeeded()` performs a non-destructive `bulkWrite` upsert that ingests missing `seed-200`/`seed-300` docs and heals `wb012` `requiredCharacters` even when `countDocuments()` returns `310`, without calling `deleteMany`.
   - `client/src/tests/LetterPicker.test.jsx`: Verify `LetterPicker` accepts an NFC-equivalent assembled answer (including decomposed/NFD input vs NFC target).

## 4. Testing Strategy (4-Pillar Matrix)
- **Accuracy:** Every `build` item in Lessons 1–16 must match `requiredCharacters.join('').normalize('NFC') === malayalamText.normalize('NFC')` (catches `wb012`: `ഓഡു` ≠ `ഓടു`). Every item in L1–16 has a numeric `sequence >= 1`. Zero broken, forward, or circular prerequisite links.
- **Visual Consistency:** No UI layout, touch-target, or Neo-Bento styling regressions in `LetterPicker.jsx`; left-side and surround mathra slot reordering remains intact.
- **Functional Adherence:** `LetterPicker` validates assembled phonetic attempts using NFC normalization so equivalent Unicode forms pass without false negatives. `seedDatabaseIfNeeded()` idempotently inserts missing records and self-heals `wb012` and `sequence` values.
- **Process Faultlines (Edge Cases):** Live DBs seeded with only `seed-100.json` (310 docs) self-heal on server boot via `bulkWrite` without deleting or resetting `Word`, `User`, or `Progress` documents.

## 5. Architectural Integrity Check
- **PWA Safety:** No changes to `vite-plugin-pwa`, manifest, or service worker configuration.
- **Local Pathing:** No changes to API base URLs or Synology/Docker environment variables.
- **Zero Cloud Cost:** Pure local Node/MongoDB logic; zero new dependencies.
