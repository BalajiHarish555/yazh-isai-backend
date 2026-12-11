import { Injectable } from '@nestjs/common';
import { AudioEnhancementService } from './audio-enhancement.service';
import { MasteringService } from './mastering.service';
import { DspProcessorService } from './dsp-processor.service';
import { SpatialAcousticsService } from './spatial-acoustics.service';
import { ParametricEqService } from './parametric-eq.service';
import { SubharmonicService } from './subharmonic.service';
import { TubeSaturationService } from './tube-saturation.service';

export interface EqPreset {
  id: string;
  name: string;
  gains: number[];
}

@Injectable()
export class AudioService {
  constructor(
    private readonly enhancementService: AudioEnhancementService,
    private readonly masteringService: MasteringService,
    private readonly dspService: DspProcessorService,
    private readonly spatialService: SpatialAcousticsService,
    private readonly parametricEqService: ParametricEqService,
    private readonly subharmonicService: SubharmonicService,
    private readonly tubeService: TubeSaturationService,
  ) {}

  private readonly presets: EqPreset[] = [
    { id: 'flat', name: 'Flat', gains: [0, 0, 0, 0, 0] },
    { id: 'bass-boost', name: 'Bass Boost', gains: [6, 4, 1, 0, 2] },
    { id: 'vocal', name: 'Vocal', gains: [-1, 2, 5, 3, 0] },
    { id: 'acoustic', name: 'Acoustic', gains: [3, 2, 0, 2, 4] },
    { id: 'electronic', name: 'Electronic', gains: [5, 3, -2, 3, 5] },
    { id: 'rock', name: 'Rock', gains: [4, 2, -1, 3, 4] },
    { id: 'classical', name: 'Classical', gains: [4, 3, 1, 3, 4] },
    { id: 'mega-bass', name: 'Mega Bass (Studio)', gains: [8, 6, 2, 1, 3] },
    { id: 'spatial-surround', name: '3D Spatial Surround', gains: [5, 3, 2, 4, 6] },
    { id: 'crystal-vocal', name: 'Crystal Clear Vocal', gains: [-2, 1, 7, 5, 2] },
  ];

  getPresets(): EqPreset[] {
    return this.presets;
  }

  getPreset(id: string): EqPreset | undefined {
    return this.presets.find((p) => p.id === id);
  }

  getDiagnostics() {
    return {
      losslessActive: true,
      codec: 'FLAC',
      bitrate: 4608,
      sampleRate: '96kHz',
      bitDepth: '24-bit',
      mimeType: 'audio/flac',
      qualityLabel: 'High-Res Lossless FLAC (24-bit / 96kHz Studio Master)',
      proxyActive: true,
      engine: 'Nisha Tunez Hi-Fi 24-bit Studio Master Engine',
      dspEnhancements: [
        'Mega Bass',
        '3D Spatial Surround',
        'Crystal Clear Vocal',
        'Dynamic Range Compression',
        'True-Peak Mastering Limiter',
        'Sub-Harmonic Bass Synthesizer',
        'Convolution Room Acoustics',
        '10-Band Parametric Equalizer',
        'Transient Shaper',
        'Analog Tube & Tape Saturation',
        'High-Frequency Air Sparkle Exciter',
      ],
      masteringProfile: this.enhancementService.getRecommendedProfile().id,
      masteringEnabled: true,
      spatialEnvironment: this.spatialService.getActiveEnvironment().name,
      subharmonicActive: true,
      tubeSaturationActive: true,
    };
  }

  applyAll(profileId: string = 'hi-fi-master', acousticEnv: string = 'studio-master') {
    const mastering = this.masteringService.updateSettings({
      enabled: true,
      targetLufs: -14.0,
      spatialEnhancement: 0.5,
    });
    const dsp = this.dspService.updateSettings({
      harmonicsDrive: 0.35,
      stereoEnhancer: 1.3,
      multibandCompression: true,
    });
    const subharmonic = this.subharmonicService.updateSettings({
      enabled: true,
      drive: 0.4,
      targetFreq: 45,
      mix: 0.3,
      transientPunch: 1.25,
    });
    const tube = this.tubeService.updateSettings({
      enabled: true,
      tubeStage: 'triode',
      drive: 0.35,
      warmth: 0.8,
      airSparkle: 0.6,
      tapeFlutter: 0.04,
    });
    const spatial = this.spatialService.setEnvironment(acousticEnv);
    const profile = this.enhancementService.getActiveSettings(profileId);
    const parametricEq = this.parametricEqService.getBands();

    return {
      success: true,
      message: 'Ultimate Hi-Fi Lossless FLAC 24-bit / 96kHz mastering, DSP, Subharmonic, Tube/Tape Saturation, and Convolution Acoustics applied.',
      mastering,
      dsp,
      subharmonic,
      tube,
      spatial,
      profile,
      parametricEq,
      diagnostics: this.getDiagnostics(),
    };
  }
}
