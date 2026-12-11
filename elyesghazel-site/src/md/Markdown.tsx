import { useEffect, useMemo, useRef, type ReactNode } from "react";
import type { Token, Tokens } from "marked";
import { fenceInfo, md, rows } from "./parse";
import { navigate } from "../router";
import Gallery from "../components/Gallery";
import Bars from "./blocks/Bars";
import Stats from "./blocks/Stats";
import Flow from "./blocks/Flow";
import Term from "./blocks/Term";
import Code from "./blocks/Code";

const CALLOUT = /^\s*\[!(note|tip|warn|bad|tldr)\]\s*/i;

type Piece = { kind: "html"; tokens: Token[]; lead: number } | { kind: "block"; token: Token };

const calloutKind = (t: Token) => (t.type === "blockquote" ? CALLOUT.exec((t as Tokens.Blockquote).text)?.[1].toLowerCase() : undefined);

/**
 * Renders markdown top-level block by block: runs of plain blocks go through
 * marked to one HTML chunk, fenced block tools (flow, bars, ...) and callouts
 * become React components so they can be interactive.
 *
 * The first [!tldr] becomes the article's tl;dr box (#tldr, spine pad 00) and
 * the first paragraph after it (or the first paragraph at all) is the lead.
 */
export default function Markdown({ source, highlight }: { source: string; highlight?: boolean }) {
  const pieces = useMemo(() => split(md.lexer(source)), [source]);
  const ref = useRef<HTMLDivElement | null>(null);

  // Internal links inside rendered HTML route client-side.
  useEffect(() => {
    const root = ref.current;
    if (!root) return;
    const onClick = (e: MouseEvent) => {
      const a = (e.target as HTMLElement).closest<HTMLAnchorElement>("a[data-to]");
      if (!a || e.metaKey || e.ctrlKey || e.shiftKey || e.button !== 0) return;
      const to = a.dataset.to ?? "";
      if (!to.startsWith("/")) return; // "#anchor" links work on their own
      e.preventDefault();
      navigate(to);
    };
    root.addEventListener("click", onClick);
    return () => root.removeEventListener("click", onClick);
  }, []);

  let tldrDone = false;
  return (
    <div ref={ref} className={`md${highlight ? " md-hl" : ""}`}>
      {pieces.map((p, i) => {
        if (p.kind === "html") return <Html key={i} tokens={p.tokens} lead={p.lead} />;
        const isTldr = !tldrDone && calloutKind(p.token) === "tldr";
        if (isTldr) tldrDone = true;
        return <Block key={i} token={p.token} tldr={isTldr} />;
      })}
    </div>
  );
}

/** Groups plain tokens into chunks and finds the lead paragraph. */
function split(tokens: Token[]): Piece[] {
  const out: Piece[] = [];
  const tldrAt = tokens.findIndex((t) => calloutKind(t) === "tldr");
  const leadAt = tokens.findIndex((t, i) => i > tldrAt && t.type === "paragraph");
  let run: Extract<Piece, { kind: "html" }> | null = null;
  tokens.forEach((t, i) => {
    if (t.type === "space") return;
    const special = t.type === "code" || (t.type === "blockquote" && !!calloutKind(t));
    if (special) {
      run = null;
      out.push({ kind: "block", token: t });
      return;
    }
    if (!run) {
      run = { kind: "html", tokens: [], lead: -1 };
      out.push(run);
    }
    if (i === leadAt) run.lead = run.tokens.length;
    run.tokens.push(t);
  });
  return out;
}

function Html({ tokens, lead = -1 }: { tokens: Token[]; lead?: number }) {
  const html = useMemo(
    () =>
      tokens
        .map((t, i) => {
          const h = md.parser([t]);
          return i === lead ? h.replace(/^<p>/, '<p class="lead">') : h;
        })
        .join(""),
    [tokens, lead],
  );
  return <div className="md-flow" dangerouslySetInnerHTML={{ __html: html }} />;
}

function Block({ token, tldr }: { token: Token; tldr?: boolean }): ReactNode {
  if (token.type === "code") {
    const code = token as Tokens.Code;
    const { lang, opts } = fenceInfo(code);
    switch (lang) {
      case "flow":
      case "mermaid":
        return <Flow source={code.text} caption={opts.caption} />;
      case "bars":
        return <Bars source={code.text} title={opts.title} ratio={opts.ratio === "true"} unit={opts.unit} />;
      case "stats":
        return <Stats source={code.text} />;
      case "gallery":
        return (
          <Gallery
            phone={opts.phone === "true"}
            images={rows(code.text).map(([src, alt, caption]) => ({ src, alt: alt ?? "", caption }))}
          />
        );
      case "term":
        return <Term source={code.text} title={opts.title} />;
      default:
        return <Code source={code.text} lang={lang} title={opts.title} />;
    }
  }

  const quote = token as Tokens.Blockquote;
  const kind = calloutKind(token) ?? "note";
  const inner = md.lexer(quote.text.replace(CALLOUT, ""));
  if (tldr) {
    return (
      <aside className="tldr" id="tldr" data-sec="00" data-title="tl;dr">
        <span className="label">// tl;dr</span>
        <Html tokens={inner} />
      </aside>
    );
  }
  return (
    <aside className={`md-callout ${kind}`}>
      <span className="md-callout-kind">{kind === "tldr" ? "tl;dr" : kind}</span>
      <Html tokens={inner} />
    </aside>
  );
}
