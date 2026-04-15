"use client";

import { useRef, useState } from "react";
import { CloudUpload, Camera, X, ImageIcon } from "lucide-react";

interface UploadedFile {
  name: string;
  url: string;
  raw: File;
}

interface Props {
  onPhotosChange: (urls: string[], files: File[]) => void;
}

export default function Step1Photos({ onPhotosChange }: Props) {
  const fileInputRef = useRef<HTMLInputElement>(null);
  const cameraInputRef = useRef<HTMLInputElement>(null);
  const [files, setFiles] = useState<UploadedFile[]>([]);
  const [dragging, setDragging] = useState(false);

  const addFiles = (incoming: FileList | null) => {
    if (!incoming) return;
    const valid = Array.from(incoming).filter(
      (f) => f.type.startsWith("image/") && f.size <= 10 * 1024 * 1024
    );
    const mapped = valid.map((f) => ({ name: f.name, url: URL.createObjectURL(f), raw: f }));
    setFiles((prev) => {
      const next = [...prev, ...mapped];
      onPhotosChange(next.map((f) => f.url), next.map((f) => f.raw));
      return next;
    });
  };

  const removeFile = (index: number) => {
    setFiles((prev) => {
      URL.revokeObjectURL(prev[index].url);
      const next = prev.filter((_, i) => i !== index);
      onPhotosChange(next.map((f) => f.url), next.map((f) => f.raw));
      return next;
    });
  };

  return (
    // step1-photos: photo upload area
    <div className="step1-photos flex flex-col items-center">

      {/* step1-photos__dropzone */}
      <div
        onClick={() => fileInputRef.current?.click()}
        onDragOver={(e) => { e.preventDefault(); setDragging(true); }}
        onDragLeave={() => setDragging(false)}
        onDrop={(e) => { e.preventDefault(); setDragging(false); addFiles(e.dataTransfer.files); }}
        className={`step1-photos__dropzone w-full max-w-[640px] border-2 border-dashed rounded-xl flex flex-col items-center justify-center py-10 md:py-16 px-6 md:px-8 cursor-pointer transition-colors min-h-[180px] md:min-h-[250px] ${
          dragging ? "border-primary bg-primary/20" : "border-neutral-6 bg-primary/10 hover:bg-primary/15"
        }`}
      >
        <CloudUpload className="w-10 h-10 md:w-12 md:h-12 text-primary mb-4" />
        <p className="text-sm md:text-base font-semibold text-black mb-1 text-center">
          Click to upload or drag and drop
        </p>
        <p className="text-xs md:text-sm text-neutral-5">PNG, JPG up to 10MB</p>
      </div>

      {/* hidden file inputs */}
      <input
        ref={fileInputRef}
        type="file"
        accept="image/*"
        multiple
        className="hidden"
        onChange={(e) => addFiles(e.target.files)}
      />
      <input
        ref={cameraInputRef}
        type="file"
        accept="image/*"
        capture="environment"
        className="hidden"
        onChange={(e) => addFiles(e.target.files)}
      />

      {/* step1-photos__camera-btn */}
      <button
        type="button"
        onClick={() => cameraInputRef.current?.click()}
        className="step1-photos__camera-btn md:hidden mt-6 flex items-center gap-2 border border-neutral-7 text-sm font-semibold text-neutral-3 px-6 py-2.5 rounded-lg hover:bg-neutral-9 transition-colors"
      >
        <Camera className="w-4 h-4" />
        Use Camera
      </button>

      {/* step1-photos__previews */}
      {files.length > 0 && (
        <div className="step1-photos__previews mt-6 w-full max-w-[640px] grid grid-cols-3 sm:grid-cols-4 gap-3">
          {files.map((f, i) => (
            <div key={i} className="step1-photos__preview-item relative group aspect-square">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src={f.url}
                alt={f.name}
                className="w-full h-full object-cover rounded-lg border border-neutral-7"
              />
              <button
                type="button"
                onClick={() => removeFile(i)}
                className="absolute top-1 right-1 w-5 h-5 bg-black/60 rounded-full flex items-center justify-center opacity-0 group-hover:opacity-100 transition-opacity"
              >
                <X className="w-3 h-3 text-white" />
              </button>
              {i === 0 && (
                <span className="absolute bottom-1 left-1 text-[10px] font-semibold bg-primary text-white px-1.5 py-0.5 rounded">
                  Main
                </span>
              )}
            </div>
          ))}

          {/* add more tile */}
          <button
            type="button"
            onClick={() => fileInputRef.current?.click()}
            className="aspect-square border-2 border-dashed border-neutral-6 rounded-lg flex flex-col items-center justify-center hover:border-primary hover:bg-primary/5 transition-colors"
          >
            <ImageIcon className="w-5 h-5 text-neutral-5 mb-1" />
            <span className="text-[10px] text-neutral-5 font-medium">Add more</span>
          </button>
        </div>
      )}

    </div>
  );
}
