import { describe, expect, it } from 'vitest';
import { DeezerService } from './deezer.service';

describe('DeezerService', () => {
  const service = new DeezerService({} as any);

  it('should be defined', () => {
    expect(service).toBeDefined();
  });

  it('reports enabled by default', () => {
    expect(service.isEnabled()).toBe(true);
  });
});
