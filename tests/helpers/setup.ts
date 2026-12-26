import { randomUUID } from 'node:crypto';
import { copyFileSync, mkdirSync } from 'node:fs';
import { join } from 'node:path';
import { inject } from 'vitest';

const folder = join(inject('testFolder'), randomUUID());
mkdirSync(folder);
copyFileSync(join(inject('testFolder'), 'template.db'), join(folder, 'test.db'));
process.env.DATABASE_URL = `file:${join(folder, 'test.db')}`;
process.env.DATA_DIR = folder;
