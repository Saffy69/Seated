"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { Accessibility, Sparkles } from "lucide-react";

export function SiteHeader() {
  const pathname = usePathname();

  return (
    <header className="no-print sticky top-0 z-30 border-b border-[#E7E2DA] bg-[#FAF8F5]/95 backdrop-blur-sm">
      <div className="mx-auto flex max-w-6xl items-center justify-between gap-4 px-4 py-3 sm:px-6">
        <Link
          href="/"
          className="group flex items-center gap-3 rounded-lg py-1 pr-2 transition-colors"
        >
          <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-[#171614] text-[#FAF8F5] shadow-sm transition-transform group-hover:scale-[1.03]">
            <Accessibility className="h-5 w-5" aria-hidden="true" />
          </span>
          <div className="flex flex-col">
            <span className="font-serif text-2xl font-medium leading-none tracking-tight text-[#171614]">
              Seated
            </span>
            <span className="mt-0.5 text-[11px] font-medium uppercase tracking-[0.14em] text-[#6B645C]">
              Seated-First Fitting Room
            </span>
          </div>
        </Link>

        <nav aria-label="Primary navigation" className="flex items-center gap-1.5 sm:gap-2">
          <Link
            href="/"
            className={`inline-flex min-h-[44px] items-center rounded-xl px-3.5 py-2 text-sm font-medium transition-colors ${
              pathname === "/"
                ? "bg-[#171614] text-[#FAF8F5]"
                : "text-[#3D3934] hover:bg-[#EFECE6]"
            }`}
          >
            Fitting Room
          </Link>
          <Link
            href="/why-seated"
            className={`inline-flex min-h-[44px] items-center gap-1.5 rounded-xl px-3.5 py-2 text-sm font-medium transition-colors ${
              pathname === "/why-seated"
                ? "bg-[#171614] text-[#FAF8F5]"
                : "text-[#3D3934] hover:bg-[#EFECE6]"
            }`}
          >
            <Sparkles className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Standing vs. Seated</span>
          </Link>
        </nav>
      </div>
    </header>
  );
}
