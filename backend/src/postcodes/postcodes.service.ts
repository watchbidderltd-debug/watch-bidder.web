import { Inject, Injectable, Logger, OnModuleInit } from '@nestjs/common';
import { Cron } from '@nestjs/schedule';
import { eq, sql, count } from 'drizzle-orm';
import * as fs from 'fs';
import * as readline from 'readline';
import { pipeline } from 'stream/promises';
import { spawn, execSync } from 'child_process';
import { DRIZZLE_TOKEN } from '../database/database.module';
import type { DrizzleDB } from '../database/database.module';
import { ukPostcodesTable, onspdMetaTable } from '../database/schema';

const BATCH_SIZE = 5_000;

const ARCGIS_SEARCH_URL =
  'https://www.arcgis.com/sharing/rest/search' +
  '?q=PRD_NSPL+type%3A%22CSV+Collection%22' +
  '&orgid=ESMARspQHYMw9BZ9&sortField=created&sortOrder=desc&f=json&num=1';

const MONTH_MAP: Record<string, string> = {
  january: '01',
  february: '02',
  march: '03',
  april: '04',
  may: '05',
  june: '06',
  july: '07',
  august: '08',
  september: '09',
  october: '10',
  november: '11',
  december: '12',
};

interface PostcodeRow {
  postcode: string;
  postcodeDisplay: string;
  latitude: string;
  longitude: string;
  status: string;
}

@Injectable()
export class PostcodesService implements OnModuleInit {
  private readonly logger = new Logger(PostcodesService.name);

  constructor(@Inject(DRIZZLE_TOKEN) private db: DrizzleDB) {}

  async onModuleInit() {
    const [{ value }] = await this.db
      .select({ value: count() })
      .from(ukPostcodesTable);

    if (value > 0) {
      this.logger.log(
        `uk_postcodes already populated (${value} rows) — skipping initial seed`,
      );
      return;
    }

    this.logger.log('uk_postcodes is empty — seeding in background');
    void this.runRefresh();
  }

  // Runs 00:00 on the 1st of Feb, May, Aug, Nov
  @Cron('0 0 1 2,5,8,11 *')
  async runScheduledRefresh() {
    await this.runRefresh();
  }

  private async runRefresh() {
    try {
      const { url, release } = await this.discoverLatestRelease();
      this.logger.log(`Discovered latest release: ${release}`);
      await this.importFromUrl(url, release);
    } catch (err) {
      const msg = err instanceof Error ? err.message : String(err);
      this.logger.error(`ONSPD refresh failed: ${msg}`);
      await this.upsertMeta({
        lastRunAt: new Date(),
        lastRunStatus: 'failed',
        lastRunError: msg,
      });
    }
  }

  private async discoverLatestRelease(): Promise<{
    url: string;
    release: string;
  }> {
    const res = await fetch(ARCGIS_SEARCH_URL);
    if (!res.ok) throw new Error(`ArcGIS search failed: ${res.status}`);

    const data = (await res.json()) as {
      results: Array<{ id: string; title: string }>;
    };
    const item = data.results[0];
    if (!item) throw new Error('No NSPL items found on ArcGIS portal');

    // Title format: "National Statistics Postcode Lookup (February 2026) for the UK"
    const match = item.title.match(/\((\w+)\s+(\d{4})\)/);
    let release = 'unknown';
    if (match) {
      const month = MONTH_MAP[match[1].toLowerCase()] ?? '01';
      release = `${match[2]}-${month}`;
    }

    return {
      url: `https://www.arcgis.com/sharing/rest/content/items/${item.id}/data`,
      release,
    };
  }

  async importFromUrl(url: string, release: string): Promise<void> {
    const zipPath = `/tmp/onspd-${Date.now()}.zip`;
    try {
      this.logger.log(`Downloading ONSPD from ${url}`);
      await this.downloadFile(url, zipPath);
      await this.importFromZip(zipPath, release);
    } finally {
      fs.rmSync(zipPath, { force: true });
    }
  }

  async importFromZip(zipPath: string, release: string): Promise<void> {
    // Find the main data CSV inside the ZIP
    const listing = execSync(`unzip -l "${zipPath}"`).toString();
    const csvName = listing
      .split('\n')
      .map((l) => l.trim())
      .map((l) => l.split(/\s+/).pop() ?? '')
      .find((name) => /^Data\/[^/]+\.csv$/.test(name));

    if (!csvName) {
      this.logger.error(`ZIP contents:\n${listing}`);
      throw new Error('Could not locate Data CSV inside ONSPD zip');
    }

    this.logger.log(`Extracting ${csvName}`);
    const unzipProc = spawn('unzip', ['-p', zipPath, csvName]);
    await this.importFromStream(unzipProc.stdout, release);
  }

  async importFromCsv(csvPath: string, release: string): Promise<void> {
    const stream = fs.createReadStream(csvPath);
    await this.importFromStream(stream, release);
  }

  private async importFromStream(
    stream: NodeJS.ReadableStream,
    release: string,
  ): Promise<void> {
    const startedAt = new Date();
    await this.upsertMeta({
      lastRunAt: startedAt,
      lastRunStatus: 'failed',
      lastRunError: null,
    });

    try {
      const rowCount = await this.streamParseAndInsert(stream);
      const now = new Date();
      await this.upsertMeta({
        release,
        importedAt: now,
        rowCount,
        lastRunAt: now,
        lastRunStatus: 'success',
        lastRunError: null,
      });
      this.logger.log(
        `ONSPD import complete — ${rowCount} rows, release ${release}`,
      );
    } catch (err) {
      const msg = err instanceof Error ? err.message : String(err);
      await this.upsertMeta({
        lastRunAt: startedAt,
        lastRunStatus: 'failed',
        lastRunError: msg,
      });
      throw err;
    }
  }

  private async streamParseAndInsert(
    stream: NodeJS.ReadableStream,
  ): Promise<number> {
    const rl = readline.createInterface({ input: stream, crlfDelay: Infinity });

    let headers: string[] = [];
    let idxPcds = -1;
    let idxLat = -1;
    let idxLong = -1;
    let idxDoterm = -1;

    let batch: PostcodeRow[] = [];
    let totalRows = 0;
    let isFirstLine = true;

    for await (const line of rl) {
      if (isFirstLine) {
        headers = line
          .split(',')
          .map((h) => h.replace(/"/g, '').trim().toLowerCase());
        idxPcds = headers.indexOf('pcds');
        idxLat = headers.indexOf('lat');
        idxLong = headers.indexOf('long');
        idxDoterm = headers.indexOf('doterm');
        isFirstLine = false;

        if (idxPcds === -1 || idxLat === -1 || idxLong === -1) {
          throw new Error(
            `ONSPD CSV missing expected columns. Found: ${headers.join(', ')}`,
          );
        }
        continue;
      }

      const cols = line.split(',');
      const pcds = cols[idxPcds]?.replace(/"/g, '').trim();
      const lat = cols[idxLat]?.replace(/"/g, '').trim();
      const lng = cols[idxLong]?.replace(/"/g, '').trim();
      const doterm =
        idxDoterm >= 0 ? cols[idxDoterm]?.replace(/"/g, '').trim() : '';

      if (!pcds || !lat || !lng || lat === '99.999999') continue; // skip invalid / no-coordinate rows

      batch.push({
        postcode: pcds.toUpperCase().replace(/\s/g, ''),
        postcodeDisplay: pcds.toUpperCase(),
        latitude: lat,
        longitude: lng,
        status: doterm ? 'terminated' : 'live',
      });

      if (batch.length >= BATCH_SIZE) {
        await this.flushBatch(batch);
        totalRows += batch.length;
        batch = [];
        this.logger.debug(`Inserted ${totalRows} rows so far...`);
      }
    }

    if (batch.length > 0) {
      await this.flushBatch(batch);
      totalRows += batch.length;
    }

    return totalRows;
  }

  private async flushBatch(rows: PostcodeRow[]): Promise<void> {
    await this.db
      .insert(ukPostcodesTable)
      .values(
        rows.map((r) => ({
          postcode: r.postcode,
          postcodeDisplay: r.postcodeDisplay,
          latitude: r.latitude,
          longitude: r.longitude,
          status: r.status,
          updatedAt: new Date(),
        })),
      )
      .onConflictDoUpdate({
        target: ukPostcodesTable.postcode,
        set: {
          postcodeDisplay: sql`EXCLUDED.postcode_display`,
          latitude: sql`EXCLUDED.latitude`,
          longitude: sql`EXCLUDED.longitude`,
          status: sql`EXCLUDED.status`,
          updatedAt: sql`now()`,
        },
      });
  }

  private async upsertMeta(
    fields: Partial<typeof onspdMetaTable.$inferInsert>,
  ): Promise<void> {
    await this.db
      .insert(onspdMetaTable)
      .values({ id: 1, ...fields })
      .onConflictDoUpdate({
        target: onspdMetaTable.id,
        set: fields,
      });
  }

  async searchPostcodes(
    q: string,
  ): Promise<Array<{ postcode: string; display: string }>> {
    const normalized = q.toUpperCase().replace(/\s/g, '');
    if (normalized.length < 4) return [];

    const rows = await this.db
      .select({
        postcode: ukPostcodesTable.postcode,
        display: ukPostcodesTable.postcodeDisplay,
      })
      .from(ukPostcodesTable)
      .where(
        sql`${ukPostcodesTable.postcode} LIKE ${normalized + '%'} AND ${ukPostcodesTable.status} = 'live'`,
      );
    return rows;
  }

  async getPostcodeCoordinates(
    postcode: string,
  ): Promise<{ lat: number; lng: number } | null> {
    const normalized = postcode.toUpperCase().replace(/\s/g, '');
    const rows = await this.db
      .select()
      .from(ukPostcodesTable)
      .where(eq(ukPostcodesTable.postcode, normalized))
      .limit(1);

    const row = rows[0];
    if (!row || row.status === 'terminated') return null;

    return { lat: Number(row.latitude), lng: Number(row.longitude) };
  }

  private async downloadFile(url: string, dest: string): Promise<void> {
    const response = await fetch(url);
    if (!response.ok)
      throw new Error(
        `Download failed: ${response.status} ${response.statusText}`,
      );
    if (!response.body) throw new Error('Response has no body');
    const fileStream = fs.createWriteStream(dest);
    await pipeline(
      response.body as unknown as NodeJS.ReadableStream,
      fileStream,
    );
  }
}
