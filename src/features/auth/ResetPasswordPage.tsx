import { useEffect, useState } from 'react';
import { zodResolver } from '@hookform/resolvers/zod';
import { AlertTriangle, CheckCircle2, Eye, EyeOff, KeyRound, ShieldCheck } from 'lucide-react';
import { useForm } from 'react-hook-form';
import { Link } from 'react-router-dom';
import { z } from 'zod';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { isSupabaseConfigured, supabase } from '@/lib/supabase';
import { authRepository } from '@/repositories/authRepository';

const resetPasswordSchema = z
  .object({
    password: z
      .string()
      .min(8, 'Password must be at least 8 characters')
      .regex(/[A-Z]/, 'Include at least 1 uppercase letter')
      .regex(/\d/, 'Include at least 1 number'),
    confirmPassword: z.string(),
  })
  .refine((data) => data.password === data.confirmPassword, {
    message: 'Passwords do not match',
    path: ['confirmPassword'],
  });

type ResetPasswordInput = z.infer<typeof resetPasswordSchema>;

export function ResetPasswordPage() {
  const [recoveryReady, setRecoveryReady] = useState(false);
  const [sessionError, setSessionError] = useState<string | null>(null);
  const [completed, setCompleted] = useState(false);
  const [showPass, setShowPass] = useState(false);

  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm<ResetPasswordInput>({
    resolver: zodResolver(resetPasswordSchema),
    defaultValues: { password: '', confirmPassword: '' },
  });

  useEffect(() => {
    if (!isSupabaseConfigured || !supabase) {
      setSessionError('Authentication service is not configured.');
      return;
    }

    const hash = window.location.hash;
    if (hash.includes('error_description=')) {
      const params = new URLSearchParams(hash.replace(/^#/, ''));
      setSessionError(
        params.get('error_description') || 'Password recovery link is invalid or has expired.'
      );
      return;
    }

    let mounted = true;
    void supabase.auth.getSession().then(({ data }) => {
      if (!mounted) return;
      if (data.session) {
        setRecoveryReady(true);
      }
    });

    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange((event, session) => {
      if (!mounted) return;
      if (event === 'PASSWORD_RECOVERY' || (event === 'SIGNED_IN' && session)) {
        setRecoveryReady(true);
        setSessionError(null);
      }
    });

    const timer = window.setTimeout(() => {
      if (!mounted) return;
      void supabase?.auth.getSession().then(({ data }) => {
        if (!data.session) {
          setSessionError(
            'No active password recovery session found. Please request a fresh password reset link from Sign In.'
          );
        }
      });
    }, 1500);

    return () => {
      mounted = false;
      subscription.unsubscribe();
      window.clearTimeout(timer);
    };
  }, []);

  const onSubmit = async (values: ResetPasswordInput) => {
    setSessionError(null);
    try {
      await authRepository.updatePassword(values.password);
      setCompleted(true);
    } catch (err) {
      setSessionError(err instanceof Error ? err.message : 'Unable to update password');
    }
  };

  return (
    <div className="container max-w-md py-16">
      <Card className="shadow-elevated">
        <CardHeader>
          <Badge variant="outline" className="w-fit gap-1.5">
            <KeyRound className="h-3.5 w-3.5 text-secondary" />
            Account Security
          </Badge>
          <CardTitle className="font-display text-2xl">Reset Your Password</CardTitle>
          <CardDescription>
            Choose a strong password with at least 8 characters, one uppercase letter, and one
            number.
          </CardDescription>
        </CardHeader>

        <CardContent className="space-y-4">
          {completed ? (
            <div className="space-y-4 py-4 text-center">
              <CheckCircle2 className="mx-auto h-10 w-10 text-success" />
              <div className="space-y-1">
                <h2 className="font-display text-lg font-semibold">
                  Password Updated Successfully
                </h2>
                <p className="text-xs text-muted-foreground">
                  Your new password is active. You can now sign in with your updated credentials.
                </p>
              </div>
              <Button asChild variant="secondary" className="w-full">
                <Link to="/login">Continue to Sign In</Link>
              </Button>
            </div>
          ) : sessionError ? (
            <div className="space-y-4">
              <div
                role="alert"
                className="flex items-start gap-2 rounded-xl border border-destructive/30 bg-destructive/10 p-3 text-xs text-destructive"
              >
                <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />
                <span>{sessionError}</span>
              </div>
              <Button asChild variant="outline" className="w-full">
                <Link to="/login">Return to Sign In</Link>
              </Button>
            </div>
          ) : !recoveryReady ? (
            <div className="py-6 text-center text-sm text-muted-foreground">
              Verifying password recovery session...
            </div>
          ) : (
            <form onSubmit={handleSubmit(onSubmit)} className="space-y-4">
              <div className="space-y-1.5">
                <Label htmlFor="rp-pass">New Password</Label>
                <div className="relative">
                  <Input
                    id="rp-pass"
                    type={showPass ? 'text' : 'password'}
                    {...register('password')}
                    placeholder="Min 8 chars, 1 uppercase, 1 number"
                    className="pr-10"
                  />
                  <button
                    type="button"
                    onClick={() => setShowPass((p) => !p)}
                    className="absolute right-2.5 top-2.5 text-muted-foreground hover:text-foreground"
                    aria-label={showPass ? 'Hide password' : 'Show password'}
                  >
                    {showPass ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                  </button>
                </div>
                {errors.password && (
                  <p className="text-xs text-destructive">{errors.password.message}</p>
                )}
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="rp-confirm">Confirm New Password</Label>
                <Input
                  id="rp-confirm"
                  type="password"
                  {...register('confirmPassword')}
                  placeholder="Re-enter new password"
                />
                {errors.confirmPassword && (
                  <p className="text-xs text-destructive">{errors.confirmPassword.message}</p>
                )}
              </div>

              <Button type="submit" variant="secondary" className="w-full" disabled={isSubmitting}>
                <ShieldCheck className="h-4 w-4" />
                {isSubmitting ? 'Updating Password...' : 'Update Password'}
              </Button>
            </form>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
