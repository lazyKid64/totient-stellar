/** The bar under a poll option: its share of the votes, in percent. */
export default function ShareOfVotes({ pct }: { pct: number }) {
  return (
    <div style={{ height: 6, borderRadius: 3, background: "var(--line)" }} aria-hidden="true">
      <div style={{ width: `${pct}%`, height: "100%", borderRadius: 3, background: "var(--ink)", transition: "width .4s" }} />
    </div>
  );
}
