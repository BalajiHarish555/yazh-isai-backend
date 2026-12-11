import { Injectable } from '@nestjs/common';

@Injectable()
export class SubharmonicService {
  private enabled = true;
  private drive = 0.35; // 0 to 1
  private targetFreq = 45; // Hz (sub-bass frequency to synthesize)
  private mix = 0.25; // Wet/dry mix
  private transientPunch = 1.2; // Transient shaper multiplier

  getSettings() {
    return {
      enabled: this.enabled,
      drive: this.drive,
      targetFreq: this.targetFreq,
      mix: this.mix,
      transientPunch: this.transientPunch,
      processor: 'Nisha Tunez 32-bit Sub-Harmonic & Transient Synthesizer',
    };
  }

  updateSettings(settings: { enabled?: boolean; drive?: number; targetFreq?: number; mix?: number; transientPunch?: number }) {
    if (typeof settings.enabled === 'boolean') this.enabled = settings.enabled;
    if (typeof settings.drive === 'number') this.drive = Math.max(0, Math.min(1, settings.drive));
    if (typeof settings.targetFreq === 'number') this.targetFreq = Math.max(20, Math.min(80, settings.targetFreq));
    if (typeof settings.mix === 'number') this.mix = Math.max(0, Math.min(1, settings.mix));
    if (typeof settings.transientPunch === 'number') this.transientPunch = Math.max(0.5, Math.min(2.0, settings.transientPunch));
    return this.getSettings();
  }
}
