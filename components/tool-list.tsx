import { Icon } from "./ui";

/** Tools with a line about each and a link to its official site. */
export const ToolList = ({ tools }: { tools: { name: string; about?: string; href?: string }[] }) => (
  <ul className="grid gap-px border border-line bg-line sm:grid-cols-2">
    {tools.map((t) => (
      <li key={t.name} className="flex bg-surface sm:last:odd:col-span-2">
        {t.href ? (
          <a href={t.href} target="_blank" rel="noopener noreferrer" className="group flex w-full items-start gap-3 px-4 py-3.5 transition-colors hover:bg-raised">
            <span className="min-w-0 flex-1"><span className="block font-semibold group-hover:text-mint">{t.name}</span><span className="mt-0.5 block text-sm text-muted">{t.about}</span></span>
            <Icon name="link" className="mt-1 size-4 shrink-0 text-low group-hover:text-mint" /><span className="sr-only">, official site, opens in a new tab</span>
          </a>
        ) : <span className="px-4 py-3.5 font-semibold">{t.name}</span>}
      </li>
    ))}
  </ul>
);
