# PRAC-01: Replay Randomization & Gated Daily Practice Bank

> **Phase:** Completed (GREEN). All 5 non-Mongo server Jest suites (25/25 tests) passing.

## 1. Goal & Scope
Keep Lesson Act 1 pedagogically deterministic while making lesson replays fresh and rewarding, and expose a strictly gated Daily Practice bank (`seed-practice.json`) containing the **232 net-new single words** from the textbook JSON that are 100% buildable with L1–16 traced characters.

### Production Safety Guardrails
- Work on `dev` (never commit directly to `main`).
- Do NOT delete existing `wordId`s or mutate `Account`, `User`, or `Progress` destructively.
- Keep `seed-practice.json` strictly isolated (`isPracticeOnly: true`) from core lesson counts, `lessonHistory`, and 3-Act Hard Gates.

## 2. Schema & Route Inspection Summary
- **`server/models/Word.js`:** Current fields include `wordId`, `malayalamText`, `englishTranslation`, `phonetic`, `bucketId`, `isSuffix`, `requiredCharacters`, `unlockCycle`, `lessonId`, `sequence`, `lessonType` (`trace | match | build | suffix | concept | tense | scramble`), `isSummary`, `prerequisites`, etc.
  - *Phase 2 (GREEN) addition:* Add optional `isPracticeOnly: { type: Boolean, default: false }` and `minLessonRequired: { type: Number, default: 0 }`.
- **`server/models/User.js`:** Tracks `userId`, `currentLevel`, `currentCycle`, `currentLesson`, `lessonHistory: [{ lessonId, stars }]`, `lastRevisionDate`.
- **`server/services/srsEngine.js`:** `generateLessonPayload(userId, lessonId, completedIds)` currently fetches `Word.find({ lessonId }).sort({ sequence: 1 })`, detects `isReplay` from `user.lessonHistory`, applies strict concept gating (`firstConcept`), groups `traces` before `others`, slices to `TARGET_BUNDLE_SIZE = 9`, and runs `SRS-PAD-01` weak-item backfill.
  - *Note:* Once `isPracticeOnly: true` words exist in `Word`, `generateLessonPayload()` and `GET /api/session/cycle/lessons` MUST filter `{ isPracticeOnly: { $ne: true } }` so practice items never leak into core lessons!
- **`server/routes/api.js`:** `GET /api/session/lesson` and `GET /api/game/lesson/:lessonId` call `srsEngine.generateLessonPayload()`. No `/api/practice/daily` route exists yet.

## 3. Feature Design

### A. Act 1 Deterministic vs. Act 2/3 Replay Randomization
- **Act 1 (`concept`, `trace`, `match`):** Always returned strictly ordered by numeric `sequence` ascending (never shuffled, even on replay).
- **Act 2 & 3 (`build`, `suffix`, `tense`, `scramble`):**
  - On first playthrough (`isReplay === false`): keep deterministic `sequence` order.
  - On replay (`user.lessonHistory` already includes `lessonId`, OR explicit `replay=true` query param): apply a Fisher-Yates shuffle to the Act 2/3 non-concept items (accepting an optional deterministic `seed` / `rng` parameter in `generateLessonPayload` for unit testing).
  - Never drop items or mutate core `lessonHistory` / `currentLesson` progression.
  - Attach simple replay bonus metadata (e.g., `isReplay: true`, `replayMultiplier: 1.5` or tier label) on replayed bundles/items.

### B. Gated Practice Bank (`server/data/seed-practice.json`)
232 net-new single words from `server/data/reference/malayalam_textbook_content.json` (`Vocabulary Words`), 100% buildable with L1–16 traced characters:

| `minLessonRequired` | L1 | L2 | L3 | L4 | L5 | L6 | L7 | L8 | L9 | L10 | L11 | L12 | L13 | L14 | L15 | L16 | Total |
|---|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|
| Word count | 1 | 24 | 11 | 46 | 19 | 13 | 63 | 14 | 34 | 3 | 0 | 0 | 4 | 0 | 0 | 0 | **232** |

- Deterministic IDs: `prac_001` – `prac_232`.
- Required fields per entry:
  - `wordId`: `prac_001`..`prac_232`
  - `malayalamText` (NFC normalized)
  - `englishTranslation`
  - `phonetic`
  - `bucketId` (appropriate thematic bucket)
  - `unlockCycle: 1` (since all chars are L1–16; `lessonId: 0`)
  - `lessonType: "build"`
  - `isPracticeOnly: true`
  - `minLessonRequired`: `1..16` (earliest lesson where all graphemes are traced)
  - `requiredCharacters`: NFC phonetic split array matching `malayalamText.normalize('NFC')`
- Strictly isolated from core lesson counts, `AdventureMap` lesson sequences, and 3-Act Hard Gates.

### C. Daily Practice Endpoint (`GET /api/practice/daily?userId=...`)
- Reads learner's `User` profile (`currentLesson`, `lessonHistory`, `lastRevisionDate`).
- Queries `Word.find({ isPracticeOnly: true, minLessonRequired: { $lte: unlockedMaxLesson } })` where `unlockedMaxLesson = user.currentLesson` (or `max(currentLesson, max completed lessonId)`).
- Prioritization order (target **8–10 items**):
  1. Unseen practice words (no `Progress` record for `userId`).
  2. Weak previously-seen practice words (lowest accuracy, highest `errorCount`, lowest `srsWeight`).
- Returns `{ items, totalAvailable, dailyBonus, streak, unlockedUpToLesson }`.
- Zero `minLessonRequired > user.currentLesson` leakage guaranteed.

### D. Non-Destructive Sync (`server/seeder.js`)
- Extend `loadSeedWords()` to include `seed-practice.json` when present.
- Sync exclusively via `Word.bulkWrite()` upsert with **mutually exclusive `$set` / `$setOnInsert` keys** (zero `deleteMany`, zero mutations to `User` or `Progress`).

## 4. Architectural Integrity Check
- **PWA Safety:** No frontend manifest/SW changes required.
- **Local Pathing:** Endpoint follows relative `/api/practice/daily` contract.
- **SRS & Curriculum Safety:** Core L1–25 items (`seed-100..300.json`) remain untouched; `isPracticeOnly: { $ne: true }` filter isolates practice words from core lessons.

## 5. 4-Pillar Testing Strategy
- **Accuracy:** Practice bank integrity (`isPracticeOnly: true`, `minLessonRequired` 1–16, NFC `requiredCharacters` match, zero collisions with `seed-100/200/300.json`) and strict `minLessonRequired <= user.currentLesson` gating in `GET /api/practice/daily`.
- **Visual Consistency:** Returned practice items preserve standard `build` payload shape (`itemId`, `malayalamText`, `englishTranslation`, `phonetic`, `requiredCharacters`) for seamless `LetterPicker` rendering.
- **Functional Adherence:** Act 1 stays sorted by numeric `sequence`; Act 2/3 shuffles on replay (`lessonHistory` match or `replay=true`) without dropping items; `GET /api/practice/daily` returns 8–10 items prioritizing unseen words first.
- **Process Faultlines:** Handles learners with empty `Progress` (returns unseen eligible words), very early learners (`currentLesson: 1` returns only `minLessonRequired <= 1`), missing `userId`, and `seed-practice.json` absence gracefully.
