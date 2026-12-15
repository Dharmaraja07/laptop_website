import { ROLE_LABELS } from '@/features/auth/rbac';
import { requireSupabase } from '@/lib/supabase';
import type { RoleSlug, UserProfile } from '@/types/auth';
import type { StaffUserRecord } from '@/types/erp';

export interface InviteStaffInput {
  email: string;
  fullName: string;
  phone?: string;
  roleSlug: Exclude<RoleSlug, 'super_admin'>;
  password?: string;
}

export const staffRepository = {
  async listUsers(): Promise<StaffUserRecord[]> {
    const client = requireSupabase();
    const { data, error } = await client
      .from('profiles')
      .select(
        'id, full_name, email, phone, is_active, last_sign_in_at, created_at, roles:role_id ( slug, name )'
      )
      .is('deleted_at', null)
      .order('created_at', { ascending: false });

    if (error) throw new Error(`Unable to load users: ${error.message}`);
    return (data ?? []).map((row) => {
      const r = Array.isArray(row.roles) ? row.roles[0] : row.roles;
      const slug = (r?.slug as RoleSlug) || 'customer';
      return {
        id: row.id,
        fullName: row.full_name,
        email: row.email,
        phone: row.phone,
        role: slug,
        roleName: r?.name || ROLE_LABELS[slug],
        isActive: Boolean(row.is_active),
        lastSignInAt: row.last_sign_in_at || undefined,
        createdAt: row.created_at,
      };
    });
  },

  async inviteOrCreateStaff(
    input: InviteStaffInput,
    actor: UserProfile
  ): Promise<StaffUserRecord> {
    if (!['super_admin', 'admin'].includes(actor.role)) {
      throw new Error('Forbidden: Only Super Admin or Administrator can invite staff');
    }

    const client = requireSupabase();
    const { data, error } = await client.functions.invoke('admin-invite-staff', {
      body: {
        email: input.email.trim().toLowerCase(),
        fullName: input.fullName.trim(),
        phone: input.phone?.trim() || undefined,
        roleSlug: input.roleSlug,
        password: input.password || undefined,
      },
    });
    if (error) {
      throw new Error(
        `Staff provisioning failed (ensure admin-invite-staff Edge Function is deployed): ${error.message}`
      );
    }
    if (data?.error) {
      throw new Error(String(data.error));
    }

    const users = await this.listUsers();
    const created = users.find(
      (u) => u.id === data?.userId || u.email === input.email.trim().toLowerCase()
    );
    if (created) return created;
    return {
      id: String(data?.userId),
      fullName: input.fullName.trim(),
      email: input.email.trim().toLowerCase(),
      phone: input.phone?.trim() || null,
      role: input.roleSlug,
      roleName: ROLE_LABELS[input.roleSlug],
      isActive: true,
      createdAt: new Date().toISOString(),
    };
  },

  async updateUserRoleAndStatus(
    userId: string,
    nextRole: RoleSlug,
    isActive: boolean,
    actor: UserProfile
  ): Promise<StaffUserRecord> {
    if (!['super_admin', 'admin'].includes(actor.role)) {
      throw new Error('Forbidden: Administrator authorization required');
    }

    const client = requireSupabase();
    const { error } = await client.rpc('admin_update_user_role_status', {
      p_user_id: userId,
      p_role_slug: nextRole,
      p_is_active: isActive,
    });
    if (error) throw new Error(error.message);

    const users = await this.listUsers();
    const updated = users.find((u) => u.id === userId);
    if (!updated) throw new Error('User not found after update');
    return updated;
  },
};
