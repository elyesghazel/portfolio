import { formatDate, posts, type Post } from "../markdown/load";
import Article, { Card } from "./Article";
import Link from "../router";

/** The next older post, or the newest other one when this is the oldest. */
export function olderThan(post: Post) {
  const i = posts.indexOf(post);
  return posts[i + 1] ?? posts.find((p) => p !== post);
}

/** The other post that shares the most tags, never this one or `skip`. */
function related(post: Post, skip?: Post) {
  const pool = posts.filter((p) => p !== post && p !== skip);
  const score = (p: Post) => p.tags.filter((t) => post.tags.includes(t)).length;
  const best = pool.reduce<Post | undefined>((a, p) => (!a || score(p) > score(a) ? p : a), undefined);
  if (!best) return undefined;
  const shared = best.tags.find((t) => post.tags.includes(t));
  return { post: best, kicker: shared ? `also on ${shared}` : "another post" };
}

export default function PostView({ post }: { post: Post }) {
  const older = olderThan(post);
  const rel = related(post, older);
  const first = post.tags[0] ?? "this";

  return (
    <Article
      id={post.slug}
      current="writing"
      back={{ to: "/blog", label: "all posts" }}
      meta={
        <>
          <time dateTime={post.date}>{formatDate(post.date)}</time> · {post.minutes} min read
        </>
      }
      title={post.title}
      summary={post.summary}
      tags={post.tags}
      cover={post.cover ? { src: post.cover, alt: post.title } : undefined}
      body={post.body}
      minutes={post.minutes}
      pets={{
        cover: [post.title, `${formatDate(post.date)}, ${post.minutes} min read`, `filed under ${post.tags.slice(0, 3).join(", ")}`],
        term: ["the copy button takes only the $ lines", "comments stay behind", `more ${first} in the tags up top`],
        end: ["zzz", "end of the post", older ? `next up: ${older.title}` : "that was the last one"],
        next: older ? [`${posts.indexOf(older) > posts.indexOf(post) ? "older" : "newest"}: ${older.title}`, `${formatDate(older.date)}, ${older.minutes} min`] : undefined,
      }}
      after={
        <>
          <div className="more-hd">
            <span className="label">// keep reading</span>
            <Link to="/blog" className="mono">
              all {posts.length} posts →
            </Link>
          </div>
          <div className="cards">
            {older && (
              <Card
                first
                to={`/blog/${older.slug}`}
                img={older.cover}
                kicker={`${posts.indexOf(older) > posts.indexOf(post) ? "older" : "newest"} · ${formatDate(older.date)} · ${older.minutes} min`}
                title={older.title}
                text={older.summary}
                cta="Read post"
              />
            )}
            {rel && (
              <Card
                to={`/blog/${rel.post.slug}`}
                img={rel.post.cover}
                kicker={`${rel.kicker} · ${formatDate(rel.post.date)} · ${rel.post.minutes} min`}
                title={rel.post.title}
                text={rel.post.summary}
                cta="Read post"
              />
            )}
          </div>
          <Link to="/blog" className="backall">
            ← back to all {posts.length} posts
          </Link>
        </>
      }
    />
  );
}
