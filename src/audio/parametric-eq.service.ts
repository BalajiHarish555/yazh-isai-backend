import { Injectable } from '@nestjs/common';

export interface ParametricBand {
  id: number;
  freq: number; // Hz
  gain: number; // dB (-12 to +12)
  q: number; // Q factor (0.1 to 10)
  type: 'peaking' | 'low-shelf' | 'high-shelf' | 'high-pass' | 'low-pass';
}

@Injectable()
export class ParametricEqService {
  private bands: ParametricBand[] = [
    { id: 1, freq: 32, gain: 2.0, q: 0.707, type: 'low-shelf' },
    { id: 2, freq: 64, gain: 1.0, q: 1.0, type: 'peaking' },
    { id: 3, freq: 125, gain: 0.5, q: 1.414, type: 'peaking' },
    { id: 4, freq: 250, gain: -0.5, q: 1.414, type: 'peaking' },
    { id: 5, freq: 500, gain: 0, q: 1.0, type: 'peaking' },
    { id: 6, freq: 1000, gain: 0.5, q: 1.0, type: 'peaking' },
    { id: 7, freq: 2000, gain: 1.0, q: 0.707, type: 'peaking' },
    { id: 8, freq: 4000, gain: 1.5, q: 0.707, type: 'peaking' },
    { id: 9, freq: 8000, gain: 1.0, q: 0.707, type: 'peaking' },
    { id: 10, freq: 16000, gain: 0.5, q: 0.707, type: 'high-shelf' },
  ];

  getBands(): ParametricBand[] {
    return this.bands;
  }

  updateBand(id: number, settings: Partial<ParametricBand>): ParametricBand | null {
    const band = this.bands.find(b => b.id === id);
    if (!band) return null;
    if (typeof settings.freq === 'number') band.freq = settings.freq;
    if (typeof settings.gain === 'number') band.gain = Math.max(-12, Math.min(12, settings.gain));
    if (typeof settings.q === 'number') band.q = Math.max(0.1, Math.min(10, settings.q));
    if (settings.type) band.type = settings.type;
    return band;
  }

  resetBands(): ParametricBand[] {
    this.bands.forEach(b => {
      b.gain = 0;
    });
    return this.bands;
  }
}
