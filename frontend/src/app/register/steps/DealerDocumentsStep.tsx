"use client";

import { useRef, useState } from 'react';
import { FileText, Upload, X } from 'lucide-react';

const ALLOWED_MIME = ['application/pdf', 'image/jpeg', 'image/png'];

interface Props {
  documents: File[];
  onChange: (files: File[]) => void;
  onNext: () => void;
}

export default function DealerDocumentsStep({ documents, onChange, onNext }: Props) {
  const [dragOver, setDragOver] = useState(false);
  const [error, setError] = useState('');
  const fileInputRef = useRef<HTMLInputElement>(null);

  const normalize = (files: FileList | null): File[] => {
    if (!files) return [];
    return Array.from(files).filter((file) => ALLOWED_MIME.includes(file.type));
  };

  const addFiles = (incoming: File[]) => {
    if (incoming.length === 0) {
      setError('Only PDF, JPG, and PNG files are allowed.');
      return;
    }

    const deduped = [...documents];
    for (const file of incoming) {
      const exists = deduped.some(
        (doc) =>
          doc.name === file.name && doc.size === file.size && doc.type === file.type,
      );
      if (!exists) deduped.push(file);
    }

    onChange(deduped);
    setError('');
  };

  const removeFile = (index: number) => {
    onChange(documents.filter((_, i) => i !== index));
  };

  const handleContinue = () => {
    if (documents.length < 1) {
      setError('At least one verification document is required.');
      return;
    }
    onNext();
  };

  return (
    <div className="dealer-documents-step space-y-4">
      <div>
        <label className="mb-1.5 block text-sm font-medium text-neutral-1">
          Business Verification Documents <span className="text-error">*</span>
        </label>

        <div
          onDragOver={(e) => {
            e.preventDefault();
            setDragOver(true);
          }}
          onDragLeave={() => setDragOver(false)}
          onDrop={(e) => {
            e.preventDefault();
            setDragOver(false);
            addFiles(normalize(e.dataTransfer.files));
          }}
          onClick={() => fileInputRef.current?.click()}
          className={`cursor-pointer rounded-xl border-2 border-dashed p-5 text-center transition-colors ${
            dragOver ? 'border-primary bg-primary/5' : 'border-neutral-7 bg-neutral-9/30 hover:border-primary/50'
          }`}
        >
          <Upload className="mx-auto mb-2 h-7 w-7 text-neutral-5" />
          <p className="text-sm font-medium text-black mb-0.5">Upload business documents</p>
          <p className="text-xs text-neutral-5">
            Certificate of incorporation, licence, or proof of registration
          </p>
        </div>

        <input
          ref={fileInputRef}
          type="file"
          accept=".pdf,.jpg,.jpeg,.png"
          multiple
          className="hidden"
          onChange={(e) => {
            addFiles(normalize(e.target.files));
            e.currentTarget.value = '';
          }}
        />
      </div>

      {documents.length > 0 && (
        <div className="space-y-2 rounded-xl border border-neutral-7 bg-white p-3">
          {documents.map((file, index) => (
            <div
              key={`${file.name}-${file.size}-${index}`}
              className="flex items-center justify-between rounded-lg border border-neutral-8 px-3 py-2"
            >
              <div className="flex min-w-0 items-center gap-2">
                <FileText className="h-3.5 w-3.5 shrink-0 text-primary" />
                <p className="truncate text-xs font-medium text-black">{file.name}</p>
              </div>
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  removeFile(index);
                }}
                className="ml-2 text-neutral-5 transition-colors hover:text-error"
                aria-label="Remove document"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
          ))}
        </div>
      )}

      <div className="rounded-lg border border-primary/20 bg-primary/5 px-4 py-3 flex items-start gap-3">
        <FileText className="mt-0.5 h-4 w-4 shrink-0 text-primary" />
        <p className="text-xs text-neutral-3">
          Your documents will be reviewed by our team. Verification typically takes 1–2 business days.
        </p>
      </div>

      {error && <p className="text-xs text-error">{error}</p>}

      <button
        onClick={handleContinue}
        className="mt-2 w-full rounded-lg bg-primary py-3.5 text-base font-medium text-white transition-colors hover:bg-primary/90"
      >
        Continue
      </button>
    </div>
  );
}
