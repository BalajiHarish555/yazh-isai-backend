import { Controller, Get, Query } from '@nestjs/common';
import { ApiTags, ApiOperation } from '@nestjs/swagger';
import { SmartReelsService, SmartReelItem } from './smart-reels.service';

@ApiTags('smart-reels')
@Controller('api/smart-reels')
export class SmartReelsController {
  constructor(private readonly smartReelsService: SmartReelsService) {}

  @Get('next')
  @ApiOperation({ summary: 'Get next smart reel with history tracking' })
  getNextReel(
    @Query('mood') mood = 'All moods',
    @Query('tags') tags = '',
  ): SmartReelItem {
    const userLikedTags = tags ? tags.split(',').map((t) => t.trim().toLowerCase()) : [];
    return this.smartReelsService.getNextSmartReel(mood, userLikedTags);
  }
}
