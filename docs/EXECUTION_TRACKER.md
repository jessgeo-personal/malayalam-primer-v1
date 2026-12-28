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
Track D,OPS-02,"DigitalOcean Live Deployment & Automated Smoke Test",🟡 In-Progress,"server/scripts/smoke-test.js PASS"
Track E,UI-02,"Dynamic Canvas Synchronization & Isotropic Tracing Calibration",🟢 Completed,Vitest TracingCanvas.test.jsx (11/11) PASS
Track E,UI-03,"Browser Tab Identity Polish & Tracing Canvas Headroom Calibration",🟢 Completed,Vitest TracingCanvas.test.jsx (12/12) & client suite (84/84) PASS
Track E,UI-04,"Mobile Portrait Tracing Hierarchy & Intra-Lesson Scroll Guard",🟢 Completed,Vitest TracingCanvas (14/14) & client suite (91/91) PASS
Track B,FIX-L1-16,"Unblock Lesson 13 (wb012), L1-16 Sequence Numbers, NFC Validation & Non-Destructive Auto-Seed",🟢 Completed,"LetterPicker (7/7), seeder/suffix/session/srsEngine Jest PASS, Node integrity checks 0 errors"