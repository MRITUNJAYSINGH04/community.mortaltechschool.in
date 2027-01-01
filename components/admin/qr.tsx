"use client";

import { useMemo, useState } from "react";
import { renderSVG } from "uqr";

/** A button that shows a link as a QR code, ready to scan or save. */
export function Qr({ url, name }: { url: string; name: string }) {
  const [open, setOpen] = useState(false), svg = useMemo(() => (open ? renderSVG(url, { border: 2 }) : ""), [open, url]);
  return (
    <>
      <button type="button" aria-expanded={open} className="btn btn-small" onClick={() => setOpen(!open)}>{open ? "Hide QR" : "QR code"}<span className="sr-only"> for {name}</span></button>
      {open && <span className="order-last flex w-full flex-wrap items-end gap-4"><span className="block size-44 bg-white [&>svg]:size-full" role="img" aria-label={`QR code for ${name}`} dangerouslySetInnerHTML={{ __html: svg }} /><a className="btn btn-small" download="qr-code.svg" href={`data:image/svg+xml,${encodeURIComponent(svg)}`}>Save the QR</a></span>}
    </>
  );
}
