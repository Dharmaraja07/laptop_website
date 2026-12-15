import { useState } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  Download,
  RefreshCw,
  Trash2,
  WifiOff,
} from 'lucide-react';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { usePwaAndSync } from '@/hooks/usePwaAndSync';
import { formatDateTime } from '@/utils/format';

export function OfflineSyncIndicator() {
  const {
    isOnline,
    canInstall,
    promptInstall,
    syncItems,
    pendingCount,
    conflictCount,
    isSyncing,
    refreshQueue,
    triggerManualSync,
    discardSyncItem,
    retrySyncItem,
  } = usePwaAndSync();

  const [open, setOpen] = useState(false);

  const label = !isOnline
    ? 'Offline'
    : conflictCount > 0
      ? `${conflictCount} Conflict`
      : pendingCount > 0
        ? `${pendingCount} Pending`
        : 'Synced';

  return (
    <>
      <div className="flex items-center gap-1.5">
        {canInstall && (
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={promptInstall}
            className="hidden h-8 gap-1 px-2.5 text-xs sm:inline-flex"
          >
            <Download className="h-3.5 w-3.5 text-secondary" />
            Install App
          </Button>
        )}

        <Button
          type="button"
          variant="ghost"
          size="sm"
          onClick={() => {
            void refreshQueue();
            setOpen(true);
          }}
          className="h-8 gap-1.5 px-2 text-xs"
          aria-label="Open Offline Sync Center"
        >
          {!isOnline ? (
            <WifiOff className="h-3.5 w-3.5 text-warning" />
          ) : conflictCount > 0 ? (
            <AlertTriangle className="h-3.5 w-3.5 text-destructive" />
          ) : pendingCount > 0 ? (
            <RefreshCw className={`h-3.5 w-3.5 text-secondary ${isSyncing ? 'animate-spin' : ''}`} />
          ) : (
            <CheckCircle2 className="h-3.5 w-3.5 text-success" />
          )}
          <span className="hidden md:inline">{label}</span>
        </Button>
      </div>

      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent className="max-w-xl">
          <DialogHeader>
            <DialogTitle>Offline Sync Queue &amp; Conflict Center</DialogTitle>
            <DialogDescription>
              IndexedDB stores offline drafts safely using idempotency keys. Server records are
              never silently overwritten on conflict.
            </DialogDescription>
          </DialogHeader>

          <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-border bg-muted/40 p-3 text-xs">
            <div className="flex items-center gap-2">
              <Badge variant={isOnline ? 'success' : 'warning'}>
                {isOnline ? 'Online' : 'Offline Mode'}
              </Badge>
              <span className="text-muted-foreground">
                {pendingCount} pending &bull; {conflictCount} conflict(s)
              </span>
            </div>

            <Button
              type="button"
              size="sm"
              variant="secondary"
              disabled={!isOnline || isSyncing}
              onClick={triggerManualSync}
            >
              <RefreshCw className={`h-3.5 w-3.5 ${isSyncing ? 'animate-spin' : ''}`} />
              Sync Now
            </Button>
          </div>

          {syncItems.length === 0 ? (
            <div className="py-8 text-center text-xs text-muted-foreground">
              No queued offline operations. All records are synchronized.
            </div>
          ) : (
            <div className="max-h-72 space-y-2.5 overflow-y-auto">
              {syncItems.map((item) => (
                <div key={item.id} className="rounded-xl border border-border p-3 text-xs space-y-1.5">
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-semibold text-foreground">{item.summary}</span>
                    <Badge
                      variant={
                        item.status === 'synced'
                          ? 'success'
                          : item.status === 'conflict' || item.status === 'failed'
                            ? 'destructive'
                            : 'warning'
                      }
                    >
                      {item.status}
                    </Badge>
                  </div>
                  <p className="font-mono text-[10px] text-muted-foreground">
                    Key: {item.idempotencyKey} &bull; Retries: {item.retryCount}/{item.maxRetries} &bull;{' '}
                    {formatDateTime(item.createdAt)}
                  </p>
                  {item.conflictDetails && (
                    <p className="rounded bg-destructive/10 p-2 text-destructive">
                      Conflict: {item.conflictDetails}
                    </p>
                  )}
                  {item.lastError && !item.conflictDetails && (
                    <p className="text-destructive">Error: {item.lastError}</p>
                  )}
                  <div className="flex justify-end gap-2 pt-1">
                    {item.status !== 'synced' && (
                      <Button
                        type="button"
                        size="sm"
                        variant="outline"
                        className="h-7 text-xs"
                        onClick={() => retrySyncItem(item.id)}
                      >
                        Retry
                      </Button>
                    )}
                    <Button
                      type="button"
                      size="sm"
                      variant="ghost"
                      className="h-7 text-xs text-destructive"
                      onClick={() => discardSyncItem(item.id)}
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                      Remove
                    </Button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </DialogContent>
      </Dialog>
    </>
  );
}
