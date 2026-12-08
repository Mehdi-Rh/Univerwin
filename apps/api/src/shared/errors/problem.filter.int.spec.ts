import { Controller, Get } from '@nestjs/common';
import request from 'supertest';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { createTestApp, type TestApp } from '../../../test/app.js';
import { expectProblem } from '../../../test/problem.js';
import { AppError } from './app-error.js';

@Controller('test/errors')
class ThrowingController {
  @Get('business')
  business(): never {
    throw new AppError('course_not_found', 404);
  }

  @Get('with-extensions')
  withExtensions(): never {
    throw new AppError('quiz_not_answered', 409, {
      quizId: '0193a000-0000-7000-8000-000000000000',
      creditedSeconds: 30,
    });
  }

  @Get('crash')
  crash(): never {
    throw new Error('db password is hunter2');
  }
}

describe('problem filter', () => {
  let t: TestApp;

  beforeAll(async () => {
    t = await createTestApp({ controllers: [ThrowingController] });
  });

  afterAll(async () => {
    await t.close();
  });

  const http = () => request(t.server);

  it('turns an AppError into problem+json with its stable code', async () => {
    const res = await http().get('/test/errors/business');
    expect(res.status).toBe(404);
    expect(expectProblem(res, 'course_not_found')).toEqual({
      type: 'about:blank',
      title: 'Not Found',
      status: 404,
      code: 'course_not_found',
    });
  });

  it('keeps the typed extensions of an AppError', async () => {
    const res = await http().get('/test/errors/with-extensions');
    expect(res.status).toBe(409);
    expect(expectProblem(res, 'quiz_not_answered')).toMatchObject({ creditedSeconds: 30 });
  });

  it('answers 500 without internals for an unexpected error', async () => {
    const res = await http().get('/test/errors/crash');
    expect(res.status).toBe(500);
    expect(res.headers['content-type']).toMatch(/^application\/problem\+json/);
    expect(res.body).toEqual({
      type: 'about:blank',
      title: 'Internal Server Error',
      status: 500,
      code: 'internal_error',
    });
    expect(res.text).not.toContain('hunter2');
  });

  it('answers an unknown route with a 404 problem', async () => {
    const res = await http().get('/v1/nothing-here');
    expect(res.status).toBe(404);
    expect(res.body).toMatchObject({ status: 404, code: 'route_not_found' });
  });
});
