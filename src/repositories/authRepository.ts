import { requireSupabase } from '@/lib/supabase';
import type { LoginInput, RegisterInput } from '@/schemas/auth';
import type { RoleSlug, UserProfile } from '@/types/auth';

async function fetchSupabaseUserProfile(userId: string): Promise<UserProfile | null> {
  const client = requireSupabase();

  const { data: profileRow, error } = await client
    .from('profiles')
    .select(
      `
      id,
      full_name,
      email,
      phone,
      preferred_locale,
      is_active,
      roles:role_id ( slug, name )
    `
    )
    .eq('id', userId)
    .maybeSingle();

  if (error || !profileRow) return null;

  const roleObj = Array.isArray(profileRow.roles) ? profileRow.roles[0] : profileRow.roles;
  const roleSlug = (roleObj?.slug as RoleSlug) || 'customer';

  let customerId: string | undefined;
  let customerCode: string | undefined;

  if (roleSlug === 'customer') {
    const { data: customerRow } = await client
      .from('customers')
      .select('id, customer_code')
      .eq('profile_id', userId)
      .maybeSingle();
    customerId = customerRow?.id;
    customerCode = customerRow?.customer_code;
  }

  return {
    id: profileRow.id,
    role: roleSlug,
    roleName: roleObj?.name || 'Customer',
    fullName: profileRow.full_name,
    email: profileRow.email,
    phone: profileRow.phone,
    preferredLocale: profileRow.preferred_locale === 'ta' ? 'ta' : 'en',
    isActive: Boolean(profileRow.is_active),
    customerId,
    customerCode,
  };
}

export const authRepository = {
  async getCurrentSessionProfile(): Promise<UserProfile | null> {
    const client = requireSupabase();
    const {
      data: { session },
    } = await client.auth.getSession();
    if (!session?.user) return null;
    return fetchSupabaseUserProfile(session.user.id);
  },

  onAuthChange(callback: (profile: UserProfile | null) => void): () => void {
    const client = requireSupabase();
    const {
      data: { subscription },
    } = client.auth.onAuthStateChange((_event, session) => {
      if (!session?.user) {
        callback(null);
        return;
      }
      void fetchSupabaseUserProfile(session.user.id).then(callback);
    });
    return () => subscription.unsubscribe();
  },

  async signIn(input: LoginInput): Promise<UserProfile> {
    const client = requireSupabase();
    const { data, error } = await client.auth.signInWithPassword({
      email: input.email,
      password: input.password,
    });
    if (error || !data.user) {
      throw new Error(error?.message || 'Invalid email or password');
    }
    const profile = await fetchSupabaseUserProfile(data.user.id);
    if (!profile || !profile.isActive) {
      await client.auth.signOut();
      throw new Error('Account is inactive or profile missing');
    }
    return profile;
  },

  async registerCustomer(input: RegisterInput): Promise<{
    profile: UserProfile | null;
    requiresEmailConfirmation: boolean;
  }> {
    const client = requireSupabase();
    const { data, error } = await client.auth.signUp({
      email: input.email,
      password: input.password,
      options: {
        data: {
          full_name: input.fullName,
          phone: input.phone,
          preferred_locale: 'en',
        },
      },
    });

    if (error) {
      throw new Error(error.message);
    }

    if (!data.session || !data.user) {
      return { profile: null, requiresEmailConfirmation: true };
    }

    const profile = await fetchSupabaseUserProfile(data.user.id);
    return { profile, requiresEmailConfirmation: false };
  },

  async requestPasswordReset(email: string): Promise<void> {
    const client = requireSupabase();
    const { error } = await client.auth.resetPasswordForEmail(email, {
      redirectTo: `${window.location.origin}/reset-password`,
    });
    if (error) throw new Error(error.message);
  },

  async updatePassword(newPassword: string): Promise<void> {
    const client = requireSupabase();
    const { error } = await client.auth.updateUser({ password: newPassword });
    if (error) throw new Error(error.message);
  },

  async signOut(): Promise<void> {
    const client = requireSupabase();
    await client.auth.signOut();
  },
};
