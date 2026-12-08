-- migrate:up
CREATE TABLE courses (
  id uuid PRIMARY KEY,
  title text NOT NULL CHECK (char_length(title) BETWEEN 1 AND 200),
  description text NOT NULL CHECK (char_length(description) BETWEEN 1 AND 5000),
  cover_key text CHECK (char_length(cover_key) BETWEEN 1 AND 500),
  status text NOT NULL DEFAULT 'draft' CHECK (status IN ('draft', 'published', 'archived')),
  published_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  deleted_at timestamptz,
  CHECK (status = 'draft' OR published_at IS NOT NULL)
);
CREATE INDEX courses_catalogue_idx ON courses (published_at DESC, id)
  WHERE status = 'published' AND deleted_at IS NULL;
CREATE TRIGGER courses_set_updated_at BEFORE UPDATE ON courses
  FOR EACH ROW EXECUTE FUNCTION set_updated_at();

CREATE TABLE chapters (
  id uuid PRIMARY KEY,
  course_id uuid NOT NULL REFERENCES courses (id),
  title text NOT NULL CHECK (char_length(title) BETWEEN 1 AND 200),
  position integer NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  deleted_at timestamptz
);
CREATE INDEX chapters_course_id_idx ON chapters (course_id);
CREATE UNIQUE INDEX chapters_course_id_position_key ON chapters (course_id, position)
  WHERE deleted_at IS NULL;
CREATE TRIGGER chapters_set_updated_at BEFORE UPDATE ON chapters
  FOR EACH ROW EXECUTE FUNCTION set_updated_at();

CREATE TABLE videos (
  id uuid PRIMARY KEY,
  chapter_id uuid NOT NULL REFERENCES chapters (id),
  title text NOT NULL CHECK (char_length(title) BETWEEN 1 AND 200),
  position integer NOT NULL,
  status text NOT NULL DEFAULT 'uploading'
    CHECK (status IN ('uploading', 'processing', 'ready', 'failed')),
  storage_key text CHECK (char_length(storage_key) BETWEEN 1 AND 500),
  duration_seconds numeric(10, 3),
  size_bytes bigint,
  failure_reason text CHECK (char_length(failure_reason) BETWEEN 1 AND 500),
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  deleted_at timestamptz,
  -- IS NOT NULL is explicit: a NULL comparison would make the CHECK pass.
  CHECK (
    status <> 'ready'
    OR (storage_key IS NOT NULL AND duration_seconds IS NOT NULL AND duration_seconds > 0)
  ),
  -- Target of the quizzes composite FK: an in-video quiz stays in its video's chapter.
  CONSTRAINT videos_id_chapter_id_key UNIQUE (id, chapter_id)
);
CREATE INDEX videos_chapter_id_idx ON videos (chapter_id);
CREATE UNIQUE INDEX videos_chapter_id_position_key ON videos (chapter_id, position)
  WHERE deleted_at IS NULL;
CREATE TRIGGER videos_set_updated_at BEFORE UPDATE ON videos
  FOR EACH ROW EXECUTE FUNCTION set_updated_at();

CREATE TABLE quizzes (
  id uuid PRIMARY KEY,
  chapter_id uuid NOT NULL REFERENCES chapters (id),
  title text NOT NULL CHECK (char_length(title) BETWEEN 1 AND 200),
  placement text NOT NULL CHECK (placement IN ('in_video', 'chapter_end')),
  video_id uuid,
  at_second integer,
  pass_score integer NOT NULL CHECK (pass_score BETWEEN 0 AND 100),
  required boolean NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  deleted_at timestamptz,
  CHECK (
    (placement = 'in_video' AND video_id IS NOT NULL AND at_second IS NOT NULL AND at_second >= 0)
    OR (placement = 'chapter_end' AND video_id IS NULL AND at_second IS NULL)
  ),
  CONSTRAINT quizzes_video_id_chapter_id_fkey FOREIGN KEY (video_id, chapter_id)
    REFERENCES videos (id, chapter_id) ON UPDATE CASCADE
);
CREATE INDEX quizzes_chapter_id_idx ON quizzes (chapter_id);
CREATE INDEX quizzes_video_id_chapter_id_idx ON quizzes (video_id, chapter_id);
CREATE UNIQUE INDEX quizzes_chapter_end_key ON quizzes (chapter_id)
  WHERE placement = 'chapter_end' AND deleted_at IS NULL;
CREATE UNIQUE INDEX quizzes_video_id_at_second_key ON quizzes (video_id, at_second)
  WHERE deleted_at IS NULL;
CREATE TRIGGER quizzes_set_updated_at BEFORE UPDATE ON quizzes
  FOR EACH ROW EXECUTE FUNCTION set_updated_at();

CREATE TABLE questions (
  id uuid PRIMARY KEY,
  quiz_id uuid NOT NULL REFERENCES quizzes (id),
  prompt text NOT NULL CHECK (char_length(prompt) BETWEEN 1 AND 1000),
  position integer NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  deleted_at timestamptz
);
CREATE INDEX questions_quiz_id_idx ON questions (quiz_id);
CREATE UNIQUE INDEX questions_quiz_id_position_key ON questions (quiz_id, position)
  WHERE deleted_at IS NULL;
CREATE TRIGGER questions_set_updated_at BEFORE UPDATE ON questions
  FOR EACH ROW EXECUTE FUNCTION set_updated_at();

CREATE TABLE options (
  id uuid PRIMARY KEY,
  question_id uuid NOT NULL REFERENCES questions (id),
  label text NOT NULL CHECK (char_length(label) BETWEEN 1 AND 500),
  is_correct boolean NOT NULL,
  position integer NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  deleted_at timestamptz
);
CREATE INDEX options_question_id_idx ON options (question_id);
CREATE UNIQUE INDEX options_question_id_position_key ON options (question_id, position)
  WHERE deleted_at IS NULL;
CREATE TRIGGER options_set_updated_at BEFORE UPDATE ON options
  FOR EACH ROW EXECUTE FUNCTION set_updated_at();

-- migrate:down
DROP TABLE options;
DROP TABLE questions;
DROP TABLE quizzes;
DROP TABLE videos;
DROP TABLE chapters;
DROP TABLE courses;
