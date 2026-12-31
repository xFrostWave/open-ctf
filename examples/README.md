# Demo challenges

These challenges and their flags are public. They exist to try out the platform
and must never be part of a real event.

`flagBody` is stored without the flag prefix. The seed script wraps it using
`flagPrefix` from `src/config/brand.config.ts`, and replaces `{{flagPrefix}}` in
descriptions the same way.

`hints` are stored in order. `files` names files in `examples/files/`, which the
seed script uploads to the private `challenge-files` bucket.

Keep real challenges out of git. The `/private/` folder is ignored for that.
