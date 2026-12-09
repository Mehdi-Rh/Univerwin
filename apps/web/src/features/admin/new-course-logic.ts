import type { AdminCreateCourseRequest } from '@univerwin/contracts/types';

export const TITLE_MAX = 120;

/** The button is active as soon as there is a title (A1). */
export const canCreate = (title: string): boolean => title.trim().length > 0;

/**
 * The frozen contract needs a description, the board asks for the title only (A1):
 * the title stands in until the admin writes one in the course settings.
 */
export const newCourseBody = (title: string): AdminCreateCourseRequest => ({
  title: title.trim(),
  description: title.trim(),
});

/** Server `validation_failed` on the title, shown under the field. */
export function titleError(error: unknown): string | undefined {
  const issues = (error as { errors?: { path: string; message: string }[] } | null)?.errors ?? [];
  return issues.find((issue) => issue.path === 'body.title')?.message;
}
