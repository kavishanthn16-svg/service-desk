import { Body, Controller, Get, Param, Patch, Post, Query } from '@nestjs/common';
import { ApiCookieAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import { CustomerStatus, UserRole } from '@prisma/client';
import { Roles } from '../auth/decorators';
import { CreateCustomerDto } from './dto/create-customer.dto';
import { ListCustomersDto } from './dto/list-customers.dto';
import { UpdateCustomerDto } from './dto/update-customer.dto';
import { CustomersService } from './customers.service';

@ApiTags('customers')
@ApiCookieAuth('servicedesk_session')
@Controller('customers')
export class CustomersController {
  constructor(private readonly customers: CustomersService) {}

  @Post()
  @Roles(UserRole.INTAKE)
  @ApiOperation({ summary: 'Register a customer and primary contact' })
  create(@Body() dto: CreateCustomerDto) {
    return this.customers.create(dto);
  }

  @Get()
  @Roles(UserRole.INTAKE, UserRole.COORDINATOR)
  @ApiOperation({ summary: 'List customers with deterministic pagination' })
  list(@Query() query: ListCustomersDto) {
    return this.customers.list(query);
  }

  @Get(':id')
  @Roles(UserRole.INTAKE, UserRole.COORDINATOR)
  @ApiOperation({ summary: 'Get a customer and its service locations' })
  findOne(@Param('id') id: string) {
    return this.customers.findOne(id);
  }

  @Patch(':id')
  @Roles(UserRole.INTAKE)
  @ApiOperation({ summary: 'Update customer primary contact details' })
  update(@Param('id') id: string, @Body() dto: UpdateCustomerDto) {
    return this.customers.update(id, dto);
  }

  @Patch(':id/status')
  @Roles(UserRole.INTAKE)
  @ApiOperation({ summary: 'Activate or deactivate a customer' })
  setStatus(@Param('id') id: string, @Body('status') status: CustomerStatus) {
    return this.customers.setStatus(id, status);
  }
}
