import { z } from 'zod';
import type { Role } from './abilities.js';

// Mirrors the contract's zAuthLoginBody until src can import @univerwin/contracts (task 10); a spec keeps them equal.
export const loginBody = z.object({
  email: z.string().min(3).max(254),
  password: z.string().min(1).max(200),
});

export type LoginInput = z.infer<typeof loginBody>;

export interface Me {
  id: string;
  name: string;
  email: string;
  role: Role;
}
