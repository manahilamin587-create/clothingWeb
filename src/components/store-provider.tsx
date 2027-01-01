"use client";

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from "react";
import { createBrowserSupabaseClient } from "@/lib/supabase/client";
import type { QuoteConflict, QuotedLineItem } from "@/app/api/quote/route";
import type { CouponEvaluation } from "@/lib/pricing";

const CART_STORAGE_KEY = "loom_cart_v1";
const WISHLIST_STORAGE_KEY = "loom_wishlist_v1";

export interface RawBagItem {
  variantId: string;
  qty: number;
}

export interface ServerQuoteResponse {
  currency: "PKR";
  subtotalPkr: number;
  discountPkr: number;
  discountedSubtotalPkr: number;
  deliveryFeePkr: number;
  freeShippingThresholdPkr: number;
  amountToFreeShippingPkr: number;
  totalPkr: number;
  coupon: CouponEvaluation;
  lines: QuotedLineItem[];
  conflicts: QuoteConflict[];
  hasBlockingConflicts: boolean;
  shipping: {
    city: string;
    citySupported: boolean;
    estimatedDays: string;
    supportedCities: string[];
  };
}

export interface UndoState {
  variantId: string;
  qty: number;
  label: string;
}

interface StoreContextValue {
  items: RawBagItem[];
  bagCount: number;
  wishlistIds: string[];
  wishlistCount: number;
  quote: ServerQuoteResponse | null;
  quoteLoading: boolean;
  quoteError: string | null;
  city: string;
  couponCode: string;
  miniBagOpen: boolean;
  lastRemoved: UndoState | null;
  announcement: string;
  isSignedIn: boolean;
  setCity: (city: string) => void;
  setCouponCode: (code: string) => void;
  openMiniBag: (returnFocusEl?: HTMLElement | null) => void;
  closeMiniBag: () => void;
  refreshQuote: (overrides?: {
    items?: RawBagItem[];
    city?: string;
    couponCode?: string;
  }) => Promise<ServerQuoteResponse | null>;
  addToBag: (variantId: string, qty: number, label?: string) => Promise<void>;
  setItemQty: (variantId: string, qty: number, label?: string) => Promise<void>;
  removeItem: (variantId: string, label?: string) => Promise<void>;
  undoRemove: () => Promise<void>;
  acceptPriceChanges: () => Promise<void>;
  clearBag: () => Promise<void>;
  toggleWishlist: (productId: string, productName?: string) => Promise<void>;
  isWishlisted: (productId: string) => boolean;
}

const StoreContext = createContext<StoreContextValue | null>(null);

function readGuestCart(): RawBagItem[] {
  if (typeof window === "undefined") return [];
  try {
    const raw = window.localStorage.getItem(CART_STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed
      .filter(
        (item): item is RawBagItem =>
          item &&
          typeof item.variantId === "string" &&
          Number.isInteger(item.qty) &&
          item.qty > 0 &&
          item.qty <= 99,
      )
      .map((i) => ({ variantId: i.variantId, qty: i.qty }));
  } catch {
    return [];
  }
}

function writeGuestCart(items: RawBagItem[]) {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem(CART_STORAGE_KEY, JSON.stringify(items));
  } catch {}
}

function readGuestWishlist(): string[] {
  if (typeof window === "undefined") return [];
  try {
    const raw = window.localStorage.getItem(WISHLIST_STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return Array.from(
      new Set(parsed.filter((id): id is string => typeof id === "string")),
    );
  } catch {
    return [];
  }
}

function writeGuestWishlist(ids: string[]) {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem(WISHLIST_STORAGE_KEY, JSON.stringify(ids));
  } catch {}
}

export function StoreProvider({ children }: { children: ReactNode }) {
  const [items, setItems] = useState<RawBagItem[]>([]);
  const [wishlistIds, setWishlistIds] = useState<string[]>([]);
  const [userId, setUserId] = useState<string | null>(null);
  const [quote, setQuote] = useState<ServerQuoteResponse | null>(null);
  const [quoteLoading, setQuoteLoading] = useState(false);
  const [quoteError, setQuoteError] = useState<string | null>(null);
  const [city, setCityState] = useState("Lahore");
  const [couponCode, setCouponCodeState] = useState("");
  const [miniBagOpen, setMiniBagOpen] = useState(false);
  const [lastRemoved, setLastRemoved] = useState<UndoState | null>(null);
  const [announcement, setAnnouncement] = useState("");
  const [toastMessage, setToastMessage] = useState<string | null>(null);
  const toastTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const seenPricesRef = useRef<Map<string, number>>(new Map());
  const mergedForUserRef = useRef<string | null>(null);
  const triggerElRef = useRef<HTMLElement | null>(null);
  const itemsRef = useRef<RawBagItem[]>([]);
  const cityRef = useRef(city);
  const couponRef = useRef(couponCode);

  useEffect(() => {
    itemsRef.current = items;
  }, [items]);
  useEffect(() => {
    cityRef.current = city;
  }, [city]);
  useEffect(() => {
    couponRef.current = couponCode;
  }, [couponCode]);

  const announce = useCallback((text: string) => {
    setAnnouncement("");
    requestAnimationFrame(() => setAnnouncement(text));
    setToastMessage(text);
    if (toastTimerRef.current) clearTimeout(toastTimerRef.current);
    toastTimerRef.current = setTimeout(() => {
      setToastMessage(null);
    }, 3200);
  }, []);

  useEffect(() => {
    return () => {
      if (toastTimerRef.current) clearTimeout(toastTimerRef.current);
    };
  }, []);

  const refreshQuote = useCallback(
    async (overrides?: {
      items?: RawBagItem[];
      city?: string;
      couponCode?: string;
    }): Promise<ServerQuoteResponse | null> => {
      const targetItems = overrides?.items ?? itemsRef.current;
      const targetCity = overrides?.city ?? cityRef.current;
      const targetCoupon = overrides?.couponCode ?? couponRef.current;

      setQuoteLoading(true);
      setQuoteError(null);
      try {
        const res = await fetch("/api/quote", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          cache: "no-store",
          body: JSON.stringify({
            items: targetItems.map((item) => {
              const seen = seenPricesRef.current.get(item.variantId);
              return seen != null
                ? { variantId: item.variantId, qty: item.qty, expectedPricePkr: seen }
                : { variantId: item.variantId, qty: item.qty };
            }),
            city: targetCity,
            couponCode: targetCoupon || undefined,
          }),
        });

        if (!res.ok) {
          setQuoteError("Unable to refresh prices and stock right now.");
          return null;
        }

        const data = (await res.json()) as ServerQuoteResponse;
        // Record initial server prices for lines we haven't seen yet
        for (const line of data.lines) {
          if (
            line.status === "ok" &&
            !seenPricesRef.current.has(line.variantId)
          ) {
            seenPricesRef.current.set(line.variantId, line.unitPricePkr);
          }
        }
        setQuote(data);
        return data;
      } catch {
        setQuoteError("Network error while rechecking bag.");
        return null;
      } finally {
        setQuoteLoading(false);
      }
    },
    [],
  );

  // Sync guest vs authenticated cart & wishlist (merge once on sign-in, clear private state on sign-out)
  useEffect(() => {
    let active = true;
    const supabase = createBrowserSupabaseClient();

    async function syncForUser(uid: string | null) {
      if (!active) return;

      if (!uid) {
        // Signed out or guest: clear any prior user's in-memory state if transitioning from signed-in
        if (mergedForUserRef.current !== null) {
          mergedForUserRef.current = null;
          seenPricesRef.current.clear();
          setItems([]);
          setWishlistIds([]);
          setQuote(null);
          setLastRemoved(null);
          setUserId(null);
          return;
        }
        setUserId(null);
        const guestItems = readGuestCart();
        const guestWish = readGuestWishlist();
        itemsRef.current = guestItems;
        setItems(guestItems);
        setWishlistIds(guestWish);
        if (guestItems.length > 0) {
          void refreshQuote({ items: guestItems });
        }
        return;
      }

      setUserId(uid);

      // Merge guest items ONCE per signed-in user session in parallel (Task 2.8 & 2.9)
      if (mergedForUserRef.current !== uid) {
        mergedForUserRef.current = uid;
        const guestItems = readGuestCart();
        const guestWish = readGuestWishlist();

        if (guestItems.length > 0) writeGuestCart([]);
        if (guestWish.length > 0) writeGuestWishlist([]);

        await Promise.all([
          (async () => {
            try {
              if (guestItems.length > 0) {
                const res = await fetch("/api/cart", {
                  method: "POST",
                  headers: { "Content-Type": "application/json" },
                  keepalive: true,
                  body: JSON.stringify({ action: "merge", items: guestItems }),
                });
                if (!res.ok && res.status >= 500) {
                  writeGuestCart(guestItems);
                } else if (res.ok && active) {
                  const data = (await res.json()) as { items: RawBagItem[] };
                  itemsRef.current = data.items;
                  setItems(data.items);
                  if (data.items.length > 0) {
                    void refreshQuote({ items: data.items });
                  }
                }
              } else {
                const res = await fetch("/api/cart", { cache: "no-store" });
                if (res.ok && active) {
                  const data = (await res.json()) as { items: RawBagItem[] };
                  itemsRef.current = data.items;
                  setItems(data.items);
                  if (data.items.length > 0) {
                    void refreshQuote({ items: data.items });
                  }
                }
              }
            } catch {
              // Do not re-write guest cart on navigation/reload abort after keepalive dispatch
            }
          })(),
          (async () => {
            try {
              if (guestWish.length > 0) {
                const res = await fetch("/api/wishlist", {
                  method: "POST",
                  headers: { "Content-Type": "application/json" },
                  keepalive: true,
                  body: JSON.stringify({
                    action: "merge",
                    productIds: guestWish,
                  }),
                });
                if (!res.ok && res.status >= 500) {
                  writeGuestWishlist(guestWish);
                } else if (res.ok && active) {
                  const data = (await res.json()) as { productIds: string[] };
                  setWishlistIds(data.productIds);
                }
              } else {
                const res = await fetch("/api/wishlist", { cache: "no-store" });
                if (res.ok && active) {
                  const data = (await res.json()) as { productIds: string[] };
                  setWishlistIds(data.productIds);
                }
              }
            } catch {
              // Do not re-write guest wishlist on navigation/reload abort after keepalive dispatch
            }
          })(),
        ]);
      }
    }

    supabase.auth
      .getUser()
      .then(({ data }) => syncForUser(data.user?.id ?? null))
      .catch(() => syncForUser(null));

    const { data: sub } = supabase.auth.onAuthStateChange((event, session) => {
      if (event === "SIGNED_OUT") {
        syncForUser(null);
      } else if (session?.user?.id) {
        syncForUser(session.user.id);
      }
    });

    return () => {
      active = false;
      sub.subscription.unsubscribe();
    };
  }, [refreshQuote]);

  const addToBag = useCallback(
    async (variantId: string, qty: number, label?: string) => {
      if (qty <= 0) return;

      let nextItems: RawBagItem[];
      if (userId) {
        const res = await fetch("/api/cart", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ action: "add", variantId, qty }),
        });
        if (!res.ok) return;
        const data = (await res.json()) as { items: RawBagItem[] };
        nextItems = data.items;
      } else {
        const current = [...itemsRef.current];
        const idx = current.findIndex((i) => i.variantId === variantId);
        if (idx >= 0) {
          current[idx] = {
            ...current[idx],
            qty: Math.min(99, current[idx].qty + qty),
          };
        } else {
          current.push({ variantId, qty: Math.min(99, qty) });
        }
        nextItems = current;
        writeGuestCart(nextItems);
      }

      setItems(nextItems);
      setLastRemoved(null);
      announce(`Added ${qty} ${label ?? "item"} to your bag.`);
      setMiniBagOpen(true);
      await refreshQuote({ items: nextItems });
    },
    [userId, announce, refreshQuote],
  );

  const setItemQty = useCallback(
    async (variantId: string, qty: number, label?: string) => {
      const clamped = Math.max(0, Math.min(99, Math.trunc(qty)));
      let nextItems: RawBagItem[];

      if (userId) {
        const res = await fetch("/api/cart", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ action: "set", variantId, qty: clamped }),
        });
        if (!res.ok) return;
        const data = (await res.json()) as { items: RawBagItem[] };
        nextItems = data.items;
      } else {
        const current = [...itemsRef.current];
        if (clamped === 0) {
          nextItems = current.filter((i) => i.variantId !== variantId);
        } else {
          const idx = current.findIndex((i) => i.variantId === variantId);
          if (idx >= 0) {
            current[idx] = { variantId, qty: clamped };
            nextItems = current;
          } else {
            nextItems = [...current, { variantId, qty: clamped }];
          }
        }
        writeGuestCart(nextItems);
      }

      if (clamped === 0) {
        seenPricesRef.current.delete(variantId);
      }
      setItems(nextItems);
      announce(
        clamped === 0
          ? `Removed ${label ?? "item"} from bag.`
          : `Updated ${label ?? "item"} quantity to ${clamped}.`,
      );
      await refreshQuote({ items: nextItems });
    },
    [userId, announce, refreshQuote],
  );

  const removeItem = useCallback(
    async (variantId: string, label?: string) => {
      const existing = itemsRef.current.find((i) => i.variantId === variantId);
      if (existing) {
        setLastRemoved({
          variantId,
          qty: existing.qty,
          label: label ?? "Item",
        });
      }
      await setItemQty(variantId, 0, label);
    },
    [setItemQty],
  );

  const undoRemove = useCallback(async () => {
    if (!lastRemoved) return;
    const target = lastRemoved;

    // Recheck live stock before restoring (Task 2.10 pass criterion)
    const check = await fetch("/api/quote", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      cache: "no-store",
      body: JSON.stringify({
        items: [{ variantId: target.variantId, qty: target.qty }],
        city: cityRef.current,
      }),
    });

    if (!check.ok) {
      announce("Could not recheck stock to restore item.");
      return;
    }

    const data = (await check.json()) as ServerQuoteResponse;
    const line = data.lines.find((l) => l.variantId === target.variantId);
    if (!line || line.availableStock <= 0) {
      setLastRemoved(null);
      announce(`${target.label} is no longer in stock.`);
      return;
    }

    const restoreQty = Math.min(target.qty, line.availableStock);
    setLastRemoved(null);
    await setItemQty(target.variantId, restoreQty, target.label);
    announce(`Restored ${restoreQty} × ${target.label} to your bag.`);
  }, [lastRemoved, setItemQty, announce]);

  const acceptPriceChanges = useCallback(async () => {
    if (!quote) return;
    for (const line of quote.lines) {
      if (line.unitPricePkr > 0) {
        seenPricesRef.current.set(line.variantId, line.unitPricePkr);
      }
    }
    announce("Updated bag prices reviewed.");
    await refreshQuote();
  }, [quote, announce, refreshQuote]);

  const clearBag = useCallback(async () => {
    if (userId) {
      await fetch("/api/cart", { method: "DELETE" });
    } else {
      writeGuestCart([]);
    }
    seenPricesRef.current.clear();
    setItems([]);
    setQuote(null);
    setLastRemoved(null);
    announce("Cleared your shopping bag.");
  }, [userId, announce]);

  const toggleWishlist = useCallback(
    async (productId: string, productName?: string) => {
      const wasSaved = wishlistIds.includes(productId);
      if (userId) {
        const res = await fetch("/api/wishlist", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ action: "toggle", productId }),
        });
        if (!res.ok) return;
        const data = (await res.json()) as { productIds: string[] };
        setWishlistIds(data.productIds);
      } else {
        const next = wasSaved
          ? wishlistIds.filter((id) => id !== productId)
          : [productId, ...wishlistIds];
        setWishlistIds(next);
        writeGuestWishlist(next);
      }
      announce(
        wasSaved
          ? `Removed ${productName ?? "style"} from favorites.`
          : `Saved ${productName ?? "style"} to favorites.`,
      );
    },
    [userId, wishlistIds, announce],
  );

  const openMiniBag = useCallback(
    (returnFocusEl?: HTMLElement | null) => {
      if (returnFocusEl) triggerElRef.current = returnFocusEl;
      setMiniBagOpen(true);
      void refreshQuote();
    },
    [refreshQuote],
  );

  const closeMiniBag = useCallback(() => {
    setMiniBagOpen(false);
    requestAnimationFrame(() => {
      triggerElRef.current?.focus();
    });
  }, []);

  const setCity = useCallback(
    (nextCity: string) => {
      setCityState(nextCity);
      void refreshQuote({ city: nextCity });
    },
    [refreshQuote],
  );

  const setCouponCode = useCallback(
    (nextCode: string) => {
      setCouponCodeState(nextCode);
      void refreshQuote({ couponCode: nextCode });
    },
    [refreshQuote],
  );

  const bagCount = useMemo(
    () => items.reduce((sum, item) => sum + item.qty, 0),
    [items],
  );

  const value = useMemo<StoreContextValue>(
    () => ({
      items,
      bagCount,
      wishlistIds,
      wishlistCount: wishlistIds.length,
      quote,
      quoteLoading,
      quoteError,
      city,
      couponCode,
      miniBagOpen,
      lastRemoved,
      announcement,
      isSignedIn: Boolean(userId),
      setCity,
      setCouponCode,
      openMiniBag,
      closeMiniBag,
      refreshQuote,
      addToBag,
      setItemQty,
      removeItem,
      undoRemove,
      acceptPriceChanges,
      clearBag,
      toggleWishlist,
      isWishlisted: (productId: string) => wishlistIds.includes(productId),
    }),
    [
      items,
      bagCount,
      wishlistIds,
      quote,
      quoteLoading,
      quoteError,
      city,
      couponCode,
      miniBagOpen,
      lastRemoved,
      announcement,
      userId,
      setCity,
      setCouponCode,
      openMiniBag,
      closeMiniBag,
      refreshQuote,
      addToBag,
      setItemQty,
      removeItem,
      undoRemove,
      acceptPriceChanges,
      clearBag,
      toggleWishlist,
    ],
  );

  return (
    <StoreContext.Provider value={value}>
      {children}
      <div className="sr-only" aria-live="polite" aria-atomic="true">
        {announcement}
      </div>
      {toastMessage ? (
        <div
          role="status"
          aria-live="polite"
          className="animate-fade-up pointer-events-none fixed right-4 bottom-20 z-40 max-w-sm border border-hairline bg-ink px-4 py-2.5 text-xs font-medium text-ivory shadow-lg md:bottom-5"
        >
          {toastMessage}
        </div>
      ) : null}
    </StoreContext.Provider>
  );
}

export function useStore() {
  const ctx = useContext(StoreContext);
  if (!ctx) {
    throw new Error("useStore must be used inside StoreProvider.");
  }
  return ctx;
}
