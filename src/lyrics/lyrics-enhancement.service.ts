import { Injectable, Logger } from '@nestjs/common';

export interface LrcLine {
  time: number;
  text: string;
}

export interface KaraokeData {
  lines: LrcLine[];
  duration: number;
  isSynced: boolean;
}

export interface LyricsStats {
  totalLines: number;
  totalWords: number;
  uniqueWords: number;
  avgWordsPerLine: number;
  language: string;
  hasTranslation: boolean;
  sectionCount: number;
}

export interface EnhancedLyricsResponse {
  artist: string;
  track: string;
  plainLyrics: string | null;
  syncedLyrics: string | null;
  karaoke: KaraokeData | null;
  stats: LyricsStats | null;
  provider: string;
  found: boolean;
}

@Injectable()
export class LyricsEnhancementService {
  private readonly logger = new Logger(LyricsEnhancementService.name);

  parseLrc(syncedLyrics: string): LrcLine[] {
    if (!syncedLyrics) return [];
    const lines: LrcLine[] = [];
    const regex = /\[(\d{2}):(\d{2})\.(\d{2,3})\](.*)/g;
    let match;
    while ((match = regex.exec(syncedLyrics)) !== null) {
      const minutes = parseInt(match[1], 10);
      const seconds = parseInt(match[2], 10);
      const ms = match[3].length === 2 ? parseInt(match[3], 10) * 10 : parseInt(match[3], 10);
      const text = match[4]?.trim() || '';
      if (text) {
        lines.push({ time: minutes * 60 + seconds + ms / 1000, text });
      }
    }
    return lines.sort((a, b) => a.time - b.time);
  }

  extractKaraokeData(syncedLyrics: string, plainLyrics?: string | null): KaraokeData {
    if (!syncedLyrics) {
      return { lines: [], duration: 0, isSynced: false };
    }
    const lines = this.parseLrc(syncedLyrics);
    const duration = lines.length > 0 ? Math.max(...lines.map((l) => l.time)) + 2 : 0;
    return { lines, duration, isSynced: true };
  }

  detectLanguage(text: string): string {
    if (!text) return 'unknown';
    const lower = text.toLowerCase();
    const tamilChars = /[\u0B80-\u0BFF]/;
    const hindiChars = /[\u0900-\u097F]/;
    const teluguChars = /[\u0C00-\u0C7F]/;
    const kannadaChars = /[\u0C80-\u0CFF]/;
    const malayalamChars = /[\u0D00-\u0D7F]/;
    if (tamilChars.test(text)) return 'ta';
    if (hindiChars.test(text)) return 'hi';
    if (teluguChars.test(text)) return 'te';
    if (kannadaChars.test(text)) return 'kn';
    if (malayalamChars.test(text)) return 'ml';
    if (/^[a-z\s\-,&\.]+$/i.test(text.trim())) return 'en';
    return 'auto';
  }

  computeStats(plainLyrics: string, syncedLyrics: string | null): LyricsStats {
    if (!plainLyrics) {
      return {
        totalLines: 0,
        totalWords: 0,
        uniqueWords: 0,
        avgWordsPerLine: 0,
        language: 'unknown',
        hasTranslation: false,
        sectionCount: 0,
      };
    }
    const lines = plainLyrics.split('\n').filter((l) => l.trim().length > 0);
    const allWords = lines.flatMap((l) =>
      l.trim().toLowerCase().replace(/[^a-z0-9\u0B80-\u0BFF\u0900-\u097F\s\-]/g, ' ').split(/\s+/),
    ).filter(Boolean);
    const uniqueSet = new Set(allWords);
    const sections = plainLyrics.match(/\[[A-Z]+\]/gi) || [];
    return {
      totalLines: lines.length,
      totalWords: allWords.length,
      uniqueWords: uniqueSet.size,
      avgWordsPerLine: lines.length > 0 ? Math.round((allWords.length / lines.length) * 10) / 10 : 0,
      language: this.detectLanguage(plainLyrics),
      hasTranslation: syncedLyrics !== null,
      sectionCount: sections.length,
    };
  }

  async enhanceLyrics(
    artist: string,
    track: string,
    plainLyrics: string | null,
    syncedLyrics: string | null,
    provider: string,
  ): Promise<EnhancedLyricsResponse> {
    const karaoke = syncedLyrics ? this.extractKaraokeData(syncedLyrics) : null;
    const stats = plainLyrics ? this.computeStats(plainLyrics, syncedLyrics) : null;
    return {
      artist,
      track,
      plainLyrics,
      syncedLyrics,
      karaoke,
      stats,
      provider,
      found: !!plainLyrics || !!syncedLyrics,
    };
  }
}
