const CODE_LENGTH = 12;

/** Dashes, spaces and case do not count (the API accepts the same). */
export const normalizeCode = (input: string): string => input.replace(/[\s-]/g, '').toUpperCase();

/** "k7qm4xpa9trb" → "K7QM-4XPA-9TRB"; anything not 12 letters or digits is returned as typed. */
export function formatCode(input: string): string {
  const plain = normalizeCode(input);
  if (plain.length !== CODE_LENGTH) return input.trim();
  return `${plain.slice(0, 4)}-${plain.slice(4, 8)}-${plain.slice(8)}`;
}

/** Client check before sending: 12 letters or digits. */
export const isCodeShaped = (input: string): boolean => /^[A-Z0-9]{12}$/.test(normalizeCode(input));

export const certificatePath = (code: string): string => `/certificates/${normalizeCode(code)}`;

/** The link anyone can open without logging in. */
export const verificationLink = (origin: string, code: string): string =>
  `${origin}${certificatePath(code)}`;

/** Both a bad shape (422) and a missing code (404) show the "Code inconnu" state. */
export const isUnknownCode = (code: string | undefined): boolean =>
  code === 'certificate_not_found' || code === 'validation_failed';

/** "2 décembre 2026" (UTC, so the day never depends on the browser zone). */
export const formatIssueDate = (iso: string): string =>
  new Intl.DateTimeFormat('fr-FR', {
    day: 'numeric',
    month: 'long',
    year: 'numeric',
    timeZone: 'UTC',
  }).format(new Date(iso));
