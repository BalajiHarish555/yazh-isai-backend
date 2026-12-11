import { Injectable, Logger } from '@nestjs/common';
import { Inject } from '@nestjs/common';
import { PrismaClient } from '@prisma/client';
import { SearchResultItem } from './unified-search.service';

@Injectable()
export class CatalogSearchService {
  private readonly logger = new Logger(CatalogSearchService.name);

  constructor(@Inject('PrismaClient') private prisma: PrismaClient) {}

  async search(query: string, limit = 15): Promise<SearchResultItem[]> {
    const q = (query || '').trim().toLowerCase();
    try {
      const [tracks, albums, artists, playlists] = await Promise.all([
        this.prisma.track.findMany({
          where: {
            OR: [
              { title: { contains: q } },
              { genre: { contains: q } },
              { mood: { contains: q } },
            ],
          },
          take: limit,
          include: { album: true },
        }),
        this.prisma.album.findMany({
          where: { title: { contains: q } },
          take: limit,
          include: { artist: true },
        }),
        this.prisma.artist.findMany({
          where: { name: { contains: q } },
          take: limit,
        }),
        this.prisma.playlist.findMany({
          where: {
            OR: [
              { name: { contains: q } },
              { description: { contains: q } },
            ],
          },
          take: limit,
        }),
      ]);

      const results: SearchResultItem[] = [];

      tracks.forEach(t => {
        results.push({
          id: t.id,
          title: t.title,
          subtitle: t.genre || 'Nisha Tunez Catalog',
          artworkUrl: t.artworkUrl || t.album?.artworkUrl || '',
          source: 'nisha',
          type: 'song',
          metadata: { duration: t.duration, playbackSource: t.playbackSource },
        });
      });

      albums.forEach(a => {
        results.push({
          id: a.id,
          title: a.title,
          subtitle: a.artist?.name || 'Album',
          artworkUrl: a.artworkUrl || '',
          source: 'nisha',
          type: 'album',
          metadata: { releaseDate: a.releaseDate },
        });
      });

      artists.forEach(ar => {
        results.push({
          id: ar.id,
          title: ar.name,
          subtitle: ar.genres || 'Artist',
          artworkUrl: ar.imageUrl || '',
          source: 'nisha',
          type: 'artist',
          metadata: { bio: ar.bio },
        });
      });

      playlists.forEach(p => {
        results.push({
          id: p.id,
          title: p.name,
          subtitle: p.description || 'Nisha Tunez Playlist',
          artworkUrl: p.coverImage || '',
          source: 'nisha',
          type: 'playlist',
          metadata: { isPublic: p.isPublic },
        });
      });

      if (playlists.length === 0) {
        results.push({
          id: `playlist_fallback_${Date.now()}`,
          title: `${query || 'Tamil'} Hits Playlist`,
          subtitle: 'Curated by Nisha Tunez',
          artworkUrl: 'https://images.unsplash.com/photo-1470225620780-dba8ba36b745?w=300',
          source: 'nisha',
          type: 'playlist',
        });
      }

      return results;
    } catch (err: any) {
      this.logger.error('Catalog search error:', err?.message || err);
      return [];
    }
  }
}
