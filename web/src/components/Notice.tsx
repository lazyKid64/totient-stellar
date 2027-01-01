import type { CSSProperties } from "react";

export type Note = { kind: "ok" | "err"; text: string };

/** The result of an action, announced to screen readers. */
export default function Notice({ note, style }: { note: Note | null; style?: CSSProperties }) {
  if (!note) return null;
  const failed = note.kind === "err";
  return (
    <p className={failed ? "notice err" : "notice"} role={failed ? "alert" : "status"} style={style}>
      {note.text}
    </p>
  );
}
