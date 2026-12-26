import { mkdtempSync, readdirSync, readFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import Database from 'better-sqlite3';
import type { TestProject } from 'vitest/node';

/** Applies the real migrations once. Every test file then works on its own copy. */
export default function setup(project: TestProject): () => void {
  const folder = mkdtempSync(join(tmpdir(), 'kc-unit-'));
  const template = join(folder, 'template.db');
  const db = new Database(template);
  const migrations = readdirSync('prisma/migrations', { withFileTypes: true }).filter((entry) => entry.isDirectory()).map((entry) => entry.name).sort();
  for (const name of migrations) db.exec(readFileSync(join('prisma/migrations', name, 'migration.sql'), 'utf8'));
  db.close();
  project.provide('testFolder', folder);
  return () => rmSync(folder, { recursive: true, force: true });
}

declare module 'vitest' {
  export interface ProvidedContext {
    testFolder: string;
  }
}
