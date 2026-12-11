import { useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import type { Tokens } from "marked";
import { md, slugify } from "../md/parse";
import Markdown from "../md/Markdown";
import Nav from "./Nav";
import Foot from "./Foot";
import Link, { asset } from "../router";
import { useFx } from "./Fx";
import { startPost, type PostPets } from "../fx/spine-post";

type Heading = { text: string; id: string; num: string };

const plain = (html: string) => html.replace(/<[^>]+>/g, "").replace(/&amp;/g, "&").replace(/&#39;/g, "'").replace(/&quot;/g, '"');

/** Click any picture in the text to see it full size. */
function useZoom() {
  const [zoom, setZoom] = useState<{ src: string; alt: string } | null>(null);
  useEffect(() => {
    if (!zoom) return;
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && setZoom(null);
    window.addEventListener("keydown", onKey);
    document.body.style.overflow = "hidden";
    return () => {
      window.removeEventListener("keydown", onKey);
      document.body.style.overflow = "";
    };
  }, [zoom]);
  return { zoom, setZoom };
}

type Props = {
  /** Remounts the page effects per route. */
  id: string;
  current: string;
  back: { to: string; label: string };
  /** The mono line above the title. */
  meta: ReactNode;
  title: string;
  summary: string;
  /** Extra block under the summary, e.g. a project's role/when/link row. */
  facts?: ReactNode;
  tags: string[];
  cover?: { src: string; alt: string };
  body: string;
  highlight?: boolean;
  minutes: number;
  pets: PostPets;
  /** Under the article: the "keep reading" area. Must contain #older. */
  after: ReactNode;
};

/**
 * The long-form page used by posts and project write-ups: header, cover,
 * tl;dr, the text with a numbered pad per section on the spine, and an
 * outline rail on wide screens that tracks where you are.
 */
export default function Article({ id, current, back, meta, title, summary, facts, tags, cover, body, highlight, minutes, pets, after }: Props) {
  const bodyRef = useRef<HTMLElement | null>(null);
  const { zoom, setZoom } = useZoom();

  const toc = useMemo<Heading[]>(() => {
    const tokens = md.lexer(body);
    const out: Heading[] = [];
    if (tokens.some((t) => t.type === "blockquote" && /^\s*\[!tldr\]/i.test((t as Tokens.Blockquote).text)))
      out.push({ text: "tl;dr", id: "tldr", num: "00" });
    tokens
      .filter((t): t is Tokens.Heading => t.type === "heading" && (t as Tokens.Heading).depth === 2)
      .forEach((h, i) => {
        const html = md.parseInline(h.text) as string;
        out.push({ text: plain(html), id: slugify(html), num: String(i + 1).padStart(2, "0") });
      });
    return out;
  }, [body]);

  const fx = useFx((svg, layer, ticker) => startPost(svg, layer, pets, minutes, ticker), id);

  return (
    <>
      {fx}
      <Nav current={current} />
      <main className="wrap" id="top">
        <div className="rail-c article">
          <header className="head">
            <Link to={back.to} className="back" data-ref="J0" data-kind="back">
              <span aria-hidden="true">←</span> {back.label}
            </Link>
            <span className="meta mono">{meta}</span>
            <h1>{title}</h1>
            <p className="sum">{summary}</p>
            {facts}
            {tags.length > 0 && (
              <ul className="tags" aria-label="tags">
                {tags.map((t) => (
                  <li key={t}>{t}</li>
                ))}
              </ul>
            )}
          </header>

          <article
            className="prose"
            id="prose"
            ref={bodyRef}
            onClick={(e) => {
              const img = (e.target as HTMLElement).closest<HTMLImageElement>(".md-img img, .cover img");
              if (img) setZoom({ src: img.currentSrc || img.src, alt: img.alt });
            }}
          >
            {cover && (
              <figure className="cover" id="cover">
                <img src={asset(cover.src)} alt={cover.alt} decoding="async" />
              </figure>
            )}
            <Markdown source={body} highlight={highlight} />
            <div className="end" id="end" data-sec="EOF" data-title="end of post">
              <span>end of post</span>
            </div>
          </article>

          {toc.length > 0 && (
            <aside className="toc" id="toc" aria-label="On this page">
              <div className="toc-in" id="tocin">
                <div className="toc-hd" id="tochd">
                  <span className="label">// on this page</span>
                </div>
                <ol id="toclist">
                  {toc.map((h) => (
                    <li key={h.id}>
                      <a href={`#${h.id}`}>
                        <i>{h.num}</i>
                        <span>{h.text}</span>
                      </a>
                    </li>
                  ))}
                </ol>
                <div className="toc-ft">
                  <div className="meter">
                    <i id="meter" />
                  </div>
                  <p>
                    <span>
                      <b id="pct">0%</b> read
                    </span>
                    <span id="left">{minutes} min left</span>
                  </p>
                </div>
                <a className="top" href="#top">
                  back to top ↑
                </a>
              </div>
            </aside>
          )}
        </div>

        <section className="rail-c more" id="more">
          {after}
          <Foot />
        </section>
      </main>

      {zoom && (
        <button type="button" onClick={() => setZoom(null)} aria-label="Close image" className="lightbox zoom">
          <img src={zoom.src} alt={zoom.alt} />
        </button>
      )}
    </>
  );
}

/** A card in the "keep reading" row. `first` gets the spine branch (#older). */
export function Card({ first, to, img, kicker, title, text, cta }: { first?: boolean; to: string; img?: string; kicker: string; title: string; text: string; cta: string }) {
  return (
    <article className="pcard" id={first ? "older" : undefined} data-ref={first ? "J1" : undefined} data-kind={first ? "card" : undefined}>
      <div className={img ? "ph" : "ph type"} aria-hidden={img ? undefined : "true"}>
        {img ? <img src={asset(img)} alt="" loading="lazy" decoding="async" /> : "//"}
      </div>
      <div className="tx">
        <span className="mono">{kicker}</span>
        <h3>
          <Link to={to} className="pl">
            {title}
          </Link>
        </h3>
        <p>{text}</p>
        <div className="acts">
          <Link to={to} className="act">
            {cta} <span className="ar" aria-hidden="true">→</span>
          </Link>
        </div>
      </div>
    </article>
  );
}
