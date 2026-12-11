import { Controller, Get, Post, Delete, Query, UseGuards, Req, Res, HttpStatus } from '@nestjs/common';
import { ApiTags, ApiOperation } from '@nestjs/swagger';
import { SpotifyService } from './spotify.service';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';

@ApiTags('spotify')
@Controller('integrations/spotify')
export class SpotifyController {
  constructor(private readonly spotifyService: SpotifyService) {}

  @UseGuards(JwtAuthGuard)
  @Get('connect')
  @ApiOperation({ summary: 'Get Spotify OAuth authorization URL' })
  async connect(@Req() req: any) {
    const userId = req.user?.userId;
    return this.spotifyService.getAuthUrl(userId);
  }

  @Get('callback')
  @ApiOperation({ summary: 'Spotify OAuth callback' })
  async callback(@Query('code') code: string, @Query('state') state: string, @Res() res: any) {
    try {
      await this.spotifyService.handleCallback(code, state);
      return res.redirect('/settings?spotify=connected');
    } catch (err: any) {
      return res.redirect('/settings?spotify=error');
    }
  }

  @UseGuards(JwtAuthGuard)
  @Get('status')
  @ApiOperation({ summary: 'Get Spotify connection status' })
  async status(@Req() req: any) {
    return this.spotifyService.getStatus(req.user?.userId);
  }

  @UseGuards(JwtAuthGuard)
  @Post('disconnect')
  @ApiOperation({ summary: 'Disconnect Spotify account' })
  async disconnect(@Req() req: any) {
    return this.spotifyService.disconnect(req.user?.userId);
  }

  @UseGuards(JwtAuthGuard)
  @Get('playlists')
  @ApiOperation({ summary: 'Get connected user Spotify playlists' })
  async playlists(@Req() req: any) {
    const playlists = await this.spotifyService.getUserPlaylists(req.user?.userId);
    return { playlists };
  }
}
