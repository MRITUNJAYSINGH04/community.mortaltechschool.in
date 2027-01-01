/** Reads the Markdown used in lesson notes. The lesson page and the PDF study guides both draw from this, so they always say the same thing. */
export type Span = { text: string; style?: "code" | "bold" | "italic"; href?: string; inner?: Span[] };
export type Block =
  | { type: "heading"; level: 1 | 2 | 3; spans: Span[] }
  | { type: "text"; spans: Span[] }
  | { type: "list"; ordered: boolean; items: Span[][] }
  | { type: "code"; lines: string[] }
  | { type: "quote"; blocks: Block[] }
  | { type: "table"; head: Span[][]; rows: Span[][][] }
  | { type: "picture"; alt: string; src: string }
  | { type: "rule" };

export const parseMarkdown = (text: string) => blocks(text.replace(/\r/g, "").split("\n"));

function blocks(lines: string[]): Block[] {
  const out: Block[] = [];
  let i = 0;
  const take = (test: (line: string) => boolean) => { const from = i; while (i < lines.length && test(lines[i]!)) i++; return lines.slice(from, i); };
  while (i < lines.length) {
    const line = lines[i]!;
    const picture = line.match(/^\s*!\[([^\]]*)\]\(((?:https:\/\/|\/api\/images\/)[^\s)]+)\)\s*$/);
    const heading = line.match(/^(#{1,4})\s+(.+)/);
    if (!line.trim()) i++;
    else if (picture) { i++; out.push({ type: "picture", alt: picture[1]!, src: picture[2]! }); }
    else if (line.startsWith("```")) {
      i++;
      out.push({ type: "code", lines: take((l) => !l.startsWith("```")) });
      i++;
    } else if (heading) { i++; out.push({ type: "heading", level: Math.min(3, heading[1]!.length) as 1 | 2 | 3, spans: inline(heading[2]!) }); }
    else if (/^\s*[-*]\s+/.test(line)) out.push({ type: "list", ordered: false, items: take((l) => /^\s*[-*]\s+/.test(l)).map((l) => inline(l.replace(/^\s*[-*]\s+/, ""))) });
    else if (/^\s*\d+[.)]\s+/.test(line)) out.push({ type: "list", ordered: true, items: take((l) => /^\s*\d+[.)]\s+/.test(l)).map((l) => inline(l.replace(/^\s*\d+[.)]\s+/, ""))) });
    else if (line.startsWith(">")) out.push({ type: "quote", blocks: blocks(take((l) => l.startsWith(">")).map((l) => l.replace(/^>\s?/, ""))) });
    else if (line.trim().startsWith("|") && /^\s*\|[\s:|-]+\|\s*$/.test(lines[i + 1] ?? "")) {
      const [head, , ...rows] = take((l) => l.trim().startsWith("|")).map((l) => l.trim().slice(1, -1).split(/(?<!\\)\|/).map((c) => inline(c.trim().replaceAll("\\|", "|"))));
      out.push({ type: "table", head: head!, rows });
    } else if (/^\s*(---+|\*\*\*+)\s*$/.test(line)) { i++; out.push({ type: "rule" }); }
    else {
      i++; // always move on, so no line can loop forever
      const more = take((l) => Boolean(l.trim()) && !/^(#{1,4}\s|```|>|\s*[-*]\s+|\s*\d+[.)]\s+)/.test(l));
      out.push({ type: "text", spans: inline([line, ...more].join("\n")) });
    }
  }
  return out;
}

const TOKEN = /(`[^`]+`)|\*\*(.+?)\*\*|\*([^*\s][^*]*)\*|\[([^\]]+)\]\((https?:\/\/[^\s)]+)\)|(https?:\/\/[^\s<>")]+[^\s<>").,;:!?])/g;

function inline(text: string): Span[] {
  const out: Span[] = [];
  let from = 0;
  const plain = (to: number) => { if (to > from) out.push({ text: text.slice(from, to) }); };
  for (const match of text.matchAll(TOKEN)) {
    plain(match.index);
    const [whole, code, bold, italic, label, href, bare] = match;
    out.push(code ? { text: code.slice(1, -1), style: "code" } : bold ? { text: bold, style: "bold", inner: inline(bold) } : italic ? { text: italic, style: "italic" } : { text: label ?? bare!, href: href ?? bare });
    from = match.index + whole.length;
  }
  plain(text.length);
  return out;
}
