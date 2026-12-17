import { mkdtempSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

/** Importing this file makes the test application use a real database file instead of ":memory:". */
export const dbDir = mkdtempSync(join(tmpdir(), 'fixflow-'));
process.env.DB_PATH = join(dbDir, 'test.sqlite');
