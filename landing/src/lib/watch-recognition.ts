export interface WatchRecognitionResult {
  brand: string;
  model: string;
  reference: string;
  serial: string;
  year: string;
  confidence?: string;
}

// What the valuation is based on: confirmed details + the condition step.
export interface ValuationInput {
  brand: string;
  model: string;
  reference: string;
  year: string;
  condition: string;
  box: boolean;
  papers: boolean;
}

// 0/0 means the AI couldn't give a sensible range — shown as "couldn't estimate".
export interface ValuationResult {
  aiValuationMin: number;
  aiValuationMax: number;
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

// Public, rate-limited valuation for the funnel. Any failure (including the
// hourly limit) resolves to 0/0, which the valuation step shows as
// "couldn't estimate" — the visitor can still send the watch to auction.
export async function valuatePublicWatch(
  input: ValuationInput,
): Promise<ValuationResult> {
  try {
    const res = await fetch(
      `${process.env.NEXT_PUBLIC_API_URL}/watch-recognition/valuation/public`,
      {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(input),
      },
    );
    if (!res.ok) return { aiValuationMin: 0, aiValuationMax: 0 };
    return (await res.json()) as ValuationResult;
  } catch {
    return { aiValuationMin: 0, aiValuationMax: 0 };
  }
}
