import { DemoClock } from '../src/requests/demo-clock';

describe('DemoClock', () => {
  const real = new Date('2026-12-24T00:00:00.000Z');
  const system = { now: () => real };
  it('is local-only and never changes business now', () => {
    const disabled = new DemoClock({ get: () => false } as never, system);
    expect(disabled.isEnabled()).toBe(false);
    const enabled = new DemoClock(
      {
        get: (key: string) =>
          key === 'DEMO_MODE' || key === 'DEMO_CLOCK_ENABLED' ? true : 'development',
      } as never,
      system,
    );
    enabled.setEvaluation(new Date('2026-12-24T01:00:00.000Z'));
    expect(enabled.evaluationNow().toISOString()).toBe('2026-12-24T01:00:00.000Z');
    expect(enabled.now()).toBe(real);
    enabled.reset();
    expect(enabled.evaluationNow()).toBe(real);
  });
});
