const Progress = require('../models/Progress');
const Word = require('../models/Word');
const User = require('../models/User');

/**
 * SRS Engine for Malayalam Prime
 */

const MIN_WEIGHT = 1.0;
const MAX_WEIGHT = 50.0;
const FAST_THRESHOLD = 3000;
const SLOW_THRESHOLD = 10000;
const TARGET_BUNDLE_SIZE = 9;
const QA_TEST_USER_ID = 'test_qa_user';

function calculateNewWeight(currentWeight, isCorrect, responseTimeMs) {
  let newWeight = currentWeight;

  if (isCorrect) {
    newWeight *= 1.5;
    if (responseTimeMs < FAST_THRESHOLD) {
      newWeight += 0.2;
    }
  } else {
    newWeight *= 0.5;
    if (responseTimeMs > SLOW_THRESHOLD) {
      newWeight -= 0.1;
    }
  }

  // Apply bounds
  newWeight = Math.max(MIN_WEIGHT, Math.min(MAX_WEIGHT, newWeight));
  
  // Round to 2 decimal places
  return Math.round(newWeight * 100) / 100;
}

/**
 * Graduation Logic:
 * If a letter is successfully used in a word context, it graduates from isolated review.
 */
async function evaluateGraduation(userId, itemId, itemType) {
  if (itemType === 'word') {
    const word = await Word.findOne({ wordId: itemId });
    if (word && word.requiredCharacters) {
      for (const letter of word.requiredCharacters) {
        await Progress.updateOne(
          { userId, itemId: letter, itemType: 'letter' },
          { $set: { graduated: true } }
        );
      }
    }
  }
}

/**
 * Generate Revision Payload:
 * Pulls non-graduated items needing review and attaches word/letter data.
 */
async function generateRevisionPayload(userId) {
  const progressItems = await Progress.find({ userId, graduated: false })
    .sort({ srsWeight: 1, lastReviewed: 1 });

  const payload = [];
  for (const item of progressItems) {
    if (item.itemType === 'word') {
      const wordData = await Word.findOne({ wordId: item.itemId });
      if (wordData && wordData.lessonType !== 'concept') {
        payload.push({
          ...item.toObject(),
          ...wordData.toObject(),
          lessonType: wordData.lessonType || 'build'
        });
      }
    } else if (item.itemType === 'letter') {
      const letterData = await Word.findOne({ malayalamText: item.itemId, lessonType: 'trace' });
      if (letterData) {
        payload.push({
          ...item.toObject(),
          ...letterData.toObject()
        });
      }
    }
  }
  return payload;
}

/**
 * Generate Lesson Payload:
 * Refactored Pedagogical Logic (3-Act Structure):
 * 1. Fetches ALL items for the lessonId.
 * 2. Filters items based on prerequisites (Prereqs must have correctCount > 0).
 * 3. Returns a slice of unlocked items to maintain "Bundle" cognitive load.
 */
async function generateLessonPayload(userId, lessonId, completedIds = []) {
  const words = await Word.find({ lessonId: parseInt(lessonId) }).sort({ sequence: 1 });
  
  if (!words || words.length === 0) return [];

  // Get all user progress for this lesson's potential dependencies
  const rawProgress = await Progress.find({ userId });
  const userProgress = Array.isArray(rawProgress) ? rawProgress : [];
  
  // Prereqs STILL rely on database correctCount > 0 (for cross-lesson dependencies)
  const masteredIds = new Set(
    userProgress.filter(p => p && p.correctCount > 0).map(p => p.itemId)
  );

  // Detect Replay: Has the user completed this lesson before?
  const user = await User.findOne({ userId });
  const isReplay = user && user.lessonHistory && user.lessonHistory.some(h => h.lessonId === parseInt(lessonId));
  const completedSet = new Set(completedIds);

  const payload = [];
  for (const w of words) {
    // 1. PREREQUISITE CHECK: 
    // An item is "Available" if all its prerequisites are met.
    // In Replay mode: Prereqs must be met IN THE CURRENT SESSION (completedSet).
    // In Normal mode: Prereqs can be met by history (masteredIds) OR current session.
    const arePrereqsMet = !w.prerequisites || w.prerequisites.length === 0 || 
                         w.prerequisites.every(preId => 
                            isReplay ? completedSet.has(preId) : (masteredIds.has(preId) || completedSet.has(preId))
                         );

    if (!arePrereqsMet) continue; // Skip gated items

    // 2. SESSION CHUNKING & REPLAY LOGIC:
    const itype = w.lessonType === 'trace' ? 'letter' : 'word';
    const progress = userProgress.find(p => p.itemId === w.wordId && p.itemType === itype);
    
    // Rule A: Skip if item was completed in the CURRENT session (always skip to prevent loops).
    if (completedSet.has(w.wordId)) continue;

    // Rule B: Skip if item was mastered in PREVIOUS sessions, but ONLY if it's NOT a replay.
    // If it's a replay, we want to see everything again in sequence.
    if (!isReplay && progress && progress.correctCount > 0) continue;

    const item = {
      ...w.toObject(),
      itemId: w.wordId,
      itemType: itype,
      showTutorial: !progress
    };

    if (w.lessonType === 'trace') {
      const examples = await Word.find({ 
        lessonType: 'build', 
        requiredCharacters: w.malayalamText 
      }).limit(3);
      
      item.exampleWords = examples.map(ex => ({
        malayalamText: ex.malayalamText,
        englishTranslation: ex.englishTranslation,
        phonetic: ex.phonetic
      }));
    }

    payload.push(item);
  }

  // --- STRICT CONCEPT GATING ---
  // The first uncompleted concept screen acts as the 'gate' for the current chunk.
  const concepts = payload.filter(p => p.lessonType === 'concept');
  const firstConcept = concepts.length > 0 ? [concepts[0]] : [];
  
  const nonConcepts = payload.filter(p => p.lessonType !== 'concept');
  
  // Pedagogical Grouping: Trace items (Alphabets) before others (Words/Sentences)
  const traces = nonConcepts.filter(p => p.lessonType === 'trace');
  const others = nonConcepts.filter(p => p.lessonType !== 'trace');

  // Return the first concept (if any) and the next gameplay items
  const bundle = [...firstConcept, ...traces, ...others].slice(0, TARGET_BUNDLE_SIZE);

  // --- SRS-PAD-01: DYNAMIC WEAK-ITEM BACKFILL ---
  // Only pad sparse non-concept gameplay bundles for real learners.
  const currentLid = parseInt(lessonId);
  if (
    firstConcept.length === 0 &&
    userId !== QA_TEST_USER_ID &&
    bundle.length > 0 &&
    bundle.length < TARGET_BUNDLE_SIZE &&
    userProgress.length > 0
  ) {
    const slotsNeeded = TARGET_BUNDLE_SIZE - bundle.length;
    const excludedIds = new Set([...bundle.map(i => i.wordId), ...completedSet]);

    // Identify weak earlier items: must have recorded mistakes (errorCount > 0)
    const weakProgress = userProgress
      .filter(p => p && p.itemType === 'word' && (p.errorCount || 0) > 0 && !excludedIds.has(p.itemId))
      .sort((a, b) => {
        const accA = a.encounters > 0 ? (a.correctCount || 0) / a.encounters : 0;
        const accB = b.encounters > 0 ? (b.correctCount || 0) / b.encounters : 0;
        if (accA !== accB) return accA - accB; // Lowest accuracy first
        if ((b.errorCount || 0) !== (a.errorCount || 0)) return (b.errorCount || 0) - (a.errorCount || 0); // Most errors first
        return (a.srsWeight || 1.0) - (b.srsWeight || 1.0); // Lowest SRS weight first
      });

    if (weakProgress.length > 0) {
      const candidateIds = weakProgress.map(p => p.itemId);
      const rawCandidates = await Word.find({
        wordId: { $in: candidateIds },
        lessonId: { $lt: currentLid },
        lessonType: { $ne: 'concept' }
      });

      const candidateMap = new Map();
      (Array.isArray(rawCandidates) ? rawCandidates : []).forEach((w) => {
        const plain = typeof w.toObject === 'function' ? w.toObject() : { ...w };
        if (
          plain.wordId &&
          plain.lessonId < currentLid &&
          plain.lessonType !== 'concept' &&
          !excludedIds.has(plain.wordId)
        ) {
          candidateMap.set(plain.wordId, plain);
        }
      });

      let added = 0;
      for (const p of weakProgress) {
        if (added >= slotsNeeded) break;
        const wordDoc = candidateMap.get(p.itemId);
        if (!wordDoc) continue;
        bundle.push({
          ...wordDoc,
          itemId: wordDoc.wordId,
          itemType: wordDoc.lessonType === 'trace' ? 'letter' : 'word',
          isReinforcement: true
        });
        excludedIds.add(wordDoc.wordId);
        added++;
      }
    }
  }

  return bundle;
}

/**
 * Generate Act Preview:
 * Returns only the items that directly list the conceptId as a prerequisite.
 */
async function generateActPreview(userId, lessonId, conceptId) {
  const words = await Word.find({ lessonId: parseInt(lessonId) });
  
  // Return items where conceptId is in the prerequisites array
  const actItems = words.filter(w => 
    w.lessonType !== 'concept' && 
    w.prerequisites && 
    w.prerequisites.includes(conceptId)
  );

  return actItems.map(w => ({
    ...w.toObject(),
    itemId: w.wordId
  }));
}

/**
 * Safe progression lookup & legacy migration helper.
 * If user does not exist, checks if primary profile can inherit legacy progress from 'default_user'.
 * Otherwise initializes fresh profile with atomic $setOnInsert upsert.
 */
async function getOrCreateUserProfile(userId, account = null) {
  const targetId = userId || 'default_user';

  // Isolated QA test user: always unlocked across all cycles & lessons without touching real profiles
  if (targetId === QA_TEST_USER_ID) {
    return {
      userId: QA_TEST_USER_ID,
      currentLesson: 99,
      currentCycle: 4,
      currentLevel: 99,
      lessonHistory: [],
      lastRevisionDate: null,
      save: async () => {}
    };
  }

  let user = await User.findOne({ userId: targetId });
  if (user && (user.currentLesson > 1 || (user.lessonHistory && user.lessonHistory.length > 0))) {
    return user;
  }

  // SAFE MIGRATION CHECK:
  // If this is the primary profile (e.g. 'p1' or the account's first profile),
  // check if legacy progress exists under 'default_user'.
  const isPrimary = targetId === 'p1' || (account && account.profiles && account.profiles[0] && account.profiles[0].profileId === targetId);

  if (isPrimary && targetId !== 'default_user') {
    const legacyUser = await User.findOne({ userId: 'default_user' });
    if (legacyUser && (legacyUser.currentLesson > 1 || (legacyUser.lessonHistory && legacyUser.lessonHistory.length > 0))) {
      if (user) {
        user.currentLesson = legacyUser.currentLesson;
        user.currentCycle = legacyUser.currentCycle;
        user.currentLevel = legacyUser.currentLevel || 1;
        user.lessonHistory = legacyUser.lessonHistory || [];
        await user.save();
      } else {
        user = await User.create({
          userId: targetId,
          currentLesson: legacyUser.currentLesson,
          currentCycle: legacyUser.currentCycle,
          currentLevel: legacyUser.currentLevel || 1,
          lessonHistory: legacyUser.lessonHistory || []
        });
      }
      // Also associate legacy Progress SRS logs if present
      await Progress.updateMany({ userId: 'default_user' }, { $set: { userId: targetId } });
      return user;
    }
  }

  if (user) {
    return user;
  }

  // Otherwise, safely initialize fresh profile at Lesson 1 with $setOnInsert safety
  user = await User.findOneAndUpdate(
    { userId: targetId },
    {
      $setOnInsert: {
        userId: targetId,
        currentLesson: 1,
        currentCycle: 1,
        currentLevel: 1,
        lessonHistory: []
      }
    },
    { upsert: true, returnDocument: 'after' }
  );
  return user;
}

module.exports = {
  QA_TEST_USER_ID,
  calculateNewWeight,
  evaluateGraduation,
  generateRevisionPayload,
  generateLessonPayload,
  generateActPreview,
  getOrCreateUserProfile
};

