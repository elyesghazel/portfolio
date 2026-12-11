import Link from "../router";
import { nav } from "../content";

/** Sticky top bar: the logo and the four home sections. Hidden links on phones. */
export default function Nav({ current }: { current?: string }) {
  return (
    <nav className="nav" aria-label="Main">
      <div className="wrap">
        <Link to="/" className="logo" aria-label="Elyes Ghazel, home">
          eg<b>.</b>
        </Link>
        <ul>
          {nav.map((n) => (
            <li key={n.id}>
              <Link to={`/#${n.id}`} aria-current={current === n.id ? "page" : undefined}>
                {n.label}
              </Link>
            </li>
          ))}
        </ul>
      </div>
    </nav>
  );
}
