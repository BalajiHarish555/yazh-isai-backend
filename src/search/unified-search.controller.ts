import { Controller, Get, Query } from '@nestjs/common';
import { ApiTags, ApiOperation } from '@nestjs/swagger';
import { UnifiedSearchService } from './unified-search.service';

@ApiTags('search')
@Controller('search')
export class UnifiedSearchController {
  constructor(private readonly unifiedSearchService: UnifiedSearchService) {}

  @Get()
  @ApiOperation({ summary: 'Unified search across Nisha Tunez, Spotify, YouTube, and Podcasts' })
  async search(@Query('q') q: string, @Query('limit') limit?: string) {
    const numLimit = limit ? parseInt(limit, 10) : 15;
    return this.unifiedSearchService.search(q, { limit: numLimit });
  }

  @Get('category')
  @ApiOperation({ summary: 'Search within a specific category' })
  async searchCategory(
    @Query('q') q: string,
    @Query('type') type: string,
    @Query('category') category: string,
    @Query('filter') filter: string,
    @Query('tab') tab: string,
    @Query('limit') limit?: string,
  ) {
    const targetType = type || category || filter || tab || 'songs';
    const numLimit = limit ? parseInt(limit, 10) : 20;
    const results = await this.unifiedSearchService.searchByCategory(q, targetType, { limit: numLimit });
    return { results };
  }
}
