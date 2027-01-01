/** One large number with its meaning underneath. */
export default function Figure({ big, label, good }: { big: string; label: string; good?: boolean }) {
  return (
    <div>
      <p className={good ? "fig ok" : "fig"}>{big}</p>
      <p className="muted" style={{ margin: 0, fontSize: 13 }}>
        {label}
      </p>
    </div>
  );
}
