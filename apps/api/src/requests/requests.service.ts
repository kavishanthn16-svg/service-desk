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
import { RequestAction, RequestStatusDto } from './dto/request-status.dto';
import { UpdateRequestDto } from './dto/update-request.dto';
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
  version: number;
  resolvedAt?: Date | null;
  resolutionNotes?: string | null;
  closedAt?: Date | null;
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
          include: { actor: { select: { fullName: true, role: true } } },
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

  async events(id: string, actor: AuthRequestUser) {
    const details = await this.findOne(id, actor);
    return details.events;
  }

  async update(id: string, dto: UpdateRequestDto, actor: AuthRequestUser) {
    const values = {
      ...(dto.category === undefined ? {} : { category: dto.category.trim() }),
      ...(dto.title === undefined ? {} : { title: dto.title.trim() }),
      ...(dto.description === undefined ? {} : { description: dto.description.trim() }),
      ...(dto.priority === undefined ? {} : { priority: dto.priority }),
    };
    if (!Object.keys(values).length || Object.values(values).some((value) => value === '')) {
      throw new ConflictException({
        code: 'REQUEST_UPDATE_EMPTY',
        message: 'At least one nonblank request field is required.',
      });
    }

    await this.prisma.$transaction(async (transaction) => {
      const current = await transaction.serviceRequest.findUnique({ where: { id } });
      if (!current) throw new NotFoundException('Request not found');
      if (current.status !== RequestStatus.NEW && current.status !== RequestStatus.TRIAGED) {
        throw new ConflictException({
          code: 'REQUEST_NOT_EDITABLE',
          message: 'Only new or triaged requests can be corrected.',
        });
      }
      if (current.version !== dto.version) throw this.versionConflict();

      const nextDueAt =
        values.priority && values.priority !== current.priority
          ? this.sla.dueAt(current.createdAt, values.priority)
          : current.dueAt;
      const changes = Object.fromEntries(
        Object.entries(values)
          .filter(([field, value]) => value !== current[field as keyof typeof current])
          .map(([field, value]) => [
            field,
            { from: current[field as keyof typeof current], to: value },
          ]),
      );
      if (!Object.keys(changes).length) return;

      const updated = await transaction.serviceRequest.updateMany({
        where: { id, version: dto.version, status: current.status },
        data: { ...values, dueAt: nextDueAt, version: { increment: 1 } },
      });
      if (updated.count !== 1) throw this.versionConflict();
      await transaction.requestEvent.create({
        data: {
          requestId: id,
          actorId: actor.id,
          type: 'UPDATED',
          previousStatus: current.status,
          newStatus: current.status,
          changes: {
            ...changes,
            ...(nextDueAt.getTime() !== current.dueAt.getTime()
              ? { dueAt: { from: current.dueAt, to: nextDueAt } }
              : {}),
          },
          occurredAt: this.sla.now(),
        },
      });
    });
    return this.findOne(id, actor);
  }

  async status(id: string, dto: RequestStatusDto, actor: AuthRequestUser) {
    if (dto.action === RequestAction.TRIAGE) return this.triage(id, dto, actor);
    if (
      dto.action === RequestAction.PROGRESS ||
      dto.action === RequestAction.RESOLVE ||
      dto.action === RequestAction.CLOSE
    )
      return this.resolveWorkAction(id, dto, actor);
    if (dto.action !== RequestAction.ASSIGN && dto.action !== RequestAction.REASSIGN) {
      throw new ConflictException({
        code: 'REQUEST_ACTION_UNSUPPORTED',
        message: 'Unsupported request action.',
      });
    }
    if (actor.role !== 'COORDINATOR')
      throw new ForbiddenException('Only coordinators can assign requests');
    if (!dto.technicianId) throw new ConflictException('A technician is required');
    await this.prisma.$transaction(async (transaction) => {
      const current = await transaction.serviceRequest.findUnique({ where: { id } });
      if (!current) throw new NotFoundException('Request not found');
      const expectedStatus =
        dto.action === RequestAction.ASSIGN ? RequestStatus.TRIAGED : RequestStatus.ASSIGNED;
      if (current.status !== expectedStatus) {
        throw new ConflictException({
          code: 'REQUEST_TRANSITION_INVALID',
          message: `Only ${expectedStatus.toLowerCase()} requests can be ${dto.action.toLowerCase()}.`,
        });
      }
      if (current.version !== dto.version) throw this.versionConflict();
      if (
        dto.action === RequestAction.REASSIGN &&
        current.assignedTechnicianId === dto.technicianId
      ) {
        throw new ConflictException({
          code: 'TECHNICIAN_ALREADY_ASSIGNED',
          message: 'The request is already assigned to this technician.',
        });
      }
      const technician = await transaction.user.findFirst({
        where: { id: dto.technicianId, role: 'TECHNICIAN', isActive: true },
        select: { id: true, fullName: true, email: true },
      });
      if (!technician)
        throw new ConflictException({
          code: 'TECHNICIAN_NOT_ELIGIBLE',
          message: 'The selected technician is not active and eligible.',
        });
      const updated = await transaction.serviceRequest.updateMany({
        where: { id, version: dto.version, status: expectedStatus },
        data: {
          status: RequestStatus.ASSIGNED,
          assignedTechnicianId: dto.technicianId,
          version: { increment: 1 },
        },
      });
      if (updated.count !== 1) throw this.versionConflict();
      await transaction.requestEvent.create({
        data: {
          requestId: id,
          actorId: actor.id,
          type: dto.action === RequestAction.ASSIGN ? 'ASSIGNED' : 'REASSIGNED',
          previousStatus: current.status,
          newStatus: RequestStatus.ASSIGNED,
          changes:
            dto.action === RequestAction.ASSIGN
              ? { technicianId: technician.id, technicianName: technician.fullName }
              : {
                  previousTechnicianId: current.assignedTechnicianId,
                  newTechnicianId: technician.id,
                  newTechnicianName: technician.fullName,
                  coordinatorId: actor.id,
                },
          occurredAt: this.sla.now(),
        },
      });
    });
    return this.findOne(id, actor);
  }

  private async resolveWorkAction(id: string, dto: RequestStatusDto, actor: AuthRequestUser) {
    const allowedFields: Record<RequestAction, string[]> = {
      [RequestAction.TRIAGE]: [],
      [RequestAction.ASSIGN]: ['technicianId'],
      [RequestAction.REASSIGN]: ['technicianId'],
      [RequestAction.PROGRESS]: ['note'],
      [RequestAction.RESOLVE]: ['resolutionNotes'],
      [RequestAction.CLOSE]: [],
    };
    const unexpected = Object.entries(dto)
      .filter(([, value]) => value !== undefined)
      .map(([key]) => key)
      .filter(
        (key) => key !== 'action' && key !== 'version' && !allowedFields[dto.action].includes(key),
      );
    if (unexpected.length)
      throw new ConflictException('Unsupported properties for this request action');
    const note = dto.note?.trim();
    const resolutionNotes = dto.resolutionNotes?.trim();
    if (dto.action === RequestAction.PROGRESS && !note)
      throw new ConflictException('A nonblank progress note is required');
    if (dto.action === RequestAction.RESOLVE && !resolutionNotes)
      throw new ConflictException('Resolution notes are required');
    if (dto.action === RequestAction.PROGRESS || dto.action === RequestAction.RESOLVE) {
      if (actor.role !== 'TECHNICIAN')
        throw new ForbiddenException('Only technicians can update or resolve assigned work');
    } else if (actor.role !== 'COORDINATOR') {
      throw new ForbiddenException('Only coordinators can close resolved requests');
    }
    await this.prisma.$transaction(async (transaction) => {
      const current = await transaction.serviceRequest.findUnique({ where: { id } });
      if (!current) throw new NotFoundException('Request not found');
      if (current.version !== dto.version) throw this.versionConflict();
      if (dto.action === RequestAction.CLOSE) {
        if (current.status !== RequestStatus.RESOLVED)
          throw new ConflictException({
            code: 'REQUEST_TRANSITION_INVALID',
            message: 'Only resolved requests can be closed.',
          });
        if (!current.resolutionNotes?.trim() || !current.resolvedAt)
          throw new ConflictException({
            code: 'RESOLUTION_DATA_REQUIRED',
            message: 'A resolved request must contain notes and a resolution timestamp.',
          });
        const closedAt = this.sla.now();
        const updated = await transaction.serviceRequest.updateMany({
          where: { id, version: dto.version, status: RequestStatus.RESOLVED },
          data: { status: RequestStatus.CLOSED, closedAt, version: { increment: 1 } },
        });
        if (updated.count !== 1) throw this.versionConflict();
        await transaction.requestEvent.create({
          data: {
            requestId: id,
            actorId: actor.id,
            type: 'CLOSED',
            previousStatus: RequestStatus.RESOLVED,
            newStatus: RequestStatus.CLOSED,
            occurredAt: closedAt,
          },
        });
        return;
      }
      if (current.status !== RequestStatus.ASSIGNED || current.assignedTechnicianId !== actor.id)
        throw new ForbiddenException('Request is not assigned to this technician');
      const resolvedAt = dto.action === RequestAction.RESOLVE ? this.sla.now() : undefined;
      const updated = await transaction.serviceRequest.updateMany({
        where: {
          id,
          version: dto.version,
          status: RequestStatus.ASSIGNED,
          assignedTechnicianId: actor.id,
        },
        data:
          dto.action === RequestAction.PROGRESS
            ? { version: { increment: 1 } }
            : {
                status: RequestStatus.RESOLVED,
                resolutionNotes,
                resolvedAt,
                version: { increment: 1 },
              },
      });
      if (updated.count !== 1) throw this.versionConflict();
      await transaction.requestEvent.create({
        data: {
          requestId: id,
          actorId: actor.id,
          type: dto.action === RequestAction.PROGRESS ? 'PROGRESS' : 'RESOLVED',
          previousStatus: RequestStatus.ASSIGNED,
          newStatus:
            dto.action === RequestAction.PROGRESS ? RequestStatus.ASSIGNED : RequestStatus.RESOLVED,
          note: dto.action === RequestAction.PROGRESS ? note : resolutionNotes,
          occurredAt: resolvedAt ?? this.sla.now(),
        },
      });
    });
    return this.findOne(id, actor);
  }

  private async triage(id: string, dto: RequestStatusDto, actor: AuthRequestUser) {
    if (actor.role !== 'INTAKE')
      throw new ForbiddenException('Only intake staff can triage requests');
    await this.prisma.$transaction(async (transaction) => {
      const current = await transaction.serviceRequest.findUnique({ where: { id } });
      if (!current) throw new NotFoundException('Request not found');
      if (current.status !== RequestStatus.NEW) {
        throw new ConflictException({
          code: 'REQUEST_TRANSITION_INVALID',
          message: 'Only new requests can be triaged.',
        });
      }
      if (current.version !== dto.version) throw this.versionConflict();
      const updated = await transaction.serviceRequest.updateMany({
        where: { id, version: dto.version, status: RequestStatus.NEW },
        data: { status: RequestStatus.TRIAGED, version: { increment: 1 } },
      });
      if (updated.count !== 1) throw this.versionConflict();
      await transaction.requestEvent.create({
        data: {
          requestId: id,
          actorId: actor.id,
          type: 'TRIAGED',
          previousStatus: RequestStatus.NEW,
          newStatus: RequestStatus.TRIAGED,
          occurredAt: this.sla.now(),
        },
      });
    });
    return this.findOne(id, actor);
  }

  eligibleTechnicians() {
    return this.prisma.user.findMany({
      where: { role: 'TECHNICIAN', isActive: true },
      select: { id: true, fullName: true, email: true },
      orderBy: { fullName: 'asc' },
    });
  }

  private versionConflict() {
    return new ConflictException({
      code: 'REQUEST_VERSION_CONFLICT',
      message: 'The request was changed by another operation. Refresh and try again.',
    });
  }

  async list(query: ListRequestsDto, actor: AuthRequestUser) {
    const now = this.sla.evaluationNow();
    const search = query.q?.trim();
    const openStatuses: RequestStatus[] = [
      RequestStatus.NEW,
      RequestStatus.TRIAGED,
      RequestStatus.ASSIGNED,
    ];
    const where: Prisma.ServiceRequestWhereInput = {
      ...(actor.role === 'TECHNICIAN' ? { assignedTechnicianId: actor.id } : {}),
      ...(query.technicianId ? { assignedTechnicianId: query.technicianId } : {}),
      ...(query.priority ? { priority: query.priority } : {}),
      ...(query.status ? { status: query.status } : {}),
      ...(search
        ? {
            OR: [
              { reference: { contains: search, mode: 'insensitive' } },
              { title: { contains: search, mode: 'insensitive' } },
              { category: { contains: search, mode: 'insensitive' } },
              { customer: { name: { contains: search, mode: 'insensitive' } } },
              { location: { label: { contains: search, mode: 'insensitive' } } },
            ],
          }
        : {}),
    };
    if (query.overdue === 'true') {
      where.status = query.status ?? { in: openStatuses };
      where.dueAt = { lt: now };
    } else if (query.overdue === 'false') {
      if (query.status && openStatuses.includes(query.status)) where.dueAt = { gte: now };
      else if (!query.status)
        where.OR = [{ status: { notIn: openStatuses } }, { dueAt: { gte: now } }];
    }
    const orderField = query.sortBy ?? 'dueAt';
    const direction = query.sortOrder ?? 'asc';
    const orderBy = [
      { [orderField]: direction } as Prisma.ServiceRequestOrderByWithRelationInput,
      { id: 'asc' as const },
    ];
    const [items, total, grouped, overdue] = await this.prisma.$transaction([
      this.prisma.serviceRequest.findMany({
        where,
        orderBy,
        skip: (query.page - 1) * query.pageSize,
        take: query.pageSize,
        include: {
          customer: { select: { id: true, name: true, reference: true } },
          location: { select: { id: true, label: true, address: true } },
          assignedTechnician: { select: { id: true, fullName: true } },
        },
      }),
      this.prisma.serviceRequest.count({ where }),
      this.prisma.serviceRequest.groupBy({
        by: ['status'],
        where,
        orderBy: { status: 'asc' },
        _count: { _all: true },
      }),
      this.prisma.serviceRequest.count({
        where: { ...where, status: { in: openStatuses }, dueAt: { lt: now } },
      }),
    ]);
    const counts = Object.fromEntries(
      Object.values(RequestStatus).map((status) => {
        const entry = grouped.find((item) => item.status === status);
        const aggregate = entry?._count;
        const value = typeof aggregate === 'object' && aggregate !== null ? aggregate._all : 0;
        return [status, value ?? 0];
      }),
    ) as Record<RequestStatus, number>;
    return {
      items: items.map((item) => ({
        ...this.present(item),
        customer: item.customer,
        location: item.location,
        assignedTechnician: item.assignedTechnician,
        slaState: this.sla.state(item.status, item.dueAt, now),
        isOverdue: this.sla.isOverdue(item.status, item.dueAt, now),
      })),
      pagination: {
        page: query.page,
        pageSize: query.pageSize,
        total,
        totalPages: Math.ceil(total / query.pageSize),
        hasNext: query.page * query.pageSize < total,
        hasPrevious: query.page > 1 && total > 0,
      },
      counts: { total, ...counts, overdue },
      evaluatedAt: now.toISOString(),
    };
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
      version: request.version,
      ...('resolvedAt' in request ? { resolvedAt: request.resolvedAt?.toISOString() ?? null } : {}),
      ...('resolutionNotes' in request ? { resolutionNotes: request.resolutionNotes ?? null } : {}),
      ...('closedAt' in request ? { closedAt: request.closedAt?.toISOString() ?? null } : {}),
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
