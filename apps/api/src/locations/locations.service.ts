import { BadRequestException, Injectable, NotFoundException } from '@nestjs/common';
import { CustomerStatus } from '@prisma/client';
import { PrismaService } from '../database/prisma.service';
import { normalizeContact } from '../common/contact-normalization';
import { CreateLocationDto } from './dto/create-location.dto';

const locationInclude = {
  contact: {
    select: { id: true, name: true, emailNormalized: true, phoneNormalized: true, type: true },
  },
} as const;

@Injectable()
export class LocationsService {
  constructor(private readonly prisma: PrismaService) {}

  async create(customerId: string, dto: CreateLocationDto) {
    const customer = await this.prisma.customer.findUnique({ where: { id: customerId } });
    if (!customer) throw new NotFoundException('Customer not found');
    if (customer.status !== CustomerStatus.ACTIVE)
      throw new BadRequestException('Inactive customers cannot receive new locations');
    const label = dto.label.trim();
    const address = dto.address.trim();
    const contactName = dto.contactName.trim();
    if (!label || !address || !contactName)
      throw new BadRequestException('Location fields cannot be blank');
    const contact = normalizeContact(dto.contactEmail, dto.contactPhone);
    return this.prisma.$transaction(async (transaction) => {
      const createdContact = await transaction.contact.create({
        data: {
          customerId,
          name: contactName,
          emailNormalized: contact.email,
          phoneNormalized: contact.phone,
          type: 'LOCATION',
        },
      });
      return transaction.serviceLocation.create({
        data: { customerId, contactId: createdContact.id, label, address },
        include: locationInclude,
      });
    });
  }

  async list(customerId: string) {
    const customer = await this.prisma.customer.findUnique({
      where: { id: customerId },
      select: { id: true },
    });
    if (!customer) throw new NotFoundException('Customer not found');
    return this.prisma.serviceLocation.findMany({
      where: { customerId },
      orderBy: [{ label: 'asc' }, { id: 'asc' }],
      include: locationInclude,
    });
  }

  async findOne(customerId: string, locationId: string) {
    const location = await this.prisma.serviceLocation.findFirst({
      where: { id: locationId, customerId },
      include: locationInclude,
    });
    if (!location) throw new NotFoundException('Service location not found');
    return location;
  }
}
