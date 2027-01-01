/** Five stars, with the first n filled. */
export const Stars = ({ n }: { n: number }) => (
  <span role="img" aria-label={`${n} out of 5 stars`} className="inline-flex gap-0.5">{[1, 2, 3, 4, 5].map((i) => <svg key={i} viewBox="0 0 24 24" aria-hidden="true" className={`size-[18px] ${i <= n ? "text-gold" : "text-edge"}`}><path fill="currentColor" d="m12 2.8 2.8 5.9 6.500.800-4.800 4.500 1.300 6.400L12 17.200l-5.800 3.200 1.300-6.400L2.700 9.500l6.500-.800z" /></svg>)}</span>
);
