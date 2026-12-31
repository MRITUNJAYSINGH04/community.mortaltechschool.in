import type { ReactNode } from "react";

/**
 * Shows lesson notes written in Markdown: headings, lists, quotes, code, tables, links, bold, italic and code words.
 * It builds React elements, never HTML, so nothing typed into a lesson can run as code.
 */
export function Markdown({ text }: { text: string }) {
  return <div className="prose">{blocks(text.replace(/\r/g, "").split("\n"))}</div>;
}

function blocks(lines: string[]): ReactNode[] {
  const out: ReactNode[] = [];
  let i = 0;
  const take = (test: (line: string) => boolean) => { const from = i; while (i < lines.length && test(lines[i]!)) i++; return lines.slice(from, i); };
  while (i < lines.length) {
    const line = lines[i]!, key = i;
    const heading = line.match(/^(#{1,4})\s+(.+)/);
    if (!line.trim()) i++;
    else if (line.startsWith("```")) {
      i++;
      const code = take((l) => !l.startsWith("```"));
      i++;
      out.push(<pre key={key} tabIndex={0}><code>{code.join("\n")}</code></pre>);
    } else if (heading) {
      i++;
      const Tag = heading[1]!.length === 1 ? "h2" : heading[1]!.length === 2 ? "h3" : "h4";
      out.push(<Tag key={key}>{inline(heading[2]!)}</Tag>);
    } else if (/^\s*[-*]\s+/.test(line)) out.push(<ul key={key}>{take((l) => /^\s*[-*]\s+/.test(l)).map((l, n) => <li key={n}>{inline(l.replace(/^\s*[-*]\s+/, ""))}</li>)}</ul>);
    else if (/^\s*\d+[.)]\s+/.test(line)) out.push(<ol key={key}>{take((l) => /^\s*\d+[.)]\s+/.test(l)).map((l, n) => <li key={n}>{inline(l.replace(/^\s*\d+[.)]\s+/, ""))}</li>)}</ol>);
    else if (line.startsWith(">")) out.push(<blockquote key={key}>{blocks(take((l) => l.startsWith(">")).map((l) => l.replace(/^>\s?/, "")))}</blockquote>);
    else if (line.trim().startsWith("|") && /^\s*\|[\s:|-]+\|\s*$/.test(lines[i + 1] ?? "")) {
      const [head, , ...rows] = take((l) => l.trim().startsWith("|")).map((l) => l.trim().slice(1, -1).split("|").map((c) => c.trim()));
      out.push(<div key={key} className="overflow-x-auto"><table><thead><tr>{head!.map((c, n) => <th key={n}>{inline(c)}</th>)}</tr></thead><tbody>{rows.map((r, n) => <tr key={n}>{r.map((c, m) => <td key={m}>{inline(c)}</td>)}</tr>)}</tbody></table></div>);
    } else if (/^\s*(---+|\*\*\*+)\s*$/.test(line)) { i++; out.push(<hr key={key} />); }
    else {
      i++; // always move on, so no line can loop forever
      const more = take((l) => Boolean(l.trim()) && !/^(#{1,4}\s|```|>|\s*[-*]\s+|\s*\d+[.)]\s+)/.test(l));
      out.push(<p key={key}>{inline([line, ...more].join("\n"))}</p>);
    }
  }
  return out;
}

const TOKEN = /(`[^`]+`)|\*\*(.+?)\*\*|\*([^*\s][^*]*)\*|\[([^\]]+)\]\((https?:\/\/[^\s)]+)\)|(https?:\/\/[^\s<>")]+[^\s<>").,;:!?])/g;

function inline(text: string): ReactNode[] {
  const out: ReactNode[] = [];
  let from = 0;
  for (const match of text.matchAll(TOKEN)) {
    out.push(text.slice(from, match.index));
    const [whole, code, bold, italic, label, href, bare] = match;
    const key = match.index;
    out.push(code ? <code key={key}>{code.slice(1, -1)}</code> : bold ? <strong key={key}>{inline(bold)}</strong> : italic ? <em key={key}>{italic}</em> : <a key={key} href={href ?? bare} target="_blank" rel="noreferrer noopener">{label ?? bare}</a>);
    from = match.index + whole.length;
  }
  out.push(text.slice(from));
  return out;
}
