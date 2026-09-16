export interface RecentlySoldItem {
  id: string;
  title: string;
  detail: string;
  price: number;
  photo: string | null;
}

// Public, no-session endpoint — feeds the "recently sold" carousel. Any
// non-2xx or network failure is the caller's problem to swallow (the section
// is omitted rather than shown broken on a marketing page).
export async function fetchRecentlySold(): Promise<RecentlySoldItem[]> {
  const res = await fetch(`${process.env.NEXT_PUBLIC_API_URL}/auctions/recently-sold`);
  if (!res.ok) throw new Error(`Failed to load recently sold: ${res.status}`);
  return res.json();
}
