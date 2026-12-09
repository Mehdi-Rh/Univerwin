import { AbilityBuilder, createMongoAbility, type MongoAbility } from '@casl/ability';

// R-AU-03: the only two roles.
export type Role = 'admin' | 'learner';
export type Action = 'read' | 'write';
// Areas of the API; 06b: admins don't use learner routes, so each role reaches only its own.
export type Subject = 'Session' | 'Learning' | 'Content' | 'Stats';
export type AppAbility = MongoAbility<[Action, Subject]>;

const areas: Record<Role, Subject[]> = {
  learner: ['Session', 'Learning'],
  admin: ['Session', 'Content', 'Stats'],
};

export function abilityFor(role: Role): AppAbility {
  const { can, build } = new AbilityBuilder<AppAbility>(createMongoAbility);
  can(['read', 'write'], areas[role]);
  return build();
}

export function toRole(value: string): Role {
  if (value === 'admin' || value === 'learner') return value;
  throw new Error(`Unknown role: ${value}`);
}
