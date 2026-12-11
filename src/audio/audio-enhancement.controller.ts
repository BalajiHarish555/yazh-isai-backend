import { Controller, Get, Param, NotFoundException } from '@nestjs/common';
import { ApiTags, ApiOperation } from '@nestjs/swagger';
import { AudioEnhancementService, AudioProfile } from './audio-enhancement.service';

@ApiTags('audio-enhancement')
@Controller('api/audio-enhancement')
export class AudioEnhancementController {
  constructor(private readonly enhancementService: AudioEnhancementService) {}

  @Get('profiles')
  @ApiOperation({ summary: 'Get all audio enhancement profiles' })
  getProfiles(): AudioProfile[] {
    return this.enhancementService.getProfiles();
  }

  @Get('profiles/:id')
  @ApiOperation({ summary: 'Get specific audio enhancement profile' })
  getProfile(@Param('id') id: string): AudioProfile {
    const profile = this.enhancementService.getProfile(id);
    if (!profile) {
      throw new NotFoundException('Profile not found');
    }
    return profile;
  }

  @Get('active/:id')
  @ApiOperation({ summary: 'Get active settings for a profile' })
  getActiveSettings(@Param('id') id: string) {
    const settings = this.enhancementService.getActiveSettings(id);
    if (!settings) {
      throw new NotFoundException('Profile not found');
    }
    return settings;
  }
}
