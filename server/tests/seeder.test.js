const fs = require('fs');
const path = require('path');

describe('Seed Data Integrity', () => {
  const seedFiles = ['seed-100.json', 'seed-200.json'];
  const dataDir = path.join(__dirname, '../data');

  seedFiles.forEach(fileName => {
    test(`${fileName} should adhere to the Word schema`, () => {
      const filePath = path.join(dataDir, fileName);
      const data = JSON.parse(fs.readFileSync(filePath, 'utf-8'));

      expect(Array.isArray(data)).toBe(true);
      data.forEach(word => {
        expect(word).toHaveProperty('wordId');
        expect(word).toHaveProperty('malayalamText');
        expect(word).toHaveProperty('englishTranslation');
        if (word.lessonType !== 'concept') {
          expect(word).toHaveProperty('phonetic');
          expect(typeof word.phonetic).toBe('string');
        }
        expect(word).toHaveProperty('bucketId');
        expect(word).toHaveProperty('unlockCycle');
        
        expect(typeof word.wordId).toBe('string');
        expect(typeof word.malayalamText).toBe('string');
        expect(typeof word.englishTranslation).toBe('string');
        expect(typeof word.bucketId).toBe('number');
        expect(typeof word.unlockCycle).toBe('number');
      });
    });
  });
});

describe('seedDatabaseIfNeeded', () => {
  const { seedDatabaseIfNeeded, loadSeedWords } = require('../seeder');

  let consoleLogSpy;

  beforeEach(() => {
    consoleLogSpy = jest.spyOn(console, 'log').mockImplementation(() => {});
  });

  afterEach(() => {
    consoleLogSpy.mockRestore();
  });

  test('performs non-destructive bulkWrite upsert across all seed files when DB has only seed-100 (310 docs) and heals wb012 without deleteMany', async () => {
    const { allWords, words200, words300 } = loadSeedWords();
    const mockWord = {
      countDocuments: jest.fn().mockResolvedValue(310),
      deleteMany: jest.fn().mockResolvedValue({}),
      insertMany: jest.fn().mockResolvedValue([]),
      bulkWrite: jest.fn().mockResolvedValue({
        upsertedCount: words200.length + words300.length,
        modifiedCount: 1,
      }),
    };

    const result = await seedDatabaseIfNeeded(mockWord);

    // Must never destroy existing Word, User, or Progress records
    expect(mockWord.deleteMany).not.toHaveBeenCalled();
    expect(mockWord.insertMany).not.toHaveBeenCalled();
    expect(mockWord.bulkWrite).toHaveBeenCalledTimes(1);

    const [operations] = mockWord.bulkWrite.mock.calls[0];
    expect(operations.length).toBe(allWords.length);

    // Every updateOne operation must have mutually exclusive $set and $setOnInsert keys (no MongoDB path conflict)
    const overlapping = [];
    operations.forEach((op) => {
      const { $set, $setOnInsert } = op.updateOne.update;
      if ($set && $setOnInsert) {
        Object.keys($set).forEach((key) => {
          if (Object.prototype.hasOwnProperty.call($setOnInsert, key)) {
            overlapping.push({ wordId: op.updateOne.filter.wordId, key });
          }
        });
      }
    });
    expect(overlapping).toEqual([]);

    // Must include missing seed-200 and seed-300 items as $setOnInsert upserts
    const sample200Op = operations.find((op) => op.updateOne.filter.wordId === words200[0].wordId);
    const sample300Op = operations.find((op) => op.updateOne.filter.wordId === words300[0].wordId);
    expect(sample200Op.updateOne.upsert).toBe(true);
    expect(sample200Op.updateOne.update.$setOnInsert.wordId).toBe(words200[0].wordId);
    expect(sample300Op.updateOne.upsert).toBe(true);
    expect(sample300Op.updateOne.update.$setOnInsert.wordId).toBe(words300[0].wordId);

    // Must safely heal wb012 requiredCharacters via targeted $set without duplicating in $setOnInsert
    const wb012Op = operations.find((op) => op.updateOne.filter.wordId === 'wb012');
    expect(wb012Op).toBeDefined();
    expect(wb012Op.updateOne.update.$set).toBeDefined();
    expect(wb012Op.updateOne.update.$set.requiredCharacters).toEqual(['ഓ', 'ട', 'ു']);
    expect(wb012Op.updateOne.update.$setOnInsert).not.toHaveProperty('requiredCharacters');
    expect(wb012Op.updateOne.update.$setOnInsert).not.toHaveProperty('sequence');

    expect(result.seeded).toBe(true);
    expect(result.upsertedCount).toBe(words200.length + words300.length);
  });

  test('performs idempotent bulkWrite on empty DB (0 docs) without calling deleteMany', async () => {
    const { allWords } = loadSeedWords();
    const mockWord = {
      countDocuments: jest.fn().mockResolvedValue(0),
      deleteMany: jest.fn().mockResolvedValue({}),
      insertMany: jest.fn().mockResolvedValue([]),
      bulkWrite: jest.fn().mockResolvedValue({
        upsertedCount: allWords.length,
        modifiedCount: 0,
      }),
    };

    const result = await seedDatabaseIfNeeded(mockWord);

    expect(mockWord.deleteMany).not.toHaveBeenCalled();
    expect(mockWord.bulkWrite).toHaveBeenCalledTimes(1);
    expect(result.seeded).toBe(true);
    expect(result.count).toBe(allWords.length);
  });

  test('reports seeded: false when bulkWrite makes zero inserts and zero updates', async () => {
    const { allWords } = loadSeedWords();
    const mockWord = {
      countDocuments: jest.fn().mockResolvedValue(allWords.length),
      deleteMany: jest.fn().mockResolvedValue({}),
      insertMany: jest.fn().mockResolvedValue([]),
      bulkWrite: jest.fn().mockResolvedValue({
        upsertedCount: 0,
        modifiedCount: 0,
      }),
    };

    const result = await seedDatabaseIfNeeded(mockWord);

    expect(mockWord.deleteMany).not.toHaveBeenCalled();
    expect(mockWord.bulkWrite).toHaveBeenCalledTimes(1);
    expect(result.seeded).toBe(false);
    expect(result.count).toBe(allWords.length);
  });
});

