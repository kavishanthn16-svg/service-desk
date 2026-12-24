import { Injectable, Inject } from '@nestjs/common';
import { Priority, RequestStatus } from '@prisma/client';
import { CLOCK, type Clock } from './clock';

const SLA_HOURS: Record<Priority, number> = {
  [Priority.URGENT]: 4,
  [Priority.NORMAL]: 24,
  [Priority.LOW]: 72,
};
const OPEN_STATUSES = new Set<RequestStatus>([
  RequestStatus.NEW,
  RequestStatus.TRIAGED,
  RequestStatus.ASSIGNED,
]);

@Injectable()
export class SlaService {
  constructor(@Inject(CLOCK) private readonly clock: Clock) {}
  now() {
    return this.clock.now();
  }
  evaluationNow() {
    const evaluationClock = this.clock as Clock & { evaluationNow?: () => Date };
    return evaluationClock.evaluationNow ? evaluationClock.evaluationNow() : this.clock.now();
  }
  hoursFor(priority: Priority) {
    return SLA_HOURS[priority];
  }
  dueAt(createdAt: Date, priority: Priority) {
    return new Date(createdAt.getTime() + this.hoursFor(priority) * 60 * 60 * 1000);
  }
  isOverdue(status: RequestStatus, dueAt: Date, now = this.evaluationNow()) {
    return OPEN_STATUSES.has(status) && now.getTime() > dueAt.getTime();
  }
  state(status: RequestStatus, dueAt: Date, now = this.evaluationNow()) {
    if (!OPEN_STATUSES.has(status)) return 'complete';
    if (now.getTime() > dueAt.getTime()) return 'overdue';
    if (now.getTime() === dueAt.getTime()) return 'due';
    return 'upcoming';
  }
}
