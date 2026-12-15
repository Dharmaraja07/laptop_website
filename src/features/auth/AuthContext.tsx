import { createContext, useCallback, useContext, useEffect, useState, type ReactNode } from 'react';
import { hasAnyRole, hasPermission } from '@/features/auth/rbac';
import { setAppLocale } from '@/i18n';
import { offlineDb } from '@/lib/offlineDb';
import { isSupabaseConfigured } from '@/lib/supabase';
import { adminRepository } from '@/repositories/adminRepository';
import { authRepository } from '@/repositories/authRepository';
import type { LoginInput, RegisterInput } from '@/schemas/auth';
import type { PermissionCode, RoleSlug, UserProfile } from '@/types/auth';

interface AuthContextValue {
  user: UserProfile | null;
  isLoading: boolean;
  isAuthenticated: boolean;
  signIn: (input: LoginInput) => Promise<UserProfile>;
  registerCustomer: (input: RegisterInput) => Promise<{
    profile: UserProfile | null;
    requiresEmailConfirmation: boolean;
  }>;
  signOut: () => Promise<void>;
  refreshProfile: () => Promise<void>;
  updateLocalUser: (profile: UserProfile) => void;
  can: (permission: PermissionCode) => boolean;
  hasRole: (roles: RoleSlug[]) => boolean;
}

const AuthContext = createContext<AuthContextValue | undefined>(undefined);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<UserProfile | null>(null);
  const [isLoading, setIsLoading] = useState(true);

  const refreshProfile = useCallback(async () => {
    try {
      if (isSupabaseConfigured) {
        await adminRepository.fetchRolePermissionsMatrix().catch(() => {});
      }
      const profile = await authRepository.getCurrentSessionProfile();
      setUser(profile);
      if (profile?.preferredLocale) {
        setAppLocale(profile.preferredLocale);
      }
    } catch {
      setUser(null);
    } finally {
      setIsLoading(false);
    }
  }, []);

  useEffect(() => {
    void refreshProfile();
    if (!isSupabaseConfigured) return undefined;
    try {
      return authRepository.onAuthChange((profile) => {
        setUser(profile);
        setIsLoading(false);
      });
    } catch {
      return undefined;
    }
  }, [refreshProfile]);

  const signIn = async (input: LoginInput) => {
    const profile = await authRepository.signIn(input);
    setUser(profile);
    if (profile.preferredLocale) {
      setAppLocale(profile.preferredLocale);
    }
    return profile;
  };

  const registerCustomer = async (input: RegisterInput) => {
    const res = await authRepository.registerCustomer(input);
    if (res.profile) {
      setUser(res.profile);
    }
    return res;
  };

  const signOut = async () => {
    const activeUserId = user?.id;
    await authRepository.signOut();
    if (activeUserId) {
      await offlineDb.clearDraftsForOwner(activeUserId);
    }
    setUser(null);
  };

  const updateLocalUser = (profile: UserProfile) => {
    setUser(profile);
  };

  const can = (permission: PermissionCode) => hasPermission(user?.role, permission);
  const hasRole = (roles: RoleSlug[]) => hasAnyRole(user?.role, roles);

  return (
    <AuthContext.Provider
      value={{
        user,
        isLoading,
        isAuthenticated: Boolean(user),
        signIn,
        registerCustomer,
        signOut,
        refreshProfile,
        updateLocalUser,
        can,
        hasRole,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used inside AuthProvider');
  return ctx;
}
