# PRAC-02: Daily Practice UI, Replay Tier Badge, & Practice Audio Pipeline

## 1. Goal & Scope
Surface the **Daily Practice** bank (`seed-practice.json`, `GET /api/practice/daily?userId=...`) inside the authenticated learner dashboard, display a compact **Replay Tier & Bonus** badge when replaying a lesson (`isReplay: true`), and register `seed-practice.json` in `server/scripts/generate-audio.js` for optional batch MP3 generation.

### Production Safety Guardrails
- Work on `dev` (do NOT commit directly to `main`).
- Do NOT break `AUTH-08`/`AUTH-09` logged-out gating, `test_qa_user` toggle, or core Lessons 1–25.
- Follow strict **RED → GREEN TDD**.
- Do NOT run live TTS generation inside the sandbox.

## 2. Design Details
### A. `client/src/context/ProgressContext.jsx`
- Add state: `dailyPracticeMeta` (`null` when logged out / not loaded), `practiceItems` (`[]`).
- Add `fetchDailyPractice(id = userId)`:
  - Strictly gated on `hasAuthProvider && !isAuthenticated && !isTestMode` (returns `null` without fetching when logged out, matching `AUTH-09`).
  - Calls `authFetch(getApiUrl('/api/practice/daily?userId=...'))`.
  - Updates `dailyPracticeMeta` (`{ userId, currentLesson, eligiblePoolSize, unseenRemaining, bonusPoints, streak }`).
- Add `startDailyPractice()`:
  - Strictly gated on auth / QA mode.
  - Fetches `/api/practice/daily?userId=...`, sets `sessionMode = 'practice'`, `sessionStatus = 'active'`, `sessionItems = data.items`, `currentIndex = 0`, `activeLessonId = null`.
  - On completion (`completeSession` when `mode === 'practice'`), sets `sessionStatus = 'complete'` and `lastStars = 3` **without** calling `/api/session/lesson/complete` (never mutates `User.lessonHistory` or `currentLesson`).
- Reset `dailyPracticeMeta = null` on logout / `mp-logout` / `!isAuthenticated`.
- Auto-fetch `fetchDailyPractice` inside `fetchStats` / authenticated mount when `isAuthenticated && activeProfileId` (non-blocking).

### B. `client/src/components/ui/AdventureMap.jsx` & `client/src/App.jsx`
- Add a clean **Daily Practice** Bento card inside `AdventureMap.jsx` (shown only when `isAuthenticated && dailyPracticeMeta`):
  - Displays `unseenRemaining`, `eligiblePoolSize`, `bonusPoints`, and `streak`.
  - Includes a large tablet-friendly **Start Daily Practice** action button (`data-testid="daily-practice-start-btn"`).
  - Stays hidden when logged out (`!isAuthenticated`).
- Inside the active lesson header in `App.jsx`:
  - When `currentItem?.isReplay === true`, render a compact pill badge (`data-testid="replay-tier-badge"`):
    `Replay Tier {tier} · Bonus ×{multiplier}` (formatting numeric or string tiers cleanly).
  - Also show a `"Daily Practice"` pill label when `sessionMode === 'practice'`.

### C. `server/scripts/generate-audio.js`
- Add `'seed-practice.json'` to the seed JSON list loaded for batch word MP3 generation (incremental; skips existing MP3s; lazy `/api/audio/preview` fallback continues working).

## 3. 4-Pillar Testing Strategy
- **Accuracy:** Logged-out state never fetches `/api/practice/daily` and hides the card; authenticated state fetches with `userId=<activeProfileId>` and displays exact metadata counts.
- **Visual Consistency:** Tablet-friendly touch target button in Neo-Bento style; compact replay pill badge in the lesson header.
- **Functional Adherence:** Clicking **Start Daily Practice** calls `/api/practice/daily?userId=<activeProfileId>` and launches the returned items in `sessionMode: 'practice'` without touching core lesson completion.
- **Process Faultlines:** Handles failed/empty `/api/practice/daily` responses gracefully without crashing `AdventureMap`.
