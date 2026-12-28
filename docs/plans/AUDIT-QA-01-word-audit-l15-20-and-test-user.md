# Plan: AUDIT-QA-01 — Dictionary Audit (L15–20 Grammar Display) & Test User Switcher

## 1. Diagnosis Summary
- `WordAudit.jsx` fetches `GET /api/words/audit`, which returns all `Word` documents sorted by `unlockCycle: 1, lessonId: 1, wordId: 1` with no limit/pagination.
- Why Lessons 15–20 were hard to find / appeared missing:
  1. No Cycle/Lesson/Type filter exists in `WordAudit.jsx`'s Grammar tab, burying L15–20 (`suffix`, `tense`, `concept`) beneath ~64 Cycle 1 entries.
  2. Live DBs seeded prior to `FIX-L1-16` / `FIX-L1-16b` skipped `seed-200.json` and `seed-300.json` on boot; now fixed via non-destructive `bulkWrite`.
  3. `WordAudit.jsx` validity checks compared strings without `.normalize('NFC')`.
- `App.jsx` renders the `DICTIONARY AUDIT` button in `<footer>` next to `PROTOTYPE LAB`.
- `AdventureMap.jsx` unlocks cycles via `cycle.id <= currentCycle` and lessons via `lessonId <= currentLesson`.

## 2. Scope of Changes
1. **Backend (`server/services/srsEngine.js` & `server/routes/api.js`)**:
   - Add a dedicated non-destructive QA profile constant/guard for `userId === 'test_qa_user'`:
     - `GET /api/progress/stats?userId=test_qa_user` always returns `currentCycle: 4`, `currentLesson: 99`, `cycleProgress: 100` (without mutating any real learner `User`, `Progress`, or `Account.profiles` record).
     - `GET /api/words/audit` ensures deterministic sorting including `sequence: 1` and returns all `concept`, `suffix`, and `tense` items from Lessons 15–20.
2. **Frontend Dictionary Audit (`client/src/components/ui/WordAudit.jsx`)**:
   - Add Cycle filter (`All`, `C1`, `C2`, `C3`, `C4`), Lesson filter dropdown (`All`, `L1`..`L25`, populated from fetched data), and Grammar Type filter (`All`, `suffix`, `tense`, `concept`, `scramble`) so Lessons 15–20 (`s001–s045`, `tm001–tm005`) are immediately filterable and auditable with 🔊 audio preview.
   - Normalize `join('')` and `sentenceParts.join(' ')` with `.normalize('NFC')` in `checkValidity`.
3. **Frontend Test User Switcher (`client/src/App.jsx` & `client/src/context/ProgressContext.jsx`)**:
   - Add a **Test User** toggle button next to `DICTIONARY AUDIT` in `<footer>`.
   - Switching on saves the previous `userId`, switches active `userId` to `'test_qa_user'`, unlocks all cycles/lessons (`currentCycle: 4`, `currentLesson: 99`), allows launching any lesson bypassing the OTP auth gate during QA mode, and displays a clear `"TEST MODE: ON"` badge.
   - Clicking again (**Exit Test Mode**) restores the previously active real learner profile cleanly.

## 3. Testing Strategy (4-Pillar Matrix)
- **Accuracy:**
  - `GET /api/words/audit` returns all L15–20 `suffix` (`s001–s045`) and `tense` (`tm001–tm005`) records.
  - `GET /api/progress/stats?userId=test_qa_user` returns `currentCycle: 4`, `currentLesson: 99` without modifying real learner records.
- **Visual Consistency:**
  - `Test User` button sits directly beside `DICTIONARY AUDIT` in the bottom footer with large tablet-friendly touch targets and a clear active state indicator.
  - `WordAudit` Grammar tab displays clean `suffix` (`baseWord`, `morphedBase`, `+targetSuffix`) and `tense` (`PAST`/`PRES`/`FUT`) rows with Lesson/Cycle/Type filter controls.
- **Functional Adherence:**
  - Filtering by Lesson 15–20 in `WordAudit` shows the matching `suffix`/`tense`/`concept` items and keeps 🔊 audio preview functional.
  - Toggling Test User on switches to `test_qa_user` and shows active indicator; toggling off restores the previous real learner `userId`.
- **Process Faultlines:**
  - Test User mode is strictly isolated from real learner `User`, `Progress`, and `Account.profiles` records.
  - `WordAudit` handles empty filter matches gracefully without crashing.
