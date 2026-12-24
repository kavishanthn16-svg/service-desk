import { Module } from '@nestjs/common';
import { RequestsController } from './requests.controller';
import { RequestsService } from './requests.service';
import { CLOCK, SystemClock } from './clock';
import { SlaService } from './sla.service';
@Module({
  controllers: [RequestsController],
  providers: [
    RequestsService,
    SlaService,
    SystemClock,
    { provide: CLOCK, useExisting: SystemClock },
  ],
})
export class RequestsModule {}
