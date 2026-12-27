import { ConflictException, Injectable, NotFoundException } from '@nestjs/common';
import { CustomerStatus, Prisma } from '@prisma/client';
import { PrismaService } from '../database/prisma.service';
import {
  contactFingerprint,
  normalizeContact,
  normalizeEmail,
  normalizePhone,
} from '../common/contact-normalization';
import { CreateCustomerDto } from './dto/create-customer.dto';
import { ListCustomersDto } from './dto/list-customers.dto';
import { UpdateCustomerDto } from './dto/update-customer.dto';

const contactSelect = {
  id: true,
  name: true,
  emailNormalized: true,
  phoneNormalized: true,
  type: true,
} as const;

@Injectable()
export class CustomersService {
  constructor(private readonly prisma: PrismaService) {}

  async create(dto: CreateCustomerDto) {
    const name = dto.name.trim();
    const contactName = dto.contactName.trim();
    if (!name || !contactName)
      throw new ConflictException('Customer name and contact name are required');
    const contact = normalizeContact(dto.email, dto.phone);
    await this.assertDuplicateConfirmation(
      contact,
      dto.confirmSharedContact,
      dto.reviewedContactFingerprint,
    );
    return this.prisma.$transaction(async (transaction) => {
      const customer = await transaction.customer.create({
        data: {
          name,
          status: CustomerStatus.ACTIVE,
          contacts: {
            create: {
              name: contactName,
              emailNormalized: contact.email,
              phoneNormalized: contact.phone,
              type: 'PRIMARY',
            },
          },
        },
        include: { contacts: true },
      });
      return this.present(customer);
    });
  }

  async list(query: ListCustomersDto) {
    const search = query.search?.trim();
    const where: Prisma.CustomerWhereInput = {
      status: query.status,
      ...(search
        ? {
            OR: [
              { reference: { contains: search, mode: 'insensitive' } },
              { name: { contains: search, mode: 'insensitive' } },
              { contacts: { some: { emailNormalized: { contains: search.toLowerCase() } } } },
              { contacts: { some: { phoneNormalized: { contains: search } } } },
            ],
          }
        : {}),
    };
    const skip = (query.page - 1) * query.pageSize;
    const [items, total] = await this.prisma.$transaction([
      this.prisma.customer.findMany({
        where,
        orderBy: [{ name: 'asc' }, { reference: 'asc' }],
        skip,
        take: query.pageSize,
        include: {
          contacts: { where: { type: 'PRIMARY' }, select: contactSelect },
          _count: { select: { locations: true } },
        },
      }),
      this.prisma.customer.count({ where }),
    ]);
    return {
      items: items.map((item) => this.present(item)),
      total,
      page: query.page,
      pageSize: query.pageSize,
      totalPages: Math.ceil(total / query.pageSize),
    };
  }

  async findOne(id: string) {
    const customer = await this.prisma.customer.findUnique({
      where: { id },
      include: {
        contacts: { orderBy: { createdAt: 'asc' }, select: contactSelect },
        locations: {
          orderBy: [{ label: 'asc' }, { id: 'asc' }],
          include: { contact: { select: contactSelect } },
        },
        _count: { select: { requests: true, locations: true } },
      },
    });
    if (!customer) throw new NotFoundException('Customer not found');
    return this.present(customer);
  }

  async update(id: string, dto: UpdateCustomerDto) {
    const existing = await this.prisma.customer.findUnique({
      where: { id },
      include: { contacts: { where: { type: 'PRIMARY' } } },
    });
    if (!existing) throw new NotFoundException('Customer not found');
    const primary = existing.contacts[0];
    const email = dto.email === undefined ? primary?.emailNormalized : normalizeEmail(dto.email);
    const phone = dto.phone === undefined ? primary?.phoneNormalized : normalizePhone(dto.phone);
    if (!primary || !email || !phone) throw new ConflictException('Primary contact is missing');
    const contact = { email, phone };
    await this.assertDuplicateConfirmation(
      contact,
      dto.confirmSharedContact,
      dto.reviewedContactFingerprint,
      id,
    );
    return this.prisma.$transaction(async (transaction) => {
      const customer = await transaction.customer.update({
        where: { id },
        data: {
          ...(dto.name === undefined ? {} : { name: dto.name.trim() }),
          contacts: {
            update: {
              where: { id: primary.id },
              data: {
                ...(dto.contactName === undefined ? {} : { name: dto.contactName.trim() }),
                emailNormalized: contact.email,
                phoneNormalized: contact.phone,
              },
            },
          },
        },
        include: { contacts: true },
      });
      return this.present(customer);
    });
  }

  async setStatus(id: string, status: CustomerStatus) {
    const existing = await this.prisma.customer.findUnique({ where: { id } });
    if (!existing) throw new NotFoundException('Customer not found');
    return this.prisma.customer.update({ where: { id }, data: { status } });
  }

  private async assertDuplicateConfirmation(
    contact: { email: string; phone: string },
    confirmed?: boolean,
    reviewedFingerprint?: string,
    excludeCustomerId?: string,
  ) {
    const matches = await this.prisma.contact.findMany({
      where: {
        OR: [{ emailNormalized: contact.email }, { phoneNormalized: contact.phone }],
        ...(excludeCustomerId ? { customerId: { not: excludeCustomerId } } : {}),
      },
      select: {
        customerId: true,
        emailNormalized: true,
        phoneNormalized: true,
        customer: { select: { reference: true } },
      },
    });
    if (!matches.length) return;
    const fingerprint = contactFingerprint(contact);
    if (confirmed && reviewedFingerprint === fingerprint) return;
    const byCustomer = new Map<string, { reference: string; matchedFields: string[] }>();
    for (const match of matches) {
      const existing = byCustomer.get(match.customerId) ?? {
        reference: match.customer.reference,
        matchedFields: [],
      };
      if (match.emailNormalized === contact.email && !existing.matchedFields.includes('email'))
        existing.matchedFields.push('email');
      if (match.phoneNormalized === contact.phone && !existing.matchedFields.includes('phone'))
        existing.matchedFields.push('phone');
      byCustomer.set(match.customerId, existing);
    }
    throw new ConflictException({
      code: 'POSSIBLE_DUPLICATE',
      message: 'A customer with matching contact details exists.',
      fingerprint,
      matches: [...byCustomer.values()],
    });
  }

  private present<T extends { contacts?: unknown[]; _count?: unknown }>(customer: T) {
    return customer;
  }
}
