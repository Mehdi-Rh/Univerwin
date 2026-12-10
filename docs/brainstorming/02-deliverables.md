# 02 · Deliverable skeletons

Status of each §8 deliverable. Skeletons exist now; content is filled by later tasks.

| # | Deliverable | Where | Status |
|---|---|---|---|
| 1 | Git repo, annex commit format | repo root | exists; commit hook planned (CONVENTIONS check 1) |
| 2 | `docker compose up` starts everything | `compose.yaml` | outline below; file created in the scaffold task |
| 3 | Seed | `apps/api/src/seed` + `seed/media` | outline below |
| 4 | Green tests | beside code + `apps/web/e2e` | rules in CONVENTIONS R-TS-* |
| 5 | README.md | repo root | skeleton created |
| 6 | DESIGN.md (one page) | repo root | skeleton created |

## Docker compose outline
| Service | Image / build | Depends on | Notes |
|---|---|---|---|
| postgres | postgres:17 | – | healthcheck `pg_isready` |
| valkey | valkey/valkey | – | sessions, BullMQ, rate limit, idempotency keys |
| minio | minio/minio | – | console port exposed for review |
| minio-init | minio/mc | minio | creates bucket + CORS for browser PUT; exits |
| migrate | dbmate | postgres healthy | runs migrations; exits |
| seed | api image, seed command | migrate, minio-init | idempotent; uploads seed MP4s; exits |
| api | `apps/api` (HTTP entry) | migrate, valkey, minio | presign host must be reachable from the browser |
| worker | `apps/api` (worker entry) | valkey, postgres, minio | image includes ffprobe |
| web | `apps/web` | api | |

Env via `.env.example` only (R-CD-03).

## Seed outline (FR-OPS-2)
- **Users:** 1 admin, 3 learners
  - learner A: not started anything (fresh state)
  - learner B: mid-course, one in-video quiz failed then retaken
  - learner C: completed one course, certificate issued
- **Course 1 (published):** 2 chapters × 2 videos; one in-video quiz (required), one end-of-chapter quiz (required), one optional quiz
- **Course 2 (published):** 1–2 chapters, both quiz types, a multi-answer question
- **Course 3 (draft):** visible to admin only
- **Media:** 3–4 short real MP4s (20–60 s) in `seed/media`, uploaded to MinIO, durations set, status `ready`
- **Stats realism:** activity spread over the last 14 days so "active 7 days" and drop-off show something
- Seed is re-runnable without duplicates
