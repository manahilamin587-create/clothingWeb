"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useCallback, useEffect, useRef, useState } from "react";

const NAV_LINKS = [
  { href: "/shop", label: "Shop All" },
  { href: "/shop?category=Kurtas", label: "Kurtas" },
  { href: "/shop?category=Sets", label: "Sets" },
  { href: "/shop?category=Shirts", label: "Shirts" },
  { href: "/shop?category=Trousers", label: "Trousers" },
] as const;

interface SiteHeaderProps {
  bagCount: number;
}

export function SiteHeader({ bagCount }: SiteHeaderProps) {
  const pathname = usePathname();
  const [menuOpen, setMenuOpen] = useState(false);
  const [mobileSearchOpen, setMobileSearchOpen] = useState(false);

  const menuButtonRef = useRef<HTMLButtonElement>(null);
  const closeButtonRef = useRef<HTMLButtonElement>(null);
  const drawerRef = useRef<HTMLDivElement>(null);
  const mobileSearchInputRef = useRef<HTMLInputElement>(null);

  const closeMenu = useCallback((returnFocus = true) => {
    setMenuOpen(false);
    if (returnFocus) {
      requestAnimationFrame(() => {
        menuButtonRef.current?.focus();
      });
    }
  }, []);

  useEffect(() => {
    if (!menuOpen) return;

    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    closeButtonRef.current?.focus();

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        event.preventDefault();
        closeMenu(true);
        return;
      }

      if (event.key === "Tab" && drawerRef.current) {
        const focusable = drawerRef.current.querySelectorAll<HTMLElement>(
          'a[href], button:not([disabled]), input:not([disabled]), [tabindex]:not([tabindex="-1"])',
        );
        if (focusable.length === 0) return;

        const first = focusable[0];
        const last = focusable[focusable.length - 1];

        if (event.shiftKey && document.activeElement === first) {
          event.preventDefault();
          last.focus();
        } else if (!event.shiftKey && document.activeElement === last) {
          event.preventDefault();
          first.focus();
        }
      }
    };

    document.addEventListener("keydown", handleKeyDown);
    return () => {
      document.body.style.overflow = previousOverflow;
      document.removeEventListener("keydown", handleKeyDown);
    };
  }, [menuOpen, closeMenu]);

  useEffect(() => {
    if (mobileSearchOpen) {
      mobileSearchInputRef.current?.focus();
    }
  }, [mobileSearchOpen]);

  return (
    <header className="sticky top-0 z-40 border-b border-hairline bg-ivory/95 backdrop-blur-sm">
      {/* Demo & delivery notice strip */}
      <div className="bg-blush px-3 py-1.5 text-center text-xs font-medium tracking-wide text-ink">
        <span>Demo Store · Test Orders Only · Free delivery PKR 7,000+</span>
      </div>

      {/* Main header bar */}
      <div className="mx-auto flex h-14 max-w-7xl items-center justify-between gap-2 px-3 sm:px-6 lg:h-[72px] lg:px-8">
        {/* Left: Mobile menu toggle + Brand */}
        <div className="flex min-w-0 items-center gap-1 sm:gap-3">
          <button
            ref={menuButtonRef}
            type="button"
            onClick={() => setMenuOpen(true)}
            aria-label="Open navigation menu"
            aria-expanded={menuOpen}
            aria-controls="mobile-nav-drawer"
            className="inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-md text-ink transition-colors hover:bg-cream md:hidden"
          >
            <svg
              width="22"
              height="22"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="1.8"
              strokeLinecap="round"
              aria-hidden="true"
            >
              <line x1="3" y1="6" x2="21" y2="6" />
              <line x1="3" y1="12" x2="21" y2="12" />
              <line x1="3" y1="18" x2="21" y2="18" />
            </svg>
          </button>

          <Link
            href="/"
            className="truncate font-serif text-xl font-bold tracking-[0.06em] text-plum sm:text-2xl"
          >
            Loom &amp; Petal
          </Link>
        </div>

        {/* Center: Desktop primary nav */}
        <nav aria-label="Primary" className="hidden items-center gap-6 md:flex">
          {NAV_LINKS.map((link) => {
            const isActive =
              link.href === "/shop" && pathname === "/shop";
            return (
              <Link
                key={link.href}
                href={link.href}
                className={`text-sm font-medium transition-colors hover:text-plum ${
                  isActive ? "text-plum underline underline-offset-4" : "text-ink"
                }`}
              >
                {link.label}
              </Link>
            );
          })}
        </nav>

        {/* Right: Search + Bag count */}
        <div className="flex shrink-0 items-center gap-1 sm:gap-2">
          {/* Desktop search form */}
          <form
            action="/shop"
            method="GET"
            role="search"
            className="hidden items-center md:flex"
          >
            <label htmlFor="desktop-search" className="sr-only">
              Search products
            </label>
            <div className="relative flex items-center">
              <input
                id="desktop-search"
                name="q"
                type="search"
                maxLength={80}
                placeholder="Search kurtas, linen..."
                className="h-10 w-44 rounded-l-md border border-hairline bg-white px-3 text-sm text-ink placeholder:text-muted lg:w-56"
              />
              <button
                type="submit"
                aria-label="Submit search"
                className="inline-flex h-10 items-center justify-center rounded-r-md border border-l-0 border-hairline bg-cream px-3 text-sm font-medium text-ink transition-colors hover:bg-blush"
              >
                <svg
                  width="16"
                  height="16"
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="2"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  aria-hidden="true"
                >
                  <circle cx="11" cy="11" r="8" />
                  <line x1="21" y1="21" x2="16.65" y2="16.65" />
                </svg>
              </button>
            </div>
          </form>

          {/* Mobile search toggle */}
          <button
            type="button"
            onClick={() => setMobileSearchOpen((prev) => !prev)}
            aria-label={mobileSearchOpen ? "Close search" : "Open search"}
            aria-expanded={mobileSearchOpen}
            aria-controls="mobile-search-panel"
            className="inline-flex h-11 w-11 items-center justify-center rounded-md text-ink transition-colors hover:bg-cream md:hidden"
          >
            <svg
              width="20"
              height="20"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="1.9"
              strokeLinecap="round"
              strokeLinejoin="round"
              aria-hidden="true"
            >
              <circle cx="11" cy="11" r="8" />
              <line x1="21" y1="21" x2="16.65" y2="16.65" />
            </svg>
          </button>

          {/* Account link (desktop) */}
          <Link
            href="/account"
            className="hidden h-11 items-center rounded-md px-2.5 text-sm font-medium text-ink transition-colors hover:bg-cream hover:text-plum sm:inline-flex"
          >
            Account
          </Link>

          {/* Bag count link */}
          <Link
            href="/shop"
            aria-label={`Shopping bag, ${bagCount} items`}
            className="inline-flex h-11 items-center gap-1.5 rounded-md border border-hairline bg-cream px-3 text-sm font-medium text-ink transition-colors hover:border-plum hover:bg-blush"
          >
            <svg
              width="18"
              height="18"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="1.8"
              strokeLinecap="round"
              strokeLinejoin="round"
              aria-hidden="true"
            >
              <path d="M6 2 3 6v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2V6l-3-4Z" />
              <line x1="3" y1="6" x2="21" y2="6" />
              <path d="M16 10a4 4 0 0 1-8 0" />
            </svg>
            <span className="hidden sm:inline">Bag</span>
            <span
              data-testid="bag-count"
              className="inline-flex min-w-5 items-center justify-center rounded-full bg-plum px-1.5 py-0.5 font-mono text-xs font-semibold text-ivory"
            >
              {bagCount}
            </span>
          </Link>
        </div>
      </div>

      {/* Expandable mobile search panel */}
      {mobileSearchOpen ? (
        <div
          id="mobile-search-panel"
          className="border-t border-hairline bg-cream px-3 py-3 md:hidden"
        >
          <form
            action="/shop"
            method="GET"
            role="search"
            className="flex items-center gap-2"
          >
            <label htmlFor="mobile-header-search" className="sr-only">
              Search products
            </label>
            <input
              ref={mobileSearchInputRef}
              id="mobile-header-search"
              name="q"
              type="search"
              maxLength={80}
              placeholder="Search styles, fabric..."
              className="h-11 min-w-0 flex-1 rounded-md border border-hairline bg-white px-3 text-sm text-ink placeholder:text-muted"
            />
            <button
              type="submit"
              className="h-11 shrink-0 rounded-md bg-plum px-4 text-sm font-semibold text-ivory transition-colors hover:bg-plum-hover"
            >
              Search
            </button>
          </form>
        </div>
      ) : null}

      {/* Mobile Navigation Drawer */}
      {menuOpen ? (
        <div className="fixed inset-0 z-50 md:hidden">
          <div
            className="fixed inset-0 bg-ink/50"
            aria-hidden="true"
            onClick={() => closeMenu(true)}
          />
          <div
            ref={drawerRef}
            id="mobile-nav-drawer"
            role="dialog"
            aria-modal="true"
            aria-label="Site navigation"
            className="fixed inset-y-0 left-0 flex w-full max-w-xs flex-col border-r border-hairline bg-ivory shadow-xl"
          >
            <div className="flex h-14 items-center justify-between border-b border-hairline px-4">
              <span className="font-serif text-xl font-bold tracking-[0.06em] text-plum">
                Loom &amp; Petal
              </span>
              <button
                ref={closeButtonRef}
                type="button"
                onClick={() => closeMenu(true)}
                aria-label="Close navigation menu"
                className="inline-flex h-11 w-11 items-center justify-center rounded-md text-ink transition-colors hover:bg-cream"
              >
                <svg
                  width="20"
                  height="20"
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="2"
                  strokeLinecap="round"
                  aria-hidden="true"
                >
                  <line x1="18" y1="6" x2="6" y2="18" />
                  <line x1="6" y1="6" x2="18" y2="18" />
                </svg>
              </button>
            </div>

            <div className="flex-1 overflow-y-auto px-4 py-5">
              <form
                action="/shop"
                method="GET"
                role="search"
                className="mb-6 flex items-center gap-2"
                onSubmit={() => closeMenu(false)}
              >
                <label htmlFor="drawer-search" className="sr-only">
                  Search catalog
                </label>
                <input
                  id="drawer-search"
                  name="q"
                  type="search"
                  maxLength={80}
                  placeholder="Search styles, fabric..."
                  className="h-11 min-w-0 flex-1 rounded-md border border-hairline bg-white px-3 text-sm text-ink placeholder:text-muted"
                />
                <button
                  type="submit"
                  className="h-11 shrink-0 rounded-md bg-plum px-3.5 text-sm font-semibold text-ivory hover:bg-plum-hover"
                >
                  Go
                </button>
              </form>

              <nav aria-label="Mobile navigation">
                <ul className="space-y-1">
                  <li>
                    <Link
                      href="/"
                      onClick={() => closeMenu(false)}
                      className="flex min-h-11 items-center rounded-md px-3 text-base font-medium text-ink transition-colors hover:bg-cream hover:text-plum"
                    >
                      Home
                    </Link>
                  </li>
                  {NAV_LINKS.map((link) => (
                    <li key={link.href}>
                      <Link
                        href={link.href}
                        onClick={() => closeMenu(false)}
                        className="flex min-h-11 items-center rounded-md px-3 text-base font-medium text-ink transition-colors hover:bg-cream hover:text-plum"
                      >
                        {link.label}
                      </Link>
                    </li>
                  ))}
                  <li className="border-t border-hairline pt-2 mt-2">
                    <Link
                      href="/account"
                      onClick={() => closeMenu(false)}
                      className="flex min-h-11 items-center rounded-md px-3 text-base font-medium text-plum transition-colors hover:bg-cream"
                    >
                      Account / Sign in
                    </Link>
                  </li>
                </ul>
              </nav>
            </div>

            <div className="border-t border-hairline bg-cream px-4 py-4 text-xs text-muted">
              <p className="font-semibold text-ink">Lahore Ready-to-Wear Demo</p>
              <p className="mt-1">
                Domestic COD in Lahore, Karachi &amp; Islamabad · PKR 250 or Free
                at PKR 7,000.
              </p>
            </div>
          </div>
        </div>
      ) : null}
    </header>
  );
}
