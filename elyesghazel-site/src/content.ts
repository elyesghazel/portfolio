/**
 * Every string on the home page lives here. Edit this file, not the components.
 * House style: hyphens only, never em or en dashes. First person, real facts.
 *
 * Paragraphs support inline links written as [label](href). Internal hrefs
 * starting with "/" route client-side; anything else opens in a new tab.
 *
 * Posts and project write-ups are markdown files in src/markdown/. The newest
 * post fills the hero pill and the writing section on its own.
 */

export const site = {
  name: "Elyes Ghazel",
  domain: "elyesghazel.ch",
  role: "software engineer",
  location: "Zürich",
  email: "elyes@elyesghazel.ch",
  github: "https://github.com/elyesghazel",
  linkedin: "https://linkedin.com/in/elyes-ghazel",
  kofi: "https://ko-fi.com/elyesghazel",
};

export const nav = [
  { label: "Work", id: "work" },
  { label: "Writing", id: "writing" },
  { label: "About", id: "about" },
  { label: "Contact", id: "contact" },
];

export const hero = {
  /** Two lines; `dim` is the greyed tail of the second one. */
  title: ["I build the thing", "that isn't"],
  dim: "there yet.",
  lede: "software engineer in Zürich. Backends, web apps, the circuit boards, and the servers underneath.",
  /** Three numbers under the hero. */
  stats: [
    { value: "8+", label: "years writing code" },
    { value: "2nd", label: "year, EFZ at Swisscom" },
    { value: "2025", label: "founded SlidePlate" },
  ],
};

export type Media =
  | { kind: "image"; src: string; alt: string; position?: string }
  /** A looping muted clip; `poster` is shown first and under reduced motion. */
  | { kind: "video"; src: string; poster: string; alt: string }
  /** A small terminal for things that have no picture. Lines: [prompt?, text, ok?]. */
  | { kind: "terminal"; lines: { cmd?: string; out?: string; key?: string; ok?: string }[] };

export type Action = { label: string; href: string };

export type WorkItem = {
  /** Pad label on the spine, U1, U2, ... */
  ref: string;
  /** Short name the spine prints next to the pad; also used by the pets. */
  tag: string;
  /** feat = big first item, col = half of a row of two, wide = text + wide picture, mini = small card. */
  layout: "feat" | "col" | "wide" | "mini";
  title: string;
  /** Where the title links to. Hrefs starting with "/" stay on site. */
  href: string;
  meta: string[];
  badge?: string;
  live?: boolean;
  text: string;
  tags?: string;
  media: Media;
  /** The first action is the primary button. */
  actions: Action[];
};

export const workIntro = {
  label: "selected work",
  title: "Things I designed, built and shipped",
  text: "Hardware, a business, open source and a game. Every one of them is real and you can hold, buy, install or play it.",
};

export const work: WorkItem[] = [
  {
    ref: "U1",
    tag: "stealthy",
    layout: "feat",
    title: "Stealthy",
    href: "/projects/stealthy",
    meta: ["hardware", "solo", "2026"],
    text: "A pocket security-research badge. Custom ESP32-S3 board in KiCad, C++ firmware from scratch, in about a month.",
    tags: "ESP32-S3 · KiCad · C++",
    media: { kind: "image", src: "/stealthy-hand.webp", alt: "The finished Stealthy badge, held in one hand" },
    actions: [
      { label: "Read the story", href: "/projects/stealthy" },
      { label: "Source", href: "https://github.com/elyesghazel/stealthy-firmware" },
    ],
  },
  {
    ref: "U2",
    tag: "slideplate",
    layout: "col",
    title: "SlidePlate",
    href: "/projects/slideplate",
    meta: ["business", "founder", "2025 - now"],
    badge: "selling",
    live: true,
    text: "Foldable licence plate holders for supermoto and enduro bikes. Design, printing, shop and the numbers.",
    tags: "Shopify · Fusion 360 · 3D print",
    media: { kind: "image", src: "/slideplate-home.webp", alt: "The slideplate.ch homepage", position: "10% 50%" },
    actions: [
      { label: "Read more", href: "/projects/slideplate" },
      { label: "slideplate.ch", href: "https://slideplate.ch" },
    ],
  },
  {
    ref: "U3",
    tag: "zunder",
    layout: "col",
    title: "zunder",
    href: "https://github.com/elyesghazel/zunder",
    meta: ["linux", "open source", "2026"],
    badge: "8 stars",
    text: "One prompt for your apps and your windows. A small Rust daemon, plugins are a script in a folder.",
    tags: "Rust · Hyprland",
    media: { kind: "video", src: "/work/zunder.mp4", poster: "/work/zunder.webp", alt: "zunder converting a time zone on a Hyprland desktop" },
    actions: [{ label: "Source", href: "https://github.com/elyesghazel/zunder" }],
  },
  {
    ref: "U4",
    tag: "zweitakt",
    layout: "wide",
    title: "Zweitakt",
    href: "https://zweitakt.elyesghazel.ch",
    meta: ["game", "built with agents", "2026"],
    badge: "playable",
    live: true,
    text: "Run a two-stroke garage in a Swiss village, in the browser. Empty folder on Saturday, multiplayer on Sunday.",
    tags: "Three.js · multiplayer",
    media: { kind: "image", src: "/zweitakt-shop.jpg", alt: "The Zweitakt garage with a bike on the lift" },
    actions: [
      { label: "Play it", href: "https://zweitakt.elyesghazel.ch" },
      { label: "How it was built", href: "/blog/zweitakt-overnight" },
    ],
  },
  {
    ref: "U5",
    tag: "tsw25",
    layout: "mini",
    title: "TSW25 Fahrstand",
    href: "/projects/tsw25-fahrstand",
    meta: ["hardware", "commission", "2025"],
    badge: "sold",
    text: "A real train driver's desk for Train Sim World 25. Custom PCB, printed levers, seven months.",
    media: { kind: "image", src: "/log/tsw25.webp", alt: "The TSW25 Fahrstand, a custom train driver's desk" },
    actions: [{ label: "Read the story", href: "/projects/tsw25-fahrstand" }],
  },
  {
    ref: "U6",
    tag: "server",
    layout: "mini",
    title: "My own server",
    href: "/blog/ai-memory-recall",
    meta: ["infrastructure", "2023 - now"],
    text: "One VPS on Debian 13, about 70 containers behind Traefik: my own mail server, Git and CI on Forgejo, single sign-on, a password vault, monitoring that pushes to my phone, and encrypted restic backups offsite every night.",
    media: {
      kind: "terminal",
      lines: [
        { cmd: "docker ps -q | wc -l" },
        { out: "71" },
        { cmd: "status" },
        { key: "mail .....", ok: "up" },
        { key: "git+ci ...", ok: "up" },
        { key: "backups ..", ok: "03:30" },
      ],
    },
    actions: [{ label: "How my agents run it", href: "/blog/ai-memory-recall" }],
  },
];

/** Smaller things, one row each. All public. */
export const alsoBuilt: { title: string; line: string; lang: string; href: string }[] = [
  { title: "brief", line: "keyboard-first mail client for Hyprland", lang: "Rust", href: "https://github.com/elyesghazel/brief" },
  { title: "kerf", line: "video editor AI agents can cut", lang: "Rust", href: "https://github.com/elyesghazel/kerf" },
  { title: "halo", line: "RGB and fans for the whole PC on Linux", lang: "Rust", href: "https://github.com/elyesghazel/halo" },
  { title: "hyprwidgets", line: "widgets on empty workspaces", lang: "Rust", href: "https://github.com/elyesghazel/hyprwidgets" },
  { title: "porttiming", line: "two-stroke port timing calculator", lang: "TS", href: "https://porttiming.elyesghazel.ch" },
  { title: "sessionrecall", line: "semantic search over agent sessions", lang: "Python", href: "https://github.com/elyesghazel/sessionrecall" },
];

export const writingIntro = { label: "writing", title: "Notes from building it" };

export const about = {
  big: "I started at eight, writing Minecraft plugins because the server was missing a feature.",
  bigDim: "That is still the pattern.",
  paragraphs: [
    "Kotlin and Spring Boot on the backend, React and TypeScript on the front, and a machine I own and maintain myself underneath it. When it goes down at 2am it is nobody's problem but mine, which has been the fastest way to learn anything.",
    "Right now I'm in the second year of a software engineering apprenticeship (EFZ) at Swisscom in Zürich, and I run [SlidePlate](/projects/slideplate), a small hardware business I started in December 2025.",
  ],
  /** `key` lets the page find a row (the infra row has a pet at its end). */
  stack: [
    { key: "languages", label: "languages", value: "Kotlin, Java, TypeScript, C++, SQL" },
    { key: "backend", label: "backend", value: "Spring Boot, Node, Prisma, PostgreSQL" },
    { key: "infra", label: "infra", value: "Linux, Docker, Traefik, Forgejo, restic" },
    { key: "hardware", label: "hardware", value: "ESP32, KiCad, USB-HID, Fusion 360, soldering" },
  ],
};

export const contact = { label: "contact", title: "Building something?" };

export const footLinks = [
  { label: "GitHub", href: site.github },
  { label: "LinkedIn", href: site.linkedin },
  { label: "Ko-fi", href: site.kofi },
];

/**
 * What each pet on the home page says when you click it, one line per click.
 * The napping pet on the hero pill and the one over the post list read their
 * lines from the newest posts (see components/Home.tsx).
 */
export const petLines = {
  trio: ["carrying a pulse down to Stealthy", "this bus ends in my inbox", "Stealthy: ESP32-S3, KiCad, C++"],
  solder: ["Stealthy: a custom ESP32-S3 board", "KiCad, C++ firmware from scratch", "in about a month"],
  inky: ["a pocket security-research badge", "ESP32-S3, KiCad, C++", "hardware, solo, 2026"],
  nozzle: ["SlidePlate is selling", "design, printing, shop and the numbers", "Shopify, Fusion 360, 3D print"],
  klack: ["klack. zunder: one prompt for apps and windows", "a small Rust daemon", "plugins are a script in a folder", "8 stars"],
  plug: ["Zweitakt: a two-stroke garage in a Swiss village", "built with agents, 2026", "Three.js, multiplayer"],
  sweep: ["Zweitakt is playable", "a two-stroke garage in a Swiss village", "empty folder Saturday, multiplayer Sunday"],
  seg: ["71 containers on one VPS", "Debian 13, 8 cores, 15 GB RAM", "mail, git, sso, monitoring: all mine", "backups every night at 03:30"],
  penny: ["brief, kerf, halo: all Rust", "porttiming: two-stroke port timing", "sessionrecall searches agent sessions", "everything is on GitHub"],
  fan: ["halo: RGB and fans for the whole PC on Linux", "written in Rust", "everything on GitHub"],
  pistie: ["porttiming: two-stroke port timing calculator", "a port timing calculator for my DT125", "written in TS"],
  hertz: ["started at eight, Minecraft plugins", "2nd year, EFZ at Swisscom", "8+ years writing code"],
  fuse: ["down at 2am? nobody's problem but mine", "Linux, Docker, Traefik, Forgejo, restic", "the fastest way to learn anything"],
  volt: ["zzz", site.email, "about 70 containers behind Traefik", "the bus ends right up there"],
};
