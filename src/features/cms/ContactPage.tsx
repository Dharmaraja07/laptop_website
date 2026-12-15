import { zodResolver } from '@hookform/resolvers/zod';
import { Clock, Mail, MapPin, Phone, Send } from 'lucide-react';
import { useForm } from 'react-hook-form';
import { useTranslation } from 'react-i18next';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { useLocaleText, useWebsiteSettings } from '@/hooks/usePublicData';
import { useToast } from '@/hooks/useToast';
import { publicRepository } from '@/repositories/publicRepository';
import { contactFormSchema, type ContactFormInput } from '@/schemas/public';

export function ContactPage() {
  const { t } = useTranslation();
  const { pick } = useLocaleText();
  const { data: settings } = useWebsiteSettings();
  const { toast } = useToast();

  const {
    register,
    handleSubmit,
    reset,
    formState: { errors, isSubmitting },
  } = useForm<ContactFormInput>({
    resolver: zodResolver(contactFormSchema),
    defaultValues: { name: '', email: '', phone: '', subject: '', message: '' },
  });

  const onSubmit = async (values: ContactFormInput) => {
    const res = await publicRepository.submitContactMessage(values);
    toast({
      title: `${t('contact.successMessage')} (${res.referenceId})`,
      variant: 'success',
    });
    reset();
  };

  return (
    <div className="container py-10 sm:py-14">
      <div className="mb-8 max-w-2xl space-y-2 border-b border-border/70 pb-6">
        <Badge variant="secondary">Direct Support &amp; B2B Desk</Badge>
        <h1 className="font-display text-2xl font-bold tracking-tight text-foreground sm:text-4xl">
          {t('contact.title')}
        </h1>
        <p className="text-sm leading-relaxed text-muted-foreground sm:text-base">
          {t('contact.subtitle')}
        </p>
      </div>

      <div className="grid gap-8 lg:grid-cols-12">
        {/* Info Cards */}
        <div className="space-y-4 lg:col-span-5">
          <Card>
            <CardContent className="space-y-5 p-6">
              <div className="flex items-start gap-3.5">
                <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-secondary/10 text-secondary">
                  <MapPin className="h-4 w-4" />
                </div>
                <div>
                  <p className="text-sm font-semibold text-foreground">Store &amp; Repair Lab</p>
                  <p className="mt-0.5 text-sm leading-relaxed text-muted-foreground">
                    {settings ? pick(settings.address) : ''}
                  </p>
                </div>
              </div>

              <div className="flex items-start gap-3.5">
                <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-secondary/10 text-secondary">
                  <Phone className="h-4 w-4" />
                </div>
                <div>
                  <p className="text-sm font-semibold text-foreground">Phone &amp; WhatsApp</p>
                  <p className="mt-0.5 text-sm text-muted-foreground">{settings?.phone}</p>
                  <p className="text-xs text-muted-foreground">WhatsApp: {settings?.whatsapp}</p>
                </div>
              </div>

              <div className="flex items-start gap-3.5">
                <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-secondary/10 text-secondary">
                  <Mail className="h-4 w-4" />
                </div>
                <div>
                  <p className="text-sm font-semibold text-foreground">Email Desk</p>
                  <p className="mt-0.5 text-sm text-muted-foreground">{settings?.email}</p>
                </div>
              </div>

              <div className="flex items-start gap-3.5">
                <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-secondary/10 text-secondary">
                  <Clock className="h-4 w-4" />
                </div>
                <div>
                  <p className="text-sm font-semibold text-foreground">Working Hours</p>
                  <p className="mt-0.5 text-sm text-muted-foreground">
                    {settings ? pick(settings.workingHours) : ''}
                  </p>
                </div>
              </div>
            </CardContent>
          </Card>

          <Card className="bg-muted/25">
            <CardContent className="space-y-1.5 p-6 text-xs text-muted-foreground">
              <p className="font-semibold text-foreground">Registered GST Entity</p>
              <p className="font-mono text-secondary">GSTIN: {settings?.gstin ?? '33AABCS1429B1Z5'}</p>
              <p>B2B e-invoicing and multi-branch AMC billing supported.</p>
            </CardContent>
          </Card>
        </div>

        {/* Contact Form */}
        <Card className="lg:col-span-7 shadow-elevated">
          <CardHeader>
            <CardTitle>{t('contact.formTitle')}</CardTitle>
          </CardHeader>
          <CardContent>
            <form onSubmit={handleSubmit(onSubmit)} className="space-y-4">
              <div className="grid gap-4 sm:grid-cols-2">
                <div className="space-y-1.5">
                  <Label htmlFor="cnt-name">{t('booking.fields.customerName')}</Label>
                  <Input id="cnt-name" {...register('name')} placeholder="Your full name" />
                  {errors.name && <p className="text-xs text-destructive">{errors.name.message}</p>}
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor="cnt-phone">{t('booking.fields.customerPhone')}</Label>
                  <Input id="cnt-phone" {...register('phone')} placeholder="+91 98400 00000" />
                  {errors.phone && (
                    <p className="text-xs text-destructive">{errors.phone.message}</p>
                  )}
                </div>
              </div>

              <div className="grid gap-4 sm:grid-cols-2">
                <div className="space-y-1.5">
                  <Label htmlFor="cnt-email">Email</Label>
                  <Input
                    id="cnt-email"
                    type="email"
                    {...register('email')}
                    placeholder="name@company.com"
                  />
                  {errors.email && (
                    <p className="text-xs text-destructive">{errors.email.message}</p>
                  )}
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor="cnt-sub">Subject</Label>
                  <Input
                    id="cnt-sub"
                    {...register('subject')}
                    placeholder="Bulk laptops / Motherboard repair / AMC"
                  />
                  {errors.subject && (
                    <p className="text-xs text-destructive">{errors.subject.message}</p>
                  )}
                </div>
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="cnt-msg">Message</Label>
                <Textarea
                  id="cnt-msg"
                  {...register('message')}
                  placeholder="Share hardware quantities, model names, or technical issue details..."
                />
                {errors.message && (
                  <p className="text-xs text-destructive">{errors.message.message}</p>
                )}
              </div>

              <Button type="submit" variant="secondary" size="lg" disabled={isSubmitting}>
                <Send className="h-4 w-4" />
                {isSubmitting ? t('common.submitting') : t('common.submit')}
              </Button>
            </form>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
