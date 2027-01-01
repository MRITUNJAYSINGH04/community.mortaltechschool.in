/* Admin: questions and answers on a product page. */
import { Arrows } from "./fields";

type Item = { q: string; a: string };

export function FaqFields({ items, onChange }: { items: Item[]; onChange: (edit: (items: Item[]) => void) => void }) {
  return (
    <div>
      <p className="label">Questions and answers</p>
      <ul className="grid gap-3">{items.map((item, i) => (
        <li key={i} className="panel grid gap-2 p-3">
          <div className="flex items-center gap-2"><input aria-label={`Question ${i + 1}`} className="field min-w-0 flex-1 font-semibold" maxLength={200} placeholder="Do I need any experience?" value={item.q} onChange={(e) => onChange((d) => { d[i]!.q = e.target.value; })} /><Arrows name={item.q} index={i} count={items.length} onMove={(to) => onChange((d) => { d.splice(to, 0, ...d.splice(i, 1)); })} /><button type="button" className="btn btn-small" onClick={() => onChange((d) => { d.splice(i, 1); })}>Remove<span className="sr-only"> question {i + 1}</span></button></div>
          <textarea aria-label={`Answer ${i + 1}`} rows={2} className="field" maxLength={2000} placeholder="The answer" value={item.a} onChange={(e) => onChange((d) => { d[i]!.a = e.target.value; })} />
        </li>
      ))}</ul>
      <button type="button" className="btn btn-small mt-3" onClick={() => onChange((d) => { d.push({ q: "", a: "" }); })}>Add a question</button>
    </div>
  );
}
