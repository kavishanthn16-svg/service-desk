import { Injectable } from '@nestjs/common';

@Injectable()
export class HealthService {
  getStatus() {
    return { status: 'ok', service: 'service-desk-api', timestamp: new Date().toISOString() };
  }
}
