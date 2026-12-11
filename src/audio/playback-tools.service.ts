import { Injectable } from '@nestjs/common';

@Injectable()
export class PlaybackToolsService {
  private speeds = [0.75, 1.0, 1.25, 1.5, 2.0];
  private visualizerModes = ['spectrum', 'waveform', 'circular', 'particles', 'matrix'];

  getSpeeds() {
    return this.speeds;
  }

  getVisualizerModes() {
    return this.visualizerModes;
  }
}
