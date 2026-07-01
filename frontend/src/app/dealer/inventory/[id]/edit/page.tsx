'use client';

import { useEffect, useRef, useState } from 'react';
import { useParams, useRouter } from 'next/navigation';
import {
  ArrowLeft,
  Loader2,
  X,
  Check,
  ImageIcon,
  Trash2,
} from 'lucide-react';
import api from '@/lib/api';
import {
  INVENTORY_STATUSES,
  STATUS_META,
  type InventoryItemWithDealer,
  type InventoryStatus,
} from '@/lib/inventory';

const CONDITIONS = ['Excellent', 'Good', 'Fair', 'Poor'];

interface PhotoSlot {
  url: string; // object URL or remote URL
  file?: File; // present for newly added
}

export default function EditInventoryItemPage() {
  const { id } = useParams<{ id: string }>();
  const router = useRouter();
  const fileRef = useRef<HTMLInputElement>(null);

  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState('');
  const [saving, setSaving] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [saveError, setSaveError] = useState('');

  const [brand, setBrand] = useState('');
  const [model, setModel] = useState('');
  const [reference, setReference] = useState('');
  const [serial, setSerial] = useState('');
  const [year, setYear] = useState('');
  const [condition, setCondition] = useState('Excellent');
  const [hasBox, setHasBox] = useState(false);
  const [hasPapers, setHasPapers] = useState(false);
  const [description, setDescription] = useState('');
  const [askingPrice, setAskingPrice] = useState<number | null>(null);
  const [status, setStatus] = useState<InventoryStatus>('available');
  const [statusLocked, setStatusLocked] = useState(false);
  const [photos, setPhotos] = useState<PhotoSlot[]>([]);

  useEffect(() => {
    api
      .get<InventoryItemWithDealer>(`/dealer/inventory/${id}`)
      .then(({ data }) => {
        if (!data.isOwner) {
          setLoadError('You can only edit your own inventory.');
          return;
        }
        setBrand(data.brand);
        setModel(data.model);
        setReference(data.reference);
        setSerial(data.serial);
        setYear(data.year);
        setCondition(data.condition);
        setHasBox(data.hasBox);
        setHasPapers(data.hasPapers);
        setDescription(data.description);
        setAskingPrice(data.askingPrice);
        setStatus(data.status);
        setStatusLocked(data.statusLocked ?? false);
        setPhotos(data.photos.map((url) => ({ url })));
      })
      .catch(() => setLoadError('This item could not be loaded.'))
      .finally(() => setLoading(false));
  }, [id]);

  const addFiles = (incoming: FileList | null) => {
    if (!incoming) return;
    const valid = Array.from(incoming).filter(
      (f) => f.type.startsWith('image/') && f.size <= 10 * 1024 * 1024,
    );
    setPhotos((prev) => [
      ...prev,
      ...valid.map((f) => ({ url: URL.createObjectURL(f), file: f })),
    ]);
  };

  const removePhoto = (index: number) => {
    setPhotos((prev) => {
      const target = prev[index];
      if (target.file) URL.revokeObjectURL(target.url);
      return prev.filter((_, i) => i !== index);
    });
  };

  const yearValid = !year || /^\d{4}s?$/.test(year);
  const canSave =
    brand.trim() !== '' && model.trim() !== '' && yearValid && photos.length > 0;

  const handleSave = async () => {
    if (!canSave) return;
    setSaving(true);
    setSaveError('');
    try {
      const form = new FormData();
      form.append('brand', brand);
      form.append('model', model);
      form.append('reference', reference);
      form.append('serial', serial);
      form.append('year', year);
      form.append('condition', condition);
      form.append('description', description);
      form.append('accessories[box]', String(hasBox));
      form.append('accessories[papers]', String(hasPapers));
      form.append('status', status);
      if (askingPrice && askingPrice > 0) {
        form.append('askingPrice', String(askingPrice));
      } else {
        form.append('clearAskingPrice', 'true');
      }
      // Kept existing photos (remote URLs); new ones go as files.
      photos
        .filter((p) => !p.file)
        .forEach((p) => form.append('existingPhotos', p.url));
      photos
        .filter((p) => p.file)
        .forEach((p) => form.append('photos', p.file as File));

      await api.patch(`/dealer/inventory/${id}`, form);
      router.push(`/dealer/inventory/${id}`);
    } catch (err: unknown) {
      const msg = (
        err as { response?: { data?: { message?: string | string[] } } }
      )?.response?.data?.message;
      setSaveError(
        Array.isArray(msg)
          ? msg[0]
          : (msg ?? 'Something went wrong. Please try again.'),
      );
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async () => {
    setDeleting(true);
    try {
      await api.delete(`/dealer/inventory/${id}`);
      router.push('/dealer/inventory');
    } catch {
      setSaveError('Failed to remove item. Please try again.');
      setDeleting(false);
    }
  };

  if (loading) {
    return (
      <div className="flex items-center justify-center py-32">
        <div className="w-8 h-8 border-2 border-primary border-t-transparent rounded-full animate-spin" />
      </div>
    );
  }

  if (loadError) {
    return (
      <div className="max-w-md mx-auto text-center py-20">
        <p className="text-base font-semibold text-black mb-3">{loadError}</p>
        <button
          onClick={() => router.push('/dealer/inventory')}
          className="text-sm font-semibold text-primary hover:text-primary/80"
        >
          Back to My Stock
        </button>
      </div>
    );
  }

  const inputCls =
    'w-full bg-white border border-neutral-7 rounded-lg px-3 py-2.5 text-sm text-black focus:outline-none focus:border-primary focus:ring-2 focus:ring-primary/20';

  return (
    <div className="max-w-2xl mx-auto space-y-6">
      {saveError && (
        <div className="fixed top-4 left-1/2 -translate-x-1/2 z-50 flex items-center gap-3 bg-error text-white text-sm font-semibold px-5 py-3 rounded-xl shadow-lg max-w-md">
          <span>{saveError}</span>
          <button type="button" onClick={() => setSaveError('')}>
            <X className="w-4 h-4" />
          </button>
        </div>
      )}

      <div className="flex items-center gap-3">
        <button
          onClick={() => router.back()}
          className="p-1 rounded hover:bg-neutral-8 transition-colors"
        >
          <ArrowLeft className="w-5 h-5 text-black" />
        </button>
        <h1 className="text-xl font-semibold text-black">Edit item</h1>
      </div>

      {/* photos */}
      <section>
        <label className="text-sm font-semibold text-black block mb-2">
          Photos
        </label>
        <div className="grid grid-cols-3 sm:grid-cols-4 gap-3">
          {photos.map((p, i) => (
            <div key={p.url} className="relative group aspect-square">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src={p.url}
                alt=""
                className="w-full h-full object-cover rounded-lg border border-neutral-7"
              />
              <button
                type="button"
                onClick={() => removePhoto(i)}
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
          <button
            type="button"
            onClick={() => fileRef.current?.click()}
            className="aspect-square border-2 border-dashed border-neutral-6 rounded-lg flex flex-col items-center justify-center hover:border-primary hover:bg-primary/5 transition-colors"
          >
            <ImageIcon className="w-5 h-5 text-neutral-5 mb-1" />
            <span className="text-[10px] text-neutral-5 font-medium">
              Add more
            </span>
          </button>
        </div>
        <input
          ref={fileRef}
          type="file"
          accept="image/*"
          multiple
          className="hidden"
          onChange={(e) => addFiles(e.target.files)}
        />
        {photos.length === 0 && (
          <p className="text-xs text-error mt-2">
            At least one photo is required.
          </p>
        )}
      </section>

      {/* details */}
      <section className="grid grid-cols-1 sm:grid-cols-2 gap-4">
        <div>
          <label className="text-sm font-semibold text-black block mb-1.5">
            Brand
          </label>
          <input
            value={brand}
            onChange={(e) => setBrand(e.target.value)}
            className={inputCls}
          />
        </div>
        <div>
          <label className="text-sm font-semibold text-black block mb-1.5">
            Model
          </label>
          <input
            value={model}
            onChange={(e) => setModel(e.target.value)}
            className={inputCls}
          />
        </div>
        <div>
          <label className="text-sm font-semibold text-black block mb-1.5">
            Reference
          </label>
          <input
            value={reference}
            onChange={(e) => setReference(e.target.value)}
            className={inputCls}
          />
        </div>
        <div>
          <label className="text-sm font-semibold text-black block mb-1.5">
            Serial
          </label>
          <input
            value={serial}
            onChange={(e) => setSerial(e.target.value)}
            className={inputCls}
          />
        </div>
        <div>
          <label className="text-sm font-semibold text-black block mb-1.5">
            Year
          </label>
          <input
            value={year}
            onChange={(e) => setYear(e.target.value)}
            placeholder="e.g. 2021"
            className={inputCls}
          />
          {!yearValid && (
            <p className="text-xs text-error mt-1">Enter a 4-digit year.</p>
          )}
        </div>
        <div>
          <label className="text-sm font-semibold text-black block mb-1.5">
            Asking price (£)
          </label>
          <input
            type="text"
            inputMode="numeric"
            value={askingPrice ? askingPrice.toLocaleString('en-GB') : ''}
            placeholder="On application"
            onChange={(e) => {
              const digits = e.target.value.replace(/[^0-9]/g, '');
              const num = parseInt(digits, 10);
              setAskingPrice(!digits || isNaN(num) || num <= 0 ? null : num);
            }}
            className={inputCls}
          />
        </div>
      </section>

      {/* condition */}
      <section>
        <label className="text-sm font-semibold text-black block mb-2">
          Condition
        </label>
        <div className="flex flex-wrap gap-2">
          {CONDITIONS.map((c) => (
            <button
              key={c}
              type="button"
              onClick={() => setCondition(c)}
              className={`border rounded-lg px-4 py-2 text-sm font-semibold transition-colors ${
                condition === c
                  ? 'border-primary bg-primary text-white'
                  : 'border-neutral-7 bg-white text-black hover:border-neutral-5'
              }`}
            >
              {c}
            </button>
          ))}
        </div>
      </section>

      {/* accessories */}
      <section>
        <label className="text-sm font-semibold text-black block mb-2">
          Accessories
        </label>
        <div className="flex gap-2">
          {[
            { label: 'Box', has: hasBox, set: setHasBox },
            { label: 'Papers', has: hasPapers, set: setHasPapers },
          ].map((a) => (
            <button
              key={a.label}
              type="button"
              onClick={() => a.set(!a.has)}
              className={`flex items-center gap-1.5 border rounded-lg px-4 py-2 text-sm font-semibold transition-colors ${
                a.has
                  ? 'border-primary bg-primary/5 text-primary'
                  : 'border-neutral-7 bg-white text-black hover:border-neutral-5'
              }`}
            >
              {a.has && <Check size={14} />} {a.label}
            </button>
          ))}
        </div>
      </section>

      {/* description */}
      <section>
        <label className="text-sm font-semibold text-black block mb-1.5">
          Description
        </label>
        <textarea
          value={description}
          onChange={(e) => setDescription(e.target.value)}
          rows={4}
          className={inputCls}
        />
      </section>

      {/* status */}
      <section>
        <label className="text-sm font-semibold text-black block mb-2">
          Availability
        </label>
        <div className="flex flex-wrap gap-2">
          {INVENTORY_STATUSES.map((s) => (
            <button
              key={s}
              type="button"
              disabled={statusLocked}
              onClick={() => setStatus(s)}
              className={`border rounded-lg px-4 py-2 text-sm font-semibold transition-colors ${
                status === s
                  ? 'border-primary bg-primary text-white'
                  : 'border-neutral-7 bg-white text-black hover:border-neutral-5'
              } disabled:opacity-50 disabled:cursor-not-allowed disabled:hover:border-neutral-7`}
            >
              {STATUS_META[s].label}
            </button>
          ))}
        </div>
        {statusLocked && (
          <p className="mt-2 text-xs text-neutral-5">
            This item was sold through a completed deal, so its availability is
            locked.
          </p>
        )}
      </section>

      {/* actions */}
      <div className="flex items-center justify-between gap-3 pt-2 border-t border-neutral-8">
        {confirmDelete ? (
          <div className="flex items-center gap-2">
            <button
              onClick={handleDelete}
              disabled={deleting}
              className="flex items-center gap-1.5 px-4 py-2.5 rounded-lg bg-error text-white text-sm font-semibold hover:bg-error/90 transition-colors"
            >
              {deleting && <Loader2 size={14} className="animate-spin" />}
              Confirm remove
            </button>
            <button
              onClick={() => setConfirmDelete(false)}
              className="px-4 py-2.5 rounded-lg border border-neutral-7 text-sm font-semibold text-neutral-3 hover:bg-neutral-9 transition-colors"
            >
              Cancel
            </button>
          </div>
        ) : (
          <button
            onClick={() => setConfirmDelete(true)}
            className="flex items-center gap-1.5 px-4 py-2.5 rounded-lg border border-neutral-7 text-error text-sm font-semibold hover:bg-error/5 transition-colors"
          >
            <Trash2 size={15} /> Remove
          </button>
        )}

        <button
          onClick={handleSave}
          disabled={!canSave || saving}
          className="flex items-center gap-2 px-6 py-2.5 rounded-lg bg-primary text-white text-sm font-semibold hover:bg-primary/90 disabled:opacity-40 disabled:cursor-not-allowed transition-colors"
        >
          {saving && <Loader2 size={15} className="animate-spin" />}
          {saving ? 'Saving…' : 'Save changes'}
        </button>
      </div>
    </div>
  );
}
