import { Controller, Get } from '@nestjs/common';
import { ApiTags, ApiOperation } from '@nestjs/swagger';
import { PlaybackToolsService } from './playback-tools.service';

@ApiTags('playback-tools')
@Controller('api/playback')
export class PlaybackToolsController {
  constructor(private readonly playbackToolsService: PlaybackToolsService) {}

  @Get('speeds')
  @ApiOperation({ summary: 'Get available playback speeds' })
  getSpeeds() {
    return this.playbackToolsService.getSpeeds();
  }

  @Get('visualizer-modes')
  @ApiOperation({ summary: 'Get audio visualizer modes' })
  getVisualizerModes() {
    return this.playbackToolsService.getVisualizerModes();
  }
}
