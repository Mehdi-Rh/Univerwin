import { Body, Controller, Get, Post } from '@nestjs/common';
import { zAdminCreateCourseBody } from '@univerwin/contracts/zod';
import request from 'supertest';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { createTestApp, type TestApp } from '../../../test/app.js';
import { Public } from '../../modules/auth/access.decorators.js';
import { expectProblem } from '../../../test/problem.js';
import { ZodPipe } from '../validation/zod.pipe.js';
import { AppError } from './app-error.js';

@Controller('test/errors')
class ThrowingController {
  @Public()
  @Get('business')
  business(): never {
    throw new AppError('course_not_found', 404);
  }

  @Public()
  @Get('with-extensions')
  withExtensions(): never {
    throw new AppError('quiz_not_answered', 409, {
      quizId: '0193a000-0000-7000-8000-000000000000',
      creditedSeconds: 30,
    });
  }

  @Public()
  @Get('crash')
  crash(): never {
    throw new Error('db password is hunter2');
  }

  @Public()
  @Post('validate')
  validate(@Body(new ZodPipe(zAdminCreateCourseBody)) body: unknown): unknown {
    return body;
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

  it('turns a zod failure into 422 validation_failed with errors[]', async () => {
    const res = await http().post('/test/errors/validate').send({ title: '' });
    expect(res.status).toBe(422);
    const problem = expectProblem(res, 'validation_failed');
    expect(problem.errors?.map((e) => e.path).sort()).toEqual(['body.description', 'body.title']);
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

  it('answers an unreadable JSON body with 422 validation_failed', async () => {
    const res = await http()
      .post('/test/errors/validate')
      .set('content-type', 'application/json')
      .send('{"title":');
    expect(res.status).toBe(422);
    expectProblem(res, 'validation_failed');
  });

  it('answers an unknown route with a 404 problem', async () => {
    const res = await http().get('/v1/nothing-here');
    expect(res.status).toBe(404);
    expect(res.body).toMatchObject({ status: 404, code: 'route_not_found' });
  });
});
