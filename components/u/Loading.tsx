import Wash from './Wash';

/** Loading state: the washed background with the outline of a page (photo, title, price, button) and a soft shimmer
    (site audit design pick 7, 2026-12-29; was one pulsing dot). */
export default function Loading({ src }: { src?: string }) {
  return (
    <>
      <Wash src={src} />
      <div role="status" aria-label="Loading" className="u-sk">
        <i className="ph" /><i className="l1" /><i className="l2" /><i className="bt" />
      </div>
    </>
  );
}
