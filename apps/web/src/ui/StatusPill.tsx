import {
  Archive,
  ArrowUp,
  CircleCheck,
  CirclePlay,
  CircleX,
  Clock,
  Flag,
  Pencil,
  CircleAlert,
  type LucideIcon,
} from 'lucide-react';
import { cx } from './cx';

const neutral = 'border border-slate-200 bg-slate-50 text-slate-600';
const success = 'bg-emerald-50 text-emerald-700';
const accent = 'bg-indigo-50 text-indigo-800';
const danger = 'bg-rose-50 text-rose-700';

/** Every state = icon + word, never colour alone (deep review #10). */
const pills = {
  draft: { icon: Pencil, label: 'Brouillon', tone: neutral },
  published: { icon: CircleCheck, label: 'Publiée', tone: success },
  archived: { icon: Archive, label: 'Archivée', tone: neutral },
  uploading: { icon: ArrowUp, label: 'Envoi', tone: accent },
  processing: { icon: Clock, label: 'En traitement', tone: 'bg-amber-50 text-amber-700' },
  ready: { icon: CircleCheck, label: 'Prête', tone: success },
  failed: { icon: CircleAlert, label: 'Échec', tone: danger },
  correct: { icon: CircleCheck, label: 'Juste', tone: success },
  wrong: { icon: CircleX, label: 'Faux', tone: danger },
  required: { icon: Flag, label: 'Requis', tone: accent },
  inProgress: { icon: CirclePlay, label: 'En cours', tone: accent },
} satisfies Record<string, { icon: LucideIcon; label: string; tone: string }>;

export type StatusKind = keyof typeof pills;

export function StatusPill({ kind, label }: { kind: StatusKind; label?: string }) {
  const { icon: Icon, label: word, tone } = pills[kind];
  return (
    <span
      className={cx(
        'inline-flex w-fit items-center gap-1 rounded-full px-2.5 py-0.5 text-[13px] leading-[18px] font-medium whitespace-nowrap',
        tone,
      )}
    >
      <Icon aria-hidden="true" className="size-3.5 shrink-0" />
      {label ?? word}
    </span>
  );
}
