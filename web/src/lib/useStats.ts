import { useEffect, useState } from "react";
import type { Stats } from "@/app/api/stats/route";
import { read } from "./api";

/** Live figures from the chain, read again every 15 seconds while the page is
 *  visible. Null until the first answer. */
export function useStats(): Stats | null {
  const [stats, setStats] = useState<Stats | null>(null);
  useEffect(() => {
    let live = true;
    const load = async () => {
      if (document.hidden) return;
      const r = await read<{ stats: Stats }>("/api/stats");
      if (live && r?.ok) setStats(r.stats);
    };
    void load();
    const t = setInterval(() => void load(), 15_000);
    return () => {
      live = false;
      clearInterval(t);
    };
  }, []);
  return stats;
}
