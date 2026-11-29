# portfolio

Personal portfolio of **Niel Adrian Garig**, full-stack developer from Bohol, Philippines.

**Live:** https://nieladrian.vercel.app/

## What makes it different

- **One view at a time.** A sidebar (a menu on phones) moves between Home,
  About, Work, Certificates and Contact. Every view has its own link
  (`#/work`, `#/work/tumbli`), so back/forward and sharing work.
- **Work is an index.** Hovering a project shows a floating preview; each
  project opens on its own page.
- **Live presence.** The sidebar shows how many people are on the site right
  now, as little dot-matrix faces, and which section each of them is reading,
  like the "seen" heads in a group chat. Nobody is identified and nothing is
  stored: each open tab is a random id on a Supabase Realtime Presence channel.
- **Pako, the guide hummingbird.** A little ink hummingbird flies between
  headings, images and buttons and says what to check out next. She flies
  like the real thing: a quick dart, a hover in front of the perch with a
  little bob, then a soft landing. She stands on actual letters: the script
  draws the glyph under her feet and finds the top of its ink. Perched, she
  breathes, blinks, looks around, preens, flicks her tail and sometimes buzzes
  round to face the other way. On a page switch she hops onto the sidebar
  first, then explores the new view; she follows you as you scroll, and a click
  makes her buzz and say something. She keeps close to the reader: while the
  mouse moves she only perches within about 300px of the cursor, and once it
  rests for 7 seconds she may explore the rest of the page. At night (the
  sun/moon switch, top right) she flies home to her nest on the branch in the
  corner and falls asleep, Zzz and all. Perches are plain HTML attributes:
  `data-say="…"` (her line) and optional `data-perch="text|center|start"`.
  Logic in `src/lib/guide.ts`, sprite in `src/components/Bird.tsx`.
- **Pinboard** (`#/board`). An endless board with Niel's pinned photo in the
  middle where visitors leave sticky notes: name (required), message, a paper
  colour, then a click to pin it anywhere. Notes show the author and date,
  update live for everyone (new notes, moves, removals), and the status line
  shows who is on the board and who is writing. No accounts: posting returns a
  token kept in the poster's browser, which lets them move or take down their
  own notes (nobody can edit). An admin code, typed into the name field,
  unlocks moderation; only its bcrypt hash lives in the database. All writes go
  through `board_*` functions with validation and rate limits
  (`supabase/migrations/`).
- **Text comes into focus** word by word as it scrolls into view.
- **Images are built by a swarm of cursors** that reveal them tile by tile.
- Everything respects `prefers-reduced-motion`.

## Design

| Token | Value | Use |
| --- | --- | --- |
| Cream | `#f2ebdc` | Background |
| Ink | `#16130f` | Text, cursors, rules |
| Ember | `#a9441a` | Only the things that should be clicked |

Night mode swaps cream and ink (`#14120e` page, `#ece4d4` text); ember stays.
The choice is remembered and applied before first paint.

Type: [Doto](https://fonts.google.com/specimen/Doto) for the name and numbers,
[Gloock](https://fonts.google.com/specimen/Gloock) for headings,
[Schibsted Grotesk](https://fonts.google.com/specimen/Schibsted+Grotesk) for text,
[Martian Mono](https://fonts.google.com/specimen/Martian+Mono) for labels. All self-hosted.

## Tech stack

- [Vite](https://vite.dev/) + [React](https://react.dev/) + [TypeScript](https://www.typescriptlang.org/)
- [Tailwind CSS v4](https://tailwindcss.com/)
- A tiny hash router (`src/lib/router.ts`), no routing library
- No animation library: one shared `IntersectionObserver` and a canvas per image
- [Supabase Realtime](https://supabase.com/docs/guides/realtime/presence) for presence,
  loaded only after the page is idle (`src/lib/presence.ts`)
- Prerendered at build time (`scripts/prerender.mjs`) with inlined CSS and preloaded fonts
- Deployed on Vercel on every push to `main`

## Getting started

```bash
npm install
npm run dev      # start the dev server
npm run build    # type-check, build and prerender
npm run preview  # preview the production build
npm run lint     # oxlint
```

### Images

Raw images go in `assets-raw/` (not committed). Run `npm run images` to create
AVIF/WebP versions in `public/img/` and update `src/data/images.ts`.

```
assets-raw/
  niel.jpeg                 portrait (turned into an ink/cream duotone)
  projects/<slug>.png       project previews (cropped to 16:10)
  certificates/<slug>.jpg   certificates
```

Content (projects, certificates, stack) lives in `src/data/content.ts`.

## License

[MIT](LICENSE)
