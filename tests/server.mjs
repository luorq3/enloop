import { randomBytes } from "node:crypto";
import { mkdtemp } from "node:fs/promises";
import { createServer } from "node:http";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { execFileSync } from "node:child_process";
import EmbeddedPostgres from "embedded-postgres";
import next from "next";

const host = "127.0.0.1";
const port = Number(new URL(process.env.BETTER_AUTH_URL).port);
const password = randomBytes(32).toString("hex");
const database = new EmbeddedPostgres({
  databaseDir: await mkdtemp(join(tmpdir(), "enloop-pg-")),
  port: 54971,
  password,
  authMethod: "scram-sha-256",
  persistent: false,
  postgresFlags: ["-h", host, "-k", ""],
});

// Never use a developer's configured database or secret for browser tests.
process.env.DATABASE_URL = "postgresql://postgres:" + password + "@" + host + ":54971/postgres";
process.env.BETTER_AUTH_SECRET = randomBytes(32).toString("hex");
await database.initialise();
await database.start();
execFileSync("npm", ["run", "db:migrate"], { stdio: "inherit", timeout: 30000 });

const app = next({ dev: false, hostname: host, port });
await app.prepare();
createServer(app.getRequestHandler()).listen(port, host);
