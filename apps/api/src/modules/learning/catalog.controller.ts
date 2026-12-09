import { Controller, Get, Query } from '@nestjs/common';
import { zLearnerListCatalogueQuery } from '@univerwin/contracts/zod';
import type { Page } from '../../shared/pagination/cursor.js';
import { ZodPipe } from '../../shared/validation/zod.pipe.js';
import { Permission } from '../auth/access.decorators.js';
import { CurrentSession } from '../auth/current-session.js';
import type { Session } from '../auth/session.store.js';
import { CatalogService, type CatalogueCourse, type PageQuery } from './catalog.service.js';

@Controller('v1/courses')
export class CatalogController {
  constructor(private readonly catalog: CatalogService) {}

  @Permission('read', 'Learning')
  @Get()
  list(
    @CurrentSession() session: Session,
    @Query(new ZodPipe(zLearnerListCatalogueQuery)) query: PageQuery,
  ): Promise<Page<CatalogueCourse>> {
    return this.catalog.list(session.userId, query);
  }
}
