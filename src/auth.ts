import { drizzleAdapter } from "@better-auth/drizzle-adapter";
import { betterAuth } from "better-auth";
import { drizzle } from "drizzle-orm/node-postgres";
import { Pool } from "pg";
import { z } from "zod";
import * as schema from "./db/schema";
import { timeZoneSchema } from "./time-zone";

function readConfig() {
  const result = z.object({
    DATABASE_URL: z.url({ protocol: /^postgres(ql)?$/ }),
    BETTER_AUTH_URL: z.url({ protocol: /^https?$/ }),
    BETTER_AUTH_SECRET: z.string().trim().min(32),
  }).safeParse(process.env);
  if (!result.success) {
    const names = result.error.issues.map((issue) => issue.path[0]);
    throw new Error("Missing or invalid server settings: " + names.join(", "));
  }
  return result.data;
}

function createAuth() {
  const config = readConfig();
  const pool = new Pool({
    connectionString: config.DATABASE_URL,
    connectionTimeoutMillis: 5000,
    statement_timeout: 10000,
    query_timeout: 12000,
  });
  pool.on("error", () => console.error("EnLoop lost an idle database connection."));
  return betterAuth({
    baseURL: config.BETTER_AUTH_URL,
    secret: config.BETTER_AUTH_SECRET,
    database: drizzleAdapter(drizzle(pool, { schema }), {
      schema, provider: "pg", transaction: true,
    }),
    emailAndPassword: { enabled: true, minPasswordLength: 12 },
    user: {
      additionalFields: {
        timeZone: { type: "string", required: true, validator: { input: timeZoneSchema } },
      },
    },
    logger: {
      log: (level) => {
        if (level === "error") console.error("EnLoop authentication operation failed.");
      },
    },
  });
}

// Delay credential access until a request so the build needs no database or secrets.
let auth: ReturnType<typeof createAuth> | undefined;
export function getAuth() {
  return auth ??= createAuth();
}
