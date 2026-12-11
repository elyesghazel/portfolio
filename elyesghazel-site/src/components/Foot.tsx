import { footLinks, site } from "../content";

/** The last line of every page. The spine and a napping pet use #foot. */
export default function Foot() {
  return (
    <div className="foot" id="foot">
      <span>
        © {new Date().getFullYear()} {site.name} · {site.location}
      </span>
      <nav aria-label="Elsewhere">
        {footLinks.map((l) => (
          <a key={l.label} href={l.href} target="_blank" rel="noreferrer noopener">
            {l.label}
          </a>
        ))}
      </nav>
    </div>
  );
}
