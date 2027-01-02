/* Turns a module's lessons into a PDF study guide. */
import "server-only";
import fontkit from "@pdf-lib/fontkit";
import { PDFDocument, rgb, type PDFFont, type PDFPage } from "pdf-lib";
import { font } from "./certificate-files.tsx";
import { parseMarkdown, type Block, type Span } from "./markdown.ts";
import { INSTRUCTOR } from "./site.ts";
import { HOST } from "./site-url.ts";
import type { Guide } from "./store.ts";

const A4 = { width: 595.28, height: 841.89 }, SIDE = 54, TOP = 64, BOTTOM = 62, WIDTH = A4.width - SIDE * 2;
const INK = rgb(0.08, 0.09, 0.1), SOFT = rgb(0.34, 0.37, 0.39), GREEN = rgb(0, 0.52, 0.3), LINE = rgb(0.84, 0.86, 0.87), TINT = rgb(0.955, 0.965, 0.96);
type Word = { text: string; font: PDFFont; colour: ReturnType<typeof rgb>; size: number; space: boolean; link?: string; lineBreak?: boolean };

/** Draws a module's written lessons as an A4 study guide on white paper, so it prints well. It is made fresh each time, so it always matches the lessons. */
export async function guidePdf(guide: Guide): Promise<Uint8Array> {
  const pdf = await PDFDocument.create();
  pdf.registerFontkit(fontkit);
  // Embedded whole: this library loses letters when it trims these fonts itself. The files are already cut down to the alphabets we need.
  const add = async (file: string) => pdf.embedFont(await font(file), { features: { liga: false, calt: false } });
  const [regular, bold, mono, display] = await Promise.all([add("Inter-Regular.ttf"), add("Inter-Bold.ttf"), add("JetBrainsMono-Regular.ttf"), add("FunnelDisplay-SemiBold.ttf")]);
  const known = new Map([regular, bold, mono, display].map((f) => [f, new Set(f.getCharacterSet())]));
  /** Leaves out characters a font can't draw, instead of printing an empty box. */
  const clean = (text: string, f: PDFFont) => [...text.replace(/[\u00a0\t]/g, " ").replace(/\ufe0f/g, "")].filter((c) => known.get(f)!.has(c.codePointAt(0)!)).join("");
  pdf.setTitle(`${guide.module}: study guide`);
  pdf.setAuthor(`${INSTRUCTOR.name}, Mortal Tech School`);

  let page!: PDFPage, y = 0;
  const pages: PDFPage[] = [];
  const newPage = () => { page = pdf.addPage([A4.width, A4.height]); pages.push(page); y = A4.height - TOP; };
  const room = (height: number) => { if (y - height < BOTTOM) newPage(); };
  newPage();

  const words = (spans: Span[], size: number, base: PDFFont = regular, colour = INK, link?: string): Word[] => spans.flatMap((s) => {
    if (s.inner) return words(s.inner, size, bold, colour);
    const f = s.style === "code" ? mono : s.style === "bold" ? bold : base;
    const out: Word[] = [];
    for (const [n, line] of s.text.split("\n").entries()) {
      if (n) out.push({ text: "", font: f, colour, size, space: false, lineBreak: true });
      for (const piece of line.match(/\s*\S+|\s+$/g) ?? []) out.push({ text: clean(piece.trim(), f), font: f, colour: s.href || s.style === "code" ? GREEN : colour, size: s.style === "code" ? size * 0.94 : size, space: /^\s/.test(piece), link: s.href ?? link });
    }
    return out;
  });
  const long = (w: Word) => w.font.widthOfTextAtSize(w.text, w.size);

  /** Breaks words into lines no wider than `width`. A single word that is too long is cut. */
  const wrap = (list: Word[], width: number): Word[][] => {
    const lines: Word[][] = [[]];
    let used = 0;
    const queue = [...list];
    while (queue.length) {
      const w = queue.shift()!;
      if (w.lineBreak) { lines.push([]); used = 0; continue; }
      const gap = w.space && lines.at(-1)!.length ? regular.widthOfTextAtSize(" ", w.size) : 0, size = long(w);
      if (used + gap + size > width) {
        if (size > width && w.text.length > 1) {
          let cut = w.text.length;
          while (cut > 1 && w.font.widthOfTextAtSize(w.text.slice(0, cut), w.size) > width) cut--;
          queue.unshift({ ...w, text: w.text.slice(0, cut), space: false }, { ...w, text: w.text.slice(cut), space: false });
          lines.push([]); used = 0;
          if (cut < 1 || lines.at(-2)!.length === 0) lines.splice(-2, 1);
          continue;
        }
        lines.push([]); used = 0;
        lines.at(-1)!.push({ ...w, space: false }); used = size;
      } else { lines.at(-1)!.push(w); used += gap + size; }
    }
    return lines.filter((l, i) => l.length || i < lines.length - 1);
  };
  const drawLine = (line: Word[], x: number, at: number) => {
    line.forEach((w, i) => {
      if (i && w.space) x += regular.widthOfTextAtSize(" ", w.size);
      if (w.text) page.drawText(w.text, { x, y: at, size: w.size, font: w.font, color: w.colour });
      x += long(w);
    });
  };
  const text = (list: Word[], x: number, width: number, leading: number, before?: (first: boolean) => void) => {
    wrap(list, width).forEach((line, i) => { room(leading); y -= leading; before?.(i === 0); drawLine(line, x, y + leading * 0.28); });
  };

  const draw = (blocks: Block[], x: number, width: number, bar = false) => {
    for (const b of blocks) {
      const mark = () => { if (bar) page.drawRectangle({ x: x - 12, y: y - 1, width: 2, height: 16, color: GREEN }); };
      if (b.type === "heading") { const size = b.level === 1 ? 15 : b.level === 2 ? 12.5 : 11; room(size * 1.4 + 40); y -= 9; text(words(b.spans, size, bold), x, width, size * 1.4); y -= 3; }
      else if (b.type === "text") { text(words(b.spans, 10), x, width, 15.4, mark); y -= 7; }
      else if (b.type === "list") { b.items.forEach((item, n) => { text(words(item, 10), x + 17, width - 17, 15.2, (first) => { mark(); if (first) page.drawText(b.ordered ? `${n + 1}.` : "•", { x: x + 2, y: y + 4.3, size: 10, font: b.ordered ? bold : regular, color: GREEN }); }); y -= 2.5; }); y -= 5; }
      else if (b.type === "rule") { room(16); y -= 10; page.drawRectangle({ x, y, width, height: 0.7, color: LINE }); y -= 8; }
      else if (b.type === "picture") { text(words([{ text: b.alt ? `Picture: ${b.alt}. ` : "", }, { text: b.src, href: b.src }], 9), x, width, 14); y -= 7; }
      else if (b.type === "quote") { draw(b.blocks, x + 14, width - 14, true); }
      else if (b.type === "code") {
        const lines = b.lines.flatMap((l) => { const fit = Math.floor((width - 20) / mono.widthOfTextAtSize("0", 8.6)); const safe = clean(l, mono); return safe.length <= fit ? [safe] : safe.match(new RegExp(`.{1,${fit}}`, "g"))!; });
        y -= 3;
        lines.forEach((l, i) => { const h = 13 + (i === 0 ? 7 : 0) + (i === lines.length - 1 ? 7 : 0); room(h); page.drawRectangle({ x, y: y - h, width, height: h + 0.4, color: TINT }); page.drawText(l, { x: x + 10, y: y - (i === 0 ? 7 : 0) - 9.6, size: 8.6, font: mono, color: INK }); y -= h; });
        y -= 10;
      } else {
        const columns = Math.max(1, b.head.length);
        const want = Array.from({ length: columns }, (_, c) => Math.min(260, Math.max(48, ...[b.head, ...b.rows].map((r) => words(r[c] ?? [], 9).reduce((n, w) => n + long(w) + 3, 0)))));
        const total = want.reduce((n, w) => n + w, 0), wide = want.map((w) => (w / total) * width);
        for (const [n, row] of [b.head, ...b.rows].entries()) {
          const cells = wide.map((w, c) => wrap(words(row[c] ?? [], 9, n ? regular : bold), w - 12));
          const height = Math.max(...cells.map((c) => c.length)) * 12.8 + 9;
          room(height);
          if (!n) page.drawRectangle({ x, y: y - height, width, height, color: TINT });
          let left = x;
          cells.forEach((lines, c) => { lines.forEach((line, i) => drawLine(line, left + 6, y - 14 - i * 12.8)); left += wide[c]!; });
          y -= height;
          page.drawRectangle({ x, y, width, height: 0.6, color: LINE });
        }
        y -= 11;
      }
    }
  };

  // The front of the guide.
  page.drawRectangle({ x: 0, y: A4.height - 176, width: A4.width, height: 176, color: rgb(0.02, 0.022, 0.028) });
  page.drawRectangle({ x: 0, y: A4.height - 178, width: A4.width, height: 2, color: rgb(0, 1, 0.52) });
  y = A4.height - 34;
  const pale = rgb(0.72, 0.76, 0.74);
  text(words([{ text: `${guide.course}` }], 9.5, regular, pale), SIDE, WIDTH, 15);
  y -= 6;
  text(words([{ text: guide.module }], 25, display, rgb(0.96, 0.97, 0.96)), SIDE, WIDTH, 30);
  page.drawText(`Module ${guide.number} study guide`, { x: SIDE, y: A4.height - 146, size: 10.5, font: bold, color: rgb(0.31, 1, 0.67) });
  page.drawText(`${INSTRUCTOR.name}, ${INSTRUCTOR.role}`, { x: SIDE, y: A4.height - 161, size: 9, font: regular, color: pale });
  y = A4.height - 206;
  text(words([{ text: "In this guide" }], 12.5, bold), SIDE, WIDTH, 18);
  y -= 2;
  guide.lessons.forEach((l, i) => text(words([{ text: l.title }], 10), SIDE + 22, WIDTH - 22, 16, (first) => { if (first) page.drawText(`${i + 1}`, { x: SIDE + 2, y: y + 4.5, size: 9.5, font: mono, color: GREEN }); }));

  guide.lessons.forEach((l, i) => {
    if (y < A4.height * 0.42 || i === 0) newPage(); else { y -= 20; page.drawRectangle({ x: SIDE, y, width: WIDTH, height: 0.8, color: LINE }); y -= 12; }
    text(words([{ text: `${i + 1}. ${l.title}` }], 18, display), SIDE, WIDTH, 24);
    y -= 3;
    if (l.summary) { text(words([{ text: l.summary }], 10.5, regular, SOFT), SIDE, WIDTH, 16); y -= 7; }
    draw(parseMarkdown(l.body), SIDE, WIDTH);
  });

  pages.forEach((p, i) => {
    p.drawRectangle({ x: SIDE, y: 44, width: WIDTH, height: 0.6, color: LINE });
    p.drawText(`Mortal Tech School   ${HOST}`, { x: SIDE, y: 30, size: 8, font: regular, color: SOFT });
    p.drawText("Practise only on systems you own or have permission to test.", { x: SIDE + 178, y: 30, size: 8, font: regular, color: SOFT });
    const number = `${i + 1} / ${pages.length}`;
    p.drawText(number, { x: A4.width - SIDE - regular.widthOfTextAtSize(number, 8), y: 30, size: 8, font: regular, color: SOFT });
  });
  return pdf.save();
}
