import { Injectable, Logger, OnModuleInit } from '@nestjs/common';
import fetch from 'node-fetch';
import * as crypto from 'crypto';
import * as fs from 'fs';
import * as path from 'path';
import { CacheService } from '../common/cache.service';

export interface TidalFlacDetails {
  streamUrl: string;
  trackId: string;
  proxyUrl: string;
  bitrate: number;
  codec: string;
  mimeType: string;
  qualityLabel: string;
  quality: 'high' | 'medium' | 'low';
  isLossless: boolean;
  source: string;
  title: string;
  artists: string;
  isEncrypted: boolean;
  fileSize: number;
  duration: number;
  isrc?: string;
}

const TIDAL_AUTH_BASE = 'https://auth.tidal.com/v1';
const TIDAL_API_BASE = 'https://api.tidal.com/v1';
const TIDAL_USER_AGENT = 'TIDAL_ANDROID/1039 okhttp/3.14.9';
const LOGIN_SCOPE = 'r_usr w_usr';
const TOKEN_FILE = '.tidal-tokens.json';
const REDIRECT_URI = 'https://listen.tidal.com/login/auth';

interface StoredTokens {
  accessToken: string;
  refreshToken: string;
  expiresAt: number;
  userId?: string;
  countryCode?: string;
}

interface DeviceAuthResponse {
  deviceCode: string;
  userCode: string;
  verificationUri: string;
  verificationUriComplete: string;
  expiresIn: number;
  interval: number;
}

@Injectable()
export class TidalService implements OnModuleInit {
  private readonly logger = new Logger(TidalService.name);

  private clientToken: string | null = null;
  private clientTokenExpiry = 0;
  private userTokens: StoredTokens | null = null;
  private pkceState: { codeVerifier: string; state: string } | null = null;
  private warnedMetadataOnly = false;
  private wafFailCount = 0;
  private wafOpenUntil = 0;

  constructor(private cacheService: CacheService) {}

  onModuleInit() {
    this.loadUserTokens();
  }

  isEnabled(): boolean {
    return true;
  }

  /** Circuit breaker: skip Tidal while the WAF block is active. */
  private wafBlocked(): boolean {
    return Date.now() < this.wafOpenUntil;
  }

  private noteWafFailure(status: number): void {
    if (status !== 403 && status !== 429) return;
    this.wafFailCount++;
    if (this.wafFailCount >= 2) {
      const backoffMs = Math.min(5 * 60 * 1000, 60 * 1000 * 2 ** (this.wafFailCount - 2));
      this.wafOpenUntil = Date.now() + backoffMs;
      this.logger.warn(
        `Tidal WAF blocked (403/429) — skipping Tidal for ${Math.round(backoffMs / 60000)}min (fail #${this.wafFailCount})`,
      );
    }
  }

  private noteWafSuccess(): void {
    this.wafFailCount = 0;
    this.wafOpenUntil = 0;
  }

  async status(): Promise<{ enabled: boolean; loggedIn: boolean; playbackReady: boolean }> {
    const loggedIn = (await this.resolveUserToken()) !== null;
    return { enabled: this.isEnabled(), loggedIn, playbackReady: this.isEnabled() && loggedIn };
  }

  private get clientId(): string {
    return (process.env.TIDAL_CLIENT_ID || 'CzET4vdadNUFQ5JU').trim();
  }

  private get clientSecret(): string {
    return (process.env.TIDAL_CLIENT_SECRET || 'Z7w2zJH3r8qtRvZVcGgZ7w2zJH3r8qtRvZVcGg').trim();
  }

  private tokenFilePath(): string {
    return path.join(process.cwd(), TOKEN_FILE);
  }

  private loadUserTokens(): void {
    try {
      const raw = fs.readFileSync(this.tokenFilePath(), 'utf8');
      const data = JSON.parse(raw) as Partial<StoredTokens>;
      if (data.accessToken && data.refreshToken && data.expiresAt) {
        this.userTokens = data as StoredTokens;
        this.logger.log('Tidal user session restored from disk');
      }
    } catch {
      // No saved session
    }
  }

  private saveUserTokens(): void {
    if (!this.userTokens) return;
    try {
      fs.writeFileSync(this.tokenFilePath(), JSON.stringify(this.userTokens), { mode: 0o600 });
    } catch (err: any) {
      this.logger.warn(`Could not persist Tidal session: ${err?.message || err}`);
    }
  }

  // ------------------------------------------ PKCE OAuth2 login (web flow)

  /**
   * Generate a PKCE auth URL for the user to open in a browser.
   * Returns { loginUrl, state } — the frontend opens `loginUrl` and on redirect
   * calls GET /tidal/callback?code=<auth_code>&state=<state>.
   */
  async startLogin(): Promise<{ loginUrl: string; state: string }> {
    if (!this.clientId) throw new Error('TIDAL_CLIENT_ID is not configured');

    const codeVerifier = crypto.randomBytes(64).toString('base64url');
    const codeChallenge = crypto
      .createHash('sha256')
      .update(codeVerifier)
      .digest('base64url');
    const state = crypto.randomBytes(16).toString('hex');

    this.pkceState = { codeVerifier, state };

    const params = new URLSearchParams({
      appMode: 'web',
      client_id: this.clientId,
      code_challenge: codeChallenge,
      code_challenge_method: 'S256',
      lang: 'en',
      redirect_uri: REDIRECT_URI,
      response_type: 'code',
      restrictSignup: 'true',
      scope: LOGIN_SCOPE,
      autoredirect: 'true',
    });

    return {
      loginUrl: `https://listen.tidal.com/login/auth?${params.toString()}`,
      state,
    };
  }

  /**
   * Exchange an authorization code for access + refresh tokens.
   * Called by the frontend after the user approves at Tidal and is redirected
   * back with ?code=...&state=....
   */
  async exchangeAuthCode(authCode: string, state: string): Promise<{ ok: boolean; error?: string; loggedIn?: boolean }> {
    if (!this.pkceState || this.pkceState.state !== state) {
      return { ok: false, error: 'Invalid or expired PKCE state' };
    }
    if (!this.clientId) throw new Error('TIDAL_CLIENT_ID is not configured');

    const { codeVerifier } = this.pkceState;
    this.pkceState = null;

    try {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), 15000);
      const res = await fetch(`${TIDAL_AUTH_BASE}/oauth2/token`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
        body: new URLSearchParams({
          client_id: this.clientId,
          code: authCode,
          code_verifier: codeVerifier,
          grant_type: 'authorization_code',
          redirect_uri: REDIRECT_URI,
          scope: LOGIN_SCOPE,
        }).toString(),
        signal: controller.signal,
      });
      clearTimeout(timer);

      if (!res.ok) {
        const body = await res.text().catch(() => '');
        return { ok: false, error: `Token exchange failed: ${res.status} ${body.slice(0, 300)}` };
      }

      const data = (await res.json()) as any;
      if (!data?.access_token) {
        return { ok: false, error: 'Token response missing access_token' };
      }

      this.userTokens = {
        accessToken: data.access_token as string,
        refreshToken: (data.refresh_token as string) || '',
        expiresAt: Date.now() + (Number(data.expires_in) || 86400) * 1000,
      };
      this.saveUserTokens();

      // Fetch user identity (userId, countryCode) so track playback URLs resolve correctly.
      await this.fetchUserIdentity();
      this.logger.log('Tidal PKCE login complete — HiRes FLAC unlocked');
      return { ok: true, loggedIn: true };
    } catch (err: any) {
      return { ok: false, error: err?.message || String(err) };
    }
  }

  /**
   * Poll the token endpoint until the user approves the device code.
   * Returns tokens when approved, or null while still pending.
   */
  async pollLogin(): Promise<{ ok: boolean; error?: string; loggedIn?: boolean }> {
    if (!this.pkceState) {
      return { ok: false, error: 'No login in progress — call GET /tidal/login first' };
    }
    // PKCE login is synchronous via callback — polling is unused but kept
    // for backward compatibility with existing callers.
    return { ok: true, loggedIn: false };
  }

  private async fetchUserIdentity(): Promise<void> {
    const token = this.userTokens?.accessToken;
    if (!token) return;

    try {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), 10000);
      const res = await fetch(`${TIDAL_API_BASE}/sessions`, {
        headers: this.authHeaders(token),
        signal: controller.signal,
      });
      clearTimeout(timer);

      if (res.ok) {
        const data = (await res.json()) as any;
        this.userTokens!.userId = String(data?.userId || '');
        this.userTokens!.countryCode = data?.countryCode || 'US';
        this.saveUserTokens();
      }
    } catch {
      // Non-critical
    }
  }

  logout(): void {
    this.userTokens = null;
    this.pkceState = null;
    try {
      fs.unlinkSync(this.tokenFilePath());
    } catch {
      // Already gone
    }
    this.logger.log('Tidal user session cleared');
  }

  private async refreshUserToken(): Promise<boolean> {
    const t = this.userTokens;
    if (!t?.refreshToken) return false;

    try {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), 15000);
      const res = await fetch(`${TIDAL_AUTH_BASE}/oauth2/token`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
        body: new URLSearchParams({
          refresh_token: t.refreshToken,
          client_id: this.clientId,
          grant_type: 'refresh_token',
        }).toString(),
        signal: controller.signal,
      });
      clearTimeout(timer);

      if (!res.ok) {
        this.logger.debug(`Tidal token refresh failed: ${res.status} — user must re-login via PKCE`);
        return false;
      }

      const data = (await res.json()) as any;
      if (!data?.access_token) return false;

      this.userTokens = {
        accessToken: data.access_token as string,
        refreshToken: (data.refresh_token as string) || t.refreshToken,
        expiresAt: Date.now() + (Number(data.expires_in) || 3600) * 1000,
        userId: t.userId,
        countryCode: t.countryCode,
      };
      this.saveUserTokens();
      return true;
    } catch (err: any) {
      this.logger.debug(`Tidal token refresh failed: ${err?.message || err}`);
      return false;
    }
  }

  private async resolveUserToken(): Promise<string | null> {
    const fromEnv = (
      process.env.TIDAL_USER_TOKEN ||
      process.env.TIDAL_ACCESS_TOKEN ||
      ''
    ).trim();
    if (fromEnv) return fromEnv;

    const t = this.userTokens;
    if (!t) return null;

    if (Date.now() > t.expiresAt - 5 * 60 * 1000) {
      const ok = await this.refreshUserToken();
      if (!ok) return null;
    }
    return this.userTokens?.accessToken || null;
  }

  private authHeaders(token: string): Record<string, string> {
    return {
      Authorization: `Bearer ${token}`,
      'X-Tidal-Token': this.clientId,
      'User-Agent': TIDAL_USER_AGENT,
      Accept: 'application/json',
    };
  }

  // --------------------------------------- client-credentials (metadata only)

  private async getClientToken(): Promise<string | null> {
    if (this.clientToken && Date.now() < this.clientTokenExpiry) return this.clientToken;
    if (!this.clientId || !this.clientSecret) return null;

    try {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), 10000);
      const basic = Buffer.from(`${this.clientId}:${this.clientSecret}`).toString('base64');
      const res = await fetch(`${TIDAL_AUTH_BASE}/oauth2/token`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/x-www-form-urlencoded',
          Authorization: `Basic ${basic}`,
        },
        body: new URLSearchParams({ grant_type: 'client_credentials' }).toString(),
        signal: controller.signal,
      });
      clearTimeout(timer);

      if (!res.ok) {
        this.logger.warn(`Tidal client token request failed: ${res.status}`);
        return null;
      }

      const data = (await res.json()) as any;
      if (!data?.access_token) return null;

      this.clientToken = data.access_token as string;
      const expiresIn = Number(data.expires_in) || 3600;
      this.clientTokenExpiry = Date.now() + expiresIn * 1000 - 5 * 60 * 1000;
      return this.clientToken;
    } catch (err: any) {
      this.logger.warn(`Tidal client token failed: ${err?.message || err}`);
      return null;
    }
  }

  private async searchTrack(title: string, artist: string): Promise<any | null> {
    if (!title) return null;
    if (this.wafBlocked()) return null;
    const token = await this.resolveUserToken() || await this.getClientToken();
    if (!token) return null;

    const query = `${title} ${artist}`.trim();
    const countryCode = this.userTokens?.countryCode || (process.env.TIDAL_COUNTRY_CODE || 'US').trim() || 'US';

    try {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), 10000);
      const res = await fetch(
        `${TIDAL_API_BASE}/search?query=${encodeURIComponent(query)}&include=tracks&limit=10&countryCode=${encodeURIComponent(countryCode)}`,
        {
          headers: this.authHeaders(token),
          signal: controller.signal,
        },
      );
      clearTimeout(timer);

      if (!res.ok) {
        this.noteWafFailure(res.status);
        this.logger.warn(`Tidal search failed: ${res.status} ${res.statusText}`);
        return null;
      }
      this.noteWafSuccess();

      const data = (await res.json()) as any;
      const tracks: any[] = data?.tracks?.items || [];

      if (!Array.isArray(tracks) || tracks.length === 0) return null;

      const norm = (s: string) => (s || '').toLowerCase().replace(/[^a-z0-9 ]/g, '');
      const want = norm(title);
      const pickTitle = (t: any) => t?.title || '';
      const best =
        tracks.find((t: any) => {
          const tt = norm(pickTitle(t));
          return tt && (tt.includes(want) || want.includes(tt));
        }) || tracks[0];

      return {
        id: String(best?.id || ''),
        title: best?.title || title,
        artist: best?.artists?.[0]?.name || artist,
        duration: best?.duration || 0,
        isrc: best?.isrc || undefined,
      };
    } catch (err: any) {
      this.logger.warn(`Tidal search failed: ${err?.message || err}`);
      return null;
    }
  }

  async getBestFlacStream(title: string, artist: string): Promise<TidalFlacDetails | null> {
    if (!this.isEnabled()) return null;
    if (!title) return null;
    if (this.wafBlocked()) return null;

    // 1. Try External HiFi-API Proxy first (Best for Hi-Res & DRM)
    const proxyUrl = process.env.TIDAL_PROXY_URL;
    if (proxyUrl) {
      const proxyResult = await this.resolveViaProxy(title, artist, proxyUrl);
      if (proxyResult) return proxyResult;
    }

    // 2. Fallback to Internal Tidal Logic (PKCE/Client)
    const userToken = await this.resolveUserToken();
    if (!userToken) {
      if (!this.warnedMetadataOnly) {
        this.warnedMetadataOnly = true;
        this.logger.log('Tidal needs a user login — open GET /tidal/login, approve at link.tidal.com, then GET /tidal/poll');
      }
      return null;
    }

    const track = await this.searchTrack(title, artist);
    if (!track?.id) {
      this.logger.log(`Tidal: no match for "${title}" by "${artist}"`);
      return null;
    }

    const countryCode = this.userTokens?.countryCode || 'US';
    const qualityTiers = ['HI_RES_LOSSLESS', 'HI_RES', 'LOSSLESS'];

    for (const audioQuality of qualityTiers) {
      try {
        const controller = new AbortController();
        const timer = setTimeout(() => controller.abort(), 12000);
        const params = new URLSearchParams({
          audioquality: audioQuality,
          playbackmode: 'STREAM',
          assetpresentation: 'FULL',
          prefetch: 'false',
          countryCode,
          limit: '9999',
        });
        const res = await fetch(
          `${TIDAL_API_BASE}/tracks/${encodeURIComponent(track.id)}/playbackinfopostpaywall?${params.toString()}`,
          {
            headers: this.authHeaders(userToken),
            signal: controller.signal,
          },
        );
        clearTimeout(timer);

        if (!res.ok) {
          this.noteWafFailure(res.status);
          this.logger.warn(`Tidal playback failed for ${audioQuality}: ${res.status}`);
          continue;
        }
        this.noteWafSuccess();

        const data = (await res.json()) as any;
        const manifestB64 = data?.manifest;
        if (!manifestB64) {
          this.logger.log(`Tidal: no manifest for track ${track.id} with ${audioQuality}`);
          continue;
        }

        let manifest: any = null;
        try {
          manifest = JSON.parse(Buffer.from(manifestB64, 'base64').toString('utf-8'));
        } catch {
          this.logger.warn('Tidal manifest was not valid JSON');
          continue;
        }

        // Check for DASH DRM (unplayable without decryption)
        if (manifest?.manifestMimeType === 'application/dash+xml') {
          this.logger.log(`Tidal: DASH DRM stream for track ${track.id} with ${audioQuality}, skipping`);
          continue;
        }

        const url: string | undefined = manifest?.urls?.[0];
        if (!url) {
          this.logger.log(`Tidal: no stream URL for track ${track.id} with ${audioQuality}`);
          continue;
        }

        const isEncrypted = manifest?.encryptionType && manifest.encryptionType !== 'NONE';
        if (isEncrypted) {
          this.logger.log(`Tidal: encrypted stream for track ${track.id} with ${audioQuality}`);
          continue;
        }

        let bitrate = 1411;
        let qualityLabel = 'FLAC 16-bit/44.1kHz (Lossless)';

        if (audioQuality === 'HI_RES_LOSSLESS' || audioQuality === 'HI_RES') {
          bitrate = 2304;
          qualityLabel = 'FLAC 24-bit/96kHz (Hi-Res Lossless)';
        }

        return {
          streamUrl: url,
          trackId: track.id,
          proxyUrl: url,
          bitrate,
          codec: 'FLAC',
          mimeType: 'audio/flac',
          qualityLabel,
          quality: 'high',
          isLossless: true,
          source: `Tidal ${audioQuality}`,
          title: track.title,
          artists: track.artist,
          isEncrypted: false,
          fileSize: 0,
          duration: Number(track.duration) || 0,
          isrc: track.isrc,
        };
      } catch (err: any) {
        this.logger.warn(`Tidal playback failed for ${audioQuality}: ${err?.message || err}`);
        continue;
      }
    }

    this.logger.warn(`Tidal: all quality tiers failed for track ${track.id}`);
    return null;
  }

  /**
   * Resolve lossless stream using an external HiFi-API (e.g. hifi-rust).
   * This is preferred when available because it handles complex Tidal DRM
   * and Widevine proxies that the standard web player cannot.
   */
  private async resolveViaProxy(title: string, artist: string, baseUrl: string): Promise<TidalFlacDetails | null> {
    try {
      const query = encodeURIComponent(`${title} ${artist}`.trim());
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), 15000);

      // Search endpoint: GET /search/?s=<query>&limit=N
      const res = await fetch(`${baseUrl}/search/?s=${query}&limit=5`, {
        headers: { Accept: 'application/json' },
        signal: controller.signal,
      });
      clearTimeout(timer);

      if (!res.ok) return null;
      const data = await res.json() as any;
      const items: any[] = data?.data?.items || data?.items || [];

      if (!items.length) return null;

      const qualityTiers: Array<'HI_RES_LOSSLESS' | 'LOSSLESS'> = ['HI_RES_LOSSLESS', 'LOSSLESS'];

      // Try each result in order; for each, try both quality tiers.
      for (const best of items.slice(0, 3)) {
        const trackId = String(best.id);
        const trackTitle = best.title || title;
        const trackArtist = best.artists?.[0]?.name || best.artist?.name || artist;

        for (const quality of qualityTiers) {
          try {
            const pRes = await fetch(`${baseUrl}/track/?id=${encodeURIComponent(trackId)}&quality=${quality}`, {
              headers: { Accept: 'application/json' },
              signal: controller.signal,
            });
            if (!pRes.ok) continue;
            const pData = await pRes.json() as any;

            // The manifest may be nested differently depending on API version
            const manifestB64 = pData?.data?.manifest || pData?.manifest;
            if (!manifestB64) continue;

            let manifest: any = null;
            try {
              manifest = JSON.parse(Buffer.from(manifestB64, 'base64').toString('utf-8'));
            } catch {
              continue;
            }

            const url: string | undefined = manifest?.urls?.[0];
            if (!url) continue;

            const sampleRate = Number(manifest?.sampleRate);
            const bitDepth = Number(manifest?.bitDepth);
            const bandwidth = Number(manifest?.bandwidth || manifest?.audioQuality === 'HI_RES_LOSSLESS');

            let bitrate = 1411;
            let qualityLabel = 'FLAC 16-bit/44.1kHz (Lossless)';
            if (quality === 'HI_RES_LOSSLESS' || sampleRate >= 96000 || bitDepth >= 24 || bandwidth) {
              bitrate = 2304;
              qualityLabel = 'FLAC 24-bit/96kHz (Hi-Res Lossless)';
            }

            return {
              streamUrl: url,
              trackId,
              proxyUrl: url,
              bitrate,
              codec: 'FLAC',
              mimeType: 'audio/flac',
              qualityLabel,
              quality: 'high',
              isLossless: true,
              source: `Tidal (HiFi Proxy)`,
              title: trackTitle,
              artists: trackArtist,
              isEncrypted: false,
              fileSize: 0,
              duration: Number(best.duration) || 0,
              isrc: best.isrc,
            };
          } catch {
            continue;
          }
        }
      }
      return null;
    } catch (err: any) {
      this.logger.debug(`Tidal proxy resolution failed: ${err?.message || err}`);
      return null;
    }
  }
}
