import Nav from "./Nav";
import Foot from "./Foot";
import { PostRow } from "./Home";
import { useFx } from "./Fx";
import { startIndex } from "../fx/index-pets";
import { formatDate, posts } from "../markdown/load";
import { writingIntro } from "../content";

export default function BlogIndex() {
  const newest = posts[0];
  const fx = useFx(
    (_svg, layer, ticker) =>
      startIndex(
        layer,
        {
          cee: newest ? [`new post: ${newest.title}`, `${posts.length} posts so far`, `newest from ${formatDate(newest.date)}`] : [],
          volt: ["zzz", "that's all of them", "more when I build the next thing"],
        },
        ticker,
      ),
    "blog",
  );
  const years = [...new Set(posts.map((p) => p.date.slice(0, 4)))];

  return (
    <>
      {fx}
      <Nav current="writing" />
      <main className="wrap" id="top">
        <div className="rail-c blog">
          <header className="head">
            <span className="label">// {writingIntro.label}</span>
            <h1>{writingIntro.title}</h1>
            <p className="sum">
              What I built, what broke and what I would do differently. {posts.length} posts, newest first.
            </p>
          </header>
          {years.map((y) => (
            <section key={y} className="year">
              <h2 className="mono">{y}</h2>
              <div className="posts" id={y === years[0] ? "postlist" : undefined}>
                {posts
                  .filter((p) => p.date.startsWith(y))
                  .map((p) => (
                    <PostRow key={p.slug} post={p} summary />
                  ))}
              </div>
            </section>
          ))}
          <Foot />
        </div>
      </main>
    </>
  );
}
