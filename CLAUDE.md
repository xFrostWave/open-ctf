@AGENTS.md

# open-ctf

Open-source, white-label Capture The Flag platform. The rules below are strict.

## Stack & Portability

- Next.js App Router, TypeScript, Tailwind CSS.
- Supabase for Auth, PostgreSQL, Realtime and Storage.
- No Vercel-specific add-ons or APIs. The app builds with `output: "standalone"` and must run on Docker or a VPS.

## White-Label Architecture

- Never hardcode the club name, logo, image paths, colors or flag prefix. Read all branding from `src/config/brand.config.ts`.
- Event dates, the submission pause and the scoreboard freeze live in the `event_settings` table. Admins change them in `/admin`.
- Never commit real event challenges or flags to git. Only keep 2–3 public demo challenges under `examples/`.

## Localization

- Every visible text exists in Turkish and English: `src/i18n/messages/tr.ts` and `en.ts`. Never write UI text in components.
- Server code uses `getI18n()`, Client Components `useI18n()`, or `useAdminI18n()` below `/admin`. Admin messages must not be sent to players.
- Club texts in `brand.config.ts` are `LocalizedText`; read them with `localize()`.
- Keep CTF terms in English in Turkish text: flag, First Blood, challenge, admin, slug. Placeholders never take a Turkish suffix.
- API errors are an `ErrorCode` with a message in both dictionaries. Never build error text in a handler.
- Public and player pages show times with `<LocalTime>`. Admin pages show UTC.

## Security Rules

### Flags

- Store flags only as salted hashes (`FLAG_PEPPER` + per-challenge salt) in the server-only `challenge_secrets` table, which regular users cannot access.
- Verify flags strictly in server-side Route Handlers using `SUPABASE_SERVICE_ROLE_KEY`, with per-user rate limiting.
- `SUPABASE_SERVICE_ROLE_KEY` and `FLAG_PEPPER` must never reach client code or carry the `NEXT_PUBLIC_` prefix.

### Database

Automatic Data API access for new tables is disabled and auto-RLS is enabled.

- `supabase/schema.sql` is the frozen baseline. Every later change is a new numbered file in `supabase/migrations/`.
- Write strict RLS policies for every table.
- Revoke `EXECUTE` on new functions from `PUBLIC`, `anon` and `authenticated`: Postgres grants it by default.
- Grant `anon` / `authenticated` permissions explicitly, and only on client-facing tables.
- Server-only tables (such as `challenge_secrets`) get no `anon` / `authenticated` grants. `service_role` has no default grants either, so grant it explicitly on every table that server code accesses: it bypasses RLS, not table privileges.

### Admin

- Every `/admin` page calls `requireAdmin()` itself; layouts are not a security boundary. Every `/api/admin` handler is wrapped in `adminRoute()`.
- Every admin write is one `admin_*` SQL function that calls `assert_admin()` and `write_audit()` in the same transaction.
- Never put flags, hashes or hint text in audit details, logs or responses to the admin panel (hint text in the hint editor is the only exception).
- Admin roles change only through `npm run admin:promote` / `admin:demote`, never through the web app.
- Public results must respect the scoreboard freeze: read them through `public_cutoff()`.

### Input & Auth

- Usernames and team names must match `^[a-zA-Z0-9_]{3,24}$`.
- Never use `dangerouslySetInnerHTML`.
- Rely exclusively on Supabase Auth.

## UI Design Rules (No AI Slop)

Handcrafted, understated editorial and Unix/technical documentation style.
Density comes from real data (counts, points, timestamps, rules), never filler.

### Forbidden

- Purple-blue or cyan-magenta gradients, neon glow `box-shadow`, drop shadows, radial blur blobs.
- Glassmorphism (`backdrop-filter: blur`).
- Pill or balloon buttons: no `rounded-full` on interactive elements.
- Bouncy or scaling hover animations (`translateY`, `scale`) and opacity hovers.
- Generic marketing copy, decorative emojis, cluttered badge stacks.

### Mandatory

- 4+1 color tokens from `src/config/brand.config.ts`: `background` (`#0b0d10`), `surface`, `border`, text tiers (`foreground`, `muted`) and one ice-blue `accent` (`#58a6ff`). `danger` exists only for error text. No other colors in components.
- Flat matte surfaces, crisp `1px` borders, `0px`–`4px` radius.
- Serif headings, sans-serif body, monospace for metadata, points, timestamps and flags.
- Hover states change color or border only.
- Copy reads like a technical log: direct, specific, short.

### Brand assets

- Image paths come from `brandConfig.assets`. Every asset may be `null`, and the layout must still work.
- The files in `public/brand/` are neutral placeholders. Never commit a real club's logo or artwork; keep it in the ignored `.local-brand/` folder.
- Set `pixelated: true` on pixel art shown at or above its native size. No shadows, glow or masks.

## Commands

- `npm run dev` — development server
- `npm run build` — production build
- `npm run lint` — ESLint
- `npm test` — dictionary and formatting tests
