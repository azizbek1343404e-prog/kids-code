import 'server-only';
import { appendFile, mkdir } from 'node:fs/promises';
import { join } from 'node:path';
import { env } from '@/config/env';

export type Mail = { to: string; subject: string; text: string };

/**
 * Development and tests print emails to the console and keep them in data/outbox.jsonl.
 * A real sender is not connected in this version: see "Next tasks" in HANDOVER.md.
 */
export async function sendMail(mail: Mail): Promise<void> {
  if (env().APP_ENV === 'production') {
    // Fail loudly: silently losing a reset or consent email would look like a broken product.
    throw new Error('No email provider is configured. Add one in src/lib/mail.ts.');
  }
  await mkdir(env().DATA_DIR, { recursive: true });
  await appendFile(join(env().DATA_DIR, 'outbox.jsonl'), `${JSON.stringify({ ...mail, at: new Date().toISOString() })}\n`);
  if (env().APP_ENV === 'development') {
    console.log(`\n----- EMAIL -----\nTo: ${mail.to}\nSubject: ${mail.subject}\n\n${mail.text}\n-----------------\n`);
  }
}
