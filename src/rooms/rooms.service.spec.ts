import { describe, expect, it, beforeAll, afterAll } from 'vitest';
import { PrismaClient } from '@prisma/client';
import { RoomsService } from './rooms.service';

describe('RoomsService (live database)', () => {
  const prisma = new PrismaClient();
  const roomsService = new RoomsService(prisma as any);
  let testUserId = '';
  let testRoomId = '';

  beforeAll(async () => {
    // Create a test user
    const user = await prisma.user.create({
      data: {
        email: `roomtest_${Date.now()}@test.com`,
        username: `roomtest_${Date.now()}`,
        passwordHash: 'dummyhash',
      },
    });
    testUserId = user.id;
    await prisma.profile.create({
      data: {
        userId: testUserId,
        displayName: 'Room Tester',
      },
    });
  });

  afterAll(async () => {
    if (testRoomId) {
      await prisma.roomMessage.deleteMany({ where: { roomId: testRoomId } }).catch(() => {});
      await prisma.roomQueueItem.deleteMany({ where: { roomId: testRoomId } }).catch(() => {});
      await prisma.roomPlaybackState.delete({ where: { roomId: testRoomId } }).catch(() => {});
      await prisma.roomMember.deleteMany({ where: { roomId: testRoomId } }).catch(() => {});
      await prisma.room.delete({ where: { id: testRoomId } }).catch(() => {});
    }
    if (testUserId) {
      await prisma.profile.delete({ where: { userId: testUserId } }).catch(() => {});
      await prisma.user.delete({ where: { id: testUserId } }).catch(() => {});
    }
    await prisma.$disconnect();
  });

  it('successfully creates a room', async () => {
    const room = await roomsService.createRoom(testUserId, {
      name: 'Test Listening Room',
      description: 'Testing room creation',
      visibility: 'PUBLIC',
      maxMembers: 50,
    });

    expect(room).toBeDefined();
    expect(room.id).toBeTruthy();
    expect(room.name).toBe('Test Listening Room');
    expect(room.hostUserId).toBe(testUserId);
    testRoomId = room.id;

    // Verify playback state was created
    const playbackState = await roomsService.getPlaybackState(testRoomId, testUserId);
    expect(playbackState).toBeDefined();
    expect(playbackState?.playbackStatus).toBe('PAUSED');
  });

  it('fetches public rooms', async () => {
    const publicRooms = await roomsService.getPublicRooms();
    expect(Array.isArray(publicRooms)).toBe(true);
    expect(publicRooms.some((r: any) => r.id === testRoomId)).toBe(true);
  });
});
