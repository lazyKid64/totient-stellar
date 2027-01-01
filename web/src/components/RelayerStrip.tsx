"use client";

import { useEffect, useState } from "react";
import { read } from "@/lib/api";
import { NETWORK_NAME } from "@/lib/config";
import { STROOPS } from "@/lib/xlm";

type Relayer = { address: string; balance: number };

/** Who pays for wallet-free transactions: the relayer's address and balance.
 *  It only forwards what your session key signed; the contract checks it all. */
export default function RelayerStrip() {
  // undefined while loading, null when there is no relayer to name.
  const [r, setR] = useState<Relayer | null>();
  useEffect(() => {
    let cancelled = false;
    void read<Relayer>("/api/relayer").then((r) => !cancelled && setR(r?.ok ? r : null));
    return () => {
      cancelled = true;
    };
  }, []);
  if (r === undefined) return null;
  return (
    <p className="notice" style={{ fontSize: 13, margin: "24px 0 0" }}>
      <strong>Who pays the fee:</strong>{" "}
      {r ? (
        <>
          the relayer <span className="mono">{r.address}</span> holds{" "}
          <span className="mono">{(r.balance / STROOPS).toLocaleString(undefined, { maximumFractionDigits: 2 })} XLM</span> on{" "}
          {NETWORK_NAME}.
        </>
      ) : (
        <>a relayer account on {NETWORK_NAME}.</>
      )}{" "}
      It only forwards what your session key signed. It cannot change it or sign for you, and the contract checks everything again.
    </p>
  );
}
