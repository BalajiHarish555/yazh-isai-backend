import { describe, expect, it } from 'vitest';
import { LibraryService } from './library.service';

describe('LibraryService', () => {
  const service = new LibraryService({} as any);

  it('should be defined', () => {
    expect(service).toBeDefined();
  });
});
