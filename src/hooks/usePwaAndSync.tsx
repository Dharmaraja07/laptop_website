import { useCallback, useEffect, useState } from 'react';
import { useAuth } from '@/features/auth/AuthContext';
import { useOnlineStatus } from '@/hooks/useOnlineStatus';
import { useToast } from '@/hooks/useToast';
import { offlineDb, type SyncQueueItem } from '@/lib/offlineDb';
import { syncQueueService } from '@/lib/syncQueue';

interface BeforeInstallPromptEvent extends Event {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: 'accepted' | 'dismissed' }>;
}

export function usePwaAndSync() {
  const isOnline = useOnlineStatus();
  const { user } = useAuth();
  const { toast } = useToast();

  const [installEvent, setInstallEvent] = useState<BeforeInstallPromptEvent | null>(null);
  const [syncItems, setSyncItems] = useState<SyncQueueItem[]>([]);
  const [isSyncing, setIsSyncing] = useState(false);

  const refreshQueue = useCallback(async () => {
    const items = await offlineDb.listSyncItems();
    setSyncItems(items);
  }, []);

  useEffect(() => {
    const handlePrompt = (e: Event) => {
      e.preventDefault();
      setInstallEvent(e as BeforeInstallPromptEvent);
    };
    window.addEventListener('beforeinstallprompt', handlePrompt);
    return () => window.removeEventListener('beforeinstallprompt', handlePrompt);
  }, []);

  const triggerManualSync = useCallback(async () => {
    if (!isOnline) {
      toast({
        title: 'Still offline — queued drafts will sync when connectivity returns.',
        variant: 'warning',
      });
      return;
    }
    setIsSyncing(true);
    try {
      const result = await syncQueueService.processQueue(user);
      await refreshQueue();
      if (result.conflictCount > 0) {
        toast({
          title: `${result.conflictCount} sync conflict(s) require review`,
          variant: 'warning',
        });
      } else if (result.syncedCount > 0) {
        toast({
          title: `Synced ${result.syncedCount} offline record(s)`,
          variant: 'success',
        });
      }
    } finally {
      setIsSyncing(false);
    }
  }, [isOnline, user, refreshQueue, toast]);

  useEffect(() => {
    void refreshQueue();
  }, [refreshQueue]);

  useEffect(() => {
    if (isOnline) {
      void syncQueueService.processQueue(user).then(() => refreshQueue());
    }
  }, [isOnline, user, refreshQueue]);

  const promptInstall = async () => {
    if (!installEvent) return;
    await installEvent.prompt();
    const choice = await installEvent.userChoice;
    if (choice.outcome === 'accepted') {
      setInstallEvent(null);
      toast({ title: 'SMARTTECH app installation started', variant: 'success' });
    }
  };

  const pendingCount = syncItems.filter(
    (i) => i.status === 'pending' || i.status === 'syncing'
  ).length;
  const conflictCount = syncItems.filter((i) => i.status === 'conflict').length;

  return {
    isOnline,
    canInstall: Boolean(installEvent),
    promptInstall,
    syncItems,
    pendingCount,
    conflictCount,
    isSyncing,
    refreshQueue,
    triggerManualSync,
    discardSyncItem: async (id: string) => {
      await syncQueueService.resolveConflictByDiscarding(id);
      await refreshQueue();
    },
    retrySyncItem: async (id: string) => {
      setIsSyncing(true);
      try {
        await syncQueueService.retryFailedItem(id, user);
        await refreshQueue();
      } finally {
        setIsSyncing(false);
      }
    },
  };
}
