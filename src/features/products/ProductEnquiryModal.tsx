import { zodResolver } from '@hookform/resolvers/zod';
import { useForm } from 'react-hook-form';
import { useTranslation } from 'react-i18next';
import { Button } from '@/components/ui/button';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { useToast } from '@/hooks/useToast';
import { publicRepository } from '@/repositories/publicRepository';
import { productEnquirySchema, type ProductEnquiryInput } from '@/schemas/public';

interface ProductEnquiryModalProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  productId: string;
  productName: string;
}

export function ProductEnquiryModal({
  open,
  onOpenChange,
  productId,
  productName,
}: ProductEnquiryModalProps) {
  const { t } = useTranslation();
  const { toast } = useToast();

  const {
    register,
    handleSubmit,
    reset,
    formState: { errors, isSubmitting },
  } = useForm<ProductEnquiryInput>({
    resolver: zodResolver(productEnquirySchema),
    defaultValues: {
      productId,
      productName,
      customerName: '',
      phone: '',
      email: '',
      quantity: 1,
      message: '',
    },
  });

  const onSubmit = async (values: ProductEnquiryInput) => {
    const res = await publicRepository.submitProductEnquiry(values);
    toast({
      title: `${t('products.enquirySuccess')} (${res.referenceId})`,
      variant: 'success',
    });
    reset({
      productId,
      productName,
      customerName: '',
      phone: '',
      email: '',
      quantity: 1,
      message: '',
    });
    onOpenChange(false);
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>{t('products.enquiryTitle')}</DialogTitle>
          <DialogDescription>{t('products.enquirySubtitle')}</DialogDescription>
        </DialogHeader>

        <form onSubmit={handleSubmit(onSubmit)} className="space-y-4">
          <div className="rounded-lg bg-muted/60 px-3 py-2 text-xs font-medium text-foreground">
            {productName}
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <div className="space-y-1.5">
              <Label htmlFor="enq-name">{t('booking.fields.customerName')}</Label>
              <Input id="enq-name" {...register('customerName')} placeholder="e.g., Arjun Kumar" />
              {errors.customerName && (
                <p className="text-xs text-destructive">{errors.customerName.message}</p>
              )}
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="enq-phone">{t('booking.fields.customerPhone')}</Label>
              <Input id="enq-phone" {...register('phone')} placeholder="+91 98400 00000" />
              {errors.phone && <p className="text-xs text-destructive">{errors.phone.message}</p>}
            </div>
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <div className="space-y-1.5">
              <Label htmlFor="enq-email">{t('booking.fields.customerEmail')}</Label>
              <Input id="enq-email" type="email" {...register('email')} placeholder="name@company.com" />
              {errors.email && <p className="text-xs text-destructive">{errors.email.message}</p>}
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="enq-qty">Quantity</Label>
              <Input id="enq-qty" type="number" min={1} max={500} {...register('quantity')} />
              {errors.quantity && (
                <p className="text-xs text-destructive">{errors.quantity.message}</p>
              )}
            </div>
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="enq-msg">Requirement / Configuration Notes</Label>
            <Textarea
              id="enq-msg"
              {...register('message')}
              placeholder="Need GST billing, custom RAM/SSD upgrade, or multi-unit quote..."
            />
            {errors.message && <p className="text-xs text-destructive">{errors.message.message}</p>}
          </div>

          <div className="flex justify-end gap-2 pt-2">
            <Button type="button" variant="outline" onClick={() => onOpenChange(false)}>
              {t('common.cancel')}
            </Button>
            <Button type="submit" variant="secondary" disabled={isSubmitting}>
              {isSubmitting ? t('common.submitting') : t('common.submit')}
            </Button>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  );
}
