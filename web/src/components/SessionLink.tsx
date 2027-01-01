"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useSession } from "@/lib/useSession";
import { usePrivate } from "@/lib/zk/active";

/** The footer's link to the session, named for what the visitor finds there. */
export default function SessionLink() {
  const [session] = useSession();
  const priv = usePrivate();
  if (usePathname() === "/private") return <Link href="/private">{priv.session ? "My session" : "Sign in privately"}</Link>;
  return <Link href="/app">{session ? "My session" : "Sign in"}</Link>;
}
