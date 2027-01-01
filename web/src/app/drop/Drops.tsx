"use client";

import { useEffect, useState } from "react";
import { dropFromHash, dropHash, type DropRef } from "@/lib/drop";
import ClaimShare from "./ClaimShare";
import MakeDrop from "./MakeDrop";
import RecentDrops from "./RecentDrops";

/** One drop when the address ends in its number, otherwise the newest drops
 *  and the form that makes one. */
export default function Drops() {
  const [drop, setDrop] = useState<DropRef | null | undefined>(undefined);
  useEffect(() => {
    const sync = () => setDrop(dropFromHash(window.location.hash));
    const first = setTimeout(sync, 0);
    window.addEventListener("hashchange", sync);
    return () => {
      clearTimeout(first);
      window.removeEventListener("hashchange", sync);
    };
  }, []);

  if (drop === undefined) return <p className="muted">Reading the link…</p>;
  if (drop) return <ClaimShare key={dropHash(drop)} at={drop} />;
  return (
    <div style={{ display: "grid", gap: 20 }}>
      <RecentDrops />
      <MakeDrop />
    </div>
  );
}
