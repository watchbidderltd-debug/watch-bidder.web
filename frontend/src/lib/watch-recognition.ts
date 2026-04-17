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

  const res = await fetch(
    `${process.env.NEXT_PUBLIC_API_URL}/watch-recognition`,
    {
      method: 'POST',
      body: form,
      credentials: 'include',
    },
  );

  if (!res.ok) {
    throw new Error(`Watch recognition failed: ${res.status}`);
  }

  const data = (await res.json()) as WatchRecognitionResult;
  // backend doesn't return serial — default to empty string
  return { ...data, serial: data.serial ?? '' };
}
