import { Module } from '@nestjs/common';
import { DiscoveryController } from './discovery.controller';
import { RecommendationService } from './recommendation.service';
import { MoodEngineService } from './mood-engine.service';
import { TasteProfileService } from './taste-profile.service';
import { ReelsFeedService } from './reels-feed.service';
import { ReelSessionService } from './reels-session.service';
import { SmartReelsService } from './smart-reels.service';
import { SmartReelsController } from './smart-reels.controller';
import { TracksModule } from '../catalog/tracks/tracks.module';

@Module({
  imports: [TracksModule],
  controllers: [DiscoveryController, SmartReelsController],
  providers: [
    RecommendationService,
    MoodEngineService,
    TasteProfileService,
    ReelsFeedService,
    ReelSessionService,
    SmartReelsService,
  ],
  exports: [
    RecommendationService,
    MoodEngineService,
    TasteProfileService,
    ReelsFeedService,
    ReelSessionService,
    SmartReelsService,
  ],
})
export class DiscoveryModule {}
