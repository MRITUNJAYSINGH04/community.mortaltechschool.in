/* A grid of tools or topics, each with a line about it. */
import { ShortList } from "./short-list";
import { Icon } from "./ui";

/** Written as "Short title: more about it". The part after the first colon goes underneath. */
export const titled = (line: string) => { const at = line.indexOf(": "); return at > 0 ? { name: line.slice(0, at), about: line.slice(at + 2) } : { name: line }; };

/** Boxes with a title and a line about each. Tools can also have a link to the official site, and where to read more. */
export const ToolList = ({ tools }: { tools: { name: string; about?: string; href?: string; learn?: readonly { name: string; href: string }[] }[] }) => (
  <ShortList count={tools.length} className="grid gap-px border border-line bg-line sm:grid-cols-2">
    {tools.map((t) => (
      <li key={t.name} className="bg-surface px-4 py-3.5 sm:last:odd:col-span-2">
        {t.href ? <a href={t.href} target="_blank" rel="noopener noreferrer" className="group flex items-center gap-2 font-semibold max-lg:min-h-11 hover:text-mint">{t.name}<Icon name="link" className="size-3.5 text-low group-hover:text-mint" /><span className="sr-only">, official site, opens in a new tab</span></a> : <span className="font-semibold">{t.name}</span>}
        {t.about && <p className="mt-0.5 text-sm text-muted">{t.about}</p>}
        {t.learn && t.learn.length > 0 && <p className="flex flex-wrap gap-x-5 text-sm lg:mt-1.5 lg:gap-y-1">{t.learn.map((l) => <a key={l.href} href={l.href} target="_blank" rel="noopener noreferrer" className="link tap text-low hover:text-ink">{l.name}<span className="sr-only"> about {t.name}</span></a>)}</p>}
      </li>
    ))}
  </ShortList>
);
