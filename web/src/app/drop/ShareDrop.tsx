"use client";

import { useEffect, useState } from "react";
import Button from "@/components/ui/button";
import { dropHash, type DropRef } from "@/lib/drop";
import { qrImage } from "@/lib/qr";

/** A drop's public link and its QR code. */
export default function ShareDrop({ at }: { at: DropRef }) {
  const [qr, setQr] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);
  const url = `${window.location.origin}/drop#${dropHash(at)}`;
  useEffect(() => void qrImage(url, 320).then(setQr), [url]);

  return (
    <div style={{ display: "flex", flexWrap: "wrap", gap: 18, alignItems: "center" }}>
      {/* eslint-disable-next-line @next/next/no-img-element */}
      {qr && <img src={qr} width={160} height={160} alt="QR code for this drop" style={{ borderRadius: 12 }} />}
      <div style={{ display: "grid", gap: 8, minWidth: 0, flex: "1 1 220px", justifyItems: "start" }}>
        <strong>Share it with everyone. It holds no secret.</strong>
        <span className="mono" style={{ fontSize: 12, overflowWrap: "anywhere" }}>
          {url}
        </span>
        <Button variant="dark" onClick={() => void navigator.clipboard.writeText(url).then(() => setCopied(true))}>
          {copied ? "Link copied" : "Copy link"}
        </Button>
      </div>
    </div>
  );
}
