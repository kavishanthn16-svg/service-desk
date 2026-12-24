import { Priority, RequestStatus } from '@prisma/client';
import { SlaService } from '../src/requests/sla.service';

describe('SlaService', () => {
  const fixed = new Date('2026-12-31T23:30:00.000Z');
  const clock = { now: () => fixed };
  const service = new SlaService(clock);
  it.each([[Priority.URGENT, 4], [Priority.NORMAL, 24], [Priority.LOW, 72] as const])(
    'adds the exact duration for %s',
    (priority, hours) => {
      expect(service.dueAt(fixed, priority).getTime()).toBe(
        fixed.getTime() + hours * 60 * 60 * 1000,
      );
    },
  );
  it('uses strict greater-than and excludes completed work', () => {
    const dueAt = service.dueAt(fixed, Priority.NORMAL);
    expect(service.isOverdue(RequestStatus.NEW, dueAt, new Date(dueAt.getTime() - 1))).toBe(false);
    expect(service.isOverdue(RequestStatus.NEW, dueAt, dueAt)).toBe(false);
    expect(service.isOverdue(RequestStatus.NEW, dueAt, new Date(dueAt.getTime() + 1))).toBe(true);
    expect(service.isOverdue(RequestStatus.RESOLVED, dueAt, new Date(dueAt.getTime() + 1))).toBe(
      false,
    );
    expect(service.state(RequestStatus.CLOSED, dueAt)).toBe('complete');
  });
  it.each([Priority.URGENT, Priority.NORMAL, Priority.LOW])(
    'classifies %s at exact boundaries',
    (priority) => {
      const dueAt = service.dueAt(fixed, priority);
      for (const status of [RequestStatus.NEW, RequestStatus.TRIAGED, RequestStatus.ASSIGNED]) {
        expect(service.state(status, dueAt, new Date(dueAt.getTime() - 1))).toBe('upcoming');
        expect(service.state(status, dueAt, dueAt)).toBe('due');
        expect(service.state(status, dueAt, new Date(dueAt.getTime() + 1))).toBe('overdue');
      }
      expect(service.state(RequestStatus.RESOLVED, dueAt, new Date(dueAt.getTime() + 1))).toBe(
        'complete',
      );
      expect(service.state(RequestStatus.CLOSED, dueAt, new Date(dueAt.getTime() + 1))).toBe(
        'complete',
      );
    },
  );
});
