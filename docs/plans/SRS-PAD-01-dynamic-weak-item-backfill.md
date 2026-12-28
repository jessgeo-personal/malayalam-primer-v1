# Plan: SRS-PAD-01 — Dynamic Weak-Item Backfill in `generateLessonPayload()`

> **Status:** Completed (pending local Mongo verification)

## 1. Goal
When `generateLessonPayload(userId, lessonId, completedIds)` returns a sparse gameplay bundle (excluding concept-only hard-gate screens), pad it up to `TARGET_BUNDLE_SIZE = 9` with the learner's weakest items from earlier lessons (`lessonId < currentLessonId`).

## 2. Eligibility Rules
- Exclude `concept` items and any `wordId` already present in the current payload.
- Exclude items already mastered with zero mistakes; prioritize lowest accuracy / highest error count / weakest SRS score from `Progress`.
- Tag every backfilled item with `isReinforcement: true` so the frontend can distinguish it from native lesson items (native items do NOT have `isReinforcement: true`).
- Never inject items from `lessonId >= currentLessonId` as reinforcement.
- Do **not** pad when an uncompleted `concept` hard-gate screen is at the front of the payload (Act 1 → Act 2 → Act 3 gates remain strictly enforced).
- If the learner has no weak items (e.g., fresh learner or `test_qa_user`), return only the native lesson items without crashing or fabricating data.

## 3. Scope (RED Phase First)
- **RED Phase (this step):** Plan documents + failing Jest unit tests in `server/tests/srsEngine.test.js`. No application code modified.
- **GREEN Phase (follow-up):** Minimal backfill implementation in `server/services/srsEngine.js` using mocked/Mongo `Progress` and `Word` queries.

## 4. Testing Strategy (4-Pillar Matrix)
- **Accuracy:** Sparse bundle (e.g., 3 native items in Lesson 14) pads up to 9 total using only earlier-lesson (`lessonId < 14`) weak items with genuine `Progress` errors/low accuracy. Zero `concept` items, zero future/current-lesson reinforcement items, zero duplicate `wordId`s.
- **Visual Consistency:** Backfilled items carry `isReinforcement: true`, enabling the UI to show subtle review cues without altering Neo-Bento layouts or touch targets.
- **Functional Adherence:** Uncompleted `concept` hard-gate screens are never cluttered or bypassed by reinforcement backfill. Native lesson items retain `isReinforcement` unset/false.
- **Process Faultlines:** Empty `Progress` history, fresh learner, or `test_qa_user` returns only native items cleanly with zero exceptions and zero fabricated vocabulary.
