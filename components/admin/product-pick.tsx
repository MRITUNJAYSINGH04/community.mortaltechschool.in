"use client";

import { useRouter } from "next/navigation";

/** Shows the money from one product or payment link only. */
export function ProductPick({ items, value }: { items: [id: string, title: string][]; value: string }) {
  const router = useRouter();
  return <select aria-label="Product" className="field w-auto max-w-full sm:max-w-80" value={value} onChange={(e) => router.push(`/admin/reports?tab=revenue${e.target.value && `&product=${e.target.value}`}`)}><option value="">All products</option>{items.map(([id, title]) => <option key={id} value={id}>{title}</option>)}</select>;
}
