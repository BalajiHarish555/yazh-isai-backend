import { Controller, Get, Post, Body, Param, Query, Req, Res } from '@nestjs/common';
import { Response, Request } from 'express';
import { TracksService } from './tracks.service';
import { YouTubeMusicService } from '../youtube-music.service';
import { JioSaavnService } from '../jiosaavn.service';
import { DeezerService } from '../deezer.service';

const MAX_ARTWORK_PER_MIN = 30;
const ARTWORK_IP_WINDOW_MS = 60_000;
const ARTWORK_CACHE_MAX_SIZE = 500;
const ARTWORK_CACHE_TTL_MS = 24 * 60 * 60 * 1000;

interface ArtworkCacheEntry {
  buf: Buffer;
  expiresAt: number;
}

class ArtworkLruCache {
  private readonly store = new Map<string, ArtworkCacheEntry>();

  get(key: string): ArtworkCacheEntry | null {
    const entry = this.store.get(key);
    if (!entry || Date.now() > entry.expiresAt) {
      this.store.delete(key);
      return null;
    }
    return entry;
  }

  set(key: string, value: ArtworkCacheEntry): void {
    if (this.store.size >= ARTWORK_CACHE_MAX_SIZE) {
      const oldest = this.store.keys().next().value;
      if (oldest !== undefined) this.store.delete(oldest);
    }
    this.store.set(key, value);
  }
}

const artworkCache = new ArtworkLruCache();

const ipRateLimit = new Map<string, { count: number; resetAt: number }>();

function checkArtworkRateLimit(ip: string): boolean {
  const now = Date.now();
  let entry = ipRateLimit.get(ip);
  if (!entry || now > entry.resetAt) {
    entry = { count: 0, resetAt: now + ARTWORK_IP_WINDOW_MS };
    ipRateLimit.set(ip, entry);
  }
  entry.count++;
  if (entry.count > MAX_ARTWORK_PER_MIN) {
    return false;
  }
  return true;
}

@Controller(['tracks', 'api/tracks', 'api/v1/tracks'])
export class TracksController {
  constructor(
    private readonly tracksService: TracksService,
    private readonly youtubeMusicService: YouTubeMusicService,
    private readonly jioSaavnService: JioSaavnService,
    private readonly deezerService: DeezerService,
  ) {}

  @Get('search/youtube')
  async searchYouTube(@Query('q') q: string) {
    return this.youtubeMusicService.searchTracks(q || '');
  }

  @Get('artwork')
  getArtwork(
    @Query('url') url: string | undefined,
    @Query('w') width: string | undefined,
    @Query('h') height: string | undefined,
    @Res({ passthrough: true }) res: Response,
  ) {
    if (!url) return res.status(400).json({ error: 'Missing url' });

    // Decode the URL parameter (frontend may double-encode)
    const targetUrl = decodeURIComponent(url);
    if (!targetUrl.startsWith('http')) {
      return res.status(400).json({ error: 'Invalid URL' });
    }

    const hasSize = width || height;

    // If no resize needed, just redirect (avoids becoming a bandwidth sink).
    if (!hasSize) {
      res.set('Access-Control-Allow-Origin', '*');
      return res.redirect(302, targetUrl);
    }

    const wInt = parseInt(width!, 10);
    const hInt = parseInt(height!, 10);
    // Allow a single dimension — if h is missing square from w, and vice versa.
    const effectiveW = Number.isFinite(wInt) && wInt > 0 ? wInt : (Number.isFinite(hInt) && hInt > 0 ? hInt : 400);
    const effectiveH = Number.isFinite(hInt) && hInt > 0 ? hInt : effectiveW;
    if (!Number.isFinite(effectiveW) || !Number.isFinite(effectiveH) || effectiveW <= 0 || effectiveH <= 0) {
      return res.status(400).json({ error: 'Invalid w/h — must be positive integers' });
    }

    const cacheKey = `art_${Buffer.from(targetUrl + '|' + effectiveW + 'x' + effectiveH).toString('base64').replace(/=/g, '')}`;
    const cached = artworkCache.get(cacheKey);
    if (cached) {
      res.set('Content-Type', 'image/jpeg');
      res.set('Cache-Control', 'public, max-age=86400');
      res.set('Access-Control-Allow-Origin', '*');
      return res.send(cached.buf);
    }

    fetch(targetUrl, {
      headers: { 'User-Agent': 'Mozilla/5.0 (NishaTunez/1.0)' },
      signal: AbortSignal.timeout(10000),
    })
      .then(async (resp) => {
        if (!resp.ok) throw new Error(`HTTP ${resp.status}`);
        const buf = Buffer.from(await resp.arrayBuffer());
        const sharp = require('sharp');
        const resized = await sharp(buf).resize(effectiveW, effectiveH, { fit: 'cover' }).toBuffer();
        artworkCache.set(cacheKey, { buf: resized, expiresAt: Date.now() + ARTWORK_CACHE_TTL_MS });
        if (!res.headersSent) {
          res.set('Content-Type', 'image/jpeg');
          res.set('Cache-Control', 'public, max-age=86400');
          res.set('Access-Control-Allow-Origin', '*');
          res.send(resized);
        }
      })
      .catch((err: any) => {
        console.warn('[Artwork] Proxy failed:', err.message);
        if (!res.headersSent) {
          res.set('Access-Control-Allow-Origin', '*');
          res.redirect(302, targetUrl);
        }
      });
    // Prevent NestJS from swallowing an unhandled-promise rejection by
    // never returning a rejected promise when @Res(passthrough=true) is used.
    return undefined;
  }

  @Get('stream/:id')
  async getStreamUrl(
    @Param('id') id: string,
    @Query('title') title?: string,
    @Query('artist') artist?: string,
    @Query('quality') quality?: string,
  ) {
    const finalTitle = (title || '').trim();
    const finalArtist = (artist || '').trim();

    if (finalTitle) {
      // 1. ALWAYS attempt Deezer Lossless FLAC first for all tracks ("flac lossless songs of all")
      try {
        const flacDetails = await this.deezerService.getBestFlacStream(finalTitle, finalArtist);
        if (flacDetails?.streamUrl) {
          let flacUrl = flacDetails.proxyUrl || flacDetails.streamUrl;
          if (!flacUrl.startsWith('/') && /^https?:\/\//i.test(flacUrl)) {
            flacUrl = `/api/v1/tracks/audio/proxy?url=${encodeURIComponent(flacUrl)}`;
          }
          return {
            streamUrl: flacUrl,
            qualityLabel: flacDetails.qualityLabel || 'FLAC 16-bit/44.1kHz Lossless',
            bitrate: flacDetails.bitrate || 1411,
            codec: flacDetails.codec || 'FLAC',
            mimeType: flacDetails.mimeType || 'audio/flac',
            source: flacDetails.source || 'Deezer Hi-Fi',
            resolvedQuality: 'Lossless',
            isLossless: true,
          };
        }
      } catch (err) {
        console.warn('[TracksController] Deezer FLAC resolution failed, falling back to YouTube/Saavn:', err);
      }

      // 2. Fallback to YouTube Music / Saavn if Deezer FLAC unavailable
      try {
        const details = await this.youtubeMusicService.getAudioStreamDetails(
          id,
          finalTitle,
          finalArtist,
          'best',
        );
        if (details?.streamUrl) {
          let url = details.proxyUrl || details.streamUrl;
          if (!url.startsWith('/') && /^https?:\/\//i.test(url)) {
            url = `/api/v1/tracks/audio/proxy?url=${encodeURIComponent(url)}`;
          }
          return {
            streamUrl: url,
            qualityLabel: details.qualityLabel,
            bitrate: details.bitrate,
            codec: details.codec,
            mimeType: details.mimeType,
            source: details.source,
            resolvedQuality: details.resolvedQuality,
            isLossless: false,
          };
        }
      } catch {
        // fall through
      }
    }

    return null;
  }

  @Get('autoplay')
  async getAutoplay(
    @Query('title') title: string,
    @Query('artist') artist: string,
    @Query('limit') limit?: string,
  ) {
    const n = Math.max(1, Math.min(15, parseInt(limit || '10', 10) || 10));
    const norm = (s: string) =>
      (s || '').toLowerCase().replace(/[^a-z0-9\u0B80-\u0BFF ]/gi, '').replace(/\s+/g, ' ').trim();
    const out: any[] = [];
    const seen = new Set<string>();

    const isNonTamil = (text: string) => {
      if (!text) return false;
      if (/[\u0C00-\u0C7F]/.test(text)) return true;
      if (/[\u0900-\u097F]/.test(text)) return true;
      if (/[\u0D00-\u0D7F]/.test(text)) return true;
      if (/[\u0C80-\u0CFF]/.test(text)) return true;

      const lower = text.toLowerCase();
      return (
        lower.includes('telugu') ||
        lower.includes('hindi') ||
        lower.includes('malayalam') ||
        lower.includes('kannada') ||
        lower.includes('tollywood')
      );
    };

    try {
      const seeds = await this.jioSaavnService.getAutoplaySeeds(title || '', artist || '', n);
      for (const s of seeds) {
        if (isNonTamil(s.title) || isNonTamil(s.artists)) continue;
        const key = norm(s.title);
        if (key && !seen.has(key)) {
          seen.add(key);
          out.push(s);
        }
      }
    } catch {
      // Fall through
    }

    if (out.length < n && artist) {
      try {
        const cleanArtist = artist.split(',')[0].split('&')[0].trim();
        const yt = await this.youtubeMusicService.searchTracks(`${cleanArtist} tamil hit songs`);
        for (const t of yt || []) {
          if (isNonTamil(t.title) || isNonTamil(t.artists)) continue;
          const key = norm(t.title);
          if (key && !seen.has(key)) {
            seen.add(key);
            out.push(t);
          }
        }
      } catch {
        // ignore
      }
    }

    return out.slice(0, n);
  }

  @Get()
  async findAll(
    @Query('mood') mood: string,
    @Query('energyMin') energyMin: string,
    @Query('energyMax') energyMax: string,
  ) {
    return this.tracksService.findAll({
      mood,
      energyMin: energyMin ? parseFloat(energyMin) : undefined,
      energyMax: energyMax ? parseFloat(energyMax) : undefined,
    });
  }

  @Get(':id')
  async findOne(@Param('id') id: string) {
    return this.tracksService.findOne(id);
  }

  @Post()
  async create(@Body() dto: any) {
    return this.tracksService.create(dto);
  }

  /**
   * Generic audio proxy — forwards requests to external CDN URLs (YouTube, Saavn, etc.)
   * and re-streams them with CORS headers and Range request support.
   * Keeps playback on our origin so the browser player never hits cross-origin blocks.
   */
  @Get('audio/proxy')
  async proxyAudio(
    @Query('url') url: string | undefined,
    @Req() req: Request,
    @Res() res: Response,
  ): Promise<void> {
    if (!url) {
      res.status(400).json({ error: 'Missing url' });
      return;
    }

    const targetUrl = decodeURIComponent(url);
    if (!targetUrl.startsWith('http')) {
      res.status(400).json({ error: 'Invalid URL' });
      return;
    }

    // SSRF guard: only allow http/https
    const protocol = new URL(targetUrl).protocol;
    if (!['http:', 'https:'].includes(protocol)) {
      res.status(400).json({ error: 'Only HTTP/HTTPS URLs allowed' });
      return;
    }

    const rangeHeader = req.headers.range;

    try {
      const fetchHeaders: Record<string, string> = {
        'User-Agent': 'Mozilla/5.0 (NishaTunez/1.0)',
      };
      if (rangeHeader) {
        fetchHeaders['Range'] = rangeHeader as string;
      }

      const upstream = await fetch(targetUrl, {
        headers: fetchHeaders,
        signal: AbortSignal.timeout(30000),
      });

      if (!upstream.ok) {
        res.status(upstream.status).send(`Upstream error: ${upstream.status}`);
        return;
      }

      const contentType = upstream.headers.get('content-type') || 'audio/mpeg';
      const contentLength = upstream.headers.get('content-length');
      const acceptRanges = upstream.headers.get('accept-ranges');

      res.status(upstream.status);
      res.set('Content-Type', contentType);
      res.set('Access-Control-Allow-Origin', '*');
      res.set('Cache-Control', 'no-cache');

      if (contentLength) {
        res.set('Content-Length', contentLength);
      }
      if (acceptRanges) {
        res.set('Accept-Ranges', acceptRanges);
      }
      const contentRange = upstream.headers.get('content-range');
      if (contentRange) {
        res.set('Content-Range', contentRange);
      }

      // Pipe the upstream body directly — streaming, low memory.
      // Convert web ReadableStream to Node.js pipeline-compatible format.
      const { pipeline } = await import('stream/promises');
      const reader = (upstream.body as ReadableStream).getReader();
      const nodeStream = new (require('stream').Readable)({
        read() {},
      });
      const pump = async () => {
        try {
          while (true) {
            const { done, value } = await reader.read();
            if (done) {
              nodeStream.push(null);
              break;
            }
            nodeStream.push(value);
          }
        } catch (err) {
          nodeStream.destroy(err as Error);
        }
      };
      pump();
      pipeline(nodeStream, res as any).catch(() => undefined);
      res.on('close', () => {
        reader.cancel?.().catch(() => undefined);
        nodeStream.destroy();
      });
    } catch (err: any) {
      console.warn('[AudioProxy] Proxy failed for', targetUrl, ':', err.message);
      if (!res.headersSent) {
        res.status(502).json({ error: 'Audio proxy failed', detail: err.message });
      }
    }
  }

}
