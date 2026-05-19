import { Global, Module } from '@nestjs/common';
import { drizzle, NodePgDatabase } from 'drizzle-orm/node-postgres';
import { Pool } from 'pg';
import * as schema from './schema';

export type DrizzleDB = NodePgDatabase<typeof schema>;
export const DRIZZLE_TOKEN = 'DRIZZLE_DB';

@Global()
@Module({
  providers: [
    {
      provide: DRIZZLE_TOKEN,
      useFactory: (): DrizzleDB => {
        const pool = new Pool({
          host: process.env.DB_HOST,
          port: Number(process.env.DB_PORT),
          database: process.env.DB_NAME,
          user: process.env.DB_USER,
          password: process.env.DB_PASSWORD,
          ssl: { rejectUnauthorized: false },
          max: 10,
          // Railway proxy drops idle TCP — keepalive forces probes so
          // dead sockets surface before pool hands them out.
          keepAlive: true,
          // Recycle idle conns before the proxy's idle timeout hits.
          idleTimeoutMillis: 30_000,
        });
        // Swallow pool-level socket errors so a dropped idle conn
        // doesn't crash the process; the next acquire reconnects.
        pool.on('error', (err) => {
          console.warn('[db] pool error (ignored):', err.message);
        });
        return drizzle(pool, { schema });
      },
    },
  ],
  exports: [DRIZZLE_TOKEN],
})
export class DatabaseModule {}
