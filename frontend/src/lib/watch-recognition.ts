/**
 * Watch recognition service — swap this implementation for a real AI/vision API.
 * Contract: accepts an array of image File objects, returns structured watch data.
 */

export interface WatchRecognitionResult {
  brand: string;
  model: string;
  reference: string;
  serial: string;
  year: string;
  aiValuationMin: number;
  aiValuationMax: number;
}

/**
 * Analyse uploaded watch images and return recognised metadata + price estimate.
 * Currently a stub — replace body with real API call (e.g. OpenAI Vision, custom ML endpoint).
 */
export async function recogniseWatch(
  files: File[],
): Promise<WatchRecognitionResult> {
  // TODO: replace with real vision API call
  // Example shape for a real implementation:
  //   const form = new FormData();
  //   files.forEach((f) => form.append("images", f));
  //   const res = await fetch("/api/watch-recognition", { method: "POST", body: form });
  //   if (!res.ok) throw new Error("Recognition failed");
  //   return res.json();

  // Stub: simulate network latency then return hardcoded data.
  // Swap with actual API response when ready.
  await new Promise((r) => setTimeout(r, 1800));

  return {
    brand: "",
    model: "",
    reference: "",
    serial: "",
    year: "",
    aiValuationMin: 8500,
    aiValuationMax: 9500,
    // aiValuationMin: 0,
    // aiValuationMax: 0,
  };
}
