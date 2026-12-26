# elyesghazel.ch design

The shared look of the elyesghazel sites (ops dashboard, lab hub, login
pages, small tools), plus the portfolio's own v5 look at the end.

Two layers:

- **The kit** (`design/`) - mono, dense, nearly square. Every tool uses it, and
  most of this file describes it.
- **The portfolio** (`elyesghazel-site/`) - since v5 it has its own look on top
  of the kit's tokens: Geist for words, a circuit-board hero, a spine and pixel
  pets. Those styles live only in `elyesghazel-site/src/styles*`, never in
  `design/`, so the tools don't change. See [Portfolio v5](#portfolio-v5).

- `design/tokens.css` - colours (dark and light), type scale, spacing, motion,
  `@font-face`. The single source of truth. The portfolio imports it for the
  mono font and overrides the colours it needs on `html[data-theme]`.
- `design/fonts/` - JetBrains Mono, variable, latin + latin-ext, normal + italic.
  Self-hosted, OFL licence alongside.
- `design/components.css` - every component as plain CSS classes, for HTML
  tools that don't use React or Tailwind.
- `design/kit.html` - all components on a mock, dense ops dashboard. Open it to
  check a change in both themes before shipping it.

For a plain HTML tool, copy the `design/` folder next to the page and:

```html
<html lang="en">
<head>
  <meta name="color-scheme" content="dark light">
  <link rel="stylesheet" href="design/tokens.css">
  <link rel="stylesheet" href="design/components.css">
</head>
<body class="dense">
```

## The idea in one paragraph

Terminal type, one quiet colour. A black page, a single monospace family,
white for what matters, three greys for everything else, and a muted red that
only ever marks the one thing you should look at. Calm, centered, nothing that moves unless you do. It should
look like the person runs his own server and solders his own boards, without
any of the decoration saying so.

## Colour

All values live in `tokens.css`. Use the variables, never the hex.

| token | dark | light | use |
|---|---|---|---|
| `--bg` | `#000000` | `#fafafa` | page |
| `--bg-raised` | `#0f0f0f` | `#ffffff` | cards, header, toasts, tables |
| `--bg-sunken` | `#050505` | `#f2f2f2` | inputs, inline code |
| `--bg-hover` | `#1a1a1a` | `#ebebeb` | row and button hover |
| `--ink` | `#ffffff` | `#0a0a0a` | headings, values, primary button, active nav |
| `--body` | `#dcdcdc` | `#2b2b2b` | running text |
| `--dim` | `#a6a6a6` | `#555555` | secondary text, nav, row labels |
| `--faint` | `#8a8a8a` | `#707070` | captions, meta, the `//` (still AA on `--bg`) |
| `--rule` | `#333333` | `#d4d4d4` | hairlines, card borders (visible, not loud) |
| `--rule-strong` | `#666666` | `#888888` | input and button borders, hovered cards (min 3:1 on every bg) |
| `--accent` | `#c47070` | `#a94848` | the one colour |

**The accent** is a muted brick red. It marks *one* thing at a time: a link
inside prose (SlidePlate in the about text), the "now" dot, the `.ch` of the
wordmark on hover, the current item on a timeline. It is never a button fill,
never a background, never a status.

**Status colours** are for state in tools and nothing else:

| token | dark | light | means |
|---|---|---|---|
| `--ok` | `#6cc28a` | `#1e7a44` | running, passed, done |
| `--warn` | `#d9ad5b` | `#8f5f00` | degraded, slow, needs a look soon |
| `--bad` | `#ff5f56` | `#d0201f` | down, failed, destructive action |
| `--info` | `#74a7e6` | `#1f5fb4` | in progress, neutral news |

Each has a `-soft` partner (12 % alpha) for tag fills and hover washes. `--bad`
is deliberately louder and more orange than `--accent` so the two never get
confused: the accent is calm, `--bad` is an alarm. Status is never shown by
colour alone: tags carry a dot *and* a word, table rows get a left bar.

The Stealthy page keeps its own two highlight colours (`--key` green and
`--hw` amber) for keywords in the write-up. They stay on that page.

## Type

One family: **JetBrains Mono**, self-hosted, variable weight. No second font,
no system fallback chosen on purpose (the stack after it is only a safety net).
Ligatures are off in running text (`font-feature-settings: "calt" 0`), so `->`
stays two characters.

| token | size | use |
|---|---|---|
| `--fs-3xl` | 44 | the name on the home page, and nothing else |
| `--fs-2xl` | 34 | project title, phone-size name |
| `--fs-xl` | 26 | stat values, page titles in tools, the contact email |
| `--fs-lg` | 20 | card titles |
| `--fs-md` | 17 | lede paragraph, hero line |
| `--fs-base` | 15.5 | site body |
| `--fs-sm` | 13.5 | tool body (`.dense`), buttons, inputs, notes |
| `--fs-xs` | 12 | section labels, tags, captions, stat labels |
| `--fs-2xs` | 11 | table headers, `kbd` |

- Weight stays at 400. Hierarchy comes from size, colour (`--ink` vs `--dim`)
  and space. 500 is allowed for a bold lead-in inside a callout.
- Big text gets `--tracking-tight` (-0.02em). Section labels get
  `--tracking-label` (0.2em) and uppercase. Nothing else is tracked.
- Body line height 1.72 on the site, 1.55 in `.dense` tools.
- Numbers that change or line up use `tabular-nums` (`.num`).
- Lowercase is the house voice for UI copy: nav, buttons, labels, tags
  ("see the work", "run backup"). Sentences in prose are normal case.
  Hyphens, never em or en dashes.

## Space and layout

4 px base: `--sp-1` 4, `-2` 8, `-3` 12, `-4` 16, `-5` 20, `-6` 24, `-8` 32,
`-10` 40, `-12` 48, `-16` 64, `-20` 80, `-24` 96.

- **Pages:** one centered column, 24 px side padding, `--measure` 42 rem.
  Sections 80-112 px apart. (The portfolio has its own grid, see below.)
- **Tools:** `--measure-wide` 72 rem, `.grid-main` puts a 20 rem side column
  next to the main one from 960 px up. Sections 48 px apart.
- Corners nearly square: 2 px on controls and tags, 4 px on cards and toasts.
  Only dots and the switch are round.
- Borders are 1 px hairlines in `--rule`. Shadows exist only on floating things
  (toasts) via `--shadow-pop`.

## Components

Class names below are from `components.css`. The portfolio does not use them
since v5.

### Header and wordmark

Sticky, 52 px, `--bg` at 85 % with a 4 px blur and a hairline under it.
Wordmark on the left: the domain in `--ink` with the TLD in `--faint`; the TLD
turns `--accent` on hover. Tools prefix their subdomain in `--dim`:
`<span class="sub">ops.</span>elyesghazel<span class="tld">.ch</span>`.

### Logo

The mark is `eg.`: JetBrains Mono Bold, white on a black square, the period
in `--accent` like a full stop after the name. It is the favicon and app icon
of every elyesghazel site. Where there is room, the text wordmark above is the
logo and the mark stays out of the way. Files and rules: `design/logo/README.md`.

### Nav

Lowercase words in `--dim`, 20 px apart, right-aligned. Hover goes to `--ink`.
The current one is `--ink` with a 1 px underline at the header's bottom edge
(`aria-current`). On a phone the site swaps the nav for a `menu` text button
that opens a full-width list of `// section` rows; tool UIs let the nav scroll
sideways.

### Theme toggle

A 15 px circle, half filled, in a 36 px hit area. Rotates 180° on hover.
Contract shared by every site: `data-theme="dark|light"` on `<html>`, choice
saved in `localStorage.theme`, no attribute means "follow the OS". Read it in
a tiny inline script in `<head>` before CSS loads, so there is no flash.

### Section label

`// ABOUT ----------------------- aside`

```html
<h2 class="section-label"><span class="slashes">//</span> containers <span class="aside">40 total</span></h2>
```

12 px, uppercase, 0.2em tracking, `--ink`; the slashes `--faint`; a hairline
fills the rest of the row; an optional lowercase aside sits at the far end.
This is the signature element. Use it for every section, and nothing else
should look like it. (It is `.section-label`, not `.label`: mermaid and other
libraries use `.label` internally.)

### Buttons

36 px tall (28 px `.btn-sm`), 2 px radius, lowercase.

- `.btn-primary` - `--ink` fill, `--bg` text. One per view.
- `.btn` (secondary) - `--rule-strong` border, transparent; border goes `--ink` on hover.
- `.btn-danger` - `--bad` text and border, `--bad-soft` wash on hover. Only for
  destructive actions, and ask before doing them.
- `.btn-ghost` - no border, `--dim` text. Cancel, dismiss.

An arrow inside a button (`<span class="arr">&rarr;</span>`) nudges 3 px in
its direction on hover. Disabled is 40 % opacity.

### Inputs

`.input`, `.select`, `.textarea` in a `.field` with a small `--dim` label above
and an optional `.hint` below. 36 px, `--bg-sunken` fill, `--rule-strong`
border, `--ink` border on focus (no glow). Error: `.field.is-bad` turns the
border and hint `--bad`, and the hint says what to fix. `.search` adds a `/`
prefix. `.check` (square, filled with an inner square) and `.switch` (the only
pill) for booleans.

### Tags

22-24 px, 2 px radius, 12 px text. Neutral tags are a `--rule` outline with
`--dim` text (tech stacks, kinds on the timeline). Status tags (`.ok`, `.warn`,
`.bad`, `.info`) drop the outline for a soft fill, tint the text and lead with
a dot. `.accent` is for "now" or "new", once per view.

### Tables and lists

- `.table` in a `.table-wrap` card: 11 px uppercase headers in `--faint`,
  hairline rows, `--bg-hover` on hover, numbers right-aligned and tabular,
  the name column in `--ink`. A failing row gets `.is-bad`: a 2 px `--bad`
  bar on its left edge.
- `.kv` - key/value rows with a 9 rem `--dim` key column (the site's stack list).
- `.rows` - clickable rows: label, value, trailing arrow that nudges on hover
  (the site's contact links).

### Stat blocks

A row of cells divided by hairlines, top and bottom rule, no boxes. Value
26 px in `--ink` (a unit in `<small>` `--faint`), label 12 px `--faint` under
it, an optional `.stat-delta` in a status colour. Two per row on a phone.
`.meter` is a 4 px bar for one ratio (disk, quota), coloured by status.

### Timeline / log

A hairline down the left, a 9 px round node per entry, nodes in status
colours (`.log` / `.log-item`): an event feed.

### Cards

`--bg-raised`, `--rule` border, 4 px radius, 20-32 px padding. Link cards
lighten their border to `--rule-strong` on hover and their title underline
draws in. Image in a card: full bleed at the top with a hairline under it,
scales 2.5 % over 700 ms on hover.

### Callouts

A `--bg-raised` box with a 2 px left border in a status colour, a dot and a
bold lead-in: "**jellyfin is down.** Out of memory, three restarts." For
things that need attention on a page, not for decoration.

### Toasts

Bottom-center, one at a time, `--bg-raised`, `--rule-strong` border, a status
dot, plain lowercase sentence, gone after ~2.6 s. Fades and rises 10 px in.
An action button (`retry`) is allowed; nothing else.

### Empty states

A dashed `--rule-strong` box, centered: `// --` in `--faint`, one line in
`--ink` saying what's missing, a `.hint` saying why it matters, one small
button to fix it.

### Links

- `.link` - `--ink`, underline draws left-to-right on hover (200 ms).
- `.link-accent` - for links inside running prose: `--accent`, always underlined.
- External links end in `↗`, internal ones in `→`, back links start with `←`.

## Motion

Short and plain: 120 ms for colour, 200 ms for underlines and arrow nudges.
All of it honours `prefers-reduced-motion`.

## Gradients

Optional, not part of the default look: no page needs one, and tools don't use
them. `design/gradients.css` has ten (`.grad.grad-riptide`, stops in
`--grad-riptide`), previewed in `design/gradients.html`. For a hero, cover or
promo where a picture would otherwise go. One per page.

## Do

- Start from black (or `#fafafa`), mono, one column. Add only what earns it.
- Put a `// label` above every section.
- Let `--ink` vs `--dim` vs `--faint` carry hierarchy before reaching for size.
- Use the accent once per view, for the thing that is "now" or "mine".
- Pair every status colour with a word or a dot.
- Write UI copy short and lowercase: "run backup", "4m 12s", "no restore tests yet".
- Check both themes and a 390 px phone before shipping.

## Don't

- No second typeface, no Google Fonts, no icon font. A unicode arrow does it.
- No gradients by default (the one opt-in set is [Gradients](#gradients)), glassmorphism, glows, neon or drop shadows on cards.
- No themed decoration in tools: circuit traces, chip drawings, matrix rain,
  fake terminals as ornament. (The portfolio's board and spine are the one
  exception, and they carry real content.)
- No emoji in UI.
- No pill buttons, no rounded-xl cards, no coloured button fills.
- Don't use the accent for errors or `--bad` for emphasis.
- Don't copy isaaclins.com: no giant full-width name, no role/at/now/clock
  strip, no warm paper background, no blinking block cursor.

## Portfolio v5

The front page and the long-form pages of elyesghazel.ch. Dark only, no theme
toggle. Everything here is site-local (`elyesghazel-site/src/styles.css` and
`src/styles/{home,article,blocks}.css`); `design/` stays as it is.

### Type and colour

- **Geist** (variable, self-hosted via `@fontsource-variable/geist`) for
  headings and text, **JetBrains Mono** from the kit for labels, meta, code
  and anything that is data. No external font requests.
- Black page, `--ink` white, `--body` `#d4d4d4`, `--dim` `#9a9a9a`, `--faint`
  `#8a8a8a` (captions and meta never go darker), hairlines `#1a1a1a` to `#333`.
- One accent, the muted copper red `#c47070`: section labels (`// work`), the
  "new post" pill, the current outline item, h2 numbers, spine pulses.
- Rounded but not soft: 10 px on media and code, 12 px on cards, 999 px only on
  the pill and tags.

### The board, the spine and the pets

- **Hero board:** a canvas PCB behind the hero. Chips are the real things I
  run (perch, mail, git+ci, backups, SlidePlate, ...) and talk to each other
  with pulses; hovering one shows what it is.
- **Spine:** one SVG trace that leaves the board and runs down the left edge,
  branching into every project, every "also built" row, the posts, the about
  block and the contact address. On posts and projects it taps the tl;dr
  (`00`) and every h2 (`01`, `02`, ...), and its fill is the reading progress.
- **Pets:** small pixel-art parts (a relay, a capacitor, a fuse, a 7-segment
  display, ...) sitting on edges around the page. Click one and it says
  something. On post pages they sit beside the text, never on it. No purple in
  their palette.
- One rAF loop per page (`lib/ticker.ts`), paused offscreen and in hidden tabs,
  DPR capped at 2, pixel art drawn with smoothing off. With
  `prefers-reduced-motion` everything is drawn once and stays still. Each page
  starts its effects in an effect and tears them down on route change.

### Reading text

- Prose 18 px (17 px on phones), line height 1.75, `#dadada`, about 64
  characters wide, paragraphs 1.4em apart, `text-wrap: pretty`; headings
  `text-wrap: balance`.
- The paragraph after the tl;dr is the lead: 20 px and brighter.
- h2 gets 2.6em above it and a mono accent number that matches its spine pad.
- `>` quotes are pull quotes: larger sans with an accent hairline on the left,
  no box. Callouts (`[!note]`, `[!tip]`, ...) are boxes with a coloured left
  bar.
- Inline code wraps on phones. Phone screenshots (`gallery phone`) sit at
  240 px (150 px on phones) with the caption beside them.

### Motion

Hover nudges (150-200 ms), the board's pulses, the spine filling as you read,
and a short stagger when the hero first appears. No scroll fade-ins.

