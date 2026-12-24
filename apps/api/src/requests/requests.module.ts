import { Module } from '@nestjs/common';
import { RequestsController } from './requests.controller';
import { RequestsService } from './requests.service';
import { CLOCK, SystemClock } from './clock';
import { SlaService } from './sla.service';
import { DemoClock } from './demo-clock';
import { DemoSlaController } from './demo-sla.controller';
@Module({
  controllers: [RequestsController, DemoSlaController],
  providers: [
    RequestsService,
    SlaService,
    SystemClock,
    DemoClock,
    { provide: CLOCK, useExisting: DemoClock },
  ],
})
export class RequestsModule {}
