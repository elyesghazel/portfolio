import { useEffect } from "react";
import Home from "./components/Home";
import Nav from "./components/Nav";
import Foot from "./components/Foot";
import ProjectView from "./components/ProjectView";
import PostView from "./components/PostView";
import BlogIndex from "./components/BlogIndex";
import Link, { usePath } from "./router";
import { posts, projects } from "./markdown/load";
import { site } from "./content";

export default function App() {
  const path = usePath();
  const project = projects.find((entry) => path === `/projects/${entry.slug}`);
  const post = posts.find((entry) => path === `/blog/${entry.slug}`);

  useEffect(() => {
    document.title = project
      ? `${project.title} - ${site.name}`
      : post
        ? `${post.title} - ${site.name}`
        : path === "/blog"
          ? `Writing - ${site.name}`
          : `${site.name} - Software Engineer`;
  }, [project, post, path]);

  // keyed per route, so every page mounts fresh and its effects clean up on the way out
  if (path.startsWith("/projects/")) return project ? <ProjectView key={path} project={project} /> : <NotFound />;
  if (path === "/blog") return <BlogIndex key={path} />;
  if (path.startsWith("/blog/")) return post ? <PostView key={path} post={post} /> : <NotFound />;
  if (path === "/") return <Home key={path} />;
  return <NotFound />;
}

function NotFound() {
  return (
    <>
      <Nav />
      <main className="wrap" id="top">
        <div className="rail-c blog">
          <header className="head">
            <span className="label">// 404</span>
            <h1>Nothing here.</h1>
            <p className="sum">
              <Link to="/" className="inline">
                ← back to everything else
              </Link>
            </p>
          </header>
          <Foot />
        </div>
      </main>
    </>
  );
}
