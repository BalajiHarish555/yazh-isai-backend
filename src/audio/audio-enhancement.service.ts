import { Injectable } from '@nestjs/common';

export interface EqBand {
  freq: number;
  gain: number;
  q: number;
}

export interface AudioProfile {
  id: string;
  name: string;
  type: 'eq' | 'dsp' | 'mastering';
  bands: EqBand[];
  compression?: number;
  stereoWidth?: number;
  saturation?: number;
  maxGain?: number;
}

@Injectable()
export class AudioEnhancementService {
  private readonly profiles: AudioProfile[] = [
    {
      id: 'hi-fi-master',
      name: 'Hi-Fi Master Reference',
      type: 'mastering',
      bands: [
        { freq: 32, gain: 1.5, q: 0.707 },
        { freq: 64, gain: 0.8, q: 0.707 },
        { freq: 250, gain: -0.3, q: 1.414 },
        { freq: 1000, gain: 0, q: 1.0 },
        { freq: 4000, gain: 1.2, q: 0.707 },
        { freq: 8000, gain: 0.6, q: 0.707 },
        { freq: 12000, gain: -0.5, q: 0.707 },
        { freq: 16000, gain: -1.0, q: 0.707 },
      ],
      compression: 0.15,
      stereoWidth: 1.1,
      saturation: 0.05,
      maxGain: 0.95,
    },
    {
      id: 'vocal-clarity',
      name: 'Vocal Clarity (Tamil)',
      type: 'dsp',
      bands: [
        { freq: 200, gain: -1.0, q: 1.414 },
        { freq: 300, gain: -0.5, q: 1.0 },
        { freq: 500, gain: 0.8, q: 0.707 },
        { freq: 800, gain: 1.5, q: 0.707 },
        { freq: 1200, gain: 2.0, q: 0.707 },
        { freq: 2000, gain: 1.8, q: 0.707 },
        { freq: 3000, gain: 1.0, q: 0.707 },
        { freq: 5000, gain: -0.5, q: 0.707 },
      ],
      compression: 0.2,
      stereoWidth: 1.0,
      saturation: 0.02,
      maxGain: 0.9,
    },
    {
      id: 'cinematic-bass',
      name: 'Cinematic Bass',
      type: 'dsp',
      bands: [
        { freq: 30, gain: 3.0, q: 0.5 },
        { freq: 60, gain: 2.0, q: 0.707 },
        { freq: 120, gain: 1.0, q: 0.707 },
        { freq: 250, gain: -0.5, q: 1.0 },
        { freq: 2000, gain: 0.5, q: 0.707 },
        { freq: 4000, gain: 1.0, q: 0.707 },
      ],
      compression: 0.1,
      stereoWidth: 1.15,
      saturation: 0.08,
      maxGain: 0.9,
    },
    {
      id: 'natural-vocal',
      name: 'Natural Vocal',
      type: 'dsp',
      bands: [
        { freq: 100, gain: -0.3, q: 1.414 },
        { freq: 250, gain: -0.5, q: 1.0 },
        { freq: 400, gain: 0.3, q: 0.707 },
        { freq: 800, gain: 0.8, q: 0.707 },
        { freq: 1500, gain: 1.2, q: 0.707 },
        { freq: 3000, gain: 0.6, q: 0.707 },
        { freq: 6000, gain: -0.3, q: 0.707 },
        { freq: 10000, gain: -0.8, q: 0.707 },
      ],
      compression: 0.12,
      stereoWidth: 1.0,
      saturation: 0.01,
      maxGain: 0.95,
    },
    {
      id: 'warm-analog',
      name: 'Warm Analog',
      type: 'mastering',
      bands: [
        { freq: 50, gain: 1.2, q: 0.707 },
        { freq: 150, gain: 0.5, q: 1.0 },
        { freq: 400, gain: -0.2, q: 1.414 },
        { freq: 2000, gain: 0.3, q: 0.707 },
        { freq: 5000, gain: -0.8, q: 0.707 },
        { freq: 10000, gain: -1.5, q: 0.707 },
        { freq: 15000, gain: -2.0, q: 0.5 },
      ],
      compression: 0.08,
      stereoWidth: 1.05,
      saturation: 0.12,
      maxGain: 0.88,
    },
    {
      id: 'hi-fi-master-v2',
      name: 'Hi-Fi Master V2',
      type: 'mastering',
      bands: [
        { freq: 32, gain: 2.0, q: 0.707 },
        { freq: 64, gain: 1.0, q: 0.707 },
        { freq: 125, gain: 0.3, q: 1.0 },
        { freq: 250, gain: -0.5, q: 1.414 },
        { freq: 500, gain: 0.2, q: 1.0 },
        { freq: 1000, gain: 0.5, q: 0.707 },
        { freq: 2000, gain: 1.0, q: 0.707 },
        { freq: 4000, gain: 1.5, q: 0.707 },
        { freq: 8000, gain: 1.0, q: 0.707 },
        { freq: 12000, gain: 0.3, q: 0.707 },
        { freq: 16000, gain: -0.5, q: 0.707 },
      ],
      compression: 0.2,
      stereoWidth: 1.2,
      saturation: 0.08,
      maxGain: 0.98,
    },
    {
      id: 'flat-reference',
      name: 'Flat Reference',
      type: 'eq',
      bands: [
        { freq: 32, gain: 0, q: 1.0 },
        { freq: 64, gain: 0, q: 1.0 },
        { freq: 125, gain: 0, q: 1.0 },
        { freq: 250, gain: 0, q: 1.0 },
        { freq: 500, gain: 0, q: 1.0 },
        { freq: 1000, gain: 0, q: 1.0 },
        { freq: 2000, gain: 0, q: 1.0 },
        { freq: 4000, gain: 0, q: 1.0 },
        { freq: 8000, gain: 0, q: 1.0 },
        { freq: 16000, gain: 0, q: 1.0 },
      ],
      compression: 0,
      stereoWidth: 1.0,
      saturation: 0,
      maxGain: 1.0,
    },
  ];

  getProfiles(): AudioProfile[] {
    return this.profiles;
  }

  getProfile(id: string): AudioProfile | undefined {
    return this.profiles.find((p) => p.id === id);
  }

  getRecommendedProfile(userId?: string): AudioProfile {
    return this.profiles[0];
  }

  getActiveSettings(profileId: string, userId?: string) {
    const profile = this.getProfile(profileId);
    if (!profile) return null;
    return {
      profile,
      isActive: true,
      processedBitrate: 1411,
      processedCodec: 'FLAC',
      outputFormat: 'audio/flac',
    };
  }
}
