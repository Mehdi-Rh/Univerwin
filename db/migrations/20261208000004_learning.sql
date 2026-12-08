-- migrate:up
CREATE TABLE enrollments (
  id uuid PRIMARY KEY,
  user_id uuid NOT NULL REFERENCES users (id),
  course_id uuid NOT NULL REFERENCES courses (id),
  completed_at timestamptz,
  last_activity_at timestamptz NOT NULL DEFAULT now(),
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT enrollments_user_id_course_id_key UNIQUE (user_id, course_id)
);
CREATE INDEX enrollments_course_id_last_activity_at_idx
  ON enrollments (course_id, last_activity_at DESC);
CREATE TRIGGER enrollments_set_updated_at BEFORE UPDATE ON enrollments
  FOR EACH ROW EXECUTE FUNCTION set_updated_at();

CREATE TABLE video_progress (
  id uuid PRIMARY KEY,
  enrollment_id uuid NOT NULL REFERENCES enrollments (id),
  video_id uuid NOT NULL REFERENCES videos (id),
  last_position numeric(10, 3) NOT NULL DEFAULT 0,
  credited_seconds numeric(10, 3) NOT NULL DEFAULT 0,
  last_seq bigint NOT NULL DEFAULT 0,
  last_report_at timestamptz NOT NULL DEFAULT now(),
  completed_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT video_progress_enrollment_id_video_id_key UNIQUE (enrollment_id, video_id),
  CHECK (last_position >= 0 AND credited_seconds >= 0)
);
CREATE INDEX video_progress_video_id_idx ON video_progress (video_id);
CREATE TRIGGER video_progress_set_updated_at BEFORE UPDATE ON video_progress
  FOR EACH ROW EXECUTE FUNCTION set_updated_at();

-- Insert-only history: no updated_at, never updated.
CREATE TABLE quiz_attempts (
  id uuid PRIMARY KEY,
  enrollment_id uuid NOT NULL REFERENCES enrollments (id),
  quiz_id uuid NOT NULL REFERENCES quizzes (id),
  score integer NOT NULL CHECK (score BETWEEN 0 AND 100),
  passed boolean NOT NULL,
  snapshot jsonb NOT NULL,
  started_at timestamptz NOT NULL,
  submitted_at timestamptz NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  CHECK (submitted_at >= started_at)
);
CREATE INDEX quiz_attempts_enrollment_id_quiz_id_score_idx
  ON quiz_attempts (enrollment_id, quiz_id, score DESC);
CREATE INDEX quiz_attempts_quiz_id_idx ON quiz_attempts (quiz_id);

CREATE TABLE certificates (
  id uuid PRIMARY KEY,
  enrollment_id uuid NOT NULL REFERENCES enrollments (id),
  code text NOT NULL CHECK (code ~ '^[A-Z2-7]{12}$'),
  issued_at timestamptz NOT NULL DEFAULT now(),
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT certificates_enrollment_id_key UNIQUE (enrollment_id),
  CONSTRAINT certificates_code_key UNIQUE (code)
);
CREATE TRIGGER certificates_set_updated_at BEFORE UPDATE ON certificates
  FOR EACH ROW EXECUTE FUNCTION set_updated_at();

-- migrate:down
DROP TABLE certificates;
DROP TABLE quiz_attempts;
DROP TABLE video_progress;
DROP TABLE enrollments;
