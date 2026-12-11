import { Module } from '@nestjs/common';
import { LyricsService } from './lyrics.service';
import { LyricsController } from './lyrics.controller';
import { CacheModule } from '../common/cache.module';
import { LrcLibLyricsProvider } from './providers/lrclib.provider';
import { KuGouLyricsProvider } from './providers/kugou.provider';
import { LyricsOvhLyricsProvider } from './providers/lyricsovh.provider';
import { LyricsEnhancementService } from './lyrics-enhancement.service';

@Module({
  imports: [CacheModule],
  controllers: [LyricsController],
  providers: [
    LyricsService,
    LrcLibLyricsProvider,
    KuGouLyricsProvider,
    LyricsOvhLyricsProvider,
    LyricsEnhancementService,
  ],
  exports: [LyricsService],
})
export class LyricsModule {}
