import api from './api';

export interface WatchRecognitionResult {
  brand: string;
  model: string;
  reference: string;
  serial: string;
  year: string;
  aiValuationMin: number;
  aiValuationMax: number;
  confidence?: string;
}

export async function recogniseWatch(
  files: File[],
): Promise<WatchRecognitionResult> {
  const form = new FormData();
  files.forEach((f) => form.append('photos', f));

  try {
    const { data } = await api.post<WatchRecognitionResult>(
      '/watch-recognition',
      form,
    );
    // backend doesn't return serial — default to empty string
    return { ...data, serial: data.serial ?? '' };
  } catch (err: unknown) {
    const status = (err as { response?: { status?: number } }).response?.status;
    throw new Error(`Watch recognition failed: ${status ?? 'network error'}`);
  }
}

// Unauthenticated single-photo variant, backing the anonymous "upload a
// photo" seller funnel (/sell). Hits the rate-limited public endpoint —
// the `api` instance just omits the Authorization header when there's no
// session, no special handling needed here.
export async function recognisePublicWatch(
  file: File,
): Promise<WatchRecognitionResult> {
  const form = new FormData();
  form.append('photos', file);

  try {
    const { data } = await api.post<WatchRecognitionResult>(
      '/watch-recognition/public',
      form,
    );
    return { ...data, serial: data.serial ?? '' };
  } catch (err: unknown) {
    const status = (err as { response?: { status?: number } }).response?.status;
    if (status === 429) {
      throw new Error('Too many attempts — please try again in a bit.');
    }
    throw new Error(`Watch recognition failed: ${status ?? 'network error'}`);
  }
}
