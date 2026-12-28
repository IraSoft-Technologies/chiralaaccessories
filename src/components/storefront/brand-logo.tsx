import React from "react";
import Image from "next/image";
import Link from "next/link";

export function BrandLogo({
  variant = "dark",
  size = "md",
}: {
  variant?: "dark" | "light";
  size?: "sm" | "md" | "lg";
}) {
  const isLight = variant === "light";
  const boxClass =
    size === "sm"
      ? "h-9 w-9 p-0.5 rounded-lg"
      : size === "lg"
        ? "h-14 w-14 p-1 rounded-2xl"
        : "h-10 w-10 p-0.5 rounded-xl";

  return (
    <Link href="/" className="inline-flex items-center gap-2.5 group">
      <div
        className={`${boxClass} shrink-0 bg-white border transition-transform duration-200 group-hover:scale-105 overflow-hidden shadow-xs ${
          isLight ? "border-[#D6AD62]/70" : "border-[#D6AD62]/50"
        }`}
      >
        <Image
          src="/images/chirala-elephant-mark.png"
          alt="Chirala Accessories logo"
          width={56}
          height={56}
          sizes="56px"
          className="h-full w-full object-contain"
        />
      </div>
      <div className="leading-none">
        <div
          className={`font-display font-bold tracking-tight ${
            size === "sm" ? "text-base" : size === "lg" ? "text-2xl" : "text-lg"
          } ${isLight ? "text-white" : "text-[#142B4A]"}`}
        >
          Chirala
        </div>
        <div
          className={`text-[10px] font-semibold uppercase tracking-[0.22em] mt-0.5 ${
            isLight ? "text-[#E8CA8C]" : "text-[#B58B3F]"
          }`}
        >
          Accessories
        </div>
      </div>
    </Link>
  );
}
