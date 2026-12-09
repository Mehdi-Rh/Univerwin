import { useQuery } from '@tanstack/react-query';
import { learnerGetCourseOptions } from '@univerwin/contracts/query';
import { Navigate, useParams } from 'react-router';
import { LessonOutline } from '../features/player/LessonOutline';
import { ChapterQuiz } from '../features/quiz/ChapterQuiz';
import { afterChapter, findQuiz } from '../features/quiz/quiz-rules';
import { ErrorState, Loading, Skeleton } from '../ui/States';

/** §4.5 quiz page: an in-video quiz opens over its video; an end-of-chapter quiz takes the player's place. */
export function Component() {
  const { id = '', quizId = '' } = useParams();
  const course = useQuery(learnerGetCourseOptions({ path: { courseId: id } }));

  if (course.isPending) {
    return (
      <Loading className="flex flex-col gap-3">
        <Skeleton className="h-64 w-full rounded-xl" />
      </Loading>
    );
  }
  if (!course.data) {
    return <ErrorState error={course.error} onRetry={() => void course.refetch()} />;
  }
  const place = findQuiz(course.data.chapters, quizId);
  if (!place) return <ErrorState error={{ code: 'quiz_not_found' }} />;
  if (place.quiz.placement === 'in_video' && place.quiz.videoId) {
    return <Navigate replace to={`/courses/${id}/videos/${place.quiz.videoId}?quiz=${quizId}`} />;
  }

  return (
    <div className="flex flex-col gap-6 lg:flex-row lg:items-start">
      <div className="flex min-w-0 flex-1 flex-col gap-4">
        <p className="text-[13px] font-medium text-slate-500">
          Chapitre {place.chapterNumber} · {place.chapter.title}
        </p>
        <ChapterQuiz
          key={quizId}
          quizId={quizId}
          courseId={id}
          chapter={place.chapter}
          locked={place.quiz.locked}
          next={afterChapter(id, course.data.chapters, place.chapter.id)}
        />
      </div>
      <LessonOutline course={course.data} videoId="" />
    </div>
  );
}
