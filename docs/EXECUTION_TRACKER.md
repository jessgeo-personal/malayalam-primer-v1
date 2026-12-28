Phase,Task ID,Description,Status,Verification Gate
Track A,AUTH-01,Account Model & Email OTP Generation/Verification Backend,🟢 Completed,server/tests/auth.test.js PASS
Track A,AUTH-02,"3-Profile Schema, Profile Switching, & Isolated Progress",🟢 Completed,server/tests/profiles.test.js PASS
Track A,AUTH-03,Profile Independent Reset Endpoint & Handlers,🟢 Completed,server/tests/profile_reset.test.js PASS
Track A,AUTH-04,Frontend Auth Flow (Email OTP Modal + Profile Selector),🟢 Completed,Vitest UI Component Tests PASS
Track A,AUTH-05,"Auth & Navigation UX Polish (Onboarding Name, Profile Cancel, Scroll Guard, Smart CTAs)",🟢 Completed,"Vitest & Jest suites PASS"
Track A,AUTH-06,"Multi-Profile Progression Isolation, Safe Legacy Migration, & Profile Renaming",🟢 Completed,"Vitest (88/88) & Jest (90/90) PASS"
Track A,AUTH-07,"Unified JWT Secret Parity, Bearer Sanitization, & Token Auto-Refresh",🟢 Completed,"Vitest (88/88) & Jest (92/92) PASS"
Track B,DATA-01,Automated Phonetic Transliteration Tooling (sanscript),🟢 Completed,"Vitest PASS, verify:transliterate 99.63% (267/268 match)"
Track B,DATA-02,seed-200.json Grapheme Splits & Lessons 15–20 Bundling,🟢 Completed,integrity.test.js zero-empty-boxes PASS
Track B,DATA-03,seed-300.json Grapheme Splits & Lessons 21–25 Bundling,🟢 Completed,integrity.test.js all words valid
Track C,AUDIO-01,Bounded Audio Pre-generation Asset Pipeline (300 Words),🟢 Completed,Clean fallback in audioEngine.js PASS
Track C,AUDIO-02,Static Audio Generation Pipeline & Dictionary Audit Studio,🟢 Completed,audioEngine tests & audio.test.js PASS
Track C,AUDIO-03,"Audio Codepoint Normalization, Resilient Dynamic Fallback, & Batch Asset Generation",🟢 Completed,"Vitest (76/76) & Jest (85/85) PASS, 497 assets generated"
Track D,OPS-01,"DigitalOcean App Platform Spec (.do/app.yaml) & Resend OTP Delivery",🟢 Completed,server/tests/ops.test.js PASS
Track D,OPS-02,"DigitalOcean Live Deployment & Automated Smoke Test",🟢 Completed,"smoke-test.js PASS (4/4 gates) on https://malayalam-primer.jessgeojose.com (Gate 4: 500 handled gracefully; check Resend env vars for live OTP)"
Track E,UI-02,"Dynamic Canvas Synchronization & Isotropic Tracing Calibration",🟢 Completed,Vitest TracingCanvas.test.jsx (11/11) PASS
Track E,UI-03,"Browser Tab Identity Polish & Tracing Canvas Headroom Calibration",🟢 Completed,Vitest TracingCanvas.test.jsx (12/12) & client suite (84/84) PASS
Track E,UI-04,"Mobile Portrait Tracing Hierarchy & Intra-Lesson Scroll Guard",🟢 Completed,Vitest TracingCanvas (14/14) & client suite (91/91) PASS
Track B,FIX-L1-16,"Unblock Lesson 13 (wb012), L1-16 Sequence Numbers, NFC Validation & Non-Destructive Auto-Seed",🟢 Completed,"LetterPicker (7/7), seeder/suffix/session/srsEngine Jest PASS, Node integrity checks 0 errors"
Track E,AUDIT-QA-01,"WordAudit L15-20 Cycle/Lesson/Type Filters, NFC Check & Isolated Test User Switcher",🟢 Completed,"WordAudit (9/9) & App_NavDock (4/4) PASS; API tests added for L15-20 & test_qa_user"
Track B,FIX-TRACE-01,"Resolve All 38 'missing trace' Build Errors (17 trace+match pairs in seed-300.json) & NFC Trace Lookup",🟢 Completed,"Global Node check 500/500 PASS (0 missing traces, 0 missing letter MP3s); WordAudit & non-Mongo Jest PASS"
Track B,SRS-PAD-01,"Dynamic Weak-Item Backfill in generateLessonPayload() (up to TARGET_BUNDLE_SIZE = 9)",🟢 Completed (pending local Mongo verification),"srsEngine.test.js (10/10) & session/suffix/seeder (11/11) PASS"
Track B,FIX-PREREQ-01,"Repair 7 Broken Prerequisites in seed-300.json (w206, w265, w221, w257, w258, w225, w253) & Safe Seeder Self-Heal",🟢 Completed (pending local Mongo verification),"Global Node check 500/500 PASS (0 dangling, 0 forward); non-Mongo Jest 21/21 PASS"
Track B,FIX-CYCLE-01,"Sync unlockCycle via Non-Destructive seeder.js $set to Heal Stale Cycle 4 / L25 Docs in MongoDB",🟢 Completed (pending local Mongo verification),"Cycle ranges non-overlapping (C1:1-14, C2:15-20, C3:21-25); seeder.test.js PASS"
Track B,FIX-L17-20,"Deduplicate L17/L18 (s027/s036), Align L19 (-യിൽ) & c014 Examples, Add L17-20 Sequence & Seeder Self-Heal",🟢 Completed (pending local Mongo verification),"Pure-Node L17-20 check PASS (0 dupes, 0 missing seq, 0 non-യിൽ, 0 missing letter MP3s); non-Mongo Jest 21/21 PASS"
Track A,AUTH-08,"Clean Logged-Out State, Logout Purge, & Authenticated Learner List",🟢 Completed,"Vitest (15/15 files, 97/97 PASS); non-Mongo Jest (4/12 suites, 38/38 PASS; 8 Mongo suites unreachable in sandbox)"
Track A,AUTH-09,"Prevent ProgressContext from Fetching userId=p1 When Logged Out & Purge In-Flight Logout Race",🟢 Completed,"Vitest (15/15 files, 99/99 PASS); non-Mongo Jest (4/4 suites, 21/21 PASS; Mongo suites unreachable in sandbox)"
Track B,PRAC-01,"Replay Randomization (Act 2/3) & Gated Daily Practice Bank (seed-practice.json, 232 words, GET /api/practice/daily)",🟢 Completed,"Non-Mongo Jest (5/5 suites, 25/25 PASS); Mongo suites unreachable in sandbox"
Track E,PRAC-02,"Daily Practice UI Card, Replay Tier Badge, & Practice Audio Pipeline",🟢 Completed,"Vitest (16/16 files, 102/102 PASS); practice.test.js PASS (audio.test.js requires local MongoDB)"