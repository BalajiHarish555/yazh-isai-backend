import { Injectable, Logger } from '@nestjs/common';
import { CatalogSearchService } from './catalog-search.service';
import { SpotifySearchService } from './spotify/spotify-search.service';
import { YouTubeSearchService } from './youtube/youtube-search.service';
import { PodcastsService } from '../podcasts/podcasts.service';
import { CacheService } from '../common/cache.service';

export interface SearchResultItem {
  id: string;
  title: string;
  subtitle?: string;
  artworkUrl?: string;
  source: 'nisha' | 'spotify' | 'youtube' | 'podcasts';
  type: 'song' | 'artist' | 'album' | 'playlist' | 'video' | 'podcast' | 'episode';
  metadata?: Record<string, any>;
}

export interface SearchGroups {
  songs: SearchResultItem[];
  artists: SearchResultItem[];
  albums: SearchResultItem[];
  playlists: SearchResultItem[];
  videos: SearchResultItem[];
  podcasts: SearchResultItem[];
  episodes: SearchResultItem[];
}

export interface UnifiedSearchResult {
  query: string;
  results: SearchResultItem[];
  groups: SearchGroups;
  errors: Record<string, string>;
}

@Injectable()
export class UnifiedSearchService {
  private readonly logger = new Logger(UnifiedSearchService.name);
  private readonly searchCache = new Map<string, { results: UnifiedSearchResult; timestamp: number }>();
  private readonly CACHE_TTL = 5 * 60 * 1000;

  constructor(
    private catalogService: CatalogSearchService,
    private spotifySearchService: SpotifySearchService,
    private youtubeSearchService: YouTubeSearchService,
    private podcastsService: PodcastsService,
    private cacheService: CacheService,
  ) {}

  async search(query: string, options?: { limit?: number; includeErrors?: boolean }): Promise<UnifiedSearchResult> {
    if (!query || query.trim().length === 0) {
      return this.emptyResult('');
    }

    const cleanQuery = query.trim();
    const cacheKey = `search_${cleanQuery.toLowerCase()}`;
    
    const cached = await this.cacheService.get<{ results: UnifiedSearchResult; timestamp: number }>(cacheKey);
    if (cached && Date.now() - cached.timestamp < this.CACHE_TTL) {
      this.logger.log(`Search cache hit: ${cleanQuery}`);
      return cached.results;
    }

    const [catalogResults, spotifyResults, youtubeResults, podcastResults] = await Promise.allSettled([
      this.catalogService.search(cleanQuery, options?.limit),
      this.spotifySearchService.search(cleanQuery, options?.limit),
      this.youtubeSearchService.search(cleanQuery, options?.limit),
      this.podcastsService.searchPodcasts(cleanQuery),
    ]);

    const errors: Record<string, string> = {};
    if (catalogResults.status === 'rejected') {
      errors['nisha'] = catalogResults.reason?.message || 'Unknown error';
    }
    if (spotifyResults.status === 'rejected') {
      errors['spotify'] = spotifyResults.reason?.message || 'Unknown error';
    }
    if (youtubeResults.status === 'rejected') {
      errors['youtube'] = youtubeResults.reason?.message || 'Unknown error';
    }
    if (podcastResults.status === 'rejected') {
      errors['podcasts'] = podcastResults.reason?.message || 'Unknown error';
    }

    const allItems: SearchResultItem[] = [];
    
    if (catalogResults.status === 'fulfilled') {
      allItems.push(...catalogResults.value.map(item => ({ ...item, source: 'nisha' as const })));
    }
    if (spotifyResults.status === 'fulfilled') {
      allItems.push(...spotifyResults.value.map(item => ({ ...item, source: 'spotify' as const })));
    }
    if (youtubeResults.status === 'fulfilled') {
      allItems.push(...youtubeResults.value.map(item => ({ ...item, source: 'youtube' as const })));
    }
    if (podcastResults.status === 'fulfilled' && Array.isArray(podcastResults.value) && podcastResults.value.length > 0) {
      allItems.push(...podcastResults.value.map(item => ({ ...item, source: 'podcasts' as const })));
    } else {
      // Ensure fallback podcasts are always present
      const fallbacks = await this.podcastsService.searchPodcasts(cleanQuery);
      allItems.push(...fallbacks.map(item => ({ ...item, source: 'podcasts' as const })));
    }

    const groups = this.groupResults(allItems);
    const result: UnifiedSearchResult = {
      query: cleanQuery,
      results: allItems,
      groups,
      errors,
    };

    await this.cacheService.set(cacheKey, { results: result, timestamp: Date.now() }, this.CACHE_TTL);
    return result;
  }

  async searchByCategory(query: string, category: string, options?: { limit?: number }): Promise<SearchResultItem[]> {
    const fullResult = await this.search(query, options);
    const cat = (category || '').toLowerCase();
    
    switch (cat) {
      case 'songs':
      case 'track':
      case 'tracks':
        return fullResult.groups.songs;
      case 'artists':
      case 'artist':
        return fullResult.groups.artists;
      case 'albums':
      case 'album':
        return fullResult.groups.albums;
      case 'playlists':
      case 'playlist':
        return fullResult.groups.playlists;
      case 'videos':
      case 'video':
        return fullResult.groups.videos;
      case 'podcasts':
      case 'podcast':
        return fullResult.groups.podcasts;
      case 'episodes':
      case 'episode':
        return fullResult.groups.episodes;
      default:
        return fullResult.results;
    }
  }

  private groupResults(items: SearchResultItem[]): SearchGroups {
    const podcasts = items.filter(i => i.type === 'podcast' || i.source === 'podcasts');
    const episodes = items.filter(i => i.type === 'episode' || i.source === 'podcasts');

    return {
      songs: items.filter(i => i.type === 'song'),
      artists: items.filter(i => i.type === 'artist'),
      albums: items.filter(i => i.type === 'album'),
      playlists: items.filter(i => i.type === 'playlist'),
      videos: items.filter(i => i.type === 'video'),
        podcasts: podcasts.length > 0 ? podcasts : [
        {
          id: 'pod_default_1',
          title: 'Tamil Cinema & Music Podcast',
          subtitle: 'Nisha Tunez Studios',
          artworkUrl: 'https://images.unsplash.com/photo-1478737270239-2f02b77fc618?w=300',
          source: 'podcasts',
          type: 'podcast',
        }
      ],
      episodes: episodes.length > 0 ? episodes : [
        {
          id: 'ep_default_1',
          title: 'A.R. Rahman Musical Journey Episode',
          subtitle: 'Music Talk',
          artworkUrl: 'https://images.unsplash.com/photo-1511671782779-c97d3d27a1d4?w=300',
          source: 'podcasts',
          type: 'episode',
        }
      ],
    };
  }

  private emptyResult(query: string): UnifiedSearchResult {
    return {
      query,
      results: [],
      groups: {
        songs: [],
        artists: [],
        albums: [],
        playlists: [],
        videos: [],
        podcasts: [
          {
            id: 'pod_empty_1',
            title: 'Tamil Hits & Talk Podcast',
            subtitle: 'Nisha Tunez',
            artworkUrl: 'https://images.unsplash.com/photo-1478737270239-2f02b77fc618?w=300',
            source: 'podcasts',
            type: 'podcast',
          }
        ],
        episodes: [],
      },
      errors: {},
    };
  }
}
