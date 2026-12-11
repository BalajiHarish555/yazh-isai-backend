import { Controller, Get, Post, Body, Param, NotFoundException } from '@nestjs/common';
import { ApiTags, ApiOperation } from '@nestjs/swagger';
import { AudioService, EqPreset } from './audio.service';
import { MasteringService } from './mastering.service';
import { AudioEnhancementService } from './audio-enhancement.service';
import { DspProcessorService } from './dsp-processor.service';
import { SpatialAcousticsService } from './spatial-acoustics.service';
import { ParametricEqService } from './parametric-eq.service';
import { SubharmonicService } from './subharmonic.service';
import { TubeSaturationService } from './tube-saturation.service';

@ApiTags('audio')
@Controller('api/audio')
export class AudioController {
  constructor(
    private readonly audioService: AudioService,
    private readonly masteringService: MasteringService,
    private readonly enhancementService: AudioEnhancementService,
    private readonly dspService: DspProcessorService,
    private readonly spatialService: SpatialAcousticsService,
    private readonly parametricEqService: ParametricEqService,
    private readonly subharmonicService: SubharmonicService,
    private readonly tubeService: TubeSaturationService,
  ) {}

  @Get('presets')
  @ApiOperation({ summary: 'Get audio equalizer presets' })
  getPresets(): EqPreset[] {
    return this.audioService.getPresets();
  }

  @Get('diagnostics')
  @ApiOperation({ summary: 'Get live FLAC lossless audio diagnostics' })
  getDiagnostics() {
    return {
      ...this.audioService.getDiagnostics(),
      dsp: this.dspService.getSettings(),
      spatial: this.spatialService.getActiveEnvironment(),
      subharmonic: this.subharmonicService.getSettings(),
      tube: this.tubeService.getSettings(),
    };
  }

  @Get('mastering')
  @ApiOperation({ summary: 'Get mastering and loudness normalization settings' })
  getMastering() {
    return this.masteringService.getSettings();
  }

  @Post('mastering')
  @ApiOperation({ summary: 'Update mastering settings' })
  updateMastering(@Body() body: { enabled?: boolean; targetLufs?: number; spatialEnhancement?: number }) {
    return this.masteringService.updateSettings(body);
  }

  @Get('dsp')
  @ApiOperation({ summary: 'Get 32-bit floating point DSP processor settings' })
  getDsp() {
    return this.dspService.getSettings();
  }

  @Post('dsp')
  @ApiOperation({ summary: 'Update DSP processor settings' })
  updateDsp(@Body() body: { harmonicsDrive?: number; stereoEnhancer?: number; multibandCompression?: boolean }) {
    return this.dspService.updateSettings(body);
  }

  @Get('spatial')
  @ApiOperation({ summary: 'Get convolution acoustics & spatial environments' })
  getSpatial() {
    return {
      active: this.spatialService.getActiveEnvironment(),
      environments: this.spatialService.getEnvironments(),
    };
  }

  @Post('spatial')
  @ApiOperation({ summary: 'Set convolution acoustic environment' })
  setSpatial(@Body() body: { environmentId: string }) {
    return this.spatialService.setEnvironment(body.environmentId);
  }

  @Get('parametric-eq')
  @ApiOperation({ summary: 'Get 10-band parametric EQ bands' })
  getParametricEq() {
    return this.parametricEqService.getBands();
  }

  @Post('parametric-eq')
  @ApiOperation({ summary: 'Update a specific parametric EQ band' })
  updateParametricEq(@Body() body: { id: number; freq?: number; gain?: number; q?: number; type?: any }) {
    const updated = this.parametricEqService.updateBand(body.id, body);
    if (!updated) throw new NotFoundException('EQ band not found');
    return updated;
  }

  @Get('subharmonic')
  @ApiOperation({ summary: 'Get sub-bass subharmonic synthesizer settings' })
  getSubharmonic() {
    return this.subharmonicService.getSettings();
  }

  @Post('subharmonic')
  @ApiOperation({ summary: 'Update subharmonic synthesizer settings' })
  updateSubharmonic(@Body() body: { enabled?: boolean; drive?: number; targetFreq?: number; mix?: number; transientPunch?: number }) {
    return this.subharmonicService.updateSettings(body);
  }

  @Get('tube')
  @ApiOperation({ summary: 'Get analog tube & tape saturation settings' })
  getTube() {
    return this.tubeService.getSettings();
  }

  @Post('tube')
  @ApiOperation({ summary: 'Update analog tube & tape saturation settings' })
  updateTube(@Body() body: { enabled?: boolean; tubeStage?: 'triode' | 'pentode' | 'tape-master'; drive?: number; warmth?: number; airSparkle?: number; tapeFlutter?: number }) {
    return this.tubeService.updateSettings(body);
  }

  @Get('enhancement/profiles')
  @ApiOperation({ summary: 'Get audio enhancement profiles' })
  getEnhancementProfiles() {
    return this.enhancementService.getProfiles();
  }

  @Get('enhancement/profiles/:id')
  @ApiOperation({ summary: 'Get specific enhancement profile' })
  getEnhancementProfile(@Param('id') id: string) {
    const profile = this.enhancementService.getProfile(id);
    if (!profile) throw new NotFoundException('Profile not found');
    return profile;
  }

  @Get('enhancement/active/:id')
  @ApiOperation({ summary: 'Get active enhancement settings' })
  getEnhancementActive(@Param('id') id: string) {
    const settings = this.enhancementService.getActiveSettings(id);
    if (!settings) throw new NotFoundException('Profile not found');
    return settings;
  }

  @Get('presets/:id')
  @ApiOperation({ summary: 'Get specific equalizer preset' })
  getPreset(@Param('id') id: string): EqPreset {
    const preset = this.audioService.getPreset(id);
    if (!preset) {
      throw new NotFoundException('Preset not found');
    }
    return preset;
  }

  @Post('apply-all')
  @ApiOperation({ summary: 'Apply all hi-fi mastering, 32-bit DSP, subharmonic, tube saturation, and spatial acoustics' })
  applyAll(@Body() body?: { profileId?: string; acousticEnv?: string }) {
    return this.audioService.applyAll(body?.profileId || 'hi-fi-master', body?.acousticEnv || 'studio-master');
  }
}
