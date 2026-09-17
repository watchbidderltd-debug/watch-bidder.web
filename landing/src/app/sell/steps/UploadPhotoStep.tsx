"use client";

import { useRef, useState } from "react";
import { CloudUpload, Loader2, X } from "lucide-react";

interface Props {
  onPhoto: (file: File) => void;
  processing: boolean;
  error: string;
}

export default function UploadPhotoStep({ onPhoto, processing, error }: Props) {
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [preview, setPreview] = useState<string | null>(null);
  const [dragging, setDragging] = useState(false);

  const handleFile = (incoming: FileList | null) => {
    const file = incoming?.[0];
    if (!file || !file.type.startsWith("image/") || file.size > 10 * 1024 * 1024)
      return;
    setPreview((prev) => {
      if (prev) URL.revokeObjectURL(prev);
      return URL.createObjectURL(file);
    });
    onPhoto(file);
  };

  return (
    <div className="upload-photo-step flex flex-col items-center text-center">
      <h2 className="text-xl md:text-2xl font-semibold text-white light:text-[#12203c] mb-2">
        Upload a photo of your watch
      </h2>
      <p className="text-sm text-neutral-6 light:text-[#54627e] mb-8 max-w-[46ch]">
        We&apos;ll identify the brand, model and reference number, and give you
        an indicative valuation — no account needed yet.
      </p>

      <div
        onClick={() => !processing && fileInputRef.current?.click()}
        onDragOver={(e) => {
          e.preventDefault();
          setDragging(true);
        }}
        onDragLeave={() => setDragging(false)}
        onDrop={(e) => {
          e.preventDefault();
          setDragging(false);
          handleFile(e.dataTransfer.files);
        }}
        className={`w-full max-w-[420px] border-2 border-dashed rounded-xl flex flex-col items-center justify-center py-10 md:py-14 px-6 cursor-pointer transition-colors min-h-[200px] overflow-hidden relative ${
          dragging ? "border-primary bg-primary/20" : "border-neutral-6 bg-primary/10 hover:bg-primary/15"
        } ${processing ? "pointer-events-none opacity-70" : ""}`}
      >
        {preview ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={preview} alt="Your watch" className="absolute inset-0 w-full h-full object-cover" />
        ) : (
          <>
            <CloudUpload className="w-10 h-10 text-primary mb-4" />
            <p className="text-sm font-semibold text-white light:text-[#12203c] mb-1">
              Click to upload or drag and drop
            </p>
            <p className="text-xs text-neutral-6 light:text-[#54627e]">PNG, JPG up to 10MB</p>
          </>
        )}

        {processing && (
          <div className="absolute inset-0 bg-black/60 flex flex-col items-center justify-center gap-3">
            <Loader2 className="w-8 h-8 text-white animate-spin" />
            <p className="text-sm font-medium text-white">Reading your photo…</p>
          </div>
        )}

        {preview && !processing && (
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              setPreview((prev) => {
                if (prev) URL.revokeObjectURL(prev);
                return null;
              });
              if (fileInputRef.current) fileInputRef.current.value = "";
            }}
            className="absolute top-2 right-2 w-7 h-7 bg-black/60 rounded-full flex items-center justify-center"
          >
            <X className="w-4 h-4 text-white" />
          </button>
        )}
      </div>

      <input
        ref={fileInputRef}
        type="file"
        accept="image/*"
        className="hidden"
        onChange={(e) => handleFile(e.target.files)}
      />

      {error && <p className="text-sm text-error mt-4">{error}</p>}
    </div>
  );
}
