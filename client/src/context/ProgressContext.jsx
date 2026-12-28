import React, { createContext, useContext, useState, useEffect } from 'react';
import AuthContext, { useAuth } from './AuthContext';
import { getApiUrl, authFetch } from '../utils/api';

const ProgressContext = createContext();

export const QA_TEST_USER_ID = 'test_qa_user';

export const useProgress = () => useContext(ProgressContext);

export const ProgressProvider = ({ children }) => {
  const authContextValue = useContext(AuthContext);
  const hasAuthProvider = Boolean(authContextValue);
  const auth = useAuth();
  const isAuthenticated = Boolean(auth?.isAuthenticated);
  const activeProfileId = auth?.activeProfile?.profileId;
  const [userId, setUserId] = useState(() => {
    if (isAuthenticated && activeProfileId) return activeProfileId;
    if (hasAuthProvider) return null;
    return activeProfileId || localStorage.getItem('mp_userId') || 'Learner 1';
  });
  const isTestMode = userId === QA_TEST_USER_ID;

  useEffect(() => {
    if (isAuthenticated && activeProfileId && activeProfileId !== userId && userId !== QA_TEST_USER_ID) {
      switchUser(activeProfileId);
    } else if (hasAuthProvider && !isAuthenticated && userId !== QA_TEST_USER_ID && userId !== null) {
      setUserId(null);
      setCurrentCycle(1);
      setCycleProgress(0);
      setMasteredCharacters([]);
      setScore(0);
      setSessionMode('map');
      setSessionStatus('idle');
      setSessionItems([]);
      setCurrentIndex(0);
      setNeedsRevision(false);
      setCurrentLesson(1);
      setLessonHistory([]);
      setDailyPracticeMeta(null);
    }
  }, [activeProfileId, isAuthenticated, hasAuthProvider]);

  const [currentCycle, setCurrentCycle] = useState(1);
  const [cycleProgress, setCycleProgress] = useState(0);
  const [masteredCharacters, setMasteredCharacters] = useState([]);
  const [score, setScore] = useState(0);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);

  // Session State
  const [sessionMode, setSessionMode] = useState('map'); // 'map', 'revision', 'lesson'
  const [activeLessonId, setActiveLessonId] = useState(null);
  const [sessionItems, setSessionItems] = useState([]);
  const [currentIndex, setCurrentIndex] = useState(0);
  const [sessionErrors, setSessionErrors] = useState(0);
  const [sessionStatus, setSessionStatus] = useState('idle'); // 'idle', 'active', 'complete'
  const [lastStars, setLastStars] = useState(0);
  const [sessionStats, setSessionStats] = useState({ correct: 0, errors: 0 });
  const [completedItems, setCompletedItems] = useState(new Set()); // Track items completed in current session
  const [itemFailCounts, setItemFailCounts] = useState({}); // Track repeats of the same item to prevent infinite loops

  // User Progress Data
  const [needsRevision, setNeedsRevision] = useState(false);
  const [currentLesson, setCurrentLesson] = useState(1);
  const [lessonHistory, setLessonHistory] = useState([]);
  const [isConnected, setIsConnected] = useState(null); // null: checking, true: ok, false: fail
  const [dailyPracticeMeta, setDailyPracticeMeta] = useState(null);

  const currentItem = sessionItems[currentIndex] || null;

  const fetchDailyPractice = async (id = userId) => {
    const isQa = id === QA_TEST_USER_ID;
    if (!id) return null;
    if (hasAuthProvider && !isAuthenticated && !isQa) return null;

    try {
      const response = await authFetch(getApiUrl(`/api/practice/daily?userId=${id}`));
      if (!response.ok) return null;
      const data = await response.json();
      if (data && data.meta) {
        setDailyPracticeMeta(data.meta);
      }
      return data;
    } catch (err) {
      return null;
    }
  };

  const fetchStats = async (id = userId) => {
    const targetId = id;
    const isQa = targetId === QA_TEST_USER_ID;
    if (!targetId) return;
    if (hasAuthProvider && !isAuthenticated && !isQa) return;

    try {
      const response = await authFetch(getApiUrl(`/api/progress/stats?userId=${targetId}`));
      if (!response.ok) throw new Error('Failed to fetch stats');
      const data = await response.json();
      setMasteredCharacters(data.masteredCharacters || []);
      setScore(data.score || 0);
      setNeedsRevision(data.needsRevision);
      setCurrentLesson(data.currentLesson || 1);
      setLessonHistory(data.lessonHistory || []);
      setCurrentCycle(data.currentCycle || 1);
      setCycleProgress(data.cycleProgress || 0);
      setIsConnected(true);
      fetchDailyPractice(targetId);
    } catch (err) {
      console.error(err);
      setIsConnected(false);
    }
  };

  const switchUser = (newUserId) => {
    setUserId(newUserId);
    if (newUserId) {
      localStorage.setItem('mp_userId', newUserId);
    } else {
      localStorage.removeItem('mp_userId');
    }
    
    // Clear session state
    setSessionMode('map');
    setSessionStatus('idle');
    setSessionItems([]);
    setCurrentIndex(0);
    
    // Refresh stats for new user
    if (newUserId && (newUserId === QA_TEST_USER_ID || !hasAuthProvider || isAuthenticated)) {
      fetchStats(newUserId);
    }
  };

  const toggleTestMode = () => {
    if (userId === QA_TEST_USER_ID) {
      const restoreId = localStorage.getItem('mp_prev_userId') || (isAuthenticated ? activeProfileId : null) || (hasAuthProvider ? null : 'Learner 1');
      localStorage.removeItem('mp_prev_userId');
      switchUser(restoreId);
    } else {
      if (userId) {
        localStorage.setItem('mp_prev_userId', userId);
      } else {
        localStorage.removeItem('mp_prev_userId');
      }
      switchUser(QA_TEST_USER_ID);
    }
  };

  const startRevision = async () => {
    setLoading(true);
    setSessionMode('revision');
    setSessionStatus('active');
    setSessionErrors(0);
    setSessionStats({ correct: 0, errors: 0 });
    setCompletedItems(new Set());
    setItemFailCounts({});
    try {
      const response = await authFetch(getApiUrl(`/api/session/revision?userId=${userId}`));
      if (!response.ok) throw new Error('Failed to fetch revision items');
      const data = await response.json();
      
      if (data.length === 0) {
        // Auto-complete if empty
        await completeSession(0, 'revision');
      } else {
        setSessionItems(data);
        setCurrentIndex(0);
      }
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  };

  const startDailyPractice = async () => {
    if (!userId) return;
    if (hasAuthProvider && !isAuthenticated && userId !== QA_TEST_USER_ID) return;
    setLoading(true);
    setSessionErrors(0);
    setSessionStats({ correct: 0, errors: 0 });
    setCompletedItems(new Set());
    setItemFailCounts({});
    try {
      const data = await fetchDailyPractice(userId);
      const items = data && Array.isArray(data.items) ? data.items : [];
      if (items.length === 0) {
        setSessionMode('map');
        setSessionStatus('idle');
      } else {
        setActiveLessonId(null);
        setSessionMode('practice');
        setSessionStatus('active');
        setSessionItems(items);
        setCurrentIndex(0);
      }
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  };

  const startLesson = async (lessonId) => {
    setLoading(true);
    setSessionMode('lesson');
    setActiveLessonId(lessonId);
    setSessionStatus('active');
    setSessionErrors(0);
    setSessionStats({ correct: 0, errors: 0 });
    setCompletedItems(new Set());
    setItemFailCounts({});
    try {
      const response = await authFetch(getApiUrl(`/api/session/lesson?userId=${userId}&lessonId=${lessonId}`));
      if (!response.ok) throw new Error('Failed to fetch lesson');
      const data = await response.json();
      setSessionItems(data);
      setCurrentIndex(0);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  };

  const updateProgress = async (isCorrect, responseTimeMs) => {
    if (!currentItem) return;

    if (!isCorrect) {
      // TRACK ERRORS
      setSessionStats(prev => ({ ...prev, errors: prev.errors + 1 }));

      if (!currentItem.isReinforcement) {
        setSessionErrors(prev => prev + 1);
      }
      
      // Track per-item fail count to prevent infinite loops
      const newFailCount = (itemFailCounts[currentItem.itemId] || 0) + 1;
      setItemFailCounts(prev => ({ ...prev, [currentItem.itemId]: newFailCount }));

      if (newFailCount >= 3) {
          // Student failed too many times. Fail out the session.
          // We trigger completeSession with 3 errors to ensure a 0-star "Incomplete" state
          await completeSession(3, sessionMode, activeLessonId);
          return; 
      }

      setSessionItems(prev => [...prev, { ...currentItem, isReinforcement: true }]);
    } else {
      // TRACK CORRECT ANSWERS
      setSessionStats(prev => ({ ...prev, correct: prev.correct + 1 }));

      let celebrationType = 'sparkle';
      if (currentItem.isReinforcement) {
        celebrationType = 'redemption';
      } else if (!completedItems.has(currentItem.itemId)) {
        if (currentItem.malayalamText && currentItem.malayalamText.length > 5) {
          celebrationType = 'epic';
        }
      }
      
      setCompletedItems(prev => new Set(prev).add(currentItem.itemId));
      window.dispatchEvent(new CustomEvent('mp-celebration', { detail: { type: celebrationType } }));
    }

    try {
      const response = await authFetch(getApiUrl('/api/progress/update'), {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          userId,
          itemId: currentItem.itemId,
          itemType: currentItem.itemType,
          isCorrect,
          responseTimeMs
        })
      });

      if (!response.ok) throw new Error('Failed to update progress');
      const data = await response.json();
      setScore(data.score);
      if (isCorrect) setMasteredCharacters(data.masteredCharacters);

      // --- DYNAMIC UNLOCKING LOGIC ---
      if (currentIndex < sessionItems.length - 1) {
        // Just move to the next item in the pre-loaded bundle
        setCurrentIndex(prev => prev + 1);
      } else {
        // We hit the end of the current chunk. Are there more unlocked items?
        // This is only for 'lesson' mode. 'revision' is static.
        if (sessionMode === 'lesson') {
            const currentCompleted = new Set(completedItems);
            if (isCorrect) currentCompleted.add(currentItem.itemId);
            const completedParam = Array.from(currentCompleted).join(',');

            const nextChunkRes = await authFetch(getApiUrl(`/api/session/lesson?userId=${userId}&lessonId=${activeLessonId}&completed=${completedParam}`));
            if (nextChunkRes.ok) {
                const nextItems = await nextChunkRes.json();
                if (nextItems && nextItems.length > 0) {
                    // We found more content! Append it and continue.
                    setSessionItems(prev => [...prev, ...nextItems]);
                    setCurrentIndex(prev => prev + 1);
                    return; // Early exit, do not complete session
                }
            }
        }

        // If we reach here, either it's revision or there's no more lesson content.
        const finalErrors = isCorrect ? sessionErrors : sessionErrors + 1;
        await completeSession(finalErrors, sessionMode, currentLesson);
      }
    } catch (err) {
      setError(err.message);
    }
  };

  const completeSession = async (errors, mode, lessonId) => {
    setLoading(true);
    try {
      if (mode === 'practice') {
        setLastStars(3);
      } else if (mode === 'revision') {
        await authFetch(getApiUrl('/api/session/revision/complete'), {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ userId })
        });
        setNeedsRevision(false);
        setLastStars(3); // Revision always counts as "perfect" for visuals
      } else if (mode === 'lesson') {
        // Star Mapping: 0 initial errors=3*, 1 error=2*, 2 errors=1*, 3+ errors=0*
        const stars = Math.max(0, 3 - errors);
        setLastStars(stars);
        await authFetch(getApiUrl('/api/session/lesson/complete'), {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ userId, lessonId: activeLessonId, stars })
        });

        // Safely ping /api/user/log for profile persistence & activity audit
        try {
          await authFetch(getApiUrl('/api/user/log'), {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ userId })
          });
        } catch (logErr) {
          // Non-blocking logger ping
        }
      }
      
      setSessionStatus('complete');
      await fetchStats();
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  };

  const resetSession = async () => {
    if (!window.confirm('Are you sure you want to restart the whole game? All progress will be lost!')) return;
    
    setLoading(true);
    try {
      const response = await authFetch(getApiUrl('/api/progress/reset'), {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ userId })
      });
      if (!response.ok) throw new Error('Failed to reset session');
      
      setScore(0);
      setMasteredCharacters([]);
      setSessionMode('map');
      setSessionStatus('idle');
      await fetchStats();
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    const handleLogout = () => {
      setUserId(null);
      setCurrentCycle(1);
      setCycleProgress(0);
      setMasteredCharacters([]);
      setScore(0);
      setError(null);
      setSessionMode('map');
      setActiveLessonId(null);
      setSessionItems([]);
      setCurrentIndex(0);
      setSessionErrors(0);
      setSessionStatus('idle');
      setLastStars(0);
      setSessionStats({ correct: 0, errors: 0 });
      setCompletedItems(new Set());
      setItemFailCounts({});
      setNeedsRevision(false);
      setCurrentLesson(1);
      setLessonHistory([]);
      setDailyPracticeMeta(null);
    };

    window.addEventListener('mp-logout', handleLogout);
    return () => window.removeEventListener('mp-logout', handleLogout);
  }, []);

  useEffect(() => {
    if (userId && (userId === QA_TEST_USER_ID || !hasAuthProvider || isAuthenticated)) {
      fetchStats(userId);
    }
  }, []);

  return (
    <ProgressContext.Provider value={{
      userId,
      switchUser,
      isTestMode,
      toggleTestMode,
      activeLessonId,
      activeLesson: activeLessonId,
      sessionItems,
      currentItem,
      masteredCharacters,
      score,
      loading,
      error,
      sessionMode,
      sessionStatus,
      sessionStats,
      lastStars,
      needsRevision,
      currentLesson,
      lessonHistory,
      currentCycle,
      cycleProgress,
      isConnected,
      dailyPracticeMeta,
      fetchDailyPractice,
      startDailyPractice,
      startRevision,
      startLesson,
      updateProgress,
      resetSession,
      setSessionMode,
      setSessionStatus
    }}>
      {children}
    </ProgressContext.Provider>
  );
};
