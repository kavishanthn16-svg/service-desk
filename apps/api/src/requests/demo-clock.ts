import { Injectable } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { Clock, SystemClock } from './clock';

@Injectable()
export class DemoClock implements Clock {
  private evaluation: Date | null = null;
  constructor(
    private readonly config: ConfigService,
    private readonly system: SystemClock,
  ) {}
  now() {
    return this.system.now();
  }
  evaluationNow() {
    return this.evaluation ?? this.system.now();
  }
  isEnabled() {
    const demoMode = this.config.get<boolean | string>('DEMO_MODE', false);
    const demoClockEnabled = this.config.get<boolean | string>('DEMO_CLOCK_ENABLED', false);
    return (
      this.config.get<string>('NODE_ENV', 'development') !== 'production' &&
      (demoMode === true || demoMode === 'true') &&
      (demoClockEnabled === true || demoClockEnabled === 'true')
    );
  }
  setEvaluation(value: Date) {
    if (!this.isEnabled()) throw new Error('The SLA demonstration clock is disabled');
    this.evaluation = new Date(value);
  }
  reset() {
    this.evaluation = null;
  }
  state() {
    return { enabled: this.isEnabled(), evaluationAt: this.evaluation?.toISOString() ?? null };
  }
}
