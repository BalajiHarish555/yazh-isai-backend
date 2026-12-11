import { describe, expect, it } from 'vitest';
import { buildTasteProfile, scoreTrack, PlaySignal } from './taste-profile.service';

describe('Nisha Tunez Flow Real-Time Adaptive Recommendation Engine', () => {
  const now = Date.now();

  it('learns positive preference from consecutive full-song completions', () => {
    const signals: PlaySignal[] = [
      {
        singers: ['Anirudh Ravichander'],
        genre: 'pop',
        language: 'tamil',
        completed: true,
        position: 240,
        duration: 240,
        playedAt: now - 10000,
        eventType: 'complete',
      },
      {
        singers: ['Anirudh Ravichander'],
        genre: 'pop',
        language: 'tamil',
        completed: true,
        position: 210,
        duration: 210,
        playedAt: now - 5000,
        eventType: 'complete',
      },
    ];

    const profile = buildTasteProfile(signals, now);
    expect(profile.totalWeight).toBeGreaterThan(0);
    expect(profile.singers[0].name).toBe('anirudh ravichander');

    const scored = scoreTrack(profile, {
      singers: ['Anirudh Ravichander'],
      genre: 'pop',
      language: 'tamil',
    });
    expect(scored.score).toBeGreaterThan(0);
    expect(scored.reasons.length).toBeGreaterThan(0);
  });

  it('handles early and late skips with appropriate negative signals', () => {
    const signals: PlaySignal[] = [
      {
        singers: ['Sid Sriram'],
        genre: 'melody',
        language: 'tamil',
        completed: false,
        position: 15,
        duration: 250,
        playedAt: now - 15000,
        eventType: 'skip',
      },
      {
        singers: ['Sid Sriram'],
        genre: 'melody',
        language: 'tamil',
        completed: false,
        position: 220,
        duration: 250,
        playedAt: now - 10000,
        eventType: 'skip',
      },
    ];

    const profile = buildTasteProfile(signals, now);
    const scored = scoreTrack(profile, {
      singers: ['Sid Sriram'],
      genre: 'melody',
      language: 'tamil',
    });
    expect(scored.score).toBeLessThan(5);
  });

  it('handles new users with no history gracefully', () => {
    const profile = buildTasteProfile([], now);
    expect(profile.totalWeight).toBe(0);
    expect(profile.singers).toEqual([]);

    const scored = scoreTrack(profile, {
      singers: ['AR Rahman'],
      genre: 'classical',
      language: 'tamil',
    });
    expect(scored.score).toBe(0);
    expect(scored.reasons).toEqual([]);
  });

  it('handles completion after seeking and replays correctly', () => {
    const signals: PlaySignal[] = [
      {
        singers: ['Shreya Ghoshal'],
        genre: 'romantic',
        language: 'tamil',
        completed: true,
        position: 200,
        duration: 200,
        playedAt: now - 2000,
        eventType: 'replay',
      },
    ];

    const profile = buildTasteProfile(signals, now);
    expect(profile.singers[0].name).toBe('shreya ghoshal');
    expect(profile.totalWeight).toBeGreaterThan(1);
  });
});
