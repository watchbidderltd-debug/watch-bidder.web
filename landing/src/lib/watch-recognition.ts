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

// Calls the backend directly (no auth proxy here — that's a frontend/-only
// mechanism) against the public, rate-limited recognition endpoint.
export async function recognisePublicWatch(
  file: File,
): Promise<WatchRecognitionResult> {
  const form = new FormData();
  form.append("photos", file);

  const res = await fetch(
    `${process.env.NEXT_PUBLIC_API_URL}/watch-recognition/public`,
    { method: "POST", body: form },
  );

  if (res.status === 429) {
    throw new Error("Too many attempts — please try again in a bit.");
  }
  if (!res.ok) {
    throw new Error(`Watch recognition failed: ${res.status}`);
  }

  const data = (await res.json()) as WatchRecognitionResult;
  return { ...data, serial: data.serial ?? "" };
}
