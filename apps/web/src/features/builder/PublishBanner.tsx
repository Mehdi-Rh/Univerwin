import type { AdminCourse, PublishBlocker } from '@univerwin/contracts/types';
import { Info, TriangleAlert } from 'lucide-react';
import { blockerItem, blockersTitle } from './builder-logic';

const amber = 'flex gap-3 rounded-lg bg-amber-50 px-4 py-3.5 text-sm leading-5 text-amber-700';

// A5: the blocker scrolls to its row, which takes focus so keyboard users land there too.
function goTo(anchor: string) {
  const target = document.getElementById(anchor);
  const still = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  target?.scrollIntoView({ block: 'center', behavior: still ? 'auto' : 'smooth' });
  target?.focus({ preventScroll: true });
}

/** Published: changes are live (A4). Draft or archived: what stops publishing, clickable (A5). */
export function PublishBanner({
  course,
  blockers,
}: {
  course: AdminCourse;
  blockers: PublishBlocker[];
}) {
  if (course.status === 'published') {
    return (
      <div
        role="status"
        className="flex gap-2.5 rounded-lg bg-indigo-50 px-3.5 py-3 text-sm text-indigo-800"
      >
        <Info aria-hidden="true" className="mt-0.5 size-4.5 shrink-0" />
        Formation publiée : vos modifications sont visibles tout de suite. Une nouvelle vidéo reste
        cachée aux apprenants jusqu&apos;à ce qu&apos;elle soit prête.
      </div>
    );
  }
  if (blockers.length === 0) return null;
  if (blockers.length === 1 && blockers[0]?.reason === 'course_empty') {
    return (
      <div role="status" className={amber}>
        <TriangleAlert aria-hidden="true" className="mt-0.5 size-4.5 shrink-0" />
        Publication possible dès qu&apos;il y a au moins une vidéo prête.
      </div>
    );
  }
  return (
    <div role="status" className={amber}>
      <TriangleAlert aria-hidden="true" className="mt-0.5 size-4.5 shrink-0" />
      <div>
        <b className="block font-semibold">{blockersTitle(blockers.length)}</b>
        <ul className="mt-1 list-disc ps-4.5">
          {blockers.map((blocker) => {
            const item = blockerItem(blocker, course.chapters);
            const { anchor } = item;
            return (
              <li key={`${blocker.reason}-${blocker.videoId ?? blocker.chapterId ?? ''}`}>
                {anchor ? (
                  <a
                    href={`#${anchor}`}
                    onClick={(event) => {
                      event.preventDefault();
                      goTo(anchor);
                    }}
                    className="text-amber-700 underline underline-offset-2 hover:text-amber-900"
                  >
                    {item.text}
                  </a>
                ) : (
                  item.text
                )}
              </li>
            );
          })}
        </ul>
      </div>
    </div>
  );
}
