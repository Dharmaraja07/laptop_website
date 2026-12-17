import { useState } from 'react';
import { zodResolver } from '@hookform/resolvers/zod';
import { Eye, EyeOff, KeyRound, Lock, LogIn, ShieldCheck } from 'lucide-react';
import { useForm } from 'react-hook-form';
import { useTranslation } from 'react-i18next';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { useAuth } from '@/features/auth/AuthContext';
import { getDefaultRouteForRole } from '@/features/auth/rbac';
import { useToast } from '@/hooks/useToast';
import { authRepository } from '@/repositories/authRepository';
import {
  forgotPasswordSchema,
  loginSchema,
  type ForgotPasswordInput,
  type LoginInput,
} from '@/schemas/auth';
import type { RoleSlug } from '@/types/auth';

export function LoginPage() {
  const { t } = useTranslation();
  const { signIn } = useAuth();
  const { toast } = useToast();
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const redirectParam = searchParams.get('redirect');

  const [showPassword, setShowPassword] = useState(false);
  const [authError, setAuthError] = useState<string | null>(null);
  const [resetOpen, setResetOpen] = useState(false);

  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm<LoginInput>({
    resolver: zodResolver(loginSchema),
    defaultValues: { email: '', password: '' },
  });

  const resetForm = useForm<ForgotPasswordInput>({
    resolver: zodResolver(forgotPasswordSchema),
    defaultValues: { email: '' },
  });

  const navigateAfterLogin = (role: RoleSlug) => {
    const target =
      redirectParam && redirectParam.startsWith('/') ? redirectParam : getDefaultRouteForRole(role);
    navigate(target, { replace: true });
  };

  const onSubmit = async (values: LoginInput) => {
    setAuthError(null);
    try {
      const profile = await signIn(values);
      toast({ title: `${t('auth.welcomeBack')}, ${profile.fullName}`, variant: 'success' });
      navigateAfterLogin(profile.role);
    } catch (err) {
      setAuthError(err instanceof Error ? err.message : 'Sign in failed');
    }
  };

  const handlePasswordReset = async (values: ForgotPasswordInput) => {
    try {
      await authRepository.requestPasswordReset(values.email);
      toast({
        title: 'Password reset instructions sent if an account exists for that email.',
        variant: 'success',
      });
      setResetOpen(false);
      resetForm.reset();
    } catch (err) {
      toast({
        title: err instanceof Error ? err.message : 'Unable to send reset link',
        variant: 'error',
      });
    }
  };

  return (
    <div className="relative overflow-hidden py-12 sm:py-16">
      <div className="pointer-events-none absolute inset-0 bg-grid-architectural opacity-[0.22]" />
      <div className="pointer-events-none absolute inset-0 surface-hero-glow" />
      <div className="container relative max-w-4xl">
        <div className="grid gap-8 lg:grid-cols-12 lg:items-start">
          <Card className="relative overflow-hidden shadow-elevated lg:col-span-7">
            <div
              aria-hidden="true"
              className="pointer-events-none absolute inset-x-0 top-0 h-px bg-gradient-to-r from-transparent via-[#397BFF]/60 to-transparent"
            />
            <CardHeader>
              <div className="mb-1 flex items-center justify-between">
                <Badge variant="outline" className="gap-1.5">
                  <Lock className="h-3.5 w-3.5 text-[#00D4FF]" />
                  Encrypted Session
                </Badge>
              </div>
              <CardTitle className="font-display text-2xl sm:text-3xl">
                {t('auth.signInTitle')}
              </CardTitle>
              <CardDescription>{t('auth.signInSubtitle')}</CardDescription>
            </CardHeader>
            <CardContent className="space-y-5">
              {authError && (
                <div
                  role="alert"
                  className="rounded-xl border border-destructive/30 bg-destructive/10 px-4 py-3 text-xs font-medium text-destructive"
                >
                  {authError}
                </div>
              )}

              <form onSubmit={handleSubmit(onSubmit)} className="space-y-4">
                <div className="space-y-1.5">
                  <Label htmlFor="login-email">{t('auth.emailLabel')}</Label>
                  <Input
                    id="login-email"
                    type="email"
                    autoComplete="email"
                    {...register('email')}
                    placeholder="you@example.com"
                  />
                  {errors.email && (
                    <p className="text-xs text-destructive">{errors.email.message}</p>
                  )}
                </div>

                <div className="space-y-1.5">
                  <div className="flex items-center justify-between">
                    <Label htmlFor="login-password">{t('auth.passwordLabel')}</Label>
                    <button
                      type="button"
                      onClick={() => setResetOpen(true)}
                      className="text-xs font-medium text-secondary hover:underline"
                    >
                      {t('auth.forgotPassword')}
                    </button>
                  </div>
                  <div className="relative">
                    <Input
                      id="login-password"
                      type={showPassword ? 'text' : 'password'}
                      autoComplete="current-password"
                      {...register('password')}
                      placeholder="••••••••"
                      className="pr-10"
                    />
                    <button
                      type="button"
                      onClick={() => setShowPassword((prev) => !prev)}
                      className="absolute right-2.5 top-2.5 text-muted-foreground hover:text-foreground"
                      aria-label={showPassword ? 'Hide password' : 'Show password'}
                    >
                      {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                    </button>
                  </div>
                  {errors.password && (
                    <p className="text-xs text-destructive">{errors.password.message}</p>
                  )}
                </div>

                <Button type="submit" variant="secondary" className="w-full" size="lg" disabled={isSubmitting}>
                  <LogIn className="h-4 w-4" />
                  {isSubmitting ? t('common.submitting') : t('auth.signInButton')}
                </Button>
              </form>

              <div className="border-t border-border/70 pt-4 text-center text-sm text-muted-foreground">
                {t('auth.noAccount')}{' '}
                <Link to="/register" className="font-semibold text-secondary hover:underline">
                  {t('auth.createAccount')}
                </Link>
              </div>
            </CardContent>
          </Card>

          <div className="space-y-4 lg:col-span-5">
            <Card>
              <CardHeader className="pb-3">
                <CardTitle className="flex items-center gap-2 text-base">
                  <ShieldCheck className="h-4 w-4 text-secondary" />
                  Role-Based Access Control
                </CardTitle>
                <CardDescription>
                  Authenticated sessions are verified by Supabase JWT &amp; PostgreSQL RLS.
                </CardDescription>
              </CardHeader>
              <CardContent className="space-y-2">
                <p className="text-xs leading-relaxed text-muted-foreground">
                  Staff accounts are provisioned by a Super Admin or Administrator. New
                  self-registrations default strictly to the Customer role.
                </p>
              </CardContent>
            </Card>
          </div>
        </div>
      </div>

      {/* Forgot Password Dialog */}
      <Dialog open={resetOpen} onOpenChange={setResetOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <KeyRound className="h-4 w-4 text-secondary" />
              Reset Password
            </DialogTitle>
            <DialogDescription>
              Enter your account email to receive a password reset link.
            </DialogDescription>
          </DialogHeader>
          <form onSubmit={resetForm.handleSubmit(handlePasswordReset)} className="space-y-4">
            <div className="space-y-1.5">
              <Label htmlFor="reset-email">Registered Email</Label>
              <Input
                id="reset-email"
                type="email"
                {...resetForm.register('email')}
                placeholder="you@example.com"
              />
              {resetForm.formState.errors.email && (
                <p className="text-xs text-destructive">
                  {resetForm.formState.errors.email.message}
                </p>
              )}
            </div>
            <div className="flex justify-end gap-2">
              <Button type="button" variant="outline" onClick={() => setResetOpen(false)}>
                {t('common.cancel')}
              </Button>
              <Button type="submit" variant="secondary">
                Send Reset Link
              </Button>
            </div>
          </form>
        </DialogContent>
      </Dialog>
    </div>
  );
}
