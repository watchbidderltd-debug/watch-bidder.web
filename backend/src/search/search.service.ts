import { BadRequestException, Injectable } from '@nestjs/common';
import { AuctionsService } from '../auctions/auctions.service';
import { InventoryService } from '../inventory/inventory.service';
import { UsersService } from '../users/users.service';

// Cap per group so the dropdown stays snappy and readable.
const GROUP_LIMIT = 8;

type Watch = {
  brand: string;
  model: string;
  reference: string;
};

export function tokenize(rawQuery: string): string[] {
  return (rawQuery ?? '').trim().toLowerCase().split(/\s+/).filter(Boolean);
}

// Every whitespace token must appear somewhere in the watch identity. Order-
// independent so "submariner rolex" matches the same as "rolex submariner".
// This is the acceptance-critical rule: a free-text query matches brand/model/
// reference across the eligible set.
export function filterWatches<T extends Watch>(
  items: T[],
  tokens: string[],
): T[] {
  return items.filter((w) => {
    const haystack = `${w.brand} ${w.model} ${w.reference}`.toLowerCase();
    return tokens.every((t) => haystack.includes(t));
  });
}

@Injectable()
export class SearchService {
  constructor(
    private readonly auctions: AuctionsService,
    private readonly inventory: InventoryService,
    private readonly users: UsersService,
  ) {}

  async search(dealerId: string, rawQuery: string) {
    const q = (rawQuery ?? '').trim();
    const tokens = tokenize(q);
    if (tokens.length === 0) {
      return { auctions: [], inventory: [], dealers: [] };
    }

    // Auctions and inventory reuse the exact same eligibility/visibility queries
    // as the auctions and browse pages, so search results respect existing
    // filters (dealer radius, audience, availability) by construction. We fetch
    // the eligible set and match in memory rather than duplicate that geometry.
    // findForDealer throws when the dealer has no address set — treat that as
    // "no auctions" so dealer/inventory search still works.
    //
    // PERF / FUTURE: this over-fetches — every eligible auction + all available
    // inventory is pulled per keystroke (debounced) and filtered in JS. Chosen
    // deliberately: one source of truth for the haversine/eligibility geometry,
    // no drift vs the auctions/browse pages. Fine while the eligible set is small
    // (tens–hundreds). If it grows large, push the token match into SQL — but
    // do it by extracting the eligibility query into a shared builder both
    // findForDealer and search call, NOT by copy-pasting the geometry (that
    // reintroduces the drift this avoids). See dealerInventory status filter in
    // InventoryService.browse for the inventory side.
    const [auctionRows, inventoryRows, dealers] = await Promise.all([
      this.auctions.findForDealer(dealerId).catch((err) => {
        if (err instanceof BadRequestException) return [];
        throw err;
      }),
      this.inventory.browse(dealerId),
      this.users.searchDealers(dealerId, q),
    ]);

    const auctions = filterWatches(auctionRows, tokens)
      .slice(0, GROUP_LIMIT)
      .map((a) => ({
        id: a.id,
        brand: a.brand,
        model: a.model,
        reference: a.reference,
        condition: a.condition,
        endsAt: a.endsAt,
        photos: a.photos,
      }));

    const inventory = filterWatches(inventoryRows, tokens)
      .slice(0, GROUP_LIMIT)
      .map((i) => ({
        id: i.id,
        brand: i.brand,
        model: i.model,
        reference: i.reference,
        condition: i.condition,
        askingPrice: i.askingPrice,
        photos: i.photos,
        dealerName: i.dealerName,
      }));

    return { auctions, inventory, dealers };
  }
}
