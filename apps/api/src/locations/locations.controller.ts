import { Body, Controller, Get, Param, Post } from '@nestjs/common';
import { ApiCookieAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import { UserRole } from '@prisma/client';
import { Roles } from '../auth/decorators';
import { CreateLocationDto } from './dto/create-location.dto';
import { LocationsService } from './locations.service';

@ApiTags('service-locations')
@ApiCookieAuth('servicedesk_session')
@Controller('customers/:customerId/locations')
export class LocationsController {
  constructor(private readonly locations: LocationsService) {}
  @Post()
  @Roles(UserRole.INTAKE)
  @ApiOperation({ summary: 'Create a customer-owned service location' })
  create(@Param('customerId') customerId: string, @Body() dto: CreateLocationDto) {
    return this.locations.create(customerId, dto);
  }
  @Get()
  @Roles(UserRole.INTAKE, UserRole.COORDINATOR)
  @ApiOperation({ summary: 'List service locations for a customer' })
  list(@Param('customerId') customerId: string) {
    return this.locations.list(customerId);
  }
  @Get(':locationId')
  @Roles(UserRole.INTAKE, UserRole.COORDINATOR)
  @ApiOperation({ summary: 'Get one customer-owned service location' })
  findOne(@Param('customerId') customerId: string, @Param('locationId') locationId: string) {
    return this.locations.findOne(customerId, locationId);
  }
}
