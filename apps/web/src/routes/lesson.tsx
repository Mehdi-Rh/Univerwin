import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  learnerEnrollMutation,
  learnerGetCourseOptions,
  learnerGetCourseQueryKey,
  learnerGetPlaybackOptions,
} from '@univerwin/contracts/query';
import type { LearnerQuizMarker } from '@univerwin/contracts/types';
import { CirclePlay, Lock } from 'lucide-react';
import { useNavigate, useParams, useSearchParams } from 'react-router';
import { problemCode, problemMessage } from '../api/problem-messages';
import { formatClock } from '../features/courses/next-action';
import { findLesson, nextItem, requestedSecond } from '../features/player/lesson-state';
import { LessonOutline } from '../features/player/LessonOutline';
import { VideoPlayer } from '../features/player/VideoPlayer';
import { Button } from '../ui/Button';
import { Card } from '../ui/Card';
import { ErrorState, Loading, Skeleton } from '../ui/States';
import { toasts } from '../ui/toast-store';

/** Board 14 "Chargement · leçon": the video frame and two text lines. */
function LessonSkeleton() {
  return (
    <Loading className="flex flex-col gap-3">
      <Skeleton className="aspect-video w-full rounded-xl" />
      <Skeleton className="h-3.5 w-2/5" />
      <Skeleton className="h-5 w-[70%]" />
    </Loading>
  );
}

/** `not_enrolled` (P-11): same message, with the enrol button instead of a dead end. */
function EnrolCard({ courseId, error }: { courseId: string; error: unknown }) {
  const queryClient = useQueryClient();
  const { title, detail } = problemMessage(error);
  const enroll = useMutation({
    ...learnerEnrollMutation(),
    onSuccess: () => queryClient.invalidateQueries(),
    onError: (failure) => toasts.showProblem(failure),
  });
  return (
    <Card role="alert" className="flex flex-col items-center gap-2 px-6 py-8 text-center">
      <Lock aria-hidden="true" className="size-6 text-slate-500" />
      <h2 className="mt-1 text-lg font-semibold">{title}</h2>
      <p className="mb-2 text-[15px] text-slate-600">{detail}</p>
      <Button loading={enroll.isPending} onClick={() => enroll.mutate({ path: { courseId } })}>
        <CirclePlay aria-hidden="true" className="size-5" />
        S'inscrire et commencer
      </Button>
    </Card>
  );
}

/** §4.3 lesson: the player, where the video sits in the course, and the plan (boards 5 and 6). */
export function Component() {
  const { id = '', videoId = '' } = useParams();
  const [search] = useSearchParams();
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const courseKey = learnerGetCourseQueryKey({ path: { courseId: id } });
  const course = useQuery(learnerGetCourseOptions({ path: { courseId: id } }));
  const playback = useQuery({
    ...learnerGetPlaybackOptions({ path: { videoId } }),
    // The player keeps its own state; a new signed URL is asked only when the old one fails.
    staleTime: Infinity,
    gcTime: 0,
  });

  if (course.isPending || playback.isPending) return <LessonSkeleton />;
  // Data kept from an earlier load wins over a failed refetch, so the player stays mounted.
  if (!playback.data) {
    return problemCode(playback.error) === 'not_enrolled' ? (
      <EnrolCard courseId={id} error={playback.error} />
    ) : (
      <ErrorState error={playback.error} onRetry={() => void playback.refetch()} />
    );
  }
  if (!course.data) {
    return <ErrorState error={course.error} onRetry={() => void course.refetch()} />;
  }
  const place = findLesson(course.data.chapters, videoId);
  if (!place) return <ErrorState error={{ code: 'video_not_found' }} />;

  // Task 25 replaces this hand-over with the quiz overlay.
  const openQuiz = (marker: LearnerQuizMarker) =>
    toasts.show({
      tone: 'warning',
      title: "Quiz à faire d'abord",
      detail: `Répondez au quiz à ${formatClock(marker.atSecond)} pour continuer la vidéo.`,
      action: {
        label: 'Ouvrir le quiz',
        onClick: () => void navigate(`/courses/${id}/quizzes/${marker.quizId}`),
      },
    });

  return (
    <div className="flex flex-col gap-6 lg:flex-row lg:items-start">
      <div className="flex min-w-0 flex-1 flex-col gap-4">
        <VideoPlayer
          key={videoId}
          playback={playback.data}
          courseId={id}
          poster={course.data.coverUrl}
          requestedStart={requestedSecond(search.get('t'))}
          next={nextItem(id, course.data.chapters, videoId)}
          onQuiz={openQuiz}
          onValidated={() => void queryClient.invalidateQueries({ queryKey: courseKey })}
          refreshUrl={async () => (await playback.refetch()).data?.url ?? null}
        />
        <div>
          <p className="text-[13px] font-medium text-slate-500">
            Chapitre {place.chapterNumber} · {place.chapter.title}
          </p>
          <h1 className="mt-0.5 text-[28px] leading-[34px] font-bold tracking-tight">
            {place.video.title}
          </h1>
          <p className="mt-1.5 text-sm text-slate-600 max-lg:hidden">
            Vidéo validée à 90 % de visionnage. Les quiz s'ouvrent dans la vidéo, au moment prévu.
          </p>
        </div>
      </div>
      <LessonOutline course={course.data} videoId={videoId} />
    </div>
  );
}
