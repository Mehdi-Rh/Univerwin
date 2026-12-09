import { sql } from 'kysely';
import type { Database } from '../../shared/db/db.js';

export interface MostMissedRow {
  quizId: string;
  questionId: string;
  prompt: string;
  correct: number;
  answered: number;
}

// A-17 from the snapshots only: lowest correct share over every attempt, ties by question order;
// the prompt is the one shown in the latest attempt, so a later edit of the question changes nothing.
export async function mostMissed(db: Database, quizIds: string[]): Promise<MostMissedRow[]> {
  if (quizIds.length === 0) return [];
  const { rows } = await sql<MostMissedRow>`
    with answers as (
      select a.quiz_id, a.submitted_at, q.question, q.position
      from quiz_attempts a
      cross join lateral jsonb_array_elements(a.snapshot -> 'questions') with ordinality as q (question, position)
      where a.quiz_id in (${sql.join(quizIds)})
    ), per_question as (
      select quiz_id, question ->> 'questionId' as question_id,
        (array_agg(question ->> 'prompt' order by submitted_at desc))[1] as prompt,
        count(*) filter (where (question ->> 'correct')::boolean)::int as correct,
        count(*)::int as answered,
        min(position) as position
      from answers
      group by quiz_id, question ->> 'questionId'
    )
    select distinct on (quiz_id) quiz_id, question_id, prompt, correct, answered
    from per_question
    order by quiz_id, correct::numeric / answered, position`.execute(db);
  return rows;
}
