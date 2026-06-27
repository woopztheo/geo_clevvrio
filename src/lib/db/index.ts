import { drizzle } from "drizzle-orm/postgres-js";
import postgres from "postgres";
import * as schema from "./schema";

type DB = ReturnType<typeof drizzle<typeof schema>>;

const globalForDb = globalThis as unknown as { _db: DB | undefined };

function createConnection(): DB {
  if (!process.env.DATABASE_URL) {
    throw new Error("DATABASE_URL environment variable is not set");
  }

  const client = postgres(process.env.DATABASE_URL, {
    max: process.env.NODE_ENV === "production" ? 10 : 1,
    ssl: process.env.DATABASE_URL.includes("localhost") ? false : "require",
    prepare: false, // required for Supabase pooler
  });

  return drizzle(client, { schema });
}

// Lazy singleton: connect only on first access, not at module load time
export const db: DB = new Proxy({} as DB, {
  get(_target, prop) {
    if (!globalForDb._db) {
      globalForDb._db = createConnection();
    }
    return (globalForDb._db as any)[prop];
  },
});

export type { DB };
export * from "./schema";
