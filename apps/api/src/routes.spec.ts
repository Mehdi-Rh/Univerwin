import { Controller, Get } from '@nestjs/common';
import { describe, expect, it } from 'vitest';
import { handlersOf, handlersOfModule, routeProblems } from '../test/routes.js';
import { matrix } from '../test/matrix.js';
import { AppModule } from './app.module.js';
import { Permission } from './modules/auth/access.decorators.js';

const matrixOps = matrix.map((row) => row.op);

@Controller('v1')
class ForgetfulController {
  @Get('me')
  forgotAccess(): void {}

  @Permission('read', 'Session')
  @Get('not-in-contract')
  unknownRoute(): void {}
}

describe('routes @critical', () => {
  it('every handler declares @Permission or @Public and has a matrix row', () => {
    const handlers = handlersOfModule(AppModule);
    expect(handlers.map((h) => h.route)).toContain('POST /v1/auth/login');
    expect(routeProblems(handlers, matrixOps)).toEqual([]);
  });

  it('flags a handler with no access declared, a route outside the contract, a missing row', () => {
    expect(routeProblems(handlersOf([ForgetfulController]), [])).toEqual([
      'ForgetfulController.forgotAccess: no @Permission or @Public',
      'ForgetfulController.forgotAccess: authGetMe has no matrix row',
      'ForgetfulController.unknownRoute: GET /v1/not-in-contract is not a contract operation',
    ]);
  });
});
