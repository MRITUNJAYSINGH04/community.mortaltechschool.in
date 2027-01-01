import type { ReactNode } from "react";
import { parseMarkdown, type Block, type Span } from "@/lib/markdown";

/** Shows lesson notes written in Markdown. It builds React elements, never HTML, so nothing typed into a lesson can run as code. */
export const Markdown = ({ text }: { text: string }) => <div className="prose">{parseMarkdown(text).map(draw)}</div>;

function draw(block: Block, key: number): ReactNode {
  switch (block.type) {
    case "heading": { const Tag = (["h2", "h3", "h4"] as const)[block.level - 1]!; return <Tag key={key}>{inline(block.spans)}</Tag>; }
    case "text": return <p key={key}>{inline(block.spans)}</p>;
    case "list": { const Tag = block.ordered ? "ol" : "ul"; return <Tag key={key}>{block.items.map((item, n) => <li key={n}>{inline(item)}</li>)}</Tag>; }
    case "code": return <pre key={key} tabIndex={0}><code>{block.lines.join("\n")}</code></pre>;
    case "quote": return <blockquote key={key}>{block.blocks.map(draw)}</blockquote>;
    // eslint-disable-next-line @next/next/no-img-element -- the address can be on any host
    case "picture": return <img key={key} src={block.src} alt={block.alt} loading="lazy" className="w-full rounded-md border border-line" />;
    case "rule": return <hr key={key} />;
    case "table": return (
      <div key={key} className="overflow-x-auto"><table>
        <thead><tr>{block.head.map((cell, n) => <th key={n}>{inline(cell)}</th>)}</tr></thead>
        <tbody>{block.rows.map((row, n) => <tr key={n}>{row.map((cell, m) => <td key={m}>{inline(cell)}</td>)}</tr>)}</tbody>
      </table></div>
    );
  }
}

const inline = (spans: Span[]): ReactNode[] => spans.map((s, key) =>
  s.href ? <a key={key} href={s.href} target="_blank" rel="noreferrer noopener">{s.text}</a>
  : s.style === "code" ? <code key={key}>{s.text}</code>
  : s.style === "bold" ? <strong key={key}>{inline(s.inner!)}</strong>
  : s.style === "italic" ? <em key={key}>{s.text}</em>
  : s.text);
