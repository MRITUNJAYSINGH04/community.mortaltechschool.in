/* Questions that open to show their answers. */
import { Icon } from "./ui";

export const Faq = ({ items }: { items: { q: string; a: string }[] }) => (
  <div className="border border-line bg-surface">{items.map(({ q, a }, i) => (
    <details key={i} className="border-b border-line last:border-0">
      <summary className="flex items-center gap-4 px-5 py-4 font-semibold hover:bg-raised"><span className="min-w-0 flex-1">{q}</span><Icon name="chevron" className="chevron size-[18px]" /></summary>
      <p className="whitespace-pre-line px-5 pb-5 text-muted">{a}</p>
    </details>
  ))}</div>
);
