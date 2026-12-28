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

const loadSeedWords = () => {
  const words100 = fs.existsSync(seed100Path) ? JSON.parse(fs.readFileSync(seed100Path, 'utf-8')) : [];
  const words200 = fs.existsSync(seed200Path) ? JSON.parse(fs.readFileSync(seed200Path, 'utf-8')) : [];
  const words300 = fs.existsSync(seed300Path) ? JSON.parse(fs.readFileSync(seed300Path, 'utf-8')) : [];
  return {
    words100,
    words200,
    words300,
    allWords: [...words100, ...words200, ...words300]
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

  const operations = allWords.map((word) => {
    const insertDoc = { ...word };
    const safeUpdates = {};

    if (typeof word.sequence === 'number' && !Number.isNaN(word.sequence)) {
      safeUpdates.sequence = word.sequence;
      delete insertDoc.sequence;
    }
    if (word.wordId === 'wb012') {
      safeUpdates.requiredCharacters = ['ഓ', 'ട', 'ു'];
      delete insertDoc.requiredCharacters;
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