import 'server-only';
import { db } from '@/lib/db';

/** Records who did what. Never put emails, passwords, keys or message texts into `details`. */
export async function audit(
  actorId: string | null,
  action: string,
  target: { type: string; id: string },
  details: Record<string, string | number | boolean | null> = {},
): Promise<void> {
  await db.auditLog.create({
    data: { actorId, action, targetType: target.type, targetId: target.id, details: JSON.stringify(details) },
  });
}
