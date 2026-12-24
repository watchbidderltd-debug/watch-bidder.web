// The funnel's own field set — deliberately smaller than the platform
// wizard's ListingFormData. duration/fulfilment/dealerRadiusMiles/
// expectedPrice are wizard-only and never touch this app.
export interface FunnelFormData {
  brand: string;
  model: string;
  reference: string;
  serial: string;
  year: string;
  condition: string;
  accessories: { box: boolean; papers: boolean };
  description: string;
  aiValuationMin: number;
  aiValuationMax: number;
}

export const INITIAL_FUNNEL_FORM: FunnelFormData = {
  brand: "",
  model: "",
  reference: "",
  serial: "",
  year: "",
  // Nothing preselected — the visitor must choose; it drives the valuation.
  condition: "",
  accessories: { box: false, papers: false },
  description: "",
  aiValuationMin: 0,
  aiValuationMax: 0,
};
