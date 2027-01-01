"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { NETWORK_NAME } from "@/lib/config";
import Button from "@/components/ui/button";
import { signInHref } from "@/lib/returnto";
import { logoutOnChain, signOut } from "@/lib/session";
import { useSession } from "@/lib/useSession";
import { setPrivateWorking, usePrivate } from "@/lib/zk/active";
import { type DrawerItem, FEATURES_ITEMS, Icon, NAV_ICONS, PROTOCOL_ITEMS } from "./menu";

type DrawerKey = "features" | "protocol" | null;

/** One entry of a drop-down menu. */
function DrawerCell({ item, onClick }: { item: DrawerItem; onClick: () => void }) {
  const body = (
    <>
      <span className="gt-drawer__icon" aria-hidden="true">
        {item.icon}
      </span>
      <span className="gt-drawer__body">
        <span className="gt-drawer__title">
          {item.title}
          {item.external && " ↗"}
        </span>
        <span className="gt-drawer__desc">{item.desc}</span>
      </span>
    </>
  );
  const shared = { href: item.href, className: "gt-drawer__cell", onClick };
  if (item.external)
    return (
      <a {...shared} target="_blank" rel="noreferrer">
        {body}
      </a>
    );
  return item.hard ? <a {...shared}>{body}</a> : <Link {...shared}>{body}</Link>;
}

/** The site header. `overlay` floats it, clear, over the dark home hero. */
export default function AppBar({ overlay = false }: { overlay?: boolean }) {
  const pathname = usePathname();
  const router = useRouter();
  const [open, setOpen] = useState<DrawerKey>(null);
  const [mobileOpen, setMobileOpen] = useState(false);
  const [session, syncSession] = useSession();
  const [authBusy, setAuthBusy] = useState(false);
  // The private page has a session of its own, so the button is about that one there.
  const onPrivatePage = pathname === "/private";
  const priv = usePrivate();
  const signedIn = onPrivatePage ? priv.session : session;
  const signingIn = onPrivatePage && priv.working;
  const authLabel = authBusy ? "Signing out…" : signingIn ? "Signing in…" : signedIn ? "Sign Out" : "Sign In";
  const [atTop, setAtTop] = useState(true);
  const headerRef = useRef<HTMLElement | null>(null);
  const closeTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const hoverStamp = useRef<{ key: DrawerKey; time: number }>({ key: null, time: 0 });
  // A drawer opened by a click stays open until another click, Escape or a
  // click outside; a drawer opened by hover closes when the pointer leaves.
  const pinned = useRef(false);

  const close = () => {
    pinned.current = false;
    setOpen(null);
  };

  const closeFromHover = () => {
    if (!pinned.current) setOpen(null);
  };

  const openFromHover = (key: DrawerKey, timeStamp: number) => {
    clearTimer();
    if (pinned.current) return;
    if (open !== key) {
      hoverStamp.current = { key, time: timeStamp };
    }
    setOpen(key);
  };

  const toggleFromClick = (key: DrawerKey, detail: number, timeStamp: number) => {
    clearTimer();
    const justHovered = detail > 0 && hoverStamp.current.key === key && timeStamp - hoverStamp.current.time < 450;
    if (justHovered) {
      hoverStamp.current = { key: null, time: 0 };
      pinned.current = true;
      setOpen(key);
      return;
    }
    if (open === key && pinned.current) return close();
    pinned.current = true;
    setOpen(key);
  };

  const clearTimer = () => {
    if (closeTimer.current) {
      clearTimeout(closeTimer.current);
      closeTimer.current = null;
    }
  };

  const scheduleClose = () => {
    clearTimer();
    if (pinned.current) return;
    closeTimer.current = setTimeout(() => setOpen(null), 130);
  };

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        pinned.current = false;
        setOpen(null);
        setMobileOpen(false);
      }
    };
    const onClick = (e: MouseEvent) => {
      if (headerRef.current && !headerRef.current.contains(e.target as Node)) {
        pinned.current = false;
        setOpen(null);
      }
    };
    document.addEventListener("keydown", onKey);
    document.addEventListener("mousedown", onClick);
    return () => {
      document.removeEventListener("keydown", onKey);
      document.removeEventListener("mousedown", onClick);
    };
  }, []);

  // The session may have expired while the person was away.
  useEffect(() => {
    window.addEventListener("focus", syncSession);
    return () => window.removeEventListener("focus", syncSession);
  }, [syncSession]);

  useEffect(() => {
    if (!overlay) return;
    const onScroll = () => setAtTop(window.scrollY < window.innerHeight * 0.5);
    const t = setTimeout(onScroll, 0);
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => {
      clearTimeout(t);
      window.removeEventListener("scroll", onScroll);
    };
  }, [overlay]);
  /** See-through over the hero, until the page scrolls or a menu opens. */
  const clear = overlay && atTop && !open && !mobileOpen;

  const handleAuth = async () => {
    close();
    setMobileOpen(false);
    if (onPrivatePage) {
      const { startPrivate, endPrivate } = await import("@/lib/zk/session");
      if (!priv.session) {
        setPrivateWorking(true);
        return startPrivate();
      }
      setAuthBusy(true);
      // As below, this works even if the chain can't be told.
      await endPrivate(priv.session).catch(() => undefined);
      setAuthBusy(false);
      return;
    }
    if (session) {
      setAuthBusy(true);
      try {
        // Signing out here works even if the chain can't be told.
        await logoutOnChain(session).catch(() => undefined);
        signOut();
      } finally {
        setAuthBusy(false);
      }
      // After signing out, go back to the landing page.
      router.push("/");
      return;
    }
    // The sign-in page explains what happens, then brings the person back here.
    // Poll and drop links need their hash: a gift link keeps its secret there.
    if (pathname === "/app") window.scrollTo({ top: 0, behavior: "smooth" });
    else window.location.assign(signInHref(pathname === "/poll" || pathname === "/drop" ? pathname + window.location.hash : pathname));
  };

  const drawerItems = open === "features" ? FEATURES_ITEMS : open === "protocol" ? PROTOCOL_ITEMS : null;

  const mobileLinks: [string, string][] = [
    ...(session ? [["/app", "My Session"] as [string, string]] : []),
    ["/account", "Account"],
    ["/drop", "Crowd Drop"],
    ["/payout", "List Payout"],
    ["/wallet", "Smart Wallet"],
    ["/badge", "Badge"],
    ["/private", "Private Sign-in"],
    ["/poll", "Demo Poll"],
    ["/guestbook", "Guestbook"],
    ["/lab", "Attack Lab"],
    ["/trust", `Trust (${NETWORK_NAME})`],
    ["/fees", "Fees & Limits"],
    ["/features", "All Features"],
  ];

  const navLink = (href: keyof typeof NAV_ICONS, label: string) => (
    <Link href={href} className={`gt-nav__item ${pathname === href ? "is-active" : ""}`} onMouseEnter={closeFromHover}>
      <Icon>{NAV_ICONS[href]}</Icon>
      <span>{label}</span>
    </Link>
  );

  const menuButton = (key: "features" | "protocol", label: string, active: boolean) => (
    <button
      type="button"
      className={`gt-nav__item ${open === key || active ? "is-active" : ""}`}
      aria-expanded={open === key}
      onMouseEnter={(e) => openFromHover(key, e.timeStamp)}
      onClick={(e) => toggleFromClick(key, e.detail, e.timeStamp)}
    >
      <Icon>{NAV_ICONS[key]}</Icon>
      <span>{label}</span>
      <Icon size={12} stroke={2} className={`gt-chev ${open === key ? "is-open" : ""}`}>
        <path d="m6 9 6 6 6-6" />
      </Icon>
    </button>
  );

  return (
    <header
      ref={headerRef}
      className={`gt-bar${overlay ? " gt-bar--overlay" : ""}${clear ? " gt-bar--clear" : ""}`}
      onMouseLeave={scheduleClose}
      onMouseEnter={clearTimer}
    >
      <div className="wrap gt-bar__inner">
        <Link href="/" className="brand hd gt-brand" aria-label="Totient home" onClick={close}>
          <svg width="22" height="22" viewBox="64 64 384 384" fill="none" aria-hidden="true">
            <path d="M 106 92 H 346 V 132 H 276 V 300 H 236 V 132 H 106 Z" fill="currentColor" />
            <rect x="366" y="92" width="40" height="40" fill="var(--mark)" />
            <path
              d="M 216 202 H 195 A 69 69 0 0 0 195 340 H 317 A 69 69 0 0 0 317 202 H 296"
              stroke="currentColor"
              strokeWidth="40"
              strokeLinecap="butt"
            />
            <rect x="236" y="380" width="40" height="40" fill="currentColor" />
          </svg>
          <span>Totient</span>
        </Link>

        {/* Wide screens */}
        <nav className="gt-nav" aria-label="Main">
          {menuButton(
            "features",
            "Features",
            FEATURES_ITEMS.some((i) => i.href === pathname),
          )}
          <span className="gt-sep" aria-hidden="true" />
          {navLink("/lab", "Attack Lab")}
          <span className="gt-sep" aria-hidden="true" />
          {navLink("/trust", "Trust")}
          <span className="gt-sep" aria-hidden="true" />
          {menuButton("protocol", "Resources", pathname === "/fees")}
          <span className="gt-sep" aria-hidden="true" />
          {navLink("/poll", "Live Poll")}
          {navLink("/account", "Account")}
          {session && navLink("/app", "My Session")}
        </nav>

        <div className="gt-actions">
          <Button
            size="sm"
            variant={signedIn ? "dark" : "light"}
            icon={null}
            disabled={authBusy || signingIn}
            onClick={() => void handleAuth()}
          >
            {authLabel}
          </Button>
          <button
            type="button"
            className="gt-burger"
            aria-label="Toggle navigation menu"
            aria-expanded={mobileOpen}
            onClick={() => setMobileOpen((v) => !v)}
          >
            <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" aria-hidden="true">
              {mobileOpen ? <path d="M6 6l12 12M18 6L6 18" /> : <path d="M4 7h16M4 12h16M4 17h16" />}
            </svg>
          </button>
        </div>
      </div>

      {/* The open drop-down menu */}
      {drawerItems && (
        <div className="gt-drawer" role="region" aria-label={`${open} menu`}>
          <div className="wrap gt-drawer__grid">
            {drawerItems.map((item) => (
              <DrawerCell key={item.title} item={item} onClick={close} />
            ))}
          </div>
        </div>
      )}

      {/* Narrow screens */}
      {mobileOpen && (
        <div className="gt-mobile">
          <div className="wrap gt-mobile__list">
            <button type="button" disabled={authBusy || signingIn} onClick={() => void handleAuth()}>
              {authLabel}
            </button>
            {mobileLinks.map(([href, label]) => (
              <Link key={href} href={href} onClick={() => setMobileOpen(false)}>
                {label}
              </Link>
            ))}
          </div>
        </div>
      )}
    </header>
  );
}
