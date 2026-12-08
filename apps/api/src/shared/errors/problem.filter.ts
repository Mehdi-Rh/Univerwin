import { Catch, Logger, type ArgumentsHost, type ExceptionFilter } from '@nestjs/common';
import { toProblem } from './problem.js';

// The Express calls we need; @types/express isn't a dependency.
interface HttpResponse {
  status(code: number): this;
  type(contentType: string): this;
  send(body: string): this;
}

// The one global filter (R-API-06): every error leaves as RFC 9457 problem+json (R-API-05).
@Catch()
export class ProblemFilter implements ExceptionFilter {
  private readonly logger = new Logger(ProblemFilter.name);

  catch(exception: unknown, host: ArgumentsHost): void {
    const problem = toProblem(exception);
    if (problem.status >= 500) this.logger.error(exception);
    host
      .switchToHttp()
      .getResponse<HttpResponse>()
      .status(problem.status)
      .type('application/problem+json')
      .send(JSON.stringify(problem));
  }
}
