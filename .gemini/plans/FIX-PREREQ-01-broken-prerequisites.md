# Plan: FIX-PREREQ-01 — Global Prerequisite Integrity (`seed-100/200/300`)

> **Status:** Completed (pending local Mongo verification)

## 1. Objective
Eliminate all broken, dangling, or future-lesson `prerequisites` across all 500 curriculum items in `seed-100.json`, `seed-200.json`, and `seed-300.json`, starting with `w206`'s deadlocking prerequisite `"m064"` and mismatched legacy match IDs.

## 2. Scope
- **RED Phase (this step):** Plan files + failing global prerequisite integrity tests in `server/tests/integrity.test.js`. No seed or application files modified.
- **GREEN Phase (follow-up):**
  1. Repair `w206` (`പഠിച്ചു`, L22) `prerequisites` to point cleanly to the real `match` IDs for `["പ", "ഠ", "ി", "ച്ച", "ു"]` (at or before Lesson 22).
  2. Repair any additional broken or forward-lesson prerequisite IDs surfaced by the global scan.
  3. Extend `server/seeder.js` (`seedDatabaseIfNeeded`) safe targeted `$set` with mutually exclusive `$set`/`$setOnInsert` keys so live MongoDB deployments self-heal `w206` (and any other repaired items) without touching `User` or `Progress`.

## 3. Testing Strategy (4-Pillar Matrix)
- **Accuracy:** Every `prerequisites` entry across all 500 items resolves to an existing `wordId` in the global catalog with `prereq.lessonId <= item.lessonId`. `w206`'s prerequisites map strictly to the real `match` items for `["പ", "ഠ", "ി", "ച്ച", "ു"]`.
- **Visual Consistency:** No UI changes; repairing prerequisites prevents permanently hidden/deadlocked words from distorting Lesson 22's completion flow.
- **Functional Adherence:** `generateLessonPayload()` can cleanly unlock `w206` and every other Lesson 1–25 word once its genuine prerequisite characters are mastered.
- **Process Faultlines:** Live MongoDB self-heals via non-destructive `bulkWrite` with strictly mutually exclusive `$set` and `$setOnInsert` keys; zero `deleteMany` calls and zero mutations to `User` or `Progress`.
