import { Injectable } from '@nestjs/common';

export const CLOCK = Symbol('CLOCK');
export interface Clock {
  now(): Date;
}

@Injectable()
export class SystemClock implements Clock {
  now() {
    return new Date();
  }
}
