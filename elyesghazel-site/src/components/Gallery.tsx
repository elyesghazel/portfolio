import { useEffect, useState } from "react";
import { asset } from "../router";

export type GalleryImage = { src: string; alt: string; caption?: string };

/** "Approvals from the phone. Demo projects." -> ["Approvals from the phone.", "Demo projects."] */
function lead(caption: string) {
  const m = /^(.+?[.!?])\s+(.+)$/.exec(caption);
  return m ? [m[1], m[2]] : [caption, ""];
}

/**
 * Photos with captions. Click any image to expand it into a full-screen
 * lightbox with arrow-key navigation. Images that 404 remove themselves,
 * caption and all, so slots can exist before their files do.
 *
 * `phone`: one phone screenshot, kept small with the caption beside it.
 */
export default function Gallery({ images, phone }: { images: GalleryImage[]; phone?: boolean }) {
  const [broken, setBroken] = useState<Set<number>>(new Set());
  const [active, setActive] = useState<number | null>(null);

  const order = images.map((_, i) => i).filter((i) => !broken.has(i));

  function step(dir: 1 | -1) {
    setActive((cur) => {
      if (cur === null || order.length === 0) return cur;
      const pos = order.indexOf(cur);
      return order[(pos + dir + order.length) % order.length];
    });
  }

  useEffect(() => {
    if (active === null) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") setActive(null);
      else if (e.key === "ArrowRight") step(1);
      else if (e.key === "ArrowLeft") step(-1);
    };
    window.addEventListener("keydown", onKey);
    document.body.style.overflow = "hidden";
    return () => {
      window.removeEventListener("keydown", onKey);
      document.body.style.overflow = "";
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [active]);

  const shown = images.map((image, i) => ({ image, i })).filter(({ i }) => !broken.has(i));
  if (!shown.length) return null;

  return (
    <>
      <div className={`md-gallery${phone ? " phone" : ""}${shown.length > 1 ? " multi" : ""}`}>
        {shown.map(({ image, i }) => {
          const [b, rest] = phone && image.caption ? lead(image.caption) : ["", ""];
          return (
            <figure key={image.src} className={phone ? "shot" : undefined}>
              <button type="button" onClick={() => setActive(i)} aria-label={`Expand image: ${image.alt}`}>
                <img
                  src={asset(image.src)}
                  alt={image.alt}
                  loading="lazy"
                  decoding="async"
                  onError={() => setBroken((prev) => new Set(prev).add(i))}
                />
              </button>
              {image.caption &&
                (phone ? (
                  <figcaption>
                    <b>{b}</b>
                    {rest}
                  </figcaption>
                ) : (
                  <figcaption className="md-caption">{image.caption}</figcaption>
                ))}
            </figure>
          );
        })}
      </div>

      {active !== null && images[active] && (
        <div role="dialog" aria-modal="true" aria-label={images[active].alt} onClick={() => setActive(null)} className="lightbox">
          <button type="button" aria-label="Close" className="lb-close">
            ✕
          </button>
          {order.length > 1 && (
            <>
              <button
                type="button"
                aria-label="Previous image"
                className="lb-prev"
                onClick={(e) => {
                  e.stopPropagation();
                  step(-1);
                }}
              >
                ‹
              </button>
              <button
                type="button"
                aria-label="Next image"
                className="lb-next"
                onClick={(e) => {
                  e.stopPropagation();
                  step(1);
                }}
              >
                ›
              </button>
            </>
          )}
          <img src={asset(images[active].src)} alt={images[active].alt} onClick={(e) => e.stopPropagation()} />
          {images[active].caption && <p onClick={(e) => e.stopPropagation()}>{images[active].caption}</p>}
        </div>
      )}
    </>
  );
}
