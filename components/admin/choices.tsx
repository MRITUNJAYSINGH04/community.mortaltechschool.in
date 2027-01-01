import type { ReactNode } from "react";

/** One of a few big cards can be chosen. */
export function Choices<T extends string>({ name, value, options, onChange }: { name: string; value: T; options: { id: T; title: string; text: string }[]; onChange: (id: T) => void }) {
  return (
    <div role="radiogroup" aria-label={name} className="grid gap-3 sm:grid-cols-2">
      {options.map((o) => (
        <label key={o.id} className="flex cursor-pointer items-start gap-4 rounded-md border border-line bg-surface p-4 transition-colors hover:bg-raised has-checked:border-signal has-checked:bg-raised has-focus-visible:outline-2 has-focus-visible:outline-signal">
          <span className="min-w-0 flex-1"><span className="block font-semibold">{o.title}</span><span className="mt-0.5 block text-sm text-muted">{o.text}</span></span>
          <input type="radio" name={name} className="mt-1 size-5 shrink-0 accent-signal" checked={value === o.id} onChange={() => onChange(o.id)} />
        </label>
      ))}
    </div>
  );
}

/** A named on/off switch. What belongs to it can go underneath. */
export function Switch({ title, text, on, onChange, children }: { title: string; text?: ReactNode; on: boolean; onChange: (on: boolean) => void; children?: ReactNode }) {
  return (
    <div className="panel">
      <label className="flex cursor-pointer items-center gap-4 p-4"><span className="min-w-0 flex-1"><span className="block font-semibold">{title}</span>{text && <span className="mt-0.5 block text-sm text-muted">{text}</span>}</span><input type="checkbox" role="switch" className="switch" checked={on} onChange={(e) => onChange(e.target.checked)} /></label>
      {children && <div className="border-t border-line p-4">{children}</div>}
    </div>
  );
}

export const Block = ({ title, text, children }: { title: string; text?: ReactNode; children: ReactNode }) => <section className="grid gap-4 border-t border-line pt-8 first:border-0 first:pt-0"><div><h2 className="text-[1.15rem]">{title}</h2>{text && <p className="mt-1 text-sm text-muted">{text}</p>}</div>{children}</section>;
