"use client";

import { useState, type ReactNode } from "react";

export function initialsOf(name?: string | null): string {
  if (!name) return "?";
  const parts = name.split(" ").filter(Boolean);
  if (parts.length === 0) return "?";
  return parts
    .map((w) => w[0])
    .join("")
    .toUpperCase()
    .slice(0, 2);
}

interface AvatarProps {
  src?: string | null;
  name?: string | null;
  // Full wrapper classes — sizing, rounding and fallback background live here so
  // each call site matches its surrounding design (nav, profile card, reviews…).
  className?: string;
  // Initials text sizing/colour when no image is shown.
  textClassName?: string;
  // Optional fallback rendered instead of initials (e.g. a Store icon).
  fallback?: ReactNode;
}

// Renders the user's profile picture when set, otherwise their initials (or a
// caller-supplied fallback). A broken image URL falls back the same way.
export default function Avatar({
  src,
  name,
  className = "",
  textClassName = "text-sm font-semibold",
  fallback,
}: AvatarProps) {
  const [errored, setErrored] = useState(false);
  const showImage = src && !errored;

  return (
    <div
      className={`overflow-hidden flex items-center justify-center shrink-0 ${className}`}
    >
      {showImage ? (
        // Small avatar; next/image gives no benefit over a plain img here.
        // eslint-disable-next-line @next/next/no-img-element
        <img
          src={src}
          alt={name ?? "Profile picture"}
          className="w-full h-full object-cover"
          onError={() => setErrored(true)}
        />
      ) : (
        (fallback ?? <span className={textClassName}>{initialsOf(name)}</span>)
      )}
    </div>
  );
}
