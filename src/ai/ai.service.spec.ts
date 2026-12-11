import { describe, expect, it } from 'vitest';
import { AIService } from './ai.service';

describe('AIService Reel Recommendations', () => {
  const aiService = new AIService();

  it('should be defined', () => {
    expect(aiService).toBeDefined();
  });

  it('should have rankReelsWithAI method', () => {
    expect(typeof aiService.rankReelsWithAI).toBe('function');
  });
});
