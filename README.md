# open-ctf

English | [Türkçe](README.tr.md)

[![Next.js 16](https://img.shields.io/badge/Next.js-16-262d36)](https://nextjs.org)
[![Supabase](https://img.shields.io/badge/Supabase-Postgres%20%2B%20Auth-262d36)](https://supabase.com)
[![TypeScript](https://img.shields.io/badge/TypeScript-5-262d36)](https://www.typescriptlang.org)
[![MIT License](https://img.shields.io/badge/license-MIT-262d36)](LICENSE)

Minimal, self-hosted, white-label platform for jeopardy-style Capture The Flag
events, built with Next.js and Supabase. Runs anywhere Node.js does.

![Landing page](docs/screenshots/home.png)

## Features

- **Challenges:** categories, difficulty levels, files, and free or paid hints.
- **Scoreboard:** public, self-refreshing, with First Blood and a freeze.
- **Admin panel:** event window, submission pause, challenges, players,
  submissions and a log of every admin change.
- **Fair play:** reversible disqualification and solve revocation.
- **Turkish and English:** switched in the header, with times shown in each
  player's own time zone.
- **White-label:** name, images, colors, rules and flag prefix in one file.
- **Portable:** a self-contained Node.js server with no vendor-specific add-ons.

## Screenshots

| Challenges | Challenge detail |
| --- | --- |
| ![Challenge list](docs/screenshots/challenges.png) | ![Challenge with files, hints and the flag form](docs/screenshots/challenge-detail.png) |

| Scoreboard | Admin panel |
| --- | --- |
| ![Scoreboard](docs/screenshots/scoreboard.png) | ![Admin dashboard](docs/screenshots/admin.png) |

## Quick start

Requires Node.js 22.18 or later and a Supabase project.

1. Clone the repository and install the dependencies:

   ```bash
   git clone <repository-url> open-ctf
   cd open-ctf
   npm install
   ```

2. Copy `.env.example` to `.env.local` and fill in every value:

   | Variable | Purpose |
   | --- | --- |
   | `NEXT_PUBLIC_SUPABASE_URL` | Supabase project URL |
   | `NEXT_PUBLIC_SUPABASE_ANON_KEY` | Publishable (anon) key |
   | `SUPABASE_SERVICE_ROLE_KEY` | Server-only key. Never expose it. |
   | `FLAG_PEPPER` | Server-only secret for flag hashes, 32 characters or more |

3. Set up the database as described in [Supabase setup](#supabase-setup).

4. Start the app and open <http://localhost:3000>:

   ```bash
   npm run dev
   ```

5. Register, then make yourself an [admin](#first-admin).

Optionally load the public demo challenges into a development project:

```bash
npm run seed:demo          # show the target project
npm run seed:demo apply
npm run seed:demo remove
```

## Supabase setup

1. In a fresh project, run [`supabase/schema.sql`](supabase/schema.sql) once in
   the SQL Editor, then every file in
   [`supabase/migrations/`](supabase/migrations) in numeric order. To update an
   existing project, run only the migrations it does not have yet.

2. Under **Authentication > URL Configuration**, set the Site URL and add
   `<your origin>/auth/callback` to the redirect URLs
   (`http://localhost:3000/auth/callback` for development).

3. Supabase's built-in email sender only allows a few messages per hour. Turn
   off **Confirm email** for local development, and configure custom SMTP for an
   event.

Accounts cannot be created from the Supabase dashboard's **Add user** form:
signup requires a username and accepted rules.

## First admin

Register normally, then run:

```bash
npm run admin:promote your_username
```

It uses the project in `.env.local` and prints its host. `npm run admin:demote`
reverses it. To use another project, run this in its SQL Editor instead:

```sql
select public.set_user_role('your_username', 'admin');
```

The web app cannot change roles, and the last admin cannot be demoted or deleted.

## Branding

Edit [`src/config/brand.config.ts`](src/config/brand.config.ts): name, default
language, tagline, images, links, flag prefix, colors and rules.

`public/brand/` holds neutral placeholder images. Replace them with your own and
set the path and pixel size under `assets`:

| Entry | Shown in | Placeholder | Size |
| --- | --- | --- | --- |
| `logo` | header and browser tab | `logo.svg` | 128×128 |
| `hero` | landing page | `hero.svg` | 512×256 |
| `notFound` | 404 page and empty states | `not-found.svg` | 207×128 |

- Any format a browser can show works, and any size. Use a square logo.
- Set an entry to `null` to leave that image out.
- Add `pixelated: true` to an entry to keep pixel art sharp.
- The placeholders have the default colors written into them. Changing `palette`
  does not recolor them.
- Artwork you do not want in git can stay in `.local-brand/`, which is ignored.

Changing the flag prefix or `FLAG_PEPPER` invalidates existing flag hashes.

## Languages

Visitors switch between Turkish and English in the header, and a cookie
(`open_ctf_locale`) remembers the choice. URLs do not change.

- Set `defaultLocale` in `brand.config.ts` to `"tr"` or `"en"`. It applies until
  a visitor chooses a language. The browser's language is not used.
- Texts in `brand.config.ts` are either one string for every language or
  `{ tr: "…", en: "…" }`.
- All other texts are in [`src/i18n/messages/`](src/i18n/messages). `npm test`
  checks that both languages have the same keys and placeholders.
- Challenge titles, descriptions, categories and hints appear as entered.
- Confirmation emails are sent by Supabase. Translate them there, under
  **Authentication > Email Templates**.

## Running an event

Admins get an **Admin** link in the header. Everyone else gets a 404 page there.
Times in the panel are UTC, and the event time fields also show each value in
your own time zone.

- **Event:** start and end time, pausing submissions, the scoreboard freeze and
  the live standings. Challenges stay hidden until the event starts.
- **Challenges:** create a draft, set its flag, add hints and files, then publish
  it. A saved flag can be replaced but never shown again. Replacing it keeps
  existing solves. A challenge can have 10 files of up to 50 MB each.
- **Players:** disqualify a player or revoke a single solve. Both can be undone.
- **Submissions:** who submitted a flag, when, and whether it was correct. The
  submitted text is never stored.

A freeze hides later solves from the scoreboard, profiles, First Blood and solve
counts until an admin reveals them. Players still see their own score and solves.
Disqualified players and revoked solves disappear at once, even during a freeze.

Unpublishing a challenge removes it, its hints and its files from every page, and
from all scores. Deleting it also deletes its solves permanently.

## Deployment

`npm run build` creates a self-contained server in `.next/standalone`.
`NEXT_PUBLIC_` variables are fixed at build time. Provide
`SUPABASE_SERVICE_ROLE_KEY` and `FLAG_PEPPER` when the server starts.

Copy `public` to `.next/standalone/public` and `.next/static` to
`.next/standalone/.next/static`, then run `node .next/standalone/server.js`.

A reverse proxy in front of the app must accept request bodies of 50 MB on
`/api/admin/challenges/`, or file uploads fail (`client_max_body_size` in nginx).

## Security

- **Flags** are stored only as `HMAC-SHA256(FLAG_PEPPER, salt || flag)` in a table
  that players cannot access, and are checked only on the server.
- **Rate limit:** each account may submit 5 wrong flags per minute, so flags must
  still be impossible to guess.
- **Database:** row level security on every table, with explicit grants only where
  the browser needs them.
- **Admin access** is checked against the database on every page and API request,
  so a demotion takes effect immediately.
- **Hints:** the text of a locked hint is sent only to admins.
- **Files** are always served as downloads, through signed URLs that expire after
  60 seconds.
- **Public data:** the scoreboard shows usernames, scores and solve times. Player
  profiles require signing in.

Never commit real challenges. The `/private/` folder is ignored by git.

Report vulnerabilities privately, as described in [SECURITY.md](SECURITY.md).

## License

[MIT](LICENSE)
