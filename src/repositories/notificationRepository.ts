import { isSupabaseConfigured, requireSupabase, supabase } from '@/lib/supabase';
import type { UserProfile } from '@/types/auth';
import type { AppNotification } from '@/types/erp';

export const notificationRepository = {
  async listForUser(user: UserProfile): Promise<AppNotification[]> {
    const client = requireSupabase();
    const { data, error } = await client
      .from('notifications')
      .select('*')
      .eq('recipient_profile_id', user.id)
      .order('created_at', { ascending: false })
      .limit(50);
    if (error) throw new Error(`Unable to load notifications: ${error.message}`);
    return (data ?? []).map((row) => ({
      id: row.id,
      recipientProfileId: row.recipient_profile_id,
      title: row.title,
      body: row.body,
      type: (row.type as AppNotification['type']) || 'info',
      link: row.link || undefined,
      entityType: row.entity_type || undefined,
      entityId: row.entity_id || undefined,
      isRead: Boolean(row.is_read),
      createdAt: row.created_at,
    }));
  },

  async createNotification(input: {
    recipientProfileId: string;
    title: string;
    body: string;
    type?: AppNotification['type'];
    link?: string;
    entityType?: string;
    entityId?: string;
  }): Promise<void> {
    const client = requireSupabase();
    const { error } = await client.from('notifications').insert({
      recipient_profile_id: input.recipientProfileId,
      title: input.title,
      body: input.body,
      type: input.type || 'info',
      link: input.link || null,
      entity_type: input.entityType || null,
      entity_id: input.entityId || null,
    });
    if (error) throw new Error(error.message);
  },

  async markAsRead(notificationId: string): Promise<void> {
    const client = requireSupabase();
    const { error } = await client
      .from('notifications')
      .update({ is_read: true })
      .eq('id', notificationId);
    if (error) throw new Error(error.message);
  },

  async markAllAsRead(user: UserProfile): Promise<void> {
    const client = requireSupabase();
    const { error } = await client
      .from('notifications')
      .update({ is_read: true })
      .eq('recipient_profile_id', user.id)
      .eq('is_read', false);
    if (error) throw new Error(error.message);
  },

  subscribeToUserNotifications(userId: string, onChange: () => void): () => void {
    if (!isSupabaseConfigured || !supabase) return () => {};
    const channel = supabase
      .channel(`notifications:${userId}`)
      .on(
        'postgres_changes',
        {
          event: '*',
          schema: 'public',
          table: 'notifications',
          filter: `recipient_profile_id=eq.${userId}`,
        },
        () => onChange()
      )
      .subscribe();
    return () => {
      void supabase?.removeChannel(channel);
    };
  },
};
