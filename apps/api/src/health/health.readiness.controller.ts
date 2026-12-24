import { Controller, Get } from '@nestjs/common';
import { ApiOperation, ApiResponse, ApiTags } from '@nestjs/swagger';
import { HealthReadinessService } from './health.readiness.service';

@ApiTags('health')
@Controller('health')
export class HealthReadinessController {
  constructor(private readonly readiness: HealthReadinessService) {}

  @Get('ready')
  @ApiOperation({ summary: 'Check database readiness' })
  @ApiResponse({ status: 200, schema: { example: { status: 'ok', database: 'connected' } } })
  @ApiResponse({ status: 503, description: 'Database is unavailable' })
  getReadiness() {
    return this.readiness.getStatus();
  }
}
