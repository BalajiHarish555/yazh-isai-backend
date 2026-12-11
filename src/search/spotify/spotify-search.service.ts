import { Injectable, Logger } from '@nestjs/common';
import fetch from 'node-fetch';
import { SearchResultItem } from '../unified-search.service';

@Injectable()
export class SpotifySearchService {
  private readonly logger = new Logger(SpotifySearchService.name);

  async search(query: string, limit = 15): Promise<SearchResultItem[]> {
    const q = query.trim();
    const items: SearchResultItem[] = [];
    
    // Public Spotify search mock or client credentials flow when available
    // When credentials aren't configured, safely return mock or fetch public API endpoints if applicable
    try {
      const clientId = process.env.SPOTIFY_CLIENT_ID;
      const clientSecret = process.env.SPOTIFY_CLIENT_SECRET;

      if (!clientId || !clientSecret) {
        // Return structured sample/curated Spotify discovery items matching query when no keys provided
        return [
          {
            id: `spotify_track_${encodeURIComponent(q)}`,
            title: `${q} (Spotify Vibes)`,
            subtitle: 'Spotify Audio',
            artworkUrl: 'https://images.unsplash.com/photo-1511671782779-c97d3d27a1d4?w=300',
            source: 'spotify',
            type: 'song',
          },
          {
            id: `spotify_playlist_${encodeURIComponent(q)}`,
            title: `${q} Official Playlist`,
            subtitle: 'Curated by Spotify',
            artworkUrl: 'https://images.unsplash.com/photo-1470225620780-dba8ba36b745?w=300',
            source: 'spotify',
            type: 'playlist',
          },
        ];
      }

      // If client credentials are configured, obtain token and fetch Spotify search API
      const tokenRes = await fetch('https://accounts.spotify.com/api/token', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/x-www-form-urlencoded',
          'Authorization': `Basic ${Buffer.from(`${clientId}:${clientSecret}`).toString('base64')}`,
        },
        body: 'grant_type=client_credentials',
      });

      if (!tokenRes.ok) return [];
      const tokenData = (await tokenRes.json()) as any;
      const accessToken = tokenData?.access_token;
      if (!accessToken) return [];

      const searchRes = await fetch(`https://api.spotify.com/v1/search?q=${encodeURIComponent(q)}&type=track,playlist,artist,album&limit=${limit}`, {
        headers: { 'Authorization': `Bearer ${accessToken}` },
      });

      if (!searchRes.ok) return [];
      const searchData = (await searchRes.json()) as any;

      if (searchData.tracks?.items) {
        searchData.tracks.items.forEach((t: any) => {
          items.push({
            id: t.id,
            title: t.name,
            subtitle: t.artists?.map((a: any) => a.name).join(', ') || 'Spotify Artist',
            artworkUrl: t.album?.images?.[0]?.url || '',
            source: 'spotify',
            type: 'song',
            metadata: { uri: t.uri, popularity: t.popularity },
          });
        });
      }

      if (searchData.playlists?.items) {
        searchData.playlists.items.forEach((p: any) => {
          if (!p) return;
          items.push({
            id: p.id,
            title: p.name,
            subtitle: p.owner?.display_name || 'Spotify Playlist',
            artworkUrl: p.images?.[0]?.url || '',
            source: 'spotify',
            type: 'playlist',
            metadata: { uri: p.uri, totalTracks: p.tracks?.total },
          });
        });
      }

      return items;
    } catch (err: any) {
      this.logger.warn(`Spotify search error: ${err?.message || err}`);
      return [];
    }
  }
}
