import { Fragment, useRef } from "react";
import Link, { asset } from "../router";
import Nav from "./Nav";
import Foot from "./Foot";
import RichText from "./RichText";
import A, { Act } from "./A";
import { useFx } from "./Fx";
import { startBoard, type BoardBus } from "../fx/board";
import { startHome } from "../fx/spine-home";
import { formatDate, posts, type Post } from "../markdown/load";
import { about, alsoBuilt, contact, hero, petLines, site, work, workIntro, writingIntro, type Media, type WorkItem } from "../content";

export default function Home() {
  const heroRef = useRef<HTMLElement | null>(null);
  const [newest, ...older] = posts;

  const fx = useFx((svg, layer, ticker) => {
    const bus: BoardBus = { exit: null };
    const lines = {
      ...petLines,
      nap: newest ? ["zzz", `new post: ${newest.title}`, `${formatDate(newest.date)}, ${newest.minutes} min read`] : ["zzz"],
      cee: newest ? [`new post: ${newest.title}`, `${posts.length} posts so far`, ...(older[0] ? [older[0].title] : [])] : [],
    };
    // the spine first, so it hears the board's "built" signal
    const stopSpine = startHome(svg, layer, lines, ticker, bus);
    const stopBoard = heroRef.current ? startBoard(heroRef.current, ticker, bus) : () => {};
    return () => {
      stopBoard();
      stopSpine();
    };
  }, "home");

  return (
    <>
      {fx}
      <Nav />
      <main id="top">
        <header className="hero" ref={heroRef}>
          <canvas className="board" aria-hidden="true" />
          <div className="board-tip" aria-hidden="true" />
          <div className="wrap">
            <div className="hero-copy" data-enter="">
              {newest && (
                <Link to={`/blog/${newest.slug}`} className="pill">
                  <span className="n">new post</span>
                  <span className="t">{newest.title}</span> <span aria-hidden="true">→</span>
                </Link>
              )}
              <h1>
                {hero.title[0]}
                <br />
                {hero.title[1]} <em>{hero.dim.replace(" ", " ")}</em>
              </h1>
              <p className="lede">
                <strong>{site.name}</strong>, {hero.lede}
              </p>
              <div className="ctas">
                <Link to="/#work" className="btn primary">
                  See the work <span aria-hidden="true">↓</span>
                </Link>
                <Link to="/#contact" className="btn ghost">
                  Get in touch
                </Link>
              </div>
              <div className="stats">
                {hero.stats.map((s) => (
                  <div key={s.label}>
                    <b>{s.value}</b>
                    <span>{s.label}</span>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </header>

        <section id="work">
          <div className="wrap">
            <div className="rail-c">
              <div className="sh">
                <div>
                  <span className="label">// {workIntro.label}</span>
                  <h2>{workIntro.title}</h2>
                </div>
                <p>{workIntro.text}</p>
              </div>
              <Works />
              <div className="also-head" id="alsohead">
                <span className="label">// also built</span>
                <a className="mono" href={site.github} target="_blank" rel="noreferrer noopener">
                  everything on GitHub ↗
                </a>
              </div>
              <div className="also" id="also">
                {alsoBuilt.map((p, i) => (
                  <a key={p.title} href={p.href} target="_blank" rel="noreferrer noopener" data-ref={`J1.${i + 1}`} data-anchor="side">
                    <b>{p.title}</b>
                    <span>{p.line}</span>
                    <i>{p.lang}</i>
                    <em aria-hidden="true">↗</em>
                  </a>
                ))}
              </div>
            </div>
          </div>
        </section>

        {newest && (
          <section id="writing" className="writing-sec">
            <div className="wrap">
              <div className="rail-c">
                <div className="sh">
                  <div>
                    <span className="label">// {writingIntro.label}</span>
                    <h2>{writingIntro.title}</h2>
                  </div>
                  <Link to="/blog" className="mono">
                    all {posts.length} posts →
                  </Link>
                </div>
                <div className="writing">
                  <Feature post={newest} />
                  {older.length > 0 && (
                    <div className="posts" id="posts" data-trunk={`TP1..${Math.min(4, older.length)}`}>
                      {older.slice(0, 4).map((p, i) => (
                        <PostRow key={p.slug} post={p} ref_={`TP${i + 1}`} />
                      ))}
                    </div>
                  )}
                </div>
              </div>
            </div>
          </section>
        )}

        <section id="about">
          <div className="wrap">
            <div className="rail-c about">
              <div>
                <span className="label">// about</span>
                <p className="big">
                  {about.big} <span>{about.bigDim}</span>
                </p>
                <div className="y1spot" id="y1" data-ref="Y1" data-anchor="floor" />
              </div>
              <div>
                {about.paragraphs.map((p) => (
                  <p key={p.slice(0, 24)}>
                    <RichText text={p} />
                  </p>
                ))}
                <div className="stack">
                  {about.stack.map((s) => (
                    <div key={s.key} data-stack={s.key}>
                      <span>{s.label}</span>
                      <span>{s.value}</span>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          </div>
        </section>

        <footer className="contact" id="contact">
          <div className="wrap">
            <div className="rail-c">
              <span className="label">// {contact.label}</span>
              <h2>
                {contact.title}
                <br />
                <a className="mail" href={`mailto:${site.email}`} data-ref="J2" data-tag="inbox" data-anchor="side" data-end="1">
                  {site.email}
                </a>
              </h2>
              <Foot />
            </div>
          </div>
        </footer>
      </main>
    </>
  );
}

/** feat alone, two cols side by side, wide alone, minis in pairs. */
function Works() {
  const groups: WorkItem[][] = [];
  for (const item of work) {
    const last = groups[groups.length - 1];
    const pairs = item.layout === "col" || item.layout === "mini";
    if (pairs && last && last.length === 1 && last[0].layout === item.layout) last.push(item);
    else groups.push([item]);
  }
  return (
    <div className="works">
      {groups.map((g) =>
        g.length > 1 || g[0].layout === "col" || g[0].layout === "mini" ? (
          <div key={g[0].ref} className={g[0].layout === "mini" ? "row2 minis" : "row2"}>
            {g.map((item, i) => (
              <Project key={item.ref} item={item} lane={i > 0} />
            ))}
          </div>
        ) : (
          <Project key={g[0].ref} item={g[0]} />
        ),
      )}
    </div>
  );
}

function Project({ item, lane }: { item: WorkItem; lane?: boolean }) {
  const ph = (
    <div className="ph">
      <MediaView media={item.media} />
    </div>
  );
  const tx = (
    <div className="tx">
      <div className="pm">
        {item.meta.map((m) => (
          <span key={m}>{m}</span>
        ))}
      </div>
      <h3>
        <A href={item.href} className="pl">
          {item.title}
        </A>{" "}
        {item.badge ? (
          <span className={item.live ? "st live" : "st"}>{item.badge}</span>
        ) : item.layout === "feat" ? (
          <span className="go" aria-hidden="true">
            →
          </span>
        ) : null}
      </h3>
      <p>{item.text}</p>
      {item.tags && <span className="tg">{item.tags}</span>}
      <div className="acts">
        {item.actions.map((a, i) => (
          <Act key={a.href} href={a.href} label={a.label} primary={i === 0} />
        ))}
      </div>
    </div>
  );
  return (
    <article className={`proj p-${item.layout}`} data-ref={item.ref} data-tag={item.tag} data-lane={lane ? "1" : undefined}>
      {item.layout === "wide" ? (
        <>
          {tx}
          {ph}
        </>
      ) : (
        <>
          {ph}
          {tx}
        </>
      )}
    </article>
  );
}

function MediaView({ media }: { media: Media }) {
  if (media.kind === "image")
    return <img src={asset(media.src)} alt={media.alt} loading="lazy" decoding="async" style={media.position ? { objectPosition: media.position } : undefined} />;
  if (media.kind === "video")
    return <video src={asset(media.src)} poster={asset(media.poster)} aria-label={media.alt} autoPlay muted loop playsInline preload="metadata" />;
  return (
    <div className="term" role="img" aria-label="Terminal: container count and service status">
      {media.lines.map((l, i) => (
        <Fragment key={i}>
          {l.cmd ? (
            <>
              <span className="p">$</span> <b>{l.cmd}</b>
            </>
          ) : l.key ? (
            <>
              {l.key} <span className="o">{l.ok}</span>
            </>
          ) : (
            l.out
          )}
          {i < media.lines.length - 1 && <br />}
        </Fragment>
      ))}
    </div>
  );
}

function Feature({ post }: { post: Post }) {
  return (
    <article className="feat" data-ref="U7" data-tag={post.slug}>
      <div className="ph">
        {post.cover ? <img src={asset(post.cover)} alt="" loading="lazy" decoding="async" /> : <div className="type">//</div>}
      </div>
      <span className="mono">
        {formatDate(post.date)} · {post.minutes} min
      </span>
      <h3>
        <Link to={`/blog/${post.slug}`} className="pl">
          {post.title}
        </Link>
      </h3>
      <p>{post.summary}</p>
      <div className="acts">
        <Act href={`/blog/${post.slug}`} label="Read post" primary />
      </div>
    </article>
  );
}

export function PostRow({ post, ref_, summary }: { post: Post; ref_?: string; summary?: boolean }) {
  return (
    <Link to={`/blog/${post.slug}`} className="post" data-ref={ref_} data-anchor={ref_ ? "side" : undefined}>
      {post.cover ? <img src={asset(post.cover)} alt="" loading="lazy" decoding="async" /> : <span className="type" aria-hidden="true">//</span>}
      <div>
        <h4>{post.title}</h4>
        {summary && <p className="sm">{post.summary}</p>}
        <span className="mono">
          {formatDate(post.date)} · {post.minutes} min
        </span>
      </div>
      <span className="rd">
        Read post <em>→</em>
      </span>
    </Link>
  );
}
