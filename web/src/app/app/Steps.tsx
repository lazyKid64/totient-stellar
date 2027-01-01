import { NETWORK_NAME } from "@/lib/config";

const STEPS = [
  "Browser makes a one-time session key",
  "Google signs a token that names that key (nonce)",
  "Relayer checks the token and submits it to " + NETWORK_NAME,
  "Contract verifies RS256 itself and opens the session",
];

/** The steps of a sign-in: those before `at` are done. */
export default function Steps({ at, steps = STEPS }: { at: number; steps?: string[] }) {
  return (
    <ol className="steps" aria-label="Sign-in progress">
      {steps.map((s, i) => (
        <li key={s} className={i < at ? "done" : i === at ? "now" : "todo"}>
          <span className="dot" aria-hidden="true">
            {i < at ? "✓" : i === at ? <i className="spinner" /> : "·"}
          </span>
          <span>
            {s}
            {i === at && <span className="sr-only"> (in progress)</span>}
          </span>
        </li>
      ))}
    </ol>
  );
}
