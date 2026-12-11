import { Injectable, UnauthorizedException, ConflictException, BadRequestException } from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import { PrismaClient } from '@prisma/client';
import * as bcrypt from 'bcrypt';
import { createHash, randomUUID } from 'crypto';
import { Inject } from '@nestjs/common';

@Injectable()
export class AuthService {
  constructor(
    @Inject('PrismaClient') private prisma: PrismaClient,
    private jwtService: JwtService,
  ) {}

  private hashToken(token: string): string {
    return createHash('sha256').update(token).digest('hex');
  }

  async register(dto: any) {
    try {
      const email = typeof dto?.email === 'string' ? dto.email.trim() : '';
      const username = typeof dto?.username === 'string' ? dto.username.trim() : '';
      const { password } = dto || {};
      if (!email || !username) {
        throw new BadRequestException('Email and username are required');
      }

      const existingUser = await this.prisma.user.findFirst({
        where: { OR: [{ email }, { username }] },
      });

      if (existingUser) {
        throw new ConflictException('Email or username already exists');
      }

      const passwordHash = await bcrypt.hash(password, 10);

      const user = await this.prisma.user.create({
        data: {
          email,
          username,
          passwordHash,
          profile: {
            create: { displayName: username },
          },
          preferences: {
            create: {
              preferredGenres: JSON.stringify([]),
              preferredArtists: JSON.stringify([]),
              preferredMoods: JSON.stringify([]),
              preferredLanguages: JSON.stringify([]),
            },
          },
        },
      });

      return {
        id: user.id,
        email: user.email,
        username: user.username,
      };
    } catch (err) {
      console.error('Register error details:', err);
      throw err;
    }
  }

  async login(dto: any) {
    try {
      const { email, identifier, password } = dto;
      const loginId = identifier || email;
      if (!loginId || typeof loginId !== 'string') {
        throw new UnauthorizedException('Invalid credentials');
      }
      if (typeof password !== 'string' || !password) {
        throw new UnauthorizedException('Invalid credentials');
      }
      const user = await this.prisma.user.findFirst({
        where: { OR: [{ email: loginId }, { username: loginId }] },
      });

      if (!user || !(await bcrypt.compare(password, user.passwordHash))) {
        throw new UnauthorizedException('Invalid credentials');
      }

      const payload = { sub: user.id, email: user.email, role: user.role };
      const refreshToken = this.jwtService.sign({ sub: user.id, jti: randomUUID() }, { expiresIn: '7d' });

      try {
        await this.prisma.refreshToken.create({
          data: {
            userId: user.id,
            hashedToken: this.hashToken(refreshToken),
            expiresAt: new Date(Date.now() + 7 * 24 * 60 * 60 * 1000),
          },
        });
      } catch (dbErr) {
        console.error('RefreshToken create error:', dbErr);
      }

      return {
        accessToken: this.jwtService.sign(payload),
        refreshToken,
        user: {
          id: user.id,
          email: user.email,
          username: user.username,
          role: user.role,
        },
      };
    } catch (err) {
      console.error('Login error details:', err);
      throw err;
    }
  }

  async refresh(refreshToken: string) {
    if (!refreshToken || typeof refreshToken !== 'string') {
      throw new UnauthorizedException('Refresh token required');
    }

    try {
      return await this.rotateRefreshToken(refreshToken);
    } catch (err: any) {
      if (err instanceof UnauthorizedException) throw err;
      console.error('refresh FAILED:', err?.stack || err);
      throw err;
    }
  }

  private async rotateRefreshToken(refreshToken: string) {
    let payload: any;
    try {
      payload = await this.jwtService.verifyAsync(refreshToken);
    } catch {
      throw new UnauthorizedException('Invalid refresh token');
    }

    if (!payload?.sub || typeof payload.sub !== 'string' || payload.email) {
      throw new UnauthorizedException('Invalid refresh token');
    }

    let user: any = null;
    try {
      user = await this.prisma.user.findUnique({ where: { id: payload.sub } });
    } catch {
      throw new UnauthorizedException('Invalid refresh token');
    }
    if (!user) {
      throw new UnauthorizedException('Invalid refresh token');
    }

    const consumed = await this.prisma.refreshToken.updateMany({
      where: {
        hashedToken: this.hashToken(refreshToken),
        userId: user.id,
        revoked: false,
        expiresAt: { gt: new Date() },
      },
      data: { revoked: true },
    });
    if (consumed.count === 0) {
      throw new UnauthorizedException('Invalid refresh token');
    }

    const newRefreshToken = this.jwtService.sign({ sub: user.id, jti: randomUUID() }, { expiresIn: '7d' });
    const hashedNewToken = this.hashToken(newRefreshToken);

    await this.prisma.refreshToken.create({
      data: {
        userId: user.id,
        hashedToken: hashedNewToken,
        expiresAt: new Date(Date.now() + 7 * 24 * 60 * 60 * 1000),
      },
    });
    
    const newPayload = { sub: user.id, email: user.email, role: user.role };
    return {
      accessToken: this.jwtService.sign(newPayload),
      refreshToken: newRefreshToken,
      user: {
        id: user.id,
        email: user.email,
        username: user.username,
        role: user.role,
      },
    };
  }

  async logout(userId: string, refreshToken?: string) {
    try {
      if (refreshToken && typeof refreshToken === 'string') {
        await this.prisma.refreshToken.updateMany({
          where: { userId, hashedToken: this.hashToken(refreshToken) },
          data: { revoked: true },
        });
      } else {
        await this.prisma.refreshToken.updateMany({
          where: { userId, revoked: false },
          data: { revoked: true },
        });
      }
    } catch {
      // ignore
    }
    return { loggedOut: true };
  }

  async getMe(userId: string) {
    return this.prisma.user.findUnique({
      where: { id: userId },
      select: {
        id: true,
        email: true,
        username: true,
        role: true,
        createdAt: true,
        profile: true,
        preferences: true,
      },
    });
  }
}
