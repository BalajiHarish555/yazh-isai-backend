import { describe, expect, it } from 'vitest';
import { LyricsEnhancementService } from './lyrics-enhancement.service';

describe('LyricsEnhancementService', () => {
  const service = new LyricsEnhancementService();

  it('should parse LRC synced lyrics into lines', () => {
    const lrc = '[00:12.34]Hello world\n[00:15.50]Nice to meet you\n[00:18.00]Goodbye';
    const lines = service.parseLrc(lrc);
    expect(lines.length).toBe(3);
    expect(lines[0].time).toBeCloseTo(12.34, 0);
    expect(lines[0].text).toBe('Hello world');
    expect(lines[2].time).toBeGreaterThanOrEqual(lines[1].time);
  });

  it('should return empty array for empty input', () => {
    expect(service.parseLrc('')).toEqual([]);
    expect(service.parseLrc(null as any)).toEqual([]);
  });

  it('should detect Tamil text', () => {
    expect(service.detectLanguage('வணக்கம் உலகம்')).toBe('ta');
  });

  it('should detect English text', () => {
    expect(service.detectLanguage('Hello world this is a test')).toBe('en');
  });

  it('should extract karaoke data from synced lyrics', () => {
    const lrc = '[00:10.00]Line one\n[00:15.50]Line two\n[00:20.00]Line three';
    const data = service.extractKaraokeData(lrc);
    expect(data.isSynced).toBe(true);
    expect(data.lines.length).toBe(3);
    expect(data.duration).toBeGreaterThan(20);
  });

  it('should return non-synced karaoke data when no synced lyrics', () => {
    const data = service.extractKaraokeData(null as any);
    expect(data.isSynced).toBe(false);
    expect(data.lines.length).toBe(0);
  });

  it('should compute lyrics stats', () => {
    const plain = 'Line one\nLine two\nLine three\nLine four';
    const stats = service.computeStats(plain, null);
    expect(stats.totalLines).toBe(4);
    expect(stats.totalWords).toBe(8);
    expect(stats.language).toBe('en');
    expect(stats.sectionCount).toBe(0);
  });

  it('should detect sections like [Verse] and [Chorus]', () => {
    const plain = '[Verse]\nLine one\n[Chorus]\nLine two';
    const stats = service.computeStats(plain, null);
    expect(stats.sectionCount).toBe(2);
  });
});
