"use client";

import { useEffect, useState } from "react";
import Button from "@/components/ui/button";
import { type Linked, parseSlip, type Slip } from "@/lib/payout";
import ClaimSlip from "./ClaimSlip";
import MakePayout from "./MakePayout";
import MyPayout from "./MyPayout";

// Kept in this tab only: the link a person opened, so it survives the Google
// sign-in, and the sender's list, so a reload does not lose it.
const SLIP = "totient.slip";
const LIST = "totient.payoutList";

function recall<T>(key: string): T | null {
  try {
    return JSON.parse(sessionStorage.getItem(key) ?? "null");
  } catch {
    return null;
  }
}

function keep(key: string, value: unknown): void {
  try {
    if (value) sessionStorage.setItem(key, JSON.stringify(value));
    else sessionStorage.removeItem(key);
  } catch {
    // storage blocked or full: it stays on the page
  }
}

/** The link in the address bar, or the one opened earlier in this tab. */
function readSlip(): Slip | null {
  const fresh = parseSlip(window.location.hash);
  if (!fresh) return recall(SLIP);
  keep(SLIP, fresh);
  history.replaceState(null, "", window.location.pathname);
  return fresh;
}

/** A person's own row when they came by a link, otherwise the sender's side. */
export default function Payouts() {
  const [slip, setSlip] = useState<Slip | null | undefined>(undefined);
  const [list, setList] = useState<Linked | null>(null);
  useEffect(() => {
    const sync = () => setSlip(readSlip());
    const first = setTimeout(() => {
      sync();
      setList(recall(LIST));
    }, 0);
    window.addEventListener("hashchange", sync);
    return () => {
      clearTimeout(first);
      window.removeEventListener("hashchange", sync);
    };
  }, []);

  const show = (l: Linked | null) => {
    keep(LIST, l);
    setList(l);
  };
  const leave = () => {
    keep(SLIP, null);
    setSlip(null);
  };

  if (slip === undefined) return <p className="muted">Reading the link…</p>;
  if (slip)
    return (
      <div style={{ display: "grid", gap: 20 }}>
        <ClaimSlip key={`${slip.payout}.${slip.index}`} slip={slip} />
        <div>
          <Button variant="dark" onClick={leave}>
            Make your own payout
          </Button>
        </div>
      </div>
    );
  return list ? <MyPayout key={list.payout} list={list} onClose={() => show(null)} /> : <MakePayout onList={show} />;
}
