import { describe, expect, it } from 'vitest';
import { AudioEnhancementService } from './audio-enhancement.service';

describe('AudioEnhancementService', () => {
  const service = new AudioEnhancementService();

  it('should be defined', () => {
    expect(service).toBeDefined();
  });

  it('should return profiles including Hi-Fi Master', () => {
    const profiles = service.getProfiles();
    expect(profiles.length).toBeGreaterThan(4);
    expect(service.getProfile('hi-fi-master')).toBeDefined();
    expect(service.getProfile('vocal-clarity')).toBeDefined();
    expect(service.getProfile('cinematic-bass')).toBeDefined();
  });

  it('should return active settings for a profile', () => {
    const settings = service.getActiveSettings('hi-fi-master');
    expect(settings).not.toBeNull();
    expect(settings?.profile.id).toBe('hi-fi-master');
    expect(settings?.isActive).toBe(true);
    expect(settings?.processedBitrate).toBe(1411);
  });

  it('should return null for unknown profile', () => {
    const settings = service.getActiveSettings('non-existent');
    expect(settings).toBeNull();
  });
});
