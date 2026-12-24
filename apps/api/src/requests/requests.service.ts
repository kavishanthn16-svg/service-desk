import {
  ConflictException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { Prisma, Priority, RequestStatus } from '@prisma/client';
import { createHash } from 'node:crypto';
import { PrismaService } from '../database/prisma.service';
import { AuthRequestUser } from '../auth/auth.types';
import { CreateRequestDto } from './dto/create-request.dto';
import { ListRequestsDto } from './dto/list-requests.dto';
import { SlaService } from './sla.service';

function normalizedPayload(dto: CreateRequestDto) {
  return {
    customerId: dto.customerId,
    locationId: dto.locationId,
    category: dto.category.trim(),
    title: dto.title.trim(),
    description: dto.description.trim(),
    priority: dto.priority,
    clientRequestId: dto.clientRequestId,
  };
}
function fingerprint(payload: ReturnType<typeof normalizedPayload>) {
  return createHash('sha256').update(JSON.stringify(payload)).digest('hex');
}
type RequestSummary = {
  id: string;
  reference: string;
  status: RequestStatus;
  priority: Priority;
  createdAt: Date;
  dueAt: Date;
};

@Injectable()
export class RequestsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly sla: SlaService,
  ) {}

  async create(dto: CreateRequestDto, actor: AuthRequestUser) {
    const payload = normalizedPayload(dto);
    if (!payload.category || !payload.title || !payload.description)
      throw new ConflictException('Category, title and description are required');
    const hash = fingerprint(payload);
    const existing = await this.prisma.serviceRequest.findUnique({
      where: { clientRequestId: payload.clientRequestId },
      include: { events: { orderBy: [{ occurredAt: 'asc' }, { sequence: 'asc' }] } },
    });
    if (existing) return this.resolveReplay(existing, hash, actor);
    const customer = await this.prisma.customer.findUnique({
      where: { id: payload.customerId },
      select: { id: true, status: true },
    });
    if (!customer) throw new NotFoundException('Customer not found');
    if (customer.status !== 'ACTIVE')
      throw new ConflictException('Inactive customers cannot receive new requests');
    const location = await this.prisma.serviceLocation.findFirst({
      where: { id: payload.locationId, customerId: payload.customerId },
      select: { id: true },
    });
    if (!location) throw new ConflictException('Service location does not belong to the customer');
    const createdAt = this.sla.now();
    const dueAt = this.sla.dueAt(createdAt, payload.priority);
    try {
      const created = await this.prisma.$transaction(async (transaction) => {
        const request = await transaction.serviceRequest.create({
          data: {
            ...payload,
            payloadFingerprint: hash,
            createdById: actor.id,
            status: RequestStatus.NEW,
            createdAt,
            dueAt,
          },
        });
        await transaction.requestEvent.create({
          data: {
            requestId: request.id,
            actorId: actor.id,
            type: 'CREATED',
            newStatus: RequestStatus.NEW,
            occurredAt: createdAt,
          },
        });
        return request;
      });
      return { ...this.present(created), replayed: false };
    } catch (error) {
      if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === 'P2002') {
        const raced = await this.prisma.serviceRequest.findUnique({
          where: { clientRequestId: payload.clientRequestId },
          include: { events: { orderBy: [{ occurredAt: 'asc' }, { sequence: 'asc' }] } },
        });
        if (raced) return this.resolveReplay(raced, hash, actor);
      }
      throw error;
    }
  }

  async findOne(id: string, actor: AuthRequestUser) {
    const request = await this.prisma.serviceRequest.findUnique({
      where: { id },
      include: {
        customer: true,
        location: { include: { contact: true } },
        createdBy: { select: { id: true, fullName: true, email: true } },
        assignedTechnician: { select: { id: true, fullName: true, email: true } },
        events: {
          orderBy: [{ occurredAt: 'asc' }, { sequence: 'asc' }],
          include: { actor: { select: { fullName: true } } },
        },
      },
    });
    if (!request) throw new NotFoundException('Request not found');
    if (actor.role === 'TECHNICIAN' && request.assignedTechnicianId !== actor.id)
      throw new ForbiddenException('Request is not assigned to this technician');
    return {
      ...this.present(request),
      customer: request.customer,
      location: request.location,
      createdBy: request.createdBy,
      assignedTechnician: request.assignedTechnician,
      events: request.events.map((event) => ({
        id: event.id,
        type: event.type,
        previousStatus: event.previousStatus,
        newStatus: event.newStatus,
        note: event.note,
        changes: event.changes,
        occurredAt: event.occurredAt.toISOString(),
        actor: event.actor,
      })),
      slaState: this.sla.state(request.status, request.dueAt),
    };
  }

  async list(query: ListRequestsDto, actor: AuthRequestUser) {
    const where: Prisma.ServiceRequestWhereInput = {
      status: query.status,
      ...(actor.role === 'TECHNICIAN' ? { assignedTechnicianId: actor.id } : {}),
    };
    const items = await this.prisma.serviceRequest.findMany({
      where,
      orderBy: [{ createdAt: 'desc' }, { reference: 'desc' }],
      include: {
        customer: { select: { name: true, reference: true } },
        location: { select: { label: true } },
      },
    });
    return items.map((item) => ({
      ...this.present(item),
      customer: item.customer,
      location: item.location,
      slaState: this.sla.state(item.status, item.dueAt),
    }));
  }

  private resolveReplay<
    T extends RequestSummary & { payloadFingerprint: string; customerId: string },
  >(existing: T, hash: string, actor: AuthRequestUser) {
    if (existing.payloadFingerprint !== hash)
      throw new ConflictException({
        code: 'IDEMPOTENCY_CONFLICT',
        message: 'The client request ID was already used for different request data.',
      });
    if (actor.role === 'TECHNICIAN')
      throw new ForbiddenException('Request is not available to this technician');
    return { ...this.present(existing), replayed: true };
  }

  private present<T extends RequestSummary>(request: T) {
    return {
      id: request.id,
      reference: request.reference,
      status: request.status,
      priority: request.priority,
      createdAt: request.createdAt.toISOString(),
      dueAt: request.dueAt.toISOString(),
      ...('assignedTechnicianId' in request
        ? { assignedTechnicianId: request.assignedTechnicianId }
        : {}),
      ...('title' in request && typeof request.title === 'string' ? { title: request.title } : {}),
      ...('description' in request && typeof request.description === 'string'
        ? { description: request.description }
        : {}),
      ...('category' in request && typeof request.category === 'string'
        ? { category: request.category }
        : {}),
    };
  }
}
