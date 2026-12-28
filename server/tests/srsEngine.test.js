const srsEngine = require('../services/srsEngine');
const Word = require('../models/Word');
const Progress = require('../models/Progress');
const User = require('../models/User');

describe('SRS Engine Logic', () => {
  test('should increase weight for correct answers', () => {
    const oldWeight = 1.0;
    const newWeight = srsEngine.calculateNewWeight(oldWeight, true, 5000);
    expect(newWeight).toBeGreaterThan(oldWeight);
  });

  test('should decrease weight for incorrect answers', () => {
    const oldWeight = 5.0;
    const newWeight = srsEngine.calculateNewWeight(oldWeight, false, 5000);
    expect(newWeight).toBeLessThan(oldWeight);
  });

  test('should provide a boost for fast response times', () => {
    const weight1 = srsEngine.calculateNewWeight(1.0, true, 8000);
    const weight2 = srsEngine.calculateNewWeight(1.0, true, 2000); // Faster
    expect(weight2).toBeGreaterThan(weight1);
  });

  test('should respect the minimum weight of 1.0', () => {
    const newWeight = srsEngine.calculateNewWeight(1.0, false, 5000);
    expect(newWeight).toBe(1.0);
  });

  test('should respect the maximum weight of 50.0', () => {
    const newWeight = srsEngine.calculateNewWeight(50.0, true, 1000);
    expect(newWeight).toBe(50.0);
  });
});

describe('SRS-PAD-01: Dynamic Weak-Item Backfill', () => {
  const wrapDoc = (obj) => ({
    ...obj,
    toObject: () => ({ ...obj })
  });

  const makeQuery = (docs) => {
    const result = Promise.resolve(docs.map(wrapDoc));
    result.sort = () => makeQuery(docs);
    result.limit = (n) => makeQuery(docs.slice(0, n));
    return result;
  };

  const nativeL14Builds = [
    { wordId: 'wb014', lessonId: 14, sequence: 3, lessonType: 'build', malayalamText: 'പോയി', prerequisites: ['cb014_a2'] },
    { wordId: 'wb015', lessonId: 14, sequence: 4, lessonType: 'build', malayalamText: 'വന്നു', prerequisites: ['cb014_a2'] },
    { wordId: 'wb016', lessonId: 14, sequence: 5, lessonType: 'build', malayalamText: 'കളിച്ചു', prerequisites: ['cb014_a2'] }
  ];

  const earlierWords = [
    { wordId: 'w_prev_1', lessonId: 3, sequence: 1, lessonType: 'build', malayalamText: 'അമ്മ' },
    { wordId: 'w_prev_2', lessonId: 4, sequence: 2, lessonType: 'build', malayalamText: 'ആന' },
    { wordId: 'w_prev_3', lessonId: 5, sequence: 3, lessonType: 'build', malayalamText: 'വീട്' },
    { wordId: 'w_prev_4', lessonId: 6, sequence: 4, lessonType: 'build', malayalamText: 'മരം' },
    { wordId: 'w_prev_5', lessonId: 7, sequence: 5, lessonType: 'build', malayalamText: 'പൂച്ച' },
    { wordId: 'w_prev_6', lessonId: 8, sequence: 6, lessonType: 'build', malayalamText: 'പഴം' },
    { wordId: 'w_prev_7', lessonId: 9, sequence: 7, lessonType: 'build', malayalamText: 'കുട്ടി' },
    { wordId: 'c_prev_1', lessonId: 5, sequence: 0, lessonType: 'concept', malayalamText: 'Earlier Concept' },
    { wordId: 'w_future_1', lessonId: 18, sequence: 1, lessonType: 'suffix', malayalamText: 'വീട്ടിൽ' }
  ];

  const allCatalog = [...nativeL14Builds, ...earlierWords];

  const mockWordFind = (filter = {}) => {
    let matches = allCatalog;
    if (typeof filter.lessonId === 'number') {
      matches = matches.filter((w) => w.lessonId === filter.lessonId);
    } else if (filter.lessonId && typeof filter.lessonId.$lt === 'number') {
      matches = matches.filter((w) => w.lessonId < filter.lessonId.$lt);
    }
    if (filter.lessonType && filter.lessonType.$ne) {
      matches = matches.filter((w) => w.lessonType !== filter.lessonType.$ne);
    } else if (typeof filter.lessonType === 'string') {
      matches = matches.filter((w) => w.lessonType === filter.lessonType);
    }
    if (filter.wordId && Array.isArray(filter.wordId.$in)) {
      matches = matches.filter((w) => filter.wordId.$in.includes(w.wordId));
    }
    if (typeof filter.requiredCharacters === 'string') {
      matches = matches.filter((w) => (w.requiredCharacters || []).includes(filter.requiredCharacters));
    }
    return makeQuery(matches);
  };

  afterEach(() => {
    jest.restoreAllMocks();
  });

  test('1. Pads sparse lesson bundle (3 native items) up to 9 items with weakest earlier items', async () => {
    const progressDocs = [
      { userId: 'u1', itemId: 'cb014_a2', itemType: 'word', correctCount: 1, errorCount: 0, encounters: 1, srsWeight: 1.5 },
      { userId: 'u1', itemId: 'w_prev_1', itemType: 'word', correctCount: 1, errorCount: 5, encounters: 6, srsWeight: 1.0 },
      { userId: 'u1', itemId: 'w_prev_2', itemType: 'word', correctCount: 1, errorCount: 4, encounters: 5, srsWeight: 1.0 },
      { userId: 'u1', itemId: 'w_prev_3', itemType: 'word', correctCount: 1, errorCount: 3, encounters: 4, srsWeight: 1.2 },
      { userId: 'u1', itemId: 'w_prev_4', itemType: 'word', correctCount: 1, errorCount: 3, encounters: 4, srsWeight: 1.3 },
      { userId: 'u1', itemId: 'w_prev_5', itemType: 'word', correctCount: 1, errorCount: 2, encounters: 3, srsWeight: 1.5 },
      { userId: 'u1', itemId: 'w_prev_6', itemType: 'word', correctCount: 2, errorCount: 1, encounters: 3, srsWeight: 2.0 },
      { userId: 'u1', itemId: 'w_prev_7', itemType: 'word', correctCount: 5, errorCount: 0, encounters: 5, srsWeight: 12.0 } // mastered cleanly
    ];

    jest.spyOn(Word, 'find').mockImplementation(mockWordFind);
    jest.spyOn(Progress, 'find').mockResolvedValue(progressDocs.map(wrapDoc));
    jest.spyOn(User, 'findOne').mockResolvedValue({ userId: 'u1', lessonHistory: [] });

    const payload = await srsEngine.generateLessonPayload('u1', 14, []);

    expect(payload.length).toBe(9);
    expect(payload.slice(0, 3).map((i) => i.wordId)).toEqual(['wb014', 'wb015', 'wb016']);
    expect(payload.map((i) => i.wordId)).not.toContain('w_prev_7'); // zero-mistake mastered item excluded
  });

  test('2. Tags every backfilled item with isReinforcement: true and leaves native items untagged', async () => {
    const progressDocs = [
      { userId: 'u1', itemId: 'cb014_a2', itemType: 'word', correctCount: 1, errorCount: 0, encounters: 1, srsWeight: 1.5 },
      { userId: 'u1', itemId: 'w_prev_1', itemType: 'word', correctCount: 0, errorCount: 3, encounters: 3, srsWeight: 1.0 },
      { userId: 'u1', itemId: 'w_prev_2', itemType: 'word', correctCount: 1, errorCount: 2, encounters: 3, srsWeight: 1.2 }
    ];

    jest.spyOn(Word, 'find').mockImplementation(mockWordFind);
    jest.spyOn(Progress, 'find').mockResolvedValue(progressDocs.map(wrapDoc));
    jest.spyOn(User, 'findOne').mockResolvedValue({ userId: 'u1', lessonHistory: [] });

    const payload = await srsEngine.generateLessonPayload('u1', 14, []);

    const nativeItems = payload.filter((i) => ['wb014', 'wb015', 'wb016'].includes(i.wordId));
    const reinforcedItems = payload.filter((i) => i.isReinforcement === true);

    expect(nativeItems.every((i) => !i.isReinforcement)).toBe(true);
    expect(reinforcedItems.length).toBe(2);
    expect(reinforcedItems.map((i) => i.wordId).sort()).toEqual(['w_prev_1', 'w_prev_2']);
  });

  test('3. Never injects concept items, future-lesson items, or duplicate wordIds', async () => {
    const progressDocs = [
      { userId: 'u1', itemId: 'cb014_a2', itemType: 'word', correctCount: 1, errorCount: 0, encounters: 1, srsWeight: 1.5 },
      { userId: 'u1', itemId: 'c_prev_1', itemType: 'word', correctCount: 0, errorCount: 9, encounters: 9, srsWeight: 1.0 },
      { userId: 'u1', itemId: 'w_future_1', itemType: 'word', correctCount: 0, errorCount: 9, encounters: 9, srsWeight: 1.0 },
      { userId: 'u1', itemId: 'wb014', itemType: 'word', correctCount: 0, errorCount: 5, encounters: 5, srsWeight: 1.0 },
      { userId: 'u1', itemId: 'w_prev_1', itemType: 'word', correctCount: 0, errorCount: 3, encounters: 3, srsWeight: 1.0 }
    ];

    jest.spyOn(Word, 'find').mockImplementation(mockWordFind);
    jest.spyOn(Progress, 'find').mockResolvedValue(progressDocs.map(wrapDoc));
    jest.spyOn(User, 'findOne').mockResolvedValue({ userId: 'u1', lessonHistory: [] });

    const payload = await srsEngine.generateLessonPayload('u1', 14, []);
    const ids = payload.map((i) => i.wordId);

    expect(payload.some((i) => i.lessonType === 'concept')).toBe(false);
    expect(ids).not.toContain('c_prev_1');
    expect(ids).not.toContain('w_future_1');
    expect(new Set(ids).size).toBe(ids.length);
  });

  test('4. Does not pad when an uncompleted concept hard-gate screen is active', async () => {
    const gatedLesson = [
      { wordId: 'cb014_a2', lessonId: 14, sequence: 2, lessonType: 'concept', malayalamText: 'Lesson 14: Past Actions', prerequisites: [] },
      ...nativeL14Builds
    ];

    jest.spyOn(Word, 'find').mockImplementation((filter = {}) => {
      if (filter.lessonId === 14) return makeQuery(gatedLesson);
      return mockWordFind(filter);
    });
    jest.spyOn(Progress, 'find').mockResolvedValue([
      wrapDoc({ userId: 'u1', itemId: 'w_prev_1', itemType: 'word', correctCount: 0, errorCount: 5, encounters: 5, srsWeight: 1.0 })
    ]);
    jest.spyOn(User, 'findOne').mockResolvedValue({ userId: 'u1', lessonHistory: [] });

    const payload = await srsEngine.generateLessonPayload('u1', 14, []);

    expect(payload.length).toBe(1);
    expect(payload[0].wordId).toBe('cb014_a2');
    expect(payload.some((i) => i.isReinforcement === true)).toBe(false);
  });

  test('5. Graceful empty-history fallback (fresh learner or test_qa_user returns only native items)', async () => {
    jest.spyOn(Word, 'find').mockImplementation(mockWordFind);
    jest.spyOn(Progress, 'find').mockResolvedValue([
      wrapDoc({ userId: 'test_qa_user', itemId: 'cb014_a2', itemType: 'word', correctCount: 1, errorCount: 0, encounters: 1, srsWeight: 1.5 })
    ]);
    jest.spyOn(User, 'findOne').mockResolvedValue({ userId: 'test_qa_user', lessonHistory: [] });

    const payload = await srsEngine.generateLessonPayload('test_qa_user', 14, []);

    expect(payload.length).toBe(3);
    expect(payload.map((i) => i.wordId)).toEqual(['wb014', 'wb015', 'wb016']);
    expect(payload.some((i) => i.isReinforcement === true)).toBe(false);
  });
});
