"use client";

import { useEffect, useRef, useState } from "react";
import { WALLET_WINDOW_EVENT, type WalletWindowRequest } from "@/lib/wallet";
import Button from "@/components/ui/button";

/** The step before a wallet that signs in its own window, such as Albedo: the
 *  press here is what lets the browser open that window. */
export default function WalletWindowHost() {
  const [request, setRequest] = useState<WalletWindowRequest | null>(null);
  const [opened, setOpened] = useState(false);
  const openRef = useRef<HTMLButtonElement | null>(null);

  useEffect(() => {
    const onRequest = (e: Event) => {
      const next = (e as CustomEvent<WalletWindowRequest>).detail;
      setOpened(false);
      setRequest(next);
      void next.done.then(() => setRequest((cur) => (cur === next ? null : cur)));
    };
    window.addEventListener(WALLET_WINDOW_EVENT, onRequest);
    return () => window.removeEventListener(WALLET_WINDOW_EVENT, onRequest);
  }, []);

  useEffect(() => {
    if (!request) return;
    openRef.current?.focus();
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") request.cancel();
    };
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [request]);

  if (!request) return null;

  return (
    <div className="gt-alert-backdrop" role="presentation">
      <div className="gt-alert" role="dialog" aria-modal="true" aria-labelledby="ww-title" aria-describedby="ww-msg">
        <h2 id="ww-title" className="hd gt-alert__title">
          Approve in {request.wallet}
        </h2>
        <p id="ww-msg" className="gt-alert__msg">
          {opened
            ? `Waiting for ${request.wallet}. If you closed its window, cancel and try again.`
            : `The transaction is ready. ${request.wallet} opens in a small window, where you check it and sign.`}
        </p>
        <div className="gt-alert__actions">
          <Button variant="dark" onClick={request.cancel}>
            Cancel
          </Button>
          <Button
            ref={openRef}
            disabled={opened}
            onClick={() => {
              setOpened(true);
              request.open();
            }}
          >
            {opened ? "Waiting…" : `Open ${request.wallet}`}
          </Button>
        </div>
      </div>
    </div>
  );
}
