import { Module } from '@nestjs/common';
import { AudioController } from './audio.controller';
import { AudioService } from './audio.service';
import { PlaybackToolsController } from './playback-tools.controller';
import { PlaybackToolsService } from './playback-tools.service';
import { MasteringService } from './mastering.service';
import { AudioEnhancementService } from './audio-enhancement.service';
import { AudioEnhancementController } from './audio-enhancement.controller';
import { DspProcessorService } from './dsp-processor.service';
import { SpatialAcousticsService } from './spatial-acoustics.service';
import { ParametricEqService } from './parametric-eq.service';
import { SubharmonicService } from './subharmonic.service';
import { TubeSaturationService } from './tube-saturation.service';

@Module({
  controllers: [AudioController, PlaybackToolsController, AudioEnhancementController],
  providers: [
    AudioService,
    PlaybackToolsService,
    MasteringService,
    AudioEnhancementService,
    DspProcessorService,
    SpatialAcousticsService,
    ParametricEqService,
    SubharmonicService,
    TubeSaturationService,
  ],
  exports: [
    AudioService,
    PlaybackToolsService,
    MasteringService,
    AudioEnhancementService,
    DspProcessorService,
    SpatialAcousticsService,
    ParametricEqService,
    SubharmonicService,
    TubeSaturationService,
  ],
})
export class AudioModule {}
