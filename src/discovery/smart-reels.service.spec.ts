import { describe, expect, it } from 'vitest';
import { SmartReelsService } from './smart-reels.service';

describe('SmartReelsService', () => {
  const service = new SmartReelsService();

  it('should be defined', () => {
    expect(service).toBeDefined();
  });

  it('should return next smart reel and avoid immediate repeat', () => {
    const first = service.getNextSmartReel('All moods', []);
    expect(first).toBeDefined();
    const second = service.getNextSmartReel('All moods', []);
    expect(second).toBeDefined();
    expect(second.id).not.toBe(first.id);
  });

  it('should filter by mood correctly', () => {
    const reel = service.getNextSmartReel('Romantic', []);
    expect(reel.mood).toBe('Romantic');
  });
});
