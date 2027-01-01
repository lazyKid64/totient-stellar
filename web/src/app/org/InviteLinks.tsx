"use client";

import { useState } from "react";
import Button from "@/components/ui/button";
import { qrImage } from "@/lib/qr";
import css from "./org.module.css";
import type { MadeLinks } from "./VoteForm";

type InviteLinksProps = {
  links: MadeLinks;
  /** The browser refused to copy; gets what to do instead. */
  onBlocked: (message: string) => void;
};

/** The invite links of a vote, to copy, download, scan or send one by one. */
export default function InviteLinks({ links, onBlocked }: InviteLinksProps) {
  const [copied, setCopied] = useState<number | "all" | null>(null);
  const [qr, setQr] = useState<{ i: number; src: string } | null>(null);

  const showQr = async (i: number) => {
    if (qr?.i === i) return setQr(null);
    setQr({ i, src: await qrImage(links.urls[i], 360, 2) });
  };

  const copy = async (which: number | "all") => {
    try {
      await navigator.clipboard.writeText(which === "all" ? links.urls.join("\n") : links.urls[which]);
      setCopied(which);
    } catch {
      onBlocked("Your browser blocked copying. Download the links instead.");
    }
  };
  const download = () => {
    const a = document.createElement("a");
    a.href = URL.createObjectURL(new Blob([links.urls.join("\n") + "\n"], { type: "text/plain" }));
    a.download = "invite-links.txt";
    a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 1000);
  };

  return (
    <div style={{ marginTop: 24 }}>
      <h3 style={{ margin: 0, fontSize: 18, overflowWrap: "anywhere" }}>Invite links for “{links.question}”</h3>
      <p className="muted">Send each person a different link. Anyone who has a link can use it, so share them privately.</p>
      <div style={{ display: "flex", gap: 10, flexWrap: "wrap" }}>
        <Button size="sm" onClick={() => void copy("all")}>
          {copied === "all" ? "Copied" : "Copy all links"}
        </Button>
        <Button size="sm" variant="dark" onClick={download}>
          Download links
        </Button>
      </div>
      <ol
        style={{
          margin: "16px 0 0",
          paddingLeft: 28,
          display: "grid",
          gridTemplateColumns: "minmax(0, 1fr)",
          gap: 8,
          maxHeight: 420,
          overflowY: "auto",
        }}
      >
        {links.urls.map((u, i) => (
          <li key={u} style={{ minWidth: 0 }}>
            <span style={{ display: "flex", gap: 12, alignItems: "center", minWidth: 0 }}>
              <span
                className="mono muted"
                style={{ flex: 1, minWidth: 0, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}
              >
                {u}
              </span>
              <button type="button" className={css.link} onClick={() => void copy(i)} aria-label={`Copy invite link ${i + 1}`}>
                {copied === i ? "Copied" : "Copy"}
              </button>
              <button
                type="button"
                className={css.link}
                onClick={() => void showQr(i)}
                aria-label={`QR code for invite link ${i + 1}`}
                aria-expanded={qr?.i === i}
              >
                QR
              </button>
              <a
                className={css.link}
                href={`https://wa.me/?text=${encodeURIComponent(`Your private link to vote on "${links.question}". It works once: ${u}`)}`}
                target="_blank"
                rel="noreferrer"
                aria-label={`Send invite link ${i + 1} on WhatsApp`}
              >
                WhatsApp
              </a>
            </span>
            {qr?.i === i && (
              // eslint-disable-next-line @next/next/no-img-element
              <img
                src={qr.src}
                width={180}
                height={180}
                alt={`QR code for invite link ${i + 1}`}
                style={{ borderRadius: 10, margin: "8px 0" }}
              />
            )}
          </li>
        ))}
      </ol>
    </div>
  );
}
