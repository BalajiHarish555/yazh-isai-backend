import { Injectable, Logger } from '@nestjs/common';
import { YouTubeMusicService } from '../../catalog/youtube-music.service';
import { SearchResultItem } from '../unified-search.service';

@Injectable()
export class YouTubeSearchService {
  private readonly logger = new Logger(YouTubeSearchService.name);

  constructor(private ytMusicService: YouTubeMusicService) {}

  async search(query: string, limit = 15): Promise<SearchResultItem[]> {
    try {
      const tracks = await this.ytMusicService.searchTracks(query);
      const items: SearchResultItem[] = [];

      (tracks || []).slice(0, limit).forEach((t: any) => {
        items.push({
          id: t.videoId || t.id,
          title: t.title,
          subtitle: t.artist || 'YouTube Music',
          artworkUrl: t.thumbnail || t.artworkUrl || '',
          source: 'youtube',
          type: 'video',
          metadata: { duration: t.duration, url: t.url },
        });
      });

      return items;
    } catch (err: any) {
      this.logger.warn(`YouTube search error: ${err?.message || err}`);
      return [];
    }
  }
}
