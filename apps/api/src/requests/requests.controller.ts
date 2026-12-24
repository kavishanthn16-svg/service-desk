import { Body, Controller, Get, Param, Post, Query, Res } from '@nestjs/common';
import { ApiCookieAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import { UserRole } from '@prisma/client';
import { Response } from 'express';
import { CurrentUser, Roles } from '../auth/decorators';
import { AuthRequestUser } from '../auth/auth.types';
import { CreateRequestDto } from './dto/create-request.dto';
import { ListRequestsDto } from './dto/list-requests.dto';
import { RequestsService } from './requests.service';

@ApiTags('requests')
@ApiCookieAuth('servicedesk_session')
@Controller('requests')
export class RequestsController {
  constructor(private readonly requests: RequestsService) {}
  @Post()
  @Roles(UserRole.INTAKE)
  @ApiOperation({ summary: 'Create an idempotent service request' })
  async create(
    @Body() dto: CreateRequestDto,
    @CurrentUser() actor: AuthRequestUser,
    @Res({ passthrough: true }) response: Response,
  ) {
    const result = await this.requests.create(dto, actor);
    response.status(result.replayed ? 200 : 201);
    return result;
  }
  @Get()
  @Roles(UserRole.INTAKE, UserRole.COORDINATOR, UserRole.TECHNICIAN)
  @ApiOperation({ summary: 'List authorized service requests' })
  list(@Query() query: ListRequestsDto, @CurrentUser() actor: AuthRequestUser) {
    return this.requests.list(query, actor);
  }
  @Get(':id')
  @Roles(UserRole.INTAKE, UserRole.COORDINATOR, UserRole.TECHNICIAN)
  @ApiOperation({ summary: 'Get an authorized service request and history' })
  findOne(@Param('id') id: string, @CurrentUser() actor: AuthRequestUser) {
    return this.requests.findOne(id, actor);
  }
}
