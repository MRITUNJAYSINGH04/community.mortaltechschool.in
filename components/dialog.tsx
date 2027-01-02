/* A pop-up window. Every one on the site uses this. */
"use client";

import { useId, useSyncExternalStore, type MouseEvent, type ReactNode, type RefObject } from "react";
import { createPortal } from "react-dom";
import { Icon } from "./ui";

const never = () => () => {};
/** The scroll bar belongs to the window itself, so what was pressed isn't enough to go by. */
const outside = ({ currentTarget, clientX: x, clientY: y }: MouseEvent<HTMLDialogElement>) => { const box = currentTarget.getBoundingClientRect(); return x < box.left || x > box.right || y < box.top || y > box.bottom; };

/**
 * Open it with ref.current.showModal(). Escape, the cross and a click outside all close it.
 * With `stay`, a click outside doesn't close it, for long forms.
 * It lives at the end of the page, so one dialog can open another without being hidden when the first closes.
 */
export function Dialog({ ref, title, wide, stay, onClose, children }: { ref: RefObject<HTMLDialogElement | null>; title: string; wide?: boolean; stay?: boolean; onClose?: () => void; children: ReactNode }) {
  const id = useId();
  const inBrowser = useSyncExternalStore(never, () => true, () => false);
  if (!inBrowser) return null;
  return createPortal(
    <dialog ref={ref} aria-labelledby={id} onClose={onClose} onMouseDown={(e) => { if (!stay && e.target === ref.current && outside(e)) ref.current?.close(); }}
      className={`m-auto max-h-[90dvh] overflow-y-auto rounded-2xl border border-edge bg-surface shadow-2xl ${wide ? "w-[min(56rem,calc(100vw-2rem))]" : "w-[min(28rem,calc(100vw-2rem))]"}`}>
      <div className="p-5 sm:p-6">
        <div className="mb-5 flex items-start justify-between gap-4">
          <h2 id={id} className="text-xl">{title}</h2>
          <button type="button" onClick={() => ref.current?.close()} className="-mr-2 -mt-2 grid size-11 shrink-0 place-items-center rounded-lg text-muted hover:bg-raised hover:text-ink" aria-label="Close"><Icon name="close" /></button>
        </div>
        {children}
      </div>
    </dialog>,
    document.body,
  );
}
