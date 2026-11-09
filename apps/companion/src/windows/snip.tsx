import { useEffect, useRef, useState } from "react";
import { type SnipImage, snipCommands } from "../lib/companion";

type Point = { x: number; y: number };

/**
 * Snap with a drawn area. It shows the screenshot file the Tibia client just
 * saved, and the player drags the part to copy. Releasing copies it.
 */
export function Snip() {
  const [image, setImage] = useState<SnipImage | null>(null);
  const [from, setFrom] = useState<Point | null>(null);
  const [to, setTo] = useState<Point | null>(null);
  const picture = useRef<HTMLImageElement>(null);

  useEffect(() => {
    snipCommands.image().then(setImage);
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") void snipCommands.cancel();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  const box =
    from && to
      ? {
          left: Math.min(from.x, to.x),
          top: Math.min(from.y, to.y),
          width: Math.abs(from.x - to.x),
          height: Math.abs(from.y - to.y),
        }
      : null;

  function finish() {
    const element = picture.current;
    if (!element || !image || !box || box.width < 4 || box.height < 4) {
      setFrom(null);
      setTo(null);
      return;
    }
    const shown = element.getBoundingClientRect();
    const scale = image.width / shown.width;
    void snipCommands.crop({
      x: Math.round((box.left - shown.left) * scale),
      y: Math.round((box.top - shown.top) * scale),
      w: Math.round(box.width * scale),
      h: Math.round(box.height * scale),
    });
  }

  if (!image) {
    return <div className="snip snip-empty">Carregando o screenshot…</div>;
  }

  return (
    <div
      className="snip"
      onPointerDown={(event) => {
        setFrom({ x: event.clientX, y: event.clientY });
        setTo({ x: event.clientX, y: event.clientY });
        (event.currentTarget as HTMLElement).setPointerCapture(event.pointerId);
      }}
      onPointerMove={(event) => {
        if (from) setTo({ x: event.clientX, y: event.clientY });
      }}
      onPointerUp={finish}
    >
      <img
        ref={picture}
        src={image.dataUrl}
        alt="Screenshot do Tibia"
        draggable={false}
      />
      <div className="snip-dim" />
      {box && <div className="snip-box" style={box} />}
      <div className="picker-bar">
        <strong>Recortar screenshot</strong>
        <span>Arraste a área. Soltar copia.</span>
        <span className="mono">Esc cancela</span>
      </div>
    </div>
  );
}
