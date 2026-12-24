import { Injectable } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';

type Attempt = { count: number; resetAt: number };

@Injectable()
export class LoginRateLimitService {
  private readonly attempts = new Map<string, Attempt>();
  constructor(private readonly config: ConfigService) {}

  check(key: string) {
    const now = Date.now();
    const max = this.config.get<number>('AUTH_LOGIN_RATE_LIMIT_MAX', 5);
    const windowMs = this.config.get<number>('AUTH_LOGIN_RATE_LIMIT_WINDOW_MS', 60_000);
    const current = this.attempts.get(key);
    if (!current || current.resetAt <= now) {
      this.attempts.set(key, { count: 1, resetAt: now + windowMs });
      return { allowed: true, retryAfterSeconds: 0 };
    }
    if (current.count >= max) {
      return { allowed: false, retryAfterSeconds: Math.ceil((current.resetAt - now) / 1000) };
    }
    current.count += 1;
    return { allowed: true, retryAfterSeconds: 0 };
  }

  clear(key: string) {
    this.attempts.delete(key);
  }

  reset() {
    this.attempts.clear();
  }
}
