import { Injectable } from '@nestjs/common';

@Injectable()
export class DspProcessorService {
  private harmonicsDrive = 0.25;
  private stereoEnhancer = 1.2;
  private multibandCompression = true;

  getSettings() {
    return {
      harmonicsDrive: this.harmonicsDrive,
      stereoEnhancer: this.stereoEnhancer,
      multibandCompression: this.multibandCompression,
      processor: 'Nisha Tunez Studio 32-bit Floating Point DSP',
    };
  }

  updateSettings(settings: { harmonicsDrive?: number; stereoEnhancer?: number; multibandCompression?: boolean }) {
    if (typeof settings.harmonicsDrive === 'number') this.harmonicsDrive = settings.harmonicsDrive;
    if (typeof settings.stereoEnhancer === 'number') this.stereoEnhancer = settings.stereoEnhancer;
    if (typeof settings.multibandCompression === 'boolean') this.multibandCompression = settings.multibandCompression;
    return this.getSettings();
  }
}
