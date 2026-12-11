import type { ReactNode } from "react";
import Link from "../router";

export const isExternal = (href: string) => /^(https?:|mailto:)/.test(href);

/** Internal hrefs ("/x") route client-side, everything else opens in a new tab. */
export default function A({ href, className, children }: { href: string; className?: string; children: ReactNode }) {
  if (!isExternal(href)) return <Link to={href} className={className}>{children}</Link>;
  const blank = href.startsWith("http");
  return (
    <a href={href} className={className} {...(blank ? { target: "_blank", rel: "noreferrer noopener" } : {})}>
      {children}
    </a>
  );
}

/** A button-like action: "Read the story →" or "Source ↗". */
export function Act({ href, label, primary }: { href: string; label: string; primary?: boolean }) {
  const ext = isExternal(href);
  return (
    <A href={href} className={primary ? "act pri" : "act"}>
      {label}{" "}
      <span className={ext ? "ar ext" : "ar"} aria-hidden="true">
        {ext ? "↗" : "→"}
      </span>
    </A>
  );
}
