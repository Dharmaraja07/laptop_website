import { useState } from 'react';
import { zodResolver } from '@hookform/resolvers/zod';
import { CheckCircle2, UserPlus } from 'lucide-react';
import { useForm } from 'react-hook-form';
import { useTranslation } from 'react-i18next';
import { Link, useNavigate } from 'react-router-dom';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { useAuth } from '@/features/auth/AuthContext';
import { useToast } from '@/hooks/useToast';
import { registerSchema, type RegisterInput } from '@/schemas/auth';

export function RegisterPage() {
  const { t } = useTranslation();
  const { registerCustomer } = useAuth();
  const { toast } = useToast();
  const navigate = useNavigate();

  const [serverError, setServerError] = useState<string | null>(null);
  const [confirmationSent, setConfirmationSent] = useState(false);

  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm<RegisterInput>({
    resolver: zodResolver(registerSchema),
    defaultValues: {
      fullName: '',
      phone: '',
      email: '',
      password: '',
      confirmPassword: '',
    },
  });

  const onSubmit = async (values: RegisterInput) => {
    setServerError(null);
    try {
      const res = await registerCustomer(values);
      if (res.requiresEmailConfirmation) {
        setConfirmationSent(true);
        return;
      }
      toast({ title: t('auth.registerSuccess'), variant: 'success' });
      navigate('/customer', { replace: true });
    } catch (err) {
      setServerError(err instanceof Error ? err.message : 'Registration failed');
    }
  };

  if (confirmationSent) {
    return (
      <div className="container max-w-lg py-16">
        <Card className="shadow-elevated">
          <CardContent className="space-y-4 p-8 text-center">
            <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-full bg-success/10 text-success">
              <CheckCircle2 className="h-7 w-7" />
            </div>
            <h1 className="font-display text-xl font-bold">Verify Your Email</h1>
            <p className="text-sm leading-relaxed text-muted-foreground">
              We sent a confirmation link to your email address. Verify your email and sign in to
              access your Customer Portal.
            </p>
            <Button asChild variant="secondary">
              <Link to="/login">Return to Sign In</Link>
            </Button>
          </CardContent>
        </Card>
      </div>
    );
  }

  return (
    <div className="relative overflow-hidden py-12 sm:py-16">
      <div className="pointer-events-none absolute inset-0 bg-grid-architectural opacity-[0.22]" />
      <div className="pointer-events-none absolute inset-0 surface-hero-glow" />
      <div className="container relative max-w-lg">
        <Card className="relative overflow-hidden shadow-elevated">
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-x-0 top-0 h-px bg-gradient-to-r from-transparent via-[#00D4FF]/60 to-transparent"
          />
          <CardHeader>
            <Badge variant="outline" className="w-fit">
              Customer Account
            </Badge>
            <CardTitle className="mt-2 font-display text-2xl sm:text-3xl">
              {t('auth.registerTitle')}
            </CardTitle>
            <CardDescription>{t('auth.registerSubtitle')}</CardDescription>
          </CardHeader>
          <CardContent className="space-y-5">
            {serverError && (
              <div
                role="alert"
                className="rounded-xl border border-destructive/30 bg-destructive/10 px-4 py-3 text-xs font-medium text-destructive"
              >
                {serverError}
              </div>
            )}

            <form onSubmit={handleSubmit(onSubmit)} className="space-y-4">
              <div className="space-y-1.5">
                <Label htmlFor="reg-name">{t('booking.fields.customerName')}</Label>
                <Input id="reg-name" {...register('fullName')} placeholder="e.g., Priya Raman" />
                {errors.fullName && (
                  <p className="text-xs text-destructive">{errors.fullName.message}</p>
                )}
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="reg-phone">{t('booking.fields.customerPhone')}</Label>
                <Input id="reg-phone" {...register('phone')} placeholder="+91 98400 12345" />
                {errors.phone && <p className="text-xs text-destructive">{errors.phone.message}</p>}
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="reg-email">{t('auth.emailLabel')}</Label>
                <Input
                  id="reg-email"
                  type="email"
                  autoComplete="email"
                  {...register('email')}
                  placeholder="you@example.com"
                />
                {errors.email && <p className="text-xs text-destructive">{errors.email.message}</p>}
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="reg-pass">{t('auth.passwordLabel')}</Label>
                <Input
                  id="reg-pass"
                  type="password"
                  autoComplete="new-password"
                  {...register('password')}
                  placeholder="Min 8 chars, 1 uppercase, 1 number"
                />
                {errors.password && (
                  <p className="text-xs text-destructive">{errors.password.message}</p>
                )}
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="reg-confirm">{t('auth.confirmPasswordLabel')}</Label>
                <Input
                  id="reg-confirm"
                  type="password"
                  autoComplete="new-password"
                  {...register('confirmPassword')}
                  placeholder="Re-enter password"
                />
                {errors.confirmPassword && (
                  <p className="text-xs text-destructive">{errors.confirmPassword.message}</p>
                )}
              </div>

              <Button type="submit" variant="secondary" size="lg" className="w-full" disabled={isSubmitting}>
                <UserPlus className="h-4 w-4" />
                {isSubmitting ? t('common.submitting') : t('auth.createAccount')}
              </Button>
            </form>

            <div className="border-t border-border/70 pt-4 text-center text-sm text-muted-foreground">
              {t('auth.alreadyHaveAccount')}{' '}
              <Link to="/login" className="font-semibold text-secondary hover:underline">
                {t('auth.signInButton')}
              </Link>
            </div>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
