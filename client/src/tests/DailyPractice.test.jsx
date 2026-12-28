import React from 'react';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { AuthProvider } from '../context/AuthContext';
import { ProgressProvider } from '../context/ProgressContext';
import App from '../App';

const MOCK_DAILY_RESPONSE = {
  items: [
    {
      wordId: 'prac_001',
      itemId: 'prac_001',
      itemType: 'word',
      malayalamText: 'ആമ',
      englishTranslation: 'Tortoise',
      phonetic: 'Aama',
      lessonType: 'build',
      isPracticeOnly: true,
      minLessonRequired: 1,
      requiredCharacters: ['ആ', 'മ']
    }
  ],
  meta: {
    userId: 'p1',
    currentLesson: 2,
    eligiblePoolSize: 25,
    unseenRemaining: 20,
    bonusPoints: 100,
    streak: 3
  }
};

describe('PRAC-02: Daily Practice UI & Replay Tier Badge', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    localStorage.clear();

    global.fetch = vi.fn(async (url, options = {}) => {
      const urlStr = typeof url === 'string' ? url : url.toString();

      if (urlStr.includes('/api/practice/daily')) {
        return {
          ok: true,
          status: 200,
          json: async () => MOCK_DAILY_RESPONSE
        };
      }

      if (urlStr.includes('/api/progress/stats')) {
        return {
          ok: true,
          status: 200,
          json: async () => ({
            masteredCharacters: ['അ', 'ആ', 'മ'],
            score: 200,
            needsRevision: false,
            currentLesson: 2,
            lessonHistory: [{ lessonId: 1, stars: 3 }],
            currentCycle: 1,
            cycleProgress: 15
          })
        };
      }

      if (urlStr.endsWith('/api/auth/profiles')) {
        return {
          ok: true,
          status: 200,
          json: async () => ({
            profiles: [{ profileId: 'p1', name: 'Aarav', avatar: 'star', isDefault: true }]
          })
        };
      }

      if (urlStr.includes('/api/session/cycle/lessons')) {
        return {
          ok: true,
          status: 200,
          json: async () => ({ startLessonId: 1, endLessonId: 14 })
        };
      }

      if (urlStr.includes('/api/session/lesson')) {
        return {
          ok: true,
          status: 200,
          json: async () => [
            {
              wordId: 'w001',
              itemId: 'w001',
              itemType: 'word',
              malayalamText: 'അമ്മ',
              englishTranslation: 'Mother',
              phonetic: 'Amma',
              lessonType: 'build',
              requiredCharacters: ['അ', 'മ്മ'],
              isReplay: true,
              replayTier: 2,
              bonusMultiplier: 1.5
            }
          ]
        };
      }

      return {
        ok: true,
        status: 200,
        json: async () => ({})
      };
    });
  });

  it('hides Daily Practice card and skips /api/practice/daily when logged out', async () => {
    render(
      <AuthProvider>
        <ProgressProvider>
          <App />
        </ProgressProvider>
      </AuthProvider>
    );

    await waitFor(() => {
      expect(screen.getByTestId('login-trigger')).toBeInTheDocument();
    });

    expect(screen.queryByTestId('daily-practice-card')).not.toBeInTheDocument();
    expect(screen.queryByTestId('daily-practice-start-btn')).not.toBeInTheDocument();
    expect(
      global.fetch.mock.calls.some((c) => typeof c[0] === 'string' && c[0].includes('/api/practice/daily'))
    ).toBe(false);
  });

  it('renders Daily Practice card when authenticated and launches items on Start click', async () => {
    localStorage.setItem('mp_token', 'valid_jwt_prac02');
    localStorage.setItem('mp_account', JSON.stringify({
      email: 'parent@example.com',
      profiles: [{ profileId: 'p1', name: 'Aarav', avatar: 'star', isDefault: true }]
    }));
    localStorage.setItem('mp_active_profile_id', 'p1');

    render(
      <AuthProvider>
        <ProgressProvider>
          <App />
        </ProgressProvider>
      </AuthProvider>
    );

    const card = await screen.findByTestId('daily-practice-card');
    expect(card).toBeInTheDocument();
    expect(card).toHaveTextContent('20');
    expect(card).toHaveTextContent('25');
    expect(card).toHaveTextContent('100');
    expect(card).toHaveTextContent('3');

    const startBtn = screen.getByTestId('daily-practice-start-btn');
    fireEvent.click(startBtn);

    await waitFor(() => {
      const dailyCalls = global.fetch.mock.calls.filter(
        (c) => typeof c[0] === 'string' && c[0].includes('/api/practice/daily?userId=p1')
      );
      expect(dailyCalls.length).toBeGreaterThanOrEqual(1);
    });

    // Launched practice word shows in game view
    await waitFor(() => {
      expect(screen.getByText(/Tortoise/i)).toBeInTheDocument();
    });
  });

  it('renders Replay Tier & Bonus badge when lesson payload returns isReplay: true', async () => {
    localStorage.setItem('mp_token', 'valid_jwt_prac02');
    localStorage.setItem('mp_account', JSON.stringify({
      email: 'parent@example.com',
      profiles: [{ profileId: 'p1', name: 'Aarav', avatar: 'star', isDefault: true }]
    }));
    localStorage.setItem('mp_active_profile_id', 'p1');

    render(
      <AuthProvider>
        <ProgressProvider>
          <App />
        </ProgressProvider>
      </AuthProvider>
    );

    const heroBtn = await screen.findByTestId('hero-lesson-cta-btn');
    fireEvent.click(heroBtn);

    const badge = await screen.findByTestId('replay-tier-badge');
    expect(badge).toBeInTheDocument();
    expect(badge).toHaveTextContent(/Replay Tier 2/i);
    expect(badge).toHaveTextContent(/1\.5/);
  });
});
