import { Controller, Get, Query, Param, HttpException, HttpStatus } from '@nestjs/common';
import { Throttle } from '@nestjs/throttler';
import { ApiTags, ApiOperation } from '@nestjs/swagger';
import { LyricsService } from './lyrics.service';

function safeDecode(s: string): string {
  try {
    return decodeURIComponent(s || '');
  } catch {
    return s || '';
  }
}

@Throttle({ default: { limit: 60, ttl: 60000 } })
@ApiTags('lyrics')
@Controller('lyrics')
export class LyricsController {
  constructor(private readonly lyricsService: LyricsService) {}

  @Get()
  @ApiOperation({ summary: 'Get plain and synced lyrics' })
  async getLyrics(
    @Query('artist') artist: string,
    @Query('track') track: string,
    @Query('title') title?: string,
  ) {
    const trackName = (track || title || '').trim();
    const artistName = (artist || '').trim();
    if (!artistName || !trackName) {
      throw new HttpException({ error: 'Both artist and track parameters are required' }, HttpStatus.BAD_REQUEST);
    }
    const result = await this.lyricsService.getLyricsWithSync(artistName, trackName);
    if (result === null) {
      throw new HttpException({ error: 'Lyrics not found' }, HttpStatus.NOT_FOUND);
    }
    return { lyrics: result.lyrics, synced: result.synced };
  }

  @Get('enhanced')
  @ApiOperation({ summary: 'Get enhanced lyrics with karaoke data and stats' })
  async getEnhancedLyrics(
    @Query('artist') artist: string,
    @Query('track') track: string,
    @Query('title') title?: string,
  ) {
    const trackName = (track || title || '').trim();
    const artistName = (artist || '').trim();
    if (!artistName || !trackName) {
      throw new HttpException({ error: 'Both artist and track parameters are required' }, HttpStatus.BAD_REQUEST);
    }
    const { enhanced, provider } = await this.lyricsService.getEnhancedLyrics(artistName, trackName);
    if (!enhanced) {
      throw new HttpException({ error: 'Lyrics not found' }, HttpStatus.NOT_FOUND);
    }
    return { ...enhanced, provider };
  }

  @Get('karaoke/:artist/:track')
  @ApiOperation({ summary: 'Get karaoke-ready synced lyrics with timing data' })
  async getKaraoke(
    @Param('artist') artist: string,
    @Param('track') track: string,
  ) {
    const artistName = safeDecode(artist).trim();
    const trackName = safeDecode(track).trim();
    if (!artistName || !trackName) {
      throw new HttpException({ error: 'Both artist and track parameters are required' }, HttpStatus.BAD_REQUEST);
    }
    const karaoke = await this.lyricsService.getKaraokeData(artistName, trackName);
    if (!karaoke) {
      throw new HttpException({ error: 'No synced lyrics available for karaoke' }, HttpStatus.NOT_FOUND);
    }
    return { artist: artistName, track: trackName, ...karaoke };
  }

  @Get('providers')
  @ApiOperation({ summary: 'Get list of available lyrics providers' })
  getProviders() {
    return { providers: this.lyricsService.getProviderList() };
  }

  @Get('search')
  @ApiOperation({ summary: 'Search lyrics by snippet' })
  async searchLyrics(@Query('q') q: string) {
    if (!q) {
      throw new HttpException({ error: 'Search query parameter is required' }, HttpStatus.BAD_REQUEST);
    }
    const results = await this.lyricsService.searchLyricsBySnippet(q);
    if (results === null) {
      throw new HttpException({ error: 'Search failed' }, HttpStatus.BAD_GATEWAY);
    }
    return { results };
  }

  @Get(':artist/:track')
  @ApiOperation({ summary: 'Get lyrics by path' })
  async getLyricsByPath(
    @Param('artist') artist: string,
    @Param('track') track: string,
  ) {
    const artistName = safeDecode(artist).trim();
    const trackName = safeDecode(track).trim();
    if (!artistName || !trackName) {
      throw new HttpException({ error: 'Both artist and track parameters are required' }, HttpStatus.BAD_REQUEST);
    }
    const result = await this.lyricsService.getLyricsWithSync(artistName, trackName);
    if (result === null) {
      throw new HttpException({ error: 'Lyrics not found' }, HttpStatus.NOT_FOUND);
    }
    return { lyrics: result.lyrics, synced: result.synced };
  }
}
