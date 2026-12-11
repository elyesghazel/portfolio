import { useEffect, useId, useRef, useState } from "react";

/**
 * One straight chain like `a[Script] --> b[Voice] --> c[Mix]`, possibly over
 * several lines, with no branches and no edge labels. Returns the node labels
 * in order, or null when the diagram is anything else.
 */
export function linearChain(source: string): string[] | null {
  const lines = source.split("\n").map((l) => l.trim()).filter((l) => l && !l.startsWith("%%"));
  if (!/^(flowchart|graph)\s+(LR|TD|TB)\s*$/.test(lines[0] ?? "")) return null;
  const label = new Map<string, string>(), next = new Map<string, string>(), prev = new Map<string, string>();
  for (const st of lines.slice(1).flatMap((l) => l.split(";")).map((l) => l.trim()).filter(Boolean)) {
    const parts = st.split("-->");
    if (parts.length < 2) return null;
    const ids: string[] = [];
    for (const raw of parts) {
      const m = /^([A-Za-z0-9_]+)(?:\[([^\]|]+)\]|\(([^)|]+)\))?$/.exec(raw.trim());
      if (!m) return null;
      ids.push(m[1]);
      const text = m[2] ?? m[3];
      if (text && !label.has(m[1])) label.set(m[1], text.replace(/<br\s*\/?>/g, " ").trim());
    }
    for (let i = 0; i + 1 < ids.length; i++) {
      const [a, b] = [ids[i], ids[i + 1]];
      if ((next.has(a) && next.get(a) !== b) || (prev.has(b) && prev.get(b) !== a)) return null;
      next.set(a, b);
      prev.set(b, a);
    }
  }
  const nodes = new Set([...next.keys(), ...prev.keys()]);
  const starts = [...nodes].filter((n) => !prev.has(n));
  if (starts.length !== 1 || nodes.size < 2) return null;
  const order: string[] = [];
  for (let n: string | undefined = starts[0]; n && !order.includes(n); n = next.get(n)) order.push(n);
  if (order.length !== nodes.size) return null;
  return order.map((n) => label.get(n) ?? n);
}

/**
 * A diagram in mermaid syntax, drawn in the site's own colours and font.
 * Mermaid is big, so it is only downloaded when a page actually has one.
 * A straight chain is drawn as numbered steps instead, without mermaid.
 */
export default function Flow({ source, caption }: { source: string; caption?: string }) {
  const steps = linearChain(source);
  if (steps) return <Steps steps={steps} caption={caption} />;
  return <Mermaid source={source} caption={caption} />;
}

function Steps({ steps, caption }: { steps: string[]; caption?: string }) {
  return (
    <figure className="md-tool md-steps" style={{ ["--n" as string]: Math.min(steps.length, 6), ["--n3" as string]: Math.min(steps.length, 3) }}>
      <ol>
        {steps.map((s, i) => (
          <li key={i}>
            <i>{String(i + 1).padStart(2, "0")}</i>
            {s}
          </li>
        ))}
      </ol>
      {caption && <figcaption className="md-caption">{caption}</figcaption>}
    </figure>
  );
}

function Mermaid({ source, caption }: { source: string; caption?: string }) {
  const id = "flow-" + useId().replace(/[^a-zA-Z0-9]/g, "");
  const ref = useRef<HTMLDivElement | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;

    async function draw() {
      const { default: mermaid } = await import("mermaid");
      const mono = '"JetBrains Mono", ui-monospace, monospace';
      // the article palette: warm copper traces on black, like the spine
      mermaid.initialize({
        startOnLoad: false,
        securityLevel: "strict",
        theme: "base",
        // plain SVG text: HTML labels in foreignObject get measured wrong in some browsers
        htmlLabels: false,
        fontFamily: mono,
        flowchart: { curve: "basis", padding: 14, nodeSpacing: 36, rankSpacing: 44, htmlLabels: false },
        themeVariables: {
          darkMode: true,
          fontFamily: mono,
          fontSize: "13px",
          background: "transparent",
          primaryColor: "#0b0b0b",
          primaryBorderColor: "#4e4541",
          primaryTextColor: "#ececec",
          secondaryColor: "#0b0b0b",
          tertiaryColor: "#070707",
          lineColor: "#7a675c",
          textColor: "#d4d4d4",
          clusterBkg: "#070707",
          clusterBorder: "#2c2725",
          edgeLabelBackground: "#000000",
          noteBkgColor: "#0b0b0b",
          noteBorderColor: "#4e4541",
          actorBkg: "#0b0b0b",
          actorBorder: "#4e4541",
          actorTextColor: "#ececec",
          actorLineColor: "#4e4541",
          signalColor: "#9c7a68",
          signalTextColor: "#d4d4d4",
          labelBoxBkgColor: "#0b0b0b",
          labelBoxBorderColor: "#4e4541",
          labelTextColor: "#d4d4d4",
          loopTextColor: "#d4d4d4",
          activationBkgColor: "#1a1716",
          activationBorderColor: "#4e4541",
          sequenceNumberColor: "#000000",
        },
      });
      try {
        const { svg } = await mermaid.render(id + "-" + Date.now(), source);
        if (!cancelled && ref.current) {
          ref.current.innerHTML = svg;
          setError(null);
        }
      } catch (e) {
        if (!cancelled) setError(e instanceof Error ? e.message : String(e));
      }
    }

    draw();
    return () => {
      cancelled = true;
    };
  }, [id, source]);

  return (
    <figure className="md-tool md-flow-fig">
      <div ref={ref} className="md-flow-svg" role="img" aria-label={caption ?? "diagram"} />
      {error && (
        <>
          <pre className="md-flow-fallback">{source}</pre>
          <p className="md-caption">diagram failed to draw: {error}</p>
        </>
      )}
      {caption && <figcaption className="md-caption">{caption}</figcaption>}
    </figure>
  );
}
