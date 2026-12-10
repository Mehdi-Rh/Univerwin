import type {
  AdminChapterStats,
  AdminQuizStats,
  AdminVideoStats,
} from '@univerwin/contracts/types';
import type { ReactNode } from 'react';
import { Card } from '../../ui/Card';
import { cx } from '../../ui/cx';
import {
  barHeight,
  bucketTitle,
  chapterTitle,
  chartLabel,
  darkBucket,
  dropSentence,
  chapterLabel,
  percentText,
  quizPassText,
  quizTitle,
  type Kpi,
} from './stats-logic';

export function KpiRow({ items }: { items: Kpi[] }) {
  return (
    <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
      {items.map((kpi) => (
        <Card key={kpi.label} className="flex flex-col gap-1 px-5 py-4.5">
          <span className="text-[13px] font-medium text-slate-600">{kpi.label}</span>
          <span className="text-[32px] leading-9 font-bold tabular-nums">{kpi.value}</span>
          <span className="text-[13px] text-slate-600">{kpi.hint}</span>
        </Card>
      ))}
    </div>
  );
}

export function Block({
  id,
  title,
  definition,
  empty,
  children,
}: {
  id: string;
  title: string;
  definition: string;
  empty: boolean;
  children: ReactNode;
}) {
  return (
    <section aria-labelledby={id}>
      <Card className="flex flex-col gap-4 px-6 py-5">
        <div>
          <h2 id={id} className="text-lg leading-[26px] font-semibold">
            {title}
          </h2>
          <p className="mt-0.5 text-[13px] leading-[18px] text-slate-600">{definition}</p>
        </div>
        {empty ? (
          <p className="rounded-lg bg-slate-50 p-4 text-sm text-slate-600">
            Pas encore de données. Les chiffres apparaissent dès le premier apprenant inscrit.
          </p>
        ) : (
          children
        )}
      </Card>
    </section>
  );
}

function Bar({ value }: { value: number }) {
  return (
    <div className="h-2.5 rounded-full bg-slate-200">
      <div className="h-2.5 rounded-sm bg-indigo-600" style={{ inlineSize: `${value}%` }} />
    </div>
  );
}

export function ChapterBars({
  chapters,
  enrolled,
}: {
  chapters: AdminChapterStats[];
  enrolled: number;
}) {
  return (
    <ul className="flex flex-col gap-3">
      {chapters.map((chapter, index) => (
        <li
          key={chapter.chapterId}
          title={chapterTitle(index, chapter.title, chapter.completed, enrolled)}
          className="grid grid-cols-[1fr_auto] items-center gap-x-4 gap-y-1 sm:grid-cols-[220px_1fr_140px]"
        >
          <span className="text-sm">{chapterLabel(index, chapter.title)}</span>
          <span className="text-end text-sm tabular-nums sm:order-last">
            <b className="font-semibold">
              {chapter.completed} / {enrolled}
            </b>{' '}
            <span className="text-slate-600">· {percentText(chapter.completionRate)}</span>
          </span>
          <div className="col-span-2 sm:col-span-1">
            <Bar value={chapter.completionRate ?? 0} />
          </div>
        </li>
      ))}
    </ul>
  );
}

function QuizCard({ quiz }: { quiz: AdminQuizStats }) {
  return (
    <li className="flex flex-col gap-2 border-t border-slate-200 py-3.5">
      <span className="text-[15px] font-medium">{quiz.title}</span>
      {quiz.attempted === 0 ? (
        <p className="text-[13px] text-slate-600">Pas encore de données : aucune tentative.</p>
      ) : (
        <>
          <div
            title={quizTitle(quiz)}
            className="grid grid-cols-[1fr_auto] items-center gap-4 sm:grid-cols-[1fr_140px]"
          >
            <Bar value={quiz.passRate ?? 0} />
            <span className="text-end text-sm tabular-nums">
              <b className="font-semibold">{quizPassText(quiz)}</b>{' '}
              <span className="text-slate-600">réussi · {percentText(quiz.passRate)}</span>
            </span>
          </div>
          {quiz.mostMissed && (
            <p className="text-[13px] text-slate-700">
              Question la plus ratée : <q>{quiz.mostMissed.prompt}</q> ·{' '}
              {percentText(quiz.mostMissed.correctRate)} de bonnes réponses
            </p>
          )}
        </>
      )}
    </li>
  );
}

export function QuizCards({ quizzes }: { quizzes: AdminQuizStats[] }) {
  return (
    <ul className="flex flex-col">
      {quizzes.map((quiz) => (
        <QuizCard key={quiz.quizId} quiz={quiz} />
      ))}
    </ul>
  );
}

function DropChart({ video }: { video: AdminVideoStats }) {
  const buckets = video.dropOff;
  const dark = darkBucket(buckets);
  return (
    <li className="flex flex-col gap-2 border-t border-slate-200 py-3.5">
      <span className="text-[15px] font-medium">{video.title}</span>
      {video.started === 0 ? (
        <p className="text-[13px] text-slate-600">
          Pas encore de données : personne n’a démarré cette vidéo.
        </p>
      ) : (
        <>
          <div role="img" aria-label={chartLabel(buckets)} className="flex h-32 items-end gap-1.5">
            {buckets.map((count, index) => (
              <div
                key={index}
                title={bucketTitle(index, count)}
                className="flex h-full flex-1 flex-col items-center justify-end gap-1"
              >
                <span className="text-xs tabular-nums text-slate-700">{count}</span>
                <div
                  className={cx(
                    'w-full rounded-t-sm',
                    index === dark ? 'bg-indigo-900' : 'bg-indigo-400',
                  )}
                  style={{ blockSize: `${barHeight(count, buckets) * 0.8}%` }}
                />
              </div>
            ))}
          </div>
          <div aria-hidden="true" className="flex gap-1.5 text-xs text-slate-600 tabular-nums">
            {buckets.map((_, index) => (
              <span key={index} className="flex-1 text-center">
                {index * 10}
              </span>
            ))}
          </div>
          <p className="text-[13px] text-slate-700">{dropSentence(buckets)}</p>
        </>
      )}
    </li>
  );
}

export function DropCharts({ videos }: { videos: AdminVideoStats[] }) {
  return (
    <ul className="flex flex-col">
      {videos.map((video) => (
        <DropChart key={video.videoId} video={video} />
      ))}
    </ul>
  );
}
