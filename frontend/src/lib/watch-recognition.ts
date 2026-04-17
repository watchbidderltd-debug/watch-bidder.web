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
