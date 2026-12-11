import { Injectable, Logger, UnauthorizedException, BadRequestException, Inject } from '@nestjs/common';
import { PrismaClient } from '@prisma/client';
import fetch from 'node-fetch';

@Injectable()
export class SpotifyService {
  private readonly logger = new Logger(SpotifyService.name);
  private readonly clientId = process.env.SPOTIFY_CLIENT_ID || '';
  private readonly clientSecret = process.env.SPOTIFY_CLIENT_SECRET || '';
  private readonly redirectUri = process.env.SPOTIFY_REDIRECT_URI || 'http://localhost:3000/api/integrations/spotify/callback';

  constructor(@Inject('PrismaClient') private prisma: PrismaClient) {}

  getAuthUrl(userId: string): { url: string } {
    const scopes = 'user-read-private user-read-email playlist-read-private playlist-read-collaborative user-library-read';
    const state = Buffer.from(JSON.stringify({ userId, nonce: Math.random().toString() })).toString('base64');
    
    const url = `https://accounts.spotify.com/authorize?response_type=code&client_id=${encodeURIComponent(this.clientId)}&scope=${encodeURIComponent(scopes)}&redirect_uri=${encodeURIComponent(this.redirectUri)}&state=${encodeURIComponent(state)}`;
    return { url };
  }

  async handleCallback(code: string, state: string): Promise<{ success: boolean; userId: string }> {
    let userId = '';
    try {
      const decodedState = JSON.parse(Buffer.from(state, 'base64').toString('utf8'));
      userId = decodedState.userId;
    } catch {
      throw new BadRequestException('Invalid OAuth state');
    }

    if (!userId || !code) {
      throw new BadRequestException('Missing code or userId');
    }

    const tokenRes = await fetch('https://accounts.spotify.com/api/token', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/x-www-form-urlencoded',
        'Authorization': `Basic ${Buffer.from(`${this.clientId}:${this.clientSecret}`).toString('base64')}`,
      },
      body: new URLSearchParams({
        grant_type: 'authorization_code',
        code,
        redirect_uri: this.redirectUri,
      }),
    });

    if (!tokenRes.ok) {
      const errText = await tokenRes.text();
      this.logger.error(`Spotify token exchange failed: ${errText}`);
      throw new BadRequestException('Spotify authorization failed');
    }

    const tokenData = (await tokenRes.json()) as any;
    const accessToken = tokenData.access_token;
    const refreshToken = tokenData.refresh_token;
    const expiresIn = tokenData.expires_in || 3600;

    // Fetch user profile from Spotify
    const profileRes = await fetch('https://api.spotify.com/v1/me', {
      headers: { 'Authorization': `Bearer ${accessToken}` },
    });
    const profileData = profileRes.ok ? (await profileRes.json()) as any : {};
    const providerAccountId = profileData.id || 'spotify_user';

    await this.prisma.connectedAccount.upsert({
      where: { userId_provider: { userId, provider: 'spotify' } },
      update: {
        providerAccountId,
        encryptedAccessToken: accessToken,
        encryptedRefreshToken: refreshToken || undefined,
        tokenExpiry: new Date(Date.now() + expiresIn * 1000),
        status: 'connected',
        lastSyncedAt: new Date(),
      },
      create: {
        userId,
        provider: 'spotify',
        providerAccountId,
        encryptedAccessToken: accessToken,
        encryptedRefreshToken: refreshToken || '',
        tokenExpiry: new Date(Date.now() + expiresIn * 1000),
        status: 'connected',
      },
    });

    return { success: true, userId };
  }

  async getStatus(userId: string) {
    const account = await this.prisma.connectedAccount.findUnique({
      where: { userId_provider: { userId, provider: 'spotify' } },
    });

    if (!account || account.status !== 'connected') {
      return { connected: false };
    }

    return {
      connected: true,
      providerAccountId: account.providerAccountId,
      lastSyncedAt: account.lastSyncedAt,
    };
  }

  async disconnect(userId: string) {
    await this.prisma.connectedAccount.updateMany({
      where: { userId, provider: 'spotify' },
      data: { status: 'disconnected', encryptedAccessToken: null, encryptedRefreshToken: null },
    });
    return { disconnected: true };
  }

  async getUserPlaylists(userId: string) {
    const account = await this.prisma.connectedAccount.findUnique({
      where: { userId_provider: { userId, provider: 'spotify' } },
    });

    if (!account || !account.encryptedAccessToken || account.status !== 'connected') {
      throw new BadRequestException('Spotify account not connected');
    }

    let accessToken = account.encryptedAccessToken;
    // Check if token expired and refresh if refresh token exists
    if (account.tokenExpiry && account.tokenExpiry < new Date() && account.encryptedRefreshToken) {
      try {
        const refreshRes = await fetch('https://accounts.spotify.com/api/token', {
          method: 'POST',
          headers: {
            'Content-Type': 'application/x-www-form-urlencoded',
            'Authorization': `Basic ${Buffer.from(`${this.clientId}:${this.clientSecret}`).toString('base64')}`,
          },
          body: new URLSearchParams({
            grant_type: 'refresh_token',
            refresh_token: account.encryptedRefreshToken,
          }),
        });
        if (refreshRes.ok) {
          const freshData = (await refreshRes.json()) as any;
          accessToken = freshData.access_token;
          await this.prisma.connectedAccount.update({
            where: { id: account.id },
            data: {
              encryptedAccessToken: accessToken,
              tokenExpiry: new Date(Date.now() + (freshData.expires_in || 3600) * 1000),
              lastSyncedAt: new Date(),
            },
          });
        }
      } catch (err: any) {
        this.logger.warn(`Spotify token refresh error: ${err?.message}`);
      }
    }

    const playlistsRes = await fetch('https://api.spotify.com/v1/me/playlists?limit=50', {
      headers: { 'Authorization': `Bearer ${accessToken}` },
    });

    if (!playlistsRes.ok) {
      return [];
    }

    const data = (await playlistsRes.json()) as any;
    return (data.items || []).map((p: any) => ({
      id: p.id,
      name: p.name,
      description: p.description || '',
      artworkUrl: p.images?.[0]?.url || '',
      owner: p.owner?.display_name || 'Spotify User',
      trackCount: p.tracks?.total || 0,
      source: 'spotify',
      externalUrl: p.external_urls?.spotify || '',
    }));
  }
}
