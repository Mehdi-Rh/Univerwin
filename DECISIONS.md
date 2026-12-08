# Spec gaps and decisions

The brief leaves some points open. Rather than block on them, I took a decision for each, chosen to stay faithful to the brief's intent. Each one is easy to change if you see it differently.

<!-- TODO (final polish): curated from docs/ASSUMPTIONS.md. One short table: Gap | Decision | Why. Only decisions a reviewer would question (D-01…D-07 + key A-xx). Keep it under one page. -->

| Gap in the brief | Decision | Why |
|---|---|---|
| TODO | TODO | TODO |
| Upload progress vs "no hand-written fetch" | Upload bar uses XHR progress events in one upload hook | The rule covers API data; the upload goes straight to MinIO, and fetch can't report upload progress |
| Playback speed | Speeds up to 2× only | The server credits at most 2× real time; faster would look like lost progress |
