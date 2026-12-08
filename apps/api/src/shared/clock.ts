import { Injectable } from '@nestjs/common';

// Every service that needs the time asks this provider, so tests can move time instead of sleeping.
@Injectable()
export class Clock {
  now(): Date {
    return new Date();
  }
}
