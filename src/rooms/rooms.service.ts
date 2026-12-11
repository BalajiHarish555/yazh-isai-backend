import { Injectable, ForbiddenException, NotFoundException, BadRequestException, Inject } from '@nestjs/common';
import { PrismaClient } from '@prisma/client';
import { randomBytes, createHmac } from 'crypto';
import { getJwtSecret } from '../auth/jwt-secret.util';

@Injectable()
export class RoomsService {
  constructor(@Inject('PrismaClient') private prisma: PrismaClient) {}

  async createRoom(userId: string, data: { name: string; description?: string; coverImage?: string; visibility?: string; maxMembers?: number; queueMode?: string }) {
    if (!userId) {
      throw new BadRequestException('Authentication required to create a room');
    }
    const userExists = await this.prisma.user.findUnique({ where: { id: userId } });
    if (!userExists) {
      throw new BadRequestException('User account not found in database');
    }

    const name = typeof data?.name === 'string' ? data.name.trim().slice(0, 100) : '';
    if (!name) throw new BadRequestException('Room name is required');
    const maxMembers = Math.min(Math.max(data.maxMembers || 50, 2), 100);

    const room = await this.prisma.room.create({
      data: {
        name,
        description: data.description?.slice(0, 500),
        coverImage: data.coverImage,
        visibility: data.visibility === 'PRIVATE' ? 'PRIVATE' : 'PUBLIC',
        maxMembers,
        hostUserId: userId,
        queueMode: data.queueMode || 'FIFO',
      },
    });

    await this.prisma.roomMember.create({
      data: {
        roomId: room.id,
        userId: userId,
        role: 'HOST',
        status: 'ACTIVE',
      },
    });

    await this.prisma.roomPlaybackState.create({
      data: {
        roomId: room.id,
        playbackStatus: 'PAUSED',
        positionAtAnchor: 0,
        playbackVersion: 1,
      },
    });

    return room;
  }

  async getPublicRooms() {
    const rooms = await this.prisma.room.findMany({
      where: { visibility: 'PUBLIC', status: 'ACTIVE' },
      include: {
        _count: { select: { members: true } },
        playbackState: true,
      },
      orderBy: { createdAt: 'desc' },
      take: 50,
    });
    return rooms;
  }

  async joinRoom(userId: string, roomId: string) {
    const room = await this.prisma.room.findUnique({
      where: { id: roomId },
      include: { members: true },
    });

    if (!room) throw new NotFoundException('Room not found');
    if (room.status === 'CLOSED') throw new ForbiddenException('Room is closed');

    const existingMember = room.members.find((m: any) => m.userId === userId);
    if (existingMember) {
      if (existingMember.status === 'BANNED') throw new ForbiddenException('You are banned from this room');
      return this.prisma.roomMember.update({
        where: { roomId_userId: { roomId, userId } },
        data: { status: 'ACTIVE', lastSeenAt: new Date() },
      });
    }

    if (room.members.filter((m: any) => m.status === 'ACTIVE').length >= room.maxMembers) {
      throw new ForbiddenException(`Room capacity reached (${room.maxMembers} members max)`);
    }

    return this.prisma.roomMember.create({
      data: {
        roomId,
        userId,
        role: 'MEMBER',
        status: 'ACTIVE',
      },
    });
  }

  async leaveRoom(userId: string, roomId: string) {
    const membership = await this.prisma.roomMember.findUnique({
      where: { roomId_userId: { roomId, userId } },
    });
    if (!membership) return { success: true };

    if (membership.role === 'HOST') {
      const otherMembers = await this.prisma.roomMember.findMany({
        where: { roomId, userId: { not: userId }, status: 'ACTIVE' },
        orderBy: { joinedAt: 'asc' },
      });

      if (otherMembers.length === 0) {
        await this.prisma.room.update({
          where: { id: roomId },
          data: { status: 'CLOSED' },
        });
      } else {
        const newHost = otherMembers[0];
        await this.prisma.roomMember.update({
          where: { roomId_userId: { roomId, userId: newHost.userId } },
          data: { role: 'HOST' },
        });
        await this.prisma.room.update({
          where: { id: roomId },
          data: { hostUserId: newHost.userId },
        });
      }
    }

    await this.prisma.roomMember.delete({
      where: { roomId_userId: { roomId, userId } },
    });
    return { success: true };
  }

  async getRoomDetails(roomId: string, userId: string) {
    const room = await this.prisma.room.findUnique({
      where: { id: roomId },
      include: {
        members: true,
        playbackState: true,
      },
    });

    if (!room) throw new NotFoundException('Room not found');

    const membership = room.members.find((m: any) => m.userId === userId);
    if (room.visibility === 'PRIVATE' && !membership) {
      throw new ForbiddenException('Private room requires membership or invitation');
    }

    // Enrich members with profile
    const enrichedMembers = await Promise.all(room.members.map(async (m: any) => {
      const profile = await this.prisma.profile.findUnique({ where: { userId: m.userId } });
      return { ...m, user: { profile: { displayName: profile?.displayName || 'User', avatarUrl: profile?.avatarUrl } } };
    }));

    return { room: { ...room, members: enrichedMembers }, membership };
  }

  async getPlaybackState(roomId: string, userId: string) {
    const room = await this.prisma.room.findUnique({
      where: { id: roomId },
      include: { playbackState: true, members: true },
    });

    if (!room) throw new NotFoundException('Room not found');
    const membership = room.members.find((m: any) => m.userId === userId);
    if (room.visibility === 'PRIVATE' && !membership) {
      throw new ForbiddenException('Private room requires membership');
    }

    return room.playbackState;
  }

  async controlPlayback(userId: string, roomId: string, action: string, payload?: any) {
    const room = await this.prisma.room.findUnique({
      where: { id: roomId },
      include: { members: true, playbackState: true },
    });

    if (!room) throw new NotFoundException('Room not found');
    const membership = room.members.find((m: any) => m.userId === userId);
    if (!membership || (membership.role !== 'HOST' && membership.role !== 'MODERATOR')) {
      throw new ForbiddenException('Only host or moderators can control playback');
    }

    const currentVersion = room.playbackState?.playbackVersion || 1;
    const newState = await this.prisma.roomPlaybackState.update({
      where: { roomId },
      data: {
        playbackStatus: action === 'play' ? 'PLAYING' : action === 'pause' ? 'PAUSED' : room.playbackState?.playbackStatus || 'PAUSED',
        positionAtAnchor: payload?.position ?? room.playbackState?.positionAtAnchor ?? 0,
        currentTrackId: payload?.trackId ?? room.playbackState?.currentTrackId,
        serverAnchorTimestamp: new Date(),
        playbackVersion: currentVersion + 1,
      },
    });

    return newState;
  }

  async addTrackToQueue(userId: string, roomId: string, trackId: string) {
    const room = await this.prisma.room.findUnique({
      where: { id: roomId },
      include: { members: true },
    });
    if (!room) throw new NotFoundException('Room not found');
    const membership = room.members.find((m: any) => m.userId === userId);
    if (!membership) throw new ForbiddenException('Must be a room member to add tracks');

    const queue = await this.prisma.roomQueueItem.findMany({
      where: { roomId, status: 'PENDING' },
    });

    return this.prisma.roomQueueItem.create({
      data: {
        roomId,
        trackId,
        requestedBy: userId,
        position: queue.length,
        status: 'PENDING',
      },
    });
  }

  async getQueue(roomId: string, userId: string) {
    const room = await this.prisma.room.findUnique({
      where: { id: roomId },
      include: { members: true },
    });
    if (!room) throw new NotFoundException('Room not found');
    const membership = room.members.find((m: any) => m.userId === userId);
    if (room.visibility === 'PRIVATE' && !membership) {
      throw new ForbiddenException('Private room requires membership');
    }

    const items = await this.prisma.roomQueueItem.findMany({
      where: { roomId, status: 'PENDING' },
      orderBy: { position: 'asc' },
    });

    const itemsWithVotes = await Promise.all(items.map(async (item: any) => {
      const votes = await this.prisma.roomQueueVote.findMany({ where: { queueItemId: item.id } });
      const voteScore = votes.reduce((acc: number, v: any) => acc + v.voteValue, 0);
      const userVote = votes.find((v: any) => v.userId === userId)?.voteValue || 0;
      let track = null;
      try {
        track = await this.prisma.track.findUnique({ where: { id: item.trackId } });
      } catch (e) {}
      return { ...item, voteScore, userVote, track };
    }));

    return itemsWithVotes;
  }

  async voteTrack(userId: string, roomId: string, queueItemId: string, voteValue: number) {
    const val = voteValue > 0 ? 1 : voteValue < 0 ? -1 : 0;
    return this.prisma.roomQueueVote.upsert({
      where: { roomId_queueItemId_userId: { roomId, queueItemId, userId } },
      update: { voteValue: val },
      create: { roomId, queueItemId, userId, voteValue: val },
    });
  }

  async sendMessage(userId: string, roomId: string, data: { content: string; messageType?: string; metadata?: string }) {
    const room = await this.prisma.room.findUnique({
      where: { id: roomId },
      include: { members: true },
    });
    if (!room) throw new NotFoundException('Room not found');
    const membership = room.members.find((m: any) => m.userId === userId);
    if (!membership) throw new ForbiddenException('Must be a member to chat');

    const msg = await this.prisma.roomMessage.create({
      data: {
        roomId,
        userId,
        content: data.content?.slice(0, 1000) || '',
        messageType: data.messageType || 'TEXT',
        metadata: data.metadata,
      },
    });

    const profile = await this.prisma.profile.findUnique({ where: { userId } });
    return {
      ...msg,
      user: { id: userId, profile: { displayName: profile?.displayName || 'User', avatarUrl: profile?.avatarUrl } },
    };
  }

  async getMessages(roomId: string, userId: string, limit: number = 50, offset: number = 0) {
    const room = await this.prisma.room.findUnique({
      where: { id: roomId },
      include: { members: true },
    });
    if (!room) throw new NotFoundException('Room not found');
    const membership = room.members.find((m: any) => m.userId === userId);
    if (room.visibility === 'PRIVATE' && !membership) {
      throw new ForbiddenException('Private room requires membership');
    }

    const messages = await this.prisma.roomMessage.findMany({
      where: { roomId },
      orderBy: { createdAt: 'desc' },
      take: Number(limit) || 50,
      skip: Number(offset) || 0,
    });

    const enrichedMessages = await Promise.all(messages.map(async (msg: any) => {
      const profile = await this.prisma.profile.findUnique({ where: { userId: msg.userId } });
      return {
        ...msg,
        user: { id: msg.userId, profile: { displayName: profile?.displayName || 'User', avatarUrl: profile?.avatarUrl } },
      };
    }));

    return enrichedMessages.reverse();
  }

  async createInvitation(userId: string, roomId: string) {
    const room = await this.prisma.room.findUnique({
      where: { id: roomId },
      include: { members: true },
    });
    if (!room) throw new NotFoundException('Room not found');
    const membership = room.members.find((m: any) => m.userId === userId);
    if (!membership || (membership.role !== 'HOST' && membership.role !== 'MODERATOR')) {
      throw new ForbiddenException('Only host or moderators can create invitations');
    }

    const token = randomBytes(16).toString('hex');
    const tokenHash = createHmac('sha256', getJwtSecret()).update(token).digest('hex');
    const expiresAt = new Date(Date.now() + 24 * 60 * 60 * 1000);

    await this.prisma.roomInvitation.create({
      data: {
        roomId,
        invitedBy: userId,
        invitationTokenHash: tokenHash,
        expiresAt,
      },
    });

    return { token, expiresAt };
  }

  async acceptInvitation(userId: string, token: string) {
    const tokenHash = createHmac('sha256', getJwtSecret()).update(token).digest('hex');
    const invite = await this.prisma.roomInvitation.findUnique({
      where: { invitationTokenHash: tokenHash },
    });

    if (!invite || invite.revokedAt || invite.expiresAt < new Date()) {
      throw new BadRequestException('Invalid or expired invitation');
    }

    await this.prisma.roomInvitation.update({
      where: { id: invite.id },
      data: { acceptedAt: new Date() },
    });

    return this.joinRoom(userId, invite.roomId);
  }

  async moderateAction(userId: string, roomId: string, targetUserId: string, actionType: 'MUTE' | 'REMOVE' | 'BAN', reason?: string) {
    const room = await this.prisma.room.findUnique({
      where: { id: roomId },
      include: { members: true },
    });
    if (!room) throw new NotFoundException('Room not found');
    const actor = room.members.find((m: any) => m.userId === userId);
    if (!actor || (actor.role !== 'HOST' && actor.role !== 'MODERATOR')) {
      throw new ForbiddenException('Insufficient permissions');
    }

    const target = room.members.find((m: any) => m.userId === targetUserId);
    if (!target) throw new NotFoundException('Target user not found in room');
    if (target.role === 'HOST') throw new ForbiddenException('Cannot moderate the host');

    if (actionType === 'MUTE') {
      await this.prisma.roomMember.update({
        where: { roomId_userId: { roomId, userId: targetUserId } },
        data: { isMuted: true },
      });
    } else if (actionType === 'REMOVE') {
      await this.prisma.roomMember.delete({
        where: { roomId_userId: { roomId, userId: targetUserId } },
      });
    } else if (actionType === 'BAN') {
      await this.prisma.roomMember.update({
        where: { roomId_userId: { roomId, userId: targetUserId } },
        data: { status: 'BANNED' },
      });
    }

    return { success: true };
  }

  async exportQueueToPlaylist(userId: string, roomId: string) {
    const room = await this.prisma.room.findUnique({
      where: { id: roomId },
      include: { members: true },
    });
    if (!room) throw new NotFoundException('Room not found');
    const membership = room.members.find((m: any) => m.userId === userId);
    if (!membership) throw new ForbiddenException('Must be a room member to export queue');

    const queueItems = await this.prisma.roomQueueItem.findMany({
      where: { roomId, status: 'PENDING' },
      orderBy: { position: 'asc' },
    });

    if (queueItems.length === 0) {
      throw new BadRequestException('Room queue is empty');
    }

    const playlist = await this.prisma.playlist.create({
      data: {
        ownerId: userId,
        name: `Room Queue - ${room.name}`,
        description: `Exported from Nisha Tunez Room: ${room.name}`,
      },
    });

    for (let i = 0; i < queueItems.length; i++) {
      await this.prisma.playlistTrack.create({
        data: {
          playlistId: playlist.id,
          trackId: queueItems[i].trackId,
          position: i,
        },
      }).catch(() => {});
    }

    return playlist;
  }

  async sendReaction(userId: string, roomId: string, reactionType: string) {
    const room = await this.prisma.room.findUnique({
      where: { id: roomId },
      include: { members: true },
    });
    if (!room) throw new NotFoundException('Room not found');
    const membership = room.members.find((m: any) => m.userId === userId);
    if (!membership) throw new ForbiddenException('Must be a member to react');

    const msg = await this.prisma.roomMessage.create({
      data: {
        roomId,
        userId,
        content: reactionType,
        messageType: 'REACTION',
      },
    });

    const profile = await this.prisma.profile.findUnique({ where: { userId } });
    return {
      ...msg,
      user: { id: userId, profile: { displayName: profile?.displayName || 'User', avatarUrl: profile?.avatarUrl } },
    };
  }
}
