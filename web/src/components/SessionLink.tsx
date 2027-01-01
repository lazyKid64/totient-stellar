"use client";

import Link from "next/link";
import { useSession } from "@/lib/useSession";

/** The footer's link to /app, named for what the visitor finds there. */
export default function SessionLink() {
  const [session] = useSession();
  return <Link href="/app">{session ? "My session" : "Sign in"}</Link>;
}
