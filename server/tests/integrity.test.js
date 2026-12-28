require('dotenv').config();
const Word = require('../models/Word');
const mongoose = require('mongoose');

describe('Database Curriculum Integrity', () => {
  beforeAll(async () => {
    if (mongoose.connection.readyState === 0) {
      await mongoose.connect(process.env.MONGO_URI || 'mongodb://127.0.0.1:27017/malayalam_decode');
    }
  });

  afterAll(async () => {
    await mongoose.connection.close();
  });

  test('Cycles should have strictly non-overlapping lessonId ranges', async () => {
    const cycles = [1, 2, 3, 4];
    const ranges = [];

    for (const cid of cycles) {
      const minWord = await Word.findOne({ unlockCycle: cid, isPracticeOnly: { $ne: true } }).sort({ lessonId: 1 });
      const maxWord = await Word.findOne({ unlockCycle: cid, isPracticeOnly: { $ne: true } }).sort({ lessonId: -1 });

      if (minWord && maxWord) {
        ranges.push({ cycle: cid, start: minWord.lessonId, end: maxWord.lessonId });
      }
    }

    // Sort ranges by cycle
    ranges.sort((a, b) => a.cycle - b.cycle);

    // Assert no overlaps
    for (let i = 0; i < ranges.length - 1; i++) {
      const current = ranges[i];
      const next = ranges[i + 1];
      
      expect(current.end).toBeLessThan(next.start);
      console.log(`Cycle ${current.cycle} (L${current.start}-${current.end}) - OK`);
    }
  });

  test('Every word with a lessonType build/suffix must have a lessonId > 0', async () => {
    const invalidWords = await Word.find({ 
      lessonType: { $in: ['build', 'suffix'] },
      lessonId: { $lte: 0 },
      isPracticeOnly: { $ne: true }
    });
    
    expect(invalidWords.length).toBe(0);
  });

  test('Database Capacity Integrity: Cycle 2 Grammar Lessons must have >= 10 items', () => {
    const fs = require('fs');
    const path = require('path');
    
    const seed200Path = path.join(__dirname, '../data/seed-200.json');
    const data = JSON.parse(fs.readFileSync(seed200Path, 'utf8'));
    
    // Group items by lessonId
    const lessonCounts = {};
    data.forEach(item => {
      if (item.lessonId) {
        lessonCounts[item.lessonId] = (lessonCounts[item.lessonId] || 0) + 1;
      }
    });

    // We expect lessons 15, 16, 17, 18, 19, 20 to exist (Shifted from 11-16)
    const requiredLessons = [15, 16, 17, 18, 19, 20];
    
    requiredLessons.forEach(lessonId => {
      const count = lessonCounts[lessonId] || 0;
      const minCount = lessonId === 20 ? 6 : 10; // Lesson 20 has 6 items (1 concept + 5 tense)
      expect(count).toBeGreaterThanOrEqual(minCount);
    });
  });

  test('Cycle 1 Expansion Integrity (Lessons 1-14)', () => {
    const fs = require('fs');
    const path = require('path');
    const seed100Path = path.join(__dirname, '../data/seed-100.json');
    const data = JSON.parse(fs.readFileSync(seed100Path, 'utf8'));

    // 1. Unique ID Guard
    const ids = data.map(item => item.wordId);
    const uniqueIds = new Set(ids);
    expect(ids.length).toBe(uniqueIds.size);

    // 2. Orphan Check: Every character in 'requiredCharacters' must be traced in same or earlier lesson
    const buildWords = data.filter(item => item.lessonType === 'build');
    const traces = data.filter(item => item.lessonType === 'trace');
    
    buildWords.forEach(word => {
      word.requiredCharacters.forEach(char => {
        const trace = traces.find(t => t.malayalamText === char);
        if (!trace) {
          throw new Error(`Orphan character found: '${char}' in word ${word.wordId} (${word.malayalamText}). No trace found in seed-100.json.`);
        }
        if (trace.lessonId > word.lessonId) {
            throw new Error(`Pedagogical violation: Character '${char}' for word ${word.wordId} is traced in Lesson ${trace.lessonId}, but word is built in Lesson ${word.lessonId}.`);
        }
      });
    });

    // 3. 3-Act Structure Audit for Expansion Lessons (4-14)
    const expansionLessons = [4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14];
    expansionLessons.forEach(lid => {
        const lessonItems = data.filter(i => i.lessonId === lid);
        if (lessonItems.length > 0) {
            const act1 = lessonItems.find(i => i.lessonType === 'concept' && i.wordId.includes('a1'));
            const act2 = lessonItems.find(i => i.lessonType === 'concept' && i.wordId.includes('a2'));
            const act3 = lessonItems.find(i => i.lessonType === 'concept' && i.wordId.includes('a3'));
            
            expect(act1).toBeDefined();
            expect(act2).toBeDefined();
            expect(act3).toBeDefined();

            // Act 2 Intro must require ALL Match items from Act 1 (if any)
            const matchIds = lessonItems.filter(i => i.lessonType === 'match').map(i => i.wordId);
            matchIds.forEach(mid => {
                expect(act2.prerequisites).toContain(mid);
            });
        }
    });

    console.log("Cycle 1 Integrity Scan: OK");
  });
});

const seed200 = require('../data/seed-200.json');

describe('DATA-02: Cycle 2 (Lessons 15-20) Data Integrity & Zero-Empty-Boxes', () => {
  it('should ensure all Cycle 2 words have valid lessonId between 15 and 20', () => {
    expect(seed200.length).toBeGreaterThan(0);
    seed200.forEach((word) => {
      expect(word.lessonId).toBeDefined();
      expect(word.lessonId).toBeGreaterThanOrEqual(15);
      expect(word.lessonId).toBeLessThanOrEqual(20);
    });
  });

  it('should enforce the Zero-Empty-Boxes rule on requiredCharacters', () => {
    seed200.forEach((word) => {
      // Suffix items or non-assembly items may be handled per schema,
      // but all vocabulary words for assembly must have valid splits
      if (!word.isSuffix) {
        expect(Array.isArray(word.requiredCharacters)).toBe(true);
        expect(word.requiredCharacters.length).toBeGreaterThan(0);
        word.requiredCharacters.forEach((char) => {
          expect(typeof char).toBe('string');
          expect(char.trim().length).toBeGreaterThan(0);
        });
      }
    });
  });
});

const seed300 = require('../data/seed-300.json');

describe('DATA-03: Cycle 3 (Lessons 21-25) Data Integrity & Zero-Empty-Boxes', () => {
  it('should ensure all Cycle 3 words have valid lessonId between 21 and 25', () => {
    expect(seed300.length).toBeGreaterThan(0);
    seed300.forEach((word) => {
      expect(word.lessonId).toBeDefined();
      expect(word.lessonId).toBeGreaterThanOrEqual(21);
      expect(word.lessonId).toBeLessThanOrEqual(25);
    });
  });

  it('should ensure each Cycle 3 lesson (21-25) has at least 8 items', () => {
    const cycle3Lessons = [21, 22, 23, 24, 25];
    cycle3Lessons.forEach((lessonId) => {
      const itemsInLesson = seed300.filter((word) => word.lessonId === lessonId);
      expect(itemsInLesson.length).toBeGreaterThanOrEqual(8);
    });
  });

  it('should enforce the Zero-Empty-Boxes rule on requiredCharacters', () => {
    seed300.forEach((word) => {
      if (!word.isSuffix) {
        expect(Array.isArray(word.requiredCharacters)).toBe(true);
        expect(word.requiredCharacters.length).toBeGreaterThan(0);
        word.requiredCharacters.forEach((char) => {
          expect(typeof char).toBe('string');
          expect(char.trim().length).toBeGreaterThan(0);
        });
      }
    });
  });
});

const seed100Data = require('../data/seed-100.json');

describe('FIX-L1-16: Lessons 1-16 Split Accuracy, Sequence & Prerequisite Integrity', () => {
  const l1to16 = [...seed100Data, ...seed200].filter(
    (item) => item.lessonId >= 1 && item.lessonId <= 16
  );

  it('every build item in Lessons 1-16 should satisfy requiredCharacters.join("").normalize("NFC") === malayalamText.normalize("NFC")', () => {
    const builds = l1to16.filter((item) => item.lessonType === 'build');
    expect(builds.length).toBeGreaterThan(0);

    const mismatches = [];
    builds.forEach((item) => {
      const assembled = (item.requiredCharacters || []).join('').normalize('NFC');
      const expected = (item.malayalamText || '').normalize('NFC');
      if (assembled !== expected) {
        mismatches.push({ wordId: item.wordId, expected, assembled });
      }
    });

    expect(mismatches).toEqual([]);
  });

  it('every item in Lessons 1-16 should have a numeric sequence field defined', () => {
    const missingSequence = l1to16
      .filter((item) => typeof item.sequence !== 'number' || Number.isNaN(item.sequence))
      .map((item) => ({ wordId: item.wordId, lessonId: item.lessonId }));

    expect(missingSequence).toEqual([]);
  });

  it('Lessons 1-16 should have zero broken, forward, or circular prerequisites', () => {
    const allItems = [...seed100Data, ...seed200, ...seed300];
    const byId = new Map(allItems.map((i) => [i.wordId, i]));

    const broken = [];
    const forward = [];
    l1to16.forEach((item) => {
      (item.prerequisites || []).forEach((preId) => {
        const target = byId.get(preId);
        if (!target) {
          broken.push({ wordId: item.wordId, missingPre: preId });
        } else if (target.lessonId > item.lessonId) {
          forward.push({ wordId: item.wordId, lessonId: item.lessonId, preId, preLesson: target.lessonId });
        }
      });
    });

    const visiting = new Set();
    const visited = new Set();
    const cycles = [];
    const dfs = (id, stack) => {
      if (visiting.has(id)) {
        cycles.push([...stack.slice(stack.indexOf(id)), id]);
        return;
      }
      if (visited.has(id)) return;
      visiting.add(id);
      const node = byId.get(id);
      if (node && Array.isArray(node.prerequisites)) {
        node.prerequisites.forEach((preId) => dfs(preId, [...stack, id]));
      }
      visiting.delete(id);
      visited.add(id);
    };
    l1to16.forEach((item) => dfs(item.wordId, []));

    expect(broken).toEqual([]);
    expect(forward).toEqual([]);
    expect(cycles).toEqual([]);
  });
});

describe('FIX-TRACE-01: Global Trace Coverage Across seed-100, seed-200, and seed-300', () => {
  const allItems = [...seed100Data, ...seed200, ...seed300];

  it('every requiredCharacter in every build item across all seed files has a matching NFC trace in the same or earlier lesson', () => {
    const traces = allItems.filter((item) => item.lessonType === 'trace');
    const traceLessonByChar = new Map();

    traces.forEach((t) => {
      const key = (t.malayalamText || '').normalize('NFC');
      if (!traceLessonByChar.has(key) || t.lessonId < traceLessonByChar.get(key)) {
        traceLessonByChar.set(key, t.lessonId);
      }
    });

    const missing = [];
    const builds = allItems.filter((item) => item.lessonType === 'build');

    builds.forEach((w) => {
      (w.requiredCharacters || []).forEach((ch) => {
        const key = (ch || '').normalize('NFC');
        if (!traceLessonByChar.has(key)) {
          missing.push({ wordId: w.wordId, lessonId: w.lessonId, missingChar: key });
        } else if (traceLessonByChar.get(key) > w.lessonId) {
          missing.push({
            wordId: w.wordId,
            lessonId: w.lessonId,
            missingChar: key,
            reason: `traced in future lesson L${traceLessonByChar.get(key)}`
          });
        }
      });
    });

    expect(missing).toEqual([]);
  });

  it('all Cycle 3 (seed-300.json) items have unique wordIds and numeric sequence values', () => {
    const ids = seed300.map((w) => w.wordId);
    expect(ids.length).toBe(new Set(ids).size);

    const missingSeq = seed300
      .filter((w) => typeof w.sequence !== 'number' || Number.isNaN(w.sequence))
      .map((w) => w.wordId);
    expect(missingSeq).toEqual([]);
  });
});

describe('FIX-PREREQ-01: Global Prerequisite Integrity (seed-100/200/300)', () => {
  const allItems = [...seed100Data, ...seed200, ...seed300];
  const byId = new Map(allItems.map((w) => [w.wordId, w]));

  it('every prerequisite ID across all seed files exists in the global wordId set', () => {
    const missing = [];
    allItems.forEach((item) => {
      (item.prerequisites || []).forEach((preId) => {
        if (!byId.has(preId)) {
          missing.push({ wordId: item.wordId, lessonId: item.lessonId, missingPre: preId });
        }
      });
    });
    expect(missing).toEqual([]);
  });

  it('no item lists a prerequisite from a future lesson (prereq.lessonId > item.lessonId)', () => {
    const forward = [];
    allItems.forEach((item) => {
      (item.prerequisites || []).forEach((preId) => {
        const target = byId.get(preId);
        if (target && target.lessonId > item.lessonId) {
          forward.push({
            wordId: item.wordId,
            lessonId: item.lessonId,
            preId,
            preLessonId: target.lessonId
          });
        }
      });
    });
    expect(forward).toEqual([]);
  });

  it('w206 prerequisite IDs all exist and correspond to requiredCharacters ["പ", "ഠ", "ി", "ച്ച", "ു"] at or before L22', () => {
    const w206 = byId.get('w206');
    expect(w206).toBeDefined();

    const expectedChars = ['പ', 'ഠ', 'ി', 'ച്ച', 'ു'];
    const prereqDocs = (w206.prerequisites || []).map((id) => byId.get(id));

    expect(prereqDocs.every(Boolean)).toBe(true);
    expect(prereqDocs.every((doc) => doc.lessonId <= w206.lessonId)).toBe(true);

    const prereqChars = prereqDocs.map((doc) => (doc.malayalamText || '').normalize('NFC'));
    expect(prereqChars.sort()).toEqual([...expectedChars].sort());
  });
});

describe('FIX-L17-20: Lessons 17-20 Sequence & Content Integrity', () => {
  const allItems = [...seed100Data, ...seed200, ...seed300];
  const byId = new Map(allItems.map((w) => [w.wordId, w]));
  const l17to20 = seed200.filter((w) => w.lessonId >= 17 && w.lessonId <= 20);

  it('every item in Lessons 17-20 has a valid numeric sequence field defined', () => {
    const missingSeq = l17to20
      .filter((w) => typeof w.sequence !== 'number' || Number.isNaN(w.sequence))
      .map((w) => ({ wordId: w.wordId, lessonId: w.lessonId }));
    expect(missingSeq).toEqual([]);
  });

  it('has zero duplicate malayalamText entries within the same lessonType in Lessons 17-20', () => {
    const dupes = [];
    [17, 18, 19, 20].forEach((lid) => {
      const seen = new Map();
      l17to20
        .filter((w) => w.lessonId === lid)
        .forEach((w) => {
          const key = `${w.lessonType}:${(w.malayalamText || '').normalize('NFC')}`;
          if (seen.has(key)) {
            dupes.push({ lessonId: lid, key, firstId: seen.get(key), dupId: w.wordId });
          } else {
            seen.set(key, w.wordId);
          }
        });
    });
    expect(dupes).toEqual([]);
  });

  it('Lesson 19 concept c014 has >= 2 examples and all 9 suffix items (s037-s045) use targetSuffix "യിൽ"', () => {
    const c014 = l17to20.find((w) => w.wordId === 'c014');
    expect(c014).toBeDefined();
    expect(Array.isArray(c014.examples) && c014.examples.length >= 2).toBe(true);

    const l19Suffixes = l17to20.filter((w) => w.lessonId === 19 && w.lessonType === 'suffix');
    expect(l19Suffixes.length).toBe(9);
    const nonYil = l19Suffixes
      .filter((w) => w.targetSuffix !== 'യിൽ')
      .map((w) => ({ wordId: w.wordId, malayalamText: w.malayalamText, targetSuffix: w.targetSuffix }));
    expect(nonYil).toEqual([]);
  });

  it('has zero broken, forward, or circular prerequisites in Lessons 17-20', () => {
    const broken = [];
    const forward = [];
    l17to20.forEach((item) => {
      (item.prerequisites || []).forEach((preId) => {
        const target = byId.get(preId);
        if (!target) broken.push({ wordId: item.wordId, missingPre: preId });
        else if (target.lessonId > item.lessonId) forward.push({ wordId: item.wordId, preId, preLessonId: target.lessonId });
      });
    });

    const visiting = new Set();
    const visited = new Set();
    const cycles = [];
    const dfs = (id, stack) => {
      if (visiting.has(id)) {
        cycles.push([...stack.slice(stack.indexOf(id)), id]);
        return;
      }
      if (visited.has(id)) return;
      visiting.add(id);
      const node = byId.get(id);
      if (node && Array.isArray(node.prerequisites)) {
        node.prerequisites.forEach((preId) => dfs(preId, [...stack, id]));
      }
      visiting.delete(id);
      visited.add(id);
    };
    l17to20.forEach((item) => dfs(item.wordId, []));

    expect(broken).toEqual([]);
    expect(forward).toEqual([]);
    expect(cycles).toEqual([]);
  });
});


