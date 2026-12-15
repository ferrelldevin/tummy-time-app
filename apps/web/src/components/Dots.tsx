/**
 * Progress dots (the design studio's pick): one dot per lesson or step. Done dots are filled in
 * the action color, the one you are on (or the next one) is a longer peach pill, the rest are
 * hollow. The words next to the dots always say the same thing ("2 of 6 lessons done"), so the
 * dots are hidden from screen readers. Past 12 they would crowd a small phone, so a bar is used.
 */
export function Dots({ done, total, current }: { done: number; total: number; current?: number }) {
  const on = current ?? done;
  if (total > 12) {
    const pct = total === 0 ? 0 : Math.round((done / total) * 100);
    return (
      <div className="progress" aria-hidden="true">
        {/* Set through the DOM (CSSOM), which the page's Content Security Policy allows. */}
        <div className="progress__fill" style={{ inlineSize: `${String(pct)}%` }} />
      </div>
    );
  }
  return (
    <div className="dots" aria-hidden="true">
      {Array.from({ length: total }, (_, i) => (
        <span
          key={i}
          className={
            i === on
              ? "dots__dot dots__dot--on"
              : i < done
                ? "dots__dot dots__dot--done"
                : "dots__dot"
          }
        />
      ))}
    </div>
  );
}
