import { describe, expect, it } from 'vitest';
import { PlaybackToolsService } from './playback-tools.service';

describe('PlaybackToolsService', () => {
  const service = new PlaybackToolsService();

  it('should be defined', () => {
    expect(service).toBeDefined();
  });

  it('should return playback speeds', () => {
    const speeds = service.getSpeeds();
    expect(speeds).toContain(1.0);
    expect(speeds.length).toBeGreaterThan(0);
  });

  it('should return visualizer modes', () => {
    const modes = service.getVisualizerModes();
    expect(modes).toContain('spectrum');
    expect(modes.length).toBeGreaterThan(0);
  });
});
