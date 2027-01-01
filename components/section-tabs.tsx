/* The row of links to each part of a course page. */
"use client";

import { useEffect, useState } from "react";

/** Links to the sections of a course page. The one you're reading is underlined. */
export function SectionTabs({ sections }: { sections: { id: string; name: string }[] }) {
  const [current, setCurrent] = useState(sections[0]?.id);
  useEffect(() => {
    const update = () => {
      const atEnd = innerHeight + scrollY >= document.documentElement.scrollHeight - 4;
      const passed = sections.filter(({ id }) => (document.getElementById(id)?.getBoundingClientRect().top ?? Infinity) < 180);
      setCurrent((atEnd ? sections : passed).at(-1)?.id ?? sections[0]?.id);
    };
    addEventListener("scroll", update, { passive: true });
    return () => removeEventListener("scroll", update);
  }, [sections]);
  return (
    <nav aria-label="On this page" className="tabs sticky top-[4.25rem] z-10 bg-canvas short:top-0">
      {sections.map(({ id, name }) => <a key={id} href={`#${id}`} className="tab" aria-current={id === current || undefined}>{name}</a>)}
    </nav>
  );
}
