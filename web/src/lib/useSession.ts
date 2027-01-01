import { useCallback, useEffect, useState } from "react";
import { type Active, loadActive, SESSION_EVENT } from "./session";

/** This tab's session, kept up to date as the person signs in or out, and a
 *  function that reads it again (a session also ends by expiring). It is null
 *  on the first render, because the server cannot know it.
 *
 *  onChange must be stable (useCallback); it gets every reading. */
export function useSession(onChange?: (session: Active | null) => void): [Active | null, () => void] {
  const [session, setSession] = useState<Active | null>(null);
  const sync = useCallback(() => {
    const now = loadActive();
    setSession(now);
    onChange?.(now);
  }, [onChange]);
  useEffect(() => {
    const first = setTimeout(sync, 0);
    window.addEventListener(SESSION_EVENT, sync);
    return () => {
      clearTimeout(first);
      window.removeEventListener(SESSION_EVENT, sync);
    };
  }, [sync]);
  return [session, sync];
}
