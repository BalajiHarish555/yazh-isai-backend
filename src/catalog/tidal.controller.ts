import { Controller, Get, Post, Query } from '@nestjs/common';
import { Throttle } from '@nestjs/throttler';
import { TidalService } from './tidal.service';

@Controller('tidal')
export class TidalController {
  constructor(private readonly tidalService: TidalService) {}

  @Get('status')
  async status() {
    return this.tidalService.status();
  }

  /**
   * Generate a PKCE auth URL. Frontend opens `loginUrl` in a WebView / browser.
   * After the user approves at Tidal, it redirects back to REDIRECT_URI with ?code=...&state=....
   * The frontend then calls POST /tidal/callback?code=<code>&state=<state>.
   */
  @Throttle({ default: { limit: 10, ttl: 60000 } })
  @Get('login')
  async login() {
    try {
      return await this.tidalService.startLogin();
    } catch (err: any) {
      return { ok: false, error: err?.message || String(err) };
    }
  }

  /**
   * Exchange the authorization code + state for access/refresh tokens.
   * Called after the user approves login at Tidal and is redirected back.
   */
  @Throttle({ default: { limit: 10, ttl: 60000 } })
  @Post('callback')
  async callback(@Query('code') code: string, @Query('state') state: string) {
    if (!code) return { ok: false, error: 'Missing authorization code' };
    if (!state) return { ok: false, error: 'Missing state parameter' };
    return this.tidalService.exchangeAuthCode(code, state);
  }

  /**
   * Poll endpoint kept for backward compat — not used by the new PKCE flow.
   */
  @Throttle({ default: { limit: 30, ttl: 60000 } })
  @Get('poll')
  async poll() {
    try {
      return await this.tidalService.pollLogin();
    } catch (err: any) {
      return { ok: false, error: err?.message || String(err) };
    }
  }

  @Post('logout')
  async logout() {
    this.tidalService.logout();
    return { ok: true };
  }
}
