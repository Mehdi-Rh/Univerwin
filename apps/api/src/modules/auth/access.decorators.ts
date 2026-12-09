import { SetMetadata } from '@nestjs/common';
import type { Action, Subject } from './abilities.js';

export const PERMISSION = 'auth:permission';
export const IS_PUBLIC = 'auth:public';

export type RequiredPermission = [Action, Subject];

// R-AU-02: every handler declares one of these two; the global guard denies the rest.
export const Permission = (action: Action, subject: Subject) =>
  SetMetadata(PERMISSION, [action, subject] satisfies RequiredPermission);

export const Public = () => SetMetadata(IS_PUBLIC, true);
