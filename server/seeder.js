require('dotenv').config();
const mongoose = require('mongoose');
const fs = require('fs');
const path = require('path');

// Import the Mongoose model
const WordItem = require('./models/Word');

// Read JSON files helper
const seed100Path = path.join(__dirname, 'data', 'seed-100.json');
const seed200Path = path.join(__dirname, 'data', 'seed-200.json');
const seed300Path = path.join(__dirname, 'data', 'seed-300.json');
const seedPracticePath = path.join(__dirname, 'data', 'seed-practice.json');

const loadSeedWords = () => {
  const words100 = fs.existsSync(seed100Path) ? JSON.parse(fs.readFileSync(seed100Path, 'utf-8')) : [];
  const words200 = fs.existsSync(seed200Path) ? JSON.parse(fs.readFileSync(seed200Path, 'utf-8')) : [];
  const words300 = fs.existsSync(seed300Path) ? JSON.parse(fs.readFileSync(seed300Path, 'utf-8')) : [];
  const practiceWords = fs.existsSync(seedPracticePath) ? JSON.parse(fs.readFileSync(seedPracticePath, 'utf-8')) : [];
  return {
    words100,
    words200,
    words300,
    practiceWords,
    allWords: [...words100, ...words200, ...words300, ...practiceWords]
  };
};

// Seeder Function
const importData = async (WordModel = WordItem) => {
  const { allWords } = loadSeedWords();
  await WordModel.deleteMany({});
  if (allWords.length > 0) {
    await WordModel.insertMany(allWords);
  }
  return allWords.length;
};

// Idempotent non-destructive auto-seed & targeted self-heal sync function
const seedDatabaseIfNeeded = async (WordModel = WordItem) => {
  const { allWords } = loadSeedWords();
  await WordModel.countDocuments();

  if (allWords.length === 0) {
    console.log('[AutoSeed] No seed words found, skipping sync');
    return { seeded: false, count: 0, upsertedCount: 0, modifiedCount: 0 };
  }

  const REPAIRED_PREREQS = {
    w206: ['m042', 'mc003', 'm023', 'm008', 'm033'],
    w265: ['m032', 'm011', 'mc011', 'm031', 'm026', 'm038', 'm023'],
    w221: ['m005', 'm033', 'm060', 'm052'],
    w257: ['mc004', 'm011', 'm031', 'mc005'],
    w258: ['mc004', 'mc010', 'm036', 'm011', 'm016', 'm003'],
    w225: ['mc004', 'm043', 'm005', 'm023'],
    w253: ['m021', 'mc003', 'm023', 'm010', 'm005', 'm011', 'm038']
  };

  const REPAIRED_L17_20_IDS = new Set([
    's027', 's036', 'c014',
    's037', 's038', 's039', 's040', 's041', 's042', 's043', 's044'
  ]);
  const L17_20_SYNC_FIELDS = [
    'malayalamText', 'englishTranslation', 'phonetic',
    'baseWord', 'morphedBase', 'targetSuffix',
    'distractorSuffixes', 'requiredCharacters', 'examples'
  ];

  const operations = allWords.map((word) => {
    const insertDoc = { ...word };
    const safeUpdates = {};

    if (typeof word.sequence === 'number' && !Number.isNaN(word.sequence)) {
      safeUpdates.sequence = word.sequence;
      delete insertDoc.sequence;
    }
    if (typeof word.unlockCycle === 'number' && !Number.isNaN(word.unlockCycle)) {
      safeUpdates.unlockCycle = word.unlockCycle;
      delete insertDoc.unlockCycle;
    }
    if (word.wordId === 'wb012') {
      safeUpdates.requiredCharacters = ['ഓ', 'ട', 'ു'];
      delete insertDoc.requiredCharacters;
    }
    if (Object.prototype.hasOwnProperty.call(REPAIRED_PREREQS, word.wordId)) {
      safeUpdates.prerequisites = REPAIRED_PREREQS[word.wordId];
      delete insertDoc.prerequisites;
    }
    if (REPAIRED_L17_20_IDS.has(word.wordId)) {
      L17_20_SYNC_FIELDS.forEach((field) => {
        if (Object.prototype.hasOwnProperty.call(word, field)) {
          safeUpdates[field] = word[field];
          delete insertDoc[field];
        }
      });
    }

    if (word.isPracticeOnly === true) {
      safeUpdates.isPracticeOnly = true;
      delete insertDoc.isPracticeOnly;
      if (typeof word.minLessonRequired === 'number' && !Number.isNaN(word.minLessonRequired)) {
        safeUpdates.minLessonRequired = word.minLessonRequired;
        delete insertDoc.minLessonRequired;
      }
      if (Array.isArray(word.requiredCharacters)) {
        safeUpdates.requiredCharacters = word.requiredCharacters;
        delete insertDoc.requiredCharacters;
      }
    }

    const update = {
      $setOnInsert: insertDoc
    };
    if (Object.keys(safeUpdates).length > 0) {
      update.$set = safeUpdates;
    }

    return {
      updateOne: {
        filter: { wordId: word.wordId },
        update,
        upsert: true
      }
    };
  });

  const bulkResult = await WordModel.bulkWrite(operations, { ordered: false });
  const upsertedCount = bulkResult?.upsertedCount || 0;
  const modifiedCount = bulkResult?.modifiedCount || 0;
  const didMutate = upsertedCount > 0 || modifiedCount > 0;

  if (didMutate) {
    console.log(`[AutoSeed] Non-destructive sync complete (upserted: ${upsertedCount}, modified: ${modifiedCount})`);
  } else {
    console.log('[AutoSeed] Dictionary up to date, skipping seed');
  }

  return {
    seeded: didMutate,
    count: allWords.length,
    upsertedCount,
    modifiedCount
  };
};

// CLI Standalone execution
if (require.main === module) {
  console.log('Connecting to:', process.env.MONGO_URI);
  mongoose.connect(process.env.MONGO_URI)
    .then(async () => {
      console.log('✅ Connected to MongoDB');
      console.log('Clearing existing WordItem collection...');
      const { allWords } = loadSeedWords();
      console.log(`Importing ${allWords.length} words into the database...`);
      await importData();
      console.log('✅ Data import completely successful!');
      process.exit(0);
    })
    .catch(err => {
      console.error('❌ Database connection error:', err);
      process.exit(1);
    });
}

module.exports = {
  seedDatabaseIfNeeded,
  importData,
  loadSeedWords
};