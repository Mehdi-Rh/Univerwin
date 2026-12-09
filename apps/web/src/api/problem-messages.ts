import type { ErrorCode } from '@univerwin/contracts/types';

/** Contract codes, the two the API adds outside the contract (internal_error, route_not_found), and a failed fetch. */
export type ProblemCode = ErrorCode | 'internal_error' | 'route_not_found' | 'network_error';

/** What the error view offers: retry the request, go to a page, or nothing (the screen decides). */
export type ProblemAction = 'retry' | 'home' | 'catalogue' | 'login' | null;

export type ProblemTone = 'error' | 'warning' | 'info' | 'neutral';

export type ProblemMessage = {
  title: string;
  detail: string;
  action: ProblemAction;
  tone: ProblemTone;
};

const message = (
  title: string,
  detail: string,
  action: ProblemAction = null,
  tone: ProblemTone = 'error',
): ProblemMessage => ({ title, detail, action, tone });

/** P-11: one French message and action per RFC 9457 code, used by ErrorState and toasts. */
export const problemMessages: Record<ProblemCode, ProblemMessage> = {
  unauthenticated: message(
    'Session expirée',
    'Reconnectez-vous ; vous reviendrez sur cette page.',
    'login',
    'neutral',
  ),
  forbidden: message('Accès refusé', "Cette page n'est pas accessible avec votre compte.", 'home'),
  validation_failed: message('Certains champs sont invalides', 'Vérifiez les champs signalés.'),
  invalid_credentials: message(
    'Identifiants incorrects',
    'E-mail ou mot de passe incorrect. Vérifiez et réessayez.',
  ),
  too_many_login_attempts: message(
    'Trop de tentatives',
    'Pour votre sécurité, réessayez dans 15 minutes.',
  ),
  course_not_found: message('Formation introuvable', 'Elle a peut-être été retirée.', 'catalogue'),
  chapter_not_found: message('Chapitre introuvable', 'Il a peut-être été supprimé.', 'retry'),
  video_not_found: message('Vidéo introuvable', 'Elle a peut-être été retirée.', 'home'),
  quiz_not_found: message('Quiz introuvable', 'Il a peut-être été supprimé.', 'home'),
  question_not_found: message('Question introuvable', 'Elle a peut-être été supprimée.', 'retry'),
  learner_not_found: message(
    'Apprenant introuvable',
    "Cette personne n'est pas inscrite à cette formation.",
    'home',
  ),
  certificate_not_found: message('Code inconnu', 'Aucun certificat ne correspond à ce code.'),
  not_enrolled: message(
    'Inscription requise',
    'Inscrivez-vous à cette formation pour accéder à son contenu.',
    'catalogue',
  ),
  course_not_published: message(
    'Formation indisponible',
    "Cette formation n'accepte pas de nouvelles inscriptions.",
    'catalogue',
  ),
  course_not_publishable: message(
    'Publication impossible',
    'Corrigez les points signalés, puis publiez à nouveau.',
  ),
  quiz_not_answered: message(
    "Quiz à faire d'abord",
    'Répondez au quiz pour continuer la vidéo.',
    null,
    'warning',
  ),
  quiz_locked: message(
    'Quiz pas encore ouvert',
    'Terminez les vidéos du chapitre pour débloquer ce quiz.',
  ),
  video_not_ready: message(
    'Vidéo pas encore prête',
    'Elle est en cours de traitement. Réessayez dans un instant.',
    'retry',
    'warning',
  ),
  video_not_replaceable: message(
    'Vidéo déjà prête',
    'Une vidéo prête ne peut pas être remplacée. Ajoutez une nouvelle vidéo.',
  ),
  chapter_end_quiz_exists: message(
    'Quiz de fin déjà présent',
    "Ce chapitre a déjà un quiz de fin. Modifiez-le plutôt que d'en créer un autre.",
  ),
  at_second_out_of_range: message(
    'Moment hors de la vidéo',
    'Choisissez un moment compris dans la durée de la vidéo.',
  ),
  order_mismatch: message(
    'Ordre non enregistré',
    "L'élément est revenu à sa place. Réessayez.",
    'retry',
  ),
  answers_mismatch: message(
    'Le quiz a changé',
    'Ses questions ont été modifiées. Rechargez le quiz et répondez à nouveau.',
    'retry',
  ),
  upload_missing: message(
    'Fichier introuvable',
    "L'envoi n'est pas allé jusqu'au bout. Renvoyez le fichier.",
  ),
  limit_reached: message('Limite atteinte', "Supprimez un élément avant d'en ajouter un autre."),
  idempotency_key_reused: message(
    'Réponses déjà envoyées',
    'Rechargez le quiz pour faire une nouvelle tentative.',
    'retry',
  ),
  request_in_progress: message(
    'Envoi en cours',
    'Votre envoi est en cours de traitement, patientez un instant.',
    null,
    'info',
  ),
  service_unavailable: message(
    'Service momentanément indisponible',
    'Réessayez dans un instant.',
    'retry',
  ),
  internal_error: message('Une erreur est survenue', 'Réessayez dans un instant.', 'retry'),
  route_not_found: message('Page introuvable', 'Ce lien ne mène à aucune page.', 'home'),
  network_error: message(
    'Connexion impossible',
    'Vérifiez votre connexion internet, puis réessayez.',
    'retry',
  ),
};

const isProblemCode = (value: unknown): value is ProblemCode =>
  typeof value === 'string' && Object.hasOwn(problemMessages, value);

/** The generated client throws the problem+json body, or a TypeError when the request never got an answer. */
export function problemCode(error: unknown): ProblemCode {
  if (error instanceof TypeError) return 'network_error';
  if (typeof error === 'object' && error !== null && 'code' in error && isProblemCode(error.code)) {
    return error.code;
  }
  return 'internal_error';
}

export const problemMessage = (error: unknown): ProblemMessage =>
  problemMessages[problemCode(error)];

const retryable: ReadonlySet<ProblemCode> = new Set([
  'network_error',
  'service_unavailable',
  'internal_error',
]);

/** Retry only what may pass a second time (network, 5xx); a 4xx answer stays the same. */
export const shouldRetry = (failureCount: number, error: unknown): boolean =>
  failureCount < 2 && retryable.has(problemCode(error));
