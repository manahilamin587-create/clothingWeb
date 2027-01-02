"use client";

import Link from "next/link";
import { usePathname, useSearchParams } from "next/navigation";
import {
  useCallback,
  useEffect,
  useRef,
  useState,
  useSyncExternalStore,
} from "react";

const emptySubscribe = () => () => {};
import { useStore } from "@/components/store-provider";

const NAV_LINKS = [
  { href: "/shop?sort=newest", key: "new-arrivals", label: "New Arrivals" },
  { href: "/collections/kurtas", key: "kurtas", label: "Kurtas" },
  { href: "/collections/sets", key: "sets", label: "Two-Piece Sets" },
  { href: "/collections/shirts", key: "shirts", label: "Shirts" },
  { href: "/collections/trousers", key: "trousers", label: "Trousers" },
] as const;

interface SiteHeaderProps {
  deliverySummary?: string;
  promoSummary?: string | null;
}

export function SiteHeader({
  deliverySummary = "PKR 250 delivery · Free at PKR 7,000+",
  promoSummary = null,
}: SiteHeaderProps) {
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const { bagCount, wishlistCount, openMiniBag } = useStore();
  const hydrated = useSyncExternalStore(emptySubscribe, () => true, () => false);
  const displayBagCount = hydrated ? bagCount : 0;
  const displayWishlistCount = hydrated ? wishlistCount : 0;
  const [menuOpen, setMenuOpen] = useState(false);
  const [searchOpen, setSearchOpen] = useState(false);

  const menuButtonRef = useRef<HTMLButtonElement>(null);
  const closeButtonRef = useRef<HTMLButtonElement>(null);
  const drawerRef = useRef<HTMLDivElement>(null);
  const mobileSearchInputRef = useRef<HTMLInputElement>(null);
  const bagButtonRef = useRef<HTMLButtonElement>(null);

  const isNavLinkActive = (key: (typeof NAV_LINKS)[number]["key"]): boolean => {
    if (key === "new-arrivals") {
      return pathname === "/shop" && searchParams.get("sort") === "newest";
    }
    return pathname === `/collections/${key}`;
  };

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
    if (searchOpen) {
      mobileSearchInputRef.current?.focus();
    }
  }, [searchOpen]);

  return (
    <header className="sticky top-0 z-40 border-b border-hairline/80 bg-ivory/95 backdrop-blur-md">
      {/* Compact Editorial Announcement Bar */}
      <div className="bg-plum px-3 py-1.5 text-center text-[11px] tracking-[0.06em] text-ivory/95 sm:text-xs">
        <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-center gap-x-2.5 gap-y-0.5">
          <span className="font-medium">{deliverySummary}</span>
          {promoSummary ? (
            <>
              <span aria-hidden="true" className="hidden text-gold sm:inline">
                ·
              </span>
              <span className="hidden text-blush sm:inline">{promoSummary}</span>
            </>
          ) : null}
          <span aria-hidden="true" className="text-gold/80">
            ·
          </span>
          <span className="text-ivory/80">Demo store · Test orders only</span>
        </div>
      </div>

      {/* Main Navigation Bar — zero brand truncation from 320px through 1920px */}
      <div className="mx-auto flex h-14 max-w-7xl items-center justify-between gap-1.5 px-2.5 sm:gap-3 sm:px-6 lg:h-[72px] lg:px-8">
        {/* Left: Mobile drawer button + Non-truncating Brand Wordmark */}
        <div className="flex shrink-0 items-center gap-1 sm:gap-2">
          <button
            ref={menuButtonRef}
            type="button"
            onClick={() => setMenuOpen(true)}
            aria-label="Open navigation menu"
            aria-expanded={menuOpen}
            aria-controls="mobile-nav-drawer"
            className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-md text-ink transition-colors hover:bg-cream sm:h-11 sm:w-11 lg:hidden"
          >
            <svg
              width="20"
              height="20"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="1.6"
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
            data-testid="brand-wordmark"
            className="shrink-0 whitespace-nowrap font-serif text-[17px] font-semibold uppercase tracking-[0.09em] text-plum transition-opacity hover:opacity-85 sm:text-xl sm:tracking-[0.12em] lg:text-[22px] lg:tracking-[0.13em]"
          >
            Loom &amp; Petal
          </Link>
        </div>

        {/* Center: Clean Editorial Desktop Navigation */}
        <nav
          aria-label="Primary"
          className="hidden items-center gap-4 lg:flex xl:gap-6 2xl:gap-7"
        >
          {NAV_LINKS.map((link) => {
            const isActive = isNavLinkActive(link.key);
            return (
              <Link
                key={link.key}
                href={link.href}
                aria-current={isActive ? "page" : undefined}
                className={`relative whitespace-nowrap py-1 text-[12px] font-medium uppercase tracking-[0.09em] transition-colors hover:text-plum xl:text-[13px] xl:tracking-[0.1em] ${
                  isActive
                    ? "text-plum after:absolute after:right-0 after:bottom-0 after:left-0 after:h-[1.5px] after:bg-plum"
                    : "text-ink/85"
                }`}
              >
                {link.label}
              </Link>
            );
          })}
        </nav>

        {/* Right: Search, Wishlist, Account, Bag */}
        <div className="flex shrink-0 items-center gap-0.5 sm:gap-1.5">
          {/* Wide Desktop inline search form (2xl+) so 1024px–1280px stay uncluttered */}
          <form
            action="/shop"
            method="GET"
            role="search"
            className="hidden items-center 2xl:flex"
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
                className="h-9 w-44 border-b border-hairline bg-transparent pr-7 pl-1 text-xs text-ink placeholder:text-muted/80 transition-colors focus:border-plum focus:outline-none"
              />
              <button
                type="submit"
                aria-label="Submit search"
                className="absolute right-0 inline-flex h-9 w-7 items-center justify-center text-ink/80 transition-colors hover:text-plum"
              >
                <svg
                  width="15"
                  height="15"
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="1.8"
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

          {/* Search toggle (< 2xl) */}
          <button
            type="button"
            onClick={() => setSearchOpen((prev) => !prev)}
            aria-label={searchOpen ? "Close search" : "Open search"}
            aria-expanded={searchOpen}
            aria-controls="mobile-search-panel"
            className="inline-flex h-10 w-10 items-center justify-center rounded-md text-ink transition-colors hover:bg-cream hover:text-plum sm:h-11 sm:w-11 2xl:hidden"
          >
            <svg
              width="19"
              height="19"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="1.7"
              strokeLinecap="round"
              strokeLinejoin="round"
              aria-hidden="true"
            >
              <circle cx="11" cy="11" r="8" />
              <line x1="21" y1="21" x2="16.65" y2="16.65" />
            </svg>
          </button>

          {/* Wishlist link */}
          <Link
            href="/wishlist"
            aria-label={`Favorites, ${displayWishlistCount} saved`}
            className="hidden h-11 items-center gap-1 rounded-md px-2 text-sm font-medium text-ink transition-colors hover:bg-cream hover:text-plum sm:inline-flex"
          >
            <svg
              width="18"
              height="18"
              viewBox="0 0 24 24"
              fill={displayWishlistCount > 0 ? "currentColor" : "none"}
              stroke="currentColor"
              strokeWidth="1.6"
              aria-hidden="true"
              className={displayWishlistCount > 0 ? "text-plum" : ""}
            >
              <path d="M12 21s-6.7-4.35-9.33-8.08C.8 10.25 1.72 6.2 5.2 5.1c2.16-.68 4.46.15 5.8 1.94C12.34 5.25 14.64 4.42 16.8 5.1c3.48 1.1 4.4 5.15 2.53 7.82C18.7 16.65 12 21 12 21Z" />
            </svg>
            <span
              data-testid="wishlist-count"
              className="font-mono text-[11px] text-muted"
            >
              {displayWishlistCount}
            </span>
          </Link>

          {/* Account link */}
          <Link
            href="/account"
            aria-label="Account"
            className="hidden h-11 items-center gap-1.5 rounded-md px-2 text-xs font-medium uppercase tracking-[0.08em] text-ink transition-colors hover:bg-cream hover:text-plum sm:inline-flex"
          >
            <svg
              width="17"
              height="17"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="1.6"
              strokeLinecap="round"
              strokeLinejoin="round"
              aria-hidden="true"
            >
              <circle cx="12" cy="8" r="4" />
              <path d="M4 20c1.5-4 5-6 8-6s6.5 2 8 6" />
            </svg>
            <span className="hidden xl:inline">Account</span>
          </Link>

          {/* Shopping Bag Drawer Trigger */}
          <button
            ref={bagButtonRef}
            type="button"
            onClick={() => openMiniBag(bagButtonRef.current)}
            aria-label={`Shopping bag, ${displayBagCount} items`}
            className="inline-flex h-10 items-center gap-1.5 rounded-md border border-hairline/90 bg-ivory px-2.5 text-xs font-medium uppercase tracking-[0.08em] text-ink transition-colors hover:border-plum hover:bg-cream sm:h-11 sm:px-3"
          >
            <svg
              width="17"
              height="17"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="1.6"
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
              className="inline-flex min-w-5 items-center justify-center rounded-full bg-plum px-1.5 py-0.5 font-mono text-[11px] font-semibold text-ivory"
            >
              {displayBagCount}
            </span>
          </button>
        </div>
      </div>

      {/* Expandable Search Panel (< 2xl) */}
      {searchOpen ? (
        <div
          id="mobile-search-panel"
          className="animate-fade-in border-t border-hairline bg-cream/95 px-3 py-3 2xl:hidden"
        >
          <form
            action="/shop"
            method="GET"
            role="search"
            className="mx-auto flex max-w-2xl items-center gap-2"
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
              placeholder="Search kurtas, lawn, linen..."
              className="h-11 min-w-0 flex-1 rounded-md border border-hairline bg-white px-3.5 text-sm text-ink placeholder:text-muted"
            />
            <button
              type="submit"
              className="h-11 shrink-0 rounded-md bg-plum px-5 text-xs font-semibold uppercase tracking-[0.1em] text-ivory transition-colors hover:bg-plum-hover"
            >
              Search
            </button>
          </form>
        </div>
      ) : null}

      {/* Mobile & Tablet Navigation Drawer */}
      {menuOpen ? (
        <div className="fixed inset-0 z-50 lg:hidden">
          <div
            className="animate-fade-in fixed inset-0 bg-ink/50 backdrop-blur-[2px]"
            aria-hidden="true"
            onClick={() => closeMenu(true)}
          />
          <div
            ref={drawerRef}
            id="mobile-nav-drawer"
            role="dialog"
            aria-modal="true"
            aria-label="Site navigation"
            className="animate-slide-in-left fixed inset-y-0 left-0 flex w-full max-w-xs flex-col border-r border-hairline bg-ivory shadow-2xl"
          >
            <div className="flex h-16 items-center justify-between border-b border-hairline px-5">
              <span className="whitespace-nowrap font-serif text-xl font-semibold uppercase tracking-[0.13em] text-plum">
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
                  strokeWidth="1.8"
                  strokeLinecap="round"
                  aria-hidden="true"
                >
                  <line x1="18" y1="6" x2="6" y2="18" />
                  <line x1="6" y1="6" x2="18" y2="18" />
                </svg>
              </button>
            </div>

            <div className="flex-1 overflow-y-auto px-5 py-6">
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
                  className="h-11 shrink-0 rounded-md bg-plum px-3.5 text-xs font-semibold uppercase tracking-wider text-ivory hover:bg-plum-hover"
                >
                  Go
                </button>
              </form>

              <nav aria-label="Mobile navigation">
                <p className="px-2 pb-2 font-mono text-[10px] uppercase tracking-[0.18em] text-muted">
                  Collections
                </p>
                <ul className="space-y-0.5">
                  <li>
                    <Link
                      href="/"
                      onClick={() => closeMenu(false)}
                      className="flex min-h-11 items-center rounded-md px-2 font-serif text-xl font-medium text-ink transition-colors hover:bg-cream hover:text-plum"
                    >
                      Home
                    </Link>
                  </li>
                  <li>
                    <Link
                      href="/shop"
                      onClick={() => closeMenu(false)}
                      className="flex min-h-11 items-center rounded-md px-2 font-serif text-xl font-medium text-ink transition-colors hover:bg-cream hover:text-plum"
                    >
                      Shop All
                    </Link>
                  </li>
                  {NAV_LINKS.map((link) => {
                    const isActive = isNavLinkActive(link.key);
                    return (
                      <li key={link.key}>
                        <Link
                          href={link.href}
                          aria-current={isActive ? "page" : undefined}
                          onClick={() => closeMenu(false)}
                          className={`flex min-h-11 items-center rounded-md px-2 font-serif text-xl font-medium transition-colors hover:bg-cream hover:text-plum ${
                            isActive ? "bg-blush/50 text-plum" : "text-ink"
                          }`}
                        >
                          {link.label}
                        </Link>
                      </li>
                    );
                  })}
                </ul>

                <p className="mt-6 border-t border-hairline px-2 pt-5 pb-2 font-mono text-[10px] uppercase tracking-[0.18em] text-muted">
                  Your Storefront
                </p>
                <ul className="space-y-0.5">
                  <li>
                    <Link
                      href="/wishlist"
                      onClick={() => closeMenu(false)}
                      className="flex min-h-11 items-center justify-between rounded-md px-2 text-sm font-medium text-ink hover:bg-cream hover:text-plum"
                    >
                      <span>Wishlist</span>
                      <span className="font-mono text-xs text-plum">
                        {displayWishlistCount}
                      </span>
                    </Link>
                  </li>
                  <li>
                    <Link
                      href="/cart"
                      onClick={() => closeMenu(false)}
                      className="flex min-h-11 items-center justify-between rounded-md px-2 text-sm font-medium text-ink hover:bg-cream hover:text-plum"
                    >
                      <span>Shopping Bag</span>
                      <span className="font-mono text-xs text-plum">
                        {displayBagCount}
                      </span>
                    </Link>
                  </li>
                  <li>
                    <Link
                      href="/account"
                      onClick={() => closeMenu(false)}
                      className="flex min-h-11 items-center rounded-md px-2 text-sm font-semibold text-plum hover:bg-cream"
                    >
                      Account / Sign in
                    </Link>
                  </li>
                  <li>
                    <Link
                      href="/account/orders"
                      onClick={() => closeMenu(false)}
                      className="flex min-h-11 items-center rounded-md px-2 text-sm text-ink hover:bg-cream hover:text-plum"
                    >
                      My Orders
                    </Link>
                  </li>
                  <li>
                    <Link
                      href="/help"
                      onClick={() => closeMenu(false)}
                      className="flex min-h-11 items-center rounded-md px-2 text-sm text-muted hover:bg-cream hover:text-ink"
                    >
                      Help, Shipping &amp; Returns
                    </Link>
                  </li>
                </ul>
              </nav>
            </div>

            <div className="border-t border-hairline bg-cream px-5 py-4 text-xs text-muted">
              <p className="font-medium text-ink">{deliverySummary}</p>
              <p className="mt-1">Demo store · Test orders only · All prices in PKR.</p>
            </div>
          </div>
        </div>
      ) : null}
    </header>
  );
}
