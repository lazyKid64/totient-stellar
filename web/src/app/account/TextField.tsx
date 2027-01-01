import type { CSSProperties } from "react";

/** The look of a text box or drop-down in the account cards. */
export const FIELD: CSSProperties = {
  width: "100%",
  padding: "10px 12px",
  borderRadius: 10,
  border: "1px solid var(--line2)",
  background: "var(--well)",
  color: "var(--ink)",
};

type TextFieldProps = {
  id: string;
  label: string;
  value: string;
  onChange: (value: string) => void;
  placeholder?: string;
  /** For an address or identity: fixed-width and smaller. */
  code?: boolean;
  /** Space under the box, in pixels. */
  below: number;
};

/** A labelled text box. */
export default function TextField({ id, label, value, onChange, placeholder, code = false, below }: TextFieldProps) {
  return (
    <>
      <label htmlFor={id} className="muted" style={{ fontSize: 13 }}>
        {label}
      </label>
      <input
        id={id}
        value={value}
        onChange={(e) => onChange(e.target.value)}
        placeholder={placeholder}
        className={code ? "mono" : undefined}
        style={{ ...FIELD, margin: `6px 0 ${below}px`, ...(code ? { fontSize: 12 } : {}) }}
      />
    </>
  );
}
