import { describe, expect, it } from 'vitest';
import { AudioService } from './audio.service';
import { AudioEnhancementService } from './audio-enhancement.service';
import { MasteringService } from './mastering.service';
import { DspProcessorService } from './dsp-processor.service';
import { SpatialAcousticsService } from './spatial-acoustics.service';
import { ParametricEqService } from './parametric-eq.service';
import { SubharmonicService } from './subharmonic.service';
import { TubeSaturationService } from './tube-saturation.service';

describe('AudioService', () => {
  const enhancementService = new AudioEnhancementService();
  const masteringService = new MasteringService();
  const dspService = new DspProcessorService();
  const spatialService = new SpatialAcousticsService();
  const parametricEqService = new ParametricEqService();
  const subharmonicService = new SubharmonicService();
  const tubeService = new TubeSaturationService();

  const service = new AudioService(
    enhancementService,
    masteringService,
    dspService,
    spatialService,
    parametricEqService,
    subharmonicService,
    tubeService,
  );

  it('should be defined', () => {
    expect(service).toBeDefined();
  });

  it('should return presets including DSP enhancements', () => {
    const presets = service.getPresets();
    expect(presets.length).toBeGreaterThan(7);
    expect(service.getPreset('mega-bass')).toBeDefined();
    expect(service.getPreset('spatial-surround')).toBeDefined();
  });

  it('should return lossless FLAC diagnostics with advanced tube and DSP', () => {
    const diag = service.getDiagnostics();
    expect(diag.losslessActive).toBe(true);
    expect(diag.codec).toBe('FLAC');
    expect(diag.dspEnhancements).toContain('Analog Tube & Tape Saturation');
    expect(diag.tubeSaturationActive).toBe(true);
  });

  it('should apply all lossless, tube saturation, subharmonic, and spatial acoustics', () => {
    const result = service.applyAll('hi-fi-master', 'concert-hall');
    expect(result.success).toBe(true);
    expect(result.tube.enabled).toBe(true);
    expect(result.subharmonic.enabled).toBe(true);
    expect(result.spatial.id).toBe('concert-hall');
    expect(result.parametricEq.length).toBe(10);
  });
});
