import { Controller, Get } from '@nestjs/common';
import { ApiOkResponse, ApiOperation, ApiTags } from '@nestjs/swagger';
import { HealthService } from './health.service';
import { Public } from '../auth/decorators';

@ApiTags('health')
@Controller('health')
export class HealthController {
  constructor(private readonly healthService: HealthService) {}
  @Get()
  @Public()
  @ApiOperation({ summary: 'Check API availability' })
  @ApiOkResponse({
    schema: {
      example: { status: 'ok', service: 'service-desk-api', timestamp: '2026-12-24T00:00:00.000Z' },
    },
  })
  getHealth() {
    return this.healthService.getStatus();
  }
}
