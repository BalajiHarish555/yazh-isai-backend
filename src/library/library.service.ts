import { Injectable, Logger, NotFoundException } from '@nestjs/common';
import { Inject } from '@nestjs/common';
import { PrismaClient } from '@prisma/client';

export interface Song {
  id: string;
  title: string;
  artist: string;
  album?: string;
  albumArt: string;
  duration?: number;
  source?: string;
  mood?: string[];
}

@Injectable()
export class LibraryService {
  private readonly logger = new Logger(LibraryService.name);

  constructor(@Inject('PrismaClient') private prisma: PrismaClient) {}

  async getLibrary(userId: string) {
    return this.getUnifiedLibrary(userId);
  }

  async getUnifiedLibrary(userId: string) {
    const user = await this.prisma.user.findUnique({
      where: { id: userId },
      include: {
        likedTracks: { include: { track: { include: { artists: { include: { artist: true } }, album: true } } } },
        playlists: { include: { tracks: { include: { track: { include: { artists: { include: { artist: true } }, album: true } } } } } },
      },
    });

    if (!user) throw new NotFoundException('User not found');

    const liked: Song[] = user.likedTracks.map((lt) => ({
      id: lt.track.id,
      title: lt.track.title,
      artist: lt.track.artists.map((ta) => ta.artist.name).join(', ') || 'Artist',
      album: lt.track.album?.title,
      albumArt: lt.track.artworkUrl || lt.track.album?.artworkUrl || '',
      duration: lt.track.duration,
      source: 'nisha',
    }));

    const playlists = user.playlists.map((p) => ({
      id: p.id,
      name: p.name,
      createdAt: p.createdAt.getTime(),
      tracks: p.tracks.map((pt) => ({
        id: pt.track.id,
        title: pt.track.title,
        artist: pt.track.artists.map((ta) => ta.artist.name).join(', ') || 'Artist',
        album: pt.track.album?.title,
        albumArt: pt.track.artworkUrl || pt.track.album?.artworkUrl || '',
        duration: pt.track.duration,
        source: 'nisha',
      })),
    }));

    return { liked, playlists };
  }

  async likeTrack(userId: string, trackId: string) {
    let track = await this.prisma.track.findUnique({ where: { id: trackId } });
    if (!track) {
      track = await this.prisma.track.create({
        data: {
          id: trackId,
          title: 'Track ' + trackId,
          duration: 180,
          mood: JSON.stringify(['chill']),
        },
      });
    }
    await this.prisma.likedTrack.upsert({
      where: { userId_trackId: { userId, trackId: track.id } },
      create: { userId, trackId: track.id },
      update: {},
    });
    return { liked: true, trackId };
  }

  async unlikeTrack(userId: string, trackId: string) {
    await this.prisma.likedTrack.deleteMany({
      where: { userId, trackId },
    });
    return { liked: false, trackId };
  }

  async getLikedTracks(userId: string) {
    const lib = await this.getUnifiedLibrary(userId);
    return lib.liked;
  }

  async syncLibrary(userId: string, data: { liked?: Song[]; playlists?: any[] }) {
    return this.getUnifiedLibrary(userId);
  }

  private async resolveArtist(key: string) {
    const raw = typeof key === 'string' ? key.trim().slice(0, 80) : '';
    if (!raw) throw new NotFoundException('Artist not found');
    const byId = await this.prisma.artist.findUnique({
      where: { id: raw },
      select: { id: true, name: true },
    });
    if (byId) return byId;
    const byName = await this.prisma.artist.findFirst({
      where: { name: raw },
      select: { id: true, name: true },
    });
    if (byName) return byName;
    return this.prisma.artist.create({
      data: { name: raw, genres: '' },
      select: { id: true, name: true },
    });
  }

  async followArtist(userId: string, key: string) {
    const artist = await this.resolveArtist(key);
    await this.prisma.followedArtist.upsert({
      where: { userId_artistId: { userId, artistId: artist.id } },
      create: { userId, artistId: artist.id },
      update: {},
    });
    return { following: true, id: artist.id, name: artist.name };
  }

  async unfollowArtist(userId: string, key: string) {
    const raw = rawKey(key);
    if (!raw) return { following: false, removed: false };
    const byId = await this.prisma.artist.findUnique({ where: { id: raw }, select: { id: true, name: true } });
    const artist =
      byId ||
      (await this.prisma.artist.findFirst({
        where: { name: raw },
        select: { id: true, name: true },
      }));
    if (!artist) return { following: false, removed: false };
    const res = await this.prisma.followedArtist.deleteMany({
      where: { userId, artistId: artist.id },
    });
    return { following: false, removed: res.count > 0, id: artist.id, name: artist.name };
  }

  async getFollowedArtists(userId: string) {
    const follows = await this.prisma.followedArtist.findMany({
      where: { userId },
      include: { artist: true },
    });
    return follows.map((f) => f.artist);
  }
}

function rawKey(key: string): string {
  return typeof key === 'string' ? key.trim().slice(0, 80) : '';
}
