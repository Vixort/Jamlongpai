import 'server-only';
import { auditLog, type getDb } from '@jamlongpai/db';

type Tx = Pick<ReturnType<typeof getDb>, 'insert'>;

/** Adds one line to the admin audit log (never updated or deleted). Pass the transaction when inside one. */
export async function audit(
  db: Tx,
  entry: { actorId: string; action: string; targetType: string; targetId?: string; summary: string },
) {
  await db.insert(auditLog).values({
    actorId: entry.actorId,
    action: entry.action,
    targetType: entry.targetType,
    targetId: entry.targetId ?? null,
    summary: entry.summary.slice(0, 300),
  });
}
