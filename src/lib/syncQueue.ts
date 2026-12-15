import { offlineDb, type SyncQueueItem } from '@/lib/offlineDb';
import { inventoryRepository } from '@/repositories/inventoryRepository';
import { posRepository, type CompleteSaleInput } from '@/repositories/posRepository';
import { serviceCenterRepository } from '@/repositories/serviceCenterRepository';
import type { ServiceBookingInput } from '@/schemas/public';
import type { UserProfile } from '@/types/auth';

export interface SyncRunResult {
  syncedCount: number;
  conflictCount: number;
  failedCount: number;
}

function newIdempotencyKey(): string {
  if (typeof crypto !== 'undefined' && 'randomUUID' in crypto) {
    return crypto.randomUUID();
  }
  return `idem-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
}

export const syncQueueService = {
  async enqueueServiceIntake(
    payload: ServiceBookingInput,
    ownerId = 'anonymous'
  ): Promise<SyncQueueItem<ServiceBookingInput>> {
    const item: SyncQueueItem<ServiceBookingInput> = {
      id: `sync-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      idempotencyKey: newIdempotencyKey(),
      operation: 'service_intake',
      ownerId,
      summary: `Service Intake: ${payload.deviceBrand} ${payload.deviceModel} (${payload.customerName})`,
      payload,
      status: 'pending',
      retryCount: 0,
      maxRetries: 3,
      createdAt: new Date().toISOString(),
    };
    await offlineDb.putSyncItem(item);
    return item;
  },

  async enqueuePosSale(
    payload: CompleteSaleInput,
    actor: UserProfile
  ): Promise<SyncQueueItem<CompleteSaleInput>> {
    const idempotencyKey = payload.idempotencyKey || newIdempotencyKey();
    const item: SyncQueueItem<CompleteSaleInput> = {
      id: `sync-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      idempotencyKey,
      operation: 'pos_sale',
      ownerId: actor.id,
      summary: `POS Sale Draft: ${payload.billingName} (${payload.items.length} item(s))`,
      payload: { ...payload, idempotencyKey },
      stockSnapshot: payload.items.map((i) => ({
        productId: i.productId,
        expectedMinStock: i.quantity,
      })),
      status: 'pending',
      retryCount: 0,
      maxRetries: 3,
      createdAt: new Date().toISOString(),
    };
    await offlineDb.putSyncItem(item);
    return item;
  },

  async processQueue(actor?: UserProfile | null): Promise<SyncRunResult> {
    if (typeof navigator !== 'undefined' && !navigator.onLine) {
      return { syncedCount: 0, conflictCount: 0, failedCount: 0 };
    }

    const items = await offlineDb.listSyncItems();
    let syncedCount = 0;
    let conflictCount = 0;
    let failedCount = 0;

    for (const item of items) {
      if (item.status === 'synced' || item.status === 'conflict') continue;
      if (item.retryCount >= item.maxRetries && item.status === 'failed') continue;

      const attempting: SyncQueueItem = {
        ...item,
        status: 'syncing',
        lastAttemptAt: new Date().toISOString(),
      };
      await offlineDb.putSyncItem(attempting);

      try {
        if (item.operation === 'service_intake') {
          await serviceCenterRepository.createTicket(
            {
              ...(item.payload as ServiceBookingInput),
              idempotencyKey: item.idempotencyKey,
            },
            actor ?? null
          );
          await offlineDb.putSyncItem({ ...attempting, status: 'synced' });
          syncedCount += 1;
          continue;
        }

        if (item.operation === 'pos_sale') {
          const salePayload = item.payload as CompleteSaleInput;
          const liveInventory = await inventoryRepository.listInventory();

          // Conflict check: verify live stock is still sufficient before committing offline POS draft
          const stockConflicts: string[] = [];
          for (const line of salePayload.items) {
            const match = liveInventory.find(
              (inv) => inv.productId === line.productId && inv.warehouseLocation === 'Main Store'
            );
            const avail = match ? match.quantityOnHand - match.quantityReserved : 0;
            if (avail < line.quantity) {
              stockConflicts.push(
                `${line.productName}: need ${line.quantity}, live stock ${avail}`
              );
            }
          }

          if (stockConflicts.length > 0) {
            await offlineDb.putSyncItem({
              ...attempting,
              status: 'conflict',
              conflictDetails: `Inventory changed while offline (${stockConflicts.join('; ')}). Review or discard draft without overwriting server stock.`,
            });
            conflictCount += 1;
            continue;
          }

          if (!actor) {
            throw new Error('Sign in as sales staff to sync offline POS sales.');
          }
          await posRepository.completeSale(
            { ...salePayload, idempotencyKey: item.idempotencyKey },
            actor
          );
          await offlineDb.putSyncItem({ ...attempting, status: 'synced' });
          syncedCount += 1;
        }
      } catch (err) {
        const nextRetry = item.retryCount + 1;
        await offlineDb.putSyncItem({
          ...attempting,
          retryCount: nextRetry,
          status: nextRetry >= item.maxRetries ? 'failed' : 'pending',
          lastError: err instanceof Error ? err.message : 'Sync failed',
        });
        failedCount += 1;
      }
    }

    return { syncedCount, conflictCount, failedCount };
  },

  async resolveConflictByDiscarding(id: string): Promise<void> {
    await offlineDb.deleteSyncItem(id);
  },

  async retryFailedItem(id: string, actor?: UserProfile | null): Promise<SyncRunResult> {
    const items = await offlineDb.listSyncItems();
    const target = items.find((i) => i.id === id);
    if (!target) return { syncedCount: 0, conflictCount: 0, failedCount: 0 };

    await offlineDb.putSyncItem({
      ...target,
      status: 'pending',
      retryCount: 0,
      lastError: undefined,
      conflictDetails: undefined,
    });
    return this.processQueue(actor);
  },
};
