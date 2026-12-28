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
- [x] Automated Deployment Smoke Test (`server/scripts/smoke-test.js`): All 4 gates passing.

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
- [x] Backend Suite (`server`): 12 test suites, 92 tests passing (100% green).
- [x] Frontend Suite (`client`): 15 test suites, 91 tests passing (100% green).

## Dictionary, Seeder & NFC Hardening (FIX-L1-16)
- [x] Lesson 13 `wb012` (`ഓടു`) Split Fix: `requiredCharacters` corrected from `["ഓ","ഡ","ു"]` to `["ഓ","ട","ു"]` (`ട`, `U+0D1F`), unblocking Act 2 completion.
- [x] Deterministic Lesson Sequencing (L1–16): Numeric `sequence` (`1..N` per lesson) added to all 330 items across `seed-100.json` (L1–14) and `seed-200.json` (L15–16).
- [x] Non-Destructive Auto-Seed (`server/seeder.js`): `seedDatabaseIfNeeded()` uses `Word.bulkWrite()` upsert (`$setOnInsert` + safe targeted `$set` for `sequence` and `wb012` `requiredCharacters`) with zero `deleteMany` calls and zero mutations to `User` or `Progress`.
- [x] NFC Validation (`client/src/components/games/LetterPicker.jsx`): Assembled `attempt` and `word.malayalamText` are both normalized via `.normalize('NFC')` before comparison.
- [x] Duplicate Records Preserved: L6 `ൽ` (`trace`/`match`), L8 duplicate concept title, and L16 `s018` (`മരങ്ങൾ`) retained to protect existing learner `Progress` references.

