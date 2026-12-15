import { useEffect, useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Bell, CheckCheck } from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { useAuth } from '@/features/auth/AuthContext';
import { notificationRepository } from '@/repositories/notificationRepository';
import { formatDateTime } from '@/utils/format';

export function NotificationBell() {
  const { user, isAuthenticated } = useAuth();
  const qc = useQueryClient();
  const navigate = useNavigate();
  const [open, setOpen] = useState(false);

  const { data: notifications = [] } = useQuery({
    queryKey: ['app-notifications', user?.id],
    queryFn: () => notificationRepository.listForUser(user!),
    enabled: Boolean(isAuthenticated && user),
  });

  useEffect(() => {
    if (!user?.id) return;
    return notificationRepository.subscribeToUserNotifications(user.id, () => {
      void qc.invalidateQueries({ queryKey: ['app-notifications', user.id] });
    });
  }, [user?.id, qc]);

  const markReadMut = useMutation({
    mutationFn: (id: string) => notificationRepository.markAsRead(id),
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: ['app-notifications', user?.id] });
    },
  });

  const markAllMut = useMutation({
    mutationFn: () => notificationRepository.markAllAsRead(user!),
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: ['app-notifications', user?.id] });
    },
  });

  if (!isAuthenticated || !user) return null;

  const unreadCount = notifications.filter((n) => !n.isRead).length;

  return (
    <>
      <Button
        type="button"
        variant="ghost"
        size="icon"
        className="relative"
        onClick={() => setOpen(true)}
        aria-label="Open notifications"
      >
        <Bell className="h-4 w-4" />
        {unreadCount > 0 && (
          <span className="absolute -right-0.5 -top-0.5 flex h-4 min-w-[16px] items-center justify-center rounded-full bg-secondary px-1 text-[10px] font-bold text-secondary-foreground">
            {unreadCount}
          </span>
        )}
      </Button>

      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent className="max-w-lg max-h-[80vh] overflow-y-auto">
          <DialogHeader>
            <div className="flex items-center justify-between gap-2 pr-6">
              <div>
                <DialogTitle>Notification Center</DialogTitle>
                <DialogDescription>
                  Live alerts for service tickets, estimates, orders, and low stock.
                </DialogDescription>
              </div>
              {unreadCount > 0 && (
                <Button
                  type="button"
                  size="sm"
                  variant="outline"
                  onClick={() => markAllMut.mutate()}
                  disabled={markAllMut.isPending}
                >
                  <CheckCheck className="h-3.5 w-3.5" />
                  Mark all read
                </Button>
              )}
            </div>
          </DialogHeader>

          <div className="space-y-2.5">
            {notifications.length === 0 ? (
              <p className="py-6 text-center text-sm text-muted-foreground">
                No notifications yet.
              </p>
            ) : (
              notifications.map((n) => (
                <div
                  key={n.id}
                  className={`rounded-xl border p-3.5 transition-colors ${
                    n.isRead ? 'border-border bg-card' : 'border-secondary/40 bg-secondary/5'
                  }`}
                >
                  <div className="flex items-start justify-between gap-2">
                    <div className="space-y-1">
                      <div className="flex items-center gap-2">
                        <p className="text-sm font-semibold text-foreground">{n.title}</p>
                        {!n.isRead && <Badge variant="secondary">New</Badge>}
                      </div>
                      <p className="text-xs text-muted-foreground">{n.body}</p>
                      <p className="text-[11px] text-muted-foreground">
                        {formatDateTime(n.createdAt)}
                      </p>
                    </div>
                    <div className="flex shrink-0 flex-col gap-1">
                      {n.link && (
                        <Button
                          type="button"
                          size="sm"
                          variant="outline"
                          onClick={() => {
                            if (!n.isRead) markReadMut.mutate(n.id);
                            setOpen(false);
                            navigate(n.link!);
                          }}
                        >
                          Open
                        </Button>
                      )}
                      {!n.isRead && (
                        <Button
                          type="button"
                          size="sm"
                          variant="ghost"
                          onClick={() => markReadMut.mutate(n.id)}
                        >
                          Mark read
                        </Button>
                      )}
                    </div>
                  </div>
                </div>
              ))
            )}
          </div>
        </DialogContent>
      </Dialog>
    </>
  );
}
