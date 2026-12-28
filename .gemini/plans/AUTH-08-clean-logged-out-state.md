# AUTH-08: Clean Logged-Out State, Logout Purge, & Authenticated Learner List

## 1. Goal & Scope
Ensure Malayalam Prime starts in a strictly clean logged-out state when no valid JWT exists, performs a complete client-side purge on logout (and 401 expiration), and only renders real learner profiles when authenticated with profiles fetched from the backend.

### Production Safety Guardrails
- Work on `dev` branch (never commit directly to `main`).
- Do NOT modify MongoDB schemas or run destructive commands against `Account`, `User`, or `Progress`.
- Preserve `getAuthToken()` / `AUTH-07` token sanitization.
- Preserve `default_user` legacy migration (`AUTH-06`) and `test_qa_user` footer toggle (`AUDIT-QA-01`).

## 2. Read-Only Diagnosis Summary
1. **`"Lola"`**: 0 occurrences across `client/src/` and `server/`. Any `"Lola"` visible on startup/after logout comes from stale `localStorage` (`mp_account`, `account`, `mp_active_profile_id`, `mp_userId`) or a previously persisted backend profile. In `AuthContext.jsx`, `account` and `activeProfile` were initialized from `localStorage` even when `getStoredToken()` returned `null`, and the 401 handler cleared `token` without clearing cached `account`/`activeProfile`.
2. **`"Learner 1"`, `"Learner 2"`, `"Learner 3"`**:
   - `client/src/App.jsx` (lines 185–194): Unauthenticated header renders a hardcoded `<select>` with `<option>Learner 1</option>`, `<option>Learner 2</option>`, `<option>Learner 3</option>`.
   - `client/src/App.jsx` (line 206): Avatar check references `userId === 'Learner 2'`.
   - `client/src/App.jsx` (line 421): Footer test-user toggle fallback passes `'Learner 1'`.
   - `client/src/context/ProgressContext.jsx` (lines 14, 85): Defaults `userId` and `toggleTestMode` restore fallback to `'Learner 1'`.
3. **Incomplete Logout Purge**:
   - `AuthContext.logout()` clears token/account/profile keys, but does NOT clear `mp_userId` or `mp_prev_userId`.
   - `ProgressContext` in-memory state (`score`, `masteredCharacters`, `lessonHistory`, `currentLesson`, `currentCycle`, `cycleProgress`, `needsRevision`, `sessionItems`, `sessionMode`, `sessionStatus`) is not reset on logout.
4. **Missing Profile Auto-Restore & Gating**:
   - `AuthContext` does not expose `profiles` directly or call `fetchProfiles()` on mount when a valid token exists.
   - `ProfileSelector.jsx` checks `if (!account)` rather than `if (!isAuthenticated || profiles.length === 0)`.

## 3. Architecture & Changes
1. **`client/src/context/AuthContext.jsx`**:
   - **Unauthenticated Startup:** When `getStoredToken()` is `null`, initialize `token = null`, `account = null`, `activeProfile = null`, `isAuthenticated = false`, `profiles = []` (ignore any orphaned `mp_account` / `mp_active_profile_id` in `localStorage`).
   - **Session Restore:** On mount, if a valid token exists (per `getAuthToken()`), hydrate cached `account`/`activeProfile` and call `fetchProfiles()` so the real backend `profiles` list is restored on page refresh. Also sync `activeProfile` if backend profiles updated.
   - **Complete Logout Cleanup:** Create a shared `clearAuthStorage()` helper that removes `mp_token`, `token`, `mp_auth_token`, `auth_token`, `mp_account`, `account`, `mp_active_profile_id`, `active_profile_id`, `mp_userId`, and `mp_prev_userId` from `localStorage`. Call it in both `logout()` and 401 unauthorized handling.
   - Dispatch a lightweight `window.dispatchEvent(new CustomEvent('mp-logout'))` inside `logout()` so `ProgressContext` immediately purges all in-memory state.
2. **`client/src/context/ProgressContext.jsx`**:
   - When `mp-logout` fires (or `auth.isAuthenticated` transitions from `true` → `false`), reset in-memory state (`userId` to `null` if no fallback test mode, `score = 0`, `masteredCharacters = []`, `needsRevision = false`, `currentLesson = 1`, `lessonHistory = []`, `currentCycle = 1`, `cycleProgress = 0`, `sessionMode = 'map'`, `sessionStatus = 'idle'`, `sessionItems = []`, `currentIndex = 0`, `sessionErrors = 0`, `sessionStats = { correct: 0, errors: 0 }`, `completedItems = new Set()`, `itemFailCounts = {}`).
   - Do not fetch stats for a non-existent/logged-out user when `AuthProvider` is mounted and `!isAuthenticated && !isTestMode` (while keeping standalone `ProgressContext.test.jsx` behavior intact).
   - Keep `QA_TEST_USER_ID = 'test_qa_user'` toggle working seamlessly (saves/restores previous `userId`).
3. **`client/src/components/ui/ProfileSelector.jsx`**:
   - Gate rendering behind `if (!isAuthenticated || profiles.length === 0) return null;`.
4. **`client/src/App.jsx`**:
   - Remove the hardcoded unauthenticated `<select>` (`Learner 1` / `Learner 2` / `Learner 3`) from the header. When logged out, show only the **Login** pill button (`data-testid="login-trigger"`) — and optionally the neutral avatar icon.
   - Gate `<ProfileSelector>` behind `showProfiles && isAuthenticated && profiles.length > 0`.
   - When `logout` is clicked, also close `showProfiles` (`setShowProfiles(false)`).
   - Remove hardcoded `'Learner 2'` avatar check.

## 4. Architectural Integrity Check
- **PWA Safety:** No changes to `vite-plugin-pwa`, manifest, or service worker.
- **Local Pathing:** All API calls continue using `getApiUrl('/api/...')` and `authFetch` / `getAuthHeaders()` (zero hardcoded `localhost`).
- **SRS Safety:** Zero changes to backend SRS engine, `Word`, `User`, `Progress`, or `Account` schemas.

## 5. Testing Strategy (4-Pillar Evaluation Matrix)
### Pillar 1 — Accuracy
- Empty `localStorage` initializes `account = null`, `profiles = []`, `activeProfile = null`, `isAuthenticated = false`.
- Orphaned `mp_account` / `mp_active_profile_id` without a token is ignored and never produces a logged-in or `"Lola"` state.
- Valid existing JWT (`mp_token` / `mp_auth_token`) auto-restores real backend `profiles` via `GET /api/auth/profiles` on refresh.

### Pillar 2 — Visual Consistency
- Logged-out header shows a clean tablet-friendly **Login** trigger button without cluttered hardcoded `"Learner 1/2/3"` dropdowns.
- Authenticated header shows active profile badge, profile switcher, and Exit/Logout button.

### Pillar 3 — Functional Adherence
- Clicking **Logout** clears all auth/profile `localStorage` keys (`mp_token`, `token`, `mp_auth_token`, `auth_token`, `mp_account`, `account`, `mp_active_profile_id`, `active_profile_id`, `mp_userId`, `mp_prev_userId`).
- After logout, `ProfileSelector` is hidden, `"Learner 1/2/3"` do not remain rendered, and in-memory `ProgressContext` resets cleanly.
- `test_qa_user` footer toggle continues to function for QA bypass.

### Pillar 4 — Process Faultlines (Edge Cases)
- 401 response on `GET /api/auth/profiles` clears all auth/profile storage and resets state cleanly to logged-out while opening `AuthModal`.
- Malformed/corrupted JSON in `mp_account` falls back safely to `null`.
- Standalone `ProgressProvider` (without `AuthProvider`) continues passing `ProgressContext.test.jsx`.

## 6. Verification Gates
1. **RED Phase:** Add AUTH-08 tests to `client/src/tests/AuthFlow.test.jsx` and run `npx vitest run src/tests/AuthFlow.test.jsx` (expect failures).
2. **GREEN Phase:** Apply minimal fixes and run:
   - `cd client && npm test -- --run`
   - `cd server && npm test`
3. Update `APP_VERSION`, `docs/EXECUTION_TRACKER.md`, `.gemini/docs/regression_checklist.md`, `.gemini/log/CHANGELOG.md`, and `docs/log/CHANGELOG.md`.
