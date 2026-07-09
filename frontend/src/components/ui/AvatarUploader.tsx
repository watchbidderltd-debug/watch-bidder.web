"use client";

import { useRef, useState } from "react";
import { Camera, Loader2, Trash2 } from "lucide-react";
import api from "@/lib/api";
import { authClient } from "@/lib/auth-client";
import { apiErrorMessage } from "@/lib/offers";
import Avatar from "./Avatar";

interface Props {
  name?: string | null;
  initialImage?: string | null;
  // Wrapper classes for the avatar circle (size/rounding/fallback bg).
  className?: string;
  textClassName?: string;
}

// Profile-picture control: shows the current avatar with a camera overlay,
// uploads to the backend, then syncs the Better Auth session so every avatar
// (nav included) updates reactively.
export default function AvatarUploader({
  name,
  initialImage,
  className = "w-20 h-20 sm:w-[120px] sm:h-[120px] rounded-full bg-neutral-8 border border-neutral-9",
  textClassName = "text-2xl sm:text-3xl font-bold text-neutral-5",
}: Props) {
  const inputRef = useRef<HTMLInputElement>(null);
  const [image, setImage] = useState<string | null>(initialImage ?? null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const pick = () => {
    if (!busy) inputRef.current?.click();
  };

  const onFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = ""; // allow re-selecting the same file
    if (!file) return;

    if (!file.type.startsWith("image/")) {
      setError("Please choose an image file.");
      return;
    }
    if (file.size > 5 * 1024 * 1024) {
      setError("Image must be under 5 MB.");
      return;
    }

    setError(null);
    setBusy(true);
    try {
      const fd = new FormData();
      fd.append("avatar", file);
      const { data } = await api.post<{ url: string }>("/users/me/avatar", fd);
      setImage(data.url);
      await authClient.updateUser({ image: data.url });
    } catch (err) {
      setError(apiErrorMessage(err, "Upload failed. Please try again."));
    } finally {
      setBusy(false);
    }
  };

  const remove = async () => {
    setError(null);
    setBusy(true);
    try {
      await api.delete("/users/me/avatar");
      setImage(null);
      await authClient.updateUser({ image: null });
    } catch (err) {
      setError(apiErrorMessage(err, "Could not remove picture."));
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="flex flex-col items-center gap-2">
      <button
        type="button"
        onClick={pick}
        disabled={busy}
        className="relative group rounded-full focus:outline-none focus:ring-2 focus:ring-primary/40"
        aria-label="Change profile picture"
      >
        <Avatar
          src={image}
          name={name}
          className={className}
          textClassName={textClassName}
        />
        <span className="absolute inset-0 rounded-full bg-black/40 opacity-0 group-hover:opacity-100 transition-opacity flex items-center justify-center">
          {busy ? (
            <Loader2 className="w-6 h-6 text-white animate-spin" />
          ) : (
            <Camera className="w-6 h-6 text-white" />
          )}
        </span>
      </button>

      {image && !busy && (
        <button
          type="button"
          onClick={remove}
          className="flex items-center gap-1 text-xs text-neutral-5 hover:text-error transition-colors"
        >
          <Trash2 className="w-3 h-3" /> Remove
        </button>
      )}

      <input
        ref={inputRef}
        type="file"
        accept="image/*"
        onChange={onFile}
        className="hidden"
      />

      {error && <p className="text-xs text-error text-center">{error}</p>}
    </div>
  );
}
