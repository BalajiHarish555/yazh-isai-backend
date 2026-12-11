import { Injectable } from '@nestjs/common';

export interface AcousticEnvironment {
  id: string;
  name: string;
  decayTime: number; // seconds
  earlyReflections: number; // dB
  diffusion: number; // 0-1
  roomSize: 'studio' | 'hall' | 'arena' | 'intimate' | 'cathedral';
}

@Injectable()
export class SpatialAcousticsService {
  private activeEnvironment: string = 'studio-master';

  private readonly environments: AcousticEnvironment[] = [
    { id: 'studio-master', name: 'Reference Control Room (Studio Master)', decayTime: 0.3, earlyReflections: -12, diffusion: 0.85, roomSize: 'studio' },
    { id: 'concert-hall', name: 'Vienna Philharmonic Concert Hall', decayTime: 2.1, earlyReflections: -18, diffusion: 0.95, roomSize: 'hall' },
    { id: 'arena-live', name: 'Open Air Stadium Arena', decayTime: 3.5, earlyReflections: -22, diffusion: 0.70, roomSize: 'arena' },
    { id: 'intimate-club', name: 'Jazz Club Intimate Stage', decayTime: 0.8, earlyReflections: -10, diffusion: 0.90, roomSize: 'intimate' },
    { id: 'cathedral', name: 'Gothic Cathedral Sanctuary', decayTime: 4.8, earlyReflections: -25, diffusion: 0.99, roomSize: 'cathedral' },
  ];

  getEnvironments(): AcousticEnvironment[] {
    return this.environments;
  }

  getActiveEnvironment() {
    return this.environments.find(e => e.id === this.activeEnvironment) || this.environments[0];
  }

  setEnvironment(id: string): AcousticEnvironment {
    const env = this.environments.find(e => e.id === id);
    if (env) {
      this.activeEnvironment = id;
      return env;
    }
    return this.getActiveEnvironment();
  }
}
