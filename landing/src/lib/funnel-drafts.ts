import type { FunnelFormData } from "../app/sell/types";

// Creates the server-side draft (photo + captured fields) and returns the
// handle that carries everything across to the platform in a URL — see the
// Landing Handoff plan. Public, rate-limited endpoint; no auth involved.
export async function createFunnelDraft(
  photo: File,
  formData: FunnelFormData,
): Promise<{ handle: string }> {
  const form = new FormData();
  form.append("photos", photo);
  form.append("brand", formData.brand);
  form.append("model", formData.model);
  form.append("reference", formData.reference);
  form.append("serial", formData.serial);
  form.append("year", formData.year);
  form.append("condition", formData.condition);
  form.append("hasBox", String(formData.accessories.box));
  form.append("hasPapers", String(formData.accessories.papers));
  form.append("description", formData.description);
  form.append("aiValuationMin", String(formData.aiValuationMin));
  form.append("aiValuationMax", String(formData.aiValuationMax));

  const res = await fetch(`${process.env.NEXT_PUBLIC_API_URL}/funnel-drafts`, {
    method: "POST",
    body: form,
  });

  if (!res.ok) {
    throw new Error(`Couldn't save your listing: ${res.status}`);
  }

  return res.json();
}
