const fs = require('fs');
const path = require('path');
const express = require('express');
const request = require('supertest');

jest.mock('../models/Word');
jest.mock('../models/Progress');
jest.mock('../models/User');

const Word = require('../models/Word');
const Progress = require('../models/Progress');
const User = require('../models/User');
const srsEngine = require('../services/srsEngine');
const apiRoutes = require('../routes/api');

const DATA_DIR = path.resolve(__dirname, '../data');
const PRACTICE_PATH = path.join(DATA_DIR, 'seed-practice.json');

const toDoc = (obj) => ({
  ...obj,
  toObject: () => ({ ...obj })
});

const mockChain = (data) => ({
  sort: jest.fn().mockResolvedValue(data),
  limit: jest.fn().mockResolvedValue(data),
  then: (resolve, reject) => Promise.resolve(data).then(resolve, reject)
});

describe('PRAC-01: Replay Randomization & Gated Daily Practice Bank (RED)', () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  describe('1. Practice Bank Integrity (seed-practice.json)', () => {
    it('exists, loads cleanly, and passes isPracticeOnly / minLessonRequired / NFC / uniqueness invariants', () => {
      expect(fs.existsSync(PRACTICE_PATH)).toBe(true);

      const practiceWords = JSON.parse(fs.readFileSync(PRACTICE_PATH, 'utf8'));
      expect(Array.isArray(practiceWords)).toBe(true);
      expect(practiceWords.length).toBeGreaterThanOrEqual(200);

      const coreWords = ['seed-100.json', 'seed-200.json', 'seed-300.json'].flatMap((f) =>
        JSON.parse(fs.readFileSync(path.join(DATA_DIR, f), 'utf8'))
      );
      const coreIds = new Set(coreWords.map((w) => w.wordId));
      const coreTexts = new Set(
        coreWords.filter((w) => w.malayalamText).map((w) => w.malayalamText.normalize('NFC').trim())
      );

      const seenIds = new Set();
      const seenTexts = new Set();

      for (const item of practiceWords) {
        expect(item.isPracticeOnly).toBe(true);
        expect(typeof item.minLessonRequired).toBe('number');
        expect(item.minLessonRequired).toBeGreaterThanOrEqual(1);
        expect(item.minLessonRequired).toBeLessThanOrEqual(16);
        expect(Array.isArray(item.requiredCharacters)).toBe(true);
        expect(item.requiredCharacters.length).toBeGreaterThan(0);

        const assembled = item.requiredCharacters.join('').normalize('NFC');
        const target = (item.malayalamText || '').normalize('NFC');
        expect(assembled).toBe(target);

        expect(seenIds.has(item.wordId)).toBe(false);
        expect(coreIds.has(item.wordId)).toBe(false);
        seenIds.add(item.wordId);

        expect(seenTexts.has(target)).toBe(false);
        expect(coreTexts.has(target)).toBe(false);
        seenTexts.add(target);
      }
    });
  });

  describe('2. Replay Randomization (Act 1 Deterministic vs Act 2/3 Shuffled)', () => {
    it('keeps Act 1 (concept, trace, match) strictly ordered by numeric sequence even on replay', async () => {
      const act1Items = [
        toDoc({ wordId: 'c1', lessonId: 1, sequence: 1, lessonType: 'concept', malayalamText: 'അ' }),
        toDoc({ wordId: 't1', lessonId: 1, sequence: 2, lessonType: 'trace', malayalamText: 'അ' }),
        toDoc({ wordId: 't2', lessonId: 1, sequence: 3, lessonType: 'trace', malayalamText: 'ആ' }),
        toDoc({ wordId: 't3', lessonId: 1, sequence: 4, lessonType: 'trace', malayalamText: 'ഇ' }),
        toDoc({ wordId: 'm1', lessonId: 1, sequence: 5, lessonType: 'match', malayalamText: 'അ', prerequisites: ['t1'] }),
        toDoc({ wordId: 'm2', lessonId: 1, sequence: 6, lessonType: 'match', malayalamText: 'ആ', prerequisites: ['t2'] }),
        toDoc({ wordId: 'm3', lessonId: 1, sequence: 7, lessonType: 'match', malayalamText: 'ഇ', prerequisites: ['t3'] })
      ];

      Word.find.mockImplementation((query) => {
        if (query && query.lessonType === 'build') return mockChain([]);
        return mockChain(act1Items);
      });
      Progress.find.mockResolvedValue([]);
      User.findOne.mockResolvedValue({
        userId: 'replay_user',
        currentLesson: 5,
        lessonHistory: [{ lessonId: 1, stars: 3 }]
      });

      const bundle = await srsEngine.generateLessonPayload('replay_user', 1, [], {
        replay: true,
        rng: () => 0.123
      });

      expect(bundle.map((i) => i.wordId)).toEqual(['c1', 't1', 't2', 't3']);
    });

    it('shuffles Act 2/3 items on replay without dropping items or mutating lessonHistory', async () => {
      const act2Items = [
        toDoc({ wordId: 'w1', lessonId: 2, sequence: 1, lessonType: 'build', malayalamText: 'അട' }),
        toDoc({ wordId: 'w2', lessonId: 2, sequence: 2, lessonType: 'build', malayalamText: 'കള' }),
        toDoc({ wordId: 'w3', lessonId: 2, sequence: 3, lessonType: 'build', malayalamText: 'തള' }),
        toDoc({ wordId: 'w4', lessonId: 2, sequence: 4, lessonType: 'build', malayalamText: 'ആട' }),
        toDoc({ wordId: 'w5', lessonId: 2, sequence: 5, lessonType: 'build', malayalamText: 'നാട്' }),
        toDoc({ wordId: 'w6', lessonId: 2, sequence: 6, lessonType: 'build', malayalamText: 'ചെടി' })
      ];
      const originalHistory = [{ lessonId: 2, stars: 3 }];

      Word.find.mockImplementation(() => mockChain(act2Items));
      Progress.find.mockResolvedValue([]);
      User.findOne.mockResolvedValue({
        userId: 'replay_user',
        currentLesson: 5,
        lessonHistory: [...originalHistory]
      });

      // Deterministic RNG producing a non-identity Fisher-Yates permutation
      let seed = 0.77;
      const rng = () => {
        seed = (seed * 9301 + 49297) % 233280;
        return seed / 233280;
      };

      const bundle = await srsEngine.generateLessonPayload('replay_user', 2, [], { replay: true, rng });
      const returnedIds = bundle.map((i) => i.wordId);

      // No items dropped
      expect(returnedIds.length).toBe(act2Items.length);
      expect(new Set(returnedIds)).toEqual(new Set(['w1', 'w2', 'w3', 'w4', 'w5', 'w6']));
      // Order changed from deterministic sequence [w1..w6]
      expect(returnedIds).not.toEqual(['w1', 'w2', 'w3', 'w4', 'w5', 'w6']);
      // Replay flag / bonus metadata attached
      expect(bundle.every((i) => i.isReplay === true)).toBe(true);
    });
  });

  describe('3. Daily Practice Gating (GET /api/practice/daily)', () => {
    it('strictly returns items with minLessonRequired <= user.currentLesson and blocks L3-L16 leakage', async () => {
      const app = express();
      app.use(express.json());
      app.use('/api', apiRoutes);

      const mockPracticePool = [
        toDoc({ wordId: 'prac_001', malayalamText: 'ആമ', isPracticeOnly: true, minLessonRequired: 1, lessonType: 'build' }),
        toDoc({ wordId: 'prac_002', malayalamText: 'അട', isPracticeOnly: true, minLessonRequired: 2, lessonType: 'build' }),
        toDoc({ wordId: 'prac_003', malayalamText: 'കള', isPracticeOnly: true, minLessonRequired: 2, lessonType: 'build' }),
        toDoc({ wordId: 'prac_004', malayalamText: 'തള', isPracticeOnly: true, minLessonRequired: 2, lessonType: 'build' }),
        toDoc({ wordId: 'prac_050', malayalamText: 'മാല', isPracticeOnly: true, minLessonRequired: 3, lessonType: 'build' }),
        toDoc({ wordId: 'prac_150', malayalamText: 'മഴ', isPracticeOnly: true, minLessonRequired: 6, lessonType: 'build' }),
        toDoc({ wordId: 'prac_230', malayalamText: 'ഓണം', isPracticeOnly: true, minLessonRequired: 13, lessonType: 'build' })
      ];

      User.findOne.mockResolvedValue({
        userId: 'learner_l2',
        currentLesson: 2,
        currentCycle: 1,
        lessonHistory: [{ lessonId: 1, stars: 3 }]
      });
      Progress.find.mockResolvedValue([]);
      Word.find.mockImplementation((query) => {
        const filtered = mockPracticePool.filter((w) => {
          if (query?.isPracticeOnly === true && w.isPracticeOnly !== true) return false;
          if (query?.minLessonRequired && typeof query.minLessonRequired.$lte === 'number') {
            return w.minLessonRequired <= query.minLessonRequired.$lte;
          }
          return true;
        });
        return mockChain(filtered);
      });

      const res = await request(app).get('/api/practice/daily?userId=learner_l2');
      expect(res.status).toBe(200);
      expect(Array.isArray(res.body.items)).toBe(true);
      expect(res.body.items.length).toBeGreaterThan(0);
      expect(res.body.items.length).toBeLessThanOrEqual(10);

      for (const item of res.body.items) {
        expect(item.isPracticeOnly).toBe(true);
        expect(item.minLessonRequired).toBeLessThanOrEqual(2);
      }

      const leakedIds = res.body.items
        .map((i) => i.wordId)
        .filter((id) => ['prac_050', 'prac_150', 'prac_230'].includes(id));
      expect(leakedIds).toEqual([]);
    });
  });
});
