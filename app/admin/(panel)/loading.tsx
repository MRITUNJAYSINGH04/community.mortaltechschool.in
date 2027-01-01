/* Grey blocks shown while an admin page loads. */
export default function Loading() {
  return <div role="status" aria-label="Loading"><div className="skeleton mb-7 h-9 w-56" />{[1, 2, 3, 4, 5].map((i) => <div key={i} className="skeleton mb-3 h-20" />)}</div>;
}
