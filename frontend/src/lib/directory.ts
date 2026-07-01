// Shape returned by GET /dealer/directory — one approved, active dealer with a
// plottable location. Deliberately library-agnostic (plain lat/lng, no Leaflet
// types) so the map component — and any future swap to Google Maps — consumes
// only this.
export interface DirectoryDealer {
  dealerId: string;
  dealerName: string;
  // The dealer's registered address (user.address_formatted) — same Google
  // Places source as the coordinates, so the label matches the pin.
  dealerLocation: string | null;
  latitude: number;
  longitude: number;
  // The viewing dealer's own row — rendered as a distinct "you are here" pin and
  // kept out of the reachable-results list.
  isSelf: boolean;
}
