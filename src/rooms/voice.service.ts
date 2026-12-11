import { Injectable, ForbiddenException, NotFoundException, Inject } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { PrismaClient } from '@prisma/client';

@Injectable()
export class VoiceService {
  constructor(
    @Inject('PrismaClient') private prisma: PrismaClient,
    private configService: ConfigService,
  ) {}

  async generateToken(userId: string, roomId: string) {
    const room = await this.prisma.room.findUnique({
      where: { id: roomId },
      include: { members: true },
    });

    if (!room) throw new NotFoundException('Room not found');

    const membership = room.members.find((m: any) => m.userId === userId);
    if (!membership) throw new ForbiddenException('You must be a member of the room to join voice');

    return {
      token: `mock_token_${userId}_${roomId}`,
      url: this.configService.get('LIVEKIT_URL') || 'wss://livekit.example.com',
    };
  }

  async updateVoiceStatus(userId: string, roomId: string, status: 'JOINED' | 'LEFT') {
    return this.prisma.roomMember.update({
      where: { roomId_userId: { roomId, userId } },
      data: { 
        lastSeenAt: new Date(),
      },
    });
  }
}
