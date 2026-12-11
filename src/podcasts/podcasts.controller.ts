import { Controller, Get, Query } from '@nestjs/common';
import { ApiTags, ApiOperation } from '@nestjs/swagger';
import { PodcastsService } from './podcasts.service';

@ApiTags('podcasts')
@Controller(['podcasts', 'api/podcasts', 'api/v1/podcasts'])
export class PodcastsController {
  constructor(private readonly podcastsService: PodcastsService) {}

  @Get()
  @ApiOperation({ summary: 'Get trending or searched podcasts' })
  async getAll(@Query('q') q: string) {
    if (q) {
      const results = await this.podcastsService.searchPodcasts(q);
      return { results };
    }
    const results = await this.podcastsService.getTrendingPodcasts();
    return { results };
  }

  @Get('search')
  @ApiOperation({ summary: 'Search podcasts' })
  async search(@Query('q') q: string) {
    const results = await this.podcastsService.searchPodcasts(q);
    return { results };
  }

  @Get('trending')
  @ApiOperation({ summary: 'Get trending Tamil podcasts' })
  async trending() {
    const results = await this.podcastsService.getTrendingPodcasts();
    return { results };
  }

  @Get('categories')
  @ApiOperation({ summary: 'Get podcast categories' })
  async categories() {
    const categories = await this.podcastsService.getCategories();
    return { categories };
  }
}
