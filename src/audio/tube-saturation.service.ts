import { Injectable } from '@nestjs/common';

@Injectable()
export class TubeSaturationService {
  private enabled = true;
  private tubeStage: 'triode' | 'pentode' | 'tape-master' = 'triode';
  private drive = 0.3; // 0 to 1
  private warmth = 0.7; // 0 to 1
  private airSparkle = 0.5; // High-frequency air band exciter (above 12kHz)
  private tapeFlutter = 0.05; // Subtle analog tape modulation

  getSettings() {
    return {
      enabled: this.enabled,
      tubeStage: this.tubeStage,
      drive: this.drive,
      warmth: this.warmth,
      airSparkle: this.airSparkle,
      tapeFlutter: this.tapeFlutter,
      processor: 'Nisha Tunez Analog Tube & Tape Saturation Engine',
    };
  }

  updateSettings(settings: {
    enabled?: boolean;
    tubeStage?: 'triode' | 'pentode' | 'tape-master';
    drive?: number;
    warmth?: number;
    airSparkle?: number;
    tapeFlutter?: number;
  }) {
    if (typeof settings.enabled === 'boolean') this.enabled = settings.enabled;
    if (settings.tubeStage) this.tubeStage = settings.tubeStage;
    if (typeof settings.drive === 'number') this.drive = Math.max(0, Math.min(1, settings.drive));
    if (typeof settings.warmth === 'number') this.warmth = Math.max(0, Math.min(1, settings.warmth));
    if (typeof settings.airSparkle === 'number') this.airSparkle = Math.max(0, Math.min(1, settings.airSparkle));
    if (typeof settings.tapeFlutter === 'number') this.tapeFlutter = Math.max(0, Math.min(0.2, settings.tapeFlutter));
    return this.getSettings();
  }
}
