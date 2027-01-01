/* If the database is down, reads courses and lessons from the Google Sheet script instead. */
import "server-only";
import type { Format, Kind, LessonKind, Level, Product, TrackId } from "./catalog.ts";
import { PASS_PERCENT } from "./catalog.ts";
import { unseal } from "./seal.ts";
import { PRODUCTS } from "./seed.ts";
import { readTab, type Cell } from "./sheet.ts";
import type { LearnPage, OwnedCourse } from "./store.ts";
import type { Viewer } from "./session.ts";

/**
 * Answers for when the database can't be reached. Visitors can still browse, and students can still open their lessons.
 * It only reads. Buying, progress and notes wait until the database is back, because the Sheet can't check them safely.
 */
type Row = Record<string, Cell>;
type Copy = { products: (Product & { published: boolean })[]; lessons: Map<string, Row> };

const text = (cell: Cell | undefined) => String(cell ?? "");
const price = (cell: Cell | undefined) => (typeof cell === "number" ? cell : null);
const TRACKS: Record<string, TrackId> = { AI: "ai", Agents: "agents", Hacking: "hacking", Cybersecurity: "cyber", OSINT: "osint" };
const FORMATS: Record<string, Format> = { PDF_Guide: "pdf", Tool_Vault: "vault", External_Web_App: "app", Prompt_Pack: "prompts", Source_Code: "code" };

let copy: { until: number; value: Promise<Copy> } | undefined;

/** Reads the three catalogue tabs once, then keeps them for five minutes. */
function load(): Promise<Copy> {
  if (copy && copy.until > Date.now()) return copy.value;
  const value = Promise.all([readTab("Courses_Catalog"), readTab("Digital_Products"), readTab("Course_Curriculum")]).then(([courses, products, lessons]) => build(courses, products, lessons));
  copy = { until: Date.now() + 300_000, value };
  value.catch(() => { copy = undefined; });
  return value;
}

function build(courses: Row[], products: Row[], lessons: Row[]): Copy {
  const order = (row: Row) => Number(row.Section_Order) * 1000 + Number(row.Lesson_Order);
  const base = (row: Row, id: string, kind: Kind, format: Format | null) => {
    const known = PRODUCTS.find((p) => p.slug === row.Slug); // the Sheet has no column for these, so use the original wording
    return {
      id, slug: text(row.Slug), kind, format, title: text(row.Title), formerly: "", outcomes: known?.outcomes ?? [], tools: known?.tools ?? [], needs: known?.needs ?? [],
      price: { INR: price(row.Price_INR) ?? 0, USD: price(row.Price_USD) ?? 0, ppp: null, saleINR: price(row.Discount_Price_INR), saleUSD: price(row.Discount_Price_USD) },
      presell: false, hidden: false, page: {}, oldSlugs: [], includes: [], files: 0, links: 0, guides: 0, waitlist: false, ready: false, published: row.Published === true, passPercent: price(row.Certificate_Percent) ?? PASS_PERCENT, featured: row.Featured === true,
    };
  };
  return {
    lessons: new Map(lessons.map((row) => [text(row.Item_ID), row])),
    products: [
      ...courses.map((row) => {
        const own = lessons.filter((l) => l.Course_ID === row.Course_ID).sort((a, b) => order(a) - order(b));
        const modules = [...new Set(own.map((l) => Number(l.Section_Order)))].map((n) => own.filter((l) => Number(l.Section_Order) === n)).map((list) => ({
          title: text(list[0]!.Section_Title), handsOn: false,
          lessons: list.map((l) => ({
            id: text(l.Item_ID), title: text(l.Lesson_Title), kind: text(l.Content_Type).toLowerCase() as LessonKind, part: text(l.SubSection_Title), seconds: price(l.Duration), ready: Boolean(l.Video_Source_Encoded || l.Notes_Or_Links),
            preview: false, // previews need a check the Sheet can't make, so they wait for the database
          })),
        }));
        return {
          ...base(row, text(row.Course_ID), "course", null), summary: text(row.Subtitle), thumbnail: text(row.Thumbnail_URL), level: text(row.Level) as Level, track: TRACKS[text(row.Category)] ?? null,
          modules, lessons: own.length, lessonsReady: modules.flatMap((m) => m.lessons).filter((l) => l.ready).length,
        };
      }),
      ...products.map((row) => ({
        ...base(row, text(row.Product_ID), row.Product_Type === "Bundle" ? "bundle" : "toolkit", FORMATS[text(row.Product_Type)] ?? null),
        summary: text(row.Description), thumbnail: text(row.Cover_Image_URL), level: "Beginner" as const, track: null, modules: [], lessons: 0, lessonsReady: 0,
      })),
    ],
  };
}

export const catalogFromSheet = async (): Promise<Product[]> => {
  const products = (await load()).products.filter((p) => p.published);
  if (!products.length) throw new Error("The Sheet has no catalogue yet");
  return products;
};

/** What the Sheet says this person may open. Someone who has only paid is still limited to that one order. */
async function owned(viewer: Viewer) {
  const { products } = await load();
  const [user] = await readTab("Users_Log", { column: "Email", value: viewer.email });
  if (user && user.Status !== "active") return [];
  const mine = products.filter((p) => `${text(user?.Enrolled_Courses)}, ${text(user?.Purchased_Products)}`.split(", ").includes(p.slug));
  if (!viewer.orderId) return mine;
  const [order] = await readTab("Orders_Revenue", { column: "Order_ID", value: viewer.orderId });
  return order?.User_Email === viewer.email && order.Payment_Status === "paid" ? mine.filter((p) => p.id === order.Item_ID) : [];
}

export const ownedFromSheet = async (viewer: Viewer): Promise<OwnedCourse[]> =>
  (await owned(viewer)).map((p) => ({ id: p.id, slug: p.slug, kind: p.kind, format: p.format, track: p.track, title: p.title, thumbnail: p.thumbnail, lessons: p.lessons, done: 0, passPercent: p.passPercent, next: null, files: 0, certificate: null, guides: [], last: null, lastAt: null }));

export async function pageFromSheet(viewer: Viewer, slug: string): Promise<LearnPage[]> {
  const product = (await owned(viewer)).find((p) => p.slug === slug);
  if (!product) return [];
  const { lessons } = await load();
  return [{
    id: product.id, slug, kind: product.kind, format: product.format, track: product.track, title: product.title, thumbnail: product.thumbnail, passPercent: product.passPercent, certificate: null, last: null, files: [], readOnly: true,
    modules: product.modules.map((m) => ({
      id: "", title: m.title, guide: false,
      lessons: m.lessons.map((l) => ({
        id: l.id, title: l.title, kind: l.kind, part: l.part, summary: "", body: text(lessons.get(l.id)?.Notes_Or_Links), link: false, video: Boolean(lessons.get(l.id)?.Video_Source_Encoded),
        seconds: l.seconds, ready: l.ready, done: false, note: "", files: [],
      })),
    })),
  }];
}

export async function videoFromSheet(viewer: Viewer, lessonId: string): Promise<{ video_id: string; order_id: string | null }[]> {
  const row = (await load()).lessons.get(lessonId);
  const video = unseal(row?.Video_Source_Encoded);
  return video && (await owned(viewer)).some((p) => p.id === row!.Course_ID) ? [{ video_id: video, order_id: viewer.orderId }] : [];
}
