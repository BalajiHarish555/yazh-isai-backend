import { describe, expect, it } from 'vitest';
import { PodcastsService } from './podcasts.service';

describe('PodcastsService', () => {
  const service = new PodcastsService();

  it('should be defined', () => {
    expect(service).toBeDefined();
  });
});
