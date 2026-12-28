# elyesghazel.ch

Personal site for Elyes Ghazel. Black page, Geist for words, JetBrains Mono for
labels, one copper accent. A circuit board in the hero, a spine that runs into
every project and post, and a few pixel pets. The look is written down in
[`DESIGN.md`](DESIGN.md); the shared kit for the other sites lives in `design/`.

## Stack

React 19 · Vite 7 · Tailwind 4 · TypeScript. No UI kit, no icon library. Two
self-hosted fonts: Geist via `@fontsource-variable/geist`, JetBrains Mono from
`design/fonts/` via `design/tokens.css`. No external font requests. Routing is
a few dozen lines of history API in `src/router.tsx`.

The board, spine and pets are plain TS modules in `src/fx/`, started from a
React effect and torn down on every route change. One rAF loop per page
(`src/lib/ticker.ts`), paused offscreen and in hidden tabs, static with
`prefers-reduced-motion`. Mermaid is only downloaded by posts that need it.

## Routes

```
/                            home
/projects/slideplate         SlidePlate write-up
/projects/stealthy           Stealthy write-up
/projects/tsw25-fahrstand    TSW25 Fahrstand write-up
/blog                        all posts
/blog/<slug>                 one post
```

Project pages and blog posts are markdown files in
`elyesghazel-site/src/markdown/` (`projects/<slug>.md`, `posts/<slug>.md`). A
new file is a new page; posts also appear on `/blog` and on the home page (the
newest one in the hero pill). Block tools for posts (flow diagrams, bar charts, stats, galleries,
terminal transcripts, callouts) are documented in `src/markdown/README.md`.
For a project, also point the matching `work` item in `content.ts` at it. Add
the URL to `public/sitemap.xml` too. Same for blog posts.

## Editing content

**All copy lives in `elyesghazel-site/src/content.ts`** - hero line and stats,
work entries and their buttons, "also built", about paragraphs, stack, contact
links and what each pet says. Edit that file; the components only lay it out.
Long-form text is markdown in `src/markdown/`.

The one exception is `elyesghazel-site/index.html`, which holds the `<title>`
and the meta/OG tags.

## Layout

```
elyesghazel-site/
├── index.html            title + meta tags
├── public/               favicon.svg, robots.txt, sitemap.xml
└── src/
    ├── content.ts        ← every string on the site
    ├── App.tsx           routes
    ├── router.tsx        history API
    ├── styles.css        v5 tokens, nav, spine/pet layers, shared bits
    ├── styles/           home.css, article.css, blocks.css (markdown tools)
    ├── fx/               board, spine (home, post), pets, herd
    ├── lib/ticker.ts     the one rAF loop + listener cleanup
    ├── md/               markdown renderer and block tools
    ├── markdown/         posts/ and projects/ as .md
    └── components/       Home, Article, PostView, ProjectView, BlogIndex, Nav

design/                   tokens.css, components.css, kit.html, fonts/
elyesghazel-site/scripts/build-lab.sh   preview build under a subpath (lab hub)
```

## Local development

Requires Node >= 22 (pnpm 10 refuses anything older).

```sh
cd elyesghazel-site
pnpm install
pnpm dev        # http://localhost:5173
pnpm build      # → dist/
```

No Node on the machine? Build through Docker instead:

```sh
docker run --rm -v "$PWD/elyesghazel-site":/app -w /app node:22-slim \
  sh -c "corepack enable && corepack prepare pnpm@10 --activate && pnpm install && pnpm build"
```

## Deployment

Multi-stage `Dockerfile` (node:22 build → nginx:alpine), fronted by Traefik.
Production is the `web-main-site` container, built from the checkout in
`/opt/docker/websites/main-site`. Push to `main` and it is live within about 6 minutes:
`main-site-deploy.timer` on the server looks every 5 minutes, builds the pushed commit (not the
checkout) and swaps the container. A failed build keeps the old version online.

```sh
journalctl -u main-site-deploy -n 20                  # what happened
sudo systemctl start main-site-deploy                 # deploy now instead of waiting
```

The script is `/opt/docker/scripts/main-site-deploy.sh`. A container built by hand is replaced by
what is on `main` at the next check.

For a preview under a subpath (the lab hub), use
`elyesghazel-site/scripts/build-lab.sh /portfolio/<name>/`.

## Design rules

Kept deliberately narrow so changes stay consistent (details in `DESIGN.md`):

- Black background, white text, greys in between. One accent colour, the
  copper red `#c47070`. Status colours only where something has a state.
- Geist for words, JetBrains Mono for labels and data. Nothing else.
- Hairline borders, rounded corners on media and cards, no shadows, no
  gradients, no purple.
- Real facts only. Hyphens, never em or en dashes. Anywhere.
- Motion is the board, the spine and the pets, one loop, paused when unseen
  and static with `prefers-reduced-motion`. No scroll fade-ins.
- Captions and meta stay at `#8a8a8a` or brighter on `#000`.
