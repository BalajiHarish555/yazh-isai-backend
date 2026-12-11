import { Controller, Post, Get, Patch, Delete, Body, Param, UseGuards, Req, Query } from '@nestjs/common';
import { RoomsService } from './rooms.service';
import { VoiceService } from './voice.service';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';
import { Request } from 'express';

function getUserId(req: Request): string {
  const user: any = (req as any).user;
  return user?.userId || user?.sub || user?.id || '';
}

@Controller('rooms')
export class RoomsController {
  constructor(
    private readonly roomsService: RoomsService,
    private readonly voiceService: VoiceService,
  ) {}

  @UseGuards(JwtAuthGuard)
  @Post()
  async create(@Req() req: Request, @Body() body: { name: string; description?: string; coverImage?: string; visibility?: string; maxMembers?: number; queueMode?: string }) {
    const userId = getUserId(req);
    return this.roomsService.createRoom(userId, body);
  }

  @Get('public')
  async getPublic() {
    return this.roomsService.getPublicRooms();
  }

  @UseGuards(JwtAuthGuard)
  @Post(':roomId/join')
  async join(@Req() req: Request, @Param('roomId') roomId: string) {
    const userId = getUserId(req);
    return this.roomsService.joinRoom(userId, roomId);
  }

  @UseGuards(JwtAuthGuard)
  @Delete(':roomId/leave')
  async leave(@Req() req: Request, @Param('roomId') roomId: string) {
    const userId = getUserId(req);
    return this.roomsService.leaveRoom(userId, roomId);
  }

  @UseGuards(JwtAuthGuard)
  @Get(':roomId')
  async getDetails(@Req() req: Request, @Param('roomId') roomId: string) {
    const userId = getUserId(req);
    return this.roomsService.getRoomDetails(roomId, userId);
  }

  @UseGuards(JwtAuthGuard)
  @Get(':roomId/playback')
  async getPlayback(@Req() req: Request, @Param('roomId') roomId: string) {
    const userId = getUserId(req);
    return this.roomsService.getPlaybackState(roomId, userId);
  }

  @UseGuards(JwtAuthGuard)
  @Post(':roomId/playback')
  async controlPlayback(@Req() req: Request, @Param('roomId') roomId: string, @Body() body: { action: string; position?: number; trackId?: string }) {
    const userId = getUserId(req);
    return this.roomsService.controlPlayback(userId, roomId, body.action, body);
  }

  @UseGuards(JwtAuthGuard)
  @Post(':roomId/queue')
  async addToQueue(@Req() req: Request, @Param('roomId') roomId: string, @Body() body: { trackId: string }) {
    const userId = getUserId(req);
    return this.roomsService.addTrackToQueue(userId, roomId, body.trackId);
  }

  @UseGuards(JwtAuthGuard)
  @Get(':roomId/queue')
  async getQueue(@Req() req: Request, @Param('roomId') roomId: string) {
    const userId = getUserId(req);
    return this.roomsService.getQueue(roomId, userId);
  }

  @UseGuards(JwtAuthGuard)
  @Post(':roomId/queue/vote')
  async voteTrack(@Req() req: Request, @Param('roomId') roomId: string, @Body() body: { queueItemId: string; voteValue: number }) {
    const userId = getUserId(req);
    return this.roomsService.voteTrack(userId, roomId, body.queueItemId, body.voteValue);
  }

  @UseGuards(JwtAuthGuard)
  @Post(':roomId/messages')
  async sendMessage(@Req() req: Request, @Param('roomId') roomId: string, @Body() body: { content: string; messageType?: string; metadata?: string }) {
    const userId = getUserId(req);
    return this.roomsService.sendMessage(userId, roomId, body);
  }

  @UseGuards(JwtAuthGuard)
  @Get(':roomId/messages')
  async getMessages(@Req() req: Request, @Param('roomId') roomId: string, @Query('limit') limit?: number, @Query('offset') offset?: number) {
    const userId = getUserId(req);
    return this.roomsService.getMessages(roomId, userId, limit ? Number(limit) : 50, offset ? Number(offset) : 0);
  }

  @UseGuards(JwtAuthGuard)
  @Post(':roomId/invitations')
  async createInvitation(@Req() req: Request, @Param('roomId') roomId: string) {
    const userId = getUserId(req);
    return this.roomsService.createInvitation(userId, roomId);
  }

  @UseGuards(JwtAuthGuard)
  @Post('invitations/:token/accept')
  async acceptInvitation(@Req() req: Request, @Param('token') token: string) {
    const userId = getUserId(req);
    return this.roomsService.acceptInvitation(userId, token);
  }

  @UseGuards(JwtAuthGuard)
  @Post(':roomId/moderation')
  async moderate(@Req() req: Request, @Param('roomId') roomId: string, @Body() body: { targetUserId: string; actionType: 'MUTE' | 'REMOVE' | 'BAN'; reason?: string }) {
    const userId = getUserId(req);
    return this.roomsService.moderateAction(userId, roomId, body.targetUserId, body.actionType, body.reason);
  }

  @UseGuards(JwtAuthGuard)
  @Post(':roomId/voice/token')
  async getVoiceToken(@Req() req: Request, @Param('roomId') roomId: string) {
    const userId = getUserId(req);
    return this.voiceService.generateToken(userId, roomId);
  }

  @UseGuards(JwtAuthGuard)
  @Post(':roomId/export-queue')
  async exportQueue(@Req() req: Request, @Param('roomId') roomId: string) {
    const userId = getUserId(req);
    return this.roomsService.exportQueueToPlaylist(userId, roomId);
  }

  @UseGuards(JwtAuthGuard)
  @Post(':roomId/reactions')
  async sendReaction(@Req() req: Request, @Param('roomId') roomId: string, @Body() body: { reactionType: string }) {
    const userId = getUserId(req);
    return this.roomsService.sendReaction(userId, roomId, body.reactionType);
  }
}
