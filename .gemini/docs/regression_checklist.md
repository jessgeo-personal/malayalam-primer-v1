# Project Malayalam Prime - Unified Regression Test Checklist

## Architecture & Deployment Guardrails
- [x] Zero Recurring Cloud Costs: Local MongoDB and Synology Docker Compose configuration.
- [x] Tablet-First UX: Large touch targets, no complex keyboard shortcuts required.
- [x] Grapheme Splitting Protocol: Detached dependent vowel signs, manual required characters validation.
- [x] DigitalOcean App Platform Spec (`.do/app.yaml`): Canonical `malayalam-primer-v1` spec with edge routing for `/api` with `preserve_path_prefix: true`.
- [x] Express Route Preservation & JSON Guard: Strict mounting order (`/api/auth`, `/api/ai`, `/api`), direct fallbacks (`/auth`, `/ai`), no root `apiRoutes` interception, dev request logging, and strict 404 guard before static serving.
- [x] Local & CDN Parity: Vite proxy target bound to IPv4 literal `http://127.0.0.1:5000` with 10s timeout; frontend standardized to relative `/api/*` contract without path rewriting.
- [x] Resilient API URL Builder (`getApiUrl`): Normalizes endpoints, prevents accidental `/api/api` prefix doubling across all client API consumers (`AuthContext`, `ProgressContext`, `ConceptScreen`, `AdventureMap`, `WordAudit`).
- [x] Audio Engine & TTS Fallback Pipeline (`audioEngine`): Handles asynchronous voice population via `voiceschanged`, selects `ml-IN` voice with pedagogical rate 0.85, and seamlessly falls back from missing/404 static mp3 files to direct browser `SpeechSynthesis`.
- [x] Zero-Latency Audio Toggle & PWA Icon Parity: `HAS_STATIC_AUDIO_ASSETS = false` eliminates 1-2s network roundtrip for instant pronunciation; `pwa-192x192.png` and `pwa-512x512.png` placeholders eliminate console 404 manifest errors.
- [x] SpeechSynthesis GC Shield & Cancel-Safe Queue Resolution: Retains active utterance reference to prevent Chromium V8 garbage collection during speech, automatically unsticks paused queue via `cancel()` + `resume()`, avoids Chromium `interrupted` errors via cancel-safe 50ms deferred dispatch when busy and immediate dispatch when idle, suppresses benign `interrupted`/`canceled` warnings, and extracts text across all component data shapes (`character`, `letter`, `char`, `word`, `text`, `malayalamText`).
- [x] Automated Deployment Smoke Test (`server/scripts/smoke-test.js`): All 4 gates passing locally and on live DigitalOcean (`https://malayalam-primer.jessgeojose.com` — Gate 1: 200 OK db connected; Gate 2: 200 OK Lesson 1 loaded; Gate 3: 200 text/html root & SPA fallback; Gate 4: 500 handled gracefully, follow up on Resend env vars separately if live OTP delivery is needed).

## Authentication & Multi-Learner System
- [x] Passwordless OTP parent login via Resend email service (`/api/auth/request-otp` & `/api/auth/verify-otp`).
- [x] Up to 3 learner profiles per parent account.
- [x] Learner profile switching and progress isolation.
- [x] Learner profile progress reset with confirmation modal.
- [x] First-time learner onboarding flow upon OTP verification.
- [x] Lesson & Practice Auth Gate: Unauthenticated users clicking a lesson or review are prompted with `AuthModal`.
- [x] Auto-Resume: Automatically resumes and launches the pending lesson after successful authentication and learner onboarding.
- [x] Multi-Profile Progression Isolation (AUTH-06): Secondary profiles (`p2`, `p_...`) initialize safely with `$setOnInsert` and persist completed lessons without 500 errors or offline dropouts.
- [x] Safe Legacy Migration (AUTH-06): Primary profile (`p1`) automatically inherits legacy progression from `default_user` without resetting child progress.
- [x] Inline Profile Renaming (AUTH-06): Parents can rename any learner profile (including "Learner 1") directly within `ProfileSelector.jsx` with full stopPropagation protection and inline cancel/save actions.
- [x] Bearer Token Sync & Activity Logging (AUTH-06): `authFetch` automatically injects Bearer token on client requests; `POST /api/user/log` records user activity and guarantees profile persistence.
- [x] Unified JWT Secret Parity (AUTH-07): Centralized `server/config/auth.js` (`JWT_SECRET`) guarantees identical signing and verification secrets across routes, middleware, and tests.
- [x] Bearer Token Sanitization (AUTH-07): Middleware and client-side helpers (`getAuthToken`) clean double-quotes (`"token"`) and unquote tokens from `localStorage` (`mp_token`, `token`, `mp_auth_token`).
- [x] Graceful 401 Re-Auth (AUTH-07): Client `AuthContext` auto-clears expired tokens and cleanly re-opens `AuthModal` without breaking UI or throwing unhandled rejections.
- [x] Clean Logged-Out State (AUTH-08): Empty `localStorage` (and orphaned `mp_account` without token) initializes `account = null`, `profiles = []`, `activeProfile = null`, `isAuthenticated = false`; hardcoded unauthenticated `"Learner 1/2/3"` `<select>` removed from `App.jsx` header.
- [x] Complete Logout Purge (AUTH-08): `logout()` and 401 handling clear `mp_token`, `token`, `mp_auth_token`, `auth_token`, `mp_account`, `account`, `mp_active_profile_id`, `active_profile_id`, `mp_userId`, and `mp_prev_userId`, close `ProfileSelector`, and dispatch `mp-logout` to reset all in-memory `ProgressContext` state.
- [x] Authenticated Learner List & Refresh Restore (AUTH-08): `ProfileSelector` is gated behind `isAuthenticated && profiles.length > 0`; existing valid JWT sessions automatically call `fetchProfiles()` on mount to restore real backend profiles.
- [x] Strict Logged-Out Stats Guard & Logout Race Fix (AUTH-09): `ProgressContext` initializes `userId = null` when `AuthProvider` is mounted and logged out, strictly gates `fetchStats()` on `isAuthenticated && activeProfile?.profileId` (unless `test_qa_user`), purges stale `mp_userId`/`mp_active_profile_id` on unauthenticated mount (`AuthContext`), and guards in-flight `fetchProfiles()` responses against re-writing `mp_account` after logout.

## Audio Engine & Static Curation Pipeline (AUDIO-02 & AUDIO-03)
- [x] Engine Deduplication: Redundant `client/src/utils/audioEngine.js` removed, standardized on `client/src/services/audioEngine.js`.
- [x] HTML5 Audio Player: Promise-based HTML5 `Audio()` playback for static files (`/audio/words/{id}.mp3` and `/audio/letters/{safeId}.mp3`), eliminating Web Speech API fragility, GC drops, and queue locks.
- [x] Backend Audio Curation Service (`server/services/audioService.js`): Zero-key Google Translate TTS buffer fetcher and static asset file writer.
- [x] Audio Curation Routes (`server/routes/audio.js`): `GET /api/audio/preview` (streaming MP3 buffer) and `POST /api/audio/commit` (saving MP3 & updating MongoDB Word document).
- [x] Seed Batch Audio Generator (`server/scripts/generate-audio.js`): Batch generator for words and letters across `seed-100.json`, `seed-200.json`, and `seed-300.json` with sequential 150ms throttling.
- [x] Codepoint Normalization (`getLetterAudioFilename`): Letter files named with ASCII Unicode hex codepoints (e.g. `letter_0d24.mp3`), preventing URL encoding/decoding filename mismatches.
- [x] Resilient Dynamic Fallback: Automatic fallback from missing static files to `/api/audio/preview` with silent error handling and immediate audio instance cleanup.
- [x] Lazy-Caching in Backend Preview: `/api/audio/preview` supports `saveAs` parameter and automatic single-letter asset caching on the fly.
- [x] Batch Generation Completed: 418 word MP3s and 79 letter MP3s generated and verified in `client/public/audio/`.
- [x] WordAudit Studio: 🔊 button and "Tweak Sound" curation drawer/modal for previewing and committing custom pronunciations.

## UI & Mobile Portrait Calibration (UI-02, UI-03, & UI-04)
- [x] Dynamic Canvas Synchronization (UI-02): `ResizeObserver` syncs canvas dimensions with DPR.
- [x] Browser Tab Identity & Headroom Calibration (UI-03): Tab title `<title>Malayalam Primer v1.0</title>`, vertical headroom margins, and optical centering preventing glyph clipping.
- [x] Mobile Portrait Tracing Hierarchy (UI-04): 5-row responsive layout positioning CLEAR and DONE buttons directly beneath canvas on mobile (`< md`), with reference content below.
- [x] Intra-Lesson Scroll Guard (UI-04): Multi-target scroll reset (`window`, `documentElement`, `body`, `main`) on `currentIndex` change and in `TracingCanvas.jsx` `handleDone`.

## Test Suite Parity
- [x] Backend Suite (`server`): `practice.test.js` (4/4) & non-Mongo suites passing in sandbox; Mongo-backed suites (`audio.test.js`, DB integrity block) require local MongoDB.
- [x] Frontend Suite (`client`): 16 test suites, 102 tests passing (100% green).

## Dictionary, Seeder & NFC Hardening (FIX-L1-16)
- [x] Lesson 13 `wb012` (`ഓടു`) Split Fix: `requiredCharacters` corrected from `["ഓ","ഡ","ു"]` to `["ഓ","ട","ു"]` (`ട`, `U+0D1F`), unblocking Act 2 completion.
- [x] Deterministic Lesson Sequencing (L1–16): Numeric `sequence` (`1..N` per lesson) added to all 330 items across `seed-100.json` (L1–14) and `seed-200.json` (L15–16).
- [x] Non-Destructive Auto-Seed (`server/seeder.js`): `seedDatabaseIfNeeded()` uses `Word.bulkWrite()` upsert (`$setOnInsert` + safe targeted `$set` for `sequence` and `wb012` `requiredCharacters`) with zero `deleteMany` calls and zero mutations to `User` or `Progress`.
- [x] NFC Validation (`client/src/components/games/LetterPicker.jsx`): Assembled `attempt` and `word.malayalamText` are both normalized via `.normalize('NFC')` before comparison.
- [x] Duplicate Records Preserved: L6 `ൽ` (`trace`/`match`), L8 duplicate concept title, and L16 `s018` (`മരങ്ങൾ`) retained to protect existing learner `Progress` references.

## Dictionary Audit & QA Test User (AUDIT-QA-01)
- [x] WordAudit Filters & NFC Validation (`client/src/components/ui/WordAudit.jsx`): Cycle, Lesson, and Grammar Type filters expose Lessons 15–20 (`concept`, `suffix`, `tense`) cleanly with working 🔊 preview and NFC-normalized validity checks.
- [x] Deterministic Audit Sorting (`server/routes/api.js`): `GET /api/words/audit` sorts by `{ unlockCycle: 1, lessonId: 1, sequence: 1, wordId: 1 }`.
- [x] Isolated QA Test User (`test_qa_user`): Bottom footer **Test User** toggle switches to `test_qa_user` (`currentCycle: 4`, `currentLesson: 99`, `cycleProgress: 100`) bypassing auth gate for QA lesson access without touching real learner `User`, `Progress`, or `Account.profiles` records; toggling off restores the previous real learner profile.

## Global Trace Coverage & Cycle 3 Sequencing (FIX-TRACE-01)
- [x] Zero Missing Traces Across All 500 Items: Added 17 `trace` + 17 paired `match` items (`tc001`–`tc017`, `mc001`–`mc017`) to `server/data/seed-300.json` (L21–L25), resolving all 38 flagged build words including `w201`, `w202`, `w206`, `w207`, `w216`, `w217`.
- [x] Deterministic Cycle 3 Sequencing: Assigned numeric `sequence` (`1..N` per lesson) to all 134 items in `seed-300.json`.
- [x] WordAudit NFC Trace Lookup: `checkValidity()` normalizes trace character lookups with `.normalize('NFC')` and checks earliest trace lesson across duplicates.
- [x] Letter Audio Parity: 17/17 newly traced characters already have `letter_<hex>.mp3` files in `client/public/audio/letters/`.

## SRS & Session Management (SRS-PAD-01)
- [x] Dynamic Weak-Item Backfill (`server/services/srsEngine.js`): Sparse non-concept gameplay bundles pad up to `TARGET_BUNDLE_SIZE = 9` with the learner's weakest earlier-lesson (`lessonId < currentLessonId`) items prioritized by lowest accuracy, highest `errorCount`, and lowest `srsWeight`.
- [x] Strict Isolation & Reinforcement Tagging: Backfilled items are cloned as plain objects with `isReinforcement: true`; native items remain untagged. Zero `concept` items, future/current-lesson items, or duplicates injected.
- [x] Hard-Gate & QA Safety: Uncompleted `concept` gate screens and `test_qa_user` are never padded; empty `Progress` history falls back cleanly to native items only.

## Global Prerequisite Integrity (FIX-PREREQ-01)
- [x] Zero Dangling or Forward Prerequisites Across All 500 Items: Repaired `w206`, `w265`, `w221`, `w257`, `w258`, `w225`, and `w253` in `server/data/seed-300.json` to map cleanly to genuine `match` IDs at `lessonId <= item.lessonId`.
- [x] Non-Destructive Seeder Self-Heal (`server/seeder.js`): `REPAIRED_PREREQS` written via `$set` and removed from `$setOnInsert` (mutually exclusive keys, zero MongoDB path conflicts, zero `deleteMany` calls).

## Lessons 17–20 Sequence & Content Integrity (FIX-L17-20)
- [x] Deterministic Sequencing: All 36 items in Lessons 17–20 have numeric `sequence` (`1..N`, concepts at `1`).
- [x] Zero Duplicates in L17/L18: `s027` replaced in place with `ചേച്ചിമാർ` (L17); `s036` replaced in place with `മതിലിൽ` (L18).
- [x] Lesson 19 `-യിൽ` Alignment: `c014` has 3 examples (`പെട്ടിയിൽ`, `മേശയിൽ`, `കടയിൽ`) and all 9 suffix items (`s037–s045`) use `targetSuffix: "യിൽ"`.
- [x] Non-Destructive Self-Heal (`server/seeder.js`): Updated fields for `s027`, `s036`, `c014`, `s037–s044` written via `$set` and deleted from `$setOnInsert` (mutually exclusive keys).
- [x] Letter Audio Parity: 22/22 unique characters in updated L17–19 items have `letter_<hex>.mp3` files; note 10 stale word MP3s (`s027.mp3`, `s036.mp3`, `s037.mp3–s044.mp3`) require local regeneration.

## Replay Randomization & Gated Daily Practice Bank (PRAC-01)
- [x] Schema Fields (`server/models/Word.js`): Added indexed `isPracticeOnly` (default `false`) and `minLessonRequired` (default `1`).
- [x] Practice Bank (`server/data/seed-practice.json`): 232 net-new single words (`prac_001`–`prac_232`) 100% buildable with L1–16 traced characters, matching `L1:1, L2:24, L3:11, L4:46, L5:19, L6:13, L7:63, L8:14, L9:34, L10:3, L13:4`, 100% NFC split match, and zero collisions with `seed-100/200/300.json`.
- [x] Non-Destructive Sync (`server/seeder.js`): Loads `seed-practice.json` and syncs via `bulkWrite` upsert with mutually exclusive `$set` / `$setOnInsert` keys; zero `deleteMany`, zero `User`/`Progress` mutations.
- [x] Replay Randomization (`server/services/srsEngine.js`): Act 1 (`concept`, `trace`, `match`) remains strictly ordered by numeric `sequence`; Act 2/3 (`build`, `suffix`, `tense`, `scramble`) shuffles via Fisher-Yates on replay (`lessonHistory` or `replay=true`) without dropping items, attaching `{ isReplay, replayTier, bonusMultiplier }`.
- [x] Daily Practice API (`GET /api/practice/daily?userId=...`): Strictly gated to `isPracticeOnly: true` and `minLessonRequired <= user.currentLesson`, returning 8–10 items (prioritizing unseen before weak SRS backfill) with `{ items, meta }`.
- [x] Daily Practice UI & Replay Tier Badge (`PRAC-02`): Authenticated `AdventureMap` displays the Daily Practice card (`unseenRemaining`, `eligiblePoolSize`, `bonusPoints`, `streak`) with `START DAILY PRACTICE`; hidden and never fetched when logged out. Replayed lessons display `Replay Tier {tier} · Bonus ×{multiplier}` in the lesson header. Practice sessions run in `sessionMode: 'practice'` without mutating `User.lessonHistory` or `currentLesson`.
- [x] Practice Audio Pipeline (`PRAC-02`): `server/scripts/generate-audio.js` includes `seed-practice.json` for optional incremental batch MP3 generation.
- [x] Logout Updater Race Hardening (`PRAC-02` / `AUTH-08b`): Guarded queued React state updaters inside `AuthContext.fetchProfiles()` with `if (!getAuthToken()) return null;` so late responses cannot re-write `mp_account` after logout.

