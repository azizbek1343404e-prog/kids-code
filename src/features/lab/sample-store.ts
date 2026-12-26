import 'server-only';
import type { SampleTransaction } from '@/generated/prisma/client';
import { db } from '@/lib/db';
import { TEST_ORDER_AMOUNT, TEST_ORDER_PREFIX, type ShopOrder, type ShopStore, type ShopTransaction } from './sample-shop';

const asTransaction = (row: SampleTransaction): ShopTransaction => ({ ...row, provider: row.provider as ShopTransaction['provider'] });

/** Keeps the orders and transactions of the built-in sample shop, separately for every project. */
export function sampleStore(projectId: string): ShopStore {
  return {
    async findOrder(orderId) {
      const where = { projectId_orderId: { projectId, orderId } };
      const row = orderId.startsWith(TEST_ORDER_PREFIX)
        ? await db.sampleOrder.upsert({ where, create: { projectId, orderId, amount: TEST_ORDER_AMOUNT }, update: {} })
        : await db.sampleOrder.findUnique({ where });
      return row && { orderId, amount: row.amount, status: row.status as ShopOrder['status'] };
    },
    async setOrderStatus(orderId, status) {
      await db.sampleOrder.update({ where: { projectId_orderId: { projectId, orderId } }, data: { status } });
    },
    async findTransaction(provider, by) {
      const row = await db.sampleTransaction.findFirst({ where: { projectId, provider, ...by } });
      return row && asTransaction(row);
    },
    async addTransaction(data) {
      return asTransaction(await db.sampleTransaction.create({ data: { projectId, ...data } }));
    },
    async updateTransaction(id, data) {
      await db.sampleTransaction.update({ where: { id }, data });
    },
    async listTransactions(provider, from, to) {
      const rows = await db.sampleTransaction.findMany({ where: { projectId, provider, externalTime: { gte: from, lte: to } }, orderBy: { externalTime: 'asc' }, take: 500 });
      return rows.map(asTransaction);
    },
  };
}
