import { rmSync } from "node:fs";
import path from "node:path";

// Each test file starts from a clean SQLite file so tests are order-independent.
for (const suffix of ["", "-shm", "-wal", "-journal"]) {
  rmSync(path.resolve(process.cwd(), `test-db.db${suffix}`), { force: true });
}
