"use client";

import { type FormEvent, useState } from "react";
import Button from "@/components/ui/button";
import { nextSeq } from "@/lib/api";
import { CONTRACTS } from "@/lib/config";
import {
  cleanDomain,
  createAction,
  formError,
  inviteFragment,
  makeInvites,
  MAX_OPTIONS,
  MIN_OPTIONS,
  organiserText,
  voteDuration,
} from "@/lib/org";
import { loadActive, signAction } from "@/lib/session";
import { relayOrg } from "./ballot";
import ClosesAt, { showDate } from "./ClosesAt";
import css from "./org.module.css";

/** The invite links of a new vote, in order. */
export type MadeLinks = { question: string; urls: string[] };

/** The form. It mounts only once someone is signed in, so it can read the clock. */
export default function VoteForm({ onMade }: { onMade: (made: MadeLinks, text: string) => void }) {
  const [name, setName] = useState("");
  const [domain, setDomain] = useState("");
  const [question, setQuestion] = useState("");
  const [options, setOptions] = useState(["", ""]);
  const [count, setCount] = useState("10");
  const [closes, setCloses] = useState(() => Math.ceil((Date.now() + 7 * 86_400_000) / 3_600_000) * 3_600_000);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const shown = cleanDomain(domain);

  const create = async (e: FormEvent) => {
    e.preventDefault();
    const s = loadActive();
    if (!s) return setError("Your session has ended. Sign in again.");
    const n = Number(count);
    const wrong = formError({ name, domain, question, options, invites: n });
    if (wrong) return setError(wrong);
    if (voteDuration(closes) === null) return setError("Choose a closing time between 1 minute and 30 days from now.");
    setError("");
    setBusy(true);
    try {
      const { root, keys } = makeInvites(n);
      const seq = await nextSeq(s.pub);
      // The contract counts from when it runs, so measure just before signing.
      const duration = voteDuration(closes);
      if (duration === null) throw new Error("The closing time has passed. Choose a later one.");
      const b = {
        org: organiserText(name, shown ?? ""),
        question: question.trim(),
        options: options.map((o) => o.trim()),
        root,
        invites: n,
        duration,
      };
      const sig = await signAction(s, CONTRACTS.org, createAction(b), seq);
      const r = await relayOrg({ mode: "create", ...b, sessionPub: s.pub, seq, sig });
      onMade(
        {
          question: b.question,
          urls: keys.map((k, index) => `${window.location.origin}/org#${inviteFragment({ ballot: r.id, index, ...k })}`),
        },
        `Vote ${r.id} is open. Save the ${n} invite links now: nobody can make them again.`,
      );
    } catch (x) {
      setError((x as Error).message);
    } finally {
      setBusy(false);
    }
  };

  const resize = (n: number) => setOptions(Array.from({ length: n }, (_, i) => options[i] ?? ""));
  return (
    <form onSubmit={(e) => void create(e)} style={{ display: "grid", gap: 20, marginTop: 16, maxWidth: 560 }}>
      <label className={css.row}>
        Organiser
        <input value={name} onChange={(e) => setName(e.target.value)} placeholder="Acme" maxLength={60} required />
      </label>
      <label className={css.row}>
        Company domain (optional)
        <input
          value={domain}
          onChange={(e) => setDomain(e.target.value)}
          placeholder="acme.com"
          maxLength={80}
          autoCapitalize="none"
          spellCheck={false}
        />
        <span className="muted" style={{ fontSize: 14 }}>
          Voters see the name and domain. Nobody verifies them, and the domain does not limit who can vote. Only your invite links do.
        </span>
      </label>
      <label className={css.row}>
        Question
        <input
          value={question}
          onChange={(e) => setQuestion(e.target.value)}
          placeholder="Should we move the office?"
          maxLength={200}
          required
        />
      </label>
      <fieldset className={css.row} style={{ border: 0, margin: 0, padding: 0, gap: 10 }}>
        <legend style={{ padding: 0, marginBottom: 6 }}>Options</legend>
        <div className={css.count}>
          <button
            type="button"
            className={css.mini}
            aria-label="One option fewer"
            disabled={options.length <= MIN_OPTIONS}
            onClick={() => resize(options.length - 1)}
          >
            −
          </button>
          <output aria-live="polite">{options.length}</output>
          <button
            type="button"
            className={css.mini}
            aria-label="One option more"
            disabled={options.length >= MAX_OPTIONS}
            onClick={() => resize(options.length + 1)}
          >
            +
          </button>
          <span className="muted" style={{ fontSize: 14 }}>
            Choose {MIN_OPTIONS} to {MAX_OPTIONS} options
          </span>
        </div>
        {options.map((o, i) => (
          <div key={i} className={css.option}>
            <input
              value={o}
              onChange={(e) => setOptions(options.map((x, j) => (j === i ? e.target.value : x)))}
              placeholder={`Option ${i + 1}`}
              aria-label={`Option ${i + 1}`}
              maxLength={80}
              required
            />
            <button
              type="button"
              className={css.mini}
              aria-label={`Remove option ${i + 1}`}
              disabled={options.length <= MIN_OPTIONS}
              onClick={() => setOptions(options.filter((_, j) => j !== i))}
            >
              ×
            </button>
          </div>
        ))}
      </fieldset>
      <label className={css.row}>
        How many people can vote
        <input value={count} onChange={(e) => setCount(e.target.value)} inputMode="numeric" required />
      </label>
      <ClosesAt value={closes} onChange={setCloses} />
      <div className={css.preview} aria-label="Preview">
        <div className="muted" style={{ fontSize: 14 }}>
          What voters will see
        </div>
        <strong style={{ display: "block", marginTop: 8, overflowWrap: "anywhere" }}>{question.trim() || "Your question"}</strong>
        <div className="muted" style={{ fontSize: 14, overflowWrap: "anywhere" }}>
          From {organiserText(name, shown ?? "") || "your company"}. Closes {showDate(closes)}.
        </div>
        <ul>
          {options.map((o, i) => (
            <li key={i}>
              <span className={css.dot} aria-hidden="true" />
              {o.trim() || `Option ${i + 1}`}
            </li>
          ))}
        </ul>
      </div>
      <div>
        <Button type="submit" disabled={busy}>
          {busy ? "Opening…" : "Open the vote"}
        </Button>
      </div>
      {error && (
        <p className="notice err" role="alert" style={{ margin: 0 }}>
          {error}
        </p>
      )}
    </form>
  );
}
