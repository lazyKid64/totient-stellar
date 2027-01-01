"use client";

import { useEffect, useState } from "react";
import { dropFromHash } from "@/lib/drop";
import ClaimShare from "./ClaimShare";
import MakeDrop from "./MakeDrop";
import RecentDrops from "./RecentDrops";

/** One drop when the address ends in its number, otherwise the newest drops
 *  and the form that makes one. */
export default function Drops() {
  const [id, setId] = useState<number | null | undefined>(undefined);
  useEffect(() => {
    const sync = () => setId(dropFromHash(window.location.hash));
    const first = setTimeout(sync, 0);
    window.addEventListener("hashchange", sync);
    return () => {
      clearTimeout(first);
      window.removeEventListener("hashchange", sync);
    };
  }, []);

  if (id === undefined) return <p className="muted">Reading the link…</p>;
  if (id !== null) return <ClaimShare key={id} id={id} />;
  return (
    <div style={{ display: "grid", gap: 20 }}>
      <RecentDrops />
      <MakeDrop />
    </div>
  );
}
