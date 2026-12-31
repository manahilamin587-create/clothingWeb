"use client";

import { useEffect, useRef, useState } from "react";

interface SizeGuideModalProps {
  categorySlug: string;
}

const TOP_ROWS = [
  { size: "S", chest: "96", shoulder: "38", sleeve: "56", length: "104" },
  { size: "M", chest: "102", shoulder: "40", sleeve: "57", length: "106" },
  { size: "L", chest: "110", shoulder: "42", sleeve: "58", length: "108" },
];

const SHIRT_ROWS = [
  { size: "S", chest: "98", shoulder: "40", sleeve: "54", length: "68" },
  { size: "M", chest: "104", shoulder: "42", sleeve: "55", length: "70" },
  { size: "L", chest: "112", shoulder: "44", sleeve: "56", length: "72" },
];

const TROUSER_ROWS = [
  { size: "S", waist: "68–76", hip: "98", inseam: "70", outseam: "95" },
  { size: "M", waist: "74–82", hip: "104", inseam: "71", outseam: "97" },
  { size: "L", waist: "82–90", hip: "112", inseam: "72", outseam: "99" },
];

export function SizeGuideModal({ categorySlug }: SizeGuideModalProps) {
  const [open, setOpen] = useState(false);
  const triggerRef = useRef<HTMLButtonElement>(null);
  const closeRef = useRef<HTMLButtonElement>(null);
  const dialogRef = useRef<HTMLDivElement>(null);

  const isSet = categorySlug === "sets";
  const isTrouser = categorySlug === "trousers";
  const isShirt = categorySlug === "shirts";

  useEffect(() => {
    if (!open) return;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    closeRef.current?.focus();

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        event.preventDefault();
        setOpen(false);
        requestAnimationFrame(() => triggerRef.current?.focus());
        return;
      }

      if (event.key === "Tab" && dialogRef.current) {
        const focusable = dialogRef.current.querySelectorAll<HTMLElement>(
          'button:not([disabled]), a[href], [tabindex]:not([tabindex="-1"])',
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
      document.body.style.overflow = prevOverflow;
      document.removeEventListener("keydown", handleKeyDown);
    };
  }, [open]);

  const closeModal = () => {
    setOpen(false);
    requestAnimationFrame(() => triggerRef.current?.focus());
  };

  return (
    <>
      <button
        ref={triggerRef}
        type="button"
        onClick={() => setOpen(true)}
        className="text-xs font-semibold text-plum underline underline-offset-4 hover:text-plum-hover"
      >
        Size guide (cm)
      </button>

      {open ? (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
          <div
            className="fixed inset-0 bg-ink/55"
            aria-hidden="true"
            onClick={closeModal}
          />
          <div
            ref={dialogRef}
            role="dialog"
            aria-modal="true"
            aria-labelledby="size-guide-title"
            className="relative z-10 max-h-[90vh] w-full max-w-2xl overflow-y-auto rounded-2xl border border-hairline bg-ivory p-5 shadow-2xl sm:p-7"
          >
            <div className="flex items-start justify-between gap-4 border-b border-hairline pb-4">
              <div>
                <p className="font-mono text-xs uppercase tracking-[0.16em] text-muted">
                  Garment Measurements · Centimetres (cm)
                </p>
                <h2
                  id="size-guide-title"
                  className="mt-1 font-serif text-2xl font-semibold text-plum"
                >
                  Size Guide
                </h2>
              </div>
              <button
                ref={closeRef}
                type="button"
                onClick={closeModal}
                aria-label="Close size guide"
                className="inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-md text-ink hover:bg-cream"
              >
                ✕
              </button>
            </div>

            <p className="mt-4 rounded-lg bg-blush px-3.5 py-2.5 text-xs font-medium text-ink">
              Illustrative demo sizing: these sample garment measurements are
              for portfolio verification. Confirm exact merchant specs before a
              live retail launch.
            </p>

            {/* Top / Kurta / Shirt measurements */}
            {!isTrouser ? (
              <div className="mt-5">
                <h3 className="font-serif text-lg font-semibold text-ink">
                  {isSet
                    ? "Top / Tunic Measurements (cm)"
                    : isShirt
                      ? "Shirt Measurements (cm)"
                      : "Kurta Measurements (cm)"}
                </h3>
                <div className="mt-2 overflow-x-auto rounded-lg border border-hairline">
                  <table className="w-full min-w-[420px] border-collapse text-left text-sm">
                    <thead className="bg-cream font-mono text-xs uppercase text-muted">
                      <tr>
                        <th className="px-3.5 py-2.5">Size</th>
                        <th className="px-3.5 py-2.5">Chest</th>
                        <th className="px-3.5 py-2.5">Shoulder</th>
                        <th className="px-3.5 py-2.5">Sleeve</th>
                        <th className="px-3.5 py-2.5">Length</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-hairline bg-white">
                      {(isShirt ? SHIRT_ROWS : TOP_ROWS).map((row) => (
                        <tr key={row.size}>
                          <td className="px-3.5 py-2.5 font-mono font-semibold text-plum">
                            {row.size}
                          </td>
                          <td className="px-3.5 py-2.5">{row.chest} cm</td>
                          <td className="px-3.5 py-2.5">{row.shoulder} cm</td>
                          <td className="px-3.5 py-2.5">{row.sleeve} cm</td>
                          <td className="px-3.5 py-2.5">{row.length} cm</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            ) : null}

            {/* Separate Trouser measurements for Sets and Trousers */}
            {isSet || isTrouser ? (
              <div className="mt-5">
                <h3 className="font-serif text-lg font-semibold text-ink">
                  Trouser Measurements (cm)
                </h3>
                <div className="mt-2 overflow-x-auto rounded-lg border border-hairline">
                  <table className="w-full min-w-[420px] border-collapse text-left text-sm">
                    <thead className="bg-cream font-mono text-xs uppercase text-muted">
                      <tr>
                        <th className="px-3.5 py-2.5">Size</th>
                        <th className="px-3.5 py-2.5">Waist (relaxed–stretched)</th>
                        <th className="px-3.5 py-2.5">Hip</th>
                        <th className="px-3.5 py-2.5">Inseam</th>
                        <th className="px-3.5 py-2.5">Outseam</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-hairline bg-white">
                      {TROUSER_ROWS.map((row) => (
                        <tr key={row.size}>
                          <td className="px-3.5 py-2.5 font-mono font-semibold text-plum">
                            {row.size}
                          </td>
                          <td className="px-3.5 py-2.5">{row.waist} cm</td>
                          <td className="px-3.5 py-2.5">{row.hip} cm</td>
                          <td className="px-3.5 py-2.5">{row.inseam} cm</td>
                          <td className="px-3.5 py-2.5">{row.outseam} cm</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            ) : null}

            <div className="mt-5 space-y-2 rounded-xl border border-hairline bg-cream p-4 text-xs leading-relaxed text-muted">
              <h3 className="text-sm font-semibold text-ink">How to measure</h3>
              <p>
                <strong className="text-ink">Chest:</strong> Measure flat across
                the garment 2.5 cm below the armhole and double the figure.
              </p>
              <p>
                <strong className="text-ink">Waist &amp; Hip:</strong> Measure
                flat across the waistband (relaxed and gently stretched for
                elastic backs) and widest point of the hip.
              </p>
              <p>
                <strong className="text-ink">Length:</strong> Measure straight
                down from the highest point of the shoulder to the hem. Between
                sizes? Choose the larger size for a relaxed warm-weather drape.
              </p>
            </div>
          </div>
        </div>
      ) : null}
    </>
  );
}
