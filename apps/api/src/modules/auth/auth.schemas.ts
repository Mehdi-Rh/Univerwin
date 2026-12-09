import type { zAuthLoginBody } from '@univerwin/contracts/zod';
import type { z } from 'zod';
import type { Role } from './abilities.js';

export type LoginInput = z.infer<typeof zAuthLoginBody>;

export interface Me {
  id: string;
  name: string;
  email: string;
  role: Role;
}
