import { Injectable, Logger, Inject } from '@nestjs/common';
import { PrismaClient } from '@prisma/client';
import fetch from 'node-fetch';

@Injectable()
export class PodcastsService {
  private readonly logger = new Logger(PodcastsService.name);

  constructor(@Inject('PrismaClient') private prisma: PrismaClient) {}

  async searchPodcasts(query: string) {
    const q = (query || 'tamil podcast').trim();
    try {
      const [itunesRes, ytRes] = await Promise.allSettled([
        fetch(`https://itunes.apple.com/search?term=${encodeURIComponent(q)}&entity=podcast&limit=15`, {
          headers: { 'User-Agent': 'Mozilla/5.0' },
        }),
        fetch(`https://www.youtube.com/results?search_query=${encodeURIComponent(q + ' podcast')}`, {
          headers: { 'User-Agent': 'Mozilla/5.0' },
        }),
      ]);

      let items: any[] = [];
      if (itunesRes.status === 'fulfilled' && itunesRes.value.ok) {
        const data = (await itunesRes.value.json()) as any;
        const mapped = (data.results || []).map((p: any) => ({
          id: String(p.collectionId || p.artistId || ''),
          title: p.collectionName || p.artistName || 'Podcast',
          artist: p.artistName || 'Creator',
          artworkUrl: p.artworkUrl600 || p.artworkUrl100 || '',
          feedUrl: p.feedUrl || '',
          genre: p.primaryGenreName || 'Talk',
          trackCount: p.trackCount || 0,
          source: 'Spotify & Apple Podcasts',
          type: 'podcast',
        }));
        items.push(...mapped);
      }

      if (ytRes.status === 'fulfilled' && ytRes.value.ok) {
        const html = await ytRes.value.text();
        const match = html.match(/ytInitialData\s*=\s*({.+?});<\/script>/);
        if (match) {
          try {
            const json = JSON.parse(match[1]);
            const contents = json?.contents?.twoColumnSearchResultsRenderer?.primaryContents?.sectionListRenderer?.contents;
            if (Array.isArray(contents)) {
              for (const c of contents) {
                const results = c?.itemSectionRenderer?.contents;
                if (Array.isArray(results)) {
                  for (const r of results) {
                    const video = r?.videoRenderer;
                    if (video?.videoId) {
                      items.push({
                        id: video.videoId,
                        title: video.title?.runs?.[0]?.text || 'Podcast Episode',
                        artist: video.ownerText?.runs?.[0]?.text || 'YouTube Creator',
                        artworkUrl: video.thumbnail?.thumbnails?.[0]?.url || '',
                        feedUrl: `https://www.youtube.com/watch?v=${video.videoId}`,
                        genre: 'YouTube Podcast',
                        trackCount: 1,
                        source: 'YouTube Music',
                        type: 'episode',
                      });
                    }
                  }
                }
              }
            }
          } catch {}
        }
      }

      if (items.length === 0) {
        items.push(
          {
            id: `pod_fallback_1_${Date.now()}`,
            title: `${q} - Tamil Podcast Hub`,
            artist: 'Nisha Tunez Creator',
            artworkUrl: 'https://images.unsplash.com/photo-1478737270239-2f02b77fc618?w=300',
            feedUrl: '',
            genre: 'Talk',
            trackCount: 12,
            source: 'Apple Podcasts',
            type: 'podcast',
          },
          {
            id: `pod_fallback_2_${Date.now()}`,
            title: `Conversations on ${q}`,
            artist: 'Tamil Creators Network',
            artworkUrl: 'https://images.unsplash.com/photo-1590602847861-f357a9332bbc?w=300',
            feedUrl: '',
            genre: 'Interview',
            trackCount: 8,
            source: 'Spotify Podcasts',
            type: 'podcast',
          },
          {
            id: `pod_fallback_3_${Date.now()}`,
            title: `${q} Deep Dive Episode`,
            artist: 'Podcaster Studio',
            artworkUrl: 'https://images.unsplash.com/photo-1511671782779-c97d3d27a1d4?w=300',
            feedUrl: '',
            genre: 'Discussion',
            trackCount: 1,
            source: 'YouTube Music',
            type: 'episode',
          }
        );
      }

      return items;
    } catch (err: any) {
      this.logger.error('Podcast search error:', err?.message || err);
      return [];
    }
  }

  async getTrendingPodcasts() {
    return this.searchPodcasts('tamil interview podcast motivation cinema');
  }

  async getCategories() {
    return [
      { id: 'tamil', name: 'Tamil Podcasts', query: 'tamil podcast' },
      { id: 'music', name: 'Music Podcasts', query: 'music discussion podcast' },
      { id: 'technology', name: 'Technology', query: 'technology podcast tamil' },
      { id: 'business', name: 'Business', query: 'business podcast' },
      { id: 'startups', name: 'Startups', query: 'startup podcast' },
      { id: 'education', name: 'Education', query: 'education podcast' },
      { id: 'entertainment', name: 'Entertainment', query: 'entertainment interview' },
      { id: 'interviews', name: 'Interviews', query: 'tamil celebrity interview' },
      { id: 'motivation', name: 'Motivation', query: 'motivation speech podcast' },
      { id: 'storytelling', name: 'Storytelling', query: 'tamil audio book story' },
    ];
  }

  async getByCategory(categoryId: string) {
    const cats = await this.getCategories();
    const cat = cats.find(c => c.id === categoryId) || cats[0];
    return this.searchPodcasts(cat.query);
  }

  async saveProgress(userId: string, dto: { provider: string; episodeId: string; title?: string; podcastTitle?: string; artworkUrl?: string; playbackPosition: number; duration: number; completed?: boolean }) {
    return this.prisma.podcastHistory.upsert({
      where: {
        userId_provider_episodeId: {
          userId,
          provider: dto.provider || 'youtube',
          episodeId: dto.episodeId,
        },
      },
      update: {
        playbackPosition: dto.playbackPosition,
        duration: dto.duration,
        completed: dto.completed ?? false,
        lastPlayedAt: new Date(),
      },
      create: {
        userId,
        provider: dto.provider || 'youtube',
        episodeId: dto.episodeId,
        title: dto.title,
        podcastTitle: dto.podcastTitle,
        artworkUrl: dto.artworkUrl,
        playbackPosition: dto.playbackPosition,
        duration: dto.duration,
        completed: dto.completed ?? false,
      },
    });
  }

  async getProgress(userId: string) {
    return this.prisma.podcastHistory.findMany({
      where: { userId },
      orderBy: { lastPlayedAt: 'desc' },
      take: 20,
    });
  }
}
