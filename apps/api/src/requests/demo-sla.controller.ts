import {
  BadRequestException,
  Body,
  Controller,
  Get,
  NotFoundException,
  Post,
} from '@nestjs/common';
import { ApiCookieAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import { RequestStatus, UserRole } from '@prisma/client';
import { Roles } from '../auth/decorators';
import { PrismaService } from '../database/prisma.service';
import { DemoSlaDto } from './dto/demo-sla.dto';
import { DemoClock } from './demo-clock';

@ApiTags('demo')
@ApiCookieAuth('servicedesk_session')
@Controller('demo/sla')
@Roles(UserRole.COORDINATOR)
export class DemoSlaController {
  constructor(
    private readonly clock: DemoClock,
    private readonly prisma: PrismaService,
  ) {}
  @Get('state')
  @ApiOperation({ summary: 'Read local-only SLA demonstration clock state' })
  state() {
    this.assertEnabled();
    return this.clock.state();
  }
  @Post('evaluate')
  @ApiOperation({ summary: 'Evaluate an open request before, at or after its deadline locally' })
  async evaluate(@Body() dto: DemoSlaDto) {
    this.assertEnabled();
    if (dto.position === 'reset') {
      this.clock.reset();
      return this.clock.state();
    }
    if (!dto.requestId)
      throw new BadRequestException('requestId is required for a deadline position');
    const request = await this.prisma.serviceRequest.findFirst({
      where: {
        id: dto.requestId,
        status: { in: [RequestStatus.NEW, RequestStatus.TRIAGED, RequestStatus.ASSIGNED] },
      },
      select: { dueAt: true },
    });
    if (!request) throw new NotFoundException('Open demonstration request not found');
    const offset = dto.position === 'before' ? -1_000 : dto.position === 'after' ? 1_000 : 0;
    this.clock.setEvaluation(new Date(request.dueAt.getTime() + offset));
    return this.clock.state();
  }
  private assertEnabled() {
    if (!this.clock.isEnabled()) throw new NotFoundException('SLA demonstration mode is disabled');
  }
}
