import { Module } from '@nestjs/common';
import { HealthController } from './health.controller';
import { HealthService } from './health.service';
import { HealthReadinessController } from './health.readiness.controller';
import { HealthReadinessService } from './health.readiness.service';

@Module({
  controllers: [HealthController, HealthReadinessController],
  providers: [HealthService, HealthReadinessService],
})
export class HealthModule {}
