import { Inject, Injectable } from '@nestjs/common';
import { sql } from 'drizzle-orm';
import { DRIZZLE_TOKEN } from '../database/database.module';
import type { DrizzleDB } from '../database/database.module';

const CACHE_TTL_MS = 5 * 60 * 1000;

@Injectable()
export class PlatformSettingsService {
  private cache = new Map<string, { value: string; expiresAt: number }>();

  constructor(@Inject(DRIZZLE_TOKEN) private db: DrizzleDB) {}

  async get(key: string, defaultValue: string): Promise<string> {
    const hit = this.cache.get(key);
    if (hit && hit.expiresAt > Date.now()) return hit.value;

    const result = await this.db.execute(
      sql`SELECT value FROM platform_settings WHERE key = ${key} LIMIT 1`,
    );

    const row = result.rows[0] as { value: string } | undefined;
    const value = row?.value ?? defaultValue;
    this.cache.set(key, { value, expiresAt: Date.now() + CACHE_TTL_MS });
    return value;
  }

  async getNumber(key: string, defaultValue: number): Promise<number> {
    const raw = await this.get(key, String(defaultValue));
    const parsed = parseFloat(raw);
    return isNaN(parsed) ? defaultValue : parsed;
  }

  async set(key: string, value: string): Promise<void> {
    await this.db.execute(
      sql`INSERT INTO platform_settings (key, value, updated_at)
          VALUES (${key}, ${value}, now())
          ON CONFLICT (key) DO UPDATE
          SET value = EXCLUDED.value, updated_at = now()`,
    );
    this.cache.delete(key);
  }

  async listAll(): Promise<Record<string, string>> {
    const result = await this.db.execute(
      sql`SELECT key, value FROM platform_settings ORDER BY key`,
    );
    const rows = result.rows as { key: string; value: string }[];
    return Object.fromEntries(rows.map((r) => [r.key, r.value]));
  }
}
