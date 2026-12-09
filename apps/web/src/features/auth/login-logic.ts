import type { Problem } from '@univerwin/contracts/types';

export type LoginFields = { email: string; password: string };
export type LoginField = keyof LoginFields;
export type LoginErrors = Partial<Record<LoginField, string>>;

const FIELD_ORDER: LoginField[] = ['email', 'password'];
const EMAIL_SHAPE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

/** Client checks before sending (same messages as the board). */
export function validateLogin({ email, password }: LoginFields): LoginErrors {
  const errors: LoginErrors = {};
  if (!EMAIL_SHAPE.test(email.trim())) errors.email = 'Adresse e-mail invalide.';
  if (password === '') errors.password = 'Mot de passe requis.';
  return errors;
}

/** Server `validation_failed` issues (`body.email`) → messages under the matching field. */
export function serverFieldErrors(error: unknown): LoginErrors {
  const issues = (error as Partial<Problem> | null)?.errors ?? [];
  const errors: LoginErrors = {};
  for (const { path, message } of issues) {
    const field = FIELD_ORDER.find((name) => path === `body.${name}`);
    if (field && !errors[field]) errors[field] = message;
  }
  return errors;
}

/** The field that gets focus after a failed submit: the first one with an error. */
export const firstInvalidField = (errors: LoginErrors): LoginField | null =>
  FIELD_ORDER.find((name) => errors[name]) ?? null;
