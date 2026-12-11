import { projects, type ProjectPage } from "../markdown/load";
import { work } from "../content";
import Article, { Card } from "./Article";
import Link from "../router";

/** The picture the home page shows for a project, if it has one. */
function pictureOf(slug: string) {
  const media = work.find((w) => w.href === `/projects/${slug}`)?.media;
  return media?.kind === "image" ? media : media?.kind === "video" ? { src: media.poster, alt: media.alt } : undefined;
}

export default function ProjectView({ project }: { project: ProjectPage }) {
  const index = projects.indexOf(project);
  const others = [1, 2].map((k) => projects[(index + k) % projects.length]).filter((p, i, all) => p !== project && all.indexOf(p) === i);
  const pic = pictureOf(project.slug);
  // no cover when the write-up already opens with the same picture
  const cover = pic && !project.body.includes(pic.src) ? { src: pic.src, alt: pic.alt } : undefined;
  const minutes = Math.max(1, Math.ceil(project.body.split(/\s+/).length / 220));

  return (
    <Article
      id={project.slug}
      current="work"
      back={{ to: "/#work", label: "all work" }}
      meta={
        <>
          <span className="hi">project</span> · {project.period} · {minutes} min read
        </>
      }
      title={project.title}
      summary={project.summary}
      facts={
        <dl className="facts">
          <div>
            <dt>role</dt>
            <dd>{project.role}</dd>
          </div>
          <div>
            <dt>when</dt>
            <dd>{project.period}</dd>
          </div>
          {project.link && (
            <div>
              <dt>link</dt>
              <dd>
                <a href={project.link.url} target="_blank" rel="noreferrer noopener">
                  {project.link.label.replace(/^github\.com\/elyesghazel\//, "")} ↗
                </a>
              </dd>
            </div>
          )}
        </dl>
      }
      tags={project.tags}
      cover={cover}
      body={project.body}
      highlight={project.highlight}
      minutes={minutes}
      pets={{
        cover: [project.title, project.role, project.period],
        term: ["the copy button takes only the $ lines", project.title],
        end: ["zzz", "end of the write-up", others[0] ? `next up: ${others[0].title}` : "that was all"],
        next: others[0] ? [`next: ${others[0].title}`, others[0].role] : undefined,
      }}
      after={
        <>
          <div className="more-hd">
            <span className="label">// more projects</span>
            <Link to="/#work" className="mono">
              everything I built →
            </Link>
          </div>
          <div className="cards">
            {others.map((p, i) => (
              <Card
                key={p.slug}
                first={i === 0}
                to={`/projects/${p.slug}`}
                img={pictureOf(p.slug)?.src}
                kicker={`project · ${p.role}`}
                title={p.title}
                text={p.summary}
                cta="Read the story"
              />
            ))}
          </div>
          <Link to="/#work" className="backall">
            ← back to all work
          </Link>
        </>
      }
    />
  );
}
