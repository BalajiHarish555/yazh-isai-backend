import { Module } from '@nestjs/common';
import { UnifiedSearchService } from './unified-search.service';
import { UnifiedSearchController } from './unified-search.controller';
import { CatalogSearchService } from './catalog-search.service';
import { SpotifySearchService } from './spotify/spotify-search.service';
import { YouTubeSearchService } from './youtube/youtube-search.service';
import { PodcastsModule } from '../podcasts/podcasts.module';
import { CatalogModule } from '../catalog/catalog.module';
import { DatabaseModule } from '../database/database.module';
import { CacheModule } from '../common/cache.module';

@Module({
  imports: [DatabaseModule, CacheModule, PodcastsModule, CatalogModule],
  controllers: [UnifiedSearchController],
  providers: [
    UnifiedSearchService,
    CatalogSearchService,
    SpotifySearchService,
    YouTubeSearchService,
  ],
  exports: [UnifiedSearchService],
})
export class SearchModule {}
